import { readable } from "svelte/store";

export const DAY_MS = 86_400_000;

export function localDate(value: Date): string {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

export function localDayOf(timestamp: string): string {
  return localDate(new Date(timestamp));
}

export function parseIso(value: string): number {
  const [year, month, day] = value.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

export function dateOf(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

export function isoOf(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

export function addDays(value: string, days: number): string {
  return isoOf(parseIso(value) + days * DAY_MS);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((parseIso(to) - parseIso(from)) / DAY_MS);
}

export function weekStartOf(value: string): string {
  const weekday = new Date(parseIso(value)).getUTCDay();
  return addDays(value, -weekday);
}

export function shortDate(iso: string, locale?: string): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(dateOf(iso));
}

export const clock = readable(localDate(new Date()), (set) => {
  const refresh = () => set(localDate(new Date()));
  const timer = setInterval(refresh, 60_000);
  document.addEventListener("visibilitychange", refresh);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", refresh);
  };
});

export function timeStampOf(iso: string, locale?: string): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}
