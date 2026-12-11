import { planAt } from './curve.ts';
import { pruneOneDay, timesFor, type DayTimes, type Settings } from './settings.ts';
import { addDays, dateKey, localTime } from './time.ts';

/** Tonight's bedtime and the wake time that follows it, for people whose hours change from day to day. */
export function tonight(now: Date, s: Settings, zone: string): DayTimes & { changed: boolean } {
  const date = planAt(now, s, zone).date, next = addDays(date, 1);
  return {
    bed: timesFor(date, s).bed, wake: timesFor(next, s).wake,
    changed: s.oneDay[dateKey(date)]?.bed !== undefined || s.oneDay[dateKey(next)]?.wake !== undefined,
  };
}

/** Changes tonight only. The everyday times stay as they are. */
export function setTonight(now: Date, s: Settings, zone: string, change: Partial<DayTimes>): Settings {
  const date = planAt(now, s, zone).date, oneDay = { ...s.oneDay };
  const a = dateKey(date), b = dateKey(addDays(date, 1));
  if (change.bed !== undefined) oneDay[a] = { ...oneDay[a], bed: change.bed };
  if (change.wake !== undefined) oneDay[b] = { ...oneDay[b], wake: change.wake };
  return pruneOneDay({ ...s, oneDay }, localTime(now, zone));
}

/** Puts tonight back to the everyday times. */
export function clearTonight(now: Date, s: Settings, zone: string): Settings {
  const date = planAt(now, s, zone).date, oneDay = { ...s.oneDay };
  const { bed: _bed, ...restA } = oneDay[dateKey(date)] ?? {};
  const { wake: _wake, ...restB } = oneDay[dateKey(addDays(date, 1))] ?? {};
  delete oneDay[dateKey(date)]; delete oneDay[dateKey(addDays(date, 1))];
  if (Object.keys(restA).length) oneDay[dateKey(date)] = restA;
  if (Object.keys(restB).length) oneDay[dateKey(addDays(date, 1))] = restB;
  return { ...s, oneDay };
}
