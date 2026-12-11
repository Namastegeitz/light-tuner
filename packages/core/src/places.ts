import cities from '../data/cities.json' with { type: 'json' };
import zips from '../data/zip3.json' with { type: 'json' };
import type { Place } from './settings.ts';
import { offsetMinutes } from './time.ts';

type Row = [name: string, lat: number, lon: number, timeZone: string];
export const CITIES: readonly Place[] = (cities as Row[]).map(([name, lat, lon, timeZone]) => ({ name, lat, lon, timeZone }));

/** The default place for a time zone, used until the user picks a city. */
export function placeForZone(timeZone: string): Place | null {
  const exact = CITIES.find((c) => c.timeZone === timeZone);
  return exact ? { ...exact, name: `My time zone (${exact.name})` } : null;
}

/** US ZIP lookup, offline. Uses the centre of the area that shares the first three digits. */
export function placeForZip(zip: string, timeZone: string): Place | null {
  const m = /^\s*(\d{5})(-\d{4})?\s*$/.exec(zip);
  const row = m ? (zips as Record<string, number[]>)[m[1]!.slice(0, 3)] : undefined;
  return row ? { name: `ZIP ${m![1]}`, lat: row[0]!, lon: row[1]!, timeZone } : null;
}

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** City names that start with the text first, then names that contain it. */
export function searchCities(text: string, limit = 8): Place[] {
  const q = plain(text.trim());
  if (!q) return [];
  const starts = CITIES.filter((c) => plain(c.name).startsWith(q));
  const contains = CITIES.filter((c) => !plain(c.name).startsWith(q) && plain(c.name).includes(q));
  return [...starts, ...contains].slice(0, limit);
}

/**
 * The place to use for sun times right now. After a flight the phone's time zone changes, and the picked city
 * would give a sunset hours off, so fall back to the new zone's own city until the user picks again.
 */
export function activePlace(picked: Place | null, phoneZone: string, now: Date): Place | null {
  if (picked) {
    if (picked.timeZone === phoneZone) return picked;
    try { if (offsetMinutes(now, picked.timeZone) === offsetMinutes(now, phoneZone)) return picked; } catch { /* unknown zone name */ }
  }
  return placeForZone(phoneZone);
}
