import { type Market, yesPercent } from "@/lib/sample-markets";

// A component is a reusable piece of UI. We write the card once here and the
// home page shows one per market.
export function MarketCard({ market }: { market: Market }) {
  const yes = yesPercent(market);

  return (
    <article className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
      <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
        {market.group}
      </p>
      <h2 className="mt-1 text-base font-semibold leading-snug">
        {market.question}
      </h2>

      {/* The bar: its green part is as wide as the YES percentage. */}
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-rose-200 dark:bg-rose-900">
        <div className="h-full bg-emerald-500" style={{ width: `${yes}%` }} />
      </div>
      <div className="mt-1 flex justify-between text-xs text-slate-500">
        <span>{yes}% yes</span>
        <span>Closes {market.closesAt}</span>
      </div>

      {/* Big buttons, at least 44px tall, so they are easy to tap with a thumb. */}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button className="min-h-11 rounded-xl bg-emerald-100 font-semibold text-emerald-800 active:scale-95 dark:bg-emerald-950 dark:text-emerald-300">
          Yes
        </button>
        <button className="min-h-11 rounded-xl bg-rose-100 font-semibold text-rose-800 active:scale-95 dark:bg-rose-950 dark:text-rose-300">
          No
        </button>
      </div>
    </article>
  );
}
