// Themes that come with a moving background (assets/fx.js, Theme & layout → Animated background): three in each kind of
// website. Choosing one sets content.theme.animBg, with animBgFrom = the theme's id, so the background goes again when the
// site switches to another theme (assets/natural.js); the owner can change or switch it off in the same list any time.
import type { Theme } from "./catalog";

/** theme id → [moving background, where it shows ("" = the hero, "page" = behind the whole page)] */
export const THEME_ANIMS: Record<string, [string, "" | "page"]> = {
  // personal portfolio
  "midnight-neon": ["fibers", ""], "orbit-lab": ["dotwave", ""], "glass-night": ["wavelines", ""],
  // shop
  "pz-gadget-store": ["fibers", ""], "pz-beauty-aisle": ["ribbons", ""], "pz-fresh-arrivals": ["wavelines", ""],
  // business
  "biz-quantum": ["fibers", ""], "biz-aurora-glass": ["ribbons", ""], "biz-nimbus": ["dotwave", ""],
  // restaurant & café
  "rest-ember-grill": ["dotwave", ""], "rest-velvet-lounge": ["wavelines", ""], "rest-izakaya": ["ribbons", ""],
  // events
  "evt-music-festival-01": ["fibers", ""], "evt-conference-01": ["dotwave", ""], "evt-concert-01": ["wavelines", ""],
};
/** The theme's own moving background as content.theme values ({} for a theme without one). */
export function themeAnimValues(t: Pick<Theme, "id">): Record<string, unknown> {
  const a = THEME_ANIMS[t.id]; return a ? { animBg: a[0], animBgWhere: a[1], animBgFrom: t.id } : {};
}
/** The galleries' filter for these themes. */
export const ANIM_TAG = "Animated";
/** Tags the themes above "Animated" (in place). */
export function tagAnimated<T extends { id: string; tags: string[] }>(list: T[]): T[] {
  for (const t of list) if (THEME_ANIMS[t.id] && !t.tags.includes(ANIM_TAG)) t.tags = [...t.tags, ANIM_TAG];
  return list;
}
