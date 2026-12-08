// Generated from the Theme & layout audit (see applies.ts): per website type and page style, the dropdowns and choices
// that change nothing. Each was tried on several themes of that page style and changed nothing on any of them.
// Regenerate after changing a page style's CSS.
import type { Rule } from "./applies";
export const NOT_APPLICABLE: Record<string, Record<string, Rule>> = {
 "events": {
  "classic": {"opts": {"heroArt": ["disc", "hex"]}},
  "neu": {"opts": {"bands": ["soft", "tint", "gradient", "glow", "dots", "grid"], "buttons": ["rounded", "sharp", "outline"], "cards": ["flat"], "heroArt": ["disc", "hex"], "nav": ["line", "glass", "raised", "topline"], "pattern": ["tint", "paper", "linen", "stone", "photo", "blockprint", "madhubani", "warli", "paisley", "jaali", "temple", "truckart"], "quote": ["bubble", "tint"]}},
  "spatial": {"opts": {"bands": ["soft", "tint", "gradient", "glow", "dots", "grid", "slant", "panel", "outline"], "buttons": ["rounded", "sharp"], "heroArt": ["disc", "hex"], "pattern": ["tint", "paper", "linen", "stone", "photo", "blockprint", "madhubani", "warli", "kolam", "paisley", "jaali", "temple", "truckart"], "quote": ["bubble", "tint"], "width": ["xwide", "full"]}}
 },
 "restaurant": {
  "neu": {"opts": {"bands": ["tint", "gradient", "glow", "dots", "grid"], "buttons": ["rounded", "outline"], "cards": ["flat"], "heroArt": ["hex"], "ornament": ["wheat", "diamond", "steam"], "pattern": ["tint", "paper", "linen", "stone", "photo", "blockprint", "madhubani", "warli", "kolam", "paisley", "jaali", "temple", "truckart"]}},
  "spatial": {"opts": {"bands": ["tint", "gradient", "glow", "dots", "grid", "slant", "panel", "outline"], "buttons": ["rounded"], "ornament": ["wheat", "diamond", "steam"], "pattern": ["tint", "paper", "linen", "stone", "photo", "blockprint", "madhubani", "warli", "kolam", "paisley", "jaali", "temple", "truckart"], "width": ["xwide", "full"]}}
 },
 "store": {
  "neu": {"opts": {"buttons": ["glow", "gradient"]}},
  "spatial": {"opts": {"heroArt": ["tilt"]}}
 }
};
