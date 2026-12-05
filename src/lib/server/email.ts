import "server-only";
import { getEnv } from "./db";

// Sends email through Brevo (https://www.brevo.com), using two secrets:
//   BREVO_API_KEY  an API key from Brevo (SMTP & API → API Keys)
//   EMAIL_FROM     the sender address, verified in Brevo (e.g. your Gmail)
// Without them, nothing is sent: in local development the caller shows the
// link on screen instead, and on the live site sign-up says it isn't set up.

export type Email = { to: string; subject: string; text: string; html: string };

const SENDER_NAME = "Folymarket";

async function settings() {
  const env = (await getEnv()) as Awaited<ReturnType<typeof getEnv>> & {
    BREVO_API_KEY?: string;
    EMAIL_FROM?: string;
  };
  const apiKey = env.BREVO_API_KEY ?? process.env.BREVO_API_KEY;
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
  if (!config) throw new Error("Email isn't set up (BREVO_API_KEY / EMAIL_FROM).");

  // Brevo's "send a transactional email" API.
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": config.apiKey, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: { name: SENDER_NAME, email: config.from },
      to: [{ email: email.to }],
      subject: email.subject,
      htmlContent: email.html,
      textContent: email.text,
    }),
  });
  if (!response.ok) {
    // Shows up in `npx wrangler tail` / the Cloudflare logs.
    throw new Error(`Brevo refused the email (${response.status}): ${await response.text()}`);
  }
}
