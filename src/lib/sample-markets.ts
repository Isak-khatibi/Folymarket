// Pretend data so the page has something to show.
// In a later step this will come from the Supabase database instead.

// A "type" describes the shape of the data. TypeScript uses it to warn you
// if you misspell a field or forget one.
export type Market = {
  id: string;
  question: string;
  group: string;
  closesAt: string; // a date like "2026-12-05"
  yesPoints: number; // total points bet on YES
  noPoints: number; // total points bet on NO
};

export const sampleMarkets: Market[] = [
  {
    id: "1",
    question: "Will Erik be late on Friday?",
    group: "Friday crew",
    closesAt: "2026-12-05",
    yesPoints: 820,
    noPoints: 180,
  },
  {
    id: "2",
    question: "Will Sara finish the marathon under 4 hours?",
    group: "Running club",
    closesAt: "2026-12-14",
    yesPoints: 300,
    noPoints: 450,
  },
  {
    id: "3",
    question: "Will anyone actually cook at the cabin trip?",
    group: "Cabin trip",
    closesAt: "2027-01-10",
    yesPoints: 120,
    noPoints: 600,
  },
];

// The YES chance is just the share of points on YES, shown as a percent.
export function yesPercent(market: Market): number {
  const total = market.yesPoints + market.noPoints;
  if (total === 0) return 50;
  return Math.round((market.yesPoints / total) * 100);
}
