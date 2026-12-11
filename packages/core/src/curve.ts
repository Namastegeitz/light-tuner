import defaults from '../data/curve.json' with { type: 'json' };
import { sunTimes, type SunTimes } from './sun.ts';
import { addDays, clamp, instantAt, lerp, localTime, type LocalDate } from './time.ts';
import { timesFor, type Settings } from './settings.ts';

export type Phase = 'morning' | 'day' | 'late' | 'wind' | 'night';
export type CurveData = typeof defaults;

/** One waking day, from wake time to the next wake time. All positions are real minutes since waking. */
export interface Plan {
  date: LocalDate;
  wakeAt: Date;
  /** Minutes from waking to each change. */
  morningEnd: number;
  /** Sunset, when it starts the late-day phase. Null when that phase is skipped. */
  late: number | null;
  /** When the screen starts easing toward wind-down. */
  easeStart: number;
  wind: number;
  bed: number;
  /** When red-only light is fully reached. */
  red: number;
  /** When the fade back up to true colour begins. */
  wakeFade: number;
  end: number;
  sun: SunTimes | null;
}

export interface PhoneCurve {
  phase: Phase;
  /** The colour as the user would name it: a temperature, or "red" once only red is left. */
  kelvin: number | 'red';
  /** The temperature underneath, before green and blue are removed. */
  warmKelvin: number;
  /** 0 to 1: how far the fade to red-only has gone. */
  red: number;
  brightness: number;
}
export interface CurvePoint extends PhoneCurve {
  bulbKelvin: number | 'red' | 'off';
  bulbBrightness: number;
}

const MIN = 60000;
const since = (a: Date, b: Date) => (b.getTime() - a.getTime()) / MIN;

/** The wake and bed instants for the day that starts on `date`, following the schedule mode. */
function anchors(date: LocalDate, s: Settings, zone: string): { wake: Date; bed?: Date; start?: Date; sun: SunTimes | null } {
  const sun = s.place ? sunTimes(date, s.place.lat, s.place.lon, zone) : null;
  if (s.mode === 'sun' && sun?.kind === 'normal') {
    // Wind-down starts at sunset and true colour is back at sunrise.
    return { wake: sun.sunrise, start: sun.sunset, sun };
  }
  if (s.mode === 'custom') {
    const wake = instantAt(date, s.customEnd, zone);
    let start = instantAt(date, s.customStart, zone);
    if (start <= wake) start = instantAt(addDays(date, 1), s.customStart, zone);
    return { wake, start, sun };
  }
  const t = timesFor(date, s);
  return {
    wake: instantAt(date, t.wake, zone),
    bed: instantAt(t.bed > t.wake ? date : addDays(date, 1), t.bed, zone),
    sun,
  };
}

/** The plan for the waking day that contains `instant`. */
export function planAt(instant: Date, s: Settings, zone: string, c: CurveData = defaults): Plan {
  const today = localTime(instant, zone);
  let date: LocalDate = addDays(today, 1);
  let a = anchors(date, s, zone);
  for (let i = 0; i < 3 && a.wake > instant; i++) {
    date = addDays(date, -1);
    a = anchors(date, s, zone);
  }
  const next = anchors(addDays(date, 1), s, zone).wake;
  const end = since(a.wake, next);
  let bed: number, wind: number;
  if (a.start) {
    // The filter's own start time is fixed. Short windows get a shorter wind-down.
    wind = Math.min(since(a.wake, a.start), end - 60);
    bed = wind + Math.min(c.windDownMinutes, (end - wind) * 0.6);
  } else {
    // Keep a sensible day even for odd input, such as a bedtime one hour after waking.
    bed = Math.min(Math.max(c.minimumDayMinutes, since(a.wake, a.bed!)), end - c.wakeFadeMinutes);
    wind = Math.max(bed - c.windDownMinutes, bed * 0.4);
  }
  const morningEnd = Math.min(c.morningMinutes, wind);

  const sunset = a.sun?.kind === 'normal' && s.mode === 'bedtime' ? since(a.wake, a.sun.sunset) : null;
  const late = sunset !== null && sunset > morningEnd && sunset < wind ? sunset : null;
  const ease = Math.min(s.fade, wind / 2);
  const night = end - bed;
  return {
    date, wakeAt: a.wake, morningEnd, late,
    // A sunset just before wind-down still gets the full ease, so the change is never sudden.
    easeStart: Math.min(late ?? Infinity, wind - ease),
    wind, bed,
    red: bed + Math.min(s.fade, c.nightFadeMinutes, night / 2),
    wakeFade: end - Math.min(Math.max(1, s.fade / 2), night / 2),
    end, sun: a.sun,
  };
}

function phaseAt(x: number, p: Plan): Phase {
  if (x < p.morningEnd) return 'morning';
  if (x >= p.bed) return 'night';
  if (x >= p.wind) return 'wind';
  return p.late !== null && x >= p.late ? 'late' : 'day';
}

/** Adjusts a temperature for the user's "evening warmth" setting. */
const warmed = (kelvin: number, s: Settings, c: CurveData) =>
  clamp(c.full.kelvin - (c.full.kelvin - kelvin) * (1 + s.warmth / 100), c.windDown.at(-1)!.kelvin, c.full.kelvin);

/** Adjusts a brightness for the user's dimming settings. */
function dimmed(brightness: number, s: Settings, c: CurveData): number {
  const b = lerp(1, brightness, s.dimming / 100);
  return s.deepDim ? b : Math.max(c.brightnessFloor, b);
}

/** The screen and bulb values at one moment. */
export function curveAt(instant: Date, s: Settings, zone: string, c: CurveData = defaults): CurvePoint {
  const B = c.bulbs;
  const steps = c.windDown;
  if (s.mode === 'always') {
    const step = steps[2]!;
    const k = warmed(step.kelvin, s, c);
    return { phase: 'wind', kelvin: k, warmKelvin: k, red: 0, brightness: dimmed(step.brightness, s, c), bulbKelvin: B.windDownStart.kelvin, bulbBrightness: B.windDownStart.brightness };
  }
  const p = planAt(instant, s, zone, c);
  return pointAt(since(p.wakeAt, instant), p, s, c);
}

/** The same, for `x` minutes after waking in a known plan. */
export function pointAt(x: number, p: Plan, s: Settings, c: CurveData = defaults): CurvePoint {
  const B = c.bulbs, steps = c.windDown, last = steps.at(-1)!;
  const phase = phaseAt(x, p);
  let kelvin = c.full.kelvin, brightness = c.full.brightness, red = 0;
  let bulbKelvin: number | 'off' = phase === 'morning' ? B.morning.kelvin : B.day.kelvin;
  let bulbBrightness = B.day.brightness;

  if (phase === 'morning') {
    // Bulbs ease from the coolest white to the daytime white over the last half hour of the morning.
    const q = clamp((x - (p.morningEnd - 30)) / 30, 0, 1);
    bulbKelvin = lerp(B.morning.kelvin, B.day.kelvin, q);
  }
  if (x >= p.easeStart && x < p.wind) {
    const q = (x - p.easeStart) / (p.wind - p.easeStart);
    kelvin = lerp(c.full.kelvin, c.late.kelvin, q);
    brightness = lerp(c.full.brightness, c.late.brightness, q);
    // Bulbs pass through the late-day value and meet the wind-down start without a step.
    const half = 0.75;
    bulbKelvin = q < half ? lerp(B.day.kelvin, B.late.kelvin, q / half) : lerp(B.late.kelvin, B.windDownStart.kelvin, (q - half) / (1 - half));
    bulbBrightness = q < half ? lerp(B.day.brightness, B.late.brightness, q / half) : lerp(B.late.brightness, B.windDownStart.brightness, (q - half) / (1 - half));
  } else if (phase === 'wind') {
    const q = (x - p.wind) / (p.bed - p.wind);
    const h = q * (steps.length - 1), i = Math.min(steps.length - 2, Math.floor(h));
    kelvin = lerp(steps[i]!.kelvin, steps[i + 1]!.kelvin, h - i);
    brightness = lerp(steps[i]!.brightness, steps[i + 1]!.brightness, h - i);
    bulbKelvin = lerp(B.windDownStart.kelvin, B.windDownEnd.kelvin, q);
    bulbBrightness = lerp(B.windDownStart.brightness, B.windDownEnd.brightness, q);
  } else if (phase === 'night') {
    const down = clamp((x - p.bed) / (p.red - p.bed), 0, 1);
    const up = clamp((x - p.wakeFade) / (p.end - p.wakeFade), 0, 1);
    kelvin = lerp(last.kelvin, c.full.kelvin, up);
    // Green and blue come back over the first third of the wake-up fade.
    red = up > 0 ? 1 - Math.min(1, up * 3) : down;
    brightness = up > 0 ? lerp(c.night.brightness, c.full.brightness, up) : lerp(last.brightness, c.night.brightness, down);
    if (up > 0) {
      bulbKelvin = lerp(B.windDownEnd.kelvin, B.morning.kelvin, up);
      bulbBrightness = lerp(0, B.morning.brightness, up);
    } else {
      bulbKelvin = down < 1 ? B.windDownEnd.kelvin : 'off';
      bulbBrightness = lerp(B.windDownEnd.brightness, B.night.brightness, down);
    }
  }
  const warmKelvin = warmed(kelvin, s, c);
  return { phase, kelvin: red >= 1 ? 'red' : warmKelvin, warmKelvin, red, brightness: dimmed(brightness, s, c), bulbKelvin, bulbBrightness };
}

/** When the phase next changes. Used for reminders and for the sentence on the main screen. */
export function nextChange(instant: Date, s: Settings, zone: string, c: CurveData = defaults): { phase: Phase; at: Date } | null {
  if (s.mode === 'always') return null;
  const p = planAt(instant, s, zone, c), x = since(p.wakeAt, instant);
  const marks: [number, Phase][] = [[p.morningEnd, 'day'], ...(p.late !== null ? [[p.late, 'late'] as [number, Phase]] : []), [p.wind, 'wind'], [p.bed, 'night'], [p.end, 'morning']];
  const [at, phase] = marks.find(([m]) => m > x + 1e-6) ?? marks.at(-1)!;
  return { phase, at: new Date(p.wakeAt.getTime() + at * MIN) };
}
