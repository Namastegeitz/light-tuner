import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { brightnessToMultiplier, curveAt, DEFAULTS, filterGains, readableLayer } from '@light-tuner/core';

const OUT = '../../docs/store';
const NY = { name: 'New York', lat: 40.71, lon: -74.01, timeZone: 'America/New_York' };
const saved = (os: string) => ({ ready: true, os, settings: { ...DEFAULTS, dimming: os === 'and' ? 100 : 0, place: NY } });
const SHOTS = [['1-day', '12:00', null], ['2-evening', '21:30', null], ['3-night', '01:30', null], ['4-night-light', '22:30', 'lamp'], ['5-setup', '20:15', 'phone']] as const;

async function open(page: Page, os: 'ios' | 'and', time: string, panel: string | null): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date(`2026-12-10T${time}:00-05:00`) });
  await page.addInitScript(([os, s]) => {
    const json = JSON.stringify(s);
    if (os === 'ios') Object.assign(window, { LightTunerIOS: { saved: json, torch: true, reminders: true, post: () => {} } });
    else Object.assign(window, { LightTunerPhone: { state: () => JSON.stringify({ on: true, paused: false, allowed: true, notes: true, canAddTile: true, dimTorch: true, phoneColors: false, warmer: false, remindWind: true, remindBreak: false }), load: () => json, save() {}, setOn() {}, preview() {}, setOption() {}, openNightLight() {}, addTile() {}, torch() {}, theme() {}, panel() {}, stage() {} } });
  }, [os, saved(os)] as const);
  await page.goto('/');
  await expect(page.locator('#h')).not.toBeEmpty();
  if (panel) await page.locator(`[data-open=${panel}]`).click();
  await page.clock.runFor(panel === 'lamp' ? 2000 : 1500);
  if (os === 'and') {
    // On Android the phone's own layer covers everything, screenshots included, so draw it here too.
    const c = curveAt(new Date(`2026-12-10T${time}:00-05:00`), { ...DEFAULTS, place: NY }, 'America/New_York');
    const l = readableLayer(filterGains(c.warmKelvin, c.red), brightnessToMultiplier(c.brightness));
    await page.evaluate(([o, r, g, b]) => {
      const d = document.createElement('div');
      d.style.cssText = `position:fixed;inset:0;z-index:99999;pointer-events:none;background:rgb(${r},${g},${b});opacity:${o}`;
      document.body.append(d);
    }, [l.opacity, ...l.color.map((v) => Math.round(v * 255))]);
  }
}

// Google Play: 1080 x 2340 (ratio 2.17, under the 2.3 limit). App Store: the three current iPhone sizes.
const SIZES = [['google-play', 'and', 360, 780], ['app-store/6.9-inch', 'ios', 440, 956], ['app-store/6.5-inch', 'ios', 428, 926], ['app-store/6.3-inch', 'ios', 402, 874]] as const;
for (const [store, os, width, height] of SIZES) {
  test(`${store} screenshots`, async ({ browser }) => {
    mkdirSync(`${OUT}/${store}`, { recursive: true });
    for (const [name, time, panel] of SHOTS) {
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 3, hasTouch: true });
      await open(page, os, time, panel);
      await page.screenshot({ path: `${OUT}/${store}/${name}.jpg`, type: 'jpeg', quality: 92 });
      await page.close();
    }
  });
}

test('Google Play feature graphic, 1024 x 500', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
  await page.goto('/');
  const icon = await page.evaluate(async () => (await fetch('./icons/icon.svg')).text());
  await page.setContent(`<style>
    @font-face{font-family:A;src:url(${new URL('/fonts/atkinson-hyperlegible-next-latin-wght-normal.woff2', page.url())}) format('woff2');font-weight:200 800}
    body{margin:0;width:1024px;height:500px;display:flex;align-items:center;gap:56px;padding:0 72px;box-sizing:border-box;font-family:A,sans-serif;
      background:linear-gradient(90deg,#6fc3f5 0%,#ff9f70 45%,#351029 75%,#1a0406 100%);color:#fff1e6}
    .i{flex:none;width:300px;height:300px;filter:drop-shadow(0 8px 24px rgba(0,0,0,.3))}.i svg{width:100%;height:100%}
    h1{margin:0;font-size:84px;font-weight:800;line-height:1}p{margin:18px 0 0;font-size:34px;font-weight:600;line-height:1.25;max-width:520px}
  </style><div class="i">${icon}</div><div><h1>Light Tuner</h1><p>True color by day. Warm and dim by bedtime.</p></div>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${OUT}/google-play/feature-graphic.jpg`, type: 'jpeg', quality: 95 });
});
