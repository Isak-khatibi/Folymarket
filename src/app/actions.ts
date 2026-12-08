"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/auth";
import { MAX_STAKE } from "@/lib/bets";
import { isCurrency, type Side } from "@/lib/money";
import * as bets from "@/lib/server/bets";
import * as groups from "@/lib/server/groups";
import * as notifications from "@/lib/server/notifications";
import { siteOrigin } from "@/lib/server/origin";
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
  const currency = String(formData.get("currency") ?? "SEK");
  if (!isCurrency(currency)) return { error: "Pick a currency from the list." };

  const groupId = await groups.createGroup(user.id, name, currency);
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

// ---- Bets ----
// Money comes in as whole kr / € / $ and is stored in minor units (x100).
// Who did it always comes from the session; the browser only says which bet.

function readSide(value: FormDataEntryValue | null): Side | null {
  return value === "yes" || value === "no" ? value : null;
}

function readAmount(value: FormDataEntryValue | null): number | null {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > MAX_STAKE) return null;
  return n * 100;
}

// Turns a BetError into a message for the form; anything else is a real bug.
async function attempt(work: () => Promise<void>): Promise<FormState> {
  try {
    await work();
    return {};
  } catch (e) {
    if (e instanceof bets.BetError) return { error: e.message };
    throw e;
  }
}

// Tells the rest of the group. A failed notification never undoes the bet.
async function notify(input: Omit<Parameters<typeof notifications.notifyGroup>[0], "origin">) {
  try {
    await notifications.notifyGroup({ ...input, origin: await siteOrigin() });
  } catch (e) {
    console.error("Could not send notifications:", e);
  }
}

// Every page can show bets (home feed, group page, bet page), so refresh them all.
function refreshBets() {
  revalidatePath("/", "layout");
}

export async function createBet(_prev: FormState, formData: FormData): Promise<FormState> {
  const groupId = String(formData.get("groupId") ?? "");
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/groups/${groupId}/new`)}`);

  const question = String(formData.get("question") ?? "").trim();
  if (question.length < 1 || question.length > 140) {
    return { error: "Write a question between 1 and 140 characters." };
  }
  // The browser turns the local date and time into epoch milliseconds.
  const closesAt = Math.floor(Number(formData.get("closesAt")) / 1000);
  const now = Date.now() / 1000;
  if (!Number.isFinite(closesAt) || closesAt < now + 60) {
    return { error: "Pick a deadline in the future." };
  }
  if (closesAt > now + 366 * 24 * 60 * 60) {
    return { error: "Pick a deadline within a year." };
  }

  let betId = "";
  const kind = formData.get("kind");
  const state = await attempt(async () => {
    if (kind === "challenge") {
      const side = readSide(formData.get("side"));
      const amount = readAmount(formData.get("amount"));
      if (!side) throw new bets.BetError("Pick YES or NO.");
      if (!amount) throw new bets.BetError(`Pick a whole amount from 1 to ${MAX_STAKE.toLocaleString()}.`);
      const opponentId = String(formData.get("opponentId") ?? "");
      if (!opponentId) throw new bets.BetError("Pick who to challenge.");
      const judgeId = String(formData.get("judgeId") ?? "");
      betId = await bets.createChallenge(user.id, { groupId, question, closesAt, opponentId, judgeId, side, amount });
    } else {
      const subjectIds = formData.getAll("subjectIds").map(String);
      betId = await bets.createMarket(user.id, { groupId, question, closesAt, subjectIds });
    }
  });
  if (state.error) return state;

  await notify({ betId, actorId: user.id, kind: "new_bet" });
  refreshBets();
  redirect(`/bets/${betId}`);
}

export async function placeStake(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) redirect("/login");

  const side = readSide(formData.get("side"));
  const amount = readAmount(formData.get("amount"));
  if (!side) return { error: "Pick YES or NO." };
  if (!amount) return { error: `Pick a whole amount from 1 to ${MAX_STAKE.toLocaleString()}.` };

  const betId = String(formData.get("betId") ?? "");
  const state = await attempt(() => bets.placeStake(betId, user.id, side, amount));
  if (state.error) return state;
  await notify({ betId, actorId: user.id, kind: "stake", side, amount });
  refreshBets();
  return state;
}

export async function respondToChallenge(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) redirect("/login");

  const accept = formData.get("answer") === "accept";
  const state = await attempt(() => bets.respondToChallenge(String(formData.get("betId") ?? ""), user.id, accept));
  if (!state.error) refreshBets();
  return state;
}

export async function vote(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) redirect("/login");

  if (formData.get("pledge") !== "on") return { error: "Promise to vote honestly first." };
  const outcome = readSide(formData.get("outcome"));
  if (!outcome) return { error: "Pick YES or NO." };

  const state = await attempt(() => bets.castVote(String(formData.get("betId") ?? ""), user.id, outcome));
  if (!state.error) refreshBets();
  return state;
}

// The tiebreaker's deciding vote, after the bettors didn't agree in time.
export async function decideTiebreak(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) redirect("/login");

  if (formData.get("pledge") !== "on") return { error: "Promise to vote honestly first." };
  const outcome = readSide(formData.get("outcome"));
  if (!outcome) return { error: "Pick YES or NO." };

  const state = await attempt(() => bets.decideTiebreak(String(formData.get("betId") ?? ""), user.id, outcome));
  if (!state.error) refreshBets();
  return state;
}

export async function cancelBet(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) redirect("/login");

  const state = await attempt(() => bets.cancelBet(String(formData.get("betId") ?? ""), user.id));
  if (!state.error) refreshBets();
  return state;
}

export async function toggleDebtPaid(formData: FormData) {
  const user = await getUser();
  if (!user) redirect("/login");

  await bets.setDebtPaid(
    user.id,
    {
      betId: String(formData.get("betId") ?? ""),
      kind: String(formData.get("kind") ?? "bet"),
      from: String(formData.get("from") ?? ""),
      to: String(formData.get("to") ?? ""),
    },
    formData.get("paid") === "1",
  );
  refreshBets();
}

// ---- Notifications ----

export async function markNotificationsRead() {
  const user = await getUser();
  if (!user) redirect("/login");
  await notifications.markAllRead(user.id);
  revalidatePath("/", "layout");
}

export async function setEmailNotifications(formData: FormData) {
  const user = await getUser();
  if (!user) redirect("/login?next=/notifications");
  await notifications.setEmailNotifications(user.id, formData.get("on") === "1");
  revalidatePath("/notifications");
}
