# Frontend

Everything the user sees: the pages, the buttons, and how they look on a phone. For the database, logins and hosting, see [BACKEND.md](BACKEND.md).

## Tools

| Tool | What it does |
| --- | --- |
| [Next.js](https://nextjs.org) 16 | Builds the pages. Uses React and TypeScript |
| [Tailwind CSS](https://tailwindcss.com) 4 | Styling with small classes like `p-4` or `md:grid-cols-2` |

## Pages

Each folder under `src/app` that has a `page.tsx` becomes a page.

| URL | File | What it shows |
| --- | --- | --- |
| `/` | `src/app/page.tsx` | Logged out: a welcome screen with "Continue with Google". Logged in: your groups and the example markets |
| `/login` | `src/app/login/page.tsx` | The login screen. Shows an error if a login failed |
| `/groups` | `src/app/groups/page.tsx` | Your groups, plus forms to join one with a code or start a new one |
| `/groups/<id>` | `src/app/groups/[id]/page.tsx` | One group: invite code, share button, points leaderboard, "Leave group" |
| `/join/<code>` | `src/app/join/[code]/page.tsx` | Where invite links land. Code is filled in; one tap joins |

Pages that need a login send you to `/login?next=...` first, then back to where you were going.

## Components

Reusable pieces in `src/components`:

| File | What it is |
| --- | --- |
| `AppShell.tsx` | The frame around every page: top bar, content area, bottom bar. Pass `active="groups"` to highlight a tab |
| `BottomNav.tsx` | The phone tab bar (Markets, Groups). Hidden on big screens, which use links in the top bar instead |
| `UserMenu.tsx` | Top-right corner: "Log in", or your Google picture and "Log out" |
| `GoogleButton.tsx` | The "Continue with Google" button. It's a plain link to `/auth/google` |
| `GroupForms.tsx` | The "Join with a code" and "Start a new group" forms, with error messages |
| `CopyInvite.tsx` | The big invite code with a "Share link" button (share sheet on phones, copy on computers) |
| `Avatar.tsx` | Round profile picture, or the first letter of the name |
| `MarketCard.tsx` | One market card with a YES/NO bar. Still uses the example data in `src/lib/sample-markets.ts` |
| `SetupNotice.tsx` | Yellow box shown when Google login hasn't been set up yet |

## Server and client components

By default every component runs on the **server**: it can read the database directly and sends finished HTML to the phone. A file that starts with `"use client"` runs in the **browser** too, which it needs for anything interactive (a button that copies text, a form that shows "Joining…").

- Server: pages, `AppShell`, `UserMenu`, `BottomNav`
- Client: `GroupForms` (uses `useActionState`), `CopyInvite` (uses the clipboard)

Parts of a page that depend on who is logged in are wrapped in `<Suspense fallback={...}>`, so the rest of the page shows straight away and that part fills in when it's ready.

## Forms and Server Actions

Forms don't call an API with `fetch`. They call **Server Actions** from `src/app/actions.ts`: functions marked `"use server"` that the form runs on the server. `GroupForms.tsx` connects them with React's `useActionState`, which gives back `{ error }` to show under the field, and a `pending` flag for the button text.

| Action | Used by |
| --- | --- |
| `createGroup` | "Start a new group" form |
| `joinGroup` | "Join with a code" form, and `/join/<code>` |
| `leaveGroup` | "Leave group" button |
| `signOut` | "Log out" button |

## Mobile-first styling

Write the phone layout first, then add changes for bigger screens:

- A class without a prefix (`grid`, `p-4`) applies to all screens, starting with phones.
- `md:` applies from 768px wide (tablets, computers); `lg:` from 1024px.
- Tap targets are at least 44px tall (`min-h-11`, `min-h-12`).
- `pb-24` on the main area keeps the bottom bar from covering the last item.
- Colors come with a `dark:` version, so the app follows the phone's dark mode.

## Checking your work

```bash
npm run dev     # http://localhost:3000, updates as you save
npm run lint    # common mistakes
npm run build   # production build, also catches type errors
```

To see it as a phone, see "See it as a phone" in the [README](README.md).
