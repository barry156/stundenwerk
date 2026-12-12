/**
 * Zeitfunktionen. In der Datenbank liegt alles in UTC, angezeigt und
 * eingegeben wird in der Zeitzone Europe/Berlin (inkl. Sommerzeit).
 */
export const TIME_ZONE = "Europe/Berlin";

/** Kalendertag als Text im Format JJJJ-MM-TT. */
export type DateString = string;

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function zonedParts(date: Date) {
  const parts = Object.fromEntries(partsFormatter.formatToParts(date).map((p) => [p.type, p.value])) as Record<
    string,
    string
  >;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

/** Abstand der Berliner Uhrzeit zu UTC in Millisekunden zu einem Zeitpunkt (+1 h oder +2 h). */
function offsetMs(date: Date): number {
  const p = zonedParts(date);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** Berliner Datum + Uhrzeit → Zeitpunkt (UTC). */
export function berlinToUtc(date: DateString, time = "00:00"): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const first = guess - offsetMs(new Date(guess));
  // Zweiter Durchlauf korrigiert Zeitpunkte rund um die Zeitumstellung.
  return new Date(guess - offsetMs(new Date(first)));
}

const pad = (n: number) => String(n).padStart(2, "0");

export function toDateString(date: Date): DateString {
  const p = zonedParts(date);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export function toTimeString(date: Date): string {
  const p = zonedParts(date);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

export function isDateString(value: string): value is DateString {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  return check.getUTCFullYear() === y && check.getUTCMonth() === m - 1 && check.getUTCDate() === d;
}

export function addDays(date: DateString, days: number): DateString {
  const [y, m, d] = date.split("-").map(Number);
  const result = new Date(Date.UTC(y, m - 1, d + days));
  return `${result.getUTCFullYear()}-${pad(result.getUTCMonth() + 1)}-${pad(result.getUTCDate())}`;
}

/** Montag der Woche, in der der Tag liegt (ISO-Woche). */
export function startOfWeek(date: DateString): DateString {
  const [y, m, d] = date.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sonntag
  return addDays(date, -((weekday + 6) % 7));
}

export type Range = { from: DateString; to: DateString };

/** Zeitpunkte für eine Abfrage: [Beginn des ersten Tages, Beginn des Tages nach dem letzten). */
export function rangeToInstants(range: Range): { gte: Date; lt: Date } {
  return { gte: berlinToUtc(range.from), lt: berlinToUtc(addDays(range.to, 1)) };
}

export function daysInRange(range: Range): DateString[] {
  const days: DateString[] = [];
  for (let day = range.from; day <= range.to; day = addDays(day, 1)) days.push(day);
  return days;
}

export function durationMinutes(startedAt: Date, endedAt: Date): number {
  return Math.max(0, Math.floor((endedAt.getTime() - startedAt.getTime()) / 60_000));
}

/** 125 → "2:05" (Stunden:Minuten). */
export function formatDuration(minutes: number): string {
  const sign = minutes < 0 ? "-" : "";
  const abs = Math.abs(Math.round(minutes));
  return `${sign}${Math.floor(abs / 60)}:${pad(abs % 60)}`;
}

/** 125 → "2,1 h" für Diagramme und Kennzahlen. */
export function formatHours(minutes: number): string {
  return `${(minutes / 60).toLocaleString("de-DE", { maximumFractionDigits: 1 })} h`;
}

const dateFormatter = new Intl.DateTimeFormat("de-DE", {
  timeZone: TIME_ZONE,
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
});

const longDateFormatter = new Intl.DateTimeFormat("de-DE", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

/** "2026-12-14" → "Mo., 14.12." */
export function formatDay(date: DateString): string {
  return dateFormatter.format(berlinToUtc(date, "12:00"));
}

export function formatDate(date: Date | DateString): string {
  return longDateFormatter.format(typeof date === "string" ? berlinToUtc(date, "12:00") : date);
}
