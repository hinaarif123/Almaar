export function formatMoney(
  value: number | string | null | undefined,
  currency = "PKR",
) {
  if (value === null || value === undefined || value === "") return "—";
  const amount = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(amount)) return "—";
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDateTime(value: string | null | undefined, timeZone = "Asia/Karachi") {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(date);
}

export function formatDate(value: string, timeZone = "Asia/Karachi") {
  const date = new Date(`${value}T12:00:00Z`);
  return new Intl.DateTimeFormat("en-PK", {
    day: "numeric",
    month: "short",
    timeZone,
  }).format(date);
}

export function formatDelta(current: number, previous: number) {
  if (previous === 0) return current === 0 ? "No change" : "No prior period";
  const delta = ((current - previous) / previous) * 100;
  const sign = delta > 0 ? "+" : "";
  return `${sign}${delta.toFixed(1)}% vs prior period`;
}

export function dateInTimeZone(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function addDays(date: string, days: number) {
  const [year, month, day] = date.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day));
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

export type DateRange = {
  key: string;
  label: string;
  from: string;
  to: string;
};

export function resolveRange(
  input: { range?: string; from?: string; to?: string },
  timeZone = "Asia/Karachi",
): DateRange {
  const today = dateInTimeZone(new Date(), timeZone);
  const key = input.range ?? "30d";
  if (key === "today") return { key, label: "Today", from: today, to: today };
  if (key === "7d") return { key, label: "Last 7 days", from: addDays(today, -6), to: today };
  if (key === "90d") return { key, label: "Last 90 days", from: addDays(today, -89), to: today };
  if (key === "custom" && input.from && input.to && input.from <= input.to) {
    return { key, label: "Custom range", from: input.from, to: input.to };
  }
  return { key: "30d", label: "Last 30 days", from: addDays(today, -29), to: today };
}
