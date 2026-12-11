import type { Abilities, Adapter, Colour, Hub, LightInfo, LightState } from './types.ts';

export interface SimCommand {
  at: number;
  id: string;
  kind: 'white' | 'colour' | 'off';
  kelvin?: number | null;
  colour?: Colour;
  brightness?: number;
  fadeMs: number;
}

/**
 * A pretend hub with pretend bulbs, for tests and for trying Light Tuner without real lights.
 * It is strict: it refuses anything a real bulb could not do, so a test fails if the controller asks for it.
 */
export class SimulatedHub implements Adapter {
  readonly brand = 'Simulator';
  readonly storesSchedule: boolean;
  readonly sent: SimCommand[] = [];
  /** Bulbs that do not answer at all, as if unplugged. */
  readonly silent = new Set<string>();
  /** Bulbs the hub can see but cannot reach, as if switched off at the wall. */
  readonly unreachable = new Set<string>();
  /** When true, the whole hub stops answering. */
  hung = false;
  /** Pairing needs the hub's button pressed first, as with a real bridge. */
  buttonPressed = false;
  private readonly clock: () => number;
  private key: string | null = null;
  private connected = false;
  private readonly bulbs = new Map<string, { info: LightInfo; state: LightState }>();

  constructor(lights: { id: string; name: string; abilities: Abilities; on?: boolean }[], clock: () => number = Date.now, options: { storesSchedule?: boolean } = {}) {
    this.clock = clock;
    this.storesSchedule = options.storesSchedule ?? false;
    for (const l of lights) {
      const kelvin = l.abilities.white ? l.abilities.white.coolest : null;
      this.bulbs.set(l.id, { info: { id: l.id, name: l.name, abilities: l.abilities }, state: { reachable: true, on: l.on ?? true, brightness: 1, kelvin, colour: null } });
    }
  }

  private answer<T>(f: () => T): Promise<T> {
    if (this.hung) return new Promise<T>(() => {});
    try { return Promise.resolve(f()); } catch (e) { return Promise.reject(e instanceof Error ? e : new Error(String(e))); }
  }

  private bulb(id: string) {
    if (!this.connected) throw new Error('not connected');
    if (this.silent.has(id)) throw new Error(`${id} did not answer`);
    const b = this.bulbs.get(id);
    if (!b) throw new Error(`no light ${id}`);
    return b;
  }

  private check(id: string, brightness: number, fadeMs: number) {
    const b = this.bulb(id);
    if (this.unreachable.has(id)) throw new Error(`${id} is unreachable`);
    if (!(brightness >= b.info.abilities.minBrightness && brightness <= 1)) throw new Error(`${id} cannot show brightness ${brightness}`);
    if (!(fadeMs >= 0)) throw new Error('bad fade');
    return b;
  }

  discover(): Promise<Hub[]> { return this.answer(() => [{ id: 'sim-hub', name: 'Simulated hub', address: '127.0.0.1' }]); }

  pair(hub: Hub): Promise<string> {
    return this.answer(() => {
      if (hub.id !== 'sim-hub') throw new Error('unknown hub');
      if (!this.buttonPressed) throw new Error('Press the button on the hub, then try again.');
      this.key = `sim-key-${Math.random().toString(36).slice(2)}`;
      return this.key;
    });
  }

  connect(_hub: Hub, key: string): void {
    if (key !== this.key) throw new Error('wrong key');
    this.connected = true;
  }

  /** For tests: connects without the pairing steps. */
  connectForTest(): this { this.connected = true; return this; }

  listLights(): Promise<LightInfo[]> {
    return this.answer(() => { if (!this.connected) throw new Error('not connected'); return [...this.bulbs.values()].map((b) => b.info); });
  }

  getState(id: string): Promise<LightState> {
    return this.answer(() => {
      const b = this.bulb(id);
      return this.unreachable.has(id) ? { ...b.state, reachable: false } : { ...b.state };
    });
  }

  setWhite(id: string, kelvin: number | null, brightness: number, fadeMs: number): Promise<void> {
    return this.answer(() => {
      const b = this.check(id, brightness, fadeMs), w = b.info.abilities.white;
      if (kelvin !== null && (!w || kelvin < w.warmest || kelvin > w.coolest)) throw new Error(`${id} cannot show ${kelvin} K`);
      b.state = { ...b.state, on: true, brightness, kelvin: kelvin ?? b.state.kelvin, colour: null };
      this.sent.push({ at: this.clock(), id, kind: 'white', kelvin, brightness, fadeMs });
    });
  }

  setColour(id: string, colour: Colour, brightness: number, fadeMs: number): Promise<void> {
    return this.answer(() => {
      const b = this.check(id, brightness, fadeMs);
      if (!b.info.abilities.colour) throw new Error(`${id} has no colours`);
      b.state = { ...b.state, on: true, brightness, kelvin: null, colour: { ...colour } };
      this.sent.push({ at: this.clock(), id, kind: 'colour', colour, brightness, fadeMs });
    });
  }

  off(id: string, fadeMs: number): Promise<void> {
    return this.answer(() => {
      const b = this.check(id, 1, fadeMs);
      b.state = { ...b.state, on: false };
      this.sent.push({ at: this.clock(), id, kind: 'off', fadeMs });
    });
  }

  /** For tests: someone uses a wall switch, a remote or the brand's own app. */
  byHand(id: string, change: Partial<Omit<LightState, 'reachable'>>): void {
    const b = this.bulbs.get(id)!;
    b.state = { ...b.state, ...change };
  }

  /** For tests: what a bulb is showing now. */
  peek(id: string): LightState { return { ...this.bulbs.get(id)!.state }; }
}
