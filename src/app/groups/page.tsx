import Link from "next/link";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { CreateGroupForm, JoinGroupForm } from "@/components/GroupForms";
import { requireUser } from "@/lib/auth";
import { getMyGroups } from "@/lib/server/groups";

export default function GroupsPage() {
  return (
    <AppShell active="groups">
      <h1 className="mb-4 text-2xl font-bold">Friend groups</h1>
      <Suspense fallback={<p className="text-slate-500">Loading your groups…</p>}>
        <Groups />
      </Suspense>
    </AppShell>
  );
}

async function Groups() {
  const user = await requireUser("/groups");
  const groups = await getMyGroups(user.id);

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_20rem]">
      <section className="space-y-3">
        {groups.length === 0 && (
          <p className="rounded-2xl bg-white p-4 text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
            You&apos;re not in any groups yet. Ask a friend for their code, or start your own.
          </p>
        )}
        {groups.map((g) => (
          <Link
            key={g.id}
            href={`/groups/${g.id}`}
            className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 active:scale-[0.99] dark:bg-slate-900 dark:ring-slate-800"
          >
            <div>
              <p className="font-semibold">{g.name}</p>
              <p className="text-sm text-slate-500">
                {g.memberCount} {g.memberCount === 1 ? "member" : "members"}
                {" · "}{g.currency}
                {g.role === "owner" && " · you made this"}
              </p>
            </div>
            {g.activeBets > 0 && (
              <span className="shrink-0 rounded-full bg-indigo-100 px-3 py-1 text-sm font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                {g.activeBets} active
              </span>
            )}
          </Link>
        ))}
      </section>

      <aside className="space-y-6 rounded-2xl bg-white p-4 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800 md:self-start">
        <JoinGroupForm />
        <hr className="border-slate-200 dark:border-slate-800" />
        <CreateGroupForm />
      </aside>
    </div>
  );
}
