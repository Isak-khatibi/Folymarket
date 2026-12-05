import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { leaveGroup } from "@/app/actions";
import { AppShell } from "@/components/AppShell";
import { Avatar } from "@/components/Avatar";
import { BetCard } from "@/components/BetCard";
import { CopyInvite } from "@/components/CopyInvite";
import { DebtList } from "@/components/DebtList";
import { requireUser } from "@/lib/auth";
import { formatSigned } from "@/lib/money";
import { getGroupBets, getUnpaidGroupDebts } from "@/lib/server/bets";
import { getGroupForMember } from "@/lib/server/groups";

export default function GroupPage({ params }: PageProps<"/groups/[id]">) {
  return (
    <AppShell active="groups">
      <Link href="/groups" className="text-sm text-slate-500">← All groups</Link>
      <Suspense fallback={<p className="mt-4 text-slate-500">Loading group…</p>}>
        <Group params={params} />
      </Suspense>
    </AppShell>
  );
}

async function Group({ params }: Pick<PageProps<"/groups/[id]">, "params">) {
  const { id } = await params;
  const user = await requireUser(`/groups/${id}`);

  // Not a valid id, or you're not a member: either way, there's nothing to show.
  const group = await getGroupForMember(id, user.id);
  if (!group) notFound();

  const [bets, unpaid] = await Promise.all([getGroupBets(group.id, user.id), getUnpaidGroupDebts(group.id, user.id)]);
  const active = bets.filter((b) => b.status === "open" || b.status === "pending");
  const past = bets.filter((b) => b.status !== "open" && b.status !== "pending");
  const sectionTitle = "mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500";

  return (
    <div className="mt-2 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{group.name}</h1>
        <Link
          href={`/groups/${group.id}/new`}
          className="min-h-11 shrink-0 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white active:scale-95"
        >
          + New bet
        </Link>
      </div>

      <section>
        <h2 className={sectionTitle}>Active bets</h2>
        {active.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500 dark:border-slate-700">
            No active bets in {group.name}. Time to predict your friends&apos; future misfortune. 🔮
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {active.map((b) => (
              <BetCard key={b.id} bet={b} userId={user.id} showGroup={false} />
            ))}
          </div>
        )}
      </section>

      {unpaid.length > 0 && (
        <section>
          <h2 className={sectionTitle}>Settle up</h2>
          <DebtList debts={unpaid} currency={group.currency} userId={user.id} />
        </section>
      )}

      <section>
        <h2 className={sectionTitle}>Leaderboard</h2>
        <ol className="divide-y divide-slate-200 rounded-2xl bg-white ring-1 ring-slate-200 dark:divide-slate-800 dark:bg-slate-900 dark:ring-slate-800">
          {group.members.map((m, i) => (
            <li key={m.userId} className="flex items-center gap-3 p-3">
              <span className="w-5 text-center text-sm text-slate-400">{i + 1}</span>
              <Avatar name={m.name} url={m.avatarUrl} size={32} />
              <span className="flex-1 truncate font-medium">
                {m.name}
                {m.userId === user.id && <span className="text-slate-400"> (you)</span>}
              </span>
              <span
                className={`text-sm font-semibold ${m.net > 0 ? "text-emerald-600" : m.net < 0 ? "text-rose-600" : "text-slate-400"}`}
              >
                {formatSigned(m.net, group.currency)}
              </span>
            </li>
          ))}
        </ol>
      </section>

      {past.length > 0 && (
        <section>
          <h2 className={sectionTitle}>Past bets</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {past.map((b) => (
              <BetCard key={b.id} bet={b} userId={user.id} showGroup={false} />
            ))}
          </div>
        </section>
      )}

      <CopyInvite code={group.inviteCode} />

      <form action={leaveGroup}>
        <input type="hidden" name="groupId" value={group.id} />
        <button className="text-sm text-rose-600">Leave group</button>
      </form>
    </div>
  );
}
