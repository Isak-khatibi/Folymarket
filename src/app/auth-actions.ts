"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  AuthError,
  MIN_PASSWORD,
  checkPassword,
  completeSignup,
  isValidEmail,
  normalizeEmail,
  startSignup,
} from "@/lib/server/email-auth";
import { safeNext } from "@/lib/server/google";
import { createSession } from "@/lib/server/session";

// Server Actions for email + password accounts. Google login lives in
// src/app/auth/google instead, because it needs redirects to Google.

export type SignupState = {
  error?: string;
  sentTo?: string; // the email we sent a link to
  devLink?: string; // local development only: the link, since no email is sent
};

// The site's own address (http://localhost:3000, or the live URL), for links in emails.
async function origin(): Promise<string> {
  const h = await headers();
  const host = h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

async function logInAs(userId: string) {
  const session = await createSession(userId);
  (await cookies()).set(session.name, session.value, session.options);
}

export async function signUp(_prev: SignupState, formData: FormData): Promise<SignupState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");

  if (name.length < 1 || name.length > 50) return { error: "Write your name (up to 50 characters)." };
  if (!isValidEmail(email)) return { error: "That doesn't look like an email address." };
  if (password.length < MIN_PASSWORD) return { error: `Use at least ${MIN_PASSWORD} characters for your password.` };
  if (password.length > 200) return { error: "That password is too long." };

  try {
    const devLink = await startSignup({ email, name, password, origin: await origin() });
    return { sentTo: email, devLink: devLink ?? undefined };
  } catch (e) {
    if (e instanceof AuthError) return { error: e.message };
    console.error(e);
    return { error: "We couldn't send the email. Please try again in a moment." };
  }
}

// The "Confirm my email" button on /verify.
export async function confirmEmail(_prev: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  let userId: string;
  try {
    userId = await completeSignup(String(formData.get("token") ?? ""));
  } catch (e) {
    if (e instanceof AuthError) return { error: e.message };
    throw e;
  }
  await logInAs(userId);
  redirect("/");
}

export async function logIn(_prev: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"));

  if (!email || !password) return { error: "Fill in your email and password." };
  const userId = await checkPassword(email, password.slice(0, 200));
  if (!userId) return { error: "Wrong email or password." };

  await logInAs(userId);
  redirect(next);
}
