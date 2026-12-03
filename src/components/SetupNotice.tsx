// Shown instead of the login button when Google login hasn't been set up yet.
export function SetupNotice() {
  return (
    <div className="rounded-2xl bg-amber-50 p-4 text-left text-sm text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900">
      <p className="font-semibold">Google login isn&apos;t set up yet</p>
      <p className="mt-1">
        Copy <code>.dev.vars.example</code> to <code>.dev.vars</code>, add your Google client ID and
        secret, then restart <code>npm run dev</code>. BACKEND.md has step-by-step instructions.
      </p>
    </div>
  );
}
