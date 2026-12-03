import { redirect } from "next/navigation";
import { Suspense } from "react";
import { GoogleButton } from "@/components/GoogleButton";
import { SetupNotice } from "@/components/SetupNotice";
import { getUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <p className="text-3xl font-bold tracking-tight">
            <span className="text-indigo-600">F</span>olymarket
          </p>
          <p className="mt-2 text-slate-500">Log in to bet with your friends.</p>
        </div>
        <Suspense fallback={<div className="h-12" />}>
          <LoginForm searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function LoginForm({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "/";
  const error = typeof params.error === "string" ? params.error : null;

  if (!isSupabaseConfigured) return <SetupNotice />;
  if (await getUser()) redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");

  return (
    <div className="space-y-3">
      {error && (
        <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </p>
      )}
      <GoogleButton next={next} />
    </div>
  );
}
