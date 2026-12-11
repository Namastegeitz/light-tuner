import { describe, expect, it } from 'vitest';
import { activePlace, curveAt, DEFAULTS, filterGains, instantAt, localTime, nextChange, planAt, readSettings, pruneOneDay, type LocalDate, type Settings } from '../src/index.ts';

const NJ = { name: 'New Jersey', lat: 39.75, lon: -74.98, timeZone: 'America/New_York' };
const NY = 'America/New_York';
const set = (s: Partial<Settings> = {}): Settings => ({ ...DEFAULTS, place: NJ, ...s });
const dec10: LocalDate = { year: 2026, month: 12, day: 10 };
const jun21: LocalDate = { year: 2026, month: 6, day: 21 };
const at = (d: LocalDate, hhmm: string, zone = NY) => { const [h, m] = hhmm.split(':').map(Number); return instantAt(d, h! * 60 + m!, zone); };
const deep = { deepDim: true };

/** Largest change per minute in what the eye sees, over a span of real time. */
function steepest(s: Settings, zone: string, from: Date, hours: number) {
  let worst = 0, where = '';
  const seen = (t: Date) => { const c = curveAt(t, s, zone); return [...filterGains(c.warmKelvin, c.red), c.brightness]; };
  let last = seen(from);
  for (let i = 1; i <= hours * 60; i++) {
    const t = new Date(from.getTime() + i * 60000), now = seen(t);
    const d = Math.max(...now.map((v, j) => Math.abs(v - last[j]!)));
    if (d > worst) { worst = d; where = t.toISOString(); }
    last = now;
  }
  return { worst, where };
}

describe('the day curve in New Jersey on December 10', () => {
  const s = set(deep);
  it.each([
    ['07:00', 'morning', 6500, 1], ['08:59', 'morning', 6500, 1], ['09:00', 'day', 6500, 1], ['16:30', 'day', 6500, 1],
    ['20:00', 'wind', 4000, 0.6], ['21:00', 'wind', 3400, 0.45], ['22:00', 'wind', 2700, 0.3], ['23:59', 'night', 1900, 0.08], ['00:00', 'night', 'red', 0.08], ['03:00', 'night', 'red', 0.08],
  ] as const)('%s is %s', (time, phase, kelvin, brightness) => {
    const c = curveAt(at(dec10, time), s, NY);
    expect(c.phase).toBe(phase);
    if (kelvin === 'red') expect(c.kelvin).toBe('red'); else expect(c.warmKelvin).toBeCloseTo(kelvin, -1);
    expect(c.brightness).toBeCloseTo(brightness, 1);
  });
  it('starts the late-day phase at sunset and eases to 4000 K', () => {
    expect(curveAt(at(dec10, '16:40'), s, NY).phase).toBe('late');
    expect(curveAt(at(dec10, '19:59'), s, NY).warmKelvin).toBeLessThan(4020);
  });
  it('reaches bedtime at 1900 K and red-only within an hour', () => {
    expect(curveAt(at(dec10, '22:59'), s, NY).warmKelvin).toBeLessThan(1920);
    expect(curveAt(new Date(at(dec10, '23:00').getTime() + 3600000), s, NY).kelvin).toBe('red');
  });
  it('fades back up over the half hour before waking', () => {
    expect(curveAt(at(dec10, '06:29'), s, NY).kelvin).toBe('red');
    const mid = curveAt(at(dec10, '06:45'), s, NY);
    expect(mid.warmKelvin).toBeGreaterThan(3500);
    expect(mid.red).toBe(0);
    expect(curveAt(at(dec10, '06:59'), s, NY).warmKelvin).toBeGreaterThan(6300);
  });
  it('stops at 20% brightness until deep dimming is turned on', () => {
    for (let m = 0; m < 1440; m += 5) expect(curveAt(instantAt(dec10, m, NY), set(), NY).brightness).toBeGreaterThanOrEqual(0.2);
  });
});

describe('sunset after wind-down starts', () => {
  it('skips the late-day phase and eases over the hour before wind-down', () => {
    const s = set();
    expect(planAt(at(jun21, '12:00'), s, NY).late).toBeNull();
    expect(curveAt(at(jun21, '18:59'), s, NY).warmKelvin).toBe(6500);
    expect(curveAt(at(jun21, '19:30'), s, NY)).toMatchObject({ phase: 'day', warmKelvin: 5250 });
    expect(curveAt(at(jun21, '20:00'), s, NY)).toMatchObject({ phase: 'wind', warmKelvin: 4000 });
  });
});

describe('unusual schedules', () => {
  it('handles a bedtime after midnight', () => {
    const s = set({ wake: 540, bed: 90 });
    expect(curveAt(at(dec10, '22:40'), s, NY).phase).toBe('wind');
    expect(curveAt(at(dec10, '01:00'), s, NY).phase).toBe('wind');
    expect(curveAt(at(dec10, '01:31'), s, NY).phase).toBe('night');
    expect(curveAt(at(dec10, '09:00'), s, NY).phase).toBe('morning');
  });
  it('handles night shifts: awake 5 pm to 9 am', () => {
    const s = set({ wake: 1020, bed: 540 });
    expect(curveAt(at(dec10, '17:30'), s, NY).phase).toBe('morning');
    expect(curveAt(at(dec10, '02:00'), s, NY)).toMatchObject({ phase: 'day', warmKelvin: 6500 });
    expect(curveAt(at(dec10, '07:00'), s, NY).phase).toBe('wind');
    expect(curveAt(at(dec10, '12:00'), s, NY).kelvin).toBe('red');
  });
  it('uses different times for one day only, then goes back', () => {
    const s = set({ oneDay: { '2026-12-10': { wake: 600, bed: 120 } } });
    expect(curveAt(at(dec10, '08:00'), s, NY).phase).toBe('night');
    expect(curveAt(at(dec10, '10:30'), s, NY).phase).toBe('morning');
    const eleven = { ...dec10, day: 11 };
    expect(curveAt(at(eleven, '01:30'), s, NY).phase).toBe('wind');
    expect(curveAt(at(eleven, '07:30'), s, NY).phase).toBe('morning');
    expect(curveAt(at(eleven, '23:30'), s, NY).phase).toBe('night');
  });
  it('never breaks on odd times, and phases always run in order', () => {
    for (let wake = 0; wake < 1440; wake += 97) for (let bed = 0; bed < 1440; bed += 89) for (const fade of [1, 60, 240]) {
      const p = planAt(at(dec10, '12:00'), set({ wake, bed, fade }), NY);
      expect(p.end).toBeGreaterThan(p.bed);
      const order = [0, p.morningEnd, p.wind, p.bed, p.red, p.wakeFade, p.end];
      expect([...order].sort((a, b) => a - b)).toEqual(order);
      for (let m = 0; m < 1440; m += 131) {
        const c = curveAt(instantAt(dec10, m, NY), set({ wake, bed, fade }), NY);
        expect(Number.isFinite(c.warmKelvin + c.brightness + c.red + c.bulbBrightness)).toBe(true);
      }
    }
  });
});

describe('schedule modes', () => {
  it('follows the sun only', () => {
    const s = set({ mode: 'sun' });
    expect(curveAt(at(dec10, '16:30'), s, NY).phase).toBe('day');
    expect(curveAt(at(dec10, '16:40'), s, NY).phase).toBe('wind');
    expect(curveAt(at(dec10, '21:00'), s, NY).kelvin).toBe('red');
    expect(curveAt(at(dec10, '07:15'), s, NY).phase).toBe('morning');
  });
  it('follows custom times, including short windows', () => {
    const s = set({ mode: 'custom', customStart: 1200, customEnd: 360 });
    expect(curveAt(at(dec10, '19:55'), s, NY).phase).toBe('day');
    expect(curveAt(at(dec10, '20:05'), s, NY).phase).toBe('wind');
    expect(curveAt(at(dec10, '06:05'), s, NY).phase).toBe('morning');
    const p = planAt(at(dec10, '12:00'), set({ mode: 'custom', customStart: 60, customEnd: 240 }), NY);
    expect(p.end - p.wind).toBeCloseTo(180, 5);
    expect(p.bed).toBeLessThan(p.end);
  });
  it('stays on all day in always-on mode', () => {
    const s = set({ mode: 'always' });
    for (let m = 0; m < 1440; m += 60) expect(curveAt(instantAt(dec10, m, NY), s, NY)).toMatchObject({ warmKelvin: 2700, brightness: 0.3 });
    expect(nextChange(at(dec10, '12:00'), s, NY)).toBeNull();
  });
  it('keeps working on polar days in every mode', () => {
    const tromso = { name: 'Tromsø', lat: 69.65, lon: 18.96, timeZone: 'Europe/Oslo' }, zone = 'Europe/Oslo';
    for (const day of [{ year: 2026, month: 12, day: 21 }, jun21]) for (const mode of ['bedtime', 'sun', 'custom', 'always'] as const) {
      const s = { ...DEFAULTS, place: tromso, mode };
      const p = planAt(at(day, '12:00', zone), s, zone);
      expect(p.sun?.kind).not.toBe('normal');
      expect(p.late).toBeNull();
      expect(curveAt(at(day, '22:00', zone), s, zone).phase).toBe('wind');
    }
  });
});

describe('clock changes', () => {
  it('handles the spring change: the night is an hour shorter', () => {
    const p = planAt(at({ year: 2026, month: 3, day: 7 }, '12:00'), set(), NY);
    expect(p.end).toBe(23 * 60);
    expect(curveAt(at({ year: 2026, month: 3, day: 8 }, '07:01'), set(), NY).phase).toBe('morning');
  });
  it('handles the autumn change: the night is an hour longer', () => {
    const p = planAt(at({ year: 2026, month: 10, day: 31 }, '12:00'), set(), NY);
    expect(p.end).toBe(25 * 60);
    expect(curveAt(at({ year: 2026, month: 11, day: 1 }, '06:00'), set(), NY).kelvin).toBe('red');
    expect(curveAt(at({ year: 2026, month: 11, day: 1 }, '07:01'), set(), NY).phase).toBe('morning');
  });
  it('never jumps, even when the clocks change during wind-down', () => {
    for (const day of [{ year: 2026, month: 3, day: 7 }, { year: 2026, month: 10, day: 31 }]) {
      const r = steepest(set({ wake: 660, bed: 240, ...deep }), NY, at(day, '12:00'), 48);
      expect(r.worst, r.where).toBeLessThan(0.12);
    }
  });
  it('lands just after the gap for a skipped time, and on the first pass of a repeated one', () => {
    const spring = instantAt({ year: 2026, month: 3, day: 8 }, 150, NY);
    expect(localTime(spring, NY).minutes).toBe(210);
    const autumn = instantAt({ year: 2026, month: 11, day: 1 }, 90, NY);
    expect(autumn.toISOString()).toBe('2026-11-01T05:30:00.000Z');
  });
});

describe('flying from New Jersey to Portugal', () => {
  it('follows the new clock as soon as the time zone changes', () => {
    const now = at(dec10, '17:00'); // 10 pm in Portugal
    expect(curveAt(now, set(), NY).phase).toBe('late');
    const there = set({ place: activePlace(NJ, 'Europe/Lisbon', now) });
    expect(there.place!.timeZone).toBe('Europe/Lisbon');
    expect(curveAt(now, there, 'Europe/Lisbon').phase).toBe('wind');
    const p = planAt(at({ ...dec10, day: 11 }, '12:00', 'Europe/Lisbon'), there, 'Europe/Lisbon');
    if (p.sun?.kind !== 'normal') throw new Error('no sun');
    expect(localTime(p.sun.sunset, 'Europe/Lisbon').minutes).toBeGreaterThan(17 * 60);
    expect(localTime(p.sun.sunset, 'Europe/Lisbon').minutes).toBeLessThan(17 * 60 + 30);
  });
  it('keeps the picked city while the phone stays in its zone', () => {
    expect(activePlace(NJ, NY, at(dec10, '12:00'))).toBe(NJ);
    expect(activePlace(NJ, 'America/Toronto', at(dec10, '12:00'))).toBe(NJ);
  });
});

describe('smoothness', () => {
  it.each([['December', dec10], ['June', jun21]])('changes too slowly to notice in %s', (_, day) => {
    const r = steepest(set(deep), NY, at(day as LocalDate, '00:00'), 24);
    expect(r.worst, r.where).toBeLessThan(0.12);
  });
  it('adjusts warmth without touching brightness, and dimming without touching warmth', () => {
    const t = at(dec10, '21:30'), base = curveAt(t, set(), NY);
    const warmer = curveAt(t, set({ warmth: 50 }), NY), undimmed = curveAt(t, set({ dimming: 0 }), NY);
    expect(warmer.warmKelvin).toBeLessThan(base.warmKelvin);
    expect(warmer.brightness).toBe(base.brightness);
    expect(undimmed.brightness).toBe(1);
    expect(undimmed.warmKelvin).toBe(base.warmKelvin);
  });
  it('gives the next change', () => {
    expect(nextChange(at(dec10, '21:30'), set(), NY)).toEqual({ phase: 'night', at: at(dec10, '23:00') });
  });
});

describe('saved settings', () => {
  it('repairs broken or hostile input', () => {
    for (const bad of [null, 5, 'x', [], { wake: 'x', bed: NaN, fade: 1e9, warmth: -999, mode: 'nope', place: { name: 1 }, oneDay: { bad: 1, '2026-01-01': null } }]) {
      const s = readSettings(bad);
      expect(s).toMatchObject({ wake: 420, bed: 1380, mode: 'bedtime', place: null, oneDay: {} });
      expect(s.fade).toBeLessThanOrEqual(240);
      expect(s.warmth).toBeGreaterThanOrEqual(-50);
    }
  });
  it('round-trips good settings and drops old one-day times', () => {
    const s = set({ oneDay: { '2026-12-01': { wake: 1, bed: 2 }, '2026-12-09': { wake: 3, bed: 4 }, '2026-12-10': { wake: 5, bed: 6 } } });
    expect(readSettings(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(Object.keys(pruneOneDay(s, dec10).oneDay)).toEqual(['2026-12-09', '2026-12-10']);
  });
});
