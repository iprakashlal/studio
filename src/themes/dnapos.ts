// A theme's Page DNA (themes/dna.ts) comes from its stable code (T-07, B-12, R-003, E-0042): codes never move, so a
// theme keeps its layout even when other themes are added or retired.
import { themeCode } from "./codes";
import { dnaForSite, themeDna, type Dna } from "./dna";
import type { Theme } from "./catalog";

export const dnaPos = (t: Pick<Theme, "id"> | null | undefined): number => { if (!t) return -1; const n = parseInt(themeCode(t).replace(/\D/g, ""), 10); return Number.isFinite(n) && n > 0 ? n - 1 : -1; };
/** The theme's own DNA (shown on its gallery card). */
export const themeDnaOf = (t: Pick<Theme, "id"> | null | undefined): Dna | null => { const p = dnaPos(t); return p < 0 ? null : themeDna(p); };
/** The DNA a site gets with this theme: the theme's own, varied by the site's seed (when "every site unique" is on). */
export const siteDnaFor = (t: Pick<Theme, "id"> | null | undefined, seed: string): Dna | null => dnaForSite(dnaPos(t), seed);
