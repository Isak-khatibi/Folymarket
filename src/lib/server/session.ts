import "server-only";
import { cookies } from "next/headers";
import { getDB } from "./db";

// How logins work:
// 1. After Google says who you are, we make a long random token.
// 2. The token goes in an httpOnly cookie (JavaScript in the page can't read it).
// 3. The database stores only sha256(token), plus who it belongs to and when it expires.
// 4. On each request we hash the cookie and look it up.

export const SESSION_COOKIE = "folymarket_session";
const SESSION_DAYS = 30;

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
};

export async function sha256Hex(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// Creates a session in the database and returns the cookie to set.
export async function createSession(userId: string) {
  const token = randomToken();
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_DAYS * 24 * 60 * 60;
  await (await getDB())
    .prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)")
    .bind(await sha256Hex(token), userId, expiresAt)
    .run();

  return {
    name: SESSION_COOKIE,
    value: token,
    options: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
      path: "/",
      maxAge: SESSION_DAYS * 24 * 60 * 60,
    },
  };
}

// Who is logged in, or null. Reads the cookie, so it runs per request.
export async function getSessionUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const row = await (await getDB())
    .prepare(
      `SELECT u.id, u.name, u.email, u.avatar_url
         FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.id = ? AND s.expires_at > unixepoch()`,
    )
    .bind(await sha256Hex(token))
    .first<{ id: string; name: string; email: string; avatar_url: string | null }>();

  if (!row) return null;
  return { id: row.id, name: row.name, email: row.email, avatarUrl: row.avatar_url };
}

// Logs out: deletes the session row and the cookie.
export async function deleteSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await (await getDB()).prepare("DELETE FROM sessions WHERE id = ?").bind(await sha256Hex(token)).run();
  }
  store.delete(SESSION_COOKIE);
}
