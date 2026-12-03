# Backend

Logins, the database, and hosting. Everything runs on [Cloudflare](https://cloudflare.com). For pages and styling, see [FRONTEND.md](FRONTEND.md).

## How it fits together

| Part | Cloudflare product | What it does |
| --- | --- | --- |
| Hosting | **Workers** | Runs the Next.js app close to every user. The [OpenNext adapter](https://opennext.js.org/cloudflare) turns the Next.js build into a Worker |
| Database | **D1** | A SQLite database. Holds users, logins, groups and members |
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
  lib/
    auth.ts                   getUser() and requireUser() for pages
    server/
      db.ts                   getDB(): the D1 database
      session.ts              Creating, reading and deleting login sessions
      google.ts               The Google OAuth client
      users.ts                Saving a user after they log in
      groups.ts               All group reads and writes
```

Files under `src/lib/server` start with `import "server-only"`, so they can never end up in the browser by mistake.

## Database

The tables are in `migrations/0001_accounts_and_groups.sql`.

| Table | What a row is |
| --- | --- |
| `users` | A person. Linked to their Google account by `google_id` |
| `sessions` | One login on one device. Expires after 30 days |
| `groups` | A friend group with a unique 6-character `invite_code` |
| `group_members` | One person in one group, with their `role` (`owner` or `member`) and `points` (starts at 1,000) |

Points belong to a membership, not a person, so each group is its own game.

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

1. "Continue with Google" opens `/auth/google`. It makes two one-time secrets (`state` and a PKCE `code_verifier`), saves them in cookies for 10 minutes, and sends the browser to Google.
2. The user picks an account. Google sends them to `/auth/google/callback` with a one-time `code`.
3. The callback checks `state` matches, swaps the `code` for Google's ID token, and reads the user's Google id, email, name and picture.
4. It creates or updates the row in `users`, then creates a **session**: a random token in an `httpOnly` cookie called `folymarket_session`. D1 stores only the SHA-256 **hash** of the token, so a leaked database can't be used to log in.
5. On every request, `getUser()` hashes the cookie and looks it up in `sessions`.

"Log out" deletes the session row and the cookie.

## Security rules

D1 has no per-row permissions, so the code enforces them:

- **Every Server Action checks the login itself** with `getUser()`. A form being hidden is not protection: anyone can send the request.
- **The user id always comes from the session**, never from the form. `groups.ts` functions take that id and only return groups you are a member of. Someone else's group gives a 404.
- **You can only join with the invite code.** There is no way to list other people's groups.
- **Points are only changed by the server.** The browser never sends a points value.
- Redirect targets after login must start with `/`, so a link can't send people to another site.

## Setup

### 1. Run it locally (no Cloudflare account needed)

```bash
npm install
npm run db:migrate:local   # creates the local database in .wrangler/
npm run dev
```

`next dev` uses a local copy of D1, so you can work offline. Until you add Google keys (step 2), the app shows "Google login isn't set up yet".

### 2. Google login

1. Go to <https://console.cloud.google.com> and create a project.
2. **APIs & Services → OAuth consent screen**: choose **External**, fill in the app name and your email. Under **Test users**, add the Google accounts that will try it.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**, type **Web application**.
4. Under **Authorized redirect URIs** add:
   - `http://localhost:3000/auth/google/callback`
   - later, your live address, e.g. `https://folymarket.<your-subdomain>.workers.dev/auth/google/callback`
5. Copy `.dev.vars.example` to `.dev.vars` and paste in the **Client ID** and **Client secret**. `.dev.vars` is never committed to git.
6. Restart `npm run dev`.

To log in from your phone on the same Wi-Fi, Google needs an `https` address or `localhost`, so test login on the computer, or deploy (step 3).

### 3. Deploy to Cloudflare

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
   It prints the live address. Add its `/auth/google/callback` to Google (step 2.4).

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
