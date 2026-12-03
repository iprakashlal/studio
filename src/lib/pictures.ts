import { useEffect, useState } from "react";
import { photoKey } from "./photowords";
import { designHost, engineImage, siteDrawDb, stockPhotos, stockPhotoUsed, type StockPhoto } from "./designapi";
import { cfCall } from "./cfdb";
// Pictures for new sites: real photos for the kind of website (from the Studio's photo key), and a calm natural stand-in
// where none is there yet. They stay until the person adds their own.

/** Real photos for a kind of website, from the Studio's own photo key (fixed searches, kept 30 days by its database):
 *  for the Themes gallery previews and a DIY site's empty pictures. Empty when the Studio has no key. */
const kindCache: Record<string, SitePhotoLite[] | Promise<SitePhotoLite[]>> = {};
export type SitePhotoLite = { url: string; thumb: string; by: string; link: string; page: string; alt?: string; src: "unsplash" | "pexels" };
/** kind: a kind of website; or a theme's type key from photoKey ("business:Pharmacy") for photos of that very business, cuisine or event. */
export function kindPhotos(kind: string): Promise<SitePhotoLite[]> {
  const c = kindCache[kind]; if (Array.isArray(c)) return Promise.resolve(c); if (c) return c;
  const i = kind.indexOf(":"), q = i > 0 ? `k=${encodeURIComponent(kind.slice(0, i))}&t=${encodeURIComponent(kind)}` : `k=${encodeURIComponent(kind)}`;
  const p = (async () => {
    try { const h = await designHost(); if (!h) return []; const r = await fetch(`${h.api}/dq/kindphotos/${encodeURIComponent(h.studio)}?${q}`); const j: any = r.ok ? await r.json() : null; return Array.isArray(j?.photos) ? j.photos : []; }
    catch { return []; }
  })().then((l) => { kindCache[kind] = l; dispatchEvent(new Event("studio:kind-photos")); return l; });
  kindCache[kind] = p; return p;
}
/** The photos already fetched for a kind (none yet: an empty list, and kindPhotos starts fetching them). */
export function kindPhotosNow(kind: string): SitePhotoLite[] { const c = kindCache[kind]; if (Array.isArray(c)) return c; if (!c) kindPhotos(kind); return []; }
/** Re-renders when a kind's photos arrive. */
export function useKindPhotos(kind: string): SitePhotoLite[] {
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick((n) => n + 1); addEventListener("studio:kind-photos", f); kindPhotos(kind); return () => removeEventListener("studio:kind-photos", f); }, [kind]);
  return kindPhotosNow(kind);
}
/** Photos for a theme: of the business, cuisine, event or kind of shop its card names, else of its kind of website. */
export function themePhotosNow(kind: string, t?: { tags?: string[]; evt?: { type?: string } } | null): SitePhotoLite[] {
  const key = photoKey(kind, t), own = key ? kindPhotosNow(key) : []; return own.length ? own : kindPhotosNow(kind);
}
/** One of a theme's photos for any seed (a theme id), or "" when there are none. */
export function themePhoto(kind: string, t: { id: string; tags?: string[]; evt?: { type?: string } }, seed = t.id): string { const l = themePhotosNow(kind, t); if (!l.length) return ""; let h = 0; for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0; return l[h % l.length].url; }
/** A photo of the kind for any seed (a theme id), or "" when there are none. */
export function kindPhoto(kind: string, seed: string): string { const l = kindPhotosNow(kind); if (!l.length) return ""; let h = 0; for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0; return l[h % l.length].url; }

/** A calm stand-in where a picture will go (no drawn shapes): the theme's surface with a soft wash of its colour and a fine
 *  paper grain. Real photos replace it as soon as there are some (kindPhotos, or the site's own photo set). */
export function defaultPicture(_subject: string, c: { c1: string; c2: string; bg: string }, _shape: "scene" | "person" = "scene", ratio = 800 / 640): string {
  const W = 800, H = Math.round(W / ratio);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.c1}" stop-opacity=".16"/><stop offset="1" stop-color="${c.c1}" stop-opacity=".04"/></linearGradient><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .07 0"/></filter></defs><rect width="${W}" height="${H}" fill="${c.bg}"/><rect width="${W}" height="${H}" fill="url(#w)"/><rect width="${W}" height="${H}" filter="url(#n)"/></svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}

const STYLE: Record<string, string> = { photo: "professional photograph, natural light, high quality", illustration: "clean modern illustration, vector style", "3d": "soft 3D render, pastel lighting", flat: "flat minimal graphic, simple shapes" };

/** A found photo: its picture, with who took it and a call to make when it is used (see lib/designapi stockPhotos). */
export type PhotoBlob = Blob & { credit?: StockPhoto; used?: () => void };
/** Pictures from a few words: real photos found on Unsplash, or a picture drawn by the Studio's own AI engine. A logo is always drawn
 *  (Unsplash has none); the in-house logo maker (ui/LogoMaker) needs neither. */
const b64Blob = (b: string, type = "image/webp") => { const bin = atob(b), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type }); };
export async function generateImages(prompt: string, o: { /** "unsplash": real photos found on Unsplash. Anything else: the Studio's own AI engine draws it. */ source?: "engine" | "unsplash" | "horde"; style?: string; kind?: "logo" | "photo"; n?: number; signal?: AbortSignal; status?: (t: string) => void } = {}): Promise<Blob[]> {
  const kind = o.kind || "photo", n = Math.max(1, Math.min(4, o.n || 1)), what = prompt.replace(/\s+/g, " ").trim().slice(0, 300);
  if (!what) throw new Error("Describe the picture first.");
  const full = kind === "logo" ? `minimal vector logo mark, ${what}, simple flat icon, centered, plain white background, no text` : `${what}, ${STYLE[o.style || "photo"] || STYLE.photo}, no text, no logo`;
  // Unsplash: real photos for the words as typed (no style words). It has no logos, so a logo is still drawn.
  if (o.source === "unsplash" && kind !== "logo") {
    const h = await designHost().catch(() => null); if (!h) throw new Error("Photos from Unsplash need the Studio's database. Open this from your Studio.");
    o.status?.("Looking on Unsplash…");
    const r = await stockPhotos(h, what, Math.max(n, 4)); if (!r.photos) throw new Error(r.error || "Unsplash found nothing.");
    o.status?.("Fetching the photos…");
    const got = (await Promise.all(r.photos.slice(0, 4).map(async (ph) => { try { const x = await fetch(ph.url, { signal: o.signal }); if (!x.ok) return null; return Object.assign(await x.blob(), { credit: ph, used: () => stockPhotoUsed(h, ph.dl) }) as PhotoBlob; } catch { return null; } }))).filter(Boolean) as PhotoBlob[];
    if (!got.length) throw new Error("The photos couldn't be fetched from Unsplash. Please try again.");
    return got;
  }
  // Drawn by the Studio's own AI engine (Cloudflare AI or the owner's own AI API). There is no other generator behind it.
  const h = await designHost().catch(() => null);
  // A site's own admin page: its site is kept on the Studio's database, which draws (or finds) it with the Studio's settings.
  const sd = !h ? siteDrawDb() : null;
  if (!h && sd) return siteDraw(sd, full, what, n, o);
  if (!h) throw new Error("Pictures are drawn by the Studio's AI engine, which needs the Studio's database. Please upload a picture instead.");
  o.status?.("Drawing…");
  const res = await Promise.all(Array.from({ length: n }, () => engineImage(h, full)));
  if (o.signal?.aborted) throw new Error("Stopped.");
  const got = res.filter((x) => x.image).map((x) => b64Blob(x.image!, "image/jpeg"));
  if (got.length) return got;
  const why = res.find((x) => x.error)?.error;
  throw new Error(why ? "The Studio's AI engine couldn't draw this: " + why : "This Studio's AI engine can't draw pictures. Choose Cloudflare AI or your own AI API under Settings → AI, or use photos from Unsplash. You can also upload a picture.");
}

/** Pictures for a site's own admin page, through the site's database (/ai/draw): drawn by the Studio's AI engine, or photos found
 *  on Unsplash when that is the Studio's choice. */
async function siteDraw(sd: { api: string; site: string }, full: string, words: string, n: number, o: { signal?: AbortSignal; status?: (t: string) => void }): Promise<Blob[]> {
  o.status?.("Drawing…");
  const call = () => cfCall<{ engine?: string; image?: string; photos?: StockPhoto[]; error?: string }>(sd.api, "/ai/draw", { method: "POST", body: JSON.stringify({ site: sd.site, prompt: full, words, n: Math.max(n, 4) }) }).catch((e: any) => ({ error: String(e?.message || "The database didn't answer.") } as any));
  const first = await call();
  if (first.photos?.length) {
    o.status?.("Fetching the photos…");
    const used = (dl: string) => { if (dl) cfCall(sd.api, "/ai/photo-used", { method: "POST", body: JSON.stringify({ dl }) }).catch(() => {}); };
    const got = (await Promise.all(first.photos!.slice(0, 4).map(async (ph: StockPhoto) => { try { const x = await fetch(ph.url, { signal: o.signal }); if (!x.ok) return null; return Object.assign(await x.blob(), { credit: ph, used: () => used(ph.dl) }) as PhotoBlob; } catch { return null; } }))).filter(Boolean) as PhotoBlob[];
    if (got.length) return got;
    throw new Error("The photos couldn't be fetched. Please try again.");
  }
  if (first.engine === "unsplash") throw new Error(first.error || "Unsplash found nothing.");
  const res = [first, ...(await Promise.all(Array.from({ length: n - 1 }, call)))];
  if (o.signal?.aborted) throw new Error("Stopped.");
  const got = res.filter((x) => x.image).map((x) => b64Blob(x.image!, "image/jpeg"));
  if (got.length) return got;
  const why = res.find((x) => x.error && x.error !== "empty")?.error;
  if (why === "busy") throw new Error("Too many pictures were asked for in the last hour. Please try again a little later, or upload a picture.");
  throw new Error(why ? "The picture couldn't be drawn: " + why : "The Studio's AI engine can't draw pictures right now. Please upload a picture instead.");
}

/** The pictures or clips of a photo or video element pack (fx/motifs.js), from the Studio's own photo keys: what
 *  content.theme.motifMedia keeps for the site. Empty when the Studio has no key (the pack then shows its emoji). */
// (auto + credit: the site's footer credits the photographers, as it does for its other found photos; see fx/natural.js.)
export async function packMedia(pack: string, kind: string): Promise<{ url: string; kind: "img" | "video"; poster?: string; auto: true; credit: { by: string; link: string; src: string } }[]> {
  if (kind === "photo") return (await kindPhotos("pack:" + pack)).slice(0, 8).map((p) => ({ url: p.url.replace(/([?&]w=)\d+/, "$1720"), kind: "img" as const, auto: true as const, credit: { by: p.by, link: p.page || p.link, src: p.src } }));
  if (kind !== "video") return [];
  try {
    const h = await designHost(); if (!h) return [];
    const r = await fetch(`${h.api}/dq/packvideos/${encodeURIComponent(h.studio)}?t=${encodeURIComponent("pack:" + pack)}`); const j: any = r.ok ? await r.json() : null;
    return Array.isArray(j?.videos) ? j.videos.slice(0, 8).map((v: any) => ({ url: String(v.url), kind: "video" as const, poster: String(v.poster || ""), auto: true as const, credit: { by: String(v.by || ""), link: String(v.link || ""), src: "pexels" } })) : [];
  } catch { return []; }
}
