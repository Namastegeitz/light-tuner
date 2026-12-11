import { DAY, instantAt, type LocalDate } from './time.ts';

export type SunTimes =
  | { kind: 'normal'; sunrise: Date; sunset: Date }
  | { kind: 'no sunrise' } // the sun stays down all day
  | { kind: 'no sunset' }; // the sun stays up all day

const RAD = Math.PI / 180;
/** Centre of the sun 0.833 degrees below the horizon: allows for its size and for bending by the air. */
const HORIZON = 90.833;

/** NOAA solar equations (the spreadsheet version, after Meeus). `t` is milliseconds since 1970. */
function solar(t: number): { declination: number; equationOfTime: number } {
  const T = (t / 86400000 + 2440587.5 - 2451545) / 36525;
  const L0 = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360;
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const C = Math.sin(M * RAD) * (1.914602 - T * (0.004817 + 0.000014 * T))
    + Math.sin(2 * M * RAD) * (0.019993 - 0.000101 * T) + Math.sin(3 * M * RAD) * 0.000289;
  const node = (125.04 - 1934.136 * T) * RAD;
  const lambda = (L0 + C - 0.00569 - 0.00478 * Math.sin(node)) * RAD;
  const tilt0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const tilt = (tilt0 + 0.00256 * Math.cos(node)) * RAD;
  const y = Math.tan(tilt / 2) ** 2;
  const l = L0 * RAD, m = M * RAD;
  const equationOfTime = (4 / RAD) * (y * Math.sin(2 * l) - 2 * e * Math.sin(m)
    + 4 * e * y * Math.sin(m) * Math.cos(2 * l) - 0.5 * y * y * Math.sin(4 * l) - 1.25 * e * e * Math.sin(2 * m));
  return { declination: Math.asin(Math.sin(tilt) * Math.sin(lambda)), equationOfTime };
}

/** Sunrise and sunset for one calendar day at a place. `lon` is positive to the east. */
export function sunTimes(date: LocalDate, lat: number, lon: number, timeZone: string): SunTimes {
  // Solar noon nearest to the middle of the local day.
  const midday = instantAt(date, DAY / 2, timeZone).getTime();
  const utcMidnight = Math.floor(midday / 86400000) * 86400000;
  let noon = utcMidnight + (720 - 4 * lon - solar(midday).equationOfTime) * 60000;
  while (noon - midday > 43200000) noon -= 86400000;
  while (midday - noon > 43200000) noon += 86400000;

  const find = (side: -1 | 1): number | 'up' | 'down' => {
    let t = noon;
    for (let i = 0; i < 3; i++) {
      const { declination, equationOfTime } = solar(t);
      const c = Math.cos(HORIZON * RAD) / (Math.cos(lat * RAD) * Math.cos(declination))
        - Math.tan(lat * RAD) * Math.tan(declination);
      if (c > 1) return 'down';
      if (c < -1) return 'up';
      const dayStart = Math.round((noon - (720 - 4 * lon) * 60000) / 86400000) * 86400000;
      t = dayStart + (720 - 4 * lon - equationOfTime + side * 4 * (Math.acos(c) / RAD)) * 60000;
    }
    return t;
  };
  const rise = find(-1), set = find(1);
  if (rise === 'down' || set === 'down') return { kind: 'no sunrise' };
  if (rise === 'up' || set === 'up') return { kind: 'no sunset' };
  return { kind: 'normal', sunrise: new Date(rise as number), sunset: new Date(set as number) };
}
