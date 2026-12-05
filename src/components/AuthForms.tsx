"use client";

import Link from "next/link";
import { useActionState } from "react";
import { confirmEmail, logIn, signUp, type SignupState } from "@/app/auth-actions";
import { buttonClass, inputClass } from "./styles";

function ErrorBox({ error }: { error?: string }) {
  if (!error) return null;
  return (
    <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">{error}</p>
  );
}

export function EmailLoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(logIn, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="next" value={next} />
      <input name="email" type="email" autoComplete="email" placeholder="Email" required className={inputClass} />
      <input
        name="password"
        type="password"
        autoComplete="current-password"
        placeholder="Password"
        required
        className={inputClass}
      />
      <ErrorBox error={state.error} />
      <button className={`${buttonClass} w-full`} disabled={pending}>
        {pending ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}

export function SignupForm() {
  const [state, action, pending] = useActionState<SignupState, FormData>(signUp, {});

  if (state.sentTo) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-5xl">📬</p>
        <h2 className="text-xl font-bold">Check your email</h2>
        <p className="text-slate-500">
          We sent a link to <strong className="text-slate-900 dark:text-slate-100">{state.sentTo}</strong>. Open it
          to confirm your email and create your account. It works for 24 hours.
        </p>
        <p className="text-sm text-slate-500">Nothing there? Check your spam folder.</p>
        {state.devLink && (
          <div className="rounded-xl bg-amber-50 p-3 text-left text-sm text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900">
            <p className="font-semibold">Local development: no email was sent</p>
            <p className="mt-1">Email isn&apos;t set up here, so here is the link instead:</p>
            <a href={state.devLink} className="mt-2 block break-all font-medium text-indigo-600 underline">
              {state.devLink}
            </a>
          </div>
        )}
      </div>
    );
  }

  return (
    <form action={action} className="space-y-3">
      <input name="name" autoComplete="name" placeholder="Your name" maxLength={50} required className={inputClass} />
      <input name="email" type="email" autoComplete="email" placeholder="Email" required className={inputClass} />
      <input
        name="password"
        type="password"
        autoComplete="new-password"
        placeholder="Password (at least 8 characters)"
        minLength={8}
        required
        className={inputClass}
      />
      <ErrorBox error={state.error} />
      <button className={`${buttonClass} w-full`} disabled={pending}>
        {pending ? "Sending…" : "Create account"}
      </button>
      <p className="text-center text-sm text-slate-500">
        We&apos;ll email you a link to confirm it&apos;s you. Already have an account?{" "}
        <Link href="/login" className="font-semibold text-indigo-600">Log in</Link>
      </p>
    </form>
  );
}

// The account is only created when this is pressed, not when the link is
// opened: email scanners open links by themselves, and must not use them up.
export function ConfirmEmailButton({ token }: { token: string }) {
  const [state, action, pending] = useActionState(confirmEmail, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="token" value={token} />
      <ErrorBox error={state.error} />
      <button className={`${buttonClass} w-full`} disabled={pending}>
        {pending ? "Creating your account…" : "Confirm my email"}
      </button>
    </form>
  );
}
