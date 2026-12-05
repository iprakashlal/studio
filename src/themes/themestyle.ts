// Theme & layout → Layout → "Theme style": restyle a site from a genre (Luxury, Retro, Café, Wedding…) without touching its
// layout. The look comes from a theme of that genre, but only its style is taken (colours, fonts, corners, cards and
// buttons, headings, background pattern, motion and effects); the page style, hero, menu, width, bands, kit, grids and the
// type's own section layouts stay as they are.

import type { Theme } from "./catalog";

/** content.theme keys that are style, not layout (across every website type's themeValues). */
const STYLE_KEYS = ["bg", "surface", "deep", "text", "soft", "line", "c1", "c2", "c3", "glow", "accent", "accent2", "sale", "fontDisplay", "fontBody", "radius", "cards", "buttons",
  "heading", "shead", "pattern", "ornament", "divider", "motionStyle", "motion", "cursor", "loader", "textfx", "hoverfx", "scrollfx", "overlay", "introBg", "introFg", "motif"];

/** Tags that name a page layout or a family of themes, not a genre: left out of the list. */
const NOT_GENRES = new Set(["Neumorphism", "Spatial UI", "Hero-Centric", "UI style", "Bento Grid", "Split-Screen", "Broken Grid", "Single-Column", "F-Pattern", "Z-Pattern", "Card Grid", "Masonry", "Sidebar",
  "Immersive", "Swiss Style", "Neubrutalism", "Glassmorphism", "Claymorphism", "Cyber-Tech", "Kinetic Type", "Scrollytelling", "Retro Y2K", "Organic Serif", "3D world", "Signature", "Picaffectz", "Motion", "Animated"]);
/** Genres that describe a mood rather than a kind of site: listed first, in this order. */
const MOODS = ["Light", "Dark", "Minimal", "Modern", "Bold", "Classy", "Classic", "Elegant", "Luxury", "Playful", "Calm", "Warm", "Nature", "Retro", "Tech", "Craft", "Indian", "Festive"];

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

/** Only the style part of a theme's values. */
export function styleOnly(values: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(values).filter(([k]) => STYLE_KEYS.includes(k)));
}
