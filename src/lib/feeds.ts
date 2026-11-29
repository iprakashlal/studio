// Product feeds for Google Merchant Center (Google Shopping, free listings) and Meta Commerce Manager (Facebook and Instagram
// Shops): a shop's products, or a restaurant's or café's dishes, as the files those services fetch on a schedule.
//   google.xml: RSS 2.0 with Google's g: fields (Meta reads this too).
//   meta.csv:   Meta's catalogue columns.
// Made in three places from this one code: when a site is published (feeds/… beside its pages), when the site's admin page
// saves on GitHub, and live by the site's Cloudflare database (GET /feed/<site>/google.xml) for hosted sites.

export type FeedItem = { id: string; title: string; description: string; link: string; image: string; images: string[]; price: number; sale?: number; currency: string; available: boolean; brand: string; condition: string; category: string; googleCategory: string; group?: string };
export type FeedSettings = { on?: boolean; brand?: string; condition?: "new" | "refurbished" | "used"; googleCategory?: string; country?: string; currency?: string; outOfStock?: boolean };

/** The feed settings, cleaned. */
export function feedSettings(c: any): FeedSettings {
  const f = c?.feeds && typeof c.feeds === "object" ? c.feeds : {}, tx = (v: any, n: number) => (typeof v === "string" ? v.replace(/[<>]/g, "").trim().slice(0, n) : "");
  return { on: f.on === true, brand: tx(f.brand, 70), condition: ["new", "refurbished", "used"].includes(f.condition) ? f.condition : "new", googleCategory: tx(f.googleCategory, 200), country: /^[A-Z]{2}$/.test(String(f.country || "")) ? f.country : "IN", currency: /^[A-Z]{3}$/.test(String(f.currency || "")) ? f.currency : "", outOfStock: f.hideSoldOut !== true };
}
export const feedsFor = (template: string) => template === "store" || template === "restaurant";

const SYMBOL: Record<string, string> = { "₹": "INR", "$": "USD", "€": "EUR", "£": "GBP", "¥": "JPY", "AED": "AED", "د.إ": "AED", "S$": "SGD", "A$": "AUD", "C$": "CAD", "Rs": "INR", "Rs.": "INR" };
const num = (v: any) => { const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/[^0-9.]/g, "")); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0; };
const slugify = (s: string) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
const plain = (s: any, n = 5000) => String(s ?? "").replace(/<[^>]*>/g, " ").replace(/[*_#`>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);

/** The items of a shop or a restaurant, with absolute links and pictures. `base` is the site's address ("https://…/"),
 *  `assets` where its pictures are served from (the site itself, or its database for a hosted site). */
export function feedItems(template: string, c: any, base: string, assets = base): FeedItem[] {
  const s = feedSettings(c), brand = s.brand || plain(c?.brand?.name || c?.seo?.title, 70) || "Our shop";
  const pic = (p: any) => { const u = typeof p === "string" ? p : p && typeof p === "object" ? p.src || p.url || "" : ""; return !u || u.startsWith("data:") ? "" : /^https?:\/\//.test(u) ? u : assets + u.replace(/^\/+/, ""); };
  const out: FeedItem[] = [];
  if (template === "store") {
    const cur = s.currency || (/^[A-Z]{3}$/.test(c?.settings?.currency || "") ? c.settings.currency : "INR");
    const cats = new Map<string, string>((Array.isArray(c?.categories) ? c.categories : []).map((x: any) => [String(x?.id), plain(x?.name, 120)]));
    for (const p of Array.isArray(c?.products) ? c.products : []) {
      if (!p || p.hidden === true || p.sample === true) continue;
      const slug = p.slug || slugify(p.name) || p.id, kinds = p.kindsOn && Array.isArray(p.kinds) ? p.kinds.map((k: any) => num(k?.price)).filter(Boolean) : [];
      const price = kinds.length ? Math.min(...kinds) : num(p.price), was = num(p.compareAt); if (!price || !plain(p.name)) continue;
      const out0 = p.stock === "out" || p.stock === 0 || p.stock === "0";
      if (out0 && !s.outOfStock) continue;
      const imgs = (Array.isArray(p.images) ? p.images : [p.image]).map(pic).filter(Boolean);
      out.push({ id: String(p.id || slug), title: plain(p.name, 150), description: plain(p.description || p.short || p.name), link: base + "product.html?p=" + encodeURIComponent(slug),
        image: imgs[0] || "", images: imgs.slice(1, 10), price: was > price ? was : price, sale: was > price ? price : undefined, currency: cur, available: !out0, brand, condition: s.condition || "new",
        category: cats.get(String(p.category)) || plain(p.category, 120), googleCategory: s.googleCategory || "" });
    }
  } else if (template === "restaurant") {
    const sym = String(c?.food?.currency || "").trim(), cur = s.currency || SYMBOL[sym] || (/^[A-Z]{3}$/.test(sym) ? sym : "INR");
    const link = base + (c?.ordering?.on ? "order.html" : "");
    for (const cat of Array.isArray(c?.food?.categories) ? c.food.categories : []) {
      for (const d of Array.isArray(cat?.items) ? cat.items : []) {
        if (!d || !plain(d.name)) continue;
        const vs = Array.isArray(d.variants) ? d.variants.map((v: any) => num(v?.price)).filter(Boolean) : [], price = vs.length ? Math.min(...vs) : num(d.price); if (!price) continue;
        if (d.soldOut && !s.outOfStock) continue;
        const id = slugify(cat.name) + "-" + slugify(d.name), img = pic(d.image) || pic(cat.image);
        out.push({ id, title: plain(d.name, 150), description: plain([d.desc, d.diet === "veg" ? "Vegetarian." : d.diet === "vegan" ? "Vegan." : "", d.allergens ? "Contains: " + d.allergens + "." : ""].filter(Boolean).join(" ")) || plain(d.name),
          link: link + "#" + id, image: img, images: [], price, currency: cur, available: !d.soldOut, brand, condition: "new", category: plain(cat.name, 120), googleCategory: s.googleCategory || "Food, Beverages & Tobacco > Food Items" });
      }
    }
  }
  return out;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const money = (n: number, cur: string) => `${n.toFixed(2)} ${cur}`;

/** Google Merchant Center feed (RSS 2.0, g: namespace). Meta Commerce Manager reads it too. */
export function googleFeed(items: FeedItem[], c: any, base: string): string {
  const s = feedSettings(c), ship = c?.settings && typeof c.settings === "object" ? c.settings : {}, fee = Number(ship.shippingFee);
  const title = plain(c?.brand?.name || c?.seo?.title, 150) || "Products";
  const rows = items.map((i) => [
    `<g:id>${esc(i.id)}</g:id>`, `<g:title>${esc(i.title)}</g:title>`, `<g:description>${esc(i.description)}</g:description>`, `<g:link>${esc(i.link)}</g:link>`,
    i.image ? `<g:image_link>${esc(i.image)}</g:image_link>` : "", ...i.images.map((x) => `<g:additional_image_link>${esc(x)}</g:additional_image_link>`),
    `<g:availability>${i.available ? "in_stock" : "out_of_stock"}</g:availability>`, `<g:price>${money(i.price, i.currency)}</g:price>`, i.sale ? `<g:sale_price>${money(i.sale, i.currency)}</g:sale_price>` : "",
    `<g:brand>${esc(i.brand)}</g:brand>`, `<g:condition>${i.condition}</g:condition>`, `<g:identifier_exists>no</g:identifier_exists>`,
    i.category ? `<g:product_type>${esc(i.category)}</g:product_type>` : "", i.googleCategory ? `<g:google_product_category>${esc(i.googleCategory)}</g:google_product_category>` : "",
    Number.isFinite(fee) && fee >= 0 && ship.shippingFee !== undefined ? `<g:shipping><g:country>${s.country}</g:country><g:price>${money(Number(ship.freeShippingOver) > 0 && i.price >= Number(ship.freeShippingOver) ? 0 : fee, i.currency)}</g:price></g:shipping>` : "",
  ].filter(Boolean).join("")).map((r) => `<item>${r}</item>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>${esc(title)}</title><link>${esc(base)}</link><description>${esc(title)} products</description>\n${rows.join("\n")}\n</channel></rss>\n`;
}

/** Meta Commerce Manager (Facebook and Instagram Shops) catalogue, as CSV. */
export function metaFeed(items: FeedItem[]): string {
  const cols = ["id", "title", "description", "availability", "condition", "price", "sale_price", "link", "image_link", "additional_image_link", "brand", "product_type", "google_product_category"];
  const q = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const rows = items.map((i) => [i.id, i.title, i.description, i.available ? "in stock" : "out of stock", i.condition, money(i.price, i.currency), i.sale ? money(i.sale, i.currency) : "", i.link, i.image, i.images.join(","), i.brand, i.category, i.googleCategory].map((v) => q(String(v ?? ""))).join(","));
  return [cols.join(","), ...rows].join("\n") + "\n";
}

/** Both files for a site, or none when its feeds are off or it isn't a shop or restaurant. */
export function feedFiles(template: string, c: any, base: string, assets = base): { path: string; text: string }[] {
  if (!feedsFor(template) || !feedSettings(c).on || !base) return [];
  const items = feedItems(template, c, base, assets);
  return [{ path: "feeds/google.xml", text: googleFeed(items, c, base) }, { path: "feeds/meta.csv", text: metaFeed(items) }];
}
