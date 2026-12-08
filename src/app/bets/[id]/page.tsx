import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { Avatar } from "@/components/Avatar";
import { PhaseChip } from "@/components/BetCard";
import { DebtList } from "@/components/DebtList";
import { CancelBetButton, ChallengeResponse, StakeForm, VotePanel } from "@/components/BetForms";
import { LocalTime } from "@/components/LocalTime";
import { cardClass } from "@/components/styles";
import { requireUser } from "@/lib/auth";
import { betPhase, joinNames, tiebreakerNames, yesPercent } from "@/lib/bets";
import { formatMoney } from "@/lib/money";
import { getBetForMember, type BetDetail } from "@/lib/server/bets";

export default function BetPage({ params }: PageProps<"/bets/[id]">) {
  return (
    <AppShell active="bets">
      <Suspense fallback={<p className="text-slate-500">Loading bet…</p>}>
        <Bet params={params} />
      </Suspense>
    </AppShell>
  );
}

const sectionTitle = "mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500";

async function Bet({ params }: Pick<PageProps<"/bets/[id]">, "params">) {
  const { id } = await params;
  const user = await requireUser(`/bets/${id}`);

  // Not a real bet, not your group, or it's a secret bet about you: 404.
  const bet = await getBetForMember(id, user.id);
  if (!bet) notFound();

  const phase = betPhase(bet, user.id);
  const money = (minor: number) => formatMoney(minor, bet.currency);
  const pot = bet.yesTotal + bet.noTotal;
  const isCreator = bet.createdBy === user.id;
  const canCancel = isCreator && (bet.status === "open" || bet.status === "pending");

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <Link href={`/groups/${bet.groupId}`} className="text-sm text-slate-500">← {bet.groupName}</Link>
        <div className="mt-2 flex items-start justify-between gap-3">
          <h1 className="text-2xl font-bold leading-tight">{bet.question}</h1>
          <PhaseChip phase={phase} />
        </div>
        <p className="mt-1 text-sm text-slate-500">
          {bet.kind === "challenge"
            ? `1v1: ${bet.creatorName} challenged ${bet.opponentName ?? "someone"}`
            : `Market by ${bet.creatorName}`}
          {bet.subjects.length > 0 && ` · about ${joinNames(bet.subjects.map((p) => p.name))}`}
          {bet.judgeName && ` · judge ${bet.judgeName}`}
          {(bet.status === "open" || bet.status === "pending") && (
            <>
              {" · "}
              {phase === "betting" || bet.status === "pending" ? "closes" : "closed"} <LocalTime at={bet.closesAt} />
            </>
          )}
        </p>
      </div>

      {/* The money on each side. */}
      <section className={`${cardClass} p-4`}>
        <div className="flex justify-between text-sm font-semibold">
          <span className="text-emerald-700 dark:text-emerald-400">YES {money(bet.yesTotal)}</span>
          <span className="text-rose-700 dark:text-rose-400">NO {money(bet.noTotal)}</span>
        </div>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-rose-200 dark:bg-rose-900">
          <div className="h-full bg-emerald-500" style={{ width: `${yesPercent(bet)}%` }} />
        </div>
        <p className="mt-2 text-center text-sm text-slate-500">
          Pot {money(pot)} · {bet.bettorCount} {bet.bettorCount === 1 ? "bettor" : "bettors"}
        </p>
      </section>

      <Action bet={bet} userId={user.id} phase={phase} />

      {bet.status === "resolved" && <Settlement bet={bet} userId={user.id} />}

      {bet.stakes.length > 0 && (
        <section>
          <h2 className={sectionTitle}>Bets</h2>
          <ul className={`${cardClass} divide-y divide-slate-200 dark:divide-slate-800`}>
            {bet.stakes.map((s) => {
              const v = bet.votes.find((x) => x.userId === s.userId);
              return (
                <li key={s.userId} className="flex items-center gap-3 p-3">
                  <Avatar name={s.name} url={s.avatarUrl} size={32} />
                  <span className="flex-1 truncate font-medium">
                    {s.name}
                    {s.userId === user.id && <span className="text-slate-400"> (you)</span>}
                  </span>
                  {v && bet.status === "open" && (
                    <span className="text-xs text-slate-500">voted {v.outcome.toUpperCase()}</span>
                  )}
                  <span
                    className={`text-sm font-semibold ${s.side === "yes" ? "text-emerald-600" : "text-rose-600"}`}
                  >
                    {money(s.amount)} {s.side.toUpperCase()}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {canCancel && <CancelBetButton betId={bet.id} />}
    </div>
  );
}

// What you can do right now, depending on where the bet is.
function Action({ bet, userId, phase }: { bet: BetDetail; userId: string; phase: ReturnType<typeof betPhase> }) {
  const money = (minor: number) => formatMoney(minor, bet.currency);
  const box = `${cardClass} space-y-3 p-4`;

  switch (phase) {
    case "betting":
      if (bet.kind !== "market") {
        return <p className={`${box} text-sm text-slate-500`}>Challenge accepted. Voting opens at the deadline.</p>;
      }
      return (
        <section className={box}>
          <h2 className="font-semibold">{bet.myStake ? "Add to your bet" : "Place your bet"}</h2>
          {bet.myStake && (
            <p className="text-sm text-slate-500">
              You have {money(bet.myStake.amount)} on {bet.myStake.side.toUpperCase()}.
            </p>
          )}
          <StakeForm betId={bet.id} currency={bet.currency} mySide={bet.myStake?.side ?? null} />
          <p className="text-xs text-slate-500">
            Real money, paid between you outside the app once the bet is settled.
          </p>
        </section>
      );
    case "challenge-for-you": {
      const creatorStake = bet.stakes.find((s) => s.userId === bet.createdBy);
      if (!creatorStake) return null;
      const yourSide = creatorStake.side === "yes" ? "NO" : "YES";
      return (
        <section className={box}>
          <h2 className="font-semibold">{bet.creatorName.split(" ")[0]} challenged you! ⚔️</h2>
          <ChallengeResponse
            betId={bet.id}
            summary={`They bet ${money(creatorStake.amount)} on ${creatorStake.side.toUpperCase()}. Accept to take ${yourSide} for ${money(creatorStake.amount)}.`}
          />
        </section>
      );
    }
    case "waiting-for-opponent":
      return (
        <p className={`${box} text-sm text-slate-500`}>
          Waiting for {bet.opponentName ?? "your friend"} to accept. If they don&apos;t before the
          deadline, the challenge expires.
        </p>
      );
    case "expired":
      return <p className={`${box} text-sm text-slate-500`}>Nobody accepted before the deadline. Nothing is owed.</p>;
    case "vote-now":
    case "waiting-for-votes":
    case "disputed":
    case "voting": {
      const waitingOn = bet.stakes.filter((s) => !bet.votes.some((v) => v.userId === s.userId)).map((s) => s.name.split(" ")[0]);
      const tiebreaker = tiebreakerNames(bet);
      const several = bet.tiebreakers.length > 1;
      return (
        <section className={box}>
          <h2 className="font-semibold">
            {phase === "disputed" ? "Votes don't agree yet ⚖️" : "Time to decide what happened"}
          </h2>
          <p className="text-sm text-slate-500">
            {phase === "disputed"
              ? "The bet only settles when every bettor votes the same way. Talk it out, then change your vote if you need to."
              : "The bet settles when every bettor has voted the same way."}
            {waitingOn.length > 0 && ` Waiting on: ${waitingOn.join(", ")}.`}
          </p>
          {bet.tiebreakers.length > 0 && (
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
              ⚖️ Agree by <LocalTime at={bet.votingEndsAt} />. If you don&apos;t, {tiebreaker}{" "}
              {several ? "decide together (they all have to agree)" : "gets the deciding vote"}, and
              everyone who voted differently from them pays a{" "}
              <strong>{money(bet.fine)} fine</strong> to those who voted right.
            </p>
          )}
          {bet.stakes.length === 0 && (
            <p className="text-sm text-slate-500">Nobody bet on this one.{bet.createdBy === userId && " You can cancel it below."}</p>
          )}
          {bet.myStake && (
            <VotePanel
              betId={bet.id}
              myVote={bet.myVote}
              mode="vote"
              tiebreakerNames={tiebreaker}
              severalTiebreakers={several}
              fineText={money(bet.fine)}
            />
          )}
        </section>
      );
    }
    case "you-decide": {
      const others = bet.tiebreakers.filter((t) => t.id !== userId);
      const several = others.length > 0;
      return (
        <section className={box}>
          <h2 className="font-semibold">
            {several ? "You decide, together ⚖️" : "You have the deciding vote ⚖️"}
          </h2>
          <p className="text-sm text-slate-500">
            {bet.kind === "market"
              ? `This bet was about ${several ? `you and ${joinNames(others.map((o) => o.name))}` : "you"}, and the bettors couldn't agree on what happened within 24 hours.`
              : "You're the judge of this 1v1, and the two players couldn't agree on what happened within 24 hours."}{" "}
            {several
              ? "So you decide, and you all have to vote the same way before it's settled."
              : "So you decide."}{" "}
            Anyone who voted differently pays a {money(bet.fine)} fine.
          </p>
          {several && <TiebreakVotes bet={bet} userId={userId} />}
          <VotePanel
            betId={bet.id}
            myVote={bet.myTiebreakVote}
            mode="decide"
            tiebreakerNames={tiebreakerNames(bet)}
            severalTiebreakers={several}
            fineText={money(bet.fine)}
          />
        </section>
      );
    }
    case "tiebreak":
      return (
        <section className={box}>
          <h2 className="font-semibold">Tiebreak ⚖️</h2>
          <p className="text-sm text-slate-500">
            The bettors didn&apos;t agree within 24 hours, so <strong>{tiebreakerNames(bet)}</strong> now{" "}
            {bet.tiebreakers.length > 1 ? "decide. They all have to vote the same way." : "decides."} Everyone
            who voted differently from them pays a {money(bet.fine)} fine to those who voted the same.
            {bet.myVote && ` You voted ${bet.myVote.toUpperCase()}.`}
          </p>
          {bet.tiebreakers.length > 1 && <TiebreakVotes bet={bet} userId={userId} />}
        </section>
      );
    case "cancelled":
      return <p className={`${box} text-sm text-slate-500`}>This bet was cancelled. Nobody owes anything.</p>;
    case "declined":
      return <p className={`${box} text-sm text-slate-500`}>{bet.opponentName ?? "They"} declined the challenge.</p>;
    case "resolved":
      return (
        <section className={`${box} text-center`}>
          <p className="text-sm text-slate-500">
            {bet.decidedBy
              ? `Decided in a tiebreak by ${joinNames(bet.tiebreakers.map((t) => (t.id === userId ? "you" : t.name)))}`
              : "Everyone agreed"}
          </p>
          <p className={`text-3xl font-bold ${bet.outcome === "yes" ? "text-emerald-600" : "text-rose-600"}`}>
            {bet.outcome?.toUpperCase()}
          </p>
          {bet.myStake && (
            <p className={`font-semibold ${bet.myResult >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
              You {bet.myResult >= 0 ? "won" : "lost"} {money(Math.abs(bet.myResult))}
            </p>
          )}
        </section>
      );
  }
}

// Where the tiebreakers' votes stand, when there are several of them.
function TiebreakVotes({ bet, userId }: { bet: BetDetail; userId: string }) {
  return (
    <ul className="space-y-1 text-sm">
      {bet.tiebreakers.map((t) => {
        const v = bet.tiebreakVotes.find((x) => x.userId === t.id);
        return (
          <li key={t.id} className="flex justify-between gap-3">
            <span>{t.id === userId ? "You" : t.name}</span>
            <span className={v ? (v.outcome === "yes" ? "font-semibold text-emerald-600" : "font-semibold text-rose-600") : "text-slate-400"}>
              {v ? v.outcome.toUpperCase() : "hasn't voted"}
            </span>
          </li>
        );
      })}
      {bet.tiebreakDisputed && (
        <li className="pt-1 text-rose-600">
          {bet.tiebreakers.some((t) => t.id === userId)
            ? "You don't agree yet. Talk it out, then change your vote."
            : "They don't agree yet."}
        </li>
      )}
    </ul>
  );
}

// Who owes whom. Paid outside the app; either person ticks it off.
function Settlement({ bet, userId }: { bet: BetDetail; userId: string }) {
  const money = (minor: number) => formatMoney(minor, bet.currency);
  if (bet.debts.length === 0) {
    return <p className="text-sm text-slate-500">Everyone was on the same side, so nobody owes anything.</p>;
  }
  const fined = bet.debts.some((d) => d.kind === "fine");
  return (
    <section>
      <h2 className={sectionTitle}>Settle up</h2>
      {fined && (
        <p className="mb-2 text-sm text-slate-500">
          Fines are {money(bet.fine)} from each person who voted differently from the tiebreak, split
          between those who voted right.
        </p>
      )}
      <DebtList debts={bet.debts.map((d) => ({ ...d, betId: bet.id }))} currency={bet.currency} userId={userId} />
    </section>
  );
}
