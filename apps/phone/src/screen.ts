/** The main screen: the ring, the switch and the two lines of text. */
import { addDays, bodyClockScore, brightnessToMultiplier, curveAt, DAY, dimLayer, filterGains, instantAt, localTime, mod, planAt, readableLayer, type Phase, type Plan } from '@light-tuner/core';
import { $, $$ } from './dom.ts';
import { apple, phone, phoneState } from './native.ts';
import { isOn, live, now, S, T, Tat, zone } from './state.ts';

const root = document.documentElement;
/** Minutes after midnight being previewed, or null for now. */
let preview: number | null = null;
let notice = '';
export const previewing = (): boolean => preview !== null;
let previewEnds = 0;
export const setPreview = (m: number | null): void => {
  preview = m; notice = ''; draw();
  clearTimeout(previewEnds);
  if (!phone) return;
  // The whole phone is previewing, so it goes back to now by itself after a minute.
  phone.preview(m === null ? 0 : shownInstant().getTime());
  if (m !== null) previewEnds = window.setTimeout(() => setPreview(null), 60_000);
};
/** Shows one short message in place of the usual sentence, until the next tap. */
export const say = (text: string): void => { notice = text; draw(); };

function shownInstant(): Date {
  const t = now();
  if (preview === null) return t;
  const today = localTime(t, zone()), at = instantAt(today, preview, zone());
  return at.getTime() >= t.getTime() - 60000 ? at : instantAt(addDays(today, 1), preview, zone());
}

const RING: Record<Phase, string> = { morning: '#ffc400', day: '#ffffff', late: '#ff6a2b', wind: '#c8342a', night: '#5e0b14' };
const pt = (r: number, m: number) => { const a = ((m - 720) / DAY) * 2 * Math.PI; return [160 + r * Math.sin(a), 160 - r * Math.cos(a)].map((v) => v.toFixed(2)).join(' '); };

function ring(p: Plan | null, x: number): void {
  const arc = (phase: Phase, from: number, length: number) => {
    if (length < 12) return '';
    const a = from + 5, b = from + length - 5;
    return `<path stroke="${RING[phase]}" d="M${pt(142, a)}A142 142 0 ${b - a > 720 ? 1 : 0} 1 ${pt(142, b)}"/>`;
  };
  if (!p) { $('#arcs').innerHTML = arc('wind', 0, 720) + arc('wind', 720, 720); return; }
  // When tomorrow's wake time differs from today's, show whichever end of the day is nearer to now.
  const extra = Math.max(0, p.end - DAY);
  const [lo, hi] = x < extra ? [0, DAY] : [extra, p.end];
  const start = localTime(p.wakeAt, zone()).minutes;
  const parts: [Phase, number, number][] = [['morning', 0, p.morningEnd], ['day', p.morningEnd, p.late ?? p.wind], ['late', p.late ?? p.wind, p.wind], ['wind', p.wind, p.bed], ['night', p.bed, p.end]];
  $('#arcs').innerHTML = parts.map(([n, a, b]) => { const from = Math.max(a, lo), to = Math.min(b, hi); return arc(n, start + from, to - from); }).join('');
}

function words(phase: Phase, p: Plan | null, x: number, at: Date, cut: number): [string, string] {
  if (!p) return ['Warm light all day', 'Always on is set. You can change it in Settings.'];
  const when = (m: number) => Tat(new Date(p.wakeAt.getTime() + m * 60000));
  const less = cut >= 10 ? ` This tint cuts body-clock light by ${cut >= 95 ? 'over 90' : `about ${cut}`}% (estimate).` : '';
  switch (phase) {
    case 'morning': {
      const up = p.sun?.kind === 'normal' ? at >= p.sun.sunrise && at < p.sun.sunset : p.sun?.kind !== 'no sunrise';
      return ['Good morning', up ? 'True color now. A few minutes outside beats any screen.' : 'True color now. Step outside once the sun is up.'];
    }
    case 'day':
      if (x < p.easeStart) return [`True color until ${when(p.late ?? p.easeStart)}`, 'Then the light warms up slowly.'];
    // falls through: already easing toward wind-down
    case 'late': return ['The light is warming up', `Wind-down starts at ${when(p.wind)}.${less}`];
    // A see-through layer cannot make red-only light, so the Android app does not promise it.
    case 'wind': return ['Winding down', `${phone ? 'The deepest tint starts' : 'Red light takes over'} at ${when(p.bed)}.${less}`];
    case 'night': return [phone ? 'Dim and warm until morning' : 'Red light until morning', `True color is back at ${when(p.end)}.${less}`];
  }
}

const text = (q: string, v: string): void => { const e = $(q); if (e.textContent !== v) e.textContent = v; };

export function draw(): void {
  const at = shownInstant(), s = live(), z = zone(), on = isOn(), device = phoneState();
  const c = curveAt(at, s, z), always = s.mode === 'always', p = planAt(at, s, z), x = (at.getTime() - p.wakeAt.getTime()) / 60000;
  const colour = filterGains(c.warmKelvin, c.red), m = brightnessToMultiplier(c.brightness);
  // In the Android app the phone's own layer tints this page too, so the page adds nothing.
  const layer = device && (device.phoneColors ? dimLayer(c.brightness) : readableLayer(colour, m, 0.8, device.warmer ? 3 : 7));
  const tint = on && !device ? colour.map((v) => v * m) : [1, 1, 1];
  root.dataset['phase'] = c.phase; // also when off, so the page never turns bright at night
  $('#app').classList.toggle('off', !on);
  // The night light mixes its own colour, so the page tint steps aside for it.
  const css = (v: number[]) => `rgb(${v.map((n) => Math.round(n * 255)).join(',')})`;
  $('#tint').style.backgroundColor = $('#lamp').hidden ? css(tint) : '#fff';

  const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
  const rgb = [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16) / 255);
  $<HTMLMetaElement>('meta[name=theme-color]').content = $('#lamp').hidden ? css(rgb.map((v, i) => v * tint[i]!)) : '#000';

  const sky = ($('#lamp').hidden ? rgb.map((v) => Math.round(v * 255)) : [0, 0, 0]) as [number, number, number];
  phone?.theme(...sky);
  apple?.post({ theme: sky });

  ring(always ? null : p, x);
  const minute = localTime(at, z).minutes, knob = $('#knob');
  knob.setAttribute('transform', `translate(${pt(142, minute)})`);
  knob.setAttribute('aria-valuenow', String(Math.round(minute)));
  knob.setAttribute('aria-valuetext', T(minute));
  $('#sw').setAttribute('aria-checked', String(on));
  text('#sw b', on ? 'On' : 'Off');
  text('#sw span', on ? 'Tap to turn off' : 'Tap to turn on');
  text('#clock', preview === null ? `Now ${T(Math.floor(minute))}. Drag the ring to look ahead.` : `Preview ${T(minute)}`);
  $('#back').hidden = preview === null;

  const cut = Math.round((100 - bodyClockScore(layer ? layer.white : colour)) / 5) * 5;
  const [head, line] = on ? words(c.phase, always ? null : p, x, at, cut) : ['Light Tuner is off', 'You are seeing true color. Tap the circle to follow your day again.'];
  text('#h', head);
  text('#p', notice || (device?.paused ? 'Paused for a minute. The tint comes back by itself.' : line));

  const t = localTime(now(), z);
  text('#sunNote', S.sunDay === `${t.year}-${t.month}-${t.day}` ? 'Done today' : 'Morning light');
  for (const e of $$('[data-time]')) {
    const k = e.dataset['time'];
    e.textContent = Tat(new Date(p.wakeAt.getTime() + (k === 'wind' ? p.wind : k === 'bed' ? p.bed : p.end) * 60000));
  }
}

export function wireRing(): void {
  const svg = $<SVGSVGElement>('.dial svg');
  let drag = false;
  const move = (e: PointerEvent) => {
    const b = svg.getBoundingClientRect(), a = Math.atan2(e.clientX - b.left - b.width / 2, -(e.clientY - b.top - b.height / 2));
    setPreview(mod(Math.round(((a / (2 * Math.PI)) * DAY + 720) / 5) * 5, DAY));
  };
  for (const target of [$<SVGElement>('.hit'), $<SVGElement>('#knob')]) {
    target.addEventListener('pointerdown', (e) => { drag = true; try { target.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } move(e); e.preventDefault(); });
    target.addEventListener('pointermove', (e) => { if (drag) move(e); });
    for (const n of ['pointerup', 'pointercancel']) target.addEventListener(n, () => { drag = false; });
  }
  $<SVGElement>('#knob').addEventListener('keydown', (e) => {
    const step = { ArrowRight: 15, ArrowUp: 15, ArrowLeft: -15, ArrowDown: -15 }[e.key];
    if (step) { setPreview(mod((preview ?? Math.floor(localTime(now(), zone()).minutes)) + step, DAY)); e.preventDefault(); }
    if (e.key === 'Escape') setPreview(null);
  });
  $('#back').onclick = () => setPreview(null);
  setInterval(() => { if (preview === null && !drag) draw(); }, 5000);
}
