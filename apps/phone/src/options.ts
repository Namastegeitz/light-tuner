/** The Settings panel and the three first-run questions. */
import { CITIES, clearTonight, placeForZip, planAt, searchCities, setTonight, tonight, type Mode, type Place } from '@light-tuner/core';
import { $, $$, el, press } from './dom.ts';
import { apple, phone } from './native.ts';
import { whenOpened } from './panels.ts';
import { draw, setPreview } from './screen.ts';
import { freshState, live, now, S, save, T, Tat, zone, type Phone } from './state.ts';

const input = (q: string) => $<HTMLInputElement>(q);
const FADES = [1, 5, 15, 30, 60, 90, 120, 180, 240];
const two = (n: number) => String(n).padStart(2, '0');
const toField = (m: number) => `${two(Math.floor(m / 60))}:${two(m % 60)}`;
const fromField = (v: string): number | null => { const m = /^(\d{1,2}):(\d{2})/.exec(v); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const fadeWords = (m: number) => (m < 60 ? `${m} min` : m === 60 ? '1 hour' : `${m / 60} hours`);

let justTonight = false;

export function renderSettings(): void {
  const s = S.settings, t = tonight(now(), s, zone());
  const shown = justTonight ? t : s;
  const set = (q: string, v: string) => { const e = input(q); if (document.activeElement !== e && e.value !== v) e.value = v; };
  set('#iW', toField(shown.wake));
  set('#iB', toField(shown.bed));
  $('#dimLabel').textContent = phone ? 'Evening dimming' : 'Evening dimming on this page';
  $('#lB').textContent = justTonight ? 'Tonight I go to bed at' : 'I go to bed at';
  $('#lW').textContent = justTonight ? 'Then I wake up at' : 'I wake up at';
  press($('#when'), $(`#when [data-w=${justTonight ? 'tonight' : 'every'}]`));
  $('#undoTonight').hidden = !t.changed;
  $('#undoTonight').textContent = `Tonight is ${T(t.bed)} to ${T(t.wake)}. Use my everyday times`;
  $<HTMLSelectElement>('#iM').value = s.mode;
  $('#bedTimes').hidden = s.mode !== 'bedtime';
  $('#custom').hidden = s.mode !== 'custom';
  set('#iS', toField(s.customStart));
  set('#iE', toField(s.customEnd));
  set('#iK', String(s.warmth));
  set('#iD', String(s.dimming));
  set('#iF', String(Math.max(0, FADES.findIndex((f) => f >= s.fade))));
  input('#iX').checked = s.deepDim;
  $('#oK').textContent = s.warmth === 0 ? 'Standard' : s.warmth > 0 ? 'Warmer' : 'Softer';
  $('#oD').textContent = s.dimming ? `${s.dimming}%` : 'Off';
  $('#oF').textContent = fadeWords(s.fade);

  const place = live().place, sun = planAt(now(), { ...live(), mode: 'bedtime' }, zone()).sun;
  $('#oC').textContent = place ? place.name : 'Not set';
  const moved = s.place !== null && place !== null && place.name !== s.place.name ? `Your phone is in a new time zone, so ${s.place.name} is on hold. ` : '';
  $('#sunLine').textContent = moved + (
    sun?.kind === 'normal' ? `Sunrise ${Tat(sun.sunrise)}, sunset ${Tat(sun.sunset)} today.`
      : sun?.kind === 'no sunrise' ? 'The sun does not rise here today.'
        : sun?.kind === 'no sunset' ? 'The sun does not set here today.'
          : 'Pick a city to use sunset.');
}

const changed = () => { save(); draw(); renderSettings(); };

function offer(places: Place[], none: string): void {
  $('#found').replaceChildren(
    ...places.map((p) => {
      const b = el('button', { type: 'button' }, p.name);
      b.onclick = () => { S.settings.place = p; input('#iC').value = ''; $('#found').replaceChildren(); changed(); };
      return b;
    }),
    ...(places.length || !none ? [] : [el('p', { class: 'fine left' }, none)]),
  );
}

export function wireSettings(): void {
  whenOpened('set', () => { justTonight = false; input('#iC').value = ''; $('#found').replaceChildren(); renderSettings(); });
  for (const b of $$('#when button')) b.onclick = () => { justTonight = b.dataset['w'] === 'tonight'; renderSettings(); };

  const time = (q: string, put: (m: number) => void) => {
    input(q).onchange = () => { const m = fromField(input(q).value); if (m !== null) put(m); changed(); };
    input(q).onblur = () => renderSettings();
  };
  for (const [q, k] of [['#iW', 'wake'], ['#iB', 'bed']] as const) {
    time(q, (m) => { S.settings = justTonight ? setTonight(now(), S.settings, zone(), { [k]: m }) : { ...S.settings, [k]: m }; });
  }
  time('#iS', (m) => { S.settings.customStart = m; });
  time('#iE', (m) => { S.settings.customEnd = m; });
  $('#undoTonight').onclick = () => { S.settings = clearTonight(now(), S.settings, zone()); changed(); };
  $<HTMLSelectElement>('#iM').onchange = (e) => { S.settings.mode = (e.target as HTMLSelectElement).value as Mode; changed(); };
  input('#iK').oninput = () => { S.settings.warmth = Number(input('#iK').value); changed(); };
  input('#iD').oninput = () => { S.settings.dimming = Number(input('#iD').value); changed(); };
  input('#iF').oninput = () => { S.settings.fade = FADES[Number(input('#iF').value)]!; changed(); };
  input('#iX').onchange = () => { S.settings.deepDim = input('#iX').checked; changed(); };
  input('#iC').oninput = () => {
    const v = input('#iC').value.trim();
    if (/^\d/.test(v)) {
      const p = placeForZip(v, zone());
      offer(p ? [p] : [], v.length >= 5 ? 'That ZIP is not in the list. Try the nearest city.' : '');
    } else {
      offer(searchCities(v, 6), v.length >= 3 ? `No match in the ${CITIES.length} cities saved here. Try a bigger city nearby, or a US ZIP.` : '');
    }
  };
  $('#reset').onclick = () => { Object.assign(S, freshState(), { ready: true }); justTonight = false; setPreview(null); changed(); };
}

/** When do you wake, when do you go to bed, which phone. Then straight to the main screen. */
export function firstRun(): void {
  if (S.ready) return;
  let step = 0;
  const panel = $('#first');
  const ask = () => {
    const isTime = step < 2;
    $('#firstN').textContent = `${step + 1} of ${apple ? 2 : 3}`;
    $('#firstH').textContent = ['When do you wake up?', 'When do you go to bed?', phone ? 'Tint your whole phone?' : 'Which phone is this?'][step]!;
    $('#firstF').textContent = ['Your usual time is fine. If it varies, you can change any single night later.', 'Wind-down starts 3 hours before this.', phone ? 'Your phone opens a settings page. Switch on Light Tuner there, then come back.' : 'Each phone is set up a little differently.'][step]!;
    $('#firstT').hidden = $('#firstGo').hidden = !isTime;
    $('#firstOs').hidden = isTime || phone !== null;
    $('#firstAllow').hidden = isTime || phone === null;
    $('#firstBack').hidden = step === 0;
    if (isTime) input('#firstT').value = toField(step === 0 ? S.settings.wake : S.settings.bed);
    $('#firstH').focus({ preventScroll: true });
  };
  const keep = () => { const m = fromField(input('#firstT').value); if (m !== null && step < 2) S.settings[step === 0 ? 'wake' : 'bed'] = m; };
  // The iPhone app already knows which phone it is on.
  $('#firstGo').onclick = () => { keep(); step++; if (apple && step === 2) { S.os = 'ios'; finish(); } else ask(); };
  $('#firstBack').onclick = () => { keep(); step--; ask(); };
  function finish(): void {
    S.ready = true; S.on = true; save();
    panel.hidden = true; $('#app').inert = false; draw(); $('#sw').focus({ preventScroll: true });
  }
  for (const b of $$('#firstOs button')) b.onclick = () => { S.os = b.dataset['os'] as Phone; finish(); };
  $('#allowYes').onclick = () => { S.os = 'and'; finish(); phone?.setOn(true); };
  $('#allowLater').onclick = () => { S.os = 'and'; finish(); };
  panel.hidden = false;
  $('#app').inert = true;
  ask();
}
