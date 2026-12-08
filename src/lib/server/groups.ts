import "server-only";
import type { Currency } from "../money";
import { getDB, newId } from "./db";

// All group reads and writes. D1 has no per-row security rules, so every
// function here takes the user's id and checks membership itself. Only call
// these with the id from getSessionUser(), never an id sent by the browser.

export type GroupSummary = {
  id: string;
  name: string;
  currency: string;
  role: "owner" | "member";
  memberCount: number;
  // Bets you can still take part in (open markets, challenges you're in).
  activeBets: number;
};

export type GroupDetail = {
  id: string;
  name: string;
  inviteCode: string;
  currency: string;
  // net: what each member has won (+) or lost (-) over all resolved bets.
  members: { userId: string; name: string; avatarUrl: string | null; net: number; role: string }[];
};

export async function getMyGroups(userId: string): Promise<GroupSummary[]> {
  const { results } = await (await getDB())
    .prepare(
      `SELECT g.id, g.name, g.currency, me.role,
              (SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id) AS member_count,
              (SELECT COUNT(*) FROM bets b
                WHERE b.group_id = g.id AND b.closes_at > unixepoch()
                  AND NOT EXISTS (SELECT 1 FROM bet_subjects WHERE bet_id = b.id AND user_id = ?1)
                  AND ((b.kind = 'market' AND b.status = 'open')
                       OR (b.status IN ('pending', 'open') AND ?1 IN (b.created_by, b.opponent_id)))
              ) AS active_bets
         FROM group_members me JOIN groups g ON g.id = me.group_id
        WHERE me.user_id = ?1
        ORDER BY me.joined_at DESC`,
    )
    .bind(userId)
    .all<{ id: string; name: string; currency: string; role: "owner" | "member"; member_count: number; active_bets: number }>();

  return results.map((r) => ({
    id: r.id,
    name: r.name,
    currency: r.currency,
    role: r.role,
    memberCount: r.member_count,
    activeBets: r.active_bets,
  }));
}

// A group with its members, or null if it doesn't exist or you aren't in it.
export async function getGroupForMember(groupId: string, userId: string): Promise<GroupDetail | null> {
  const db = await getDB();
  const group = await db
    .prepare(
      `SELECT g.id, g.name, g.invite_code, g.currency
         FROM groups g JOIN group_members me ON me.group_id = g.id AND me.user_id = ?
        WHERE g.id = ?`,
    )
    .bind(userId, groupId)
    .first<{ id: string; name: string; invite_code: string; currency: string }>();
  if (!group) return null;

  const { results } = await db
    .prepare(
      `SELECT m.user_id, m.role, u.name, u.avatar_url,
              (SELECT COALESCE(SUM(CASE WHEN d.to_user = m.user_id THEN d.amount ELSE -d.amount END), 0)
                 FROM debts d JOIN bets b ON b.id = d.bet_id
                WHERE b.group_id = m.group_id AND m.user_id IN (d.from_user, d.to_user)) AS net
         FROM group_members m JOIN users u ON u.id = m.user_id
        WHERE m.group_id = ?
        ORDER BY net DESC, m.joined_at ASC`,
    )
    .bind(groupId)
    .all<{ user_id: string; net: number; role: string; name: string; avatar_url: string | null }>();

  return {
    id: group.id,
    name: group.name,
    inviteCode: group.invite_code,
    currency: group.currency,
    members: results.map((m) => ({
      userId: m.user_id,
      name: m.name,
      avatarUrl: m.avatar_url,
      net: m.net,
      role: m.role,
    })),
  };
}

// 6 characters, without look-alikes such as 0/O and 1/I/L.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function generateInviteCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return [...bytes].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

export async function createGroup(userId: string, name: string, currency: Currency): Promise<string> {
  const db = await getDB();
  // Retry in the very rare case the random code is already taken.
  for (let attempt = 0; attempt < 5; attempt++) {
    const groupId = newId();
    try {
      // batch() runs both statements in one transaction: both happen, or neither.
      await db.batch([
        db.prepare("INSERT INTO groups (id, name, invite_code, created_by, currency) VALUES (?, ?, ?, ?, ?)")
          .bind(groupId, name, generateInviteCode(), userId, currency),
        db.prepare("INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, 'owner')")
          .bind(groupId, userId),
      ]);
      return groupId;
    } catch (e) {
      if (!String(e).includes("UNIQUE constraint failed: groups.invite_code")) throw e;
    }
  }
  throw new Error("Could not create the group, please try again.");
}

// Joins the group with this code. Returns its id, or null if no group has it.
export async function joinGroupByCode(userId: string, code: string): Promise<string | null> {
  const db = await getDB();
  const group = await db
    .prepare("SELECT id FROM groups WHERE invite_code = ?")
    .bind(code)
    .first<{ id: string }>();
  if (!group) return null;

  // OR IGNORE: joining a group you're already in just takes you to it.
  await db
    .prepare("INSERT OR IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)")
    .bind(group.id, userId)
    .run();
  return group.id;
}

export async function leaveGroup(userId: string, groupId: string): Promise<void> {
  const db = await getDB();
  await db.batch([
    db.prepare("DELETE FROM group_members WHERE group_id = ? AND user_id = ?").bind(groupId, userId),
    // A group nobody is in anymore is removed.
    db.prepare(
      "DELETE FROM groups WHERE id = ? AND NOT EXISTS (SELECT 1 FROM group_members WHERE group_id = ?)",
    ).bind(groupId, groupId),
  ]);
}
