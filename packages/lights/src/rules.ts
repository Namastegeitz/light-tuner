import type { CurveData, CurvePoint } from '@light-tuner/core';
import { SAFE_ROOMS, type Abilities, type Colour, type Room, type Target } from './types.ts';

export const RED: Colour = { hue: 0, saturation: 1 };
/** Rooms marked stairs, hallway, kitchen or bathroom never go below this while a light is on. */
export const SAFE_FLOOR = 0.2;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const isSafe = (room: Room) => (SAFE_ROOMS as readonly string[]).includes(room.kind);

/** The warmest, dimmest white a bulb has: what white-only bulbs use in place of red. */
function warmestWhite(a: Abilities, brightness: number): Target {
  return { kind: 'white', kelvin: a.white?.warmest ?? null, brightness: Math.max(a.minBrightness, brightness) };
}

/** Puts a white or a colour within what this bulb can really do. */
export function fit(t: Target, a: Abilities): Target {
  if (t.kind === 'off') return t;
  const brightness = clamp(t.brightness, a.minBrightness, 1);
  if (t.kind === 'colour') return a.colour ? { ...t, brightness } : warmestWhite(a, a.minBrightness);
  const kelvin = a.white && t.kelvin !== null ? clamp(Math.round(t.kelvin), a.white.warmest, a.white.coolest) : (a.white ? t.kelvin : null);
  return { kind: 'white', kelvin, brightness };
}

/** Stairs, hallways, kitchens and bathrooms keep at least 20% white while a light is on. */
function keepSafe(t: Target, room: Room, a: Abilities): Target {
  if (!isSafe(room)) return t;
  if (t.kind === 'white') return { ...t, brightness: Math.max(SAFE_FLOOR, t.brightness) };
  return { kind: 'white', kelvin: a.white?.warmest ?? null, brightness: SAFE_FLOOR };
}

/**
 * What one bulb in one room should show at this point of the curve.
 * "Gently" moves only half the way from daytime white to the curve, and never switches off.
 */
export function targetFor(point: Pick<CurvePoint, 'bulbKelvin' | 'bulbBrightness'>, room: Room, a: Abilities, c: CurveData): Target {
  const B = c.bulbs;
  let t: Target;
  if (room.follow === 'gently') {
    const k = typeof point.bulbKelvin === 'number' ? point.bulbKelvin : B.windDownEnd.kelvin;
    const b = point.bulbKelvin === 'off' ? B.night.brightness : point.bulbBrightness;
    t = { kind: 'white', kelvin: B.day.kelvin + (k - B.day.kelvin) / 2, brightness: B.day.brightness + (b - B.day.brightness) / 2 };
  } else if (point.bulbKelvin === 'off' || point.bulbBrightness <= 0) {
    t = { kind: 'off' };
  } else if (point.bulbKelvin === 'red') {
    t = { kind: 'colour', colour: RED, brightness: point.bulbBrightness };
  } else {
    t = { kind: 'white', kelvin: point.bulbKelvin, brightness: point.bulbBrightness };
  }
  return fit(keepSafe(t, room, a), a);
}

/** When someone turns a light on in the night: dim red, or the warmest, dimmest white on white-only bulbs. */
export function nightLightFor(room: Room, a: Abilities, c: CurveData): Target {
  const b = c.bulbs.nightIfTurnedOn.brightness;
  const t: Target = a.colour ? { kind: 'colour', colour: RED, brightness: b } : warmestWhite(a, a.minBrightness);
  return fit(keepSafe(t, room, a), a);
}
