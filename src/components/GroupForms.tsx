"use client";

import { useActionState } from "react";
import { createGroup, joinGroup, type FormState } from "@/app/actions";

const inputClass =
  "min-h-12 w-full rounded-xl bg-white px-4 text-base ring-1 ring-slate-300 outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-slate-900 dark:ring-slate-700";
const buttonClass =
  "min-h-12 shrink-0 rounded-xl bg-indigo-600 px-5 font-semibold text-white active:scale-95 disabled:opacity-60";

export function JoinGroupForm({ defaultCode = "" }: { defaultCode?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(joinGroup, {});
  return (
    <form action={action} className="space-y-2">
      <label htmlFor="code" className="text-sm font-semibold">Join with a code</label>
      <div className="flex gap-2">
        <input
          id="code"
          name="code"
          defaultValue={defaultCode}
          placeholder="ABC123"
          maxLength={6}
          autoCapitalize="characters"
          autoComplete="off"
          required
          className={`${inputClass} font-mono uppercase tracking-widest`}
        />
        <button className={buttonClass} disabled={pending}>
          {pending ? "Joining…" : "Join"}
        </button>
      </div>
      {state.error && <p className="text-sm text-rose-600">{state.error}</p>}
    </form>
  );
}

export function CreateGroupForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(createGroup, {});
  return (
    <form action={action} className="space-y-2">
      <label htmlFor="name" className="text-sm font-semibold">Start a new group</label>
      <div className="flex gap-2">
        <input
          id="name"
          name="name"
          placeholder="Friday crew"
          maxLength={50}
          required
          className={inputClass}
        />
        <button className={buttonClass} disabled={pending}>
          {pending ? "Creating…" : "Create"}
        </button>
      </div>
      {state.error && <p className="text-sm text-rose-600">{state.error}</p>}
    </form>
  );
}
