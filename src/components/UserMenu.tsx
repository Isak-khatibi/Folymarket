import Link from "next/link";
import { signOut } from "@/app/actions";
import { getUser } from "@/lib/auth";
import { countUnread } from "@/lib/server/notifications";
import { Avatar } from "./Avatar";

// Shows "Log in", or the notification bell and the user's picture with a
// log-out button.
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

  const unread = await countUnread(user.id);

  return (
    <div className="flex items-center gap-2">
      <Link
        href="/notifications"
        aria-label={unread > 0 ? `Notifications, ${unread} new` : "Notifications"}
        className="relative flex size-10 items-center justify-center rounded-full text-xl hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        🔔
        {unread > 0 && (
          <span className="absolute right-0 top-0 flex min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-xs font-bold leading-5 text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </Link>
      <Avatar name={user.name} url={user.avatarUrl} />
      <form action={signOut}>
        <button className="min-h-9 rounded-full px-3 text-sm text-slate-500 hover:text-slate-900 dark:hover:text-white">
          Log out
        </button>
      </form>
    </div>
  );
}
