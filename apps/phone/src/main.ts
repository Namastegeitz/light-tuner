import { curveAt } from '@light-tuner/core';
import { $, $$ } from './dom.ts';
import { apple, listen, phone } from './native.ts';
import { firstRun, wireSettings } from './options.ts';
import { close, open, wirePanels } from './panels.ts';
import { wireScience } from './science.ts';
import { draw, say, wireRing } from './screen.ts';
import { renderSetup, runShortcut, wireSetup } from './setup.ts';
import { isOn, live, now, S, save, zone } from './state.ts';

$('#sw').onclick = () => {
  // The phone answers through `listen` below once the layer has really appeared or gone.
  if (phone) { say(''); phone.setOn(!isOn()); return; }
  S.on = !S.on;
  save();
  say('');
  // Daytime is true colour, so the red shortcut only runs once the evening has started.
  const phase = curveAt(now(), live(), zone()).phase;
  if (S.linked && S.os === 'ios' && (phase === 'wind' || phase === 'night')) runShortcut(S.on ? 'On' : 'Off');
};
wireRing();
wirePanels();
wireSetup();
wireSettings();
wireScience();
firstRun();
if (phone) $('.note').textContent = 'This tints your whole phone. You can also switch it from Quick Settings or the notification.';
listen(() => { draw(); if (!$('#phone').hidden) renderSetup(); }, () => {
  if (!$('#first').hidden || $$('.panel').every((p) => p.hidden)) return false;
  close();
  return true;
});
draw();
document.addEventListener('visibilitychange', () => { if (!document.hidden) draw(); });
addEventListener('pageshow', draw);

// The iPhone app can open a panel straight away, from Siri, a widget or Control Center.
if (apple) Object.assign(window, { lightTunerChanged: () => { if (!$('#phone').hidden) renderSetup(); }, lightTunerOpen: (id: string) => { if ($('#first').hidden) open(id); } });

if (!phone && !apple && 'serviceWorker' in navigator && import.meta.env.PROD) void navigator.serviceWorker.register('./sw.js').catch(() => {});
