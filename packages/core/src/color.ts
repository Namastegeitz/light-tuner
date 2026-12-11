import { clamp, lerp } from './time.ts';
import type { PhoneCurve } from './curve.ts';

/** Red, green and blue multipliers, 0 to 1, for the screen's gamma-encoded values. */
export type Gains = readonly [number, number, number];
export const GAMMA = 2.2;
const LUMA: Gains = [0.2126, 0.7152, 0.0722];

/** Tanner Helland's approximation, for 1000 to 6600 K. Returns 0 to 1 per channel. */
export function kelvinToRgb(kelvin: number): Gains {
  const t = clamp(kelvin, 1000, 6600) / 100;
  const channel = (v: number) => clamp(v, 0, 255) / 255;
  return [
    1,
    channel(99.4708025861 * Math.log(t) - 161.1195681661),
    t <= 19 ? 0 : channel(138.5177312231 * Math.log(t - 10) - 305.0447927307),
  ];
}

/**
 * Colour gains for a filter. 6500 K means no filter at all, so the approximation's small error there
 * is faded out between 6000 and 6500 K. `red` (0 to 1) removes the remaining green and blue.
 */
export function filterGains(kelvin: number, red = 0): Gains {
  const raw = kelvinToRgb(Math.min(kelvin, 6500));
  const white = kelvinToRgb(6500);
  const p = clamp((kelvin - 6000) / 500, 0, 1);
  const fix = (i: 0 | 1 | 2) => Math.min(1, raw[i] / lerp(1, white[i], p));
  return [1, fix(1) * (1 - red), fix(2) * (1 - red)];
}

/** Turns a brightness of 0 to 1 into the multiplier for gamma-encoded screen values. */
export const brightnessToMultiplier = (b: number): number => Math.pow(clamp(b, 0, 1), 1 / GAMMA);

/** Colour gains with dimming included. */
export function screenGains(state: Pick<PhoneCurve, 'kelvin' | 'red' | 'warmKelvin' | 'brightness'>): Gains {
  const g = filterGains(state.warmKelvin, state.red);
  const m = brightnessToMultiplier(state.brightness);
  return [g[0] * m, g[1] * m, g[2] * m];
}

export const luminance = (c: Gains): number =>
  LUMA[0] * c[0] ** GAMMA + LUMA[1] * c[1] ** GAMMA + LUMA[2] * c[2] ** GAMMA;

/**
 * 5x5 matrix for the Windows Magnification API, flattened row by row (25 numbers).
 * Windows multiplies a row vector [R G B A 1] by this matrix.
 * `keepDetail` (0 to 1) moves green and blue detail into red, so blue text stays visible in red-only light.
 */
export function windowsMatrix(g: Gains, keepDetail = 0): number[] {
  const k = clamp(keepDetail, 0, 1);
  return [
    lerp(g[0], g[0] * LUMA[0], k), 0, 0, 0, 0,
    g[0] * LUMA[1] * k, g[1], 0, 0, 0,
    g[0] * LUMA[2] * k, 0, g[2], 0, 0,
    0, 0, 0, 1, 0,
    0, 0, 0, 0, 1,
  ];
}

export interface Layer {
  /** 0 is clear, 1 is solid. */
  opacity: number;
  color: Gains;
  /** What pure white and pure black look like through the layer. */
  white: Gains;
  black: Gains;
  /** Contrast of white against black through the layer. 21 and up reads like a normal page. */
  contrast: number;
}

/** Works out the see-through layer that turns white into `target`, keeping blacks as dark as possible. */
export function solveLayer(target: Gains, maxOpacity = 0.8): Layer {
  const show = Math.max(Math.min(...target), 1 - maxOpacity);
  const opacity = 1 - show;
  const color = target.map((t) => (opacity <= 0 ? 0 : clamp((t - show) / opacity, 0, 1))) as unknown as Gains;
  const black = color.map((c) => c * opacity) as unknown as Gains;
  const white = black.map((c) => c + show) as unknown as Gains;
  return { opacity, color, white, black, contrast: (luminance(white) + 0.0005) / (luminance(black) + 0.0005) };
}

/**
 * The strongest version of a filter that still keeps `minContrast`. Dimming is kept in full and the colour
 * is eased off, because dimming leaves blacks black while warming lifts them.
 */
export function readableLayer(gains: Gains, multiplier: number, maxOpacity = 0.8, minContrast = 7): Layer & { strength: number } {
  const at = (s: number) => solveLayer(gains.map((g) => lerp(1, g, s) * multiplier) as unknown as Gains, maxOpacity);
  const full = at(1);
  if (full.contrast >= minContrast) return { ...full, strength: 1 };
  let lo = 0, hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (at(mid).contrast >= minContrast) lo = mid; else hi = mid;
  }
  return { ...at(lo), strength: lo };
}

/** A plain black layer that only dims. Used when the phone's own Night Light handles the colour. */
export function dimLayer(brightness: number, maxOpacity = 0.8): Layer {
  const m = brightnessToMultiplier(brightness);
  return solveLayer([m, m, m], maxOpacity);
}

/** Rough body-clock light from a screen colour, where full white is 100. An estimate from one measured phone. */
export const bodyClockScore = (c: Gains): number =>
  ((1.5 * c[0] ** GAMMA + 29.1 * c[1] ** GAMMA + 33.7 * c[2] ** GAMMA) / 64.3) * 100;
