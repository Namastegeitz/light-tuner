import { describe, expect, it } from 'vitest';
import { DEFAULTS, type CurveData } from '@light-tuner/core';
import defaults from '@light-tuner/core/curve.json' with { type: 'json' };
import { connectHub, Controller, SimulatedHub, type Abilities, type Room, type Secrets } from '../src/index.ts';

const ZONE = 'America/New_York';
const MIN = 60_000;
/** A moment on the night of December 10 to 11, 2026: times before noon are the next morning. */
const at = (hhmm: string) => new Date(`2026-12-${hhmm < '12:00' ? '11' : '10'}T${hhmm}:00-05:00`).getTime();

const COLOUR: Abilities = { white: { warmest: 2000, coolest: 6500 }, colour: true, minBrightness: 0.01 };
const WHITES: Abilities = { white: { warmest: 2200, coolest: 5000 }, colour: false, minBrightness: 0.01 };
const PLAIN: Abilities = { white: null, colour: false, minBrightness: 0.05 };

function room(id: string, lights: string[], more: Partial<Room> = {}): Room {
  return { id, name: id, kind: 'living', follow: 'follow', lights, wakeFade: false, ...more };
}

function setup(lights: { id: string; abilities?: Abilities; on?: boolean }[], rooms: Room[], start: string, extra: { curve?: CurveData; waitMs?: number } = {}) {
  const clock = { t: at(start) };
  const hub = new SimulatedHub(lights.map((l) => ({ id: l.id, name: l.id, abilities: l.abilities ?? COLOUR, on: l.on ?? true })), () => clock.t).connectForTest();
  const ctl = new Controller({ adapter: hub, rooms: () => rooms, settings: () => ({ ...DEFAULTS }), zone: ZONE, now: () => clock.t, waitMs: 200, ...extra });
  let started = false;
  /** Runs the controller once a minute up to and including the given time. */
  const until = async (hhmm: string) => {
    if (!started) { started = true; await ctl.tick(); }
    const end = at(hhmm) < clock.t ? at(hhmm) + 86_400_000 : at(hhmm);
    while (clock.t + MIN <= end) { clock.t += MIN; await ctl.tick(); }
  };
  const after = (id: string, from: number) => hub.sent.filter((c) => c.id === id && c.at >= from);
  return { hub, ctl, clock, until, after };
}

describe('the bulbs follow the day', () => {
  it('runs a whole day: true white by day, warm and dim at wind-down, off after bedtime', async () => {
    const s = setup([{ id: 'lamp' }], [room('living', ['lamp'])], '12:00');
    await s.until('12:00');
    expect(s.hub.peek('lamp')).toMatchObject({ on: true, kelvin: 5000, brightness: 1 });
    await s.until('21:30');
    const evening = s.hub.peek('lamp');
    expect(evening.kelvin).toBeGreaterThan(2200);
    expect(evening.kelvin).toBeLessThan(2400);
    expect(evening.brightness).toBeCloseTo(0.3, 1);
    await s.until('00:30');
    expect(s.hub.peek('lamp').on).toBe(false);
    await s.until('11:59');
    expect(s.hub.peek('lamp').on, 'it stays off in the morning: Light Tuner never switches a light on').toBe(false);
    expect(s.ctl.status()[0]!.lights[0]!.offline, 'the simulator refused nothing all day').toBe(false);
  });

  it('keeps every bulb within its own warmth range', async () => {
    const s = setup([{ id: 'hue', abilities: COLOUR }, { id: 'white', abilities: WHITES }], [room('r', ['hue', 'white'])], '06:58');
    s.hub.byHand('hue', { kelvin: 6500 });
    await s.until('07:05');
    expect(s.hub.peek('white').kelvin, 'coolest the bulb has').toBe(5000);
    await s.until('22:58');
    expect(s.hub.peek('hue').kelvin, 'the curve asks for about 1900 K; this bulb stops at 2000').toBe(2000);
    expect(s.hub.peek('white').kelvin, 'warmest the bulb has').toBe(2200);
    expect(s.ctl.status()[0]!.lights.every((l) => !l.offline)).toBe(true);
  });

  it('lets the user change every bulb value', async () => {
    const curve = structuredClone(defaults) as CurveData;
    curve.bulbs.day = { kelvin: 4000, brightness: 0.8 };
    const s = setup([{ id: 'lamp' }], [room('r', ['lamp'])], '12:00', { curve });
    await s.until('12:00');
    expect(s.hub.peek('lamp')).toMatchObject({ kelvin: 4000, brightness: 0.8 });
  });

  it('follows more gently in a "gently" room, and never switches it off', async () => {
    const s = setup([{ id: 'a' }, { id: 'b' }], [room('full', ['a']), room('soft', ['b'], { follow: 'gently' })], '21:30');
    await s.until('21:30');
    const a = s.hub.peek('a'), b = s.hub.peek('b');
    expect(b.brightness).toBeCloseTo((1 + a.brightness) / 2, 2);
    expect(b.kelvin! - a.kelvin!).toBeGreaterThan(1000);
    await s.until('01:00');
    expect(s.hub.peek('a').on).toBe(false);
    expect(s.hub.peek('b')).toMatchObject({ on: true, brightness: 0.5 });
  });

  it('never touches a room set to stay out', async () => {
    const s = setup([{ id: 'tv' }], [room('den', ['tv'], { follow: 'out' })], '18:00');
    await s.until('02:00');
    expect(s.hub.sent).toEqual([]);
  });
});

describe('the night', () => {
  it('a light turned on in the night gets dim red, or the warmest, dimmest white on bulbs without red', async () => {
    const s = setup([{ id: 'hue', abilities: COLOUR }, { id: 'white', abilities: WHITES }, { id: 'plain', abilities: PLAIN }], [room('bed', ['hue', 'white', 'plain'], { kind: 'bedroom' })], '00:30');
    for (const id of ['hue', 'white', 'plain']) s.hub.byHand(id, { on: false });
    await s.until('00:35');
    for (const id of ['hue', 'white', 'plain']) s.hub.byHand(id, { on: true, brightness: 1, kelvin: id === 'plain' ? null : 4000, colour: null });
    await s.until('00:37');
    expect(s.hub.peek('hue')).toMatchObject({ on: true, colour: { hue: 0, saturation: 1 }, brightness: 0.05 });
    expect(s.hub.peek('white')).toMatchObject({ on: true, kelvin: 2200, brightness: 0.01, colour: null });
    expect(s.hub.peek('plain')).toMatchObject({ on: true, brightness: 0.05, colour: null });
    expect(s.hub.sent.filter((c) => c.at >= at('00:35')).every((c) => c.fadeMs <= 1000), 'reacts in about a second').toBe(true);
    await s.until('03:00');
    expect(s.hub.peek('hue')).toMatchObject({ on: true, brightness: 0.05 });
  });

  it('never switches off or dims below 20% the stairs, hallway, kitchen or bathroom while a light is on', async () => {
    const kinds = ['stairs', 'hallway', 'kitchen', 'bathroom'] as const;
    const rooms = kinds.map((k) => room(k, [k], { kind: k }));
    const s = setup(kinds.map((k) => ({ id: k, abilities: k === 'kitchen' ? WHITES : COLOUR })), rooms, '22:00');
    await s.until('02:00');
    for (const k of kinds) {
      expect(s.hub.peek(k).on, k).toBe(true);
      expect(s.after(k, 0).every((c) => c.kind === 'white' && c.brightness! >= 0.2), `${k}: only white, never below 20%`).toBe(true);
    }
    // Turned on in the night: still 20% white, not dim red.
    s.hub.byHand('hallway', { on: false });
    await s.until('02:05');
    s.hub.byHand('hallway', { on: true, brightness: 1 });
    await s.until('02:07');
    expect(s.hub.peek('hallway')).toMatchObject({ on: true, brightness: 0.2, colour: null, kelvin: 2000 });
  });

  it('never switches on a light that is off', async () => {
    const s = setup([{ id: 'off', on: false }], [room('r', ['off'])], '12:00');
    await s.until('11:59');
    expect(s.hub.sent).toEqual([]);
  });

  it('switches lights on for the wake-up fade only where the user turned that on, and brings them up slowly', async () => {
    const s = setup([{ id: 'wake', on: false }, { id: 'stay', on: false }], [room('bed', ['wake'], { wakeFade: true }), room('den', ['stay'])], '03:00');
    await s.until('07:00');
    const up = s.after('wake', 0);
    expect(up[0]!.at).toBeGreaterThanOrEqual(at('06:30'));
    expect(up[0]!.brightness).toBeLessThanOrEqual(0.05);
    expect(s.hub.peek('wake')).toMatchObject({ on: true, brightness: 1 });
    expect(s.after('stay', 0)).toEqual([]);
  });
});

describe('the hand always wins', () => {
  it('leaves a room alone after a hand change until the next phase', async () => {
    const s = setup([{ id: 'a1' }, { id: 'a2' }, { id: 'b' }], [room('a', ['a1', 'a2']), room('b', ['b'])], '20:30');
    await s.until('21:00');
    s.hub.byHand('a1', { brightness: 1, kelvin: 4000 });
    const from = s.clock.t + 1;
    await s.until('22:59');
    expect(s.after('a1', from)).toEqual([]);
    expect(s.after('a2', from), 'the whole room waits').toEqual([]);
    expect(s.after('b', from).length, 'other rooms carry on').toBeGreaterThan(5);
    expect(s.ctl.status().find((r) => r.id === 'a')!.byHand).toBe(true);
    await s.until('23:05');
    expect(s.after('a1', at('23:00')).length, 'bedtime is the next phase').toBeGreaterThan(0);
    expect(s.ctl.status().find((r) => r.id === 'a')!.byHand).toBe(false);
  });

  it('"back to auto" hands the room back at once', async () => {
    const s = setup([{ id: 'a' }], [room('a', ['a'])], '20:30');
    await s.until('20:35');
    s.hub.byHand('a', { brightness: 1 });
    await s.until('20:40');
    s.ctl.backToAuto('a');
    await s.until('20:42');
    expect(s.hub.peek('a').brightness).toBeLessThan(0.5);
  });

  it('a light switched off by hand stays off, even after the phase changes', async () => {
    const s = setup([{ id: 'a' }], [room('a', ['a'])], '21:00');
    await s.until('21:05');
    s.hub.byHand('a', { on: false });
    await s.until('11:00');
    expect(s.hub.peek('a').on).toBe(false);
    expect(s.after('a', at('21:06'))).toEqual([]);
  });

  it('a light switched on by hand in the evening is left as it is until bedtime', async () => {
    const s = setup([{ id: 'a', on: false }], [room('a', ['a'])], '20:30');
    await s.until('21:00');
    s.hub.byHand('a', { on: true, brightness: 1, kelvin: 4000 });
    await s.until('22:59');
    expect(s.hub.sent).toEqual([]);
    expect(s.ctl.status()[0]!.byHand).toBe(true);
  });

  it('a bedroom light switched off by hand at bedtime still gets the wake-up fade', async () => {
    const s = setup([{ id: 'bed' }], [room('bed', ['bed'], { kind: 'bedroom', wakeFade: true })], '22:00');
    await s.until('22:30');
    s.hub.byHand('bed', { on: false });
    await s.until('07:00');
    expect(s.ctl.status()[0]!.byHand).toBe(false);
    const morning = s.after('bed', at('06:00'));
    expect(morning[0]!.at).toBeGreaterThanOrEqual(at('06:30'));
    expect(s.hub.peek('bed')).toMatchObject({ on: true, brightness: 1 });
  });

  it('does not mistake a bulb still gliding for a hand change', async () => {
    const s = setup([{ id: 'a' }], [room('a', ['a'])], '20:00');
    await s.until('20:40');
    const [before, last] = s.after('a', 0).slice(-2);
    s.hub.byHand('a', { brightness: (before!.brightness! + last!.brightness!) / 2, kelvin: Math.round((before!.kelvin! + last!.kelvin!) / 2) });
    await s.until('21:30');
    expect(s.ctl.status()[0]!.byHand).toBe(false);
  });
});

describe('changes are too slow to notice, and nothing flashes', () => {
  it('over a whole day, every scheduled change is small and glides', async () => {
    const s = setup([{ id: 'a', abilities: COLOUR }, { id: 'w', abilities: { ...WHITES, white: { warmest: 1800, coolest: 6500 } }, on: false }], [room('a', ['a']), room('w', ['w'], { wakeFade: true })], '12:00');
    await s.until('11:59');
    for (const id of ['a', 'w']) {
      const cmds = s.after(id, 0);
      expect(cmds.length).toBeGreaterThan(20);
      for (const [i, c] of cmds.entries()) {
        expect(c.fadeMs, 'never instant').toBeGreaterThanOrEqual(60_000);
        const p = cmds[i - 1];
        if (!p || p.kind !== 'white' || c.kind !== 'white') continue;
        expect(Math.abs(c.brightness! - p.brightness!), `${id} at ${new Date(c.at).toISOString()}`).toBeLessThanOrEqual(0.05);
        expect(Math.abs(c.kelvin! - p.kelvin!)).toBeLessThanOrEqual(200);
      }
      // Never on, off and on again within ten minutes.
      for (const [i, c] of cmds.entries()) {
        const next = cmds.slice(i + 1).filter((n) => n.at - c.at <= 10 * MIN);
        if (c.kind !== 'off') expect(next.some((n) => n.kind === 'off') && next.some((n, j) => n.kind !== 'off' && next.slice(0, j).some((o) => o.kind === 'off'))).toBe(false);
      }
    }
    expect(s.hub.sent.length, 'about one message every few minutes, not every tick').toBeLessThan(2 * 24 * 60 / 3);
  });
});

describe('offline bulbs and hubs', () => {
  it('shows an offline bulb quietly, retries slowly, and carries on with the rest', async () => {
    const s = setup([{ id: 'gone' }, { id: 'ok' }], [room('r', ['gone', 'ok'])], '20:00');
    const asks: number[] = [];
    const getState = s.hub.getState.bind(s.hub);
    s.hub.getState = (id) => { if (id === 'gone') asks.push(s.clock.t); return getState(id); };
    s.hub.silent.add('gone');
    await s.until('21:00');
    expect(s.ctl.status()[0]!.lights.find((l) => l.id === 'gone')!.offline).toBe(true);
    expect(asks.map((t) => (t - at('20:00')) / MIN), 'tried after 1, 2, 4, 8 and then every 15 minutes').toEqual([0, 1, 3, 7, 15, 30, 45, 60]);
    expect(s.after('ok', at('20:01')).length).toBeGreaterThan(5);
    s.hub.silent.delete('gone');
    await s.until('21:15');
    expect(s.ctl.status()[0]!.lights.find((l) => l.id === 'gone')!.offline).toBe(false);
    expect(s.after('gone', at('21:00')).length).toBeGreaterThan(0);
  });

  it('a bulb switched off at the wall counts as offline, not as an error', async () => {
    const s = setup([{ id: 'a' }], [room('r', ['a'])], '20:00');
    s.hub.unreachable.add('a');
    await s.until('20:05');
    expect(s.ctl.status()[0]!.lights[0]!.offline).toBe(true);
    expect(s.hub.sent).toEqual([]);
  });

  it('a hub that stops answering never holds anything up', async () => {
    const s = setup([{ id: 'a' }, { id: 'b' }], [room('r', ['a', 'b'])], '20:00', { waitMs: 50 });
    await s.until('20:00');
    s.hub.hung = true;
    const t0 = performance.now();
    await s.ctl.tick();
    expect(performance.now() - t0).toBeLessThan(400);
    expect(s.ctl.status()[0]!.lights.every((l) => l.offline)).toBe(true);
  });
});

describe('pairing and where the schedule runs', () => {
  function memorySecrets(): Secrets & { store: Map<string, string> } {
    const store = new Map<string, string>();
    return { store, get: async (n) => store.get(n) ?? null, set: async (n, v) => { store.set(n, v); } };
  }

  it('asks for the hub button, keeps the key in the credential store, and pairs only once', async () => {
    const hub = new SimulatedHub([{ id: 'a', name: 'Lamp', abilities: COLOUR }]);
    const secrets = memorySecrets();
    const [found] = await hub.discover();
    expect(found!.address).toBe('127.0.0.1');
    await expect(connectHub(hub, found!, secrets)).rejects.toThrow('Press the button on the hub');
    hub.buttonPressed = true;
    await connectHub(hub, found!, secrets);
    const key = secrets.store.get('bulbs/Simulator/sim-hub');
    expect(key).toMatch(/^sim-key-/);
    hub.buttonPressed = false;
    await connectHub(hub, found!, secrets);
    expect(await hub.listLights()).toHaveLength(1);
    const rooms = [room('living', ['a'])];
    expect(JSON.stringify(rooms)).not.toContain(key!);
  });

  it('says whether the lights keep following the schedule with the computer off', () => {
    const say = (storesSchedule: boolean) => new Controller({ adapter: new SimulatedHub([], Date.now, { storesSchedule }), rooms: () => [], settings: () => ({ ...DEFAULTS }), zone: ZONE }).scheduleNote();
    expect(say(false)).toBe('Your lights follow the schedule only while this computer is on.');
    expect(say(true)).toBe('Your hub keeps the schedule, so the lights follow it with this computer off.');
  });
});
