import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthCard, OrDivider } from "@/components/AuthCard";
import { SignupForm } from "@/components/AuthForms";
import { GoogleButton } from "@/components/GoogleButton";
import { getUser } from "@/lib/auth";
import { isGoogleConfigured } from "@/lib/server/google";

export default function SignupPage() {
  return (
    <AuthCard subtitle="Create an account to bet with your friends.">
      <Suspense fallback={<div className="h-48" />}>
        <Signup />
      </Suspense>
    </AuthCard>
  );
}

async function Signup() {
  if (await getUser()) redirect("/");
  return (
    <div className="space-y-5">
      <SignupForm />
      {(await isGoogleConfigured()) && (
        <>
          <OrDivider />
          <GoogleButton />
        </>
      )}
      <p className="text-center text-xs text-slate-400">
        <Link href="/">Back to start</Link>
      </p>
    </div>
  );
}
