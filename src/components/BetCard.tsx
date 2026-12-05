import Link from "next/link";
import { betPhase, yesPercent, type BetSummary, type Phase } from "@/lib/bets";
import { formatMoney, formatSigned } from "@/lib/money";
import { LocalTime } from "./LocalTime";

// A small colored label saying where the bet is, from your point of view.
const chips: Record<Phase, { text: string; className: string }> = {
  "challenge-for-you": { text: "Challenge for you", className: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  "waiting-for-opponent": { text: "Waiting for answer", className: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  expired: { text: "Expired", className: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400" },
  betting: { text: "Open", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" },
  "vote-now": { text: "Vote now", className: "bg-indigo-600 text-white" },
  disputed: { text: "Disputed", className: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300" },
  "waiting-for-votes": { text: "Waiting for votes", className: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  voting: { text: "Voting", className: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  "you-decide": { text: "You decide", className: "bg-indigo-600 text-white" },
  tiebreak: { text: "Tiebreak", className: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  resolved: { text: "Resolved", className: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  cancelled: { text: "Cancelled", className: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400" },
  declined: { text: "Declined", className: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400" },
};

export function PhaseChip({ phase }: { phase: Phase }) {
  const chip = chips[phase];
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${chip.className}`}>
      {chip.text}
    </span>
  );
}

// One bet as a tappable card: who/where, the question, the money on each
// side, and what you need to do next.
export function BetCard({ bet, userId, showGroup = true }: { bet: BetSummary; userId: string; showGroup?: boolean }) {
  const phase = betPhase(bet, userId);
  const yes = yesPercent(bet);
  const pot = bet.yesTotal + bet.noTotal;
  const finished = bet.status === "resolved" || bet.status === "cancelled" || bet.status === "declined";

  return (
    <Link
      href={`/bets/${bet.id}`}
      className="block rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 active:scale-[0.99] dark:bg-slate-900 dark:ring-slate-800"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="truncate text-xs font-medium text-indigo-600 dark:text-indigo-400">
          {showGroup && `${bet.groupName} · `}
          {bet.kind === "challenge"
            ? `1v1: ${bet.creatorName.split(" ")[0]} vs ${bet.opponentName?.split(" ")[0] ?? "?"}`
            : `by ${bet.creatorName.split(" ")[0]}`}
        </p>
        <PhaseChip phase={phase} />
      </div>
      <h3 className="mt-1 text-base font-semibold leading-snug">{bet.question}</h3>

      {bet.kind === "market" && !finished && (
        <>
          {/* The bar: its green part is as wide as the share of money on YES. */}
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-rose-200 dark:bg-rose-900">
            <div className="h-full bg-emerald-500" style={{ width: `${yes}%` }} />
          </div>
          <div className="mt-1 flex justify-between text-xs text-slate-500">
            <span>{pot > 0 ? `${yes}% yes` : "No bets yet"}</span>
            <span>Pot {formatMoney(pot, bet.currency)}</span>
          </div>
        </>
      )}

      <div className="mt-2 flex flex-wrap justify-between gap-x-3 text-xs text-slate-500">
        {bet.status === "resolved" ? (
          <span>
            Outcome: <strong>{bet.outcome?.toUpperCase()}</strong>
            {bet.myStake && (
              <span className={bet.myResult >= 0 ? " text-emerald-600" : " text-rose-600"}>
                {" "}· you {formatSigned(bet.myResult, bet.currency)}
              </span>
            )}
          </span>
        ) : (
          <span>
            {bet.myStake
              ? `You: ${formatMoney(bet.myStake.amount, bet.currency)} on ${bet.myStake.side.toUpperCase()}`
              : bet.kind === "challenge"
                ? `${formatMoney(Math.max(bet.yesTotal, bet.noTotal), bet.currency)} each`
                : "You haven't bet"}
          </span>
        )}
        {!finished && (
          <span>
            {phase === "betting" || phase === "challenge-for-you" || phase === "waiting-for-opponent" ? "Closes " : "Closed "}
            <LocalTime at={bet.closesAt} />
          </span>
        )}
      </div>
    </Link>
  );
}
