import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { expectReadable, openAt, PHASES } from './helpers.ts';

/** Lets the 0.6 second fades finish while the clock is under test control. */
const settle = (page: Page) => page.clock.runFor(1500);
const tint = (page: Page) => page.locator('#tint').evaluate((e) => getComputedStyle(e).backgroundColor.match(/[\d.]+/g)!.slice(0, 3).map(Number));

test.describe('main screen', () => {
  for (const [phase, time] of Object.entries(PHASES)) {
    for (const width of [360, 390, 430]) {
      test(`${phase} at ${width} px fits one screen and reads clearly`, async ({ page }) => {
        await page.setViewportSize({ width, height: 760 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await openAt(page, time);
        await expect(page.locator('html')).toHaveAttribute('data-phase', phase);
        await settle(page);
        const size = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
        expect(size.w).toBeLessThanOrEqual(width);
        if (width === 390) expect(size.h).toBeLessThanOrEqual(760);
        await expectReadable(page, phase);
        await page.screenshot({ path: `../../docs/screenshots/phone-${phase}-${width}.png`, animations: 'disabled' });
      });
    }
  }

  test('stays readable at every half hour of the day, in the deepest tint too', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openAt(page, '00:00', { settings: { warmth: 50 } });
    await page.locator('#knob').focus();
    for (let i = 0; i < 48; i++) {
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowRight');
      await settle(page);
      await expectReadable(page, (await page.locator('#clock').textContent())!);
    }
  });

  test('the switch turns the tint on and off, and says which it is', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); // fades run on real time, so skip them here
    await openAt(page, '23:59', { settings: { bed: 1320 } });
    const sw = page.getByRole('switch', { name: 'Light Tuner' });
    await expect(sw).toHaveAttribute('aria-checked', 'true');
    await settle(page);
    expect(await tint(page)).toEqual([255, 0, 0]);
    await sw.click();
    await settle(page);
    await expect(sw).toHaveAttribute('aria-checked', 'false');
    await expect(sw).toContainText('Off');
    expect(await tint(page)).toEqual([255, 255, 255]);
    await page.reload();
    await expect(sw).toHaveAttribute('aria-checked', 'false');
  });

  test('applies the engine\'s colour exactly', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openAt(page, '22:00');
    await settle(page);
    expect(await tint(page)).toEqual([255, 167, 87]);
  });

  test('dragging the ring previews a time, and Back to now returns', async ({ page }) => {
    await openAt(page, '12:00');
    const box = (await page.locator('.dial').boundingBox())!;
    const c = { x: box.x + box.width / 2, y: box.y + box.height / 2 }, r = (box.width / 320) * 142;
    await page.mouse.move(c.x, c.y - r);
    await page.mouse.down();
    await page.mouse.move(c.x + r, c.y, { steps: 8 });
    await page.mouse.up();
    await expect(page.locator('#clock')).toContainText('6:00 pm');
    await page.getByRole('button', { name: 'Back to now' }).click();
    await expect(page.locator('#clock')).toContainText('Now 12:00 pm');
  });

  test('works from the keyboard', async ({ page }) => {
    await openAt(page, '12:00');
    const knob = page.getByRole('slider', { name: 'Preview time of day' });
    await knob.focus();
    await page.keyboard.press('ArrowRight');
    await expect(knob).toHaveAttribute('aria-valuetext', '12:15 pm');
    await page.keyboard.press('Escape');
    await page.getByRole('switch').focus();
    await page.keyboard.press('Space');
    await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
    await page.getByRole('button', { name: 'Settings' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#set')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#set')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Settings' })).toBeFocused();
  });

  test('never claims true color while the light is already warming', async ({ page }) => {
    // June: no late-day phase, so easing starts an hour before wind-down.
    await page.clock.install({ time: new Date('2026-06-21T19:30:00-04:00') });
    await page.addInitScript(() => localStorage.setItem('light-tuner', JSON.stringify({ ready: true })));
    await page.goto('/');
    await expect(page.locator('#h')).toHaveText('The light is warming up');
    await expect(page.locator('#p')).toContainText('8:00 pm');
  });

  test('every button is at least 44 px tall and wide', async ({ page }) => {
    await openAt(page, '12:00');
    for (const id of ['', 'sun', 'eye', 'air', 'lamp', 'phone', 'set', 'why']) {
      if (id) await page.locator(`[data-open=${id}]`).click();
      const small = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('button,select,input,summary')]
        .filter((e) => !e.closest('[hidden],[inert]') && e.getClientRects().length)
        .map((e) => ({ t: e.textContent!.trim() || e.id, ...e.getBoundingClientRect().toJSON(), label: !!e.closest('label') }))
        .filter((e) => (e.height < 43.5 || e.width < 43.5) && !e.label).map((e) => `${e.t} ${Math.round(e.width)}x${Math.round(e.height)}`));
      expect(small, id || 'main').toEqual([]);
      if (id) await page.locator(`#${id} [data-close]`).click();
    }
  });

  test('grows with the larger-text setting without running off the side', async ({ page }) => {
    await openAt(page, '21:30');
    await page.addStyleTag({ content: ':root{font-size:27px!important}' });
    for (const id of ['', 'phone', 'set', 'why', 'air']) {
      if (id) await page.locator(`[data-open=${id}]`).click();
      const wide = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => !e.closest('[hidden],[inert],svg,.scene') && e.getClientRects().length && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className || e.tagName));
      expect(wide, id || 'main').toEqual([]);
      if (id) await page.locator(`#${id} [data-close]`).click();
    }
  });
});

test.describe('the four buttons', () => {
  test('Go outside counts down and says Done today', async ({ page }) => {
    await openAt(page, '08:00');
    await page.getByRole('button', { name: /Go outside/ }).click();
    await page.getByRole('button', { name: 'Cloudy, 20 min' }).click();
    await expect(page.locator('#sunT')).toHaveText('20:00');
    await page.getByRole('button', { name: 'Sunny, 10 min' }).click();
    await page.getByRole('button', { name: 'Start' }).click();
    await page.clock.runFor(60_000);
    await expect(page.locator('#sunT')).toHaveText(/^(9:00|8:59)$/);
    await page.clock.runFor(541_000);
    await expect(page.locator('#sunC')).toHaveText('Done for today. Nice work.');
    await page.locator('#sun [data-close]').click();
    await expect(page.locator('#sunNote')).toHaveText('Done today');
  });

  test('Rest my eyes starts at once and gives three steps', async ({ page }) => {
    await openAt(page, '12:00');
    await page.getByRole('button', { name: /Rest my eyes/ }).click();
    await expect(page.locator('#eyeC')).toHaveText('Look at the farthest thing you can see');
    await page.clock.runFor(8_000);
    await expect(page.locator('#eyeC')).toHaveText('Let your view go wide, edge to edge');
    await page.clock.runFor(7_000);
    await expect(page.locator('#eyeC')).toHaveText('Blink slowly, all the way closed');
    await page.clock.runFor(6_000);
    await expect(page.locator('#eyeC')).toContainText('Done');
  });

  test('Breathe follows the chosen pace, and Stop works', async ({ page }) => {
    await openAt(page, '12:00');
    await page.getByRole('button', { name: /Breathe/ }).click();
    await page.getByRole('button', { name: '1 min' }).click();
    await page.getByRole('button', { name: 'Start' }).click();
    await page.clock.runFor(3_500);
    await expect(page.locator('#airC')).toHaveText('A little more');
    await page.clock.runFor(2_000);
    await expect(page.locator('#airC')).toHaveText('Long breath out');
    await page.getByRole('button', { name: 'Stop' }).click();
    await page.getByRole('button', { name: 'Slowest' }).click();
    await page.getByRole('button', { name: 'Start' }).click();
    await page.clock.runFor(4_000);
    await expect(page.locator('#airC')).toHaveText('Breathe in');
    await page.clock.runFor(57_000);
    await expect(page.locator('#airC')).toHaveText('Done. Breathe normally.');
    await expect(page.locator('#air')).toContainText('Ask a doctor first');
  });

  test('Night light fades to black, hides its buttons, and brings them back on a tap', async ({ page }) => {
    await openAt(page, '23:30');
    await page.getByRole('button', { name: /Night light/ }).click();
    await page.getByRole('button', { name: '10 min' }).click();
    const glow = () => page.locator('#glow').evaluate((e) => getComputedStyle(e).backgroundColor.match(/[\d.]+/g)!.slice(0, 3).map(Number));
    await page.clock.runFor(500);
    const start = await glow();
    expect(start[0]).toBeGreaterThan(250);
    expect(start[2]).toBe(0);
    await page.clock.runFor(6_500);
    await expect(page.locator('#lamp')).toHaveClass(/quiet/);
    await page.mouse.click(195, 400);
    await expect(page.locator('#lamp')).not.toHaveClass(/quiet/);
    let last = 256;
    for (let i = 0; i < 9; i++) { await page.clock.runFor(60_000); const g = await glow(); expect(g[0]).toBeLessThanOrEqual(last); last = g[0]!; }
    await page.clock.runFor(70_000);
    expect(await glow()).toEqual([0, 0, 0]);
    await page.mouse.click(195, 400);
    await page.getByRole('button', { name: 'Red only' }).click();
    await page.clock.runFor(200);
    expect((await glow())[1]).toBe(0);
    await page.locator('#lamp [data-close]').click();
    await expect(page.locator('#app')).toBeVisible();
  });
});

test.describe('first run', () => {
  test('asks three questions, then shows the main screen switched on', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-10T21:00:00-05:00') });
    await page.goto('/');
    await expect(page.locator('#firstH')).toHaveText('When do you wake up?');
    await expectReadable(page, 'first run');
    await page.locator('#firstT').fill('08:30');
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.locator('#firstH')).toHaveText('When do you go to bed?');
    await page.locator('#firstT').fill('00:30');
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.locator('#firstH')).toHaveText('Which phone is this?');
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.locator('#firstT')).toHaveValue('00:30');
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('button', { name: 'Android' }).click();
    await expect(page.locator('#first')).toBeHidden();
    await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('#p')).toContainText('9:30 pm');
    await page.reload();
    await expect(page.locator('#first')).toBeHidden();
    await page.locator('[data-open=phone]').click();
    await expect(page.locator('#os [data-os=and]')).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('settings', () => {
  test('changes tonight only, shows it, and can be undone', async ({ page }) => {
    await openAt(page, '21:30');
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Just tonight' }).click();
    await page.locator('#iB').fill('01:00');
    await page.locator('#iB').blur();
    await page.locator('#iW').fill('09:30');
    await page.locator('#iW').blur();
    await expect(page.locator('#undoTonight')).toContainText('1:00 am to 9:30 am');
    await page.locator('#set [data-close]').click();
    await expect(page.locator('#p')).toContainText('10:00 pm');
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.locator('#iB')).toHaveValue('23:00');
    await page.locator('#undoTonight').click();
    await expect(page.locator('#undoTonight')).toBeHidden();
    await page.locator('#set [data-close]').click();
    await expect(page.locator('#p')).toContainText('11:00 pm');
  });

  test('finds a city or ZIP offline and uses its sunset', async ({ page }) => {
    await openAt(page, '12:00');
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.locator('#iC').fill('08081');
    await page.getByRole('button', { name: 'ZIP 08081' }).click();
    await expect(page.locator('#sunLine')).toContainText(/sunset 4:3[4-7] pm/);
    await page.locator('#iC').fill('miam');
    await page.getByRole('button', { name: 'Miami' }).click();
    await expect(page.locator('#oC')).toHaveText('Miami');
    await expect(page.locator('#sunLine')).toContainText('sunset 5:3');
    await page.locator('#iC').fill('zzzz');
    await expect(page.locator('#found')).toContainText('No match');
  });

  test('every schedule mode, slider and Reset does what it says', async ({ page }) => {
    await openAt(page, '16:00');
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.locator('#iM').selectOption('always');
    await expect(page.locator('#h')).toHaveText('Warm light all day');
    await page.locator('#iM').selectOption('custom');
    await page.locator('#iS').fill('15:00');
    await page.locator('#iS').blur();
    await expect(page.locator('#h')).toHaveText('Winding down');
    await page.locator('#iM').selectOption('sun');
    await expect(page.locator('#h')).toHaveText('The light is warming up');
    await page.locator('#iM').selectOption('bedtime');
    await page.locator('#iK').fill('50');
    await expect(page.locator('#oK')).toHaveText('Warmer');
    await page.locator('#iD').fill('100');
    await expect(page.locator('#oD')).toHaveText('100%');
    await page.locator('#iF').fill('8');
    await expect(page.locator('#oF')).toHaveText('4 hours');
    await page.locator('#iX').check();
    await page.getByRole('button', { name: 'Reset everything' }).click();
    await expect(page.locator('#oK')).toHaveText('Standard');
    await expect(page.locator('#oD')).toHaveText('Off');
    await expect(page.locator('#oF')).toHaveText('1 hour');
    await expect(page.locator('#iX')).not.toBeChecked();
    await expect(page.locator('#iB')).toHaveValue('23:00');
    await expect(page.locator('#first')).toBeHidden();
  });

  test('survives damaged saved data', async ({ page }) => {
    for (const bad of ['{broken', '[]', '{"settings":{"wake":"x","bed":null,"fade":-5},"ready":true,"on":"?"}', 'null']) {
      await page.clock.install({ time: new Date('2026-12-10T12:00:00-05:00') });
      await page.goto('/');
      await page.evaluate((b) => localStorage.setItem('light-tuner', b), bad);
      await page.reload();
      await expect(page.locator('#h')).toHaveText(/True color until/);
    }
  });
});

test.describe('whole-phone setup', () => {
  test('shows a picture for every step, the user\'s own times, and a full undo', async ({ page }) => {
    await openAt(page, '12:00');
    await page.locator('[data-open=phone]').click();
    for (const os of ['iPhone', 'Android']) {
      await page.locator('#os').getByRole('button', { name: os }).click();
      const counts = await page.evaluate(() => ({ steps: document.querySelectorAll('#guide .steps li').length, pics: document.querySelectorAll('#guide .steps li .pic[role=img][aria-label]').length }));
      expect(counts.steps).toBeGreaterThan(4);
      expect(counts.pics).toBe(counts.steps);
      await expect(page.locator('#guide')).toContainText('8:00 pm');
      await expect(page.locator('#guide')).toContainText('7:00 am');
      await page.getByRole('button', { name: 'My screen looks wrong' }).click();
      await expect(page.locator('#undo')).toBeVisible();
      await page.screenshot({ path: `../../docs/screenshots/setup-${os.toLowerCase()}.png`, fullPage: false });
      await page.getByRole('button', { name: 'My screen looks wrong' }).click();
    }
    await page.locator('#os').getByRole('button', { name: 'iPhone' }).click();
    await expect(page.locator('#guide')).toContainText('Screen turned gray?');
  });

  test('uses two buttons for the iPhone tint, never a switch, with a correct Shortcuts link', async ({ page }) => {
    await openAt(page, '21:30');
    await page.locator('[data-open=phone]').click();
    await expect(page.locator('#linkBox').getByRole('switch')).toHaveCount(0);
    const asked: string[] = [];
    const client = await page.context().newCDPSession(page);
    await client.send('Page.enable');
    client.on('Page.frameRequestedNavigation', (e) => asked.push(e.url));
    await page.locator('#runOn').click();
    await expect.poll(() => asked.length).toBeGreaterThan(0);
    const url = new URL(asked[0]!);
    expect(url.protocol).toBe('shortcuts:');
    expect(url.href).toContain('x-callback-url/run-shortcut?name=Light%20Tuner%20On&');
    expect(url.searchParams.get('x-success')).toBe('http://127.0.0.1:4173/#shortcut-success');
  });

  test('explains when a shortcut did not run', async ({ page }) => {
    await openAt(page, '21:30');
    await page.evaluate(() => { location.hash = '#shortcut-error'; });
    await expect(page.locator('#p')).toContainText('did not run');
    expect(page.url()).not.toContain('#');
  });

  test('makes a valid daily calendar reminder at wind-down', async ({ page }) => {
    await openAt(page, '12:00');
    await page.locator('[data-open=phone]').click();
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /nightly reminder/ }).click()]);
    const text = readFileSync((await file.path())!, 'utf8');
    expect(file.suggestedFilename()).toBe('light-tuner-wind-down.ics');
    expect(text).toContain('DTSTART:20261210T200000\r\n');
    expect(text).toContain('RRULE:FREQ=DAILY\r\n');
    expect(text.match(/BEGIN:/g)!.length).toBe(text.match(/END:/g)!.length);
    for (const line of text.split('\r\n')) expect(line.length).toBeLessThanOrEqual(75);
  });
});

test.describe('offline and private', () => {
  test('opens with no internet after one visit, and never contacts another site', async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const outside: string[] = [];
    context.on('request', (r) => { if (!/^(http:\/\/127\.0\.0\.1:4173|data:|blob:)/.test(r.url())) outside.push(r.url()); });
    await page.addInitScript(() => localStorage.setItem('light-tuner', JSON.stringify({ ready: true })));
    await page.goto('/');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => caches.keys().then((k) => k.length > 0));
    await page.reload();
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('#h')).not.toBeEmpty();
    for (const id of ['why', 'set', 'phone', 'eye']) {
      await page.locator(`[data-open=${id}]`).click();
      await expect(page.locator(`#${id}`)).toBeVisible();
      await page.locator(`#${id} [data-close]`).click();
    }
    expect(await page.evaluate(() => document.fonts.check('17px "Atkinson Hyperlegible Next"'))).toBe(true);
    expect(outside).toEqual([]);
    await context.close();
  });

  test('can be installed: the manifest and icons are complete', async ({ page, request }) => {
    const m = await (await request.get('/manifest.webmanifest')).json();
    expect(m).toMatchObject({ name: 'Light Tuner', display: 'standalone' });
    for (const i of [...m.icons.map((x: { src: string }) => x.src), 'icons/apple-touch-icon.png']) expect((await request.get(`/${i}`)).ok(), i).toBe(true);
    await page.goto('/');
    const client = await page.context().newCDPSession(page);
    const { installabilityErrors } = await client.send('Page.getInstallabilityErrors');
    expect(installabilityErrors.filter((e) => e.errorId !== 'in-incognito')).toEqual([]);
  });

  test('has no errors in the console on any screen', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await openAt(page, '21:30');
    for (const id of ['sun', 'eye', 'air', 'lamp', 'phone', 'set', 'why']) {
      await page.locator(`[data-open=${id}]`).click();
      await page.clock.runFor(300);
      await page.locator(`#${id} [data-close]`).click();
    }
    expect(errors).toEqual([]);
  });
});

test('reads clearly on every panel, in red light too', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const time of ['12:00', '22:55', '01:30']) {
    await openAt(page, time);
    for (const id of ['sun', 'eye', 'air', 'phone', 'set', 'why']) {
      await page.locator(`[data-open=${id}]`).click();
      if (id === 'why') for (const s of await page.locator('summary').all()) await s.click();
      if (id === 'phone') await page.locator('#wrong').click();
      await settle(page);
      await expectReadable(page, `${id} at ${time}`);
      await page.locator(`#${id} [data-close]`).click();
    }
  }
});
