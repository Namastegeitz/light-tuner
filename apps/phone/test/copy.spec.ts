import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openAt } from './helpers.ts';

const DISCLAIMER = 'Light Tuner is a comfort tool, not a medical device. See an eye doctor about any eye symptoms.';
const BANNED = [/\btreat(s|ed|ing|ments?)?\b/i, /\bcur(e|es|ed|ing)\b/i, /\bheal(s|ed|ing)?\b/i, /\brepair/i, /\bprevent/i, /\btherap/i, /\bmedical/i, /clinically proven/i, /doctor recommended/i,
  /protects? your (eyes?|retinas?|vision)/i, /\bmacular/i, /\bmyopi/i, /eye disease/i, /fix(es)? eye strain/i, /improves? (your )?sleep/i, /huberman/i, /\bkelvin\b/i, /\bmelanopic/i, /\blux\b/i, /\b\d{4} ?K\b/];
const check = (text: string, where: string) => {
  const clean = text.replaceAll(/\s+/g, ' ').replaceAll(DISCLAIMER, '');
  for (const b of BANNED) expect.soft(clean.match(b)?.[0], `${where} uses a banned word`).toBeUndefined();
};

test('the checker itself catches every banned word', () => {
  for (const w of ['treat', 'cure', 'heal', 'repair', 'prevent', 'therapy', 'medical', 'clinically proven', 'doctor recommended', 'protects your eyes', 'protects your retina', 'macular', 'myopia', 'eye disease', 'fixes eye strain', 'improves sleep', 'Huberman']) {
    expect(BANNED.some((b) => b.test(`This ${w} thing`)), w).toBe(true);
  }
});

test('every string in the web app follows the wording rules', () => {
  for (const f of readdirSync('src').filter((n) => n.endsWith('.ts') && n !== 'science.ts')) {
    const code = readFileSync(`src/${f}`, 'utf8').replaceAll(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
    for (const m of code.matchAll(/'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`|"((?:[^"\\\n]|\\.)*)"/g)) check(m[1] ?? m[2] ?? m[3] ?? '', `src/${f}`);
  }
  check(readFileSync('index.html', 'utf8'), 'index.html');
  check(readFileSync('public/manifest.webmanifest', 'utf8'), 'manifest');
});

test('every string in the Android app follows the wording rules', () => {
  const file = '../android/app/src/main/res/values/strings.xml';
  test.skip(!existsSync(file), 'The Android app is not built yet');
  for (const m of readFileSync(file, 'utf8').matchAll(/<string name="(\w+)"[^>]*>([\s\S]*?)<\/string>/g)) {
    if (!m[1]!.startsWith('science_')) check(m[2]!.replaceAll("\\'", "'"), `strings.xml ${m[1]}`);
  }
});

test('what the user actually sees follows the wording rules', async ({ page }) => {
  for (const time of ['07:30', '12:00', '18:30', '21:30', '01:30']) {
    await openAt(page, time);
    check(await page.locator('#app').innerText(), `main screen at ${time}`);
  }
  for (const id of ['sun', 'eye', 'air', 'lamp', 'phone', 'set']) {
    await page.locator(`[data-open=${id}]`).click();
    check(await page.locator(`#${id}`).innerText(), id);
    await page.locator(`#${id} [data-close]`).click();
  }
  expect((await page.locator('#set').textContent())!).toContain(DISCLAIMER);
});

test('the store listings follow the wording rules and fit the stores’ limits', () => {
  const limits: Record<string, Record<string, number>> = {
    'google-play': { 'App name': 30, 'Short description': 80, 'Full description': 4000 },
    'app-store': { 'Name': 30, 'Subtitle': 30, 'Promotional text': 170, 'Keywords': 100, 'Description': 4000 },
  };
  for (const [store, fields] of Object.entries(limits)) {
    const text = readFileSync(`../../docs/store/${store}/listing.md`, 'utf8');
    for (const [field, max] of Object.entries(fields)) {
      const block = new RegExp(`## ${field} \\([^)]*\\)\\s*\`\`\`\\n([\\s\\S]*?)\\n\`\`\``).exec(text)?.[1];
      expect(block, `${store} ${field}`).toBeDefined();
      expect([...block!].length, `${store} ${field} is too long`).toBeLessThanOrEqual(max);
      check(block!, `${store} ${field}`);
    }
    if (store === 'app-store') expect(text.replace(/^Paste[^\n]*\n/m, '')).not.toMatch(/android|google play/i);
    if (store === 'google-play') expect(text).not.toMatch(/iphone|ios\b|app store/i);
  }
  expect(readFileSync('../../docs/store/app-store/listing.md', 'utf8')).toContain(DISCLAIMER);
  check(readFileSync('../../docs/store/privacy.html', 'utf8'), 'privacy policy');
});

test('every string in the iPhone app and the bulb module follows the wording rules', () => {
  const files = [
    ...['LightTuner/Page.swift', 'LightTuner/Shortcuts.swift', 'LightTuner/LightTunerApp.swift', 'Shared/Intents.swift', 'Shared/Engine.swift', 'Shared/SharedStore.swift', 'Widgets/Widgets.swift'].map((f) => `../ios/${f}`),
    ...readdirSync('../../packages/lights/src').map((f) => `../../packages/lights/src/${f}`),
  ];
  let seen = 0;
  for (const f of files) {
    const code = readFileSync(f, 'utf8').replaceAll(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
    for (const m of code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) { check(m[1] ?? m[2] ?? '', f); seen++; }
  }
  expect(seen).toBeGreaterThan(100);
  check(readFileSync('../ios/LightTuner/Info.plist', 'utf8'), 'iPhone Info.plist');
});
