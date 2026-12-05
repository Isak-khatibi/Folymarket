import "server-only";
import { getEnv } from "./db";

// Sends email through Resend (https://resend.com), using two secrets:
//   RESEND_API_KEY  the API key
//   EMAIL_FROM      the sender, e.g. "Folymarket <hello@your-domain.com>"
// Without them, nothing is sent: in local development the caller shows the
// link on screen instead, and on the live site sign-up says it isn't set up.

export type Email = { to: string; subject: string; text: string; html: string };

async function settings() {
  const env = (await getEnv()) as Awaited<ReturnType<typeof getEnv>> & {
    RESEND_API_KEY?: string;
    EMAIL_FROM?: string;
  };
  const apiKey = env.RESEND_API_KEY ?? process.env.RESEND_API_KEY;
  const from = env.EMAIL_FROM ?? process.env.EMAIL_FROM;
  return apiKey && from ? { apiKey, from } : null;
}

export async function isEmailConfigured(): Promise<boolean> {
  return (await settings()) !== null;
}

// True only for `npm run dev`, where we may show the link instead of mailing it.
export function isLocalDev(): boolean {
  return process.env.NODE_ENV === "development";
}

export async function sendEmail(email: Email): Promise<void> {
  const config = await settings();
  if (!config) throw new Error("Email isn't set up (RESEND_API_KEY / EMAIL_FROM).");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: config.from, ...email }),
  });
  if (!response.ok) {
    throw new Error(`Resend refused the email (${response.status}): ${await response.text()}`);
  }
}
