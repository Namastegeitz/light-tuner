/** Writes the shared expected values that the Kotlin port is tested against. */
import { writeFileSync } from 'node:fs';
import { bodyClockScore, brightnessToMultiplier, curveAt, DEFAULTS, dimLayer, filterGains, instantAt, kelvinToRgb, nextChange, planAt, readableLayer, solveLayer, sunTimes, type Gains, type LocalDate, type Settings } from '../src/index.ts';

const NJ = { name: 'New Jersey', lat: 39.75, lon: -74.98, timeZone: 'America/New_York' };
const FARO = { name: 'Faro', lat: 37.02, lon: -7.93, timeZone: 'Europe/Lisbon' };
const TROMSO = { name: 'Tromso', lat: 69.65, lon: 18.96, timeZone: 'Europe/Oslo' };
const SYDNEY = { name: 'Sydney', lat: -33.87, lon: 151.21, timeZone: 'Australia/Sydney' };
const D = (year: number, month: number, day: number): LocalDate => ({ year, month, day });

const sun = [NJ, FARO, TROMSO, SYDNEY].flatMap((p) => [D(2026, 12, 10), D(2026, 6, 21), D(2026, 3, 8), D(2026, 10, 25), D(2027, 2, 28)].map((date) => {
  const s = sunTimes(date, p.lat, p.lon, p.timeZone);
  return { lat: p.lat, lon: p.lon, zone: p.timeZone, date: [date.year, date.month, date.day], kind: s.kind, sunrise: s.kind === 'normal' ? s.sunrise.getTime() : 0, sunset: s.kind === 'normal' ? s.sunset.getTime() : 0 };
}));

const cases: [string, Partial<Settings>, string, LocalDate[]][] = [
  ['default', { place: NJ }, NJ.timeZone, [D(2026, 12, 10), D(2026, 6, 21)]],
  ['deep, warmer, long fade', { place: NJ, deepDim: true, warmth: 30, fade: 180 }, NJ.timeZone, [D(2026, 12, 10)]],
  ['softer, half dimming, short fade', { place: NJ, warmth: -40, dimming: 50, fade: 1 }, NJ.timeZone, [D(2026, 6, 21)]],
  ['bed after midnight, clocks change', { place: NJ, wake: 660, bed: 240, deepDim: true }, NJ.timeZone, [D(2026, 3, 8), D(2026, 11, 1)]],
  ['night shift', { place: NJ, wake: 1020, bed: 540 }, NJ.timeZone, [D(2026, 12, 10)]],
  ['one day only', { place: FARO, oneDay: { '2026-12-10': { wake: 600, bed: 120 } } }, FARO.timeZone, [D(2026, 12, 10), D(2026, 12, 11)]],
  ['sun only', { place: SYDNEY, mode: 'sun' }, SYDNEY.timeZone, [D(2026, 12, 10), D(2026, 6, 21)]],
  ['custom', { place: NJ, mode: 'custom', customStart: 60, customEnd: 240 }, NJ.timeZone, [D(2026, 12, 10)]],
  ['always', { place: NJ, mode: 'always', warmth: 10 }, NJ.timeZone, [D(2026, 12, 10)]],
  ['polar night', { place: TROMSO, mode: 'sun' }, TROMSO.timeZone, [D(2026, 12, 21)]],
  ['no place', { place: null }, 'Asia/Kolkata', [D(2026, 12, 10)]],
];
const curve = cases.map(([name, part, zone, dates]) => {
  const s: Settings = { ...DEFAULTS, ...part };
  const points = dates.flatMap((date) => Array.from({ length: 96 }, (_, i) => {
    const t = instantAt(date, i * 15 + 1, zone), c = curveAt(t, s, zone), n = nextChange(t, s, zone), p = planAt(t, s, zone);
    return [t.getTime(), c.phase, c.warmKelvin, c.red, c.brightness, n ? n.at.getTime() : 0, n ? n.phase : '', p.wind, p.bed];
  }));
  return { name, zone, settings: s, points };
});

const layers: unknown[] = [];
for (const k of [1900, 2700, 3400, 4000, 5000, 6250, 6500]) for (const red of [0, 0.4, 1]) for (const b of [0.08, 0.2, 0.45, 1]) {
  const g: Gains = filterGains(k, red), m = brightnessToMultiplier(b);
  const a = solveLayer([g[0] * m, g[1] * m, g[2] * m]), r = readableLayer(g, m), d = dimLayer(b);
  layers.push({ kelvin: k, red, brightness: b, gains: g, raw: kelvinToRgb(k), score: bodyClockScore(g), solve: [a.opacity, ...a.color, a.contrast], readable: [r.opacity, ...r.color, r.contrast, r.strength], dim: d.opacity });
}
writeFileSync(new URL('../data/vectors.json', import.meta.url), JSON.stringify({ sun, curve, layers }) + '\n');
console.log(`${sun.length} sun, ${curve.reduce((n, c) => n + c.points.length, 0)} curve and ${layers.length} layer values`);
