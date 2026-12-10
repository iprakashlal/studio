// The Picaffectz system's eye for pictures: which picture of the owner's present website belongs where on the new one.
// No AI: each picture is identified by what the page itself says about it (its description, the heading or caption
// beside it, its file name) and by its size. A picture nothing is known about is only ever used in a gallery or as the
// top picture, never put beside an item it might not show.
import { wordsOf } from "./reader";

export type PagePic = { url: string; alt?: string; /** The heading or caption nearest to it on the page. */ near?: string; /** "logo": in the page's header or named a logo. "share": the page's share image. */ kind?: string; /** Its real size, once it has been opened. */ w?: number; h?: number };
export type Placed = { logo: string; /** One for each item, "" where none is known to show it. */ items: string[]; /** The page's main picture(s), best first. */ top: string[]; /** The person's own picture (a portfolio). */ portrait: string; gallery: string[] };

const JUNK = /(icon|avatar|badge|payment|visa|mastercard|upi|flag|emoji|arrow|loader|loading|placeholder|sprite|pixel|facebook|instagram|whatsapp|twitter|linkedin|youtube|pinterest|gravatar|captcha|qr[-_]?code|app[-_]?store|google[-_]?play|star|rating|button)/i;
const fileWords = (url: string) => { try { return decodeURIComponent(new URL(url).pathname.split("/").pop() || "").replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[-_+.]|\d{3,}|[a-f0-9]{16,}/gi, " "); } catch { return ""; } };
/** Everything the page says about a picture, as words. */
export const picWords = (p: PagePic) => new Set(wordsOf(`${p.alt || ""} ${p.near || ""} ${fileWords(p.url)}`));

export function placePics(kind: string, pics: PagePic[], itemNames: string[], brand = ""): Placed {
  const out: Placed = { logo: "", items: itemNames.map(() => ""), top: [], portrait: "", gallery: [] };
  const said = (p: PagePic) => `${p.alt || ""} ${fileWords(p.url)}`;
  const big = (p: PagePic, min: number) => !p.w || !p.h || (p.w >= min && p.h >= min * 0.6);
  let rest = pics.filter((p) => p && /^https:\/\//.test(p.url));
  // the logo: named one, or the picture in the page's header (small ones are fine here)
  const lg = rest.find((p) => /\blogo\b|brand[-_ ]?mark/i.test(said(p))) || rest.find((p) => p.kind === "logo");
  if (lg) { out.logo = lg.url; rest = rest.filter((p) => p !== lg); }
  rest = rest.filter((p) => !JUNK.test(said(p)) && big(p, 180));
  // each item: the picture whose own description, caption or file name names it (every word of a short name, most of a long one)
  const taken = new Set<PagePic>();
  itemNames.forEach((name, i) => {
    const want = [...new Set(wordsOf(name))]; if (!want.length) return;
    const need = want.length <= 2 ? want.length : Math.ceil(want.length * 0.6);
    let best: PagePic | null = null, bestV = 0;
    for (const p of rest) { if (taken.has(p) || p.kind === "share") continue; const has = picWords(p), n = want.filter((w) => has.has(w)).length; if (n < need) continue; const own = new Set(wordsOf(p.alt || "")), v = n / want.length + want.filter((w) => own.has(w)).length / want.length * 0.5; if (v > bestV) { best = p; bestV = v; } }
    if (best) { out.items[i] = best.url; taken.add(best); }
  });
  rest = rest.filter((p) => !taken.has(p));
  const area = (p: PagePic) => (p.w || 0) * (p.h || 0);
  if (kind === "portfolio") {
    const me = wordsOf(brand), por = rest.find((p) => /portrait|profile|headshot|founder|about[-_ ]?me|\bme\b|author/i.test(said(p)) || (me.length > 0 && me.every((w) => picWords(p).has(w))));
    if (por) { out.portrait = por.url; rest = rest.filter((p) => p !== por); }
  }
  // the top picture: one the page calls its hero, banner or cover; else its share image; else its largest wide picture
  const wide = (p: PagePic) => !p.w || !p.h || p.w >= p.h * 1.15;
  const hero = rest.filter((p) => /hero|banner|cover|slider|slide|header|home|main/i.test(said(p)) && big(p, 480));
  const share = rest.filter((p) => p.kind === "share");
  const largest = [...rest].filter((p) => wide(p) && big(p, 600) && area(p) > 0).sort((a, b) => area(b) - area(a));
  out.top = [...new Set([...hero, ...share, ...largest])].slice(0, 2).map((p) => p.url);
  out.gallery = rest.filter((p) => !out.top.includes(p.url) && big(p, 320)).slice(0, 8).map((p) => p.url);
  return out;
}
