/** "Tint my whole phone": step-by-step guides with pictures, the undo list, and the extras below them. */
import { planAt } from '@light-tuner/core';
import { calendarFile } from './calendar.ts';
import { $, $$, el, press } from './dom.ts';
import { GUIDES, SHORTCUTS, UNDO, type Guide, type Step } from './guides.ts';
import { apple, phone, phoneState, type PhoneState } from './native.ts';
import { whenOpened } from './panels.ts';
import { draw, say } from './screen.ts';
import { live, now, S, save, zone, type Phone } from './state.ts';

interface InstallEvent extends Event { prompt(): Promise<void> }
let installer: InstallEvent | null = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** Splits "from {wind} to {wake}" so each time is a live element that follows the settings. */
const withTimes = (text: string): (Node | string)[] =>
  text.split(/(\{\w+\})/).filter(Boolean).map((t) => (t.startsWith('{') ? el('b', { 'data-time': t.slice(1, -1) }) : t));

const SPOKEN: Record<string, string> = { on: 'on', off: 'off', tick: 'chosen', plain: '', full: 'all the way up', red: 'red' };

function picture(step: Step): HTMLElement {
  const label = step.rows
    .map(([name, shows]) => (shows.startsWith('=') ? `${name}: ${shows.slice(1)}` : `${name} ${SPOKEN[shows]}`.trim()))
    .join(', ').replace(/\{\w+\}/g, 'your time');
  return el('div', { class: 'pic', role: 'img', 'aria-label': `It should look like this. ${step.title}: ${label}` },
    el('div', { class: 'pic-title' }, step.title),
    ...step.rows.map(([name, shows]) => el('div', { class: 'pic-row' }, el('span', {}, name),
      shows.startsWith('=') ? el('span', { class: 'val' }, ...withTimes(shows.slice(1))) : el('i', { class: `is-${shows}` }))));
}

const list = (steps: Step[]) => el('ol', { class: 'steps' },
  ...steps.map((s) => el('li', {}, el('div', { class: 'stack' }, el('span', {}, ...withTimes(s.text)), picture(s)))));

const guide = (g: Guide) => el('div', { class: 'stack' },
  el('h3', { class: 'sub' }, g.heading),
  g.intro ? el('p', {}, g.intro) : null,
  list(g.steps),
  g.tip ? el('p', { class: 'fix' }, el('b', {}, g.tip[0]), ` ${g.tip[1]}`) : null);

function reminder(): HTMLElement {
  if (apple) {
    const box = el('input', { type: 'checkbox', id: 'remindIos' }) as HTMLInputElement;
    box.checked = apple.reminders;
    box.onchange = () => apple?.post({ reminders: box.checked });
    return el('div', { class: 'stack' }, el('h3', { class: 'sub' }, 'Remind me to wind down'),
      el('label', { class: 'field', for: box.id }, el('span', {}, 'A quiet notification each evening', el('small', {}, 'It follows your bedtime, including one-night changes.')), box));
  }
  const button = el('button', { class: 'setup', type: 'button' }, 'Add a nightly reminder to my calendar');
  button.onclick = () => {
    const p = planAt(now(), live(), zone());
    const file = calendarFile(new Date(p.wakeAt.getTime() + p.wind * 60000), zone(), now());
    const url = URL.createObjectURL(new Blob([file], { type: 'text/calendar' }));
    el('a', { href: url, download: 'light-tuner-wind-down.ics' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  return el('div', { class: 'stack' }, el('h3', { class: 'sub' }, 'Remind me to wind down'),
    el('p', {}, 'This page cannot remind you once it is closed, but your calendar can. The reminder repeats every day at ', el('b', { 'data-time': 'wind' }),
      '. If your bedtime moves, delete it and add a new one. For eye breaks, use your phone’s own timer.'),
    button);
}

function homeScreen(os: Phone): HTMLElement {
  const box = el('div', { class: 'stack' }, el('h3', { class: 'sub' }, 'Keep Light Tuner on your home screen'));
  if (installer) {
    const b = el('button', { class: 'setup', type: 'button' }, 'Add to my home screen');
    b.onclick = () => { void installer?.prompt(); installer = null; };
    box.append(b);
  } else {
    box.append(list(os === 'ios' ? [
      { text: 'In Safari, tap the Share button, the square with an arrow.', title: 'Safari', rows: [['Share', 'plain']] },
      { text: 'Scroll down and tap Add to Home Screen, then Add.', title: 'Share', rows: [['Add to Home Screen', 'tick']] },
    ] : [
      { text: 'In Chrome, tap the three dots at the top right.', title: 'Chrome', rows: [['Menu', 'plain']] },
      { text: 'Tap Add to Home screen, then Install.', title: 'Menu', rows: [['Add to Home screen', 'tick']] },
    ]));
  }
  box.append(el('p', { class: 'fine left' }, 'After the first visit it opens without internet.'));
  return box;
}

/** A labelled on/off box that shows what the phone has saved. */
function option(name: keyof PhoneState, title: string, about: string, on: boolean): HTMLElement {
  const box = el('input', { type: 'checkbox', id: `opt-${name}` }) as HTMLInputElement;
  box.checked = on;
  box.onchange = () => phone?.setOption(name, box.checked);
  return el('label', { class: 'field', for: box.id }, el('span', {}, title, el('small', {}, about)), box);
}
const action = (label: string, run: () => void): HTMLElement => { const b = el('button', { class: 'setup', type: 'button' }, label); b.onclick = run; return b; };

/** In the Android app this panel holds the phone's own controls, because the app can tint the screen itself. */
function renderPhone(s: PhoneState): void {
  $('#os').hidden = $('#linkBox').hidden = true;
  $('#more').replaceChildren();
  $('#guide').replaceChildren(
    s.allowed
      ? el('p', { class: 'fix' }, el('b', {}, s.on ? 'Your whole phone is tinted.' : 'Ready.'), s.on ? ' It follows your day by itself.' : ' Tap the circle on the main screen to start.')
      : el('div', { class: 'stack' }, el('p', { class: 'fix' }, el('b', {}, 'One step left.'), ' Your phone opens a settings page. Switch on Light Tuner there, then come back.'), action('Open that page', () => phone?.setOn(true))),
    el('div', {},
      option('warmer', 'Warmer, but text is harder to read', 'Off keeps text clear.', s.warmer),
      option('phoneColors', 'Let my phone’s Night Light do the color', 'The warmest look with clear text. Light Tuner then only dims.', s.phoneColors),
      option('remindWind', 'Remind me to wind down', 'One quiet notification, 3 hours before bed.', s.remindWind),
      option('remindBreak', 'Remind me to rest my eyes', 'Every 20 minutes of screen time, while the tint is on.', s.remindBreak)),
    ...(s.phoneColors ? [guide(GUIDES.and[1]!), action('Open Night Light settings', () => phone?.openNightLight())] : []),
    ...(!s.notes && (s.remindWind || s.remindBreak) ? [el('p', { class: 'fix' }, el('b', {}, 'Notifications are off.'), ' Reminders cannot show until you allow them in your phone’s settings for Light Tuner.')] : []),
    ...(s.canAddTile ? [action('Add a Quick Settings button', () => phone?.addTile())] : []),
    el('p', { class: 'fine left' }, 'Taking a screenshot, or a password app ignores your taps? Open the notification and choose Pause 1 minute.'),
  );
  $('#undo').replaceChildren(el('h3', { class: 'sub' }, 'Put my screen back'), action('Turn the tint off now', () => phone?.setOn(false)), el('p', {}, 'Still not right? Work down this list.'), list(UNDO.and));
}

/** What only the iPhone app adds: widgets, a Control Center button and Siri. */
const appleExtras = (): HTMLElement => el('div', { class: 'stack' }, el('h3', { class: 'sub' }, 'More ways to reach it'),
  el('ul', { class: 'steps' },
    el('li', {}, 'Add the Light Tuner widget to your Home Screen or Lock Screen. It counts down to wind-down.'),
    el('li', {}, 'Add the Night light button to Control Center.'),
    el('li', {}, 'Ask Siri: “Light Tuner night light”.')));

export function renderSetup(): void {
  const device = phoneState();
  if (device) { renderPhone(device); draw(); return; }
  const os = S.os;
  press($('#os'), $(`#os [data-os=${os}]`));
  $('#os').hidden = apple !== null;
  $('#guide').replaceChildren(...GUIDES[os].map(guide), ...(os === 'ios' ? [guide(SHORTCUTS)] : []));
  $('#linkBox').hidden = os !== 'ios';
  $<HTMLInputElement>('#iL').checked = S.linked;
  $('#undo').replaceChildren(el('h3', { class: 'sub' }, 'Put my screen back'), el('p', {}, 'Work down the list and stop when your screen looks right.'), list(UNDO[os]));
  $('#more').replaceChildren(reminder(), ...(standalone() || apple ? [] : [homeScreen(os)]), ...(apple ? [appleExtras()] : []));
  draw();
}

/** Opens Apple's Shortcuts app, which runs the shortcut and comes back here. */
export function shortcutLink(which: 'On' | 'Off', page: string, fromHomeScreen: boolean): string {
  let url = `shortcuts://x-callback-url/run-shortcut?name=${encodeURIComponent(`Light Tuner ${which}`)}`;
  // From the home screen, a return link would open Safari instead of this app, so the user taps back instead.
  if (!fromHomeScreen) for (const k of ['success', 'cancel', 'error']) url += `&x-${k}=${encodeURIComponent(`${page}#shortcut-${k}`)}`;
  return url;
}
export const runShortcut = (which: 'On' | 'Off'): void => { location.href = shortcutLink(which, location.href.split(/[?#]/)[0]!, standalone()); };

/** Reads how the shortcut went when Apple sends the user back. */
function landed(): void {
  const how = /^#shortcut-(success|cancel|error)/.exec(location.hash)?.[1];
  if (!how) return;
  history.replaceState(null, '', location.pathname);
  if (how === 'error') say('The shortcut did not run. Check both names in “Tint my whole phone”.');
  if (how === 'cancel') say('The shortcut was stopped, so your screen did not change.');
}

export function wireSetup(): void {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installer = e as InstallEvent; });
  whenOpened('phone', () => { $('#undo').hidden = true; $('#wrong').setAttribute('aria-expanded', 'false'); renderSetup(); });
  for (const b of $$('#os button')) b.onclick = () => { S.os = b.dataset['os'] as Phone; save(); renderSetup(); };
  $('#wrong').onclick = () => {
    const show = $('#undo').hidden;
    $('#undo').hidden = !show;
    $('#wrong').setAttribute('aria-expanded', String(show));
    if (show) $('#undo').scrollIntoView({ block: 'start' });
  };
  $('#runOn').onclick = () => runShortcut('On');
  $('#runOff').onclick = () => runShortcut('Off');
  $<HTMLInputElement>('#iL').onchange = (e) => { S.linked = (e.target as HTMLInputElement).checked; save(); };
  addEventListener('hashchange', landed);
  landed();
}
