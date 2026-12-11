import { writeFileSync } from 'node:fs';
import { bodyClockScore, curveAt, DEFAULTS, filterGains, instantAt, localTime, planAt, type LocalDate } from '../src/index.ts';

const zone = 'America/New_York';
const place = { name: 'New Jersey', lat: 39.75, lon: -74.98, timeZone: zone };
const hm = (d: Date) => { const m = Math.round(localTime(d, zone).minutes); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const days: LocalDate[] = [{ year: 2026, month: 12, day: 10 }, { year: 2026, month: 6, day: 21 }];
let md = '# The 24-hour curve, New Jersey\n\nMade by `npm run curve`. Wake 07:00, bed 23:00. Default settings: deep dimming is off, so brightness stops at 20%.\n"Body clock" is the estimated body-clock light from the screen\'s color alone, where full white is 100.\n';
for (const date of days) {
  const s = { ...DEFAULTS, place };
  const p = planAt(instantAt(date, 720, zone), s, zone);
  const sun = p.sun?.kind === 'normal' ? `sunrise ${hm(p.sun.sunrise)}, sunset ${hm(p.sun.sunset)}` : 'no sun times';
  md += `\n## ${date.year}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}: ${sun}\n\n| Time | Phase | Screen color | Brightness | Body clock | Bulb color | Bulb brightness |\n| --- | --- | --- | --- | --- | --- | --- |\n`;
  for (let m = 0; m < 1440; m += 30) {
    const at = instantAt(date, m, zone), c = curveAt(at, s, zone);
    const k = c.kelvin === 'red' ? 'red only' : c.red > 0 ? `${Math.round(c.warmKelvin)} K, ${Math.round(c.red * 100)}% to red` : `${Math.round(c.warmKelvin)} K`;
    const b = typeof c.bulbKelvin === 'number' ? `${Math.round(c.bulbKelvin)} K` : c.bulbKelvin;
    md += `| ${hm(at)} | ${c.phase} | ${k} | ${Math.round(c.brightness * 100)}% | ${Math.round(bodyClockScore(filterGains(c.warmKelvin, c.red)))} | ${b} | ${Math.round(c.bulbBrightness * 100)}% |\n`;
  }
}
writeFileSync(new URL('../../../docs/curve-new-jersey.md', import.meta.url), md);
console.log(md);
