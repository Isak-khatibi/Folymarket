import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { NewBetForm } from "@/components/BetForms";
import { requireUser } from "@/lib/auth";
import { getGroupForMember } from "@/lib/server/groups";

export default function NewBetPage({ params }: PageProps<"/groups/[id]/new">) {
  return (
    <AppShell active="groups">
      <Suspense fallback={<p className="text-slate-500">Loading…</p>}>
        <NewBet params={params} />
      </Suspense>
    </AppShell>
  );
}

async function NewBet({ params }: Pick<PageProps<"/groups/[id]/new">, "params">) {
  const { id } = await params;
  const user = await requireUser(`/groups/${id}/new`);
  const group = await getGroupForMember(id, user.id);
  if (!group) notFound();

  return (
    <div className="mx-auto max-w-md space-y-4">
      <Link href={`/groups/${group.id}`} className="text-sm text-slate-500">← {group.name}</Link>
      <h1 className="text-2xl font-bold">New bet</h1>
      <NewBetForm
        groupId={group.id}
        currency={group.currency}
        members={group.members
          .filter((m) => m.userId !== user.id)
          .map((m) => ({ userId: m.userId, name: m.name }))}
      />
    </div>
  );
}
