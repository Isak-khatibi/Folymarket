import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "./supabase/config";
import { createClient } from "./supabase/server";

export type User = {
  id: string;
  name: string;
  avatarUrl: string | null;
};

// Returns the logged-in user, or null if nobody is logged in.
export async function getUser(): Promise<User | null> {
  await cookies(); // Always a per-request read, even before Supabase is set up.
  if (!isSupabaseConfigured) return null;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_url")
    .eq("id", userId)
    .maybeSingle();

  const meta = (data.claims.user_metadata ?? {}) as Record<string, string | undefined>;
  return {
    id: userId,
    name: profile?.display_name ?? meta.full_name ?? meta.name ?? "Player",
    avatarUrl: profile?.avatar_url ?? meta.avatar_url ?? null,
  };
}

// Same as getUser, but sends visitors to the login page if nobody is logged in.
export async function requireUser(next = "/"): Promise<User> {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}
