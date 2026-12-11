import { describe, expect, it } from 'vitest';
import { bodyClockScore, brightnessToMultiplier, dimLayer, filterGains, kelvinToRgb, readableLayer, solveLayer, windowsMatrix, type Gains } from '../src/index.ts';

const times = (g: Gains, m: number) => g.map((v) => v * m) as unknown as Gains;

describe('kelvin to screen colour', () => {
  it.each([[6500, 255, 254, 250], [4000, 255, 206, 166], [3400, 255, 190, 135], [2700, 255, 167, 87], [1900, 255, 132, 0]])('%i K', (k, r, g, b) => {
    const c = kelvinToRgb(k);
    expect([Math.round(c[0] * 255), Math.round(c[1] * 255), Math.round(c[2] * 255)]).toEqual([r, g, b]);
  });
  it('applies no filter at all at 6500 K, with no step on the way there', () => {
    expect(filterGains(6500)).toEqual([1, 1, 1]);
    let last = filterGains(1900);
    for (let k = 1910; k <= 6500; k += 10) {
      const g = filterGains(k);
      for (const i of [0, 1, 2] as const) { expect(g[i]).toBeGreaterThanOrEqual(last[i] - 1e-9); expect(g[i] - last[i]).toBeLessThan(0.02); }
      last = g;
    }
  });
  it('removes all green and blue in red-only light', () => expect(filterGains(1900, 1)).toEqual([1, 0, 0]));
});

describe('body-clock estimate', () => {
  it.each([[6500, 97], [4000, 51], [3400, 39], [2700, 25], [1900, 13]])('%i K is about %i%%', (k, want) => {
    expect(Math.abs(bodyClockScore(kelvinToRgb(k)) - want)).toBeLessThanOrEqual(2);
  });
  it('is about 2% for red only and 100% for white', () => {
    expect(Math.abs(bodyClockScore([1, 0, 0]) - 2)).toBeLessThanOrEqual(2);
    expect(bodyClockScore([1, 1, 1])).toBeCloseTo(100, 6);
  });
});

describe('see-through layer', () => {
  it.each([[4000, 0.6, 0.48, 20], [3400, 0.45, 0.63, 9], [2700, 0.3, 0.8, 4]])('%i K at brightness %d', (k, b, opacity, contrast) => {
    const l = solveLayer(times(kelvinToRgb(k), brightnessToMultiplier(b)));
    expect(Math.abs(l.opacity - opacity) / opacity).toBeLessThan(0.1);
    expect(Math.abs(l.contrast - contrast) / contrast).toBeLessThan(0.1);
  });
  it('turns white into the target colour when the opacity limit allows it', () => {
    const t: Gains = [0.79, 0.64, 0.52];
    solveLayer(t).white.forEach((v, i) => expect(v).toBeCloseTo(t[i]!, 9));
  });
  it('never goes past the touch limit and never paints colours out of range', () => {
    for (let k = 1900; k <= 6500; k += 200) for (let b = 0.05; b <= 1; b += 0.05) for (const red of [0, 0.5, 1]) for (const max of [0.5, 0.8, 1]) {
      const l = solveLayer(times(filterGains(k, red), brightnessToMultiplier(b)), max);
      expect(l.opacity).toBeLessThanOrEqual(max + 1e-9);
      for (const c of l.color) { expect(c).toBeGreaterThanOrEqual(0); expect(c).toBeLessThanOrEqual(1); }
    }
  });
  it('keeps text readable at 7 to 1 for every colour and brightness in the curve', () => {
    for (let k = 1900; k <= 6500; k += 200) for (const b of [0.08, 0.15, 0.2, 0.3, 0.45, 0.6, 1]) for (const red of [0, 1]) {
      expect(readableLayer(filterGains(k, red), brightnessToMultiplier(b)).contrast).toBeGreaterThanOrEqual(7 - 1e-6);
    }
  });
  it('uses the full colour when it is already readable, and eases off when it is not', () => {
    expect(readableLayer(filterGains(3400), brightnessToMultiplier(0.45)).strength).toBe(1);
    expect(readableLayer(filterGains(1900, 1), brightnessToMultiplier(0.3)).strength).toBeLessThan(1);
  });
  it('dims with plain black and keeps blacks black', () => {
    const l = dimLayer(0.3);
    expect(l.color).toEqual([0, 0, 0]);
    expect(l.black).toEqual([0, 0, 0]);
  });
});

describe('Windows matrix', () => {
  const apply = (m: number[], c: Gains) => [0, 1, 2].map((o) => c.reduce((sum, v, i) => sum + v * m[i * 5 + o]!, 0));
  it('multiplies each channel', () => {
    const m = windowsMatrix([1, 0.8, 0.5]);
    expect(m).toHaveLength(25);
    expect(apply(m, [1, 1, 1])).toEqual([1, 0.8, 0.5]);
  });
  it('keeps blue text visible in red-only light when asked', () => {
    expect(apply(windowsMatrix([1, 0, 0]), [0, 0, 1])[0]).toBe(0);
    const m = windowsMatrix([1, 0, 0], 1);
    expect(apply(m, [0, 0, 1])[0]).toBeGreaterThan(0.05);
    expect(apply(m, [1, 1, 1])[0]).toBeCloseTo(1, 9);
  });
});
