const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export const formatMoney = (n: number | null | undefined) => (n == null ? "—" : money.format(Number(n)));

export function formatDate(d: string | null | undefined) {
  if (!d) return "—";
  // Dates are stored as YYYY-MM-DD; parse as UTC so they never shift a day.
  const date = new Date(d.length === 10 ? `${d}T00:00:00Z` : d);
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** "Today", "Yesterday", "5 days ago", then a date. For Andy's "Last seen". */
export function formatLastSeen(ts: string | null | undefined, now = new Date()) {
  if (!ts) return "Not yet signed in";
  const day = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const days = Math.round((day(now) - day(new Date(ts))) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 14) return `${days} days ago`;
  return formatDate(ts);
}
