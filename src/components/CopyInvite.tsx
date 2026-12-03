"use client";

import { useState } from "react";

// Shows the invite code big, with a button that copies a join link.
export function CopyInvite({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const link = `${window.location.origin}/join/${code}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Join my Folymarket group", url: link });
        return;
      }
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The user closed the share sheet; nothing to do.
    }
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-indigo-50 p-4 dark:bg-indigo-950/50">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-indigo-700 dark:text-indigo-300">Invite code</p>
        <p className="font-mono text-2xl font-bold tracking-[0.3em]">{code}</p>
      </div>
      <button
        onClick={copy}
        className="min-h-11 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white active:scale-95"
      >
        {copied ? "Copied!" : "Share link"}
      </button>
    </div>
  );
}
