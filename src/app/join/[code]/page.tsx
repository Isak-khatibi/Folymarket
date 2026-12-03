import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { JoinGroupForm } from "@/components/GroupForms";
import { requireUser } from "@/lib/auth";

// Where shared invite links land, e.g. /join/ABC123.
export default function JoinPage({ params }: PageProps<"/join/[code]">) {
  return (
    <AppShell active="groups">
      <div className="mx-auto max-w-sm space-y-4 py-6">
        <h1 className="text-2xl font-bold">You&apos;re invited! 🎉</h1>
        <Suspense fallback={<p className="text-slate-500">Loading…</p>}>
          <Join params={params} />
        </Suspense>
      </div>
    </AppShell>
  );
}

async function Join({ params }: Pick<PageProps<"/join/[code]">, "params">) {
  const { code } = await params;
  await requireUser(`/join/${code}`);
  return <JoinGroupForm defaultCode={code.toUpperCase().slice(0, 6)} />;
}
