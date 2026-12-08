import "server-only";
import { after } from "next/server";
import { formatMoney, type Side } from "../money";
import { getDB, newId } from "./db";
import { isEmailConfigured, sendEmail } from "./email";

// Notifications: "Anna made a bet" and "Anna bet 50 kr on YES". Everyone else
// in the group gets one in the app (the 🔔 at the top), and by email unless
// they turned that off. The people a market is about never get one, so it
// stays secret from them.

export type NotificationKind = "new_bet" | "stake";

export type Notification = {
  id: string;
  kind: NotificationKind;
  betId: string;
  question: string;
  groupName: string;
  currency: string;
  actorName: string;
  side: Side | null;
  amount: number | null;
  createdAt: number;
  read: boolean;
};

// Call right after the bet or stake was saved, from a Server Action.
// The in-app notifications are written straight away; the emails go out after
// the response, so nobody waits for them.
export async function notifyGroup(input: {
  betId: string;
  actorId: string;
  kind: NotificationKind;
  side?: Side;
  amount?: number;
  origin: string;
}): Promise<void> {
  const db = await getDB();
  const createdAt = Math.floor(Date.now() / 1000);
  const recipients = await db
    .prepare(
      `SELECT u.id, u.email, u.email_notifications, a.name AS actor_name, b.question, b.kind AS bet_kind,
              g.name AS group_name, g.currency
         FROM bets b
         JOIN groups g ON g.id = b.group_id
         JOIN users a ON a.id = ?2
         JOIN group_members m ON m.group_id = b.group_id
         JOIN users u ON u.id = m.user_id
        WHERE b.id = ?1 AND m.user_id != ?2
          AND NOT EXISTS (SELECT 1 FROM bet_subjects WHERE bet_id = b.id AND user_id = m.user_id)`,
    )
    .bind(input.betId, input.actorId)
    .all<{
      id: string;
      email: string;
      email_notifications: number;
      actor_name: string;
      question: string;
      bet_kind: "market" | "challenge";
      group_name: string;
      currency: string;
    }>();
  const people = recipients.results;
  if (people.length === 0) return;

  await db.batch(
    people.map((p) =>
      db.prepare(
        `INSERT INTO notifications (id, user_id, bet_id, actor_id, kind, side, amount, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(newId(), p.id, input.betId, input.actorId, input.kind, input.side ?? null, input.amount ?? null, createdAt),
    ),
  );

  const mailTo = people.filter((p) => p.email_notifications && p.email.includes("@"));
  if (mailTo.length === 0 || !(await isEmailConfigured())) return;

  const first = people[0];
  const actor = first.actor_name.split(" ")[0];
  const what =
    input.kind === "stake" && input.side && input.amount
      ? `${actor} bet ${formatMoney(input.amount, first.currency)} on ${input.side.toUpperCase()}`
      : first.bet_kind === "challenge"
        ? `${actor} made a 1v1 challenge`
        : `${actor} made a new bet`;
  const link = `${input.origin}/bets/${input.betId}`;
  const settings = `${input.origin}/notifications`;
  const subject = `${what} in ${first.group_name}`;
  const text = `${what} in ${first.group_name}:\n\n"${first.question}"\n\nSee it here: ${link}\n\nDon't want these emails? Turn them off here: ${settings}`;
  const html =
    `<p>${escapeHtml(what)} in <strong>${escapeHtml(first.group_name)}</strong>:</p>` +
    `<p style="font-size:18px"><strong>${escapeHtml(first.question)}</strong></p>` +
    `<p><a href="${escapeHtml(link)}">Open the bet on Folymarket</a></p>` +
    `<p style="color:#64748b;font-size:12px">Don't want these emails? <a href="${escapeHtml(settings)}">Turn them off</a>.</p>`;

  after(async () => {
    const results = await Promise.allSettled(mailTo.map((p) => sendEmail({ to: p.email, subject, text, html })));
    for (const r of results) {
      if (r.status === "rejected") console.error("Notification email failed:", r.reason);
    }
  });
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

// Your latest notifications, newest first. Only for groups you're still in.
export async function getNotifications(userId: string, limit = 50): Promise<Notification[]> {
  const { results } = await (await getDB())
    .prepare(
      `SELECT n.id, n.kind, n.bet_id, b.question, g.name AS group_name, g.currency, a.name AS actor_name,
              n.side, n.amount, n.created_at, n.read_at
         FROM notifications n
         JOIN bets b ON b.id = n.bet_id
         JOIN groups g ON g.id = b.group_id
         JOIN group_members me ON me.group_id = b.group_id AND me.user_id = n.user_id
         JOIN users a ON a.id = n.actor_id
        WHERE n.user_id = ?
        ORDER BY n.created_at DESC
        LIMIT ?`,
    )
    .bind(userId, limit)
    .all<{
      id: string;
      kind: NotificationKind;
      bet_id: string;
      question: string;
      group_name: string;
      currency: string;
      actor_name: string;
      side: Side | null;
      amount: number | null;
      created_at: number;
      read_at: number | null;
    }>();
  return results.map((n) => ({
    id: n.id,
    kind: n.kind,
    betId: n.bet_id,
    question: n.question,
    groupName: n.group_name,
    currency: n.currency,
    actorName: n.actor_name,
    side: n.side,
    amount: n.amount,
    createdAt: n.created_at,
    read: n.read_at !== null,
  }));
}

export async function countUnread(userId: string): Promise<number> {
  const row = await (await getDB())
    .prepare(
      `SELECT COUNT(*) AS n FROM notifications n
         JOIN bets b ON b.id = n.bet_id
         JOIN group_members me ON me.group_id = b.group_id AND me.user_id = n.user_id
        WHERE n.user_id = ? AND n.read_at IS NULL`,
    )
    .bind(userId)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

export async function markAllRead(userId: string): Promise<void> {
  await (await getDB())
    .prepare("UPDATE notifications SET read_at = unixepoch() WHERE user_id = ? AND read_at IS NULL")
    .bind(userId)
    .run();
}

export async function getEmailNotifications(userId: string): Promise<boolean> {
  const row = await (await getDB())
    .prepare("SELECT email_notifications FROM users WHERE id = ?")
    .bind(userId)
    .first<{ email_notifications: number }>();
  return Boolean(row?.email_notifications);
}

export async function setEmailNotifications(userId: string, on: boolean): Promise<void> {
  await (await getDB())
    .prepare("UPDATE users SET email_notifications = ? WHERE id = ?")
    .bind(on ? 1 : 0, userId)
    .run();
}
