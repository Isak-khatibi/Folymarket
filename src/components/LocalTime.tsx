"use client";

// Shows a time in the phone's own time zone, like "Fri 5 Dec, 18:00".
// The server runs in UTC, so its first guess may differ by a few hours; React
// swaps in the browser's version as soon as the page loads.
export function LocalTime({ at }: { at: number }) {
  const text = new Date(at * 1000).toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <time dateTime={new Date(at * 1000).toISOString()} suppressHydrationWarning>
      {text}
    </time>
  );
}
