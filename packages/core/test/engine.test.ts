import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { beforeAll, describe, expect, it } from 'vitest';
import { curveAt, DEFAULTS, nextChange, type Now, type Settings } from '../src/index.ts';
import * as direct from '../src/engine.ts';

type Engine = typeof direct;
let built: Engine;
const NJ = { name: 'New Jersey', lat: 39.75, lon: -74.98, timeZone: 'America/New_York' };
const zone = 'America/New_York';
const at = (t: string) => Date.parse(`2026-12-10T${t}:00-05:00`);
const saved = (settings: Partial<Settings> = {}) => JSON.stringify({ settings: { ...DEFAULTS, place: NJ, ...settings } });

beforeAll(() => {
  // Build the same file the iPhone app ships, then run it with nothing but plain JavaScript and Intl, as JavaScriptCore has.
  execFileSync(process.execPath, ['../../node_modules/vite/bin/vite.js', 'build', '-c', 'vite.engine.config.ts', '--logLevel', 'error'], { stdio: 'inherit' });
  const box: Record<string, unknown> = { Intl, Date, JSON, Math };
  runInNewContext(readFileSync('../../apps/ios/build-assets/engine/core.js', 'utf8'), box);
  built = box['LightTunerCore'] as Engine;
});

describe('the engine the iPhone app runs', () => {
  it('agrees with the tested engine at every quarter hour', () => {
    const cases: Partial<Settings>[] = [{}, { mode: 'sun' }, { wake: 660, bed: 240 }, { mode: 'custom', customStart: 1260, customEnd: 360 }, { oneDay: { '2026-12-10': { bed: 60 } } }];
    for (const s of cases) {
      for (let m = 0; m < 1440; m += 15) {
        const t = at('00:00') + m * 60000, json = saved(s);
        const got = JSON.parse(built.now(json, t, zone)) as Now;
        expect(got).toEqual(JSON.parse(direct.now(json, t, zone)));
        const settings = { ...DEFAULTS, place: NJ, ...s };
        expect(got.phase).toBe(curveAt(new Date(t), settings, zone).phase);
        expect(got.nextAt).toBe(nextChange(new Date(t), settings, zone)?.at.getTime() ?? null);
      }
    }
  });

  it('says what comes next in plain words', () => {
    const noon = JSON.parse(built.now(saved(), at('12:00'), zone)) as Now;
    expect(noon).toMatchObject({ phase: 'day', title: 'True color', evening: false, windAt: at('20:00'), bedAt: at('23:00') });
    expect(noon.next).toMatch(/^Warming up at 4:[0-9]{2} pm$/);
    const evening = JSON.parse(built.now(saved(), at('21:30'), zone)) as Now;
    expect(evening).toMatchObject({ phase: 'wind', title: 'Winding down', next: 'Deepest tint at 11:00 pm', evening: true, windAt: null });
    expect(JSON.parse(built.now(saved({ mode: 'always' }), at('12:00'), zone))).toMatchObject({ title: 'Warm all day', evening: true, nextAt: null });
  });

  it('lists the day’s changes for widgets, and wind-downs for reminders, with one-night changes', () => {
    const list = JSON.parse(built.changes(saved(), at('12:00'), zone, 24)) as { at: number; phase: string }[];
    expect(list.map((c) => c.phase)).toEqual(['late', 'wind', 'night', 'morning', 'day']);
    const winds = JSON.parse(built.windDowns(saved({ oneDay: { '2026-12-11': { bed: 1440 - 60 + 60 } } }), at('12:00'), zone, 3)) as number[];
    expect(winds).toEqual([at('20:00'), at('20:00') + 86400000 + 3600000, at('20:00') + 2 * 86400000]);
  });

  it('survives broken saved data', () => {
    expect(JSON.parse(built.now('not json', at('12:00'), zone))).toMatchObject({ phase: 'day' });
    expect(JSON.parse(built.now('null', at('12:00'), zone))).toMatchObject({ phase: 'day' });
  });
});
