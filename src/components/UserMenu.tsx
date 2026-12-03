import Link from "next/link";
import { signOut } from "@/app/actions";
import { getUser } from "@/lib/auth";
import { Avatar } from "./Avatar";

// Shows "Log in" or the user's picture with a log-out button.
export async function UserMenu() {
  const user = await getUser();

  if (!user) {
    return (
      <Link
        href="/login"
        className="rounded-full bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
      >
        Log in
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Avatar name={user.name} url={user.avatarUrl} />
      <form action={signOut}>
        <button className="min-h-9 rounded-full px-3 text-sm text-slate-500 hover:text-slate-900 dark:hover:text-white">
          Log out
        </button>
      </form>
    </div>
  );
}
