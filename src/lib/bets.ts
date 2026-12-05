import type { Side } from "./money";

// The shape of a bet as pages see it. Made by src/lib/server/bets.ts.
// Money is in minor units (öre / cents); times are unix seconds.
export type BetSummary = {
  id: string;
  groupId: string;
  groupName: string;
  currency: string;
  kind: "market" | "challenge";
  question: string;
  createdBy: string;
  creatorName: string;
  subjectUserId: string | null;
  subjectName: string | null;
  opponentId: string | null;
  opponentName: string | null;
  // The judge of a 1v1 challenge.
  judgeId: string | null;
  judgeName: string | null;
  // Who decides if the bettors can't agree: the person a market is about, or
  // the judge of a challenge.
  tiebreakerId: string | null;
  tiebreakerName: string | null;
  // Set when the bet was settled by the tiebreaker instead of by agreement.
  decidedBy: string | null;
  closesAt: number;
  // Bettors must agree by this time, or the tiebreaker decides.
  votingEndsAt: number;
  // The fine for voting differently from the tiebreaker, in minor units.
  fine: number;
  status: "pending" | "open" | "resolved" | "cancelled" | "declined";
  outcome: Side | null;
  yesTotal: number;
  noTotal: number;
  bettorCount: number;
  voteCount: number;
  // True when at least two bettors voted differently.
  disputed: boolean;
  myStake: { side: Side; amount: number } | null;
  myVote: Side | null;
  // What you won (+) or lost (-) once it's resolved.
  myResult: number;
};

// Where a bet is right now, from your point of view. Drives the chip on each
// card and what the bet page lets you do.
export type Phase =
  | "challenge-for-you" // someone challenged you; accept or decline
  | "waiting-for-opponent" // you challenged someone; they haven't answered
  | "expired" // a challenge nobody answered before the deadline
  | "betting" // open, before the deadline
  | "vote-now" // deadline passed, you bet, you haven't voted
  | "disputed" // votes don't agree yet
  | "waiting-for-votes" // you voted, others haven't yet
  | "voting" // deadline passed, you didn't bet (you can only watch)
  | "you-decide" // bettors didn't agree in time, and you're the tiebreaker
  | "tiebreak" // bettors didn't agree in time; waiting for the tiebreaker
  | "resolved"
  | "cancelled"
  | "declined";

export function betPhase(bet: BetSummary, userId: string, now = Date.now() / 1000): Phase {
  if (bet.status === "resolved" || bet.status === "cancelled" || bet.status === "declined") {
    return bet.status;
  }
  const closed = bet.closesAt <= now;
  if (bet.status === "pending") {
    if (closed) return "expired";
    return bet.opponentId === userId ? "challenge-for-you" : "waiting-for-opponent";
  }
  if (!closed) return "betting";
  if (bet.tiebreakerId && bet.votingEndsAt <= now) {
    return bet.tiebreakerId === userId ? "you-decide" : "tiebreak";
  }
  if (bet.disputed) return "disputed";
  if (!bet.myStake) return "voting";
  return bet.myVote ? "waiting-for-votes" : "vote-now";
}

// The YES chance is the share of the money that's on YES, as a percent.
export function yesPercent(bet: Pick<BetSummary, "yesTotal" | "noTotal">): number {
  const total = bet.yesTotal + bet.noTotal;
  if (total === 0) return 50;
  return Math.round((bet.yesTotal / total) * 100);
}

export const MAX_STAKE = 100_000; // whole kr / € / $ per bet

// How long bettors have after the deadline to agree before the tiebreak.
export const VOTE_WINDOW_SECONDS = 24 * 60 * 60;
