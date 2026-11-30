// The <head> of every exported page: title, description, search and link-preview tags.
// Baked into the HTML (search engines and WhatsApp/Facebook/LinkedIn previews don't run JavaScript),
// by the Studio when it exports or publishes and by the site's own CMS when the owner changes them.
// The templates apply the same values at runtime too (see applyMeta in store.js / index.html).

export type MetaTag = { name: string; content: string };
export type Seo = {
  title?: string; titlePattern?: string; description?: string; keywords?: string; author?: string;
  image?: { path?: string } | null; siteUrl?: string; themeColor?: string; noindex?: boolean; googleVerification?: string; bingVerification?: string; yandexVerification?: string; meta?: MetaTag[];
};

const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const oneLine = (s: unknown) => String(s ?? "").replace(/\s*\n\s*/g, " ").trim();

/** Page file → what the shop calls that page (used in "{page} · {site}"). */
export function storePageLabel(file: string, c: any): string {
  const m: Record<string, string> = {
    "shop.html": c?.shop?.title, "product.html": "Product", "cart.html": c?.nav?.cart, "checkout.html": c?.checkout?.title,
    "portfolio.html": c?.nav?.portfolio, "policies.html": "Policies",
  };
  return oneLine(m[file] || "");
}

/** Business pages in several-page mode: their names from Sections & pages. */
export function bizPageLabel(file: string, c: any): string {
  if (!c?.site?.multiPage) return "";
  const k = file.replace(/\.html$/, "");
  return k === "index" ? "" : oneLine(c?.site?.pageLabels?.[k] || "");
}
/** The page label a template gives a file, for its tab title. */
export const pageLabel = (template: string, file: string, c: any) => (template === "store" ? storePageLabel(file, c) : template === "business" || template === "restaurant" ? bizPageLabel(file, c) : template === "events" ? (file === "register.html" ? oneLine(c?.site?.pageLabels?.register || "Register") : bizPageLabel(file, c)) : "");

/** The tab title for a page: the home page uses the title as typed, other pages follow the pattern. */
export function pageTitle(c: any, file = "index.html", label = ""): string {
  const site = oneLine(c?.seo?.title || c?.brand?.name || c?.brand?.logoText || "");
  if (file === "index.html" || !label) return site;
  const brand = oneLine(c?.brand?.name || c?.brand?.logoText || site);
  return oneLine((c?.seo?.titlePattern || "{page} · {site}").replace(/\{page\}/g, label).replace(/\{site\}/g, brand));
}

/** Absolute site address ("https://…/") for canonical links and share images. */
export function siteBase(c: any, fallback = ""): string {
  const u = String(c?.seo?.siteUrl || fallback || "").trim();
  return /^https?:\/\/[^\s"<>]+$/i.test(u) ? u.replace(/\/?$/, "/") : "";
}

const MARK = /<!-- site-meta -->[\s\S]*?<!-- \/site-meta -->\n?/g;

/** Rewrites a page's <title> and its managed meta block. Safe to run again on an already baked page. */
export function bakeHead(html: string, c: any, opts: { file: string; label?: string; base?: string; bg?: string; assets?: string }): string {
  const s: Seo = c?.seo || {};
  const title = pageTitle(c, opts.file, opts.label);
  const desc = oneLine(s.description);
  const base = siteBase(c, opts.base);
  const url = base ? base + (opts.file === "index.html" ? "" : opts.file) : "";
  const ip = s.image && (s.image as any).path ? String((s.image as any).path).replace(/^\.?\//, "") : "";
  // Photos of a site hosted outside GitHub live in its Supabase storage (opts.assets).
  const img = !ip ? "" : opts.assets && ip.startsWith("assets/uploads/") ? opts.assets + ip : base ? base + ip : "";
  const tags: string[] = [];
  // The browser-tab icon: the uploaded logo (the portfolio: its icon). The page's script refines it once it runs.
  const lg = c?.brand?.logo || c?.brand?.icon, lp = lg && lg.path ? String(lg.path).replace(/^\.?\//, "") : "";
  const icon = lp ? (opts.assets && lp.startsWith("assets/uploads/") ? opts.assets + lp : lp) : lg && /^https:\/\//.test(lg.url || "") ? String(lg.url) : "";
  if (icon) tags.push(`<link rel="icon" href="${esc(icon)}">`);
  const meta = (k: "name" | "property", n: string, v: unknown) => { const t = oneLine(v); if (t) tags.push(`<meta ${k}="${esc(n)}" content="${esc(t)}">`); };
  meta("name", "description", desc);
  meta("name", "keywords", s.keywords);
  meta("name", "author", s.author);
  if (s.noindex) meta("name", "robots", "noindex, nofollow");
  if (/^#[0-9a-f]{3,8}$/i.test(s.themeColor || "")) meta("name", "theme-color", s.themeColor);
  // Search engines' ownership codes; a whole pasted <meta … content="…"> tag gives its content.
  const code = (v: unknown) => { const t = String(v ?? ""); return /content=["']([^"']+)["']/i.exec(t)?.[1] || t; };
  meta("name", "google-site-verification", code(s.googleVerification));
  meta("name", "msvalidate.01", code(s.bingVerification));
  meta("name", "yandex-verification", code(s.yandexVerification));
  if (url && !s.noindex) tags.push(`<link rel="canonical" href="${esc(url)}">`);
  meta("property", "og:type", "website");
  meta("property", "og:title", title);
  meta("property", "og:description", desc);
  meta("property", "og:site_name", c?.brand?.name || c?.brand?.logoText);
  if (url) meta("property", "og:url", url);
  if (img) meta("property", "og:image", img);
  meta("name", "twitter:card", img ? "summary_large_image" : "summary");
  meta("name", "twitter:title", title);
  meta("name", "twitter:description", desc);
  if (img) meta("name", "twitter:image", img);
  for (const m of Array.isArray(s.meta) ? s.meta : []) {
    const n = String(m?.name || "").trim();
    if (!/^[a-z0-9:._-]{1,60}$/i.test(n)) continue;
    meta(/^(og|fb|article|product):/i.test(n) ? "property" : "name", n, m.content);
  }
  if (/^#[0-9a-f]{3,8}$/i.test(opts.bg || "")) tags.push(`<style id="site-boot">html{background:${opts.bg};--bg:${opts.bg}}</style>`);
  // A site with an intro or page transition says so in the page itself, so the very first visit opens on the intro's
  // panel and never on the loading outline (the script reads this before the content has arrived).
  const th = c?.theme || {}, hexOk = (x: unknown) => /^#[0-9a-f]{3,8}$/i.test(String(x || ""));
  const intro = (th.loader && th.loader !== "none" && th.loaderOn !== "menu") || (th.layout === "velocity" && c?.velocity?.preloader !== false && c?.velocity);
  if (intro) tags.push(`<meta name="site-intro" content="${esc([th.loader === "split" ? "split" : "curtain", hexOk(th.introBg) ? th.introBg : hexOk(th.deep) ? th.deep : hexOk(th.bg) ? th.bg : "", hexOk(th.introFg) ? th.introFg : ""].join("|"))}">`);

  let out = html.replace(MARK, "").replace(/<style id="site-boot">[^<]*<\/style>\n?/g, "").replace(/<meta name="description"[^>]*>\n?/gi, "");
  // One <title> only: a page that came with more than one (earlier templates had a stray "<title>Shop</title>") keeps the first.
  let seen = false; out = out.replace(/<title>[^<]*<\/title>\n?/gi, (m) => (seen ? "" : ((seen = true), m)));
  out = out.replace(/<title>[^<]*<\/title>/i, `<title>${esc(title)}</title>\n<!-- site-meta -->\n${tags.join("\n")}\n<!-- /site-meta -->`);
  return out;
}

/** True when anything baked into the pages differs between two versions of the content. */
export function headChanged(a: any, b: any): boolean {
  const pick = (c: any) => JSON.stringify([c?.seo || {}, c?.theme?.bg, c?.theme?.loader, c?.theme?.layout, c?.theme?.introBg, c?.theme?.introFg, c?.theme?.deep, c?.velocity?.preloader, c?.brand?.name, c?.brand?.logoText, c?.shop?.title, c?.nav, c?.checkout?.title, c?.accountPage?.title]);
  return pick(a) !== pick(b);
}
