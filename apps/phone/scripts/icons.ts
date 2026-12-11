/** Draws the app icon and saves it at every size the phones need. Run: node scripts/icons.ts */
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
// @ts-expect-error plain JavaScript helper
import { dropAlpha } from '../../../tools/png.mjs';
import { mkdirSync } from 'node:fs';
mkdirSync('../../docs/store/google-play', { recursive: true });

const seg = (from: number, to: number, r: number, color: string) => {
  const p = (d: number) => { const a = (d * Math.PI) / 180; return `${(256 + r * Math.sin(a)).toFixed(1)} ${(256 - r * Math.cos(a)).toFixed(1)}`; };
  return `<path d="M${p(from)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${p(to)}" stroke="${color}"/>`;
};
const art = (scale: number) => `<g transform="translate(${256 * (1 - scale)} ${256 * (1 - scale)}) scale(${scale})"><g fill="none" stroke-width="44">${[
  seg(-72, -44, 190, '#ffc400'), seg(-36, 66, 190, '#6fc3f5'), seg(74, 112, 190, '#ff9f70'), seg(120, 160, 190, '#c8342a'), seg(168, 280, 190, '#7d0d16')].join('')}</g><circle cx="256" cy="256" r="104" fill="#ffd98a"/></g>`;
const svg = (scale: number, round: number) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${round}" fill="#351029"/>${art(scale)}</svg>`;

writeFileSync('public/icons/icon.svg', svg(0.94, 112));
const browser = await chromium.launch({ channel: 'msedge' });
for (const [name, size, scale, round] of [['icon-192', 192, 0.94, 112], ['icon-512', 512, 0.94, 112], ['maskable-512', 512, 0.72, 0], ['apple-touch-icon', 180, 0.86, 0]] as const) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg(scale, round)}`);
  await page.screenshot({ path: `public/icons/${name}.png`, omitBackground: true });
  await page.close();
}
// Store icons are full squares: the stores round the corners themselves. Neither may be see-through.
const stores = [['../ios/LightTuner/Assets.xcassets/AppIcon.appiconset/icon-1024.png', 1024], ['../../docs/store/google-play/icon-512.png', 512]] as const;
for (const [path, size] of stores) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg(0.86, 0)}`);
  await page.screenshot({ path });
  await page.close();
  dropAlpha(path, [0x35, 0x10, 0x29]);
}
await browser.close();
