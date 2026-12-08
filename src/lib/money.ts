// Money helpers, used on both the server and in the browser.
// Amounts are stored as whole minor units (öre / cents): 12 kr is 1200.

export const CURRENCIES = ["SEK", "EUR", "USD", "NOK", "DKK", "GBP"] as const;
export type Currency = (typeof CURRENCIES)[number];

export function isCurrency(value: string): value is Currency {
  return (CURRENCIES as readonly string[]).includes(value);
}

// 1200, "SEK" -> "12 kr". Shows decimals only when there are some.
export function formatMoney(minor: number, currency: string): string {
  const whole = minor % 100 === 0;
  return new Intl.NumberFormat(currency === "SEK" ? "sv-SE" : "en", {
    style: "currency",
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(minor / 100);
}

// Like formatMoney, but with a + in front of gains: "+240 kr".
export function formatSigned(minor: number, currency: string): string {
  return (minor > 0 ? "+" : "") + formatMoney(minor, currency);
}

export type Side = "yes" | "no";

export type Debt = { from: string; to: string; amount: number };

// Who owes whom once a bet is decided.
// Every loser pays exactly their stake. It is split between the winners in
// proportion to what each winner put in. Rounding uses the "largest remainder"
// method, so each loser's debts add up to exactly their stake.
// If nobody won (or nobody lost) there is nothing to pay.
// A 1v1 challenge is the same thing with one person on each side.
export function computeDebts(
  stakes: { userId: string; side: Side; amount: number }[],
  outcome: Side,
): Debt[] {
  const winners = stakes.filter((s) => s.side === outcome);
  const losers = stakes.filter((s) => s.side !== outcome);
  const winnerTotal = winners.reduce((sum, w) => sum + w.amount, 0);
  if (winners.length === 0 || losers.length === 0 || winnerTotal === 0) return [];

  const debts: Debt[] = [];
  for (const loser of losers) {
    const shares = winners.map((w) => {
      const exact = (loser.amount * w.amount) / winnerTotal;
      return { to: w.userId, amount: Math.floor(exact), remainder: exact - Math.floor(exact) };
    });
    // Hand out the leftover öre to the biggest remainders first.
    let left = loser.amount - shares.reduce((sum, s) => sum + s.amount, 0);
    for (const share of [...shares].sort((a, b) => b.remainder - a.remainder)) {
      if (left <= 0) break;
      share.amount += 1;
      left -= 1;
    }
    for (const share of shares) {
      if (share.amount > 0) debts.push({ from: loser.userId, to: share.to, amount: share.amount });
    }
  }
  return debts;
}

// The fine for voting differently from the tiebreaker: about 50 kr in each
// currency, in minor units.
export const FINES: Record<Currency, number> = {
  SEK: 5000,
  NOK: 5000,
  DKK: 3500,
  EUR: 500,
  USD: 500,
  GBP: 400,
};

export function fineFor(currency: string): number {
  return isCurrency(currency) ? FINES[currency] : FINES.SEK;
}

// Fines after a tiebreak. Every bettor who voted differently from the
// tiebreakers pays one fine, split evenly between those who voted the same as
// the tiebreakers. If nobody voted right, it's split between the tiebreakers.
// Bettors who didn't vote at all pay nothing.
export function computeFines(
  votes: { userId: string; outcome: Side }[],
  outcome: Side,
  fine: number,
  tiebreakerIds: string[],
): Debt[] {
  const right = votes.filter((v) => v.outcome === outcome).map((v) => v.userId);
  const wrong = votes.filter((v) => v.outcome !== outcome).map((v) => v.userId);
  const receivers = right.length > 0 ? right : tiebreakerIds;

  const debts: Debt[] = [];
  for (const from of wrong) {
    const base = Math.floor(fine / receivers.length);
    let extra = fine - base * receivers.length; // leftover öre go to the first ones
    for (const to of receivers) {
      const amount = base + (extra > 0 ? 1 : 0);
      if (extra > 0) extra -= 1;
      if (amount > 0) debts.push({ from, to, amount });
    }
  }
  return debts;
}
