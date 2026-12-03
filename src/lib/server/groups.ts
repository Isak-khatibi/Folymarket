import "server-only";
import { getDB, newId } from "./db";

// All group reads and writes. D1 has no per-row security rules, so every
// function here takes the user's id and checks membership itself. Only call
// these with the id from getSessionUser(), never an id sent by the browser.

export type GroupSummary = {
  id: string;
  name: string;
  points: number;
  role: "owner" | "member";
  memberCount: number;
};

export type GroupDetail = {
  id: string;
  name: string;
  inviteCode: string;
  members: { userId: string; name: string; avatarUrl: string | null; points: number; role: string }[];
};

export async function getMyGroups(userId: string): Promise<GroupSummary[]> {
  const { results } = await (await getDB())
    .prepare(
      `SELECT g.id, g.name, me.points, me.role,
              (SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id) AS member_count
         FROM group_members me JOIN groups g ON g.id = me.group_id
        WHERE me.user_id = ?
        ORDER BY me.joined_at DESC`,
    )
    .bind(userId)
    .all<{ id: string; name: string; points: number; role: "owner" | "member"; member_count: number }>();

  return results.map((r) => ({
    id: r.id,
    name: r.name,
    points: r.points,
    role: r.role,
    memberCount: r.member_count,
  }));
}

// A group with its members, or null if it doesn't exist or you aren't in it.
export async function getGroupForMember(groupId: string, userId: string): Promise<GroupDetail | null> {
  const db = await getDB();
  const group = await db
    .prepare(
      `SELECT g.id, g.name, g.invite_code
         FROM groups g JOIN group_members me ON me.group_id = g.id AND me.user_id = ?
        WHERE g.id = ?`,
    )
    .bind(userId, groupId)
    .first<{ id: string; name: string; invite_code: string }>();
  if (!group) return null;

  const { results } = await db
    .prepare(
      `SELECT m.user_id, m.points, m.role, u.name, u.avatar_url
         FROM group_members m JOIN users u ON u.id = m.user_id
        WHERE m.group_id = ?
        ORDER BY m.points DESC, m.joined_at ASC`,
    )
    .bind(groupId)
    .all<{ user_id: string; points: number; role: string; name: string; avatar_url: string | null }>();

  return {
    id: group.id,
    name: group.name,
    inviteCode: group.invite_code,
    members: results.map((m) => ({
      userId: m.user_id,
      name: m.name,
      avatarUrl: m.avatar_url,
      points: m.points,
      role: m.role,
    })),
  };
}

// 6 characters, without look-alikes such as 0/O and 1/I/L.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function generateInviteCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return [...bytes].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

export async function createGroup(userId: string, name: string): Promise<string> {
  const db = await getDB();
  // Retry in the very rare case the random code is already taken.
  for (let attempt = 0; attempt < 5; attempt++) {
    const groupId = newId();
    try {
      // batch() runs both statements in one transaction: both happen, or neither.
      await db.batch([
        db.prepare("INSERT INTO groups (id, name, invite_code, created_by) VALUES (?, ?, ?, ?)")
          .bind(groupId, name, generateInviteCode(), userId),
        db.prepare("INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, 'owner')")
          .bind(groupId, userId),
      ]);
      return groupId;
    } catch (e) {
      if (!String(e).includes("UNIQUE constraint failed: groups.invite_code")) throw e;
    }
  }
  throw new Error("Could not create the group, please try again.");
}

// Joins the group with this code. Returns its id, or null if no group has it.
export async function joinGroupByCode(userId: string, code: string): Promise<string | null> {
  const db = await getDB();
  const group = await db
    .prepare("SELECT id FROM groups WHERE invite_code = ?")
    .bind(code)
    .first<{ id: string }>();
  if (!group) return null;

  // OR IGNORE: joining a group you're already in just takes you to it.
  await db
    .prepare("INSERT OR IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)")
    .bind(group.id, userId)
    .run();
  return group.id;
}

export async function leaveGroup(userId: string, groupId: string): Promise<void> {
  const db = await getDB();
  await db.batch([
    db.prepare("DELETE FROM group_members WHERE group_id = ? AND user_id = ?").bind(groupId, userId),
    // A group nobody is in anymore is removed.
    db.prepare(
      "DELETE FROM groups WHERE id = ? AND NOT EXISTS (SELECT 1 FROM group_members WHERE group_id = ?)",
    ).bind(groupId, groupId),
  ]);
}
