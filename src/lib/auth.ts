import "server-only";
import { redirect } from "next/navigation";
import { getSessionUser, type SessionUser } from "./server/session";

export type User = SessionUser;

// Returns the logged-in user, or null if nobody is logged in.
export const getUser = getSessionUser;

// Same as getUser, but sends visitors to the login page if nobody is logged in.
export async function requireUser(next = "/"): Promise<User> {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}
