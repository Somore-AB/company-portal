// Servers run in UTC; everything shown to users and every date filter uses Swedish time.
const TIME_ZONE = "Europe/Stockholm";

const dateTimeFormat = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: TIME_ZONE,
});

export function formatDateTime(value: string | Date): string {
  return dateTimeFormat.format(new Date(value));
}

export function formatMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat("sv-SE", { style: "currency", currency }).format(amount);
}

function stockholmOffsetMinutes(at: Date): number {
  const name =
    new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, timeZoneName: "longOffset" })
      .formatToParts(at)
      .find((part) => part.type === "timeZoneName")?.value ?? "GMT";
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(name);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === "-" ? -minutes : minutes;
}

// Start of a calendar day (YYYY-MM-DD) in Stockholm, as a UTC ISO timestamp.
// DST switches happen at night, never at midnight, so the offset at UTC midnight is correct.
export function stockholmDayStart(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  const utcMidnight = Date.UTC(year, month - 1, day);
  return new Date(utcMidnight - stockholmOffsetMinutes(new Date(utcMidnight)) * 60_000).toISOString();
}

export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

export function nextDay(date: string): string {
  return addDays(date, 1);
}

// Today's calendar date (YYYY-MM-DD) in Sweden, whatever the server's time zone.
export function todayInStockholm(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: TIME_ZONE }).format(now);
}
