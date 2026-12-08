import Link from "next/link";
import { Suspense } from "react";
import { setEmailNotifications } from "@/app/actions";
import { AppShell } from "@/components/AppShell";
import { LocalTime } from "@/components/LocalTime";
import { MarkNotificationsRead } from "@/components/MarkNotificationsRead";
import { cardClass } from "@/components/styles";
import { requireUser } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { getEmailNotifications, getNotifications, type Notification } from "@/lib/server/notifications";

// "/notifications": what's happened in your groups. New bets and money put on
// them by others. The people a bet is about never see it here.
export default function NotificationsPage() {
  return (
    <AppShell>
      <Suspense fallback={<p className="text-slate-500">Loading…</p>}>
        <Notifications />
      </Suspense>
    </AppShell>
  );
}

async function Notifications() {
  const user = await requireUser("/notifications");
  const [items, emailOn] = await Promise.all([getNotifications(user.id), getEmailNotifications(user.id)]);

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-2xl font-bold">Notifications</h1>
      {items.some((n) => !n.read) && <MarkNotificationsRead />}

      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700">
          Nothing yet. When someone in your groups makes a bet or puts money on one, you&apos;ll see it here. 🔔
        </p>
      ) : (
        <ul className={`${cardClass} divide-y divide-slate-200 dark:divide-slate-800`}>
          {items.map((n) => (
            <li key={n.id}>
              <Link href={`/bets/${n.betId}`} className="flex gap-3 p-3 active:bg-slate-50 dark:active:bg-slate-800">
                <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: n.read ? "transparent" : "#4f46e5" }} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm">{describe(n)}</span>
                  <span className="block truncate font-semibold">{n.question}</span>
                  <span className="block text-xs text-slate-500">
                    {n.groupName} · <LocalTime at={n.createdAt} />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <form action={setEmailNotifications} className={`${cardClass} flex items-center justify-between gap-3 p-4`}>
        <input type="hidden" name="on" value={emailOn ? "0" : "1"} />
        <span className="text-sm">
          <span className="block font-semibold">Email me too</span>
          <span className="text-slate-500">{emailOn ? `On: sent to ${user.email}` : "Off"}</span>
        </span>
        <button className="min-h-11 shrink-0 rounded-xl px-4 text-sm font-semibold ring-1 ring-slate-300 active:scale-95 dark:ring-slate-700">
          {emailOn ? "Turn off" : "Turn on"}
        </button>
      </form>
    </div>
  );
}

function describe(n: Notification): string {
  const actor = n.actorName.split(" ")[0];
  if (n.kind === "stake" && n.side && n.amount) {
    return `${actor} bet ${formatMoney(n.amount, n.currency)} on ${n.side.toUpperCase()}`;
  }
  return `${actor} made a new bet`;
}
