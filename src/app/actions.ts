"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Server Actions: functions the browser can call, that run only on the server.
// Every one re-checks who is logged in, since anyone can send the request.

export type FormState = { error?: string };

// Only allow redirects to our own pages (e.g. "/groups"), never other sites.
function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "/";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export async function signInWithGoogle(formData: FormData) {
  const next = safeNext(formData.get("next"));
  const h = await headers();
  const origin = h.get("origin") ?? `http://${h.get("host")}`;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });

  if (error || !data.url) {
    redirect(`/login?error=${encodeURIComponent(error?.message ?? "Could not start Google login")}`);
  }
  // Off to Google's login screen. Google sends the user back to /auth/callback.
  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function createGroup(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await getUser())) redirect("/login?next=/groups");

  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 1 || name.length > 50) {
    return { error: "Pick a name between 1 and 50 characters." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_group", { group_name: name });
  if (error) return { error: error.message };

  revalidatePath("/groups");
  redirect(`/groups/${data}`);
}

export async function joinGroup(_prev: FormState, formData: FormData): Promise<FormState> {
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  if (!(await getUser())) redirect(`/login?next=${encodeURIComponent(`/join/${code}`)}`);

  if (!/^[A-Z0-9]{6}$/.test(code)) {
    return { error: "Invite codes are 6 letters and numbers." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("join_group", { code });
  if (error) return { error: error.message };

  revalidatePath("/groups");
  redirect(`/groups/${data}`);
}

export async function leaveGroup(formData: FormData) {
  const user = await getUser();
  if (!user) redirect("/login");

  const groupId = String(formData.get("groupId") ?? "");
  const supabase = await createClient();
  // Row Level Security only lets you delete your own membership.
  await supabase.from("group_members").delete().eq("group_id", groupId).eq("user_id", user.id);

  revalidatePath("/groups");
  redirect("/groups");
}
