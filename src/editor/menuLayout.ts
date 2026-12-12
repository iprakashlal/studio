// The admin menus (the Studio's editor and each site's own admin page) list their sections the way the owner works:
// what needs attention now first, then the content, then selling, the look of the site, and the settings last.
// A custom menu saved for the project or site (Studio → Menus) still wins over these defaults.
import type { NavEntry } from "../lib/menus";

/** site: the heading and name in the site's own admin page, where they differ from the Studio's. */
type Row = [id: string, group: string, sub?: string, label?: string, site?: { group?: string; label?: string }];
/** A row as the editor shows it: in the Studio, or (site) in the site's own admin page. */
const rowFor = (r: Row, site?: boolean): [string, string | undefined, string | undefined] => site && r[4] ? [r[4].group || r[1], r[4].group ? undefined : r[2], r[4].label ?? r[3]] : [r[1], r[2], r[3]];
export type MenuLayout = { groups: string[]; rows: Row[]; /** The headings' whole order (before Publish, Settings and Advanced), when it isn't the usual one. */ order?: string[];
  /** Sections placed by these rows even when the Studio saved its own admin menu for this type: "move" (heading and name)
   *  or "name" (the name only); studio: the same, in the Studio only. */ force?: Record<string, "move" | "name">; studio?: Record<string, "move" | "name">;
  /** With a saved admin menu too, leave out the sections the components tree already shows (as the standard menu does). */ treeAlways?: boolean;
  /** Always this menu, in the Studio and the site's own admin alike: a saved admin menu doesn't change it. */ fixed?: boolean };
/** A saved admin menu, with the sections the layout always places (force) moved to their headings. */
export function applyForced(L: MenuLayout | undefined, nav: NavEntry[], site?: boolean): NavEntry[] {
  const how = { ...(L?.force || {}), ...(!site ? L?.studio || {} : {}) };
  return nav.map((e) => { const h = how[e.id]; if (!h) return e; const r = L!.rows.find((x) => x[0] === e.id); if (!r) return e; const [group, sub, label] = rowFor(r, site);
    return h === "name" ? { ...e, label: label || e.label } : { ...e, group, sub, label: label || e.label }; });
}
/** In the order they are shown inside each heading. */
/** Every type ends its menu the same way (as the personal portfolio): insights and search, legal, features, then the
 *  settings and the advanced configuration, with the same names in the Studio and the site's own admin. */
const TAIL: Row[] = [
  ["analytics", "Analytics", undefined, "Insights"], ["seo", "Analytics"],
  ["consent", "Legal content"], ["legal", "Legal content"],
  ["festival", "Features", undefined, "Festival Greeting"], ["languages", "Features"],
  ["cms", "Settings", undefined, "Site studio", { label: "Publish & Handling" }], ["people", "Settings", undefined, "Access Management"], ["backup", "Settings"], ["help", "Settings"], ["account", "Settings"],
  ["code", "Settings", undefined, "Raw code"],
  ["domain", "Advanced configuration"], ["emails", "Advanced configuration"], ["linkedin", "Advanced configuration", undefined, "Import from LinkedIn"], ["features", "Advanced configuration"], ["custom", "Advanced configuration"],
];
const TAIL_GROUPS = ["Analytics", "Legal content", "Features", "Settings"];
const RESTAURANT: Row[] = [
  // Orders & guests: everything that comes in from guests
  ["purchased", "Orders & guests"], ["enquiries", "Orders & guests", undefined, "Table bookings & enquiries"], ["recovery", "Orders & guests"], ["customer-data", "Orders & guests"], ["reviews", "Orders & guests", undefined, "Guest reviews"],
  // Menu & dishes
  ["food", "Menu & dishes", undefined, "Food & drinks menu"], ["specials", "Menu & dishes"], ["offers", "Menu & dishes", undefined, "Offers & set menus"], ["inventory", "Menu & dishes", undefined, "Dish stock"],
  // Online ordering: how a guest orders and pays
  ["ordering", "Online ordering"], ["delivery", "Online ordering"], ["checkout", "Online ordering"], ["payments", "Online ordering"], ["coupons", "Online ordering"], ["users", "Online ordering"], ["orderdelivery", "Online ordering"], ["feeds", "Online ordering", undefined, "Google & Meta feeds"],
  // Hours & contact: what guests look for first
  ["hours", "Hours & contact"], ["contact", "Hours & contact"], ["forms", "Hours & contact"],
  // Look & feel
  ["look", "Look & feel"], ["brand", "Look & feel"],
  // Pages & navigation: the components tree (header, Sections & order, the home page and its sections, the site's own pages)
  ["pages", "Pages & navigation"], ["menu", "Pages & navigation"],
  ["hero", "Pages & navigation", "Sections"], ["highlights", "Pages & navigation", "Sections"], ["about", "Pages & navigation", "Sections"], ["gallery", "Pages & navigation", "Sections"], ["chef", "Pages & navigation", "Sections"], ["events", "Pages & navigation", "Sections"], ["press", "Pages & navigation", "Sections"], ["testimonials", "Pages & navigation", "Sections", "Guest quotes & dish reviews"], ["video", "Pages & navigation", "Sections"], ["wall", "Pages & navigation", "Sections"], ["order", "Pages & navigation", "Sections", "Order links"], ["faq", "Pages & navigation", "Sections"], ["cta", "Pages & navigation", "Sections"],
  ["static-pages", "Pages & navigation"], ["social", "Pages & navigation"], ["footer", "Pages & navigation"],
  ...TAIL,
];

const STORE: Row[] = [
  // Orders & customers: everything that comes in from shoppers
  ["purchased", "Orders & customers"], ["recovery", "Orders & customers"], ["customer-data", "Orders & customers"], ["reviews", "Orders & customers", undefined, "Product reviews"], ["warranty-records", "Orders & customers"], ["warranty", "Orders & customers", undefined, "Warranty & status settings"],
  // Products & stock
  ["products", "Products & stock"], ["categories", "Products & stock"], ["inventory", "Products & stock", undefined, "Stock"],
  // Selling & checkout: how a shopper pays and gets it
  ["pricing", "Selling & checkout"], ["delivery", "Selling & checkout"], ["checkout", "Selling & checkout"], ["payments", "Selling & checkout"], ["coupons", "Selling & checkout"], ["gst", "Selling & checkout"], ["users", "Selling & checkout"], ["orders", "Selling & checkout"], ["connections", "Selling & checkout"], ["feeds", "Selling & checkout", undefined, "Google & Meta feeds"],
  // Look & feel
  ["look", "Look & feel"], ["theme", "Look & feel"],
  // Pages & navigation: "Modify web components" (editor/components.ts) reaches the pages, the header and the footer
  ["home", "Pages & navigation"], ["shop", "Pages & navigation"], ["portfolio", "Pages & navigation"], ["video", "Pages & navigation"], ["wall", "Pages & navigation"], ["nav", "Pages & navigation"], ["menu", "Pages & navigation"], ["static-pages", "Pages & navigation"],
  ["contact", "Pages & navigation"], ["social", "Pages & navigation"],
  ...TAIL,
];
const PORTFOLIO: Row[] = [
  // Pages & navigation: the order and the menu first, then every page (section) in the order it is on the site
  ["layout", "Pages & navigation", undefined, "Sections & order"], ["menu", "Pages & navigation"],
  ["hero", "Pages & navigation", "Pages"], ["about", "Pages & navigation", "Pages"], ["skills", "Pages & navigation", "Pages"], ["work", "Pages & navigation", "Pages"], ["projects", "Pages & navigation", "Pages"], ["learning", "Pages & navigation", "Pages"], ["extras", "Pages & navigation", "Pages", "Query Form"], ["video", "Pages & navigation", "Pages"], ["wall", "Pages & navigation", "Pages"],
  ["static-pages", "Pages & navigation"],
  // Contact & footer and Social links: components of the Home page (the tree shows them), not a heading of their own
  ["contact", "Pages & navigation", "Pages"], ["social", "Pages & navigation"],
  // Look & feel
  ["look", "Look & feel"], ["velocity", "Look & feel"], ["theme", "Look & feel"],
  // Features: festival greetings and languages
  ["festival", "Features", undefined, "Festival Greeting"], ["languages", "Features"],
  // Analytics: how the site is doing and how it shows in search and when shared
  ["analytics", "Analytics", undefined, "Insights"], ["seo", "Analytics"],
  // Legal content
  ["consent", "Legal content"], ["legal", "Legal content"],
  // Settings
  ["cms", "Settings", undefined, "Site studio", { label: "Publish & Handling" }], ["people", "Settings", undefined, "Access Management"], ["backup", "Settings"], ["account", "Settings"],
  ["code", "Settings", undefined, "Raw code"],
  // Advanced configuration (with the sign-in people, email and payment setup the editor adds there)
  ["domain", "Advanced configuration"], ["emails", "Advanced configuration"], ["linkedin", "Advanced configuration", undefined, "Import from LinkedIn"],
  // Chat, badges & code and Custom site & code blocks too
  ["features", "Advanced configuration"], ["custom", "Advanced configuration"],
];

/** Business portfolio: what it sells and what comes in first, then the shared tail. */
const PAGES_TREE = (ids: string[]): Row[] => [["pages", "Pages & navigation"], ["menu", "Pages & navigation"], ...ids.map((id) => [id, "Pages & navigation", "Sections"] as Row), ["static-pages", "Pages & navigation"], ["social", "Pages & navigation"]];
const BUSINESS: Row[] = [
  ["selling", "Selling"], ["coupons", "Selling"], ["clientarea", "Selling"],
  ["enquiries", "Forms & records"], ["forms", "Forms & records"], ["warranty-records", "Forms & records"], ["warranty", "Forms & records"],
  ["look", "Look & feel"], ["brand", "Look & feel"],
  ...PAGES_TREE(["hero", "products", "clients", "services", "stats", "work", "about", "process", "team", "testimonials", "pricing", "faq", "cta", "video", "wall", "contact", "footer"]),
  ...TAIL,
];
/** Event: the event itself and the registrations first, then the shared tail. */
const EVENTS: Row[] = [
  ["event", "Event"], ["schedule", "Event"], ["team", "Event"], ["register", "Event"], ["venue", "Event"], ["gallery", "Event"],
  ["enquiries", "Forms & records"], ["forms", "Forms & records"],
  ["look", "Look & feel"], ["brand", "Look & feel"],
  ...PAGES_TREE(["hero", "about", "services", "stats", "clients", "work", "process", "testimonials", "faq", "cta", "video", "wall", "contact", "footer"]),
  ...TAIL,
];
export const MENU_LAYOUTS: Record<string, MenuLayout> = {
  // The essentials of each type first, then the shared order: Look & feel, Pages & navigation, Analytics, Legal content, Features
  // (then Publish & tools, Settings and Advanced configuration, always last). The same in the Studio and the site's own admin.
  restaurant: { groups: ["Orders & guests", "Menu & dishes", "Online ordering", "Hours & contact", "Look & feel", "Pages & navigation", ...TAIL_GROUPS], rows: RESTAURANT,
    order: ["Orders & guests", "Menu & dishes", "Online ordering", "Hours & contact", "Look & feel", "Pages & navigation", "Analytics", "Legal content", "Features"], fixed: true },
  // Shop: what earns first (orders, products, selling), then the design, the website's pages, the numbers, and the account last.
  store: { groups: ["Orders & customers", "Products & stock", "Selling & checkout", "Look & feel", "Pages & navigation", ...TAIL_GROUPS], rows: STORE,
    order: ["Orders & customers", "Products & stock", "Selling & checkout", "Look & feel", "Pages & navigation", "Analytics", "Legal content", "Features"], fixed: true },
  business: { groups: ["Selling", "Forms & records", "Look & feel", "Pages & navigation", ...TAIL_GROUPS], rows: BUSINESS,
    order: ["Selling", "Forms & records", "Look & feel", "Pages & navigation", "Analytics", "Legal content", "Features"], fixed: true },
  events: { groups: ["Event", "Forms & records", "Look & feel", "Pages & navigation", ...TAIL_GROUPS], rows: EVENTS,
    order: ["Event", "Forms & records", "Look & feel", "Pages & navigation", "Analytics", "Legal content", "Features"], fixed: true },
  portfolio: { groups: ["Pages & navigation", "Look & feel", "Email & chat", "Analytics", "Legal content", "Features", "Settings"], rows: PORTFOLIO,
    order: ["Look & feel", "Pages & navigation", "Email & chat", "Analytics", "Legal content", "Features"],
    treeAlways: true, fixed: true,
    force: { layout: "name", analytics: "move", seo: "move", consent: "move", legal: "move", domain: "move", emails: "move", linkedin: "move", languages: "move", cms: "name", people: "name", code: "name" },
    studio: { festival: "move", features: "move", custom: "move" } },
};

/** The entries regrouped and ordered by a template's layout; anything not placed keeps its own heading after the known ones. */
export function applyLayout(L: MenuLayout, nav: NavEntry[], site?: boolean): NavEntry[] {
  const at = new Map(L.rows.map((x, i) => [x[0], i]));
  const out = nav.map((e) => { const r = L.rows.find((x) => x[0] === e.id); if (!r) return e; const [group, sub, label] = rowFor(r, site); return { ...e, group, sub, label: label || e.label }; });
  const rank = (e: NavEntry) => (at.has(e.id) ? at.get(e.id)! : L.rows.length + nav.findIndex((x) => x.id === e.id));
  return out.slice().sort((a, b) => rank(a) - rank(b));
}
