// "Modify web components": the admin menu's tree of a site's pages and the components on each one. A component opens
// only its own settings (cards taken from the template's sections); a page's components can be put in another order,
// taken off and added back. Every setting stays where the schema keeps it: this only arranges how it is reached.
import type { Card } from "../schema/types";

export type CardRef = { card: Card; cat: string };
export type CompDef = {
  id: string; label: string;
  /** The cards it edits: a section's id and the titles of its cards (no titles: every card not taken by another component). */
  from?: [cat: string, titles?: string[]][];
  /** A whole section opened as it is (a panel that isn't made of cards, or as a fallback). */
  open?: string;
  /** What the preview scrolls to: an id, a data-sec or a data-part on the page. */
  part?: string;
  /** Shown or not on the page. Without it the component is always there and can't be taken off. */
  flag?: { on: (c: any) => boolean; set: (c: any, on: boolean) => void };
  /** Listed after the page's movable components and not moved from here (it has its own "where on the page" setting). */
  still?: boolean;
};
export type PageDef = {
  id: string; label: string; file: string;
  showIf?: (c: any) => boolean;
  /** Always first, in this order. */
  fixed?: CompDef[];
  /** The components that can be moved (when `order` is given), taken off and added. */
  parts: CompDef[];
  order?: { get: (c: any) => unknown; set: (c: any, o: string[]) => void };
};
export type TreeDef = {
  /** The menu heading it sits under, and its own name. */
  group: string; label: string;
  head: CompDef; foot: CompDef; pages: PageDef[];
  /** Other pages (made by the owner): opens the section that lists them. */
  more?: { label: string; /** the "+ New page" button (none: no button) */ add?: string; open: string };
  /** A section shown right under the shared header (a personal portfolio's Sections & order). */
  afterHead?: { label: string; open: string };
  /** Sections reached through the tree, left out of the plain menu (only when the tree reaches every card of theirs). */
  covers: string[];
};

const offList = (o: any): string[] => (Array.isArray(o?.off) ? o.off : []);
/** Shown unless listed in obj.off; `also` is a switch the section already has. */
const offFlag = (root: string, key: string, also?: { get: (c: any) => boolean; set: (c: any, v: boolean) => void }) => ({
  on: (c: any) => !offList(c?.[root]).includes(key) && (also ? also.get(c) : true),
  set: (c: any, on: boolean) => { c[root] = c[root] || {}; const off = offList(c[root]).filter((k) => k !== key); if (!on && !also) off.push(key); c[root].off = off; if (also) also.set(c, on); },
});
const sw = (root: string, key = "on") => ({ on: (c: any) => !!c?.[root]?.[key], set: (c: any, on: boolean) => { c[root] = { ...(c[root] || {}), [key]: on }; } });

const STORE: TreeDef = {
  group: "Pages & navigation", label: "Modify web components",
  head: { id: "header", label: "Header and menu", from: [["nav"], ["menu"], ["theme", ["Announcement bar"]]], part: "nav" },
  foot: { id: "footer", label: "Footer", from: [["contact", ["Footer", "Footer link names"]], ["social"]], part: "footer" },
  pages: [
    { id: "home", label: "Home", file: "index.html",
      fixed: [{ id: "hero", label: "Hero", from: [["home"]], part: "hero" }],
      parts: [
        { id: "featured", label: "Featured products", from: [["home", ["Featured products"]]], part: "featured", flag: offFlag("home", "featured") },
        { id: "categories", label: "Categories", from: [["home", ["Categories"]]], part: "categories", flag: offFlag("home", "categories", { get: (c) => !!c?.home?.showCategories, set: (c, v) => { c.home.showCategories = v; } }) },
        { id: "banner", label: "Banner", from: [["home", ["Banner"]]], part: "banner", flag: { on: (c) => !!c?.home?.banner?.show, set: (c, v) => { c.home = c.home || {}; c.home.banner = { ...(c.home.banner || {}), show: v }; } } },
        { id: "reviews", label: "Customer reviews", from: [["home", ["Reviews from Google", "Customer reviews"]]], part: "reviews", flag: offFlag("home", "reviews") },
        { id: "video", label: "Video", open: "video", part: "site-video", flag: sw("video") },
        { id: "wall", label: "Social photo wall", open: "wall", part: "site-wall", flag: sw("wall") },
      ],
      order: { get: (c) => c?.home?.order, set: (c, o) => { c.home = c.home || {}; c.home.order = o; } } },
    { id: "shop", label: "Shop", file: "shop.html", parts: [{ id: "list", label: "Title and product list", from: [["shop"]], part: "main" }] },
    { id: "product", label: "Product", file: "product.html", parts: [{ id: "reviews", label: "Product reviews", from: [["products", ["Product reviews"]]], part: "main" }] },
    { id: "story", label: "Our story", file: "portfolio.html", showIf: (c) => c?.nav?.showPortfolio !== false,
      fixed: [{ id: "intro", label: "Intro", from: [["portfolio"]], part: "intro" }],
      parts: [
        { id: "story", label: "Story and numbers", from: [["portfolio", ["Story", "Numbers"]]], part: "story", flag: offFlag("portfolio", "story") },
        { id: "work", label: "Work", from: [["portfolio", ["Work"]]], part: "work", flag: offFlag("portfolio", "work") },
        { id: "cta", label: "Call to action", from: [["portfolio", ["Call to action"]]], part: "cta", flag: offFlag("portfolio", "cta") },
      ],
      order: { get: (c) => c?.portfolio?.order, set: (c, o) => { c.portfolio = c.portfolio || {}; c.portfolio.order = o; } } },
    { id: "checkout", label: "Checkout", file: "checkout.html?preview=cart", parts: [
      { id: "form", label: "Checkout form", from: [["checkout", ["Form"]]], part: "main" },
      { id: "after", label: "After ordering", from: [["checkout", ["After ordering"]]], part: "main" }] },
    { id: "policies", label: "Policies and contact", file: "policies.html", parts: [
      { id: "policies", label: "Policies", from: [["contact", ["Policies"]]], part: "policies" },
      { id: "contact", label: "Contact details", from: [["contact"]], part: "main" }] },
  ],
  more: { label: "Additional Custom Webpage", open: "static-pages" },
  covers: ["home", "shop", "portfolio", "nav", "menu", "video", "wall", "contact", "social", "static-pages"],
};
export const COMP_TREES: Record<string, TreeDef> = { store: STORE };

/** The order a page's movable components are in: the saved one first, then any it doesn't name, in their usual order. */
export function orderOf(saved: unknown, all: string[]): string[] {
  const o = (Array.isArray(saved) ? saved : []).filter((k, i, a) => typeof k === "string" && all.includes(k) && a.indexOf(k) === i) as string[];
  return o.concat(all.filter((k) => !o.includes(k)));
}

export type Resolved = {
  def: TreeDef;
  /** The cards a component opens (none: it opens a whole section, or isn't available here). */
  cardsOf: (c: CompDef) => CardRef[];
  /** Whether the component can be opened at all in this editor (its section isn't hidden here). */
  usable: (c: CompDef) => boolean;
  pages: PageDef[];
  /** Sections the plain menu can leave out: every card of theirs is reached through the tree. */
  covered: Set<string>;
};
/** The tree against what this editor actually shows (sections hidden for this site or this view drop out). */
export function resolveTree(def: TreeDef, all: CardRef[], cats: Set<string>, content: any): Resolved {
  const every: CompDef[] = [def.head, def.foot, ...def.pages.flatMap((p) => [...(p.fixed || []), ...p.parts])];
  const claimed = new Set<string>(), rest = new Map<string, CompDef>();
  for (const c of every) for (const [cat, titles] of c.from || []) { if (titles) titles.forEach((t) => claimed.add(cat + "\n" + t)); else if (!rest.has(cat)) rest.set(cat, c); }
  const cardsOf = (c: CompDef) => (c.from || []).flatMap(([cat, titles]) => all.filter((x) => x.cat === cat && (titles ? titles.includes(x.card.title) : rest.get(cat) === c && !claimed.has(cat + "\n" + x.card.title))));
  const usable = (c: CompDef) => cardsOf(c).length > 0 || (!!c.open && cats.has(c.open));
  const opened = new Set(every.filter((c) => c.open).map((c) => c.open!)); if (def.more && cats.has(def.more.open)) opened.add(def.more.open); if (def.afterHead && cats.has(def.afterHead.open)) opened.add(def.afterHead.open);
  const covered = new Set(def.covers.filter((cat) => opened.has(cat) || rest.has(cat) || all.filter((x) => x.cat === cat).every((x) => claimed.has(cat + "\n" + x.card.title))));
  const pages = def.pages.filter((p) => (!p.showIf || p.showIf(content)) && [...(p.fixed || []), ...p.parts].some(usable));
  // A page that isn't listed now (switched off) keeps its sections in the plain menu, so nothing becomes unreachable.
  for (const p of def.pages) if (!pages.includes(p)) for (const c of [...(p.fixed || []), ...p.parts]) { (c.from || []).forEach(([cat]) => covered.delete(cat)); if (c.open) covered.delete(c.open); }
  return { def, cardsOf, usable, pages, covered };
}

type NavLike = { id: string; from: string[]; group: string; label: string };
/** The tree for a template: the shop's own, or one made from the site's list of sections (business, restaurant, event,
 *  portfolio: one home page whose sections are the components, in the order and with the switches that list already keeps). */
export function treeFor(tplId: string, content: any, nav: NavLike[]): TreeDef | null {
  if (COMP_TREES[tplId]) return COMP_TREES[tplId];
  const secs: any[] = Array.isArray(content?.sections) ? content.sections.filter((x: any) => x && typeof x.id === "string") : [];
  // Rows of the section list edited on another page: a personal portfolio's kind words and message form (its Query Form page).
  // The entry that orders the sections: "Sections & order".
  const ORDER_ID = tplId === "portfolio" ? "layout" : "pages";
  const ALIAS: Record<string, [string, string]> = tplId === "portfolio" ? { testimonials: ["extras", "Testimonials"], message: ["extras", "Query Form"] } : {};
  const entry = (id: string) => nav.find((e) => e.from.includes(ALIAS[id]?.[0] || id));
  if (!secs.some((x) => entry(x.id))) return null;
  const key = secs.some((x) => "visible" in x) ? "visible" : "show";
  const group = (entry("hero") || entry(secs.find((x) => entry(x.id))!.id))!.group;
  const row = (c: any, id: string) => (Array.isArray(c?.sections) ? c.sections.find((x: any) => x?.id === id) : null);
  const comp = (x: any): CompDef => { const e = entry(x.id)!; return { id: x.id, label: ALIAS[x.id]?.[1] || (e.from.length === 1 ? e.label : x.label || x.navLabel || e.label), open: ALIAS[x.id]?.[0] || x.id, part: x.id,
    flag: { on: (c) => { const r = row(c, x.id); return !!r && r[key] !== false; }, set: (c, on) => { const r = row(c, x.id); if (r) r[key] = on; } } }; };
  const listed = secs.filter((x) => entry(x.id)), heroIn = listed.find((x) => x.id === "hero");
  const fixed: CompDef[] = heroIn || entry("hero") ? [{ id: "hero", label: entry("hero")?.label || "Hero", open: "hero", part: "hero" }] : [];
  const parts = listed.filter((x) => x.id !== "hero").map(comp);
  // Components a site can add that aren't rows of its section list: listed on the page once added, offered under "Add a component" until then.
  const EXTRA: [string, string, string][] = [["video", "Video", "site-video"], ["wall", "Social photo wall", "site-wall"], ["social", "Social links", "footer"]];
  for (const [id, label, part] of EXTRA) if (entry(id) && !secs.some((x) => x.id === id)) parts.push({ id, label, open: id, part, still: true, flag: sw(id) });
  const ids = [...fixed, ...parts].map((c) => c.id);
  return {
    group, label: "Modify web components",
    head: { id: "header", label: "Header and menu", from: [["menu"]], part: "nav" },
    foot: { id: "footer", label: "Footer", open: "footer", part: "footer" },
    pages: [{ id: "home", label: "Home", file: "index.html", fixed, parts,
      order: { get: (c) => (Array.isArray(c?.sections) ? c.sections.map((x: any) => x?.id) : []),
        // the listed sections take the new order in the places they already hold; any other row of the list stays where it is
        set: (c, o) => { if (!Array.isArray(c?.sections)) return; const want = o.filter((id) => c.sections.some((x: any) => x?.id === id)), rows = want.map((id) => c.sections.find((x: any) => x?.id === id)); let k = 0; c.sections = c.sections.map((x: any) => (want.includes(x?.id) ? rows[k++] : x)); } } }],
    // Sections & order right under the header; the site's own pages named as such and added from inside that entry.
    ...(entry(ORDER_ID) ? { afterHead: { label: entry(ORDER_ID)!.label, open: ORDER_ID } } : {}),
    more: { label: "Additional Custom Webpage", open: "static-pages" },
    // only what sits under the same heading leaves the plain menu; a section kept elsewhere (the dishes, the event's schedule) stays there too
    // The footer is always one of the tree's parts (Footer, under the pages), so it never shows a second time under another heading.
    covers: [...[...ids, ...Object.values(ALIAS).map((a) => a[0]), "menu", "static-pages", ORDER_ID].filter((id) => entry(id)?.group === group), ...(entry("footer") ? ["footer"] : [])],
  };
}
