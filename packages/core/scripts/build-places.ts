/**
 * Builds data/cities.json and data/zip3.json from public-domain sources.
 * Usage: node scripts/build-places.ts <zone.tab> <Gaz_zcta_national.txt>
 * - IANA time zone database, zone.tab (public domain): https://github.com/eggert/tz
 * - US Census Bureau ZCTA gazetteer (US government work)
 */
import { readFileSync, writeFileSync } from 'node:fs';
const [, , zoneTab, gaz] = process.argv;
const out = (f: string) => new URL(`../data/${f}`, import.meta.url);

type Row = [string, number, number, string];
const r2 = (n: number) => Math.round(n * 100) / 100;
/** Cities from the reference screen, plus large US cities that share a time zone with a bigger one. */
const picked: Row[] = [
  ['Philadelphia', 39.95, -75.17, 'America/New_York'], ['Miami', 25.76, -80.19, 'America/New_York'], ['Atlanta', 33.75, -84.39, 'America/New_York'],
  ['Boston', 42.36, -71.06, 'America/New_York'], ['Washington DC', 38.91, -77.04, 'America/New_York'], ['Atlantic City', 39.36, -74.42, 'America/New_York'],
  ['Houston', 29.76, -95.37, 'America/Chicago'], ['Dallas', 32.78, -96.8, 'America/Chicago'], ['Minneapolis', 44.98, -93.27, 'America/Chicago'],
  ['Seattle', 47.61, -122.33, 'America/Los_Angeles'], ['San Francisco', 37.77, -122.42, 'America/Los_Angeles'], ['San Diego', 32.72, -117.16, 'America/Los_Angeles'],
  ['Portland, Oregon', 45.52, -122.68, 'America/Los_Angeles'], ['Las Vegas', 36.17, -115.14, 'America/Los_Angeles'], ['Salt Lake City', 40.76, -111.89, 'America/Denver'],
  ['Faro, Portugal', 37.02, -7.93, 'Europe/Lisbon'], ['Porto', 41.15, -8.61, 'Europe/Lisbon'], ['Barcelona', 41.39, 2.17, 'Europe/Madrid'], ['Manchester', 53.48, -2.24, 'Europe/London'],
  ['Edinburgh', 55.95, -3.19, 'Europe/London'], ['Munich', 48.14, 11.58, 'Europe/Berlin'], ['Milan', 45.46, 9.19, 'Europe/Rome'], ['Mumbai', 19.08, 72.88, 'Asia/Kolkata'],
  ['Delhi', 28.61, 77.21, 'Asia/Kolkata'], ['Bengaluru', 12.97, 77.59, 'Asia/Kolkata'], ['Osaka', 34.69, 135.5, 'Asia/Tokyo'], ['Beijing', 39.9, 116.4, 'Asia/Shanghai'],
  ['Rio de Janeiro', -22.91, -43.17, 'America/Sao_Paulo'], ['Canberra', -35.28, 149.13, 'Australia/Sydney'], ['Cape Town', -33.92, 18.42, 'Africa/Johannesburg'],
];
const rename: Record<string, string> = { Kolkata: 'Kolkata', 'Sao Paulo': 'São Paulo', Faroe: 'Faroe Islands', 'St Johns': "St. John's", Bogota: 'Bogotá', Asuncion: 'Asunción', Cancun: 'Cancún', Merida: 'Mérida' };
const coord = (s: string) => {
  const sign = s[0] === '-' ? -1 : 1, d = s.slice(1);
  const deg = d.length === 4 || d.length === 6 ? 2 : 3;
  return sign * (Number(d.slice(0, deg)) + Number(d.slice(deg, deg + 2)) / 60 + Number(d.slice(deg + 2) || 0) / 3600);
};
const rows: Row[] = [];
for (const line of readFileSync(zoneTab!, 'utf8').split('\n')) {
  if (!line || line.startsWith('#')) continue;
  const [, pos, zone] = line.split('\t') as [string, string, string];
  const m = /^([+-]\d+)([+-]\d+)$/.exec(pos)!;
  const parts = zone.trim().split('/');
  const last = parts.at(-1)!.replaceAll('_', ' ');
  const name = (rename[last] ?? last) + (parts.length > 2 ? `, ${parts[1]!.replaceAll('_', ' ')}` : '');
  rows.push([name, r2(coord(m[1]!)), r2(coord(m[2]!)), zone.trim()]);
}
rows.sort((a, b) => a[0].localeCompare(b[0], 'en'));
// Zone cities come first so each time zone's default is its own named city.
const all = [...rows, ...picked];
writeFileSync(out('cities.json'), `[\n${all.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`);

const sums = new Map<string, { lat: number; lon: number; n: number }>();
const zips: [string, number, number][] = [];
for (const line of readFileSync(gaz!, 'utf8').split('\n').slice(1)) {
  const f = line.trim().split('|');
  if (f.length < 8) continue;
  const z = f[0]!, lat = Number(f[6]), lon = Number(f[7]);
  zips.push([z, lat, lon]);
  const s = sums.get(z.slice(0, 3)) ?? { lat: 0, lon: 0, n: 0 };
  s.lat += lat; s.lon += lon; s.n++;
  sums.set(z.slice(0, 3), s);
}
// Areas spread too widely for a useful sunset time are left out, so the user picks a city instead.
const spread = new Map<string, number>();
for (const [z, , lon] of zips) { const k = z.slice(0, 3), s = sums.get(k)!; spread.set(k, Math.max(spread.get(k) ?? 0, Math.abs(lon - s.lon / s.n) * 4)); }
for (const [k, v] of spread) if (v > 10) { sums.delete(k); console.log(`left out ${k} (up to ${v.toFixed(0)} min off)`); }
const table = Object.fromEntries([...sums].sort().map(([k, s]) => [k, [r2(s.lat / s.n), r2(s.lon / s.n)]]));
writeFileSync(out('zip3.json'), JSON.stringify(table).replaceAll('],', '],\n') + '\n');
const off = zips.filter(([z]) => table[z.slice(0, 3)]).map(([z, , lon]) => Math.abs(lon - table[z.slice(0, 3)]![1]!) * 4).sort((a, b) => a - b);
console.log(`${all.length} cities, ${sums.size} ZIP areas from ${zips.length} ZIPs`);
console.log(`Sun-time error from grouping ZIPs (longitude only): median ${off[off.length >> 1]!.toFixed(1)} min, 99% ${off[Math.floor(off.length * 0.99)]!.toFixed(1)} min, worst ${off.at(-1)!.toFixed(1)} min`);
