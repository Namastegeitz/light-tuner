import { clamp, dateKey, DAY, mod, type LocalDate } from './time.ts';

export type Mode = 'bedtime' | 'sun' | 'custom' | 'always';
export interface Place { name: string; lat: number; lon: number; timeZone: string }
export interface DayTimes { wake: number; bed: number }

export interface Settings extends DayTimes {
  /** Times for single days, keyed by the date the user wakes up, as "2026-12-10". */
  oneDay: Record<string, Partial<DayTimes>>;
  mode: Mode;
  /** Used by "custom" mode only: when warming starts and when true colour is back. */
  customStart: number;
  customEnd: number;
  place: Place | null;
  /** -50 (softer) to 50 (warmer). */
  warmth: number;
  /** 0 (no dimming) to 100 (the full curve). */
  dimming: number;
  /** Lets brightness go below 20%. Off until the user turns it on. */
  deepDim: boolean;
  /** How long fades take, 1 to 240 minutes. */
  fade: number;
}

export const DEFAULTS: Readonly<Settings> = {
  wake: 420, bed: 1380, oneDay: {}, mode: 'bedtime', customStart: 1200, customEnd: 420,
  place: null, warmth: 0, dimming: 100, deepDim: false, fade: 60,
};

const minutes = (v: unknown, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? mod(Math.round(v), DAY) : fallback;
const number = (v: unknown, lo: number, hi: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : fallback;

function readPlace(v: unknown): Place | null {
  if (typeof v !== 'object' || v === null) return null;
  const p = v as Record<string, unknown>;
  if (typeof p['name'] !== 'string' || typeof p['timeZone'] !== 'string') return null;
  if (typeof p['lat'] !== 'number' || typeof p['lon'] !== 'number') return null;
  if (!(Math.abs(p['lat']) <= 90) || !(Math.abs(p['lon']) <= 180)) return null;
  return { name: p['name'].slice(0, 60), lat: p['lat'], lon: p['lon'], timeZone: p['timeZone'] };
}

/** Makes saved or imported settings safe to use. Anything missing or broken falls back to its default. */
export function readSettings(raw: unknown, defaults: Readonly<Settings> = DEFAULTS): Settings {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const oneDay: Record<string, Partial<DayTimes>> = {};
  if (typeof r['oneDay'] === 'object' && r['oneDay'] !== null) {
    for (const [key, v] of Object.entries(r['oneDay']).slice(0, 60)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || typeof v !== 'object' || v === null) continue;
      const t = v as Record<string, unknown>;
      const one: Partial<DayTimes> = {};
      if (typeof t['wake'] === 'number' && Number.isFinite(t['wake'])) one.wake = minutes(t['wake'], 0);
      if (typeof t['bed'] === 'number' && Number.isFinite(t['bed'])) one.bed = minutes(t['bed'], 0);
      if (Object.keys(one).length) oneDay[key] = one;
    }
  }
  const mode = r['mode'];
  return {
    wake: minutes(r['wake'], defaults.wake),
    bed: minutes(r['bed'], defaults.bed),
    oneDay,
    mode: mode === 'sun' || mode === 'custom' || mode === 'always' || mode === 'bedtime' ? mode : defaults.mode,
    customStart: minutes(r['customStart'], defaults.customStart),
    customEnd: minutes(r['customEnd'], defaults.customEnd),
    place: readPlace(r['place']) ?? defaults.place,
    warmth: number(r['warmth'], -50, 50, defaults.warmth),
    dimming: number(r['dimming'], 0, 100, defaults.dimming),
    deepDim: typeof r['deepDim'] === 'boolean' ? r['deepDim'] : defaults.deepDim,
    fade: number(r['fade'], 1, 240, defaults.fade),
  };
}

export const timesFor = (date: LocalDate, s: Settings): DayTimes => {
  const one = s.oneDay[dateKey(date)];
  return { wake: one?.wake ?? s.wake, bed: one?.bed ?? s.bed };
};

/** Drops one-day times that are over, so the list never grows. */
export function pruneOneDay(s: Settings, today: LocalDate): Settings {
  const cutoff = dateKey(today);
  // Yesterday's entry can still be running after midnight, so keep one extra day.
  const keep = Object.entries(s.oneDay).filter(([k]) => Date.parse(k) >= Date.parse(cutoff) - 86400000);
  return { ...s, oneDay: Object.fromEntries(keep) };
}
