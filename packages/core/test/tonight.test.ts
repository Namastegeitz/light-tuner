import { describe, expect, it } from 'vitest';
import { clearTonight, curveAt, DEFAULTS, instantAt, setTonight, tonight } from '../src/index.ts';

const zone = 'America/New_York';
const at = (day: number, h: number, m = 0) => instantAt({ year: 2026, month: 12, day }, h * 60 + m, zone);

describe('changing tonight only', () => {
  it('moves tonight\'s bedtime and the next wake time, then goes back to normal', () => {
    const s = setTonight(at(10, 21), DEFAULTS, zone, { bed: 60, wake: 570 });
    expect(tonight(at(10, 21), s, zone)).toEqual({ bed: 60, wake: 570, changed: true });
    expect(curveAt(at(10, 21, 30), s, zone).phase).toBe('day');
    expect(curveAt(at(11, 0, 30), s, zone).phase).toBe('wind');
    expect(curveAt(at(11, 8), s, zone).phase).toBe('night');
    expect(curveAt(at(11, 9, 31), s, zone).phase).toBe('morning');
    expect(curveAt(at(11, 23, 1), s, zone).phase).toBe('night');
    expect(curveAt(at(12, 7, 1), s, zone).phase).toBe('morning');
  });
  it('works after midnight, while the same night is still going', () => {
    const s = setTonight(at(11, 2), DEFAULTS, zone, { wake: 600 });
    expect(curveAt(at(11, 9), s, zone).phase).toBe('night');
    expect(curveAt(at(12, 7, 1), s, zone).phase).toBe('morning');
  });
  it('can be undone, and leaves everyday times alone', () => {
    const s = setTonight(at(10, 21), DEFAULTS, zone, { bed: 60, wake: 570 });
    expect(s.bed).toBe(1380);
    expect(clearTonight(at(10, 21), s, zone)).toEqual(DEFAULTS);
  });
  it('follows later changes to the everyday times', () => {
    const s = { ...setTonight(at(10, 21), DEFAULTS, zone, { wake: 570 }), bed: 1320 };
    expect(tonight(at(10, 21), s, zone)).toEqual({ bed: 1320, wake: 570, changed: true });
  });
});
