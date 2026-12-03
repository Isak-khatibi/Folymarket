# Folymarket

This will be the Polymarket of friend groups: bet **play points** (never real money) on what your friends will get up to, like "Will Erik be late on Friday?"

It's a website built **mobile-first**: it's designed for phones first and then spreads out to fit bigger screens.

## Tech stack

| Part | What it does |
| --- | --- |
| [Next.js](https://nextjs.org) | The framework that builds the website (uses React and TypeScript) |
| [Tailwind CSS](https://tailwindcss.com) | Styling with small classes like `p-4` or `md:grid-cols-2` |
| [Supabase](https://supabase.com) | Database and Google logins |
| [Vercel](https://vercel.com) | Free hosting with a preview link for every pull request *(later)* |

## Run it on your Mac

### 1. Install Node.js (one time only)

Node.js runs JavaScript outside the browser. Next.js needs it.

1. Go to <https://nodejs.org> and download the **LTS** installer for macOS.
2. Open the downloaded file and click through the installer.
3. Open the **Terminal** app and check that it worked:

   ```bash
   node -v
   npm -v
   ```

   Both should print a version number. `npm` comes with Node.js and installs packages (code other people wrote that we reuse).

### 2. Get the latest code

In Terminal, go to your Folymarket folder and pull the latest changes from GitHub:

```bash
cd path/to/Folymarket
git checkout main
git pull
```

> Tip: type `cd ` (with a space) and drag the folder from Finder into Terminal to fill in the path.

### 3. Install the packages (first time, and whenever `package.json` changes)

```bash
npm install
```

This reads `package.json` and downloads everything into a `node_modules` folder. That folder is big and is never committed to git (see `.gitignore`).

### 4. Start the app

```bash
npm run dev
```

Open <http://localhost:3000> in your browser. Edit a file, save it, and the page updates on its own. Press `Ctrl + C` in Terminal to stop.

### 5. See it as a phone

- **In the browser:** in Chrome, press `Cmd + Option + I`, then click the phone icon (or `Cmd + Shift + M`) and pick an iPhone. In Safari, use *Develop → Enter Responsive Design Mode*.
- **On your real phone:** with the phone on the same Wi-Fi, `npm run dev` prints a **Network** address like `http://192.168.1.23:3000`. Open that on your phone.

## Set up logins and the database (one time only)

The app keeps accounts and friend groups in a free [Supabase](https://supabase.com) project, and people log in with Google. Until this is done, the app shows a yellow "Supabase isn't connected yet" box.

### A. Create the Supabase project

1. Sign up at <https://supabase.com> and click **New project**. Pick any name and a strong database password.
2. When it's ready, open **SQL Editor**, paste in the whole of `supabase/migrations/0001_accounts_and_groups.sql`, and click **Run**. This creates the tables and the security rules.
3. Click **Connect** at the top (or **Project Settings → API Keys**) and copy the **Project URL** and the **Publishable key**.
4. In the Folymarket folder, copy `.env.example` to a new file named `.env.local` and paste both values in. `.env.local` is never committed to git.

### B. Turn on Google login

1. Go to <https://console.cloud.google.com>, create a project, then open **APIs & Services → OAuth consent screen** and fill in the app name and your email (choose **External**).
2. Open **APIs & Services → Credentials → Create credentials → OAuth client ID**. Pick **Web application**.
3. Under **Authorized redirect URIs**, add the callback URL that Supabase shows in **Authentication → Sign In / Providers → Google** (it looks like `https://<your-project-id>.supabase.co/auth/v1/callback`).
4. Copy the Google **Client ID** and **Client secret** into that same Google page in Supabase and switch Google **on**.
5. In Supabase, open **Authentication → URL Configuration**. Set **Site URL** to `http://localhost:3000` and add `http://localhost:3000/**` under **Redirect URLs**. (Add your phone's Network address, such as `http://192.168.1.23:3000/**`, too if you want to log in from your phone.)
6. Restart `npm run dev`. The "Continue with Google" button now works.

## Where things live

```
src/
  proxy.ts            Runs before each request and keeps the login fresh
  app/
    layout.tsx        Wraps every page (the <html> tag, fonts, phone viewport)
    page.tsx          The home page at "/"
    actions.ts        Server Actions: log in/out, create, join and leave groups
    login/            The login page
    auth/callback/    Where Google sends people back after logging in
    groups/           Your groups, plus one page per group (/groups/<id>)
    join/[code]/      Invite links like /join/ABC123
  components/         Reusable pieces of UI (cards, forms, top and bottom bars)
  lib/
    auth.ts           getUser(): who is logged in
    groups.ts         Reads groups and members from the database
    supabase/         Connects to Supabase
    sample-markets.ts Pretend markets until markets are in the database
supabase/
  migrations/         SQL that sets up the database tables and security rules
```

## Useful commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app while you work on it |
| `npm run lint` | Check the code for common mistakes |
| `npm run build` | Build the production version (also catches type errors) |

## Build plan

1. ✅ Starter app with a phone-first layout
2. ✅ Google login (Supabase)
3. ✅ Friend groups with invite codes and links
4. Creating a market
5. Betting with play points
6. Resolving a market, paying out points, and a leaderboard
