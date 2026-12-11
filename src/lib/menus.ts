// Admin menus: the Studio can rename, reorder, regroup and combine the sections of each template's editor
// (Settings → Project defaults → Site Studio Menu). Sites' admin pages get the setting in cms/site.json; the Studio's own editor uses
// it too when "Use in the Studio" is on.
import type { Card, Category } from "../schema/types";

export type MenuItem = { id: string; label?: string; group?: string; into?: string; /** left out of the menu (v2) */ hidden?: boolean };
/** v2 (Project defaults → Site Studio Menu): a layer on the standard menu, items for the site's own admin page and
 *  studioItems for the Studio's editor. Without v: the older replacement menu (from the former Settings → Customize → Admin menus). */
export type MenuCfg = { items: MenuItem[]; studio?: boolean; v?: 2; studioItems?: MenuItem[] };
export type Menus = Record<string, MenuCfg>;

const txt = (v: unknown, n = 40) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
export function cleanMenu(m: any): MenuCfg | undefined {
  if (!m || !Array.isArray(m.items)) return undefined;
  const list = (a: any): MenuItem[] => { const seen = new Set<string>(); return (Array.isArray(a) ? a : []).map((x: any) => ({ id: txt(x?.id, 60), ...(txt(x?.label) ? { label: txt(x.label) } : {}), ...(txt(x?.group, 30) ? { group: txt(x.group, 30) } : {}), ...(txt(x?.into, 60) ? { into: txt(x.into, 60) } : {}), ...(x?.hidden === true ? { hidden: true } : {}) }))
    .filter((x: MenuItem) => /^[\w-]+$/.test(x.id) && !seen.has(x.id) && seen.add(x.id)); };
  const items = list(m.items);
  if (m.v === 2) return { v: 2, items, ...(Array.isArray(m.studioItems) ? { studioItems: list(m.studioItems) } : {}) };
  return { items, ...(m.studio ? { studio: true } : {}) };
}
export function cleanMenus(m: any): Menus {
  const out: Menus = {};
  for (const [k, v] of Object.entries(m && typeof m === "object" ? m : {})) { const c = cleanMenu(v); if (/^[\w-]+$/.test(k) && c && (c.items.length || c.studioItems?.length)) out[k] = c; }
  return out;
}

/** The menu the Studio's editor uses for a type: its v2 Studio list, or an older menu switched on for the Studio. */
export const studioMenu = (c?: MenuCfg): MenuCfg | undefined => (c?.v === 2 ? (c.studioItems?.length ? { v: 2, items: c.studioItems } : undefined) : c?.studio ? c : undefined);
/** The menu a site's own admin page uses: its v2 list for sites, or the older menu. */
export const siteMenu = (c?: MenuCfg): MenuCfg | undefined => (c?.v === 2 ? (c.items.length ? { v: 2, items: c.items } : undefined) : c);

let current: Menus = {};
export const currentMenus = () => current;
export const setCurrentMenus = (m: any) => { current = cleanMenus(m); };

/** A short fingerprint of one template's menu, kept in cms/site.json so Push updates can tell it changed. */
export function menuVersion(m?: MenuCfg): string {
  const s = JSON.stringify(m || null); let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}

export type NavEntry = { id: string; label: string; group: string; sub?: string; desc: string; cards: { card: Card; cat: string }[]; extra: boolean; from: string[] };

/** The editor's menu: the template's sections (and extra panels) after renaming, regrouping, ordering and
 *  combining. A combined section's cards move into the section it was combined into; extras can't combine. */
export function applyMenu(cats: Category[], extras: { id: string; label: string; group: string; desc: string }[], m?: MenuCfg): NavEntry[] {
  const base: NavEntry[] = [
    ...cats.map((c) => ({ id: c.id, label: c.label, group: c.group, sub: c.sub, desc: c.desc, cards: c.cards.map((card) => ({ card, cat: c.id })), extra: false, from: [c.id] })),
    ...extras.map((e) => ({ id: e.id, label: e.label, group: e.group, desc: e.desc, cards: [], extra: true, from: [e.id] })),
  ];
  if (!m?.items?.length) return base;
  const conf = new Map(m.items.map((x) => [x.id, x]));
  const pos = new Map(m.items.map((x, i) => [x.id, i]));
  // Order: items the setting lists, in its order; anything newer keeps its place after the item before it.
  const ordered: NavEntry[] = [];
  const listed = base.filter((e) => pos.has(e.id)).sort((a, b) => pos.get(a.id)! - pos.get(b.id)!);
  const rest = base.filter((e) => !pos.has(e.id)), moved = new Map<string, string>();
  ordered.push(...listed);
  // It also follows that item to the heading the saved menu gave it, when the two share a heading to begin with
  // (a section added to "Selling" after the menu was saved goes where the saved menu put the rest of "Selling").
  for (const e of rest) { const i = base.indexOf(e), prev = base.slice(0, i).reverse().find((x) => ordered.includes(x)); ordered.splice(prev ? ordered.indexOf(prev) + 1 : 0, 0, e);
    const to = prev && prev.group === e.group ? (conf.get(prev.id)?.group || moved.get(prev.id)) : undefined; if (to && to !== e.group) { moved.set(e.id, to); } }
  for (const e of ordered) { const to = moved.get(e.id); if (to) { e.group = to; e.sub = undefined; } }
  for (const e of ordered) { const c = conf.get(e.id); if (c?.label) e.label = c.label; if (c?.group && c.group !== e.group) { e.group = c.group; e.sub = undefined; } }
  // Combine (one level; never into itself, an extra, or a section that is itself combined away).
  const byId = new Map(ordered.map((e) => [e.id, e]));
  const gone = new Set<string>();
  for (const e of ordered) {
    const into = conf.get(e.id)?.into, t = into ? byId.get(into) : undefined;
    if (!t || e.extra || t.extra || t === e || conf.get(t.id)?.into && byId.has(conf.get(t.id)!.into!)) continue;
    t.cards.push(...e.cards); t.from.push(e.id); gone.add(e.id);
  }
  return ordered.filter((e) => !gone.has(e.id));
}
