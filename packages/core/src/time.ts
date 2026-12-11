/** Wall-clock helpers. Everything takes an explicit time zone, so the phone's own zone never leaks in. */
export const DAY = 1440;
export const mod = (a: number, n: number): number => ((a % n) + n) % n;
export const lerp = (a: number, b: number, p: number): number => a * (1 - p) + b * p;
export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export interface LocalDate { year: number; month: number; day: number }
export interface LocalTime extends LocalDate { minutes: number }

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric',
    });
    formatters.set(timeZone, f);
  }
  return f;
}

/** What a clock on the wall in `timeZone` shows at `instant`. Minutes include the fraction from seconds. */
export function localTime(instant: Date, timeZone: string): LocalTime {
  const p: Record<string, number> = {};
  for (const { type, value } of formatter(timeZone).formatToParts(instant)) {
    if (type !== 'literal') p[type] = Number(value);
  }
  return {
    year: p['year']!, month: p['month']!, day: p['day']!,
    minutes: p['hour']! * 60 + p['minute']! + p['second']! / 60,
  };
}

/** Minutes ahead of UTC at `instant`. New York in winter is -300. */
export function offsetMinutes(instant: Date, timeZone: string): number {
  const t = localTime(instant, timeZone);
  const asUtc = Date.UTC(t.year, t.month - 1, t.day) + Math.round(t.minutes * 60) * 1000;
  return Math.round((asUtc - Math.floor(instant.getTime() / 1000) * 1000) / 60000);
}

/**
 * The instant when the wall clock shows `minutes` on `date`. Minutes may run below 0 or past 1440.
 * A time skipped by a clock change lands just after the gap. A repeated time gives its first pass.
 */
export function instantAt(date: LocalDate, minutes: number, timeZone: string): Date {
  const wall = Date.UTC(date.year, date.month - 1, date.day) + Math.round(minutes * 60000);
  const before = wall - offsetMinutes(new Date(wall - DAY * 60000), timeZone) * 60000;
  const after = wall - offsetMinutes(new Date(wall + DAY * 60000), timeZone) * 60000;
  const matches = [before, after]
    .filter((t) => t + offsetMinutes(new Date(t), timeZone) * 60000 === wall)
    .sort((a, b) => a - b);
  return new Date(matches[0] ?? before);
}

export function addDays(date: LocalDate, days: number): LocalDate {
  const d = new Date(Date.UTC(date.year, date.month - 1, date.day + days));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

export const dateKey = (d: LocalDate): string =>
  `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
