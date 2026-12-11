/**
 * The engine as the iPhone app's widgets, reminders and Siri use it. The app runs this file in Apple's
 * JavaScriptCore, so iPhone and web share one tested engine. Every function takes and returns plain JSON.
 */
import { activePlace } from './places.ts';
import { curveAt, nextChange, planAt, type Phase } from './curve.ts';
import { DEFAULTS, readSettings, type Settings } from './settings.ts';

const settingsFrom = (saved: string, at: Date, zone: string): Settings => {
  let raw: unknown = null;
  try { raw = (JSON.parse(saved) as { settings?: unknown } | null)?.settings; } catch { /* broken data: use the defaults */ }
  const s = readSettings(raw, DEFAULTS);
  return { ...s, place: activePlace(s.place, zone, at) };
};

const clock = (zone: string) => {
  const f = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: zone });
  return (d: Date) => f.format(d).replace(/\s?([AP]M)/i, (_, x: string) => ' ' + x.toLowerCase());
};

/** Short words for small spaces, in the same voice as the main screen. */
export const TITLES: Record<Phase, string> = { morning: 'Good morning', day: 'True color', late: 'Warming up', wind: 'Winding down', night: 'Night light' };
const NEXT: Record<Phase, string> = { morning: 'True color at', day: 'True color at', late: 'Warming up at', wind: 'Wind-down at', night: 'Deepest tint at' };

export interface Now {
  phase: Phase;
  title: string;
  /** What comes next, such as "Wind-down at 8:00 pm". Empty when the light never changes. */
  next: string;
  /** True from wind-down until morning. Shortcuts automations can check this. */
  evening: boolean;
  nextAt: number | null;
  /** When wind-down starts, if it has not started yet in this waking day. */
  windAt: number | null;
  bedAt: number | null;
}

export function now(saved: string, atMs: number, zone: string): string {
  const at = new Date(atMs), s = settingsFrom(saved, at, zone), c = curveAt(at, s, zone), n = nextChange(at, s, zone);
  const out: Now = { phase: c.phase, title: TITLES[c.phase], next: '', evening: c.phase === 'wind' || c.phase === 'night', nextAt: null, windAt: null, bedAt: null };
  if (s.mode === 'always') return JSON.stringify({ ...out, title: 'Warm all day', evening: true });
  const p = planAt(at, s, zone), t = (m: number) => p.wakeAt.getTime() + m * 60000, x = (atMs - p.wakeAt.getTime()) / 60000;
  if (n) Object.assign(out, { nextAt: n.at.getTime(), next: `${NEXT[n.phase]} ${clock(zone)(n.at)}` });
  if (x < p.wind) out.windAt = t(p.wind);
  if (x < p.bed) out.bedAt = t(p.bed);
  return JSON.stringify(out);
}

/** Every change from `fromMs` for `hours` hours, so a widget can update itself without the app. */
export function changes(saved: string, fromMs: number, zone: string, hours: number): string {
  const out: { at: number; phase: Phase }[] = [];
  let t = new Date(fromMs);
  const end = fromMs + hours * 3600000;
  for (let i = 0; i < 64; i++) {
    const n = nextChange(t, settingsFrom(saved, t, zone), zone);
    if (!n || n.at.getTime() > end) break;
    out.push({ at: n.at.getTime(), phase: n.phase });
    t = new Date(n.at.getTime() + 1000);
  }
  return JSON.stringify(out);
}

/** The start of each wind-down for the next `days` days, for reminders. One-night changes are included. */
export function windDowns(saved: string, fromMs: number, zone: string, days: number): string {
  return JSON.stringify(JSON.parse(changes(saved, fromMs, zone, days * 24) as string).filter((c: { phase: Phase }) => c.phase === 'wind').map((c: { at: number }) => c.at));
}
