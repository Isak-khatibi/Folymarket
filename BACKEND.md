# Backend

Logins, the database, and hosting. Everything runs on [Cloudflare](https://cloudflare.com). For pages and styling, see [FRONTEND.md](FRONTEND.md).

## How it fits together

| Part | Cloudflare product | What it does |
| --- | --- | --- |
| Hosting | **Workers** | Runs the Next.js app close to every user. The [OpenNext adapter](https://opennext.js.org/cloudflare) turns the Next.js build into a Worker |
| Database | **D1** | A SQLite database. Holds users, logins, groups, members, bets and debts |
| Secrets | **Worker secrets** | The Google client ID and secret |

Login is "Sign in with Google" using [Arctic](https://arcticjs.dev), a small OAuth library. We keep our own login sessions in D1, so nothing else is needed.

```
Phone ──► Cloudflare Worker (Next.js) ──► D1 database
                    │
                    └──► Google (only while logging in)
```

## Files

```
wrangler.jsonc                Cloudflare settings: Worker name, D1 database
open-next.config.ts           Settings for the OpenNext adapter
migrations/                   SQL that creates and changes the database tables
.dev.vars.example             Template for local secrets (copy to .dev.vars)
cloudflare-env.d.ts           Types for env.DB etc. Made by `npm run cf-typegen`
scripts/patch-for-cloudflare.mjs  Temporary fixes, see "Known issues" below
src/
  app/
    actions.ts                Server Actions: create/join/leave group, log out
    auth/google/route.ts      Step 1 of login: send the user to Google
    auth/google/callback/     Step 2 of login: Google sends them back here
    auth-actions.ts           Server Actions: email sign-up, confirm, log in
  lib/
    auth.ts                   getUser() and requireUser() for pages
    server/
      db.ts                   getDB(): the D1 database
      session.ts              Creating, reading and deleting login sessions
      google.ts               The Google OAuth client
      users.ts                Saving a user after they log in with Google
      email-auth.ts           Email sign-up, confirmation links, password login
      password.ts             Hashing and checking passwords
      email.ts                Sending email through Brevo
      groups.ts               All group reads and writes
      bets.ts                 All bet reads and writes, voting and resolving
      notifications.ts        In-app and email notifications about new bets and stakes
      origin.ts               The site's own address, for links in emails
    bets.ts                   Bet types and the "phase" of a bet
    money.ts                  Currencies, formatting, and computeDebts()
```

Files under `src/lib/server` start with `import "server-only"`, so they can never end up in the browser by mistake.

## Database

The tables are in `migrations/`: `0001_accounts_and_groups.sql`, `0002_bets.sql`, `0003_tiebreak_and_fines.sql`, `0004_email_login.sql` and `0005_subjects_and_notifications.sql`.

| Table | What a row is |
| --- | --- |
| `users` | A person. Linked to their Google account by `google_id` |
| `sessions` | One login on one device. Expires after 30 days |
| `password_logins` | The password hash for an account that can log in with email |
| `email_signups` | A sign-up waiting for its email link to be used (24 hours) |
| `groups` | A friend group with a unique 6-character `invite_code` and a `currency` (SEK, EUR, USD, NOK, DKK, GBP) |
| `group_members` | One person in one group, with their `role` (`owner` or `member`) |
| `bets` | A `market` (anyone bets any amount) or a `challenge` (1v1). Has a deadline `closes_at` and a `status`: `pending` → `open` → `resolved` / `cancelled` / `declined` |
| `bet_subjects` | One person a market is about. A market can be about several people |
| `stakes` | Money one person has on YES or NO of a bet. One side per person |
| `votes` | After the deadline, each bettor's vote on what happened |
| `tiebreak_votes` | A tiebreaker's deciding vote. With several, they must all agree |
| `notifications` | "Anna made a bet" / "Anna bet 50 kr on YES", for one person. `read_at` is set when they open the 🔔 page |
| `debts` | Who owes whom once a bet resolves (`kind`: `bet` or `fine`), and when it was marked paid |

### Money and bets

- **Real money, settled outside the app.** The app never moves money. It only records stakes and works out debts.
- Amounts are stored in **minor units** (öre / cents), so 12 kr is `1200`. This keeps sums exact.
- **Resolving:** after `closes_at`, bettors have **24 hours** to vote. The bet resolves as soon as **all** bettors vote the same way; until then it's "Disputed" and votes can be changed. The creator can cancel any time before it resolves.
- **Tiebreak:** if they haven't all agreed after 24 hours, the **tiebreakers** decide: **everyone** a market is about (every market must name at least one), or the **judge** a 1v1 challenger picks. Tiebreakers don't see how the bettors voted, but do see each other's votes. With several, the bet is only decided once they **all vote the same** (`tiebreak_votes`); until then they can change their vote. `decided_by` is whoever's vote completed the agreement.
- **Fines (`computeFines`):** after a tiebreak, every bettor who voted differently from the tiebreaker pays about 50 kr (`FINES` in `src/lib/money.ts`: 50 SEK/NOK, 35 DKK, 5 EUR/USD, 4 GBP), split evenly between those who voted the same as the tiebreaker. If nobody did, it's split between the tiebreakers. Bettors who never voted aren't fined. Fines are `debts` rows with `kind = 'fine'`.
- **Payout (`computeDebts` in `src/lib/money.ts`):** each loser pays exactly their stake, split between the winners in proportion to what each winner put in. Leftover öre from rounding go to the largest remainders. A challenge is one loser paying one winner.
- **Secret bets:** every market is "about" one or more members. They can't see it (or bet, or get notified about it) until it's resolved, or until they're needed for a tiebreak.
- **Notifications:** when someone makes a bet or puts money on a market, everyone else in the group gets a notification in the app (🔔 at the top, `/notifications`) and an email through Brevo, except the people the bet is about. Emails are sent after the response (`after()`), so a slow or failed email never blocks the bet. Anyone can turn emails off on `/notifications` (`users.email_notifications`).
- The deadline and "still open" checks are in the SQL itself, so two requests at the same moment can't sneak a bet in late or resolve a bet twice.

### Changing the database

Never edit a migration that has already been applied. Add a new file instead, like `migrations/0002_markets.sql`, then run:

```bash
npm run db:migrate:local    # your local copy (in the .wrangler folder)
npm run db:migrate:remote   # the real database on Cloudflare
```

To look at your local data:

```bash
npx wrangler d1 execute folymarket --local --command "SELECT * FROM users"
```

## How logging in works

There are two ways in: **Google**, or **email + password**. Both end the same way, with a session (step 4 below).

### Google

1. "Continue with Google" opens `/auth/google`. It makes two one-time secrets (`state` and a PKCE `code_verifier`), saves them in cookies for 10 minutes, and sends the browser to Google.
2. The user picks an account. Google sends them to `/auth/google/callback` with a one-time `code`.
3. The callback checks `state` matches, swaps the `code` for Google's ID token, and reads the user's Google id, email, name and picture.
4. It creates or updates the row in `users`, then creates a **session**: a random token in an `httpOnly` cookie called `folymarket_session`. D1 stores only the SHA-256 **hash** of the token, so a leaked database can't be used to log in.
5. On every request, `getUser()` hashes the cookie and looks it up in `sessions`.

"Log out" deletes the session row and the cookie.

### Email and password

1. **Sign up** (`/signup`): name, email and password. Nothing is created yet. The password is hashed (PBKDF2-SHA256, 100,000 rounds, random salt, in `src/lib/server/password.ts`) and kept in `email_signups` with a random token. Only the token's SHA-256 hash is stored.
2. We **email a link** to `/verify?token=...` through [Brevo](https://www.brevo.com). It works for 24 hours, and only the newest link for an email works.
3. The link opens a page with a **"Confirm my email"** button. The account is made only when that is pressed, not when the page opens, because email scanners open links by themselves.
4. Pressing it creates the user plus a row in `password_logins`, deletes the sign-up, and logs them in.
5. **Log in** (`/login`) checks the password against the hash. A wrong email and a wrong password give the same message and take the same time, so nobody can find out who has an account.

Details:
- Sign-up never says whether an email already has an account. If it has, that address gets a "you already have an account" email instead.
- Email-only users have the placeholder `google_id` `email:<their id>`, because the column can't be empty. If they later use Google with the same email, it becomes their real Google id and it's still one account. It also works the other way round: signing up with the email of a Google account adds a password to that account.
- **In local development without Brevo keys**, no email is sent. The confirmation link is shown on the "Check your email" screen instead.

## Security rules

D1 has no per-row permissions, so the code enforces them:

- **Every Server Action checks the login itself** with `getUser()`. A form being hidden is not protection: anyone can send the request.
- **The user id always comes from the session**, never from the form. `groups.ts` functions take that id and only return groups you are a member of. Someone else's group gives a 404.
- **You can only join with the invite code.** There is no way to list other people's groups.
- **Money is only worked out by the server.** The browser sends a bet amount, never a payout or a debt. Only the two people in a debt can mark it paid.
- Redirect targets after login must start with `/`, so a link can't send people to another site.

## Setup

### 1. Run it locally (no Cloudflare account needed)

```bash
npm install
npm run db:migrate:local   # creates the local database in .wrangler/
npm run dev
```

`next dev` uses a local copy of D1, so you can work offline. Email sign-up works straight away, and the confirmation link is shown on screen instead of being emailed. The Google button only shows up once you add Google keys (step 2).

### 2. Google login

1. Go to <https://console.cloud.google.com> and create a project.
2. **APIs & Services → OAuth consent screen**: choose **External**, fill in the app name and your email. Under **Test users**, add the Google accounts that will try it.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**, type **Web application**.
4. Under **Authorized redirect URIs** add:
   - `http://localhost:3000/auth/google/callback`
   - later, your live address, e.g. `https://folymarket.<your-subdomain>.workers.dev/auth/google/callback`
5. Copy `.dev.vars.example` to `.dev.vars` and paste in the **Client ID** and **Client secret**. `.dev.vars` is never committed to git.
6. Restart `npm run dev`.

To log in from your phone on the same Wi-Fi, Google needs an `https` address or `localhost`, so test Google login on the computer, or deploy (step 4).

### 3. Sending email (Brevo)

Needed for email sign-up on the live site. Locally it's optional. Brevo's free plan sends 300 emails a day, and works without your own domain: you send from an address you already have, such as your Gmail.

1. Make a free account at <https://www.brevo.com>.
2. **Senders, domains & dedicated IPs → Senders → Add a sender**. Use your own email (e.g. your Gmail), then click the confirmation link Brevo sends you.
3. **SMTP & API → API Keys → Generate a new API key**, and copy it (it starts with `xkeysib-`).
4. **Security → Authorised IPs**: turn off "blocking of unknown IP addresses". Cloudflare sends from changing addresses, and Brevo would otherwise refuse them.
5. Locally, put it in `.dev.vars` (optional):
   ```
   BREVO_API_KEY=xkeysib-xxxxxxxx
   EMAIL_FROM=you@gmail.com
   ```
6. On Cloudflare:
   ```bash
   npx wrangler secret put BREVO_API_KEY
   npx wrangler secret put EMAIL_FROM
   ```

Without your own domain, some emails land in the **spam folder**, because they say they're from Gmail but are sent by Brevo. Tell friends to check spam and mark it "Not spam". Buying a domain and verifying it in Brevo fixes this.

Without these secrets on the live site, sign-up says "Signing up with email isn't set up yet. Use Google for now."

### 4. Deploy to Cloudflare

1. Make a free account at <https://dash.cloudflare.com>, then log in from the Terminal:
   ```bash
   npx wrangler login
   ```
2. Create the real database and copy the `database_id` it prints into `wrangler.jsonc`:
   ```bash
   npx wrangler d1 create folymarket
   ```
3. Create the tables in it:
   ```bash
   npm run db:migrate:remote
   ```
4. Save the Google secrets on Cloudflare (it asks for each value):
   ```bash
   npx wrangler secret put GOOGLE_CLIENT_ID
   npx wrangler secret put GOOGLE_CLIENT_SECRET
   ```
5. Deploy:
   ```bash
   npm run deploy
   ```
   It prints the live address. Add its `/auth/google/callback` to Google (step 2.4), and save the Brevo secrets (step 3).

To try the real Worker on your computer before deploying, run `npm run preview`.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Local app with a local D1 database |
| `npm run db:migrate:local` | Apply new migrations to the local database |
| `npm run db:migrate:remote` | Apply new migrations to the Cloudflare database |
| `npm run preview` | Build as a Worker and run it locally, like production |
| `npm run deploy` | Build and deploy to Cloudflare |
| `npm run cf-typegen` | Regenerate `cloudflare-env.d.ts` after changing `wrangler.jsonc` |

## Known issues

The OpenNext adapter (1.20.19) doesn't fully support Next.js 16.5 yet:

- `scripts/patch-for-cloudflare.mjs` fixes two mismatches between them. `preview` and `deploy` run it automatically. Without it every page on the Worker is a 500 error. When a newer `@opennextjs/cloudflare` comes out, update it, delete the script, and check that `npm run preview` still works.
- Next.js's experimental `cacheComponents` and `partialPrefetching` settings are off, because pages hang on the Worker with them on.
