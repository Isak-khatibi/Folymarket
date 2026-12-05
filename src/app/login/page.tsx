import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthCard, OrDivider } from "@/components/AuthCard";
import { EmailLoginForm } from "@/components/AuthForms";
import { GoogleButton } from "@/components/GoogleButton";
import { getUser } from "@/lib/auth";
import { isGoogleConfigured, safeNext } from "@/lib/server/google";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthCard subtitle="Log in to bet with your friends.">
      <Suspense fallback={<div className="h-48" />}>
        <LoginForm searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function LoginForm({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const error = typeof params.error === "string" ? params.error : null;

  if (await getUser()) redirect(next);

  return (
    <div className="space-y-5">
      {error && (
        <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </p>
      )}
      {(await isGoogleConfigured()) && (
        <>
          <GoogleButton next={next} />
          <OrDivider />
        </>
      )}
      <EmailLoginForm next={next} />
      <p className="text-center text-sm text-slate-500">
        New here?{" "}
        <Link href="/signup" className="font-semibold text-indigo-600">Create an account</Link>
      </p>
    </div>
  );
}
