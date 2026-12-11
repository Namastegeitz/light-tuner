import { curveAt } from '@light-tuner/core';
import { $ } from './dom.ts';
import { firstRun, wireSettings } from './options.ts';
import { wirePanels } from './panels.ts';
import { wireScience } from './science.ts';
import { draw, say, wireRing } from './screen.ts';
import { runShortcut, wireSetup } from './setup.ts';
import { live, now, S, save, zone } from './state.ts';

$('#sw').onclick = () => {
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
draw();
document.addEventListener('visibilitychange', () => { if (!document.hidden) draw(); });
addEventListener('pageshow', draw);

if ('serviceWorker' in navigator && import.meta.env.PROD) void navigator.serviceWorker.register('./sw.js').catch(() => {});
