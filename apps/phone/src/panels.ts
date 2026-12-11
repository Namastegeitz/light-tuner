/** The four buttons: outdoor timer, eye rest, breathing and night light. Also opening and closing panels. */
import { kelvinToRgb, lerp, localTime } from '@light-tuner/core';
import { $, $$, press } from './dom.ts';
import { apple, phone, phoneState } from './native.ts';
import { draw } from './screen.ts';
import { now, S, save, zone } from './state.ts';

let last: HTMLElement | null = null;
let lock: WakeLockSentinel | null = null;
let halt: (() => void) | null = null;
const stop = () => { halt?.(); halt = null; };

async function keepAwake(): Promise<void> {
  if (phone) { phone.stage(true, !$('#lamp').hidden); return; }
  if (apple) { apple.post({ stage: true }); return; }
  try { lock = await navigator.wakeLock.request('screen'); if (!halt) { await lock.release(); lock = null; } } catch { /* not supported or battery saver: the timer still runs */ }
}

/** Calls `tick` with the seconds passed until `sec`. Uses the real clock, so a locked phone does not slow it down. */
function run(sec: number, tick: (s: number) => void, end: () => void): void {
  stop();
  const t0 = Date.now();
  let dead = false;
  void keepAwake();
  const frame = () => {
    if (dead) return;
    const s = (Date.now() - t0) / 1000;
    if (s >= sec) { stop(); tick(sec); end(); return; }
    tick(s);
  };
  const loop = () => { if (dead) return; frame(); if (!dead) requestAnimationFrame(loop); };
  const timer = setInterval(() => { if (document.hidden) frame(); }, 1000);
  const back = () => { if (!document.hidden && !lock) void keepAwake(); };
  document.addEventListener('visibilitychange', back);
  halt = () => { dead = true; clearInterval(timer); document.removeEventListener('visibilitychange', back); void lock?.release().catch(() => {}); lock = null; phone?.stage(false, false); apple?.post({ stage: false }); };
  requestAnimationFrame(loop);
}

const mmss = (s: number) => { const n = Math.max(0, Math.ceil(s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
const text = (q: string, v: string) => { const e = $(q); if (e.textContent !== v) e.textContent = v; };

/* Go outside */
let sunMinutes = 10;
const sunHeight = (p: number) => $('#sunDisc').setAttribute('cy', String(lerp(270, 92, p)));
function sunReset(): void { stop(); text('#sunT', mmss(sunMinutes * 60)); text('#sunC', 'Pick your sky, then step out'); text('#sunGo', 'Start'); $('#sunChips').hidden = false; sunHeight(0); }

/* Rest my eyes */
function eyeRun(): void {
  const cues = ['Look at the farthest thing you can see', 'Let your view go wide, edge to edge', 'Blink slowly, all the way closed'];
  run(20, (s) => {
    text('#eyeT', String(Math.ceil(20 - s)));
    text('#eyeC', cues[Math.min(2, Math.floor(s / 7))]!);
    const w = (s / 20) * 205;
    $('#wide').setAttribute('x', String(200 - w));
    $('#wide').setAttribute('width', String(2 * w));
  }, () => text('#eyeC', 'Done. Back to it when you are ready.'));
}

/* Breathe */
let airMinutes = 5;
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const ease = (p: number) => 0.5 - Math.cos(Math.PI * p) / 2;
const orb = (v: number) => { $('#orb').style.transform = `scale(${calm.matches ? 0.8 : v})`; };
function airReset(): void {
  stop();
  text('#airT', mmss(airMinutes * 60)); text('#airC', 'Two breaths in through the nose, one long breath out'); text('#airGo', 'Start');
  $('#airChips').hidden = $('#airPace').hidden = false;
  for (const b of $$('#airPace button')) b.setAttribute('aria-pressed', String(Number(b.dataset['p']) === S.pace));
  orb(0.42);
}
function airRun(): void {
  text('#airGo', 'Stop');
  $('#airChips').hidden = $('#airPace').hidden = true;
  const [breathIn, more, out] = [3 * S.pace, 1.2 * S.pace, 6.8 * S.pace] as [number, number, number];
  run(airMinutes * 60, (s) => {
    text('#airT', mmss(airMinutes * 60 - s));
    const x = s % (breathIn + more + out);
    if (x < breathIn) { text('#airC', 'Breathe in'); orb(lerp(0.42, 0.84, ease(x / breathIn))); }
    else if (x < breathIn + more) { text('#airC', 'A little more'); orb(lerp(0.84, 1, ease((x - breathIn) / more))); }
    else { text('#airC', 'Long breath out'); orb(lerp(1, 0.42, ease((x - breathIn - more) / out))); }
  }, () => { text('#airC', 'Done. Breathe normally.'); text('#airGo', 'Start again'); $('#airChips').hidden = $('#airPace').hidden = false; orb(0.42); });
}

/* Night light */
let lampMinutes = 20, lampRed = false;
let hideTimer: ReturnType<typeof setTimeout> | undefined;
function showButtons(): void {
  $('#lamp').classList.remove('quiet');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => $('#lamp').classList.add('quiet'), 6000);
}
function lampRun(): void {
  showButtons();
  const torch = $<HTMLInputElement>('#lampTorch');
  torch.closest('label')!.hidden = (phoneState()?.dimTorch ?? apple?.torch) !== true;
  torch.onchange = () => { phone?.torch(torch.checked); apple?.post({ torch: torch.checked }); };
  const amber = kelvinToRgb(1900), total = lampMinutes * 60;
  run(total, (s) => {
    const p = s / total, b = Math.pow(1 - p, 1.2), red = lampRed ? 1 : Math.min(1, p * 1.6);
    $('#glow').style.background = `rgb(${[b, lerp(amber[1], 0, red) * b, 0].map((v) => Math.round(v * 255)).join(',')})`;
    text('#lampC', `${mmss(total - s)} until dark`);
  }, () => { $('#glow').style.background = '#000'; text('#lampC', 'Good night'); torch.checked = false; phone?.torch(false); apple?.post({ torch: false }); });
}

const onOpen: Record<string, () => void> = { sun: sunReset, eye: eyeRun, air: airReset, lamp: lampRun };
export const whenOpened = (id: string, fn: () => void): void => { onOpen[id] = fn; };

export function open(id: string): void {
  last = document.activeElement as HTMLElement | null;
  const panel = $(`#${id}`);
  panel.hidden = false;
  $('#app').inert = true;
  panel.scrollTop = 0;
  panel.querySelector<HTMLElement>('[data-close]')?.focus({ preventScroll: true });
  if (id === 'lamp' && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  onOpen[id]?.();
  phone?.panel(true);
  draw();
}

export function close(): void {
  stop();
  $<HTMLInputElement>('#lampTorch').checked = false;
  phone?.torch(false);
  apple?.post({ torch: false });
  phone?.panel(false);
  clearTimeout(hideTimer);
  for (const p of $$('.panel')) p.hidden = true;
  $('#app').inert = false;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  draw();
  last?.focus({ preventScroll: true });
}

const chosen = (e: Event) => (e.target as Element).closest<HTMLButtonElement>('button');

export function wirePanels(): void {
  for (const b of $$('[data-open]')) b.onclick = () => open(b.dataset['open']!);
  for (const b of $$('[data-close]')) b.onclick = close;
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#first').hidden && $$('.panel').some((p) => !p.hidden)) close(); });

  $('#sunChips').onclick = (e) => { const b = chosen(e); if (b) { sunMinutes = Number(b.dataset['m']); press($('#sunChips'), b); sunReset(); } };
  $('#sunGo').onclick = () => {
    if ($('#sunGo').textContent === 'Stop') { sunReset(); return; }
    text('#sunGo', 'Stop'); $('#sunChips').hidden = true; text('#sunC', 'Enjoy the light. Phone down is fine.');
    run(sunMinutes * 60, (s) => { text('#sunT', mmss(sunMinutes * 60 - s)); sunHeight(s / (sunMinutes * 60)); }, () => {
      const t = localTime(now(), zone());
      S.sunDay = `${t.year}-${t.month}-${t.day}`; save();
      text('#sunC', 'Done for today. Nice work.'); text('#sunGo', 'Start again');
    });
  };
  $('#eyeGo').onclick = eyeRun;
  $('#airChips').onclick = (e) => { const b = chosen(e); if (b) { airMinutes = Number(b.dataset['m']); press($('#airChips'), b); airReset(); } };
  $('#airPace').onclick = (e) => { const b = chosen(e); if (b) { S.pace = Number(b.dataset['p']); save(); airReset(); } };
  $('#airGo').onclick = () => { if ($('#airGo').textContent === 'Stop') airReset(); else airRun(); };
  $('#lamp').addEventListener('pointerdown', showButtons);
  $('#lamp').addEventListener('focusin', showButtons);
  $('#lampCol').onclick = (e) => { const b = chosen(e); if (b) { lampRed = b.dataset['c'] === 'red'; press($('#lampCol'), b); lampRun(); } };
  $('#lampChips').onclick = (e) => { const b = chosen(e); if (b) { lampMinutes = Number(b.dataset['m']); press($('#lampChips'), b); lampRun(); } };
}
