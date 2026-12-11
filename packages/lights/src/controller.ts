import { curveAt, planAt, type CurveData, type Phase, type Settings } from '@light-tuner/core';
import defaults from '@light-tuner/core/curve.json' with { type: 'json' };
import { fit, nightLightFor, targetFor } from './rules.ts';
import type { Adapter, Hub, LightInfo, LightState, Room, Secrets, Target } from './types.ts';

const MIN = 60_000;
/** A bulb that does not answer is tried again after 1, 2, 4 and 8 minutes, then every 15. */
const RETRY = [1, 2, 4, 8, 15].map((m) => m * MIN);
/** How close a bulb's report must be to what was sent, before it counts as changed by hand. */
const SAME = { brightness: 0.04, kelvin: 120, hue: 10, saturation: 0.15 };
/** Changes smaller than this are not worth a message to the bulb. */
const SMALL = { brightness: 0.01, kelvin: 40 };

export interface ControllerOptions {
  adapter: Adapter;
  rooms: () => Room[];
  settings: () => Settings;
  zone: string;
  /** The bulb values are starting points; the user can change every one. */
  curve?: CurveData;
  now?: () => number;
  /** How often tick() runs. Scheduled changes glide over this long. */
  everyMs?: number;
  /** How long to wait for one bulb before treating it as offline. */
  waitMs?: number;
}

interface Memory {
  /** The last two things sent, so a bulb still gliding between them is not mistaken for a hand change. */
  sent?: Target | undefined;
  before?: Target | undefined;
  /** Whether the bulb was on at the last look. Undefined until the first look. */
  wasOn?: boolean;
  /** Someone turned it on in the night, so it shows the night light until morning. */
  nightLight?: boolean;
  /** What the curve asked for at the last look, to tell when it has stopped moving. */
  wanted?: Target;
}

export interface LightStatus { id: string; name: string; offline: boolean }
export interface RoomStatus { id: string; name: string; follow: Room['follow']; byHand: boolean; lights: LightStatus[] }

function within<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('no answer')), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e: unknown) => { clearTimeout(t); reject(e instanceof Error ? e : new Error(String(e))); });
  });
}

const near = (v: number, a: number, b: number, tol: number) => v >= Math.min(a, b) - tol && v <= Math.max(a, b) + tol;
const hueGap = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };

/** Whether what a bulb reports is what Light Tuner sent, or somewhere on the way there. */
function matches(s: LightState, sent: Target, before: Target | undefined): boolean {
  if (sent.kind === 'off') return !s.on;
  if (!s.on) return false;
  const from = before && before.kind === sent.kind ? before : sent;
  if (!near(s.brightness, (from as typeof sent).brightness, sent.brightness, SAME.brightness)) return false;
  if (sent.kind === 'white') {
    const k = (from as typeof sent).kelvin;
    return s.colour === null && (sent.kelvin === null || k === null || s.kelvin === null || near(s.kelvin, k, sent.kelvin, SAME.kelvin));
  }
  return s.colour !== null && hueGap(s.colour.hue, sent.colour.hue) <= SAME.hue && Math.abs(s.colour.saturation - sent.colour.saturation) <= SAME.saturation;
}

function same(a: Target, b: Target): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'off' || b.kind === 'off') return true;
  if (Math.abs(a.brightness - b.brightness) > 1e-6) return false;
  if (a.kind === 'white' && b.kind === 'white') return a.kelvin === b.kelvin || (a.kelvin !== null && b.kelvin !== null && Math.abs(a.kelvin - b.kelvin) < 1e-6);
  return a.kind === 'colour' && b.kind === 'colour' && a.colour.hue === b.colour.hue && a.colour.saturation === b.colour.saturation;
}

function small(a: Target, b: Target): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'off' || b.kind === 'off') return true;
  if (Math.abs(a.brightness - b.brightness) >= SMALL.brightness) return false;
  if (a.kind === 'white' && b.kind === 'white') return a.kelvin === null || b.kelvin === null || Math.abs(a.kelvin - b.kelvin) < SMALL.kelvin;
  return a.kind === 'colour' && b.kind === 'colour' && hueGap(a.colour.hue, b.colour.hue) < 1;
}

/** Keeps a pairing key in the credential store and connects with it, pairing only the first time. */
export async function connectHub(adapter: Adapter, hub: Hub, secrets: Secrets): Promise<void> {
  const name = `bulbs/${adapter.brand}/${hub.id}`;
  let key = await secrets.get(name);
  if (!key) {
    key = await adapter.pair(hub);
    await secrets.set(name, key);
  }
  adapter.connect(hub, key);
}

/**
 * Moves the bulbs along the day curve. Call tick() about once a minute.
 * It never throws and never waits longer than one bulb's time limit, so it cannot hold up the screen.
 */
export class Controller {
  private readonly o: Required<Omit<ControllerOptions, 'curve'>> & { curve: CurveData };
  private lights = new Map<string, LightInfo>();
  private memory = new Map<string, Memory>();
  private trouble = new Map<string, { tries: number; retryAt: number }>();
  /** Rooms someone changed by hand, with the phase it happened in. */
  private hands = new Map<string, Phase>();
  private listed = false;

  constructor(options: ControllerOptions) {
    this.o = { curve: defaults, now: Date.now, everyMs: MIN, waitMs: 2000, ...options };
  }

  /** Lets the curve take a room back after a hand change. */
  backToAuto(roomId: string): void {
    this.hands.delete(roomId);
    for (const room of this.o.rooms()) if (room.id === roomId) for (const id of room.lights) this.memory.set(id, { ...this.memory.get(id), sent: undefined, before: undefined });
  }

  status(): RoomStatus[] {
    return this.o.rooms().map((r) => ({
      id: r.id, name: r.name, follow: r.follow, byHand: this.hands.has(r.id),
      lights: r.lights.map((id) => ({ id, name: this.lights.get(id)?.name ?? id, offline: this.trouble.has(id) })),
    }));
  }

  /** One plain sentence for the app about where the schedule runs. */
  scheduleNote(): string {
    return this.o.adapter.storesSchedule
      ? 'Your hub keeps the schedule, so the lights follow it with this computer off.'
      : 'Your lights follow the schedule only while this computer is on.';
  }

  async tick(): Promise<void> {
    try {
      if (!this.listed) {
        for (const l of await within(this.o.adapter.listLights(), this.o.waitMs)) this.lights.set(l.id, l);
        this.listed = true;
      }
    } catch { return; }
    const now = this.o.now(), at = new Date(now), s = this.o.settings();
    const point = curveAt(at, s, this.o.zone, this.o.curve);
    const plan = planAt(at, s, this.o.zone, this.o.curve);
    const waking = point.phase === 'night' && (now - plan.wakeAt.getTime()) / MIN >= plan.wakeFade;
    for (const [room, phase] of this.hands) if (phase !== point.phase) this.hands.delete(room);
    if (point.phase !== 'night') for (const m of this.memory.values()) m.nightLight = false;

    const jobs: Promise<void>[] = [];
    for (const room of this.o.rooms()) {
      if (room.follow === 'out') continue;
      for (const id of room.lights) jobs.push(this.one(room, id, point, waking, now).catch(() => this.failed(id, now)));
    }
    await Promise.all(jobs);
  }

  private failed(id: string, now: number): void {
    const tries = (this.trouble.get(id)?.tries ?? 0) + 1;
    this.trouble.set(id, { tries, retryAt: now + RETRY[Math.min(tries, RETRY.length) - 1]! });
  }

  private async one(room: Room, id: string, point: ReturnType<typeof curveAt>, waking: boolean, now: number): Promise<void> {
    const info = this.lights.get(id);
    if (!info) return;
    const trouble = this.trouble.get(id);
    if (trouble && now < trouble.retryAt) return;
    const state = await within(this.o.adapter.getState(id), this.o.waitMs);
    if (!state.reachable) throw new Error('unreachable');
    this.trouble.delete(id);

    const m = this.memory.get(id) ?? {};
    this.memory.set(id, m);
    const wasOn = m.wasOn;
    m.wasOn = state.on;
    if (this.hands.has(room.id)) return;

    // Someone switched a light on in the night: give it the night light rather than leaving it bright.
    const night = point.phase === 'night' && !waking;
    if (night && state.on && wasOn !== true && !m.nightLight && room.follow === 'follow') {
      m.nightLight = true;
      return this.send(id, m, nightLightFor(room, info.abilities, this.o.curve), 1000);
    }
    // A light changed or switched on by hand is left alone with the rest of its room: the hand wins.
    const switchedOn = wasOn === false && state.on;
    if (switchedOn || (m.sent && !matches(state, m.sent, m.before))) {
      if (state.on) {
        this.hands.set(room.id, point.phase);
        for (const other of room.lights) { const o = this.memory.get(other); if (o) { o.sent = undefined; o.before = undefined; } }
        return;
      }
      // Switched off by hand. Nothing to protect, since Light Tuner never switches a light on,
      // and holding the room would block the night light and the wake-up fade.
      m.sent = { kind: 'off' };
      m.before = undefined;
    }
    // Never switch on a light that is off, except for a wake-up fade the user turned on.
    if (!state.on && !(waking && room.wakeFade)) return;

    const target = m.nightLight && night ? nightLightFor(room, info.abilities, this.o.curve) : targetFor(point, room, info.abilities, this.o.curve);
    if (!state.on && target.kind === 'off') return;
    // Skip changes too small to matter, but once the curve stops moving, land exactly on its value.
    const settled = m.wanted !== undefined && same(target, m.wanted);
    m.wanted = target;
    if (m.sent && small(target, m.sent) && !(settled && !same(target, m.sent))) return;
    if (!m.sent && state.on && target.kind !== 'off' && small(target, fit(fromState(state), info.abilities))) { m.sent = target; return; }
    // The first change to a light glides over two minutes; after that, over the time until the next tick.
    return this.send(id, m, target, m.sent ? this.o.everyMs : 2 * this.o.everyMs);
  }

  private async send(id: string, m: Memory, t: Target, fadeMs: number): Promise<void> {
    const a = this.o.adapter;
    if (t.kind === 'off') await within(a.off(id, fadeMs), this.o.waitMs);
    else if (t.kind === 'white') await within(a.setWhite(id, t.kelvin, t.brightness, fadeMs), this.o.waitMs);
    else await within(a.setColour(id, t.colour, t.brightness, fadeMs), this.o.waitMs);
    m.before = m.sent;
    m.sent = t;
    m.wasOn = t.kind !== 'off';
  }
}

function fromState(s: LightState): Target {
  if (!s.on) return { kind: 'off' };
  return s.colour ? { kind: 'colour', colour: s.colour, brightness: s.brightness } : { kind: 'white', kelvin: s.kelvin, brightness: s.brightness };
}
