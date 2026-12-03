import "server-only";
import { Google } from "arctic";
import { getEnv } from "./db";

// The Google OAuth client. Google sends people back to /auth/google/callback
// on the same site they started from (localhost, or the deployed URL).
export async function getGoogle(origin: string): Promise<Google | null> {
  const env = await getEnv();
  const clientId = env.GOOGLE_CLIENT_ID ?? process.env.GOOGLE_CLIENT_ID;
  const clientSecret = env.GOOGLE_CLIENT_SECRET ?? process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  return new Google(clientId, clientSecret, `${origin}/auth/google/callback`);
}

export async function isGoogleConfigured(): Promise<boolean> {
  const env = await getEnv();
  return Boolean(
    (env.GOOGLE_CLIENT_ID ?? process.env.GOOGLE_CLIENT_ID) &&
      (env.GOOGLE_CLIENT_SECRET ?? process.env.GOOGLE_CLIENT_SECRET),
  );
}

// Only allow redirects to our own pages (e.g. "/groups"), never other sites.
export function safeNext(value: unknown): string {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
    ? value
    : "/";
}
