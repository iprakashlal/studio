// Theme & layout → Layout → "Theme style": restyle a site from a genre (Luxury, Retro, Café, Wedding…) or a UI style
// (Neubrutalism, Glassmorphism, Spatial UI…) without touching its layout. The look comes from a theme of that genre, but only its style is taken (colours, fonts, corners, cards and
// buttons, headings, background pattern, motion and effects); the page style, hero, menu, width, bands, kit, grids and the
// type's own section layouts stay as they are.

import type { Theme } from "./catalog";

/** content.theme keys that are style, not layout (across every website type's themeValues). */
const STYLE_KEYS = ["bg", "surface", "deep", "text", "soft", "line", "c1", "c2", "c3", "glow", "accent", "accent2", "sale", "fontDisplay", "fontBody", "radius", "cards", "buttons",
  "heading", "shead", "pattern", "ornament", "divider", "motionStyle", "motion", "cursor", "loader", "textfx", "hoverfx", "scrollfx", "overlay", "introBg", "introFg", "motif"];

/** The colour keys among them: kept as saved when Colours → “Saved colours” is chosen. */
export const COLOUR_KEYS = ["bg", "surface", "deep", "text", "soft", "line", "c1", "c2", "c3", "glow", "accent", "accent2", "sale", "introBg", "introFg"];
/** Is this background dark? */
export const darkBg = (hex: unknown) => { const n = /^#[0-9a-f]{6}$/i.test(String(hex || "")) ? parseInt(String(hex).slice(1), 16) : 0xffffff; return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 < 0.45; };

/** Tags that name a page layout or a family of themes, not a genre: left out of the list. */
const NOT_GENRES = new Set(["Neumorphism", "Spatial UI", "Hero-Centric", "UI style", "Bento Grid", "Split-Screen", "Broken Grid", "Single-Column", "F-Pattern", "Z-Pattern", "Card Grid", "Masonry", "Sidebar",
  "Immersive", "Swiss Style", "Neubrutalism", "Glassmorphism", "Claymorphism", "Cyber-Tech", "Kinetic Type", "Scrollytelling", "Retro Y2K", "Organic Serif", "3D world", "Signature", "Picaffectz", "Motion", "Animated"]);
/** Genres that describe a mood rather than a kind of site: listed first, in this order. */
const MOODS = ["Effortless", "Light", "Dark", "Minimal", "Modern", "Bold", "Classy", "Classic", "Elegant", "Luxury", "Playful", "Calm", "Warm", "Nature", "Retro", "Tech", "Craft", "Indian", "Festive"];

/** UI styles, worn as a skin (content.theme.skin → html[data-skin], drawn by assets/skins.js, and by assets/looks.js and
 *  assets/uistyles.js where they have richer rules): a whole visual language over the page style the site already has.
 *  Each brings the colours and type of a theme that suits it: one made for that style when the type has some (`tag`), else
 *  the type's themes best matching `like`; with none, the site keeps its colours. `only`: types whose pages draw it. */
const SKINS: { look: string; label: string; tag?: string; like: string[]; dark?: boolean; only?: string[] }[] = [
  { look: "nbsoft", label: "Neubrutalism (Soft)", tag: "Neubrutalism", like: ["Bold", "Playful"] },
  { look: "raw", label: "Raw Brutalism", like: ["Minimal", "Bold"] },
  { look: "clay", label: "Claymorphism", tag: "Claymorphism", like: ["Playful", "Calm"] },
  { look: "skeuo", label: "Skeuomorphism", like: ["Warm", "Classic", "Classy"] },
  { look: "neu", label: "Neumorphism (Soft UI)", tag: "Neumorphism", like: ["Calm", "Minimal"] },
  { look: "spatial", label: "Spatial UI", tag: "Spatial UI", like: ["Modern", "Calm"] },
  { look: "retro", label: "Retro / Y2K", tag: "Retro Y2K", like: ["Retro", "Playful"] },
  { look: "memphis", label: "Memphis Design", like: ["Playful", "Bold", "Festive"] },
  { look: "glass", label: "Glassmorphism", tag: "Glassmorphism", like: ["Modern", "Calm"] },
  { look: "modular", label: "Bento Grid (Modular UI)", like: ["Modern", "Minimal"] },
  { look: "flat", label: "Flat / Material Design", like: ["Modern", "Light"] },
  { look: "swiss", label: "Swiss / International Typographic", tag: "Swiss Style", like: ["Minimal", "Bold"] },
  { look: "linear", label: "Dark Tech / Linear", like: ["Dark", "Tech", "Minimal"], dark: true },
  { look: "editorial", label: "Editorial / Magazine", like: ["Classy", "Elegant", "Minimal"] },
  { look: "cyber", label: "Cyber-Tech", tag: "Cyber-Tech", like: ["Dark", "Tech"], dark: true, only: ["business"] },
  { look: "organic", label: "Organic Serif", tag: "Organic Serif", like: ["Nature", "Warm"], only: ["business"] },
  { look: "kinetic", label: "Kinetic Type", tag: "Kinetic Type", like: ["Bold", "Modern"], only: ["business"] },
];
/** Types whose pages wear skins (the portfolio's page layouts are each drawn their own way). */
const SKINNED = ["business", "restaurant", "events", "store"];
/** A UI style's choice in the list ("ui:nbsoft"), and back. */
export const uiChoice = (look: string) => "ui:" + look;
export const uiLookOf = (choice: string) => (choice.startsWith("ui:") ? choice.slice(3) : "");

/** The UI styles a type offers, each with the themes whose colours and type suit it (best first; may be none). */
export function uiStylesOf(kind: string, themes: Theme[]): { look: string; label: string; themes: Theme[] }[] {
  if (!SKINNED.includes(kind)) return [];
  return SKINS.filter((s) => !s.only || s.only.includes(kind)).map((s) => {
    const made = s.tag ? themes.filter((t) => (t.tags || []).includes(s.tag!)) : [];
    const score = (t: Theme) => s.like.filter((g) => (t.tags || []).includes(g)).length + (s.dark === undefined || !!t.dark === s.dark ? 0 : -9);
    const like = made.length ? made : themes.map((t) => [t, score(t)] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 24).map(([t]) => t);
    return { look: s.look, label: s.label, themes: like };
  });
}

/** The genres a list of themes offers: moods first, then the kinds of site, A to Z. */
export function genresOf(themes: Theme[]): { moods: string[]; kinds: string[] } {
  const all = new Set(themes.flatMap((t) => t.tags || []).filter((g) => !NOT_GENRES.has(g)));
  return { moods: MOODS.filter((m) => all.has(m)), kinds: [...all].filter((g) => !MOODS.includes(g)).sort((a, b) => a.localeCompare(b)) };
}

/** The themes of a genre, the ones as light or dark as the site now first (so the switch is gentle unless asked for). */
export function themesOfGenre(themes: Theme[], genre: string, dark: boolean): Theme[] {
  const of = themes.filter((t) => (t.tags || []).includes(genre));
  return genre === "Light" || genre === "Dark" ? of : [...of.filter((t) => !!t.dark === dark), ...of.filter((t) => !!t.dark !== dark)];
}

/** Only the style part of a theme's values: never its layout or page style. */
export function styleOnly(values: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(values).filter(([k]) => STYLE_KEYS.includes(k)));
}

/** The site's style as it was when the editor opened it (its last saved state), per content object: “Current saved theme”. */
const saved = new WeakMap<object, Record<string, unknown>>();
export function savedStyle(theme: Record<string, unknown>): Record<string, unknown> {
  if (!saved.has(theme)) saved.set(theme, Object.fromEntries([...STYLE_KEYS, "skin", "genre", "genreAt"].map((k) => [k, theme[k]])));
  return saved.get(theme)!;
}
