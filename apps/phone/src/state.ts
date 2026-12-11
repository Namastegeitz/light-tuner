import { apple, phone, phoneState } from './native.ts';
import { activePlace, DEFAULTS, pruneOneDay, localTime, readSettings, type Settings } from '@light-tuner/core';

export type Phone = 'ios' | 'and';
export interface AppState {
  on: boolean;
  /** True once the three first questions are answered. */
  ready: boolean;
  os: Phone;
  /** iPhone only: the circle also runs the user's two shortcuts. */
  linked: boolean;
  /** The last day the outdoor timer finished. */
  sunDay: string;
  /** Breathing pace. 1 is standard, higher is slower. */
  pace: number;
  settings: Settings;
}

const KEY = 'light-tuner';
/** In a browser the page starts without dimming, because the phone's own brightness slider dims the whole screen and reads better. */
const PAGE_DEFAULTS: Settings = phone ? DEFAULTS : { ...DEFAULTS, dimming: 0 };
const guessPhone = (): Phone => (apple ? 'ios' : /android/i.test(navigator.userAgent) ? 'and' : 'ios');
export const freshState = (): AppState => ({ on: true, ready: false, os: guessPhone(), linked: false, sunDay: '', pace: 1, settings: { ...PAGE_DEFAULTS, oneDay: {} } });

function load(): AppState {
  const base = freshState();
  try {
    const r = JSON.parse((phone ? phone.load() : apple ? apple.saved : localStorage.getItem(KEY)) ?? 'null') as Record<string, unknown> | null;
    if (!r || typeof r !== 'object') return base;
    return {
      on: r['on'] !== false,
      ready: r['ready'] === true,
      os: r['os'] === 'and' || r['os'] === 'ios' ? r['os'] : base.os,
      linked: r['linked'] === true,
      sunDay: typeof r['sunDay'] === 'string' ? r['sunDay'] : '',
      pace: r['pace'] === 1.25 || r['pace'] === 1.5 ? r['pace'] : 1,
      settings: readSettings(r['settings'], PAGE_DEFAULTS),
    };
  } catch { return base; }
}

export const S: AppState = load();
export const zone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
export const now = (): Date => new Date();

export function save(): void {
  S.settings = pruneOneDay(S.settings, localTime(now(), zone()));
  try { const json = JSON.stringify(S); if (phone) phone.save(json); else if (apple) apple.post({ save: json }); else localStorage.setItem(KEY, json); } catch { /* private browsing: keep working without saving */ }
}

/** Whether the tint is on. In the Android app this is read from the phone, never remembered. */
export const isOn = (): boolean => phoneState()?.on ?? S.on;

/** Settings with the place that suits the phone's current time zone. */
export const live = (): Settings => ({ ...S.settings, place: activePlace(S.settings.place, zone(), now()) });

const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
/** Minutes after midnight as a friendly time, such as "9:30 pm". */
export const T = (m: number): string => clock.format(new Date(Math.round(m) * 60000)).replace(/\s?[AP]M/i, (x) => ' ' + x.trim().toLowerCase());
export const Tat = (d: Date): string => T(localTime(d, zone()).minutes);
