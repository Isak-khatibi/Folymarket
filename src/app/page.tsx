import { MarketCard } from "@/components/MarketCard";
import { sampleMarkets } from "@/lib/sample-markets";

// This file is the home page ("/"). Each folder under src/app becomes a page,
// so a future src/app/groups/page.tsx would show up at "/groups".
//
// Mobile-first with Tailwind: a class without a prefix applies to every screen
// size, starting with phones. A class with "md:" only kicks in on screens that
// are at least 768px wide (tablets and computers).
export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <h1 className="text-xl font-bold tracking-tight">
            <span className="text-indigo-600">F</span>olymarket
          </h1>
          <span className="rounded-full bg-indigo-100 px-3 py-1 text-sm font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
            1,000 pts
          </span>
        </div>
      </header>

      {/* pb-24 leaves room so the bottom bar never covers the last card. */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-4 md:pb-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Open markets
        </h2>

        {/* One column on phones, two on tablets, three on big screens. */}
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {sampleMarkets.map((market) => (
            <MarketCard key={market.id} market={market} />
          ))}
        </div>
      </main>

      {/* A bottom bar like in phone apps, where thumbs can reach it.
          "md:hidden" hides it on bigger screens. */}
      <nav className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-slate-800 dark:bg-slate-950 md:hidden">
        <div className="grid grid-cols-3 text-center text-sm">
          <span className="py-3 font-semibold text-indigo-600">Markets</span>
          <span className="py-3 text-slate-500">Groups</span>
          <span className="py-3 text-slate-500">Profile</span>
        </div>
      </nav>
    </div>
  );
}
