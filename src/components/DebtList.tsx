import Link from "next/link";
import { toggleDebtPaid } from "@/app/actions";
import { formatMoney } from "@/lib/money";
import type { BetDetail } from "@/lib/server/bets";
import { cardClass } from "./styles";

// A who-owes-whom list. Money is paid outside the app (Swish, cash...), then
// either person ticks it off as paid.
export function DebtList({
  debts,
  currency,
  userId,
}: {
  debts: (BetDetail["debts"][number] & { betId: string; question?: string })[];
  currency: string;
  userId: string;
}) {
  return (
    <ul className={`${cardClass} divide-y divide-slate-200 dark:divide-slate-800`}>
      {debts.map((d) => {
        const mine = d.from === userId || d.to === userId;
        const first = (name: string, id: string) => (id === userId ? "You" : name.split(" ")[0]);
        return (
          <li key={`${d.betId}-${d.kind}-${d.from}-${d.to}`} className="flex items-center gap-3 p-3">
            <div className="min-w-0 flex-1">
              <p className={`text-sm ${d.paidAt ? "text-slate-400 line-through" : ""}`}>
                <strong>{first(d.fromName, d.from)}</strong> {d.from === userId ? "owe" : "owes"}{" "}
                <strong>{d.to === userId ? "you" : d.toName.split(" ")[0]}</strong>{" "}
                <strong>{formatMoney(d.amount, currency)}</strong>
                {d.kind === "fine" && (
                  <span className="ml-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    fine
                  </span>
                )}
              </p>
              {d.question && (
                <Link href={`/bets/${d.betId}`} className="block truncate text-xs text-slate-500">{d.question}</Link>
              )}
            </div>
            {mine ? (
              <form action={toggleDebtPaid}>
                <input type="hidden" name="betId" value={d.betId} />
                <input type="hidden" name="kind" value={d.kind} />
                <input type="hidden" name="from" value={d.from} />
                <input type="hidden" name="to" value={d.to} />
                <input type="hidden" name="paid" value={d.paidAt ? "0" : "1"} />
                <button
                  className={`min-h-10 rounded-lg px-3 text-sm font-semibold active:scale-95 ${
                    d.paidAt
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                      : "ring-1 ring-slate-300 dark:ring-slate-700"
                  }`}
                >
                  {d.paidAt ? "✓ Paid" : "Mark paid"}
                </button>
              </form>
            ) : (
              d.paidAt && <span className="text-sm text-emerald-600">✓ Paid</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
