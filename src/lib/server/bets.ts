import "server-only";
import { MAX_STAKE, VOTE_WINDOW_SECONDS, type BetSummary, type Person } from "../bets";
import { computeDebts, computeFines, fineFor, type Debt, type Side } from "../money";
import { getDB, newId } from "./db";

// All bet reads and writes. Like groups.ts, every function takes the logged-in
// user's id (from the session, never from the browser) and checks membership
// itself. Guards that matter for money (deadline passed? still open?) live in
// the SQL, so two requests at the same moment can't get around them.

// Who breaks a tie: everyone a market is about (they must all agree), or a
// challenge's judge.
// SQL for "is this user (a ?N parameter) a tiebreaker of bet b?"
const isTiebreakerSql = (user: string) =>
  `(CASE b.kind WHEN 'market' THEN EXISTS (SELECT 1 FROM bet_subjects WHERE bet_id = b.id AND user_id = ${user})
                ELSE b.judge_id = ${user} END)`;
// SQL for "bet b has someone to break a tie" (very old bets don't).
const HAS_TIEBREAKER_SQL = `(CASE b.kind WHEN 'market' THEN EXISTS (SELECT 1 FROM bet_subjects WHERE bet_id = b.id)
                ELSE b.judge_id IS NOT NULL END)`;
// SQL for "is this user (a ?N parameter) someone market b is about?"
const isSubjectSql = (user: string) => `EXISTS (SELECT 1 FROM bet_subjects WHERE bet_id = b.id AND user_id = ${user})`;
// The user ids of a bet's tiebreakers, for bet id ?1.
const TIEBREAKER_IDS_SQL = `
  SELECT user_id FROM bet_subjects WHERE bet_id = ?1
  UNION SELECT judge_id FROM bets WHERE id = ?1 AND kind = 'challenge' AND judge_id IS NOT NULL`;
// SQL for "the bettors' 24 hours to agree are over".
const VOTING_OVER_SQL = `b.closes_at + ${VOTE_WINDOW_SECONDS} <= unixepoch()`;

// Columns for a BetSummary. ?1 is always the logged-in user's id.
// The WHERE line is the visibility rule: you must be in the group, and a bet
// about you stays hidden from you until it's resolved, or until it's your
// turn to break a tie.
const SUMMARY_SQL = `
  SELECT b.id, b.group_id, g.name AS group_name, g.currency, b.kind, b.question,
         b.created_by, cu.name AS creator_name,
         (SELECT json_group_array(json_object('id', u.id, 'name', u.name))
            FROM bet_subjects bs JOIN users u ON u.id = bs.user_id WHERE bs.bet_id = b.id) AS subjects_json,
         b.opponent_id, ou.name AS opponent_name,
         b.judge_id, ju.name AS judge_name, b.decided_by,
         b.closes_at, b.status, b.outcome,
         COALESCE((SELECT SUM(amount) FROM stakes WHERE bet_id = b.id AND side = 'yes'), 0) AS yes_total,
         COALESCE((SELECT SUM(amount) FROM stakes WHERE bet_id = b.id AND side = 'no'), 0) AS no_total,
         (SELECT COUNT(*) FROM stakes WHERE bet_id = b.id) AS bettor_count,
         (SELECT COUNT(*) FROM votes WHERE bet_id = b.id) AS vote_count,
         (SELECT COUNT(DISTINCT outcome) FROM votes WHERE bet_id = b.id) AS vote_kinds,
         (SELECT COUNT(DISTINCT outcome) FROM tiebreak_votes WHERE bet_id = b.id) AS tiebreak_vote_kinds,
         my.side AS my_side, my.amount AS my_amount, mv.outcome AS my_vote, mt.outcome AS my_tiebreak_vote,
         (SELECT COALESCE(SUM(CASE WHEN to_user = ?1 THEN amount ELSE -amount END), 0)
            FROM debts WHERE bet_id = b.id AND ?1 IN (from_user, to_user)) AS my_result
    FROM bets b
    JOIN groups g ON g.id = b.group_id
    JOIN group_members me ON me.group_id = b.group_id AND me.user_id = ?1
    JOIN users cu ON cu.id = b.created_by
    LEFT JOIN users ou ON ou.id = b.opponent_id
    LEFT JOIN users ju ON ju.id = b.judge_id
    LEFT JOIN stakes my ON my.bet_id = b.id AND my.user_id = ?1
    LEFT JOIN votes mv ON mv.bet_id = b.id AND mv.user_id = ?1
    LEFT JOIN tiebreak_votes mt ON mt.bet_id = b.id AND mt.user_id = ?1
   WHERE (NOT ${isSubjectSql("?1")} OR b.status = 'resolved'
          OR (b.status = 'open' AND ${VOTING_OVER_SQL}))`;

type SummaryRow = {
  id: string;
  group_id: string;
  group_name: string;
  currency: string;
  kind: BetSummary["kind"];
  question: string;
  created_by: string;
  creator_name: string;
  subjects_json: string;
  opponent_id: string | null;
  opponent_name: string | null;
  judge_id: string | null;
  judge_name: string | null;
  decided_by: string | null;
  closes_at: number;
  status: BetSummary["status"];
  outcome: Side | null;
  yes_total: number;
  no_total: number;
  bettor_count: number;
  vote_count: number;
  vote_kinds: number;
  tiebreak_vote_kinds: number;
  my_side: Side | null;
  my_amount: number | null;
  my_vote: Side | null;
  my_tiebreak_vote: Side | null;
  my_result: number;
};

function toSummary(r: SummaryRow): BetSummary {
  const subjects = (JSON.parse(r.subjects_json) as Person[]).sort((a, b) => a.name.localeCompare(b.name));
  const judge = r.judge_id ? [{ id: r.judge_id, name: r.judge_name ?? "the judge" }] : [];
  return {
    id: r.id,
    groupId: r.group_id,
    groupName: r.group_name,
    currency: r.currency,
    kind: r.kind,
    question: r.question,
    createdBy: r.created_by,
    creatorName: r.creator_name,
    subjects,
    opponentId: r.opponent_id,
    opponentName: r.opponent_name,
    judgeId: r.judge_id,
    judgeName: r.judge_name,
    tiebreakers: r.kind === "market" ? subjects : judge,
    decidedBy: r.decided_by,
    closesAt: r.closes_at,
    votingEndsAt: r.closes_at + VOTE_WINDOW_SECONDS,
    fine: fineFor(r.currency),
    status: r.status,
    outcome: r.outcome,
    yesTotal: r.yes_total,
    noTotal: r.no_total,
    bettorCount: r.bettor_count,
    voteCount: r.vote_count,
    disputed: r.vote_kinds > 1,
    myStake: r.my_side && r.my_amount ? { side: r.my_side, amount: r.my_amount } : null,
    myVote: r.my_vote,
    myTiebreakVote: r.my_tiebreak_vote,
    tiebreakDisputed: r.tiebreak_vote_kinds > 1,
    myResult: r.my_result,
  };
}

// The home feed: every bet in your groups you can still take part in.
// - markets still taking bets, and markets you bet on that are waiting for votes
// - challenges you're in: waiting for an answer, or open
// - bets where the bettors didn't agree in time and you break the tie
export async function getActiveBetsForUser(userId: string): Promise<BetSummary[]> {
  const { results } = await (await getDB())
    .prepare(
      `${SUMMARY_SQL}
         AND (
           (b.status = 'open' AND b.kind = 'market' AND (b.closes_at > unixepoch() OR my.user_id IS NOT NULL))
           OR (b.status = 'open' AND b.kind = 'challenge' AND my.user_id IS NOT NULL)
           OR (b.status = 'pending' AND b.closes_at > unixepoch() AND ?1 IN (b.created_by, b.opponent_id))
           OR (b.status = 'open' AND ${VOTING_OVER_SQL} AND ${isTiebreakerSql("?1")})
         )
       ORDER BY b.closes_at ASC`,
    )
    .bind(userId)
    .all<SummaryRow>();
  return results.map(toSummary);
}

// Every bet in one group that you're allowed to see: active ones first.
export async function getGroupBets(groupId: string, userId: string): Promise<BetSummary[]> {
  const { results } = await (await getDB())
    .prepare(
      `${SUMMARY_SQL}
         AND b.group_id = ?2
       ORDER BY CASE WHEN b.status IN ('open', 'pending') THEN 0 ELSE 1 END,
                CASE WHEN b.status IN ('open', 'pending') THEN b.closes_at ELSE -b.closes_at END`,
    )
    .bind(userId, groupId)
    .all<SummaryRow>();
  return results.map(toSummary);
}

export type BetDetail = BetSummary & {
  stakes: { userId: string; name: string; avatarUrl: string | null; side: Side; amount: number }[];
  votes: { userId: string; name: string; outcome: Side }[];
  // The tiebreakers' deciding votes (they must all agree).
  tiebreakVotes: { userId: string; name: string; outcome: Side }[];
  debts: {
    kind: "bet" | "fine";
    from: string;
    fromName: string;
    to: string;
    toName: string;
    amount: number;
    paidAt: number | null;
  }[];
};

// One bet with everyone's stakes, votes and debts, or null if you can't see it.
// The tiebreakers don't get to see how the bettors voted, so they decide on
// what happened, not on who said what. They do see each other's votes, since
// they have to agree.
export async function getBetForMember(betId: string, userId: string): Promise<BetDetail | null> {
  const db = await getDB();
  const row = await db.prepare(`${SUMMARY_SQL} AND b.id = ?2`).bind(userId, betId).first<SummaryRow>();
  if (!row) return null;

  const [stakes, votes, debts, tiebreakVotes] = await db.batch([
    db.prepare(
      `SELECT s.user_id, u.name, u.avatar_url, s.side, s.amount
         FROM stakes s JOIN users u ON u.id = s.user_id
        WHERE s.bet_id = ? ORDER BY s.amount DESC, s.created_at ASC`,
    ).bind(betId),
    db.prepare(
      `SELECT v.user_id, u.name, v.outcome
         FROM votes v JOIN users u ON u.id = v.user_id
        WHERE v.bet_id = ? ORDER BY v.updated_at ASC`,
    ).bind(betId),
    db.prepare(
      `SELECT d.kind, d.from_user, fu.name AS from_name, d.to_user, tu.name AS to_name, d.amount, d.paid_at
         FROM debts d JOIN users fu ON fu.id = d.from_user JOIN users tu ON tu.id = d.to_user
        WHERE d.bet_id = ? ORDER BY d.kind ASC, d.amount DESC`,
    ).bind(betId),
    db.prepare(
      `SELECT t.user_id, u.name, t.outcome
         FROM tiebreak_votes t JOIN users u ON u.id = t.user_id
        WHERE t.bet_id = ? ORDER BY t.updated_at ASC`,
    ).bind(betId),
  ]);

  const summary = toSummary(row);
  const hideVotes = summary.status === "open" && summary.tiebreakers.some((t) => t.id === userId);

  return {
    ...summary,
    stakes: (stakes.results as { user_id: string; name: string; avatar_url: string | null; side: Side; amount: number }[]).map(
      (s) => ({ userId: s.user_id, name: s.name, avatarUrl: s.avatar_url, side: s.side, amount: s.amount }),
    ),
    votes: (hideVotes ? [] : (votes.results as { user_id: string; name: string; outcome: Side }[])).map((v) => ({
      userId: v.user_id,
      name: v.name,
      outcome: v.outcome,
    })),
    tiebreakVotes: (tiebreakVotes.results as { user_id: string; name: string; outcome: Side }[]).map((v) => ({
      userId: v.user_id,
      name: v.name,
      outcome: v.outcome,
    })),
    debts: (
      debts.results as { kind: "bet" | "fine"; from_user: string; from_name: string; to_user: string; to_name: string; amount: number; paid_at: number | null }[]
    ).map((d) => ({
      kind: d.kind,
      from: d.from_user,
      fromName: d.from_name,
      to: d.to_user,
      toName: d.to_name,
      amount: d.amount,
      paidAt: d.paid_at,
    })),
  };
}

export type GroupDebt = BetDetail["debts"][number] & { betId: string; question: string };

// Debts from this group's bets that nobody has ticked as paid yet.
export async function getUnpaidGroupDebts(groupId: string, userId: string): Promise<GroupDebt[]> {
  const { results } = await (await getDB())
    .prepare(
      `SELECT d.bet_id, b.question, d.kind, d.from_user, fu.name AS from_name, d.to_user, tu.name AS to_name, d.amount
         FROM debts d
         JOIN bets b ON b.id = d.bet_id
         JOIN group_members me ON me.group_id = b.group_id AND me.user_id = ?1
         JOIN users fu ON fu.id = d.from_user
         JOIN users tu ON tu.id = d.to_user
        WHERE b.group_id = ?2 AND d.paid_at IS NULL
        ORDER BY b.resolved_at DESC, d.amount DESC`,
    )
    .bind(userId, groupId)
    .all<{ bet_id: string; question: string; kind: "bet" | "fine"; from_user: string; from_name: string; to_user: string; to_name: string; amount: number }>();
  return results.map((d) => ({
    betId: d.bet_id,
    question: d.question,
    kind: d.kind,
    from: d.from_user,
    fromName: d.from_name,
    to: d.to_user,
    toName: d.to_name,
    amount: d.amount,
    paidAt: null,
  }));
}

async function isMember(groupId: string, userId: string): Promise<boolean> {
  const row = await (await getDB())
    .prepare("SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?")
    .bind(groupId, userId)
    .first();
  return row !== null;
}

// Errors the user should see. Anything else is a real bug and is thrown on.
export class BetError extends Error {}

export async function createMarket(
  userId: string,
  input: { groupId: string; question: string; closesAt: number; subjectIds: string[] },
): Promise<string> {
  const subjectIds = [...new Set(input.subjectIds.filter(Boolean))];
  if (!(await isMember(input.groupId, userId))) throw new BetError("You're not in that group.");
  // The people it's about break ties, so every market needs at least one.
  if (subjectIds.length === 0) throw new BetError("Pick who the bet is about.");
  if (subjectIds.includes(userId)) throw new BetError("You can't make a secret bet about yourself.");

  const db = await getDB();
  const members = await db
    .prepare(
      `SELECT COUNT(*) AS n FROM group_members
        WHERE group_id = ? AND user_id IN (SELECT value FROM json_each(?))`,
    )
    .bind(input.groupId, JSON.stringify(subjectIds))
    .first<{ n: number }>();
  if (members?.n !== subjectIds.length) throw new BetError("Everyone it's about has to be in the group.");

  const betId = newId();
  await db.batch([
    db.prepare(
      `INSERT INTO bets (id, group_id, kind, question, created_by, closes_at, status)
       VALUES (?, ?, 'market', ?, ?, ?, 'open')`,
    ).bind(betId, input.groupId, input.question, userId, input.closesAt),
    ...subjectIds.map((id) => db.prepare("INSERT INTO bet_subjects (bet_id, user_id) VALUES (?, ?)").bind(betId, id)),
  ]);
  return betId;
}

export async function createChallenge(
  userId: string,
  input: {
    groupId: string;
    question: string;
    closesAt: number;
    opponentId: string;
    judgeId: string;
    side: Side;
    amount: number;
  },
): Promise<string> {
  if (input.opponentId === userId) throw new BetError("Pick a friend to challenge, not yourself.");
  if (!input.judgeId) throw new BetError("Pick a judge.");
  if (input.judgeId === userId || input.judgeId === input.opponentId) {
    throw new BetError("The judge can't be one of the two players.");
  }
  if (!(await isMember(input.groupId, userId))) throw new BetError("You're not in that group.");
  if (!(await isMember(input.groupId, input.opponentId))) throw new BetError("That person isn't in the group.");
  if (!(await isMember(input.groupId, input.judgeId))) throw new BetError("The judge isn't in the group.");

  const db = await getDB();
  const betId = newId();
  await db.batch([
    db.prepare(
      `INSERT INTO bets (id, group_id, kind, question, created_by, opponent_id, judge_id, closes_at, status)
       VALUES (?, ?, 'challenge', ?, ?, ?, ?, ?, 'pending')`,
    ).bind(betId, input.groupId, input.question, userId, input.opponentId, input.judgeId, input.closesAt),
    db.prepare("INSERT INTO stakes (bet_id, user_id, side, amount) VALUES (?, ?, ?, ?)")
      .bind(betId, userId, input.side, input.amount),
  ]);
  return betId;
}

// Puts money on a market. Betting again on the same side adds to your stake.
export async function placeStake(betId: string, userId: string, side: Side, amount: number): Promise<void> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO stakes (bet_id, user_id, side, amount)
       SELECT b.id, ?2, ?3, ?4
         FROM bets b JOIN group_members m ON m.group_id = b.group_id AND m.user_id = ?2
        WHERE b.id = ?1 AND b.kind = 'market' AND b.status = 'open' AND b.closes_at > unixepoch()
          AND NOT ${isSubjectSql("?2")}
       ON CONFLICT (bet_id, user_id) DO UPDATE SET amount = amount + excluded.amount
        WHERE side = excluded.side AND amount + excluded.amount <= ?5`,
    )
    .bind(betId, userId, side, amount, MAX_STAKE * 100)
    .run();
  if (result.meta.changes > 0) return;

  // Nothing changed: work out why, to tell the user.
  const existing = await db
    .prepare("SELECT side FROM stakes WHERE bet_id = ? AND user_id = ?")
    .bind(betId, userId)
    .first<{ side: Side }>();
  const open = await db
    .prepare("SELECT 1 FROM bets WHERE id = ? AND kind = 'market' AND status = 'open' AND closes_at > unixepoch()")
    .bind(betId)
    .first();
  if (!open || !existing) throw new BetError("This bet isn't taking bets anymore.");
  if (existing.side !== side) {
    throw new BetError(`You already bet ${existing.side.toUpperCase()}. You can only add to that side.`);
  }
  throw new BetError("That's more than the most you can bet on one bet.");
}

// The challenged friend accepts (takes the other side for the same amount) or declines.
export async function respondToChallenge(betId: string, userId: string, accept: boolean): Promise<void> {
  const db = await getDB();
  if (!accept) {
    await db
      .prepare("UPDATE bets SET status = 'declined' WHERE id = ? AND opponent_id = ? AND status = 'pending'")
      .bind(betId, userId)
      .run();
    return;
  }
  const [update] = await db.batch([
    db.prepare(
      `UPDATE bets SET status = 'open'
        WHERE id = ?1 AND kind = 'challenge' AND opponent_id = ?2 AND status = 'pending'
          AND closes_at > unixepoch()`,
    ).bind(betId, userId),
    // Only does something if the bet is now open, so a late accept adds nothing.
    db.prepare(
      `INSERT OR IGNORE INTO stakes (bet_id, user_id, side, amount)
       SELECT s.bet_id, ?2, CASE s.side WHEN 'yes' THEN 'no' ELSE 'yes' END, s.amount
         FROM stakes s JOIN bets b ON b.id = s.bet_id AND s.user_id = b.created_by
        WHERE b.id = ?1 AND b.status = 'open' AND b.opponent_id = ?2`,
    ).bind(betId, userId),
  ]);
  if (update.meta.changes === 0) throw new BetError("This challenge can't be accepted anymore.");
}

// A bettor says what happened, in the 24 hours after the deadline. When every
// bettor has voted the same way, the bet resolves and the debts are written.
// (Old bets without a tiebreaker have no time limit.)
export async function castVote(betId: string, userId: string, outcome: Side): Promise<void> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO votes (bet_id, user_id, outcome)
       SELECT b.id, s.user_id, ?3
         FROM bets b JOIN stakes s ON s.bet_id = b.id AND s.user_id = ?2
        WHERE b.id = ?1 AND b.status = 'open' AND b.closes_at <= unixepoch()
          AND (NOT (${VOTING_OVER_SQL}) OR NOT ${HAS_TIEBREAKER_SQL})
       ON CONFLICT (bet_id, user_id) DO UPDATE SET outcome = excluded.outcome, updated_at = unixepoch()`,
    )
    .bind(betId, userId, outcome)
    .run();
  if (result.meta.changes === 0) throw new BetError("You can't vote on this bet right now.");

  await tryResolve(betId);
}

async function tryResolve(betId: string): Promise<void> {
  const db = await getDB();
  const [stakesRes, votesRes] = await db.batch([
    db.prepare("SELECT user_id, side, amount FROM stakes WHERE bet_id = ?").bind(betId),
    db.prepare("SELECT user_id, outcome FROM votes WHERE bet_id = ?").bind(betId),
  ]);
  const stakes = stakesRes.results as { user_id: string; side: Side; amount: number }[];
  const votes = new Map((votesRes.results as { user_id: string; outcome: Side }[]).map((v) => [v.user_id, v.outcome]));

  const outcome = votes.get(stakes[0]?.user_id ?? "");
  if (!outcome || !stakes.every((s) => votes.get(s.user_id) === outcome)) return;

  const debts = computeDebts(
    stakes.map((s) => ({ userId: s.user_id, side: s.side, amount: s.amount })),
    outcome,
  );

  // The UPDATE re-checks in SQL that every bettor still votes this way, so a
  // vote changed at the same moment can't slip through. The debts are only
  // written if the bet really did resolve to this outcome, and only once.
  await db.batch([
    db.prepare(
      `UPDATE bets SET status = 'resolved', outcome = ?2, resolved_at = unixepoch()
        WHERE id = ?1 AND status = 'open' AND closes_at <= unixepoch()
          AND NOT EXISTS (
            SELECT 1 FROM stakes s LEFT JOIN votes v ON v.bet_id = s.bet_id AND v.user_id = s.user_id
             WHERE s.bet_id = ?1 AND (v.outcome IS NULL OR v.outcome != ?2))`,
    ).bind(betId, outcome),
    ...debts.map((d) =>
      db.prepare(
        `INSERT OR IGNORE INTO debts (bet_id, kind, from_user, to_user, amount)
         SELECT ?1, 'bet', ?2, ?3, ?4 WHERE EXISTS
           (SELECT 1 FROM bets WHERE id = ?1 AND status = 'resolved' AND outcome = ?5 AND decided_by IS NULL)`,
      ).bind(betId, d.from, d.to, d.amount, outcome),
    ),
  ]);
}

// A tiebreaker gives their deciding vote, once the bettors' 24 hours to agree
// are over. They can change it until every tiebreaker has voted the same way;
// then the bet is decided, with its debts plus a fine from every bettor who
// voted differently.
export async function decideTiebreak(betId: string, userId: string, outcome: Side): Promise<void> {
  const db = await getDB();
  const result = await db
    .prepare(
      `INSERT INTO tiebreak_votes (bet_id, user_id, outcome)
       SELECT b.id, ?2, ?3 FROM bets b
        WHERE b.id = ?1 AND b.status = 'open' AND ${VOTING_OVER_SQL} AND ${isTiebreakerSql("?2")}
       ON CONFLICT (bet_id, user_id) DO UPDATE SET outcome = excluded.outcome, updated_at = unixepoch()`,
    )
    .bind(betId, userId, outcome)
    .run();
  if (result.meta.changes === 0) throw new BetError("You can't decide this bet.");

  await tryResolveTiebreak(betId, userId);
}

async function tryResolveTiebreak(betId: string, lastVoter: string): Promise<void> {
  const db = await getDB();
  // The bettors' votes can't change any more (the 24 hours are over), so these are final.
  const [betRes, tiebreakersRes, tiebreakVotesRes, stakesRes, votesRes] = await db.batch([
    db.prepare("SELECT g.currency FROM bets b JOIN groups g ON g.id = b.group_id WHERE b.id = ?").bind(betId),
    db.prepare(TIEBREAKER_IDS_SQL).bind(betId),
    db.prepare("SELECT user_id, outcome FROM tiebreak_votes WHERE bet_id = ?").bind(betId),
    db.prepare("SELECT user_id, side, amount FROM stakes WHERE bet_id = ?").bind(betId),
    db.prepare("SELECT user_id, outcome FROM votes WHERE bet_id = ?").bind(betId),
  ]);
  const currency = (betRes.results[0] as { currency: string } | undefined)?.currency ?? "SEK";
  const tiebreakers = (tiebreakersRes.results as { user_id: string }[]).map((t) => t.user_id);
  const tiebreakVotes = new Map(
    (tiebreakVotesRes.results as { user_id: string; outcome: Side }[]).map((v) => [v.user_id, v.outcome]),
  );
  const stakes = stakesRes.results as { user_id: string; side: Side; amount: number }[];
  const votes = votesRes.results as { user_id: string; outcome: Side }[];

  // Not decided until every tiebreaker has voted, and all the same way.
  const outcome = tiebreakVotes.get(tiebreakers[0] ?? "");
  if (!outcome || !tiebreakers.every((t) => tiebreakVotes.get(t) === outcome)) return;

  const owed: { kind: "bet" | "fine"; debt: Debt }[] = [
    ...computeDebts(stakes.map((s) => ({ userId: s.user_id, side: s.side, amount: s.amount })), outcome).map(
      (debt) => ({ kind: "bet" as const, debt }),
    ),
    ...computeFines(votes.map((v) => ({ userId: v.user_id, outcome: v.outcome })), outcome, fineFor(currency), tiebreakers).map(
      (debt) => ({ kind: "fine" as const, debt }),
    ),
  ];

  // Same idea as tryResolve: the UPDATE re-checks in SQL that every tiebreaker
  // still votes this way, only the first decision counts, and debts are only
  // written for the decision that actually went through.
  await db.batch([
    db.prepare(
      `UPDATE bets AS b SET status = 'resolved', outcome = ?2, decided_by = ?3, resolved_at = unixepoch()
        WHERE b.id = ?1 AND b.status = 'open' AND ${VOTING_OVER_SQL}
          AND NOT EXISTS (
            SELECT 1 FROM (${TIEBREAKER_IDS_SQL}) t
              LEFT JOIN tiebreak_votes v ON v.bet_id = ?1 AND v.user_id = t.user_id
             WHERE v.outcome IS NULL OR v.outcome != ?2)`,
    ).bind(betId, outcome, lastVoter),
    ...owed.map(({ kind, debt }) =>
      db.prepare(
        `INSERT OR IGNORE INTO debts (bet_id, kind, from_user, to_user, amount)
         SELECT ?1, ?2, ?3, ?4, ?5 WHERE EXISTS
           (SELECT 1 FROM bets WHERE id = ?1 AND status = 'resolved' AND outcome = ?6 AND decided_by = ?7)`,
      ).bind(betId, kind, debt.from, debt.to, debt.amount, outcome, lastVoter),
    ),
  ]);
}

// The creator calls the bet off before it resolves. Nobody owes anything.
export async function cancelBet(betId: string, userId: string): Promise<void> {
  const result = await (await getDB())
    .prepare(
      "UPDATE bets SET status = 'cancelled' WHERE id = ? AND created_by = ? AND status IN ('pending', 'open')",
    )
    .bind(betId, userId)
    .run();
  if (result.meta.changes === 0) throw new BetError("You can't cancel this bet.");
}

// Either person in a debt can tick it as paid (or untick it).
export async function setDebtPaid(
  userId: string,
  debt: { betId: string; kind: string; from: string; to: string },
  paid: boolean,
): Promise<void> {
  await (await getDB())
    .prepare(
      `UPDATE debts SET paid_at = CASE WHEN ?5 THEN unixepoch() ELSE NULL END
        WHERE bet_id = ?1 AND from_user = ?2 AND to_user = ?3 AND ?4 IN (from_user, to_user) AND kind = ?6`,
    )
    .bind(debt.betId, debt.from, debt.to, userId, paid ? 1 : 0, debt.kind)
    .run();
}
