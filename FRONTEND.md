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
| `/` | `src/app/page.tsx` | Logged out: a welcome screen with "Continue with Google", "Sign up with email" and "Log in". Logged in: your groups and every active bet you can take part in (needs your vote, challenges for you, open bets), or "No active bets" |
| `/login` | `src/app/login/page.tsx` | Log in with Google, or with email and password. Shows an error if a login failed |
| `/signup` | `src/app/signup/page.tsx` | Sign up with name, email and password, then "Check your email" |
| `/verify?token=...` | `src/app/verify/page.tsx` | Where the email link leads: a "Confirm my email" button that creates the account |
| `/groups` | `src/app/groups/page.tsx` | Your groups, plus forms to join one with a code or start a new one |
| `/groups/<id>` | `src/app/groups/[id]/page.tsx` | One group: "New bet", active bets, settle-up list, leaderboard (net won/lost), past bets, invite code, "Leave group" |
| `/groups/<id>/new` | `src/app/groups/[id]/new/page.tsx` | Make a bet: a market or a 1v1 challenge |
| `/bets/<id>` | `src/app/bets/[id]/page.tsx` | One bet: money on each side, bet / accept / vote (with honesty pledge), who owes whom |
| `/join/<code>` | `src/app/join/[code]/page.tsx` | Where invite links land. Code is filled in; one tap joins |

Pages that need a login send you to `/login?next=...` first, then back to where you were going.

## Components

Reusable pieces in `src/components`:

| File | What it is |
| --- | --- |
| `AppShell.tsx` | The frame around every page: top bar, content area, bottom bar. Pass `active="groups"` to highlight a tab |
| `BottomNav.tsx` | The phone tab bar (Bets, Groups). Hidden on big screens, which use links in the top bar instead |
| `UserMenu.tsx` | Top-right corner: "Log in", or your Google picture and "Log out" |
| `GoogleButton.tsx` | The "Continue with Google" button. It's a plain link to `/auth/google` |
| `GroupForms.tsx` | The "Join with a code" and "Start a new group" forms, with error messages |
| `CopyInvite.tsx` | The big invite code with a "Share link" button (share sheet on phones, copy on computers) |
| `Avatar.tsx` | Round profile picture, or the first letter of the name |
| `BetCard.tsx` | One bet as a card: YES/NO bar, pot, your stake, and a status chip (Open, Vote now, Disputed...) |
| `BetForms.tsx` | New bet, place a bet, accept/decline a challenge, the honesty-pledge vote dialog (with the tiebreak/fine warning, or as the deciding vote), cancel |
| `DebtList.tsx` | Who owes whom, with "Mark paid" |
| `LocalTime.tsx` | A date and time in the phone's own time zone |
| `styles.ts` | Shared Tailwind classes for inputs, buttons and cards |

The example questions that rotate in the "Question" box of a new bet are in `src/lib/question-ideas.ts`. Edit that list to change them. Write `{name}` where a name should go: it becomes the first name of a random person in the group (not you).
| `AuthForms.tsx` | Email login, sign-up (and "Check your email"), and the "Confirm my email" button |
| `AuthCard.tsx` | The centered logo card around the login, sign-up and verify pages |

## Server and client components

By default every component runs on the **server**: it can read the database directly and sends finished HTML to the phone. A file that starts with `"use client"` runs in the **browser** too, which it needs for anything interactive (a button that copies text, a form that shows "Joining…").

- Server: pages, `AppShell`, `UserMenu`, `BottomNav`
- Client: `GroupForms`, `BetForms` and `AuthForms` (use `useActionState`), `CopyInvite` (uses the clipboard), `LocalTime` (uses the phone's time zone)

Parts of a page that depend on who is logged in are wrapped in `<Suspense fallback={...}>`, so the rest of the page shows straight away and that part fills in when it's ready.

## Forms and Server Actions

Forms don't call an API with `fetch`. They call **Server Actions** from `src/app/actions.ts`: functions marked `"use server"` that the form runs on the server. `GroupForms.tsx` connects them with React's `useActionState`, which gives back `{ error }` to show under the field, and a `pending` flag for the button text.

| Action | Used by |
| --- | --- |
| `createGroup` | "Start a new group" form |
| `joinGroup` | "Join with a code" form, and `/join/<code>` |
| `leaveGroup` | "Leave group" button |
| `createBet` | New bet form (market or challenge) |
| `placeStake` | Bet YES / NO on a market |
| `respondToChallenge` | Accept / Decline |
| `vote` | The honesty-pledge vote dialog |
| `decideTiebreak` | The tiebreaker's deciding vote |
| `cancelBet` | "Cancel bet" (creator only) |
| `toggleDebtPaid` | "Mark paid" |
| `signOut` | "Log out" button |
| `signUp`, `confirmEmail`, `logIn` | Email accounts, in `src/app/auth-actions.ts` |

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
