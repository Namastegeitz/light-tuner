export const $ = <E extends Element = HTMLElement>(q: string): E => {
  const el = document.querySelector<E>(q);
  if (!el) throw new Error(`Missing element ${q}`);
  return el;
};
export const $$ = <E extends Element = HTMLElement>(q: string): E[] => [...document.querySelectorAll<E>(q)];
export const press = (box: Element, hit: Element): void => box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === hit)));

type Child = Node | string | null | false;
/** Builds an element. Text is always added as text, never as HTML. */
export function el(tag: string, props: Record<string, string> = {}, ...children: Child[]): HTMLElement {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) e.setAttribute(k, v);
  for (const c of children) if (c) e.append(c);
  return e;
}
