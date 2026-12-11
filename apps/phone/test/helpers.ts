import { expect, type Page } from '@playwright/test';

export const PHASES = { morning: '07:30', day: '12:00', late: '18:30', wind: '21:30', night: '01:30' } as const;

/** Opens the app on December 10, 2026 in New Jersey at a given time, already set up. */
export async function openAt(page: Page, time: string, state: Record<string, unknown> = {}): Promise<void> {
  await page.clock.install({ time: new Date(`2026-12-10T${time}:00-05:00`) });
  await page.addInitScript((s) => { if (!localStorage.getItem('light-tuner')) localStorage.setItem('light-tuner', JSON.stringify(s)); }, { ready: true, os: 'ios', ...state });
  await page.goto('/');
  await expect(page.locator('#h')).not.toBeEmpty();
}

type RGB = [number, number, number];
const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = (c: RGB) => 0.2126 * linear(c[0] / 255) + 0.7152 * linear(c[1] / 255) + 0.0722 * linear(c[2] / 255);
export const contrast = (a: RGB, b: RGB) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number]; return (x + 0.05) / (y + 0.05); };

/** Every visible piece of text with its colours as the eye sees them, after the page's tint. */
export async function labels(page: Page): Promise<{ text: string; size: number; weight: number; fg: RGB; bg: RGB }[]> {
  return page.evaluate(() => {
    const rgba = (s: string) => { const m = s.match(/[\d.]+/g)!.map(Number); return [m[0]!, m[1]!, m[2]!, m[3] ?? 1] as const; };
    const over = (top: readonly number[], under: number[]) => under.map((u, i) => top[i]! * top[3]! + u * (1 - top[3]!));
    const lamp = document.querySelector<HTMLElement>('#lamp')!;
    const tint = lamp.hidden ? rgba(getComputedStyle(document.querySelector('#tint')!).backgroundColor) : [255, 255, 255, 1];
    const out: { text: string; size: number; weight: number; fg: [number, number, number]; bg: [number, number, number] }[] = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const node = walk.currentNode, e = node.parentElement!;
      if (!node.textContent!.trim() || e.closest('[hidden],[inert],script,style,option') || !e.getClientRects().length) continue;
      const st = getComputedStyle(e);
      const chain: Element[] = [];
      for (let p: Element | null = e; p; p = p.parentElement) chain.unshift(p);
      let bg = [255, 255, 255];
      for (const p of chain) bg = over(rgba(getComputedStyle(p).backgroundColor), bg);
      const ink = rgba(e instanceof SVGElement ? st.fill : st.color);
      const fg = over(ink, bg);
      const t = (c: number[]) => c.map((v, i) => (v * tint[i]!) / 255) as [number, number, number];
      out.push({ text: node.textContent!.trim(), size: parseFloat(st.fontSize), weight: Number(st.fontWeight), fg: t(fg), bg: t(bg) });
    }
    return out;
  });
}

export async function expectReadable(page: Page, where: string): Promise<void> {
  await page.waitForTimeout(0);
  for (const l of await labels(page)) {
    const large = l.size >= 24 || (l.size >= 18.66 && l.weight >= 700);
    expect.soft(contrast(l.fg, l.bg), `${where}: "${l.text}" ${Math.round(l.size)}px`).toBeGreaterThanOrEqual(large ? 3 : 4.5);
    expect.soft(l.size, `${where}: "${l.text}" is too small`).toBeGreaterThanOrEqual(13.99);
  }
}
