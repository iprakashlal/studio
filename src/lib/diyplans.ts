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
/** Your own prices (Settings → DIY payments), by plan and website type; a type left out keeps the standard price. */
export type DiyPrices = Partial<Record<DiyPlan, Record<string, number>>>;
export const DIY_KINDS = ["portfolio", "store", "restaurant", "business", "events"];
/** Whole rupees, ₹1 to ₹10,00,000; anything else is left out (the standard price applies). */
export function cleanDiyPrices(x: any): DiyPrices | undefined {
  if (!x || typeof x !== "object") return undefined;
  const o: DiyPrices = {};
  for (const plan of ["self", "studio"] as DiyPlan[]) for (const k of DIY_KINDS) { const v = Math.round(+x?.[plan]?.[k]); if (Number.isFinite(v) && v >= 1 && v <= 1_000_000) (o[plan] ||= {})[k] = v; }
  return Object.keys(o).length ? o : undefined;
}
/** What a plan costs for a website type: your price when you set one, else the standard one. */
export const diyPrice = (plan: DiyPlan, kind: string, own?: DiyPrices | null): number => own?.[plan]?.[kind] || DIY_PRICES[plan]?.[kind] || 0;
