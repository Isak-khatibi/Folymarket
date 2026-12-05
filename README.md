# Folymarket

This will be the Polymarket of friend groups: bet **real money** on what your friends will get up to, like "Will Erik be late on Friday?". The app keeps track of who bet what and **who owes whom**; you pay each other outside the app (Swish, cash, ...).

It's a website built **mobile-first**: it's designed for phones first and then spreads out to fit bigger screens.

## Tech stack

| Part | What it does |
| --- | --- |
| [Next.js](https://nextjs.org) | The framework that builds the website (uses React and TypeScript) |
| [Tailwind CSS](https://tailwindcss.com) | Styling with small classes like `p-4` or `md:grid-cols-2` |
| [Cloudflare Workers](https://developers.cloudflare.com/workers/) | Hosting: runs the app on Cloudflare |
| [Cloudflare D1](https://developers.cloudflare.com/d1/) | The database (users, groups, bets, debts) |
| Login | Google (using [Arctic](https://arcticjs.dev)), or email and password with a confirmation email sent by [Brevo](https://www.brevo.com) |

**More detail:**

- [FRONTEND.md](FRONTEND.md): pages, components, forms and mobile-first styling
- [BACKEND.md](BACKEND.md): database, how login works, security, setup and deploying to Cloudflare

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

### 4. Create the local database (first time, and whenever `migrations/` changes)

```bash
npm run db:migrate:local
```

### 5. Start the app

```bash
npm run dev
```

Open <http://localhost:3000> in your browser. Edit a file, save it, and the page updates on its own. Press `Ctrl + C` in Terminal to stop.

### 6. See it as a phone

- **In the browser:** in Chrome, press `Cmd + Option + I`, then click the phone icon (or `Cmd + Shift + M`) and pick an iPhone. In Safari, use *Develop → Enter Responsive Design Mode*.
- **On your real phone:** with the phone on the same Wi-Fi, `npm run dev` prints a **Network** address like `http://192.168.1.23:3000`. Open that on your phone.

## Logging in

You can sign up with **email and password** straight away. On your computer no email is sent: the confirmation link is shown on screen instead. The live site needs a free [Brevo](https://www.brevo.com) key to send the emails; see "Setup → Sending email" in [BACKEND.md](BACKEND.md).

The **"Continue with Google"** button appears once you add a Google OAuth client to `.dev.vars`. Follow "Setup → Google login" in [BACKEND.md](BACKEND.md).

## Useful commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app while you work on it |
| `npm run lint` | Check the code for common mistakes |
| `npm run build` | Build the production version (also catches type errors) |
| `npm run deploy` | Put it live on Cloudflare (see [BACKEND.md](BACKEND.md)) |

## Build plan

1. ✅ Starter app with a phone-first layout
2. ✅ Google login (Cloudflare D1)
3. ✅ Friend groups with invite codes and links
4. ✅ Bets in real money: markets (shared pot) and 1v1 challenges
5. ✅ Everyone who bet votes on the outcome; a who-owes-whom list to settle up
6. ✅ Sign up with email and password (confirmed by email)
7. Notifications when you need to vote or were challenged
