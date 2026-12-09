// Page DNA: seven layout "genes" that rearrange a site's sections (drawn by src/fx/dna.js, synced as assets/dna.js).
// Each theme has its own DNA, different from every other theme of its type; a site gets its theme's DNA, varied by the
// site itself ("every site unique"), and can change, lock or shuffle the genes under Theme & layout → Layout → Page DNA.
// Content.theme.dna holds the site's genes; a site without one keeps exactly the layout it always had.

export type Dna = { head: string; cards: string; flow: string; pics: string; rhythm: string; edge: string; mark: string };
export type GeneKey = keyof Dna;
export const GENES: { key: GeneKey; label: string; hint: string; options: [string, string][] }[] = [
  { key: "head", label: "Section titles", hint: "Where each section's title sits.", options: [["top", "On top"], ["side", "In a column beside the content"], ["center", "Centred"], ["big", "Oversized"]] },
  { key: "cards", label: "Cards and lists", hint: "Services, work, team, products, offers and events.", options: [["grid", "Even grid"], ["bento", "Bento: one big tile"], ["stagger", "Staggered"], ["rail", "Sideways row that scrolls"], ["rows", "Rows, no boxes"]] },
  { key: "flow", label: "Picture and text", hint: "Which side pictures sit on.", options: [["std", "As designed"], ["mirror", "Swapped everywhere"], ["zigzag", "Swapped every other section"]] },
  { key: "pics", label: "Picture shapes", hint: "The pictures inside sections (the first screen keeps its own frame).", options: [["soft", "As designed"], ["round", "Round"], ["arch", "Arch"], ["slant", "Slanted"], ["square", "Square"]] },
  { key: "rhythm", label: "Rhythm", hint: "How tall sections are, one after another.", options: [["even", "Even"], ["bigsmall", "Big, small, big"], ["dense", "Compact"], ["airy", "Airy"]] },
  { key: "edge", label: "Section edges", hint: "How one section meets the next.", options: [["straight", "Straight"], ["panels", "Rounded panels"], ["overlap", "First section overlaps the top"], ["curve", "Curved tops"], ["slant", "Slanted"]] },
  { key: "mark", label: "Section marks", hint: "A small mark with each title.", options: [["none", "None"], ["index", "Numbers (01, 02…)"], ["rule", "A rule above"]] },
];
const KEYS = GENES.map((g) => g.key);
const N = GENES.reduce((n, g) => n * g.options.length, 1); // 18,000

/** A clean DNA from whatever content holds (unknown values dropped); null when there is none. */
export function cleanDna(x: any): Dna | null {
  if (!x || typeof x !== "object") return null;
  const o: any = {};
  for (const g of GENES) { const v = String(x[g.key] || ""); o[g.key] = g.options.some(([k]) => k === v) ? v : g.options[0][0]; }
  return sensible(o as Dna);
}
/** Keeps combinations that read well: slanted edges need room (never with the compact rhythm), and an overlapping first
 *  section wants the title above it (a side column pressed under the first screen looks cramped). */
function sensible(d: Dna): Dna {
  const o = { ...d };
  if (o.edge === "slant" && o.rhythm === "dense") o.rhythm = "even";
  if (o.edge === "overlap" && o.head === "side" && o.flow === "zigzag") o.flow = "mirror";
  return o;
}
/** The DNA for combination number n (mixed radix over the genes). */
function fromIndex(n: number): Dna {
  const o: any = {}; let r = ((n % N) + N) % N;
  for (const g of GENES) { o[g.key] = g.options[r % g.options.length][0]; r = Math.floor(r / g.options.length); }
  return sensible(o as Dna);
}
/** A well-mixed 32-bit hash (FNV-1a, then a MurmurHash3 finish so near-identical seeds spread apart). */
const hash = (s: string) => {
  let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0;
};

/** A theme's own DNA: from its place in its type's list, stepped through the combinations by a large prime so no two
 *  themes of a type share one and neighbours differ in every gene. The first theme of a list (n = 0) is not the plain
 *  layout: the step starts one in. */
export function themeDna(position: number): Dna {
  return VALID[(((position + 1) * STEP + 4111) % VALID.length + VALID.length) % VALID.length];
}
/** The combinations that need no adjusting (so two themes can never end up with the same one), and a step through them
 *  that shares no factor with their count (each position then lands on a different one). */
const VALID: Dna[] = (() => { const out: Dna[] = []; for (let n = 0; n < N; n++) { const d = fromIndex(n), raw = rawIndex(n); if (KEYS.every((k) => d[k] === raw[k])) out.push(d); } return out; })();
function rawIndex(n: number): Dna { const o: any = {}; let r = n; for (const g of GENES) { o[g.key] = g.options[r % g.options.length][0]; r = Math.floor(r / g.options.length); } return o as Dna; }
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const STEP = [7919, 7927, 7933, 7937, 7949, 7951, 7963].find((p) => gcd(p, VALID.length) === 1) || 1;

/** Every site unique: the theme's DNA with four of its genes redrawn from the site's own seed (its name, id or number),
 *  so two sites on the same theme differ while keeping most of the theme's character. */
export function siteDna(base: Dna, seed: string): Dna {
  const o: any = { ...base }, order = GENES.map((g, i) => ({ g, k: hash("dna:" + seed + ":" + i) })).sort((a, b) => a.k - b.k);
  // four different genes, each drawn from the site's seed (it may land on the theme's own value: then that gene stays)
  order.slice(0, 4).forEach(({ g }, j) => { o[g.key] = g.options[hash(seed + ":" + g.key + ":" + j) % g.options.length][0]; });
  return sensible(o as Dna);
}

/** A fresh draw for every gene not locked, within the allowed options (never the same as now in at least one unlocked gene). */
export function shuffleDna(cur: Dna, locked: GeneKey[] = [], p: DnaPrefs = dnaPrefs()): Dna {
  // first every unlocked gene outside the allowed options moves into them (a gene with one option allowed takes that one)
  const start: any = { ...cur };
  for (const g of GENES) { const ok = allowedOf(g.key, p); if (!locked.includes(g.key) && !ok.includes(start[g.key])) start[g.key] = ok[0]; }
  cur = start as Dna;
  const free = GENES.filter((g) => !locked.includes(g.key) && allowedOf(g.key, p).length > 1);
  if (!free.length) return cur;
  for (let n = 0; n < 12; n++) {
    const o: any = { ...cur };
    for (const g of free) { const ok = allowedOf(g.key, p); o[g.key] = ok[Math.floor(Math.random() * ok.length)]; }
    const s = sensible(o as Dna);
    if (free.some((g) => s[g.key] !== cur[g.key])) return s;
  }
  return cur;
}

/* ---- the Studio's choice (Project defaults → Studio → Page DNA), kept in this browser, in the Studio's prefs, and with
   the DIY settings (so DIY websites follow it too) ---- */
const KEY = "site-studio:dna";
/** allow: the options a gene may use (missing: all of them). */
export type DnaPrefs = { on: boolean; unique: boolean; allow?: Partial<Record<GeneKey, string[]>> };
/** A clean choice from whatever was stored (unknown genes and options dropped; a gene always keeps one option at least). */
export function cleanDnaPrefs(x: any): DnaPrefs {
  const o: DnaPrefs = { on: x?.on !== false, unique: x?.unique !== false };
  if (x?.allow && typeof x.allow === "object") {
    const a: Partial<Record<GeneKey, string[]>> = {};
    for (const g of GENES) { const l = Array.isArray(x.allow[g.key]) ? g.options.map(([v]) => v).filter((v) => x.allow[g.key].includes(v)) : []; if (l.length && l.length < g.options.length) a[g.key] = l; }
    if (Object.keys(a).length) o.allow = a;
  }
  return o;
}
let fromDesign: () => any = () => null;
/** Where the DIY settings are read (lib/designs), set by that module, so a DIY page with no choice of its own follows the Studio's. */
export const dnaPrefsFallback = (f: () => any) => { fromDesign = f; };
export const dnaPrefs = (): DnaPrefs => {
  try { const v = localStorage.getItem(KEY); if (v) return cleanDnaPrefs(JSON.parse(v)); } catch { /* none */ }
  try { const d = fromDesign(); if (d && typeof d === "object") return cleanDnaPrefs(d); } catch { /* none */ }
  return { on: true, unique: true };
};
export const setDnaPrefs = (p: DnaPrefs) => { try { localStorage.setItem(KEY, JSON.stringify(cleanDnaPrefs(p))); } catch { /* private mode */ } };
/** The options a gene may use under the Studio's choice. */
export const allowedOf = (g: GeneKey, p: DnaPrefs = dnaPrefs()): string[] => { const all = GENES.find((x) => x.key === g)!.options.map(([v]) => v); const l = p.allow?.[g]; return l && l.length ? all.filter((v) => l.includes(v)) : all; };
/** A DNA kept within the allowed options: a gene outside them moves to an allowed one chosen by the seed (so it stays put). */
export function restrictDna(d: Dna, seed: string, p: DnaPrefs = dnaPrefs()): Dna {
  if (!p.allow) return d;
  const o: any = { ...d };
  for (const g of GENES) { const ok = allowedOf(g.key, p); if (!ok.includes(o[g.key])) o[g.key] = ok[hash(seed + ":allow:" + g.key) % ok.length]; }
  const s = sensible(o as Dna);
  // the pairing rules may only move a gene to an allowed value; otherwise the allowed choice stands
  for (const g of GENES) if (!allowedOf(g.key, p).includes(s[g.key])) s[g.key] = o[g.key];
  return s;
}

/** The DNA a site gets with a theme: the theme's own, varied by the site when "every site unique" is on, within the allowed
 *  options; none when the Studio switched Page DNA off. `position` is the theme's place by its code (-1: unknown, then none). */
export function dnaForSite(position: number, seed: string, p: DnaPrefs = dnaPrefs()): Dna | null {
  if (!p.on || position < 0) return null;
  const base = themeDna(position);
  return restrictDna(p.unique && seed ? siteDna(base, seed) : base, seed || "theme:" + position, p);
}
/** A seed for a site that doesn't have one yet (kept in content.theme.dnaSeed, so its DNA stays its own). */
export const newSeed = () => Math.random().toString(36).slice(2, 10);
