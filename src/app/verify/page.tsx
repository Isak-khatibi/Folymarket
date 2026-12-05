import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "@/components/AuthCard";
import { ConfirmEmailButton } from "@/components/AuthForms";
import { getSignup } from "@/lib/server/email-auth";

// Where the link in the confirmation email leads, e.g. /verify?token=...
export default function VerifyPage({ searchParams }: PageProps<"/verify">) {
  return (
    <AuthCard subtitle="Confirm your email">
      <Suspense fallback={<div className="h-24" />}>
        <Verify searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function Verify({ searchParams }: Pick<PageProps<"/verify">, "searchParams">) {
  const { token } = await searchParams;
  const value = typeof token === "string" ? token : "";
  const signup = await getSignup(value);

  if (!signup) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-slate-500">This link has expired or was already used.</p>
        <Link href="/signup" className="font-semibold text-indigo-600">Sign up again</Link>
        {" · "}
        <Link href="/login" className="font-semibold text-indigo-600">Log in</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-center">
      <p>
        Hi {signup.name}! Press the button to confirm <strong>{signup.email}</strong> and create your account.
      </p>
      <ConfirmEmailButton token={value} />
    </div>
  );
}
