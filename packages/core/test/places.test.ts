import { describe, expect, it } from 'vitest';
import { CITIES, placeForZip, placeForZone, searchCities } from '../src/index.ts';

describe('offline places', () => {
  it('has valid coordinates and time zones for every city', () => {
    for (const c of CITIES) {
      expect(Math.abs(c.lat), c.name).toBeLessThanOrEqual(90);
      expect(Math.abs(c.lon), c.name).toBeLessThanOrEqual(180);
      expect(() => new Intl.DateTimeFormat('en', { timeZone: c.timeZone }), c.name).not.toThrow();
    }
  });
  it('finds a default for a time zone', () => {
    expect(placeForZone('America/New_York')).toMatchObject({ lat: 40.71, lon: -74.01 });
    expect(placeForZone('Nowhere/Nothing')).toBeNull();
  });
  it('looks up ZIP codes', () => {
    const p = placeForZip('08081', 'America/New_York')!;
    expect(Math.abs(p.lat - 39.75)).toBeLessThan(0.5);
    expect(Math.abs(p.lon + 74.98)).toBeLessThan(0.5);
    expect(placeForZip('0808', 'America/New_York')).toBeNull();
    expect(placeForZip('00000', 'America/New_York')).toBeNull();
  });
  it('searches with or without accents', () => {
    expect(searchCities('sao pa')[0]?.name).toBe('São Paulo');
    expect(searchCities('phil')[0]?.name).toBe('Philadelphia');
    expect(searchCities('faro').some((c) => c.name === 'Faro, Portugal')).toBe(true);
  });
});
