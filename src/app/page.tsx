import Link from "next/link";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { GoogleButton } from "@/components/GoogleButton";
import { BetCard } from "@/components/BetCard";
import { getUser } from "@/lib/auth";
import { betPhase, type BetSummary } from "@/lib/bets";
import { getActiveBetsForUser } from "@/lib/server/bets";
import { getMyGroups } from "@/lib/server/groups";
import { isGoogleConfigured } from "@/lib/server/google";

// The home page ("/"). Anything that depends on who is logged in sits inside
// <Suspense>, so the rest of the page can show up straight away.
export default function Home() {
  return (
    <AppShell active="bets">
      <Suspense fallback={<p className="text-slate-500">Loading…</p>}>
        <HomeContent />
      </Suspense>
    </AppShell>
  );
}

async function HomeContent() {
  const user = await getUser();
  if (!user) return <Welcome withGoogle={await isGoogleConfigured()} />;

  const [groups, bets] = await Promise.all([getMyGroups(user.id), getActiveBetsForUser(user.id)]);

  // Sort the feed by what you need to do: vote, answer a challenge, or just bet.
  const needsVote = bets.filter((b) => ["vote-now", "disputed", "you-decide"].includes(betPhase(b, user.id)));
  const challenges = bets.filter((b) => betPhase(b, user.id) === "challenge-for-you");
  const rest = bets.filter((b) => !needsVote.includes(b) && !challenges.includes(b));

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold">Hi, {user.name.split(" ")[0]} 👋</h1>
        {groups.length === 0 ? (
          <Link
            href="/groups"
            className="mt-3 block rounded-2xl bg-indigo-600 p-4 font-semibold text-white"
          >
            Join or start a friend group to begin betting →
          </Link>
        ) : (
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {groups.map((g) => (
              <Link
                key={g.id}
                href={`/groups/${g.id}`}
                className="shrink-0 rounded-full bg-white px-4 py-2 text-sm font-medium ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
              >
                {g.name}
                {g.activeBets > 0 && <span className="text-indigo-600"> · {g.activeBets}</span>}
              </Link>
            ))}
          </div>
        )}
      </section>

      {groups.length > 0 && bets.length === 0 && (
        <section className="rounded-2xl border border-dashed border-slate-300 px-4 py-10 text-center dark:border-slate-700">
          <p className="text-4xl">🔮</p>
          <p className="mt-3 text-lg font-semibold">No active bets</p>
          <p className="mt-1 text-slate-500">Time to predict your friends&apos; future misfortune.</p>
          <Link
            href={groups.length === 1 ? `/groups/${groups[0].id}/new` : "/groups"}
            className="mt-5 inline-block min-h-11 rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white active:scale-95"
          >
            Make a bet
          </Link>
        </section>
      )}

      <BetSection title="Needs your vote" bets={needsVote} userId={user.id} />
      <BetSection title="Challenges for you" bets={challenges} userId={user.id} />
      <BetSection title="Active bets" bets={rest} userId={user.id} />
    </div>
  );
}

function BetSection({ title, bets, userId }: { title: string; bets: BetSummary[]; userId: string }) {
  if (bets.length === 0) return null;
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h2>
      {/* One column on phones, two on tablets, three on big screens. */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {bets.map((bet) => (
          <BetCard key={bet.id} bet={bet} userId={userId} />
        ))}
      </div>
    </section>
  );
}

function Welcome({ withGoogle }: { withGoogle: boolean }) {
  return (
    <div className="mx-auto max-w-md space-y-6 py-8 text-center">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Bet on your friends.</h1>
        <p className="mt-2 text-slate-500">
          Make bets like &quot;Will Erik be late on Friday?&quot; and put real money on them with
          your friend group. Folymarket keeps score of who owes whom; you settle up between
          yourselves.
        </p>
      </div>
      <div className="space-y-3">
        {withGoogle && <GoogleButton />}
        <Link
          href="/signup"
          className="flex min-h-12 w-full items-center justify-center rounded-xl bg-indigo-600 px-4 font-semibold text-white active:scale-[0.98]"
        >
          Sign up with email
        </Link>
        <p className="text-sm text-slate-500">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-indigo-600">Log in</Link>
        </p>
      </div>
    </div>
  );
}
