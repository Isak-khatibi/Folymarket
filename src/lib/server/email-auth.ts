import "server-only";
import { getDB, newId } from "./db";
import { isEmailConfigured, isLocalDev, sendEmail } from "./email";
import { hashPassword, verifyPassword, wasteTime } from "./password";
import { randomToken, sha256Hex } from "./session";

// Email + password accounts. Signing up doesn't make an account straight away:
// we email a link, and the account is created only when that link is used.
// That proves the email belongs to the person signing up.

const LINK_HOURS = 24;
const SEND_AGAIN_AFTER_SECONDS = 60;

export const MIN_PASSWORD = 8;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export class AuthError extends Error {}

// Step 1: remember the sign-up and email a confirmation link.
// Returns the link only in local development without email set up, so you can
// click it on screen. Otherwise returns null and the link goes by email.
//
// We never say whether an email already has an account (that would let anyone
// check who uses Folymarket). Someone who already has a password gets a
// "you already have an account" email instead.
export async function startSignup(input: {
  email: string;
  name: string;
  password: string;
  origin: string;
}): Promise<string | null> {
  const db = await getDB();
  const canSend = await isEmailConfigured();
  const showLink = !canSend && isLocalDev();
  if (!canSend && !showLink) throw new AuthError("Signing up with email isn't set up yet. Use Google for now.");

  const existing = await db
    .prepare(
      `SELECT u.id FROM users u JOIN password_logins p ON p.user_id = u.id
        WHERE lower(u.email) = ? LIMIT 1`,
    )
    .bind(input.email)
    .first<{ id: string }>();
  if (existing) {
    const loginLink = `${input.origin}/login`;
    if (showLink) return loginLink;
    await sendEmail({
      to: input.email,
      subject: "You already have a Folymarket account",
      text: `Someone (hopefully you) tried to sign up with this email, but you already have an account. Log in here: ${loginLink}`,
      html: `<p>Someone (hopefully you) tried to sign up with this email, but you already have an account.</p><p><a href="${loginLink}">Log in to Folymarket</a></p>`,
    });
    return null;
  }

  // Don't send a new email if one went out a moment ago (double taps, spam).
  const recent = await db
    .prepare("SELECT 1 FROM email_signups WHERE email = ? AND created_at > unixepoch() - ?")
    .bind(input.email, SEND_AGAIN_AFTER_SECONDS)
    .first();
  if (recent && !showLink) {
    throw new AuthError("We just sent you an email. Check your inbox (and spam), or try again in a minute.");
  }

  const token = randomToken();
  await db.batch([
    // Only the newest link for an email works.
    db.prepare("DELETE FROM email_signups WHERE email = ? OR expires_at < unixepoch()").bind(input.email),
    db.prepare(
      `INSERT INTO email_signups (id, email, name, password_hash, expires_at)
       VALUES (?, ?, ?, ?, unixepoch() + ?)`,
    ).bind(await sha256Hex(token), input.email, input.name, await hashPassword(input.password), LINK_HOURS * 3600),
  ]);

  const link = `${input.origin}/verify?token=${encodeURIComponent(token)}`;
  if (showLink) return link;

  await sendEmail({
    to: input.email,
    subject: "Confirm your email for Folymarket",
    text: `Hi ${input.name}! Confirm your email to create your Folymarket account: ${link}\n\nThe link works for ${LINK_HOURS} hours. If you didn't sign up, ignore this email.`,
    html: `<p>Hi ${escapeHtml(input.name)}!</p><p>Confirm your email to create your Folymarket account:</p><p><a href="${link}" style="display:inline-block;padding:12px 20px;background:#4f46e5;color:#fff;border-radius:12px;text-decoration:none;font-weight:600">Confirm my email</a></p><p style="color:#64748b">The link works for ${LINK_HOURS} hours. If you didn't sign up, ignore this email.</p>`,
  });
  return null;
}

// The pending sign-up for a link, or null if the link is wrong or too old.
export async function getSignup(token: string): Promise<{ email: string; name: string } | null> {
  if (!token) return null;
  return (await getDB())
    .prepare("SELECT email, name FROM email_signups WHERE id = ? AND expires_at > unixepoch()")
    .bind(await sha256Hex(token))
    .first<{ email: string; name: string }>();
}

// Step 2: the link was used, so the email is theirs. Make the account (or, if
// they already log in with Google using this email, add the password to that
// account) and return the user id to log them in.
export async function completeSignup(token: string): Promise<string> {
  const db = await getDB();
  const id = await sha256Hex(token);
  const signup = await db
    .prepare("SELECT email, name, password_hash FROM email_signups WHERE id = ? AND expires_at > unixepoch()")
    .bind(id)
    .first<{ email: string; name: string; password_hash: string }>();
  if (!signup) throw new AuthError("This link has expired or was already used. Sign up again to get a new one.");

  const existing = await db
    .prepare("SELECT id FROM users WHERE lower(email) = ? ORDER BY created_at ASC LIMIT 1")
    .bind(signup.email)
    .first<{ id: string }>();
  const userId = existing?.id ?? newId();

  // The DELETE goes first: if two clicks race, only one finds the row, and
  // the other's inserts are skipped because the sign-up is gone.
  const [deleted] = await db.batch([
    db.prepare("DELETE FROM email_signups WHERE id = ?").bind(id),
    ...(existing
      ? []
      : [
          db.prepare(
            `INSERT INTO users (id, google_id, email, name)
             SELECT ?1, 'email:' || ?1, ?2, ?3 WHERE changes() > 0`,
          ).bind(userId, signup.email, signup.name),
        ]),
    // Skipped if the user row wasn't made (the race above).
    db.prepare(
      `INSERT INTO password_logins (user_id, password_hash)
       SELECT ?1, ?2 WHERE EXISTS (SELECT 1 FROM users WHERE id = ?1)
       ON CONFLICT (user_id) DO UPDATE SET password_hash = excluded.password_hash`,
    ).bind(userId, signup.password_hash),
  ]);
  if (deleted.meta.changes === 0) throw new AuthError("This link was already used. Try logging in.");
  return userId;
}

// Checks an email and password. Returns the user id, or null if either is wrong.
export async function checkPassword(email: string, password: string): Promise<string | null> {
  const row = await (await getDB())
    .prepare(
      `SELECT u.id, p.password_hash FROM users u JOIN password_logins p ON p.user_id = u.id
        WHERE lower(u.email) = ? LIMIT 1`,
    )
    .bind(email)
    .first<{ id: string; password_hash: string }>();
  if (!row) {
    await wasteTime(password);
    return null;
  }
  return (await verifyPassword(password, row.password_hash)) ? row.id : null;
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
