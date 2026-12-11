/** A bridge or hub found on the home network. */
export interface Hub {
  id: string;
  name: string;
  /** Its address on the home network. Never a cloud address. */
  address: string;
}

/** What one bulb can do, read from the bulb itself. */
export interface Abilities {
  /** The warmest and coolest white it can make, in kelvin. Null when its white cannot change. */
  white: { warmest: number; coolest: number } | null;
  /** Whether it can make colours, and so red. */
  colour: boolean;
  /** The lowest brightness above off, 0 to 1. */
  minBrightness: number;
}

export interface LightInfo {
  id: string;
  name: string;
  abilities: Abilities;
}

/** Hue in degrees (0 is red), saturation 0 to 1. */
export interface Colour {
  hue: number;
  saturation: number;
}

/** What a bulb reports right now. */
export interface LightState {
  /** False when the bulb cannot be reached, for example when it is switched off at the wall. */
  reachable: boolean;
  on: boolean;
  brightness: number;
  /** Set when the bulb is showing white. */
  kelvin: number | null;
  /** Set when the bulb is showing a colour. */
  colour: Colour | null;
}

/**
 * One brand's way of talking to its lights, over the home network only.
 * Each brand gets one of these; the rest of Light Tuner never knows which brand it is.
 */
export interface Adapter {
  readonly brand: string;
  /** True when the hub can run a schedule itself, so the lights follow the curve with the computer off. */
  readonly storesSchedule: boolean;
  discover(): Promise<Hub[]>;
  /** Pairs with a hub and returns its key. The caller keeps the key in the credential store, never in a file. */
  pair(hub: Hub): Promise<string>;
  /** Uses a hub with a key from an earlier pairing. */
  connect(hub: Hub, key: string): void;
  listLights(): Promise<LightInfo[]>;
  setWhite(id: string, kelvin: number | null, brightness: number, fadeMs: number): Promise<void>;
  setColour(id: string, colour: Colour, brightness: number, fadeMs: number): Promise<void>;
  off(id: string, fadeMs: number): Promise<void>;
  getState(id: string): Promise<LightState>;
}

/** Where pairing keys live: the Windows credential store in the Windows app. */
export interface Secrets {
  get(name: string): Promise<string | null>;
  set(name: string, value: string): Promise<void>;
}

/** Rooms where people walk and work at night: these never go dark while a light is on. */
export const SAFE_ROOMS = ['stairs', 'hallway', 'kitchen', 'bathroom'] as const;
export type RoomKind = (typeof SAFE_ROOMS)[number] | 'bedroom' | 'living' | 'office' | 'other';

/** Follow the curve, follow it more gently, or stay out of it. */
export type Follow = 'follow' | 'gently' | 'out';

export interface Room {
  id: string;
  name: string;
  kind: RoomKind;
  follow: Follow;
  lights: string[];
  /** Off unless the user turns it on: lights in this room may switch on for the wake-up fade. */
  wakeFade: boolean;
}

/** What Light Tuner wants a bulb to do. */
export type Target =
  | { kind: 'off' }
  | { kind: 'white'; kelvin: number | null; brightness: number }
  | { kind: 'colour'; colour: Colour; brightness: number };
