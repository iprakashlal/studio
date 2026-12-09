// DIY: once a website made from a DIY submission is approved, its customer chooses who edits it from then on, and pays
// once for it: themselves (they get the site's admin page, and can connect their own domain) or the Studio (Picaffectz
// makes the changes; they see a preview link and can ask for changes three times). The prices are in rupees, by website
// type. The database works out what to charge from this same table; the page only shows it.
export type DiyPlan = "self" | "studio";
export const DIY_PRICES: Record<DiyPlan, Record<string, number>> = {
  self: { portfolio: 500, store: 1000, restaurant: 1000, business: 1000, events: 500 },
  studio: { portfolio: 1000, store: 1500, restaurant: 1500, business: 1500, events: 1000 },
};
export const DIY_PLAN_NAME: Record<DiyPlan, string> = { self: "I'll edit it myself", studio: "Picaffectz edits it for me" };
/** How many change requests a customer on the "Picaffectz edits it" plan can send. */
export const DIY_NOTES_MAX = 3;
/** The add-on packages a DIY customer picks after their plan: what the site's own admin page offers (Settings → Project
 *  defaults → Site admin Features). Added to the plan's price; Basic is included at no extra cost unless priced. */
export type DiyPkg = "basic" | "pro" | "ultimate";
export const DIY_PKGS: DiyPkg[] = ["basic", "pro", "ultimate"];
export const DIY_PKG_NAME: Record<DiyPkg, string> = { basic: "Basic", pro: "Pro", ultimate: "Ultimate" };
export const DIY_PKG_PRICES: Record<DiyPkg, Record<string, number>> = {
  basic: { portfolio: 0, store: 0, restaurant: 0, business: 0, events: 0 },
  pro: { portfolio: 300, store: 500, restaurant: 500, business: 500, events: 300 },
  ultimate: { portfolio: 700, store: 1000, restaurant: 1000, business: 1000, events: 700 },
};
/** How many themes a package lets the owner switch between (1: the current one; 0: all), unless the Studio set its own. */
export const DIY_PKG_THEMES: Record<DiyPkg, number> = { basic: 1, pro: 3, ultimate: 7 };
export const pkgThemes = (v: any, p: DiyPkg): number => { const n = v?.themes?.[p]; return n === 0 || n === 1 || n === 3 || n === 7 ? n : DIY_PKG_THEMES[p]; };
/** Your own prices (Settings → DIY payments), by plan and website type; a type left out keeps the standard price.
 *  pkg: the add-on packages' prices (₹0 allowed). */
export type DiyPrices = Partial<Record<DiyPlan, Record<string, number>>> & { pkg?: Partial<Record<DiyPkg, Record<string, number>>> };
export const DIY_KINDS = ["portfolio", "store", "restaurant", "business", "events"];
/** Whole rupees, ₹1 to ₹10,00,000; anything else is left out (the standard price applies). */
export function cleanDiyPrices(x: any): DiyPrices | undefined {
  if (!x || typeof x !== "object") return undefined;
  const o: DiyPrices = {};
  for (const plan of ["self", "studio"] as DiyPlan[]) for (const k of DIY_KINDS) { const v = Math.round(+x?.[plan]?.[k]); if (Number.isFinite(v) && v >= 1 && v <= 1_000_000) (o[plan] ||= {})[k] = v; }
  for (const p of DIY_PKGS) for (const k of DIY_KINDS) { const raw = x?.pkg?.[p]?.[k]; if (raw === undefined || raw === null || raw === "") continue; const v = Math.round(+raw); if (Number.isFinite(v) && v >= 0 && v <= 1_000_000) ((o.pkg ||= {})[p] ||= {})[k] = v; }
  return Object.keys(o).length ? o : undefined;
}
/** A coupon for DIY payments (Settings → DIY Studio → DIY payments): a code of letters and digits, and how much it takes
 *  off the total (10% to 100%, in tens). 100% means nothing is paid: the customer just proceeds. */
export type DiyCoupon = { code: string; pct: number };
export const COUPON_PCTS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
/** A code as it is kept and compared: capitals and digits only, 3 to 20 long ("" when it isn't one). */
export const couponCode = (v: unknown): string => { const c = String(v ?? "").trim().toUpperCase().replace(/[\s-]/g, ""); return /^[A-Z0-9]{3,20}$/.test(c) ? c : ""; };
export function cleanDiyCoupons(x: any): DiyCoupon[] | undefined {
  if (!Array.isArray(x)) return undefined;
  const out: DiyCoupon[] = [];
  for (const r of x) { const code = couponCode(r?.code), pct = Math.round(+r?.pct); if (code && COUPON_PCTS.includes(pct) && !out.some((o) => o.code === code)) out.push({ code, pct }); if (out.length >= 50) break; }
  return out.length ? out : undefined;
}
/** What a coupon does to a total (whole rupees): what comes off, and what is left to pay. Only a 100% coupon leaves nothing: any other leaves ₹1 or more. */
export const couponOff = (total: number, pct: number) => { const off = pct >= 100 ? total : Math.max(0, Math.min(total - 1, Math.round((total * pct) / 100))); return { off, pay: total - off }; };
/** What a plan costs for a website type: your price when you set one, else the standard one. */
export const diyPrice = (plan: DiyPlan, kind: string, own?: DiyPrices | null): number => own?.[plan]?.[kind] || DIY_PRICES[plan]?.[kind] || 0;
/** What an add-on package costs for a website type: your price when you set one (₹0 counts), else the standard one. */
export const diyPkgPrice = (p: DiyPkg, kind: string, own?: DiyPrices | null): number => { const v = own?.pkg?.[p]?.[kind]; return typeof v === "number" ? v : DIY_PKG_PRICES[p]?.[kind] ?? 0; };
export const isPkg = (x: unknown): x is DiyPkg => x === "basic" || x === "pro" || x === "ultimate";
