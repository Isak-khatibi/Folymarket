"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/auth";
import * as groups from "@/lib/server/groups";
import { deleteSession } from "@/lib/server/session";

// Server Actions: functions the browser can call, that run only on the server.
// Every one re-checks who is logged in, since anyone can send the request.

export type FormState = { error?: string };

export async function signOut() {
  await deleteSession();
  redirect("/login");
}

export async function createGroup(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) redirect("/login?next=/groups");

  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 1 || name.length > 50) {
    return { error: "Pick a name between 1 and 50 characters." };
  }

  const groupId = await groups.createGroup(user.id, name);
  revalidatePath("/groups");
  redirect(`/groups/${groupId}`);
}

export async function joinGroup(_prev: FormState, formData: FormData): Promise<FormState> {
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/join/${code}`)}`);

  if (!/^[A-Z0-9]{6}$/.test(code)) {
    return { error: "Invite codes are 6 letters and numbers." };
  }

  const groupId = await groups.joinGroupByCode(user.id, code);
  if (!groupId) return { error: "No group has that code." };

  revalidatePath("/groups");
  redirect(`/groups/${groupId}`);
}

export async function leaveGroup(formData: FormData) {
  const user = await getUser();
  if (!user) redirect("/login");

  await groups.leaveGroup(user.id, String(formData.get("groupId") ?? ""));
  revalidatePath("/groups");
  redirect("/groups");
}
