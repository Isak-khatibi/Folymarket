import Link from "next/link";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { GoogleButton } from "@/components/GoogleButton";
import { MarketCard } from "@/components/MarketCard";
import { SetupNotice } from "@/components/SetupNotice";
import { getUser } from "@/lib/auth";
import { getMyGroups } from "@/lib/server/groups";
import { isGoogleConfigured } from "@/lib/server/google";
import { sampleMarkets } from "@/lib/sample-markets";

// The home page ("/"). Anything that depends on who is logged in sits inside
// <Suspense>, so the rest of the page can show up straight away.
export default function Home() {
  return (
    <AppShell active="markets">
      <Suspense fallback={<p className="text-slate-500">Loading…</p>}>
        <HomeContent />
      </Suspense>
    </AppShell>
  );
}

async function HomeContent() {
  const user = await getUser();
  if (!user) return <Welcome canLogIn={await isGoogleConfigured()} />;

  const groups = await getMyGroups(user.id);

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
                {g.name} · <span className="text-indigo-600">{g.points.toLocaleString()} pts</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Example markets <span className="normal-case font-normal">(real betting comes next)</span>
        </h2>
        {/* One column on phones, two on tablets, three on big screens. */}
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {sampleMarkets.map((market) => (
            <MarketCard key={market.id} market={market} />
          ))}
        </div>
      </section>
    </div>
  );
}

function Welcome({ canLogIn }: { canLogIn: boolean }) {
  return (
    <div className="mx-auto max-w-md space-y-6 py-8 text-center">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Bet on your friends.</h1>
        <p className="mt-2 text-slate-500">
          Make markets like &quot;Will Erik be late on Friday?&quot; and bet play points with your
          group. No real money, just bragging rights.
        </p>
      </div>
      {canLogIn ? <GoogleButton /> : <SetupNotice />}
    </div>
  );
}
