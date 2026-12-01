// UI style themes: twenty ready-made themes for each of the 22 UI styles (the 20 of assets/uistyles.js, plus Neumorphism and
// Spatial UI of assets/looks.js). Each style has its own page build (content.theme.look and the layout choices it is made
// around); its twenty themes differ by colour family, light or dark, fonts, corners, hero layout, menu and buttons.
// Colours are worked out here and checked for contrast (text, secondary text and the accent against the page).
import type { Theme } from "./catalog";

export type UiStyle = { key: string; name: string; tag: string };
/** The twenty styles drawn by assets/uistyles.js (Neumorphism and Spatial UI are in looks.ts). */
export const UI_STYLES: UiStyle[] = [
  { key: "hero", name: "Hero-Centric", tag: "Hero-Centric" }, { key: "bento", name: "Bento Grid", tag: "Bento Grid" }, { key: "split", name: "Split-Screen", tag: "Split-Screen" },
  { key: "broken", name: "Asymmetrical / Broken Grid", tag: "Broken Grid" }, { key: "column", name: "Single-Column / Editorial", tag: "Single-Column" }, { key: "fpat", name: "F-Pattern", tag: "F-Pattern" },
  { key: "zpat", name: "Z-Pattern", tag: "Z-Pattern" }, { key: "cards", name: "Card-Based Grid", tag: "Card Grid" }, { key: "masonry", name: "Masonry Grid", tag: "Masonry" },
  { key: "sidebar", name: "Sidebar + Workspace", tag: "Sidebar" }, { key: "immersive", name: "Full-Bleed / Immersive + Minimal", tag: "Immersive" }, { key: "swiss", name: "Swiss / International Typographic", tag: "Swiss Style" },
  { key: "brutal", name: "Neubrutalism", tag: "Neubrutalism" }, { key: "glass", name: "Glassmorphism", tag: "Glassmorphism" }, { key: "clay", name: "Claymorphism", tag: "Claymorphism" },
  { key: "cyber", name: "Dark Mode / Cyber-Tech", tag: "Cyber-Tech" }, { key: "kinetic", name: "Kinetic Typography", tag: "Kinetic Type" }, { key: "scrolly", name: "Scrollytelling", tag: "Scrollytelling" },
  { key: "retro", name: "Retro / Y2K / Pixel UI", tag: "Retro Y2K" }, { key: "organic", name: "Organic / Editorial Serif", tag: "Organic Serif" },
];
export const UI_KEYS = UI_STYLES.map((s) => s.key);
export const UI_TAGS = UI_STYLES.map((s) => s.tag);
export const uiOk = (v: unknown) => (typeof v === "string" && UI_KEYS.includes(v) ? v : "");

/* ---- colour ---- */
const hex2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
export function hsl(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return ("#" + hex2(f(0) * 255) + hex2(f(8) * 255) + hex2(f(4) * 255)).toUpperCase();
}
const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const lum = (h: string) => { const [r, g, b] = rgb(h).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a: string, b: string) => { const x = lum(a) + 0.05, y = lum(b) + 0.05; return x > y ? x / y : y / x; };
const mix = (a: string, b: string, t: number) => "#" + rgb(a).map((x, i) => hex2(x + (rgb(b)[i] - x) * t)).join("").toUpperCase();
/** c pushed toward black or white until it reaches `min` contrast on bg. */
const reach = (c: string, bg: string, min: number) => { const to = lum(bg) > 0.35 ? "#000000" : "#FFFFFF"; let out = c; for (let t = 0.08; contrast(out, bg) < min && t <= 1; t += 0.08) out = mix(c, to, t); return out; };

/* ---- the twenty colour families every style is made in (a name and a hue each) ---- */
const FAMILIES: [string, number][] = [["Cobalt", 222], ["Ember", 14], ["Jade", 158], ["Saffron", 38], ["Orchid", 292], ["Tidal", 192], ["Garnet", 348], ["Pine", 140], ["Indigo", 246], ["Coral", 6],
  ["Citrine", 52], ["Lagoon", 178], ["Plum", 312], ["Moss", 92], ["Azure", 204], ["Rosewood", 336], ["Amber", 30], ["Basalt", 214], ["Lilac", 268], ["Copper", 22]];

type Tone = "light" | "dark" | "mix";
/** How each style is coloured: light or dark pages (mix: alternating), how strong the accent is, and how tinted the page. */
type Recipe = { tone: Tone; sat: number; bgSat: number; bgL: [number, number]; surf: "white" | "lift" | "same"; deepL: number };
const RECIPE: Record<string, Recipe> = {
  hero: { tone: "mix", sat: 82, bgSat: 18, bgL: [97, 8], surf: "lift", deepL: 10 }, bento: { tone: "light", sat: 70, bgSat: 14, bgL: [95, 9], surf: "white", deepL: 12 },
  split: { tone: "mix", sat: 72, bgSat: 16, bgL: [97, 9], surf: "white", deepL: 11 }, broken: { tone: "light", sat: 85, bgSat: 30, bgL: [96, 9], surf: "white", deepL: 12 },
  column: { tone: "light", sat: 55, bgSat: 30, bgL: [96, 10], surf: "same", deepL: 13 }, fpat: { tone: "light", sat: 68, bgSat: 10, bgL: [98, 10], surf: "white", deepL: 13 },
  zpat: { tone: "mix", sat: 72, bgSat: 14, bgL: [97, 9], surf: "white", deepL: 12 }, cards: { tone: "light", sat: 70, bgSat: 24, bgL: [94, 10], surf: "white", deepL: 12 },
  masonry: { tone: "light", sat: 66, bgSat: 18, bgL: [97, 10], surf: "white", deepL: 12 }, sidebar: { tone: "light", sat: 70, bgSat: 14, bgL: [96, 10], surf: "white", deepL: 14 },
  immersive: { tone: "mix", sat: 58, bgSat: 8, bgL: [99, 7], surf: "same", deepL: 9 }, swiss: { tone: "light", sat: 88, bgSat: 6, bgL: [98, 9], surf: "same", deepL: 10 },
  brutal: { tone: "light", sat: 90, bgSat: 85, bgL: [90, 90], surf: "white", deepL: 10 }, glass: { tone: "dark", sat: 82, bgSat: 50, bgL: [92, 14], surf: "lift", deepL: 8 },
  clay: { tone: "light", sat: 72, bgSat: 55, bgL: [93, 93], surf: "white", deepL: 18 }, cyber: { tone: "dark", sat: 100, bgSat: 40, bgL: [8, 6], surf: "lift", deepL: 4 },
  kinetic: { tone: "mix", sat: 92, bgSat: 12, bgL: [97, 7], surf: "lift", deepL: 8 }, scrolly: { tone: "mix", sat: 64, bgSat: 14, bgL: [97, 9], surf: "lift", deepL: 10 },
  retro: { tone: "light", sat: 92, bgSat: 70, bgL: [90, 90], surf: "white", deepL: 14 }, organic: { tone: "light", sat: 46, bgSat: 38, bgL: [95, 12], surf: "lift", deepL: 15 },
};
export function uiColors(style: string, i: number, hue?: number, satK = 1): Theme["colors"] & { dark: boolean } {
  const R0 = RECIPE[style] || RECIPE.cards, R = { ...R0, sat: Math.min(100, R0.sat * satK) }, h = hue ?? FAMILIES[i % FAMILIES.length][1];
  const dark = R.tone === "dark" || (R.tone === "mix" && i % 2 === 1);
  const bgL = dark ? R.bgL[1] : R.bgL[0], bg = hsl(h, dark ? Math.min(R.bgSat, 40) : R.bgSat, bgL);
  const surface = R.surf === "same" ? bg : R.surf === "white" ? (dark ? hsl(h, 18, bgL + 6) : "#FFFFFF") : dark ? hsl(h, 20, bgL + 5) : hsl(h, Math.min(R.bgSat, 30), Math.min(99.5, bgL + 2));
  const text = dark ? hsl(h, 20, 95) : hsl(h, 28, 11), soft = reach(dark ? hsl(h, 14, 72) : hsl(h, 12, 38), bg, 4.6);
  const line = dark ? hsl(h, 18, bgL + 14) : hsl(h, 14, Math.max(70, bgL - 13));
  const c1 = reach(hsl(h, R.sat, dark ? 62 : 46), bg, 3.4), c2 = reach(hsl(h + 42, R.sat * 0.85, dark ? 64 : 42), bg, 3), c3 = hsl(h + 180, Math.min(95, R.sat + 5), dark ? 62 : 54);
  const deep = hsl(h, 32, R.deepL);
  return { bg, surface, deep, text: reach(text, bg, 8), soft, line, c1, c2, c3, dark };
}

/* ---- fonts and build per style ---- */
const FONTS: Record<string, [string, string][]> = {
  hero: [["Bricolage Grotesque", "DM Sans"], ["Syne", "Inter"], ["Unbounded", "Manrope"], ["Sora", "Inter"], ["Outfit", "Figtree"]],
  bento: [["Plus Jakarta Sans", "Inter"], ["Sora", "Manrope"], ["Space Grotesk", "Inter"], ["Outfit", "DM Sans"], ["Figtree", "Figtree"]],
  split: [["Playfair Display", "DM Sans"], ["Sora", "Inter"], ["Fraunces", "Work Sans"], ["Outfit", "Figtree"], ["Space Grotesk", "IBM Plex Sans"]],
  broken: [["Syne", "DM Sans"], ["Bricolage Grotesque", "Work Sans"], ["Archivo Black", "Inter"], ["Unbounded", "Figtree"], ["Space Grotesk", "Karla"]],
  column: [["Instrument Serif", "Source Serif 4"], ["Playfair Display", "Lora"], ["Cormorant Garamond", "Lora"], ["Fraunces", "Source Serif 4"], ["Libre Baskerville", "Source Serif 4"]],
  fpat: [["Inter", "Inter"], ["Space Grotesk", "IBM Plex Sans"], ["Plus Jakarta Sans", "Inter"], ["Lexend", "Inter"], ["Figtree", "Manrope"]],
  zpat: [["Sora", "Inter"], ["Poppins", "Nunito Sans"], ["Outfit", "DM Sans"], ["Plus Jakarta Sans", "Mulish"], ["Rubik", "Rubik"]],
  cards: [["Plus Jakarta Sans", "Inter"], ["Figtree", "Figtree"], ["Poppins", "DM Sans"], ["Outfit", "Inter"], ["Lexend", "Mulish"]],
  masonry: [["Fraunces", "DM Sans"], ["Space Grotesk", "Inter"], ["Outfit", "Karla"], ["DM Serif Display", "Work Sans"], ["Syne", "Figtree"]],
  sidebar: [["Inter", "Inter"], ["Space Grotesk", "IBM Plex Sans"], ["Plus Jakarta Sans", "Inter"], ["Sora", "DM Sans"], ["Lexend", "Inter"]],
  immersive: [["Instrument Serif", "Inter"], ["Cormorant Garamond", "Manrope"], ["Outfit", "Inter"], ["Josefin Sans", "Mulish"], ["Playfair Display", "DM Sans"]],
  swiss: [["Inter", "Inter"], ["Archivo Black", "Inter"], ["Space Grotesk", "Inter"], ["Plus Jakarta Sans", "Inter"], ["Figtree", "Inter"]],
  brutal: [["Archivo Black", "Work Sans"], ["Rubik", "Rubik"], ["Bricolage Grotesque", "DM Sans"], ["Unbounded", "Work Sans"], ["Anton", "Inter"]],
  glass: [["Outfit", "Inter"], ["Sora", "Manrope"], ["Lexend", "Inter"], ["Plus Jakarta Sans", "DM Sans"], ["Poppins", "Nunito Sans"]],
  clay: [["Poppins", "Nunito Sans"], ["Rubik", "Quicksand"], ["Outfit", "Quicksand"], ["Lexend", "Nunito Sans"], ["Figtree", "Quicksand"]],
  cyber: [["Orbitron", "Inter"], ["Chakra Petch", "IBM Plex Sans"], ["Space Grotesk", "JetBrains Mono"], ["Unbounded", "Inter"], ["Chakra Petch", "Space Mono"]],
  kinetic: [["Anton", "Inter"], ["Bebas Neue", "DM Sans"], ["Archivo Black", "Inter"], ["Unbounded", "Manrope"], ["Oswald", "Work Sans"]],
  scrolly: [["Fraunces", "Inter"], ["Instrument Serif", "DM Sans"], ["Sora", "Inter"], ["Playfair Display", "Manrope"], ["Outfit", "Figtree"]],
  retro: [["Silkscreen", "Space Mono"], ["Righteous", "Rubik"], ["Silkscreen", "Rubik"], ["Righteous", "Space Mono"], ["Alfa Slab One", "Rubik"]],
  organic: [["Fraunces", "Karla"], ["Instrument Serif", "Lora"], ["Young Serif", "Karla"], ["Cormorant Garamond", "Mulish"], ["DM Serif Display", "Karla"]],
};
/** The parts each style is built around: hero layouts it cycles through, menus, buttons, cards, headings, corners. */
type Build = { layouts: string[]; navs: string[]; buttons: string[]; cards: string; heading: string; shead: string; pattern: string; bands: string; width: string; radius: number[] };
const B = (layouts: string, navs: string, buttons: string, cards: string, heading: string, shead: string, pattern: string, bands: string, width: string, radius: string): Build =>
  ({ layouts: layouts.split(" "), navs: navs.split(" "), buttons: buttons.split(" "), cards, heading, shead, pattern, bands, width, radius: radius.split(" ").map(Number) });
const BUILD: Record<string, Build> = {
  hero: B("center", "bar float glass", "pill rounded", "flat", "normal", "center", "none", "none", "wide", "12 18 24"),
  bento: B("split center", "float bar", "rounded pill", "flat", "normal", "label", "none", "none", "wide", "16 20 24"),
  split: B("split", "bar line", "rounded sharp", "outline", "normal", "label", "none", "soft", "wide", "6 10 14"),
  broken: B("split", "bar line", "sharp rounded", "outline", "upper", "number", "dots", "soft", "wide", "0 4"),
  column: B("editorial", "line bar", "underline outline", "lined", "serif", "line", "none", "lines", "narrow", "0 2"),
  fpat: B("split", "bar line", "rounded sharp", "outline", "normal", "line", "none", "lines", "normal", "6 8"),
  zpat: B("split", "bar float", "rounded pill", "elevated", "normal", "label", "none", "soft", "normal", "10 14 18"),
  cards: B("split center", "float bar", "rounded pill", "elevated", "normal", "label", "none", "none", "normal", "14 18 22"),
  masonry: B("split center", "bar float", "pill rounded", "outline", "normal", "center", "none", "soft", "wide", "12 16 20"),
  sidebar: B("split", "dark", "rounded", "outline", "normal", "label", "none", "soft", "normal", "10 14"),
  immersive: B("split", "bar", "outline pill", "flat", "light", "center", "none", "none", "wide", "0 4 8"),
  swiss: B("split", "line bar", "sharp", "lined", "normal", "line", "none", "lines", "wide", "0"),
  brutal: B("split center", "bar line", "sharp", "outline", "upper", "label", "none", "tint", "normal", "4 6 8"),
  glass: B("center split", "glass float", "pill", "glass", "normal", "center", "mesh", "none", "normal", "18 22 26"),
  clay: B("split center", "float bar", "pill", "elevated", "normal", "center", "none", "none", "normal", "28 32 36"),
  cyber: B("center split", "bar", "sharp", "outline", "upper", "number", "grid", "none", "wide", "2 4"),
  kinetic: B("center", "bar line", "sharp pill", "outline", "upper", "number", "none", "lines", "wide", "0 4"),
  scrolly: B("center", "bar float", "pill rounded", "flat", "light", "center", "none", "none", "normal", "14 20"),
  retro: B("split center", "bar", "sharp", "outline", "normal", "label", "dots", "none", "normal", "0"),
  organic: B("split flip", "bar float", "pill", "outline", "serif", "label", "none", "soft", "normal", "22 28 34"),
};
const FX: Record<string, [string, string, string, string, string, string]> = {
  hero: ["none", "fade", "words", "lift", "reveal", "none"], kinetic: ["none", "none", "none", "lift", "none", "none"], cyber: ["spotlight", "fade", "scramble", "glow", "reveal", "scanlines"],
  scrolly: ["none", "fade", "none", "lift", "none", "none"], glass: ["spotlight", "fade", "none", "tilt", "reveal", "none"], retro: ["none", "none", "none", "lift", "none", "none"],
};
const NOFX: [string, string, string, string, string, string] = ["none", "none", "none", "lift", "none", "none"];

export type UiThemeSpec = { id: string; name: string; tags: string[]; dark: boolean; blurb: string; colors: Theme["colors"]; display: string; body: string; radius: number;
  style: { layout: string; heroArt: string; nav: string; cards: string; buttons: string; motionStyle: string; pattern: string; ornament: string; heading: string; shead: string; width: string };
  look: string; bands: string; fx: Theme["fx"]; motif: string };
const BLURB: Record<string, string> = {
  hero: "a full-screen hero with one giant message, everything after it calm and compact", bento: "every section laid out as bento tiles of mixed sizes, with one dark feature tile",
  split: "a two-halves hero and section titles that stay on the left while the content scrolls", broken: "offset columns, overlapping pictures and staggered cards that break the grid",
  column: "one reading column with big type and rules instead of boxes, like a magazine feature", fpat: "strong left titles and rows read straight across, the way people scan a page",
  zpat: "rows that swap sides, so the eye zig-zags from picture to words down the page", cards: "every item and section intro in even raised cards that lift when pointed at",
  masonry: "staggered columns of different heights, like a pinboard", sidebar: "a fixed side panel with the menu and the page as a workspace beside it",
  immersive: "edge-to-edge pictures, very little chrome and a lot of air", swiss: "a visible column grid, flush-left type, huge numbers and one strong accent",
  brutal: "thick black outlines, hard offset shadows and flat bright fills", glass: "frosted glass panels over a vivid colour field",
  clay: "puffy, rounded pastel shapes with soft inner light", cyber: "neon on black, a glowing grid floor and monospace details",
  kinetic: "huge words that arrive one by one and a running band of words", scrolly: "the hero holds still as a stage and fades as the story scrolls on, with a progress line",
  retro: "window frames with title bars, pixel type and chunky bevels", organic: "warm paper, soft blob pictures, serif type and curved section edges",
};
/** Twenty themes for one UI style, for a template: ids `${prefix}-ui-${style}-${family}`. */
export function uiThemeSpecs(prefix: string, style: UiStyle): UiThemeSpec[] {
  const b = BUILD[style.key], F = FONTS[style.key];
  return FAMILIES.map(([fam], i) => {
    const c = uiColors(style.key, i), [display, body] = F[i % F.length];
    const fx = FX[style.key] || NOFX;
    return {
      id: `${prefix}-ui-${style.key}-${fam.toLowerCase()}`, name: `${style.name.split(" / ")[0]} · ${fam}`, tags: [style.tag, "UI style", c.dark ? "Dark" : "Light", "Modern"], dark: c.dark,
      blurb: `${style.name}: ${BLURB[style.key]}. ${fam} colours${c.dark ? " on a dark page" : ""}.`,
      colors: { bg: c.bg, surface: c.surface, deep: c.deep, text: c.text, soft: c.soft, line: c.line, c1: c.c1, c2: c.c2, c3: c.c3 },
      display, body, radius: b.radius[i % b.radius.length],
      style: { layout: b.layouts[i % b.layouts.length], heroArt: "default", nav: b.navs[i % b.navs.length], cards: b.cards, buttons: b.buttons[i % b.buttons.length], motionStyle: style.key === "kinetic" || style.key === "scrolly" ? "fade" : "rise", pattern: b.pattern, ornament: "none", heading: b.heading, shead: b.shead, width: b.width },
      look: style.key, bands: b.bands, fx: { cursor: fx[0], loader: fx[1], textfx: fx[2], hoverfx: fx[3], scrollfx: fx[4], overlay: fx[5] } as Theme["fx"], motif: "geometric",
    };
  });
}
/** Twenty families for Neumorphism and Spatial UI themes: an accent hue per family (the look's own colours do the rest). */
export const UI_FAMILIES = FAMILIES;

/** The hue and strength of a colour (for building a UI style theme from a kind of business's own accent). */
export function hueOf(hex: string): [number, number] {
  const [r, g, b] = rgb(hex).map((x) => x / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (!d) return [0, 0];
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4, l = (mx + mn) / 2;
  return [Math.round((h * 60 + 360) % 360), d / (1 - Math.abs(2 * l - 1))];
}
/** Styles whose look depends on their own typeface; the rest take the kind of business's fonts. */
const OWN_FONT = new Set(["retro", "cyber", "kinetic", "swiss"]);
/** One UI style theme for one kind of business: its hue and fonts come from that kind's own themes. */
export function uiKindSpec(prefix: string, style: UiStyle, kind: string, kslug: string, i: number, hue: number, satK: number, display: string, body: string): UiThemeSpec {
  const b = BUILD[style.key], F = FONTS[style.key], fx = FX[style.key] || NOFX, c = uiColors(style.key, i, hue, satK);
  const [d0, b0] = OWN_FONT.has(style.key) ? F[i % F.length] : [display, body];
  return {
    id: `${prefix}-ui-${style.key}-${kslug}`, name: `${kind} · ${style.name.split(" / ")[0]}`, tags: [kind, style.tag, "UI style", c.dark ? "Dark" : "Light", "Modern"], dark: c.dark,
    blurb: `${style.name} for ${kind.toLowerCase()}: ${BLURB[style.key]}.`,
    colors: { bg: c.bg, surface: c.surface, deep: c.deep, text: c.text, soft: c.soft, line: c.line, c1: c.c1, c2: c.c2, c3: c.c3 },
    display: d0, body: OWN_FONT.has(style.key) ? body : b0, radius: b.radius[i % b.radius.length],
    style: { layout: b.layouts[i % b.layouts.length], heroArt: "default", nav: b.navs[i % b.navs.length], cards: b.cards, buttons: b.buttons[i % b.buttons.length], motionStyle: style.key === "kinetic" || style.key === "scrolly" ? "fade" : "rise", pattern: b.pattern, ornament: "none", heading: b.heading, shead: b.shead, width: b.width },
    look: style.key, bands: b.bands, fx: { cursor: fx[0], loader: fx[1], textfx: fx[2], hoverfx: fx[3], scrollfx: fx[4], overlay: fx[5] } as Theme["fx"], motif: "geometric",
  };
}
/** hex turned round the colour wheel by deg, keeping its lightness and strength. */
export function spin(hex: string, deg: number): string {
  const [r, g, b] = rgb(hex).map((x) => x / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return hex.toUpperCase();
  const s = d / (1 - Math.abs(2 * l - 1)), h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return hsl(h * 60 + deg, s * 100, l * 100);
}
