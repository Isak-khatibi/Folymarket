import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { leaveGroup } from "@/app/actions";
import { AppShell } from "@/components/AppShell";
import { Avatar } from "@/components/Avatar";
import { CopyInvite } from "@/components/CopyInvite";
import { requireUser } from "@/lib/auth";
import { getGroup } from "@/lib/groups";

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
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const group = await getGroup(id);
  if (!group) notFound();

  return (
    <div className="mt-2 space-y-6">
      <h1 className="text-2xl font-bold">{group.name}</h1>

      <CopyInvite code={group.inviteCode} />

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Leaderboard
        </h2>
        <ol className="divide-y divide-slate-200 rounded-2xl bg-white ring-1 ring-slate-200 dark:divide-slate-800 dark:bg-slate-900 dark:ring-slate-800">
          {group.members.map((m, i) => (
            <li key={m.userId} className="flex items-center gap-3 p-3">
              <span className="w-5 text-center text-sm text-slate-400">{i + 1}</span>
              <Avatar name={m.name} url={m.avatarUrl} size={32} />
              <span className="flex-1 truncate font-medium">
                {m.name}
                {m.userId === user.id && <span className="text-slate-400"> (you)</span>}
              </span>
              <span className="text-sm font-semibold text-indigo-600">
                {m.points.toLocaleString()} pts
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-2xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500 dark:border-slate-700">
        Markets for this group will show up here in the next step.
      </section>

      <form action={leaveGroup}>
        <input type="hidden" name="groupId" value={group.id} />
        <button className="text-sm text-rose-600">Leave group</button>
      </form>
    </div>
  );
}
