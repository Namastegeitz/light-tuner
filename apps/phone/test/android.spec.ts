import { expect, test, type Page } from '@playwright/test';
import { brightnessToMultiplier, curveAt, DEFAULTS, dimLayer, filterGains, luminance, readableLayer } from '@light-tuner/core';
import { labels, PHASES } from './helpers.ts';

interface Fake { on: boolean; allowed: boolean; phoneColors: boolean; warmer: boolean; dimTorch: boolean; notes: boolean; remindWind: boolean; saved: string; calls: [string, ...unknown[]][] }
declare global { interface Window { fake: Fake; lightTunerChanged?: () => void; lightTunerBack?: () => boolean } }

/** Opens the page the way the Android app does, with a stand-in for the phone that records what it is asked. */
async function openInApp(page: Page, time: string, fake: Partial<Fake> = {}, saved: unknown = { ready: true, os: 'and' }): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date(`2026-12-10T${time}:00-05:00`) });
  await page.addInitScript(([f, s]) => {
    const fake: Fake = { on: true, allowed: true, phoneColors: false, warmer: false, dimTorch: true, notes: true, remindWind: false, saved: JSON.stringify(s), calls: [], ...f };
    window.fake = fake;
    const log = (name: string) => (...a: unknown[]) => { fake.calls.push([name, ...a]); };
    Object.assign(window, { LightTunerPhone: {
      state: () => JSON.stringify({ on: fake.on, paused: false, allowed: fake.allowed, notes: fake.notes, canAddTile: true, dimTorch: fake.dimTorch, phoneColors: fake.phoneColors, warmer: fake.warmer, remindWind: fake.remindWind, remindBreak: false }),
      load: () => fake.saved, save: (j: string) => { fake.saved = j; }, setOn: log('setOn'), preview: log('preview'),
      setOption: (n: string, v: boolean) => { fake.calls.push(['setOption', n, v]); Object.assign(fake, { [n]: v }); window.lightTunerChanged?.(); },
      openNightLight: log('openNightLight'), addTile: log('addTile'), torch: log('torch'), theme: log('theme'), panel: log('panel'), stage: log('stage'),
    } });
  }, [fake, saved] as const);
  await page.goto('/');
  await expect(page.locator('#h')).not.toBeEmpty();
  await page.clock.runFor(1500);
}
const calls = (page: Page, name: string) => page.evaluate((n) => window.fake.calls.filter((c) => c[0] === n).map((c) => c.slice(1)), name);

test('the switch shows the phone’s real state, not the last tap', async ({ page }) => {
  await openInApp(page, '21:30', { on: false });
  await expect(page.locator('#sw')).toHaveAttribute('aria-checked', 'false');
  await page.locator('#sw').click();
  expect(await calls(page, 'setOn')).toEqual([[true]]);
  await expect(page.locator('#sw'), 'still off until the phone says otherwise').toHaveAttribute('aria-checked', 'false');
  await page.evaluate(() => { window.fake.on = true; window.lightTunerChanged!(); });
  await expect(page.locator('#sw')).toHaveAttribute('aria-checked', 'true');
  await page.evaluate(() => { window.fake.on = false; window.lightTunerChanged!(); });
  await expect(page.locator('#sw'), 'turned off from the notification').toHaveAttribute('aria-checked', 'false');
});

test('the page never tints itself on top of the phone’s layer', async ({ page }) => {
  await openInApp(page, '01:30');
  expect(await page.locator('#tint').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(255, 255, 255)');
});

test('dragging the ring previews the whole phone, and letting go of the preview returns to now', async ({ page }) => {
  await openInApp(page, '12:00');
  await page.locator('#knob').focus();
  await page.keyboard.press('ArrowRight');
  const first = (await calls(page, 'preview')).at(-1)![0] as number;
  expect(first).toBeGreaterThan(Date.parse('2026-12-10T12:00:00-05:00'));
  expect(first).toBeLessThan(Date.parse('2026-12-10T13:00:00-05:00'));
  await page.clock.runFor(61_000);
  await expect(page.locator('#back'), 'the page goes back too').toBeHidden();
  expect((await calls(page, 'preview')).at(-1)![0]).toBe(0);
});

test('first run ends by asking for the one permission it needs', async ({ page }) => {
  await openInApp(page, '12:00', { on: false, allowed: false }, null);
  await page.locator('#firstGo').click();
  await page.locator('#firstGo').click();
  await expect(page.locator('#firstOs')).toBeHidden();
  await page.locator('#allowYes').click();
  expect(await calls(page, 'setOn')).toEqual([[true]]);
  expect(JSON.parse(await page.evaluate(() => window.fake.saved))).toMatchObject({ ready: true, os: 'and' });
});

test('the phone panel shows and changes the phone’s own options', async ({ page }) => {
  await openInApp(page, '20:30');
  await page.locator('[data-open=phone]').click();
  expect(await page.locator('#phone').innerText(), 'iPhone steps are hidden').not.toMatch(/iPhone|Apple|shortcuts/);
  await page.locator('#opt-remindWind').check();
  await page.locator('#opt-phoneColors').check();
  expect(await calls(page, 'setOption')).toEqual([['remindWind', true], ['phoneColors', true]]);
  await page.getByRole('button', { name: 'Open Night Light settings' }).click();
  await page.getByRole('button', { name: 'Add a Quick Settings button' }).click();
  await page.locator('#wrong').click();
  await page.getByRole('button', { name: 'Turn the tint off now' }).click();
  for (const c of ['openNightLight', 'addTile']) expect(await calls(page, c), c).toHaveLength(1);
  expect(await calls(page, 'setOn')).toEqual([[false]]);
  await page.screenshot({ path: '../../docs/screenshots/android-phone-panel.png', animations: 'disabled' });
});

test('the reading light appears only on phones that can dim it, and goes off when the panel closes', async ({ page }) => {
  await openInApp(page, '22:30');
  await page.locator('[data-open=lamp]').click();
  await page.locator('#lampTorch').check();
  expect(await calls(page, 'torch')).toContainEqual([true]);
  await page.locator('#lamp [data-close]').click();
  expect((await calls(page, 'torch')).at(-1)).toEqual([false]);
  await page.evaluate(() => { window.fake.dimTorch = false; });
  await page.locator('[data-open=lamp]').click();
  await expect(page.locator('#lampTorch')).toBeHidden();
});

test('Back closes a panel first, then leaves the app', async ({ page }) => {
  await openInApp(page, '12:00');
  expect(await page.evaluate(() => window.lightTunerBack!())).toBe(false);
  await page.locator('[data-open=set]').click();
  expect(await page.evaluate(() => window.lightTunerBack!())).toBe(true);
  await expect(page.locator('#set')).toBeHidden();
});

test('reports when Android is blocking reminders', async ({ page }) => {
  await openInApp(page, '12:00', { notes: false, remindWind: true });
  await page.locator('[data-open=phone]').click();
  await expect(page.locator('#phone')).toContainText('Notifications are off.');
});

/** The app's own page also sits under the layer, so check its text the way the eye sees it. */
for (const mode of ['clear text', 'warmer', 'Night Light'] as const) {
  test(`text stays readable under the phone’s layer: ${mode}`, async ({ page }) => {
    await openInApp(page, '00:00', { warmer: mode === 'warmer', phoneColors: mode === 'Night Light' });
    const place = { name: 'New York', lat: 40.71, lon: -74.01, timeZone: 'America/New_York' };
    let worst = { ratio: 99, where: '' };
    for (const time of [...Object.values(PHASES), '16:45', '20:15', '22:45', '23:30', '06:45']) {
      await page.clock.setFixedTime(new Date(`2026-12-10T${time}:00-05:00`));
      await page.evaluate(() => window.lightTunerChanged!());
      const c = curveAt(new Date(`2026-12-10T${time}:00-05:00`), { ...DEFAULTS, place }, 'America/New_York');
      const m = brightnessToMultiplier(c.brightness);
      const layer = mode === 'Night Light' ? dimLayer(c.brightness) : readableLayer(filterGains(c.warmKelvin, c.red), m, 0.8, mode === 'warmer' ? 3 : 7);
      const seen = (v: [number, number, number]) => luminance(v.map((x, i) => (x / 255) * (1 - layer.opacity) + layer.color[i]! * layer.opacity) as [number, number, number]) + 0.0005;
      for (const l of await labels(page)) {
        // The brief's contrast formula, which suits a dim screen in a dark room.
        const [a, b] = [seen(l.fg), seen(l.bg)], ratio = Math.max(a, b) / Math.min(a, b);
        if (ratio < worst.ratio) worst = { ratio, where: `${time} "${l.text}"` };
      }
    }
    // "Warmer" trades contrast for colour, and its label says so.
    expect(worst.ratio, `${worst.where} is ${worst.ratio.toFixed(2)}`).toBeGreaterThanOrEqual(mode === 'warmer' ? 3 : 4.5);
  });
}
