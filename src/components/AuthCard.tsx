import Link from "next/link";
import type { ReactNode } from "react";

// The centered card with the logo used by /login, /signup and /verify.
export function AuthCard({ subtitle, children }: { subtitle: string; children: ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <Link href="/" className="text-3xl font-bold tracking-tight">
            <span className="text-indigo-600">F</span>olymarket
          </Link>
          <p className="mt-2 text-slate-500">{subtitle}</p>
        </div>
        {children}
      </div>
    </main>
  );
}

export function OrDivider() {
  return (
    <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-slate-400">
      <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" /> or{" "}
      <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
    </div>
  );
}
