// Quick colour palettes for a DIY design (the dots on the preview's top bar). One tap recolours the whole website from
// one accent, built on the theme's own light or dark ground, so text always stays dark on a light page and light on a
// dark one: the ground is only tinted a little, and every text colour is checked against what it sits on.

import type { Colours } from "./designlook";

/** The accents offered, in the order shown. */
export const SITE_ACCENTS: [string, string][] = [["Blue", "#3b5bff"], ["Pink", "#f0368e"], ["Orange", "#ff7a1a"], ["Teal", "#10b9a0"], ["Yellow", "#f5c518"], ["Violet", "#7c4dff"]];

const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const hex = (c: number[]) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
/** `a` moved towards `b` by `t` (0..1). */
const mix = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
const lum = (h: string) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** WCAG contrast of two colours (1..21). */
export const contrast = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** `c`, darkened on a light ground or lightened on a dark one until it reaches `min` against `on`. */
function readable(c: string, on: string, min: number) {
  const to = lum(on) > 0.4 ? "#000000" : "#ffffff";
  for (let i = 0; i < 17 && contrast(c, on) < min; i++) c = mix(c, to, 0.06);
  return c;
}
const HEX = /^#[0-9a-f]{6}$/i;

/** A colour from hue (0..360), saturation and lightness (0..1). */
const hsl = (h: number, s: number, l: number) => { const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return hex([0, 8, 4].map((n) => 255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))))); };

/** The website's colours for `accent`, on the ground of `base` (the theme's own colours, before any palette). `pair`, when
 *  given, are the second and highlight colours (a mix of hues); otherwise they come from the accent. */
export function paletteFor(base: Colours, accent: string, pair?: [string, string]): Colours {
  const bg0 = HEX.test(base.bg || "") ? base.bg : "#ffffff", dark = lum(bg0) < 0.4;
  const bg = mix(bg0, accent, dark ? 0.08 : 0.06), surface = mix(HEX.test(base.surface || "") ? base.surface : bg0, accent, dark ? 0.06 : 0.03);
  const ink = dark ? "#f4f5f8" : "#14151a";
  const text = readable(HEX.test(base.text || "") ? base.text : ink, bg, 7), soft = readable(mix(text, bg, 0.38), bg, 4.5);
  const c1 = readable(accent, bg, 3);
  return {
    bg, surface, text, soft, line: mix(bg, text, 0.14), deep: mix(dark ? "#05060a" : "#121318", accent, 0.14),
    c1, c2: readable(pair ? pair[0] : mix(accent, dark ? "#ffffff" : "#000000", 0.22), bg, 3), c3: readable(pair ? pair[1] : mix(accent, "#ffd166", 0.45), bg, 3),
  };
}

/** A surprise mix: a random accent with two partner hues (split complements), vivid but not neon, on the same ground. */
export function randomPalette(base: Colours): Colours {
  const h = Math.random() * 360, s = 0.62 + Math.random() * 0.25, l = 0.5 + Math.random() * 0.08, turn = 110 + Math.random() * 50;
  return paletteFor(base, hsl(h, s, l), [hsl((h + turn) % 360, s, l), hsl((h + 360 - turn) % 360, s, l)]);
}
