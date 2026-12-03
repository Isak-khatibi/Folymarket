import "server-only";
import { createClient } from "./supabase/server";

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

// The groups the logged-in user belongs to. Row Level Security makes sure
// the database only ever returns their own groups.
export async function getMyGroups(userId: string): Promise<GroupSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("group_members")
    .select("points, role, groups(id, name, group_members(count))")
    .eq("user_id", userId)
    .order("joined_at", { ascending: false });

  if (error) throw new Error(error.message);

  return (data ?? []).flatMap((row) => {
    // Supabase types a joined row loosely; narrow it here.
    const group = row.groups as unknown as {
      id: string;
      name: string;
      group_members: { count: number }[];
    } | null;
    if (!group) return [];
    return [{
      id: group.id,
      name: group.name,
      points: row.points,
      role: row.role as "owner" | "member",
      memberCount: group.group_members[0]?.count ?? 1,
    }];
  });
}

// One group with its members, or null if it doesn't exist or you aren't in it.
export async function getGroup(groupId: string): Promise<GroupDetail | null> {
  const supabase = await createClient();
  const { data: group } = await supabase
    .from("groups")
    .select("id, name, invite_code")
    .eq("id", groupId)
    .maybeSingle();
  if (!group) return null;

  const { data: members, error } = await supabase
    .from("group_members")
    .select("user_id, points, role, profiles(display_name, avatar_url)")
    .eq("group_id", groupId)
    .order("points", { ascending: false });
  if (error) throw new Error(error.message);

  return {
    id: group.id,
    name: group.name,
    inviteCode: group.invite_code,
    members: (members ?? []).map((m) => {
      const profile = m.profiles as unknown as { display_name: string; avatar_url: string | null } | null;
      return {
        userId: m.user_id,
        name: profile?.display_name ?? "Player",
        avatarUrl: profile?.avatar_url ?? null,
        points: m.points,
        role: m.role,
      };
    }),
  };
}
