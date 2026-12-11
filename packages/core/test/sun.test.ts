import { describe, expect, it } from 'vitest';
import { localTime, sunTimes } from '../src/index.ts';

const hm = (s: string) => { const [h, m] = s.split(':').map(Number); return h! * 60 + m!; };

describe('sunrise and sunset', () => {
  const rows = [
    [39.75, -74.98, 'America/New_York', 2026, 12, 10, '07:10', '16:36'],
    [39.75, -74.98, 'America/New_York', 2026, 6, 21, '05:32', '20:31'],
    [37.02, -7.93, 'Europe/Lisbon', 2026, 12, 10, '07:34', '17:15'],
    [37.02, -7.93, 'Europe/Lisbon', 2026, 6, 21, '06:12', '20:54'],
  ] as const;
  it.each(rows)('%s, %s in %s on %i-%i-%i', (lat, lon, zone, year, month, day, rise, set) => {
    const s = sunTimes({ year, month, day }, lat, lon, zone);
    if (s.kind !== 'normal') throw new Error(s.kind);
    expect(Math.abs(localTime(s.sunrise, zone).minutes - hm(rise))).toBeLessThanOrEqual(2);
    expect(Math.abs(localTime(s.sunset, zone).minutes - hm(set))).toBeLessThanOrEqual(2);
  });

  it('says so when the sun never rises or never sets', () => {
    expect(sunTimes({ year: 2026, month: 12, day: 21 }, 69.65, 18.96, 'Europe/Oslo').kind).toBe('no sunrise');
    expect(sunTimes({ year: 2026, month: 6, day: 21 }, 69.65, 18.96, 'Europe/Oslo').kind).toBe('no sunset');
  });

  it('always gives a sunrise and sunset on the local calendar date asked for', () => {
    const places = [[-36.85, 174.76, 'Pacific/Auckland'], [1.87, -157.4, 'Pacific/Kiritimati'], [-13.83, -171.75, 'Pacific/Apia'], [21.31, -157.86, 'Pacific/Honolulu'], [51.51, -0.13, 'Europe/London'], [39.75, -74.98, 'America/New_York']] as const;
    for (const [lat, lon, zone] of places) {
      for (let i = 0; i < 365; i += 7) {
        const d = new Date(Date.UTC(2026, 0, 1 + i));
        const date = { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
        const s = sunTimes(date, lat, lon, zone);
        if (s.kind !== 'normal') throw new Error(`${zone} ${i} ${s.kind}`);
        expect(localTime(s.sunrise, zone), zone).toMatchObject(date);
        expect(localTime(s.sunset, zone), zone).toMatchObject(date);
        expect(s.sunset.getTime()).toBeGreaterThan(s.sunrise.getTime());
      }
    }
  });
});
