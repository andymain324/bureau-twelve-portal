const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export const formatMoney = (n: number | null | undefined) => (n == null ? "—" : money.format(Number(n)));

export function formatDate(d: string | null | undefined) {
  if (!d) return "—";
  // Dates are stored as YYYY-MM-DD; parse as UTC so they never shift a day.
  const date = new Date(d.length === 10 ? `${d}T00:00:00Z` : d);
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
