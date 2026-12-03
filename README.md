# Folymarket

This will be the Polymarket of friend groups: bet **play points** (never real money) on what your friends will get up to, like "Will Erik be late on Friday?"

It's a website built **mobile-first**: it's designed for phones first and then spreads out to fit bigger screens.

## Tech stack

| Part | What it does |
| --- | --- |
| [Next.js](https://nextjs.org) | The framework that builds the website (uses React and TypeScript) |
| [Tailwind CSS](https://tailwindcss.com) | Styling with small classes like `p-4` or `md:grid-cols-2` |
| [Supabase](https://supabase.com) | Database and logins *(added in a later step)* |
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

## Where things live

```
src/
  app/
    layout.tsx        Wraps every page (the <html> tag, fonts, phone viewport)
    page.tsx          The home page at "/"
    globals.css       Global styles and colors (loads Tailwind)
  components/
    MarketCard.tsx    One market card with a YES/NO bar and buttons
  lib/
    sample-markets.ts Pretend markets until we have a database
```

## Useful commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app while you work on it |
| `npm run lint` | Check the code for common mistakes |
| `npm run build` | Build the production version (also catches type errors) |

## Build plan

1. ✅ Starter app with a phone-first layout *(this step)*
2. Sign-up and login (Supabase)
3. Groups and invite links
4. Creating a market
5. Betting with play points
6. Resolving a market, paying out points, and a leaderboard
