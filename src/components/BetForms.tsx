"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import {
  cancelBet,
  createBet,
  decideTiebreak,
  placeStake,
  respondToChallenge,
  vote,
  type FormState,
} from "@/app/actions";
import { MAX_STAKE } from "@/lib/bets";
import type { Side } from "@/lib/money";
import { NAME_FALLBACK, QUESTION_IDEAS, QUESTION_IDEA_SECONDS } from "@/lib/question-ideas";
import { buttonClass, inputClass } from "./styles";

const yesButton =
  "min-h-12 rounded-xl font-semibold active:scale-95 disabled:opacity-50 bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300";
const noButton =
  "min-h-12 rounded-xl font-semibold active:scale-95 disabled:opacity-50 bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300";

function ErrorText({ state }: { state: FormState }) {
  return state.error ? (
    <p className="text-sm text-rose-600">{state.error}</p>
  ) : null;
}

function AmountInput({
  currency,
  defaultValue,
}: {
  currency: string;
  defaultValue?: number;
}) {
  return (
    <div className="relative">
      <input
        name="amount"
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_STAKE}
        step={1}
        defaultValue={defaultValue}
        placeholder="50"
        required
        className={`${inputClass} pr-16`}
      />
      <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-slate-500">
        {currency}
      </span>
    </div>
  );
}

// ---- Making a bet ----

// Steps through the example questions in src/lib/question-ideas.ts, one every
// few seconds, for the "Question" box's grey hint text.
// Each time, {name} becomes the first name of a random group member.
function useRotatingQuestionIdea(names: string[]): string {
  // The first one isn't random, so the server and the browser draw the same
  // page; randomness starts with the first change.
  const [idea, setIdea] = useState({ index: 0, name: names[0] ?? NAME_FALLBACK });

  useEffect(() => {
    if (QUESTION_IDEAS.length < 2 && names.length < 2) return;
    const timer = setInterval(() => {
      setIdea((prev) => {
        // A different name than last time, when there's more than one.
        const others = names.length > 1 ? names.filter((n) => n !== prev.name) : names;
        const name = others[Math.floor(Math.random() * others.length)] ?? NAME_FALLBACK;
        return { index: (prev.index + 1) % Math.max(QUESTION_IDEAS.length, 1), name };
      });
    }, QUESTION_IDEA_SECONDS * 1000);
    return () => clearInterval(timer);
  }, [names]);

  const question = QUESTION_IDEAS[idea.index] ?? "Will {name} be late on Friday?";
  return question.replaceAll("{name}", idea.name);
}

export function NewBetForm({
  groupId,
  currency,
  members,
}: {
  groupId: string;
  currency: string;
  members: { userId: string; name: string }[]; // everyone but you
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    createBet,
    {}
  );
  const [kind, setKind] = useState<"market" | "challenge">("market");
  // The judge can't be the opponent, so the judge list depends on this.
  const [opponentId, setOpponentId] = useState("");
  // useMemo keeps the same list between renders, so the timer isn't restarted.
  const firstNames = useMemo(
    () => [...new Set(members.map((m) => m.name.trim().split(/\s+/)[0]).filter(Boolean))],
    [members]
  );
  const questionIdea = useRotatingQuestionIdea(firstNames);

  // datetime-local gives a time without a time zone. Turn it into an exact
  // moment here in the browser, which knows the user's time zone.
  function submit(formData: FormData) {
    const local = String(formData.get("deadline") ?? "");
    formData.set("closesAt", local ? String(new Date(local).getTime()) : "");
    return action(formData);
  }

  const tab = (value: typeof kind, label: string) => (
    <button
      type="button"
      onClick={() => setKind(value)}
      aria-pressed={kind === value}
      className={`min-h-11 rounded-lg text-sm font-semibold ${
        kind === value
          ? "bg-white shadow-sm dark:bg-slate-700"
          : "text-slate-500"
      }`}
    >
      {label}
    </button>
  );

  return (
    <form action={submit} className="space-y-5">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="kind" value={kind} />

      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        {tab("market", "Market")}
        {tab("challenge", "1v1 challenge")}
      </div>
      <p className="-mt-2 text-sm text-slate-500">
        {kind === "market"
          ? "Everyone in the group can bet any amount on YES or NO. Winners split the losers' money."
          : "Challenge one friend. If they accept, they take the other side for the same amount."}
      </p>

      <div className="space-y-1">
        <label htmlFor="question" className="text-sm font-semibold">
          Question
        </label>
        <input
          id="question"
          name="question"
          placeholder={questionIdea}
          maxLength={140}
          required
          className={inputClass}
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="deadline" className="text-sm font-semibold">
          Deadline
        </label>
        <input
          id="deadline"
          name="deadline"
          type="datetime-local"
          required
          className={inputClass}
        />
        <p className="text-xs text-slate-500">
          Betting stops here. After it, everyone who bet votes on what happened.
        </p>
      </div>

      {kind === "market" ? (
        <fieldset className="space-y-1">
          <legend className="text-sm font-semibold">Who is it about?</legend>
          {members.length === 0 ? (
            <p className="text-sm text-slate-500">
              Invite a friend to the group first.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {members.map((m) => (
                <label
                  key={m.userId}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-medium ring-1 ring-slate-300 has-checked:bg-indigo-100 has-checked:text-indigo-800 has-checked:ring-indigo-500 dark:ring-slate-700 dark:has-checked:bg-indigo-950 dark:has-checked:text-indigo-200"
                >
                  <input
                    type="checkbox"
                    name="subjectIds"
                    value={m.userId}
                    className="size-4 accent-indigo-600"
                  />
                  {m.name}
                </label>
              ))}
            </div>
          )}
          <p className="text-xs text-slate-500">
            Pick one or more. They won&apos;t see this bet until it&apos;s
            settled. 🤫 If the bettors can&apos;t agree on what happened, they
            get the deciding vote, and they all have to agree.
          </p>
        </fieldset>
      ) : (
        <>
          <div className="space-y-1">
            <label htmlFor="opponentId" className="text-sm font-semibold">
              Challenge
            </label>
            {members.length < 2 ? (
              <p className="text-sm text-slate-500">
                A 1v1 needs a judge too, so the group needs at least 3 people.
                Invite more friends first.
              </p>
            ) : (
              <select
                id="opponentId"
                name="opponentId"
                required
                value={opponentId}
                onChange={(e) => setOpponentId(e.target.value)}
                className={inputClass}
              >
                <option value="" disabled>
                  Pick a friend
                </option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          {members.length >= 2 && (
            <div className="space-y-1">
              <label htmlFor="judgeId" className="text-sm font-semibold">
                Judge
              </label>
              <select
                id="judgeId"
                name="judgeId"
                required
                defaultValue=""
                key={opponentId}
                className={inputClass}
              >
                <option value="" disabled>
                  Pick a judge
                </option>
                {members
                  .filter((m) => m.userId !== opponentId)
                  .map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.name}
                    </option>
                  ))}
              </select>
              <p className="text-xs text-slate-500">
                If you two can&apos;t agree on what happened, the judge decides.
              </p>
            </div>
          )}
          <fieldset className="space-y-1">
            <legend className="text-sm font-semibold">Your side</legend>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex min-h-12 items-center justify-center gap-2 rounded-xl ring-1 ring-slate-300 has-checked:bg-emerald-100 has-checked:ring-emerald-500 dark:ring-slate-700 dark:has-checked:bg-emerald-950">
                <input
                  type="radio"
                  name="side"
                  value="yes"
                  required
                  className="sr-only"
                />{" "}
                Yes
              </label>
              <label className="flex min-h-12 items-center justify-center gap-2 rounded-xl ring-1 ring-slate-300 has-checked:bg-rose-100 has-checked:ring-rose-500 dark:ring-slate-700 dark:has-checked:bg-rose-950">
                <input
                  type="radio"
                  name="side"
                  value="no"
                  className="sr-only"
                />{" "}
                No
              </label>
            </div>
          </fieldset>
          <div className="space-y-1">
            <label className="text-sm font-semibold">Amount each</label>
            <AmountInput currency={currency} />
          </div>
        </>
      )}

      <ErrorText state={state} />
      <button className={`${buttonClass} w-full`} disabled={pending}>
        {pending
          ? "Creating…"
          : kind === "market"
          ? "Create bet"
          : "Send challenge"}
      </button>
    </form>
  );
}

// ---- Betting on a market ----

export function StakeForm({
  betId,
  currency,
  mySide,
}: {
  betId: string;
  currency: string;
  mySide: Side | null;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    placeStake,
    {}
  );
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="betId" value={betId} />
      <AmountInput currency={currency} />
      <div className="grid grid-cols-2 gap-2">
        <button
          name="side"
          value="yes"
          className={yesButton}
          disabled={pending || mySide === "no"}
        >
          {mySide === "yes" ? "Add to YES" : "Bet YES"}
        </button>
        <button
          name="side"
          value="no"
          className={noButton}
          disabled={pending || mySide === "yes"}
        >
          {mySide === "no" ? "Add to NO" : "Bet NO"}
        </button>
      </div>
      <ErrorText state={state} />
    </form>
  );
}

// ---- Answering a 1v1 challenge ----

export function ChallengeResponse({
  betId,
  summary,
}: {
  betId: string;
  summary: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    respondToChallenge,
    {}
  );
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="betId" value={betId} />
      <p className="text-sm">{summary}</p>
      <div className="grid grid-cols-2 gap-2">
        <button
          name="answer"
          value="accept"
          className={buttonClass}
          disabled={pending}
        >
          Accept
        </button>
        <button
          name="answer"
          value="decline"
          className="min-h-12 rounded-xl font-semibold ring-1 ring-slate-300 active:scale-95 dark:ring-slate-700"
          disabled={pending}
        >
          Decline
        </button>
      </div>
      <ErrorText state={state} />
    </form>
  );
}

// ---- Voting on the outcome, behind an honesty pledge ----

// mode "vote": a bettor votes (and can change it) during the 24 hours after the deadline.
// mode "decide": a tiebreaker gives the deciding vote once those 24 hours are
// over. With several tiebreakers, it's decided once they all vote the same.
export function VotePanel({
  betId,
  myVote,
  mode,
  tiebreakerNames,
  severalTiebreakers,
  fineText,
}: {
  betId: string;
  myVote: Side | null;
  mode: "vote" | "decide";
  tiebreakerNames: string; // e.g. "Anna and Bo"
  severalTiebreakers: boolean;
  fineText: string; // e.g. "50 kr"
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    mode === "decide" ? decideTiebreak : vote,
    {}
  );
  const [promised, setPromised] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  // Close the pledge window once a vote went through.
  useEffect(() => {
    if (!state.error) dialog.current?.close();
  }, [state]);

  function open() {
    setPromised(false);
    dialog.current?.showModal();
  }

  return (
    <>
      <button type="button" onClick={open} className={`${buttonClass} w-full`}>
        {mode === "decide"
          ? myVote
            ? `You voted ${myVote.toUpperCase()}. Change vote`
            : "Give the deciding vote"
          : myVote
          ? `You voted ${myVote.toUpperCase()}. Change vote`
          : "Vote on the outcome"}
      </button>

      <dialog
        ref={dialog}
        className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-2xl bg-white p-0 text-slate-900 backdrop:bg-black/60 dark:bg-slate-900 dark:text-slate-100"
      >
        <form action={action} className="space-y-4 p-5">
          <input type="hidden" name="betId" value={betId} />
          <div className="text-center">
            <p className="text-4xl">🤝</p>
            <h2 className="mt-2 text-xl font-bold">Honesty pledge</h2>
          </div>
          {mode === "decide" ? (
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Be honest and forthright. The bettors couldn&apos;t agree, so{" "}
              {severalTiebreakers ? (
                <>
                  <strong>{tiebreakerNames}</strong> decide the bet together.
                  It&apos;s only decided once you all vote the same way.
                </>
              ) : (
                <>
                  <strong>your vote decides</strong> the bet.
                </>
              )}{" "}
              Everyone who voted differently pays a{" "}
              <strong>{fineText} fine</strong> to those who voted right. Vote
              for what really happened.
            </p>
          ) : (
            <>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Be honest and forthright. Real money and real friendships depend
                on your vote. The bet settles when{" "}
                <strong>everyone who bet</strong> agrees on what happened, so
                vote for what really happened, not for what pays you.
              </p>
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                <p className="font-semibold">⚖️ Tiebreak rule</p>
                <p className="mt-1">
                  If you don&apos;t all agree within 24 hours of the deadline,{" "}
                  <strong>{tiebreakerNames}</strong>{" "}
                  {severalTiebreakers
                    ? "decide together (they all have to agree)"
                    : "gets the deciding vote"}
                  . If you voted differently from them, you pay a{" "}
                  <strong>{fineText} fine</strong> to those who voted right.
                </p>
              </div>
            </>
          )}
          <label className="flex items-start gap-3 rounded-xl bg-slate-100 p-3 text-sm font-medium dark:bg-slate-800">
            <input
              type="checkbox"
              name="pledge"
              checked={promised}
              onChange={(e) => setPromised(e.target.checked)}
              className="mt-0.5 size-5 accent-indigo-600"
            />
            I promise to vote honestly.
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              name="outcome"
              value="yes"
              className={yesButton}
              disabled={!promised || pending}
            >
              It happened (YES)
            </button>
            <button
              name="outcome"
              value="no"
              className={noButton}
              disabled={!promised || pending}
            >
              It didn&apos;t (NO)
            </button>
          </div>
          <ErrorText state={state} />
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="w-full py-2 text-sm text-slate-500"
          >
            Not now
          </button>
        </form>
      </dialog>
    </>
  );
}

// ---- Calling a bet off ----

export function CancelBetButton({ betId }: { betId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    cancelBet,
    {}
  );
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm("Cancel this bet? Nobody will owe anything."))
          e.preventDefault();
      }}
    >
      <input type="hidden" name="betId" value={betId} />
      <button className="text-sm text-rose-600" disabled={pending}>
        {pending ? "Cancelling…" : "Cancel bet"}
      </button>
      <ErrorText state={state} />
    </form>
  );
}
