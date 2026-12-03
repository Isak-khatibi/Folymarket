import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { BottomNav, type Tab } from "./BottomNav";
import { UserMenu } from "./UserMenu";

// The frame around every page: top bar, content area, and the phone bottom bar.
// The top bar's static part shows instantly; the user's avatar streams in.
export function AppShell({ children, active }: { children: ReactNode; active?: Tab }) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/" className="text-xl font-bold tracking-tight">
            <span className="text-indigo-600">F</span>olymarket
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex dark:text-slate-300">
            <Link href="/" className="hover:text-indigo-600">Markets</Link>
            <Link href="/groups" className="hover:text-indigo-600">Groups</Link>
          </nav>
          <Suspense fallback={<div className="h-9 w-9 rounded-full bg-slate-200 dark:bg-slate-800" />}>
            <UserMenu />
          </Suspense>
        </div>
      </header>

      {/* pb-24 leaves room so the bottom bar never covers the last item. */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-4 md:pb-8">{children}</main>

      <BottomNav active={active} />
    </div>
  );
}
