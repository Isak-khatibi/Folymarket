// Shown instead of login when .env.local hasn't been filled in yet.
export function SetupNotice() {
  return (
    <div className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900">
      <p className="font-semibold">Supabase isn&apos;t connected yet</p>
      <p className="mt-1">
        Copy <code>.env.example</code> to <code>.env.local</code>, fill in your Supabase URL and
        key, then restart <code>npm run dev</code>. The README has step-by-step instructions.
      </p>
    </div>
  );
}
