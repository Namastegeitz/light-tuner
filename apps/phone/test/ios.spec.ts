import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

interface Host { saved: string; torch: boolean; reminders: boolean; sent: Record<string, unknown>[] }
declare global { interface Window { LightTunerIOS: Host & { post(m: Record<string, unknown>): void }; lightTunerOpen?: (id: string) => void; lightTunerChanged?: () => void } }

/** Opens the page the way the iPhone app does, with a stand-in for the Swift side that records every message. */
async function openInApp(page: Page, time: string, saved: unknown = { ready: true, os: 'ios' }, host: Partial<Host> = {}): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date(`2026-12-10T${time}:00-05:00`) });
  await page.addInitScript(([s, h]) => {
    const sent: Record<string, unknown>[] = [];
    window.LightTunerIOS = { saved: JSON.stringify(s), torch: true, reminders: false, ...h, sent, post: (m) => { sent.push(m); } };
  }, [saved, host] as const);
  await page.goto('/');
  await expect(page.locator('#h')).not.toBeEmpty();
}
const sent = (page: Page, key: string) => page.evaluate((k) => window.LightTunerIOS.sent.filter((m) => k in m).map((m) => m[k]), key);

test('saves through the app, so widgets and Siri see the same times', async ({ page }) => {
  await openInApp(page, '12:00');
  await page.locator('[data-open=set]').click();
  await page.locator('#iB').fill('22:30');
  await page.locator('#iB').dispatchEvent('change');
  const saves = (await sent(page, 'save')) as string[];
  expect(saves.length).toBeGreaterThan(0);
  expect(JSON.parse(saves.at(-1)!).settings.bed).toBe(1350);
  expect(await page.evaluate(() => localStorage.length), 'nothing kept in the web view').toBe(0);
});

test('first run asks two questions, because the app knows it is an iPhone', async ({ page }) => {
  await openInApp(page, '12:00', null);
  await expect(page.locator('#firstN')).toHaveText('1 of 2');
  await page.locator('#firstGo').click();
  await expect(page.locator('#firstN')).toHaveText('2 of 2');
  await page.locator('#firstGo').click();
  await expect(page.locator('#first')).toBeHidden();
  expect(JSON.parse(((await sent(page, 'save')) as string[]).at(-1)!)).toMatchObject({ ready: true, os: 'ios' });
});

test('the page keeps its own tint, which is the only tint an app can make on iPhone', async ({ page }) => {
  await openInApp(page, '23:30');
  expect(await page.locator('#tint').evaluate((e) => getComputedStyle(e).backgroundColor)).not.toBe('rgb(255, 255, 255)');
  expect(((await sent(page, 'theme')) as number[][]).at(-1)).toHaveLength(3);
});

test('setup shows iPhone steps, the native reminder and the extras, with no Android, calendar file or home-screen steps', async ({ page }) => {
  await openInApp(page, '20:30');
  await page.locator('[data-open=phone]').click();
  const text = await page.locator('#phone').innerText();
  expect(text).toContain('Shortcuts');
  expect(text).toContain('Control Center');
  expect(text).not.toMatch(/Android|calendar|Keep Light Tuner on your home screen|Add to my home screen/i);
  await expect(page.locator('#os')).toBeHidden();
  await page.locator('#remindIos').check();
  expect(await sent(page, 'reminders')).toEqual([true]);
  // The app answers with what the phone allowed.
  await page.evaluate(() => { window.LightTunerIOS.reminders = false; window.lightTunerChanged!(); });
  await expect(page.locator('#remindIos')).not.toBeChecked();
});

test('when a shortcut fails, the answer shows on screen', async ({ page }) => {
  await openInApp(page, '21:30');
  // The Swift side sets the hash when Apple's Shortcuts app sends the user back.
  await page.evaluate(() => { location.hash = '#shortcut-error'; });
  await expect(page.locator('#p')).toContainText('The shortcut did not run');
});

test('Siri, widgets and Control Center can open the night light, which keeps the phone awake and uses the dim flashlight', async ({ page }) => {
  await openInApp(page, '22:30');
  await page.evaluate(() => window.lightTunerOpen!('lamp'));
  await expect(page.locator('#lamp')).toBeVisible();
  expect(await sent(page, 'stage')).toContain(true);
  await page.locator('#lampTorch').check();
  expect(await sent(page, 'torch')).toEqual([true]);
  await page.locator('#lamp [data-close]').click();
  expect((await sent(page, 'torch')).at(-1)).toBe(false);
  expect((await sent(page, 'stage')).at(-1)).toBe(false);
});

test('no flashlight option on a phone without one', async ({ page }) => {
  await openInApp(page, '22:30', undefined, { torch: false });
  await page.locator('[data-open=lamp]').click();
  await expect(page.locator('#lampTorch')).toBeHidden();
});

test('the app’s own strings follow the wording rules too', () => {
  const swift = ['LightTuner/Page.swift', 'LightTuner/Shortcuts.swift', 'Shared/Intents.swift', 'Shared/Engine.swift', 'Widgets/Widgets.swift']
    .map((f) => readFileSync(`../ios/${f}`, 'utf8')).join('\n');
  const strings = [...swift.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)].map((m) => m[1]!).join('\n');
  expect(strings.length).toBeGreaterThan(200);
  expect(strings).not.toMatch(/\btreat|\bcure|\bheal|therap|medical|improves? (your )?sleep|protects? your|huberman|\bkelvin|\blux\b|melanopic/i);
});
