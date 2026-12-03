import { photoKey, photoKeyWords } from "./photowords";
// Real photos for a site's theme. The Studio finds them on Unsplash or Pexels with the owner's own free key (kept encrypted in the
// Studio's database: Settings → AI → Photos for themes) and writes them into the site's empty picture slots, so the live site
// needs no key. Each filled picture remembers its photographer (shown in the site's footer, as Unsplash asks) and that it was
// filled automatically, so a new set can replace it while a photo the owner chose stays.
import { cfCall, signedInApi } from "./cfdb";
import { getP, setP } from "./util";

export type SitePhoto = { url: string; thumb: string; by: string; link: string; page: string; alt?: string; src: "unsplash" | "pexels"; dl?: string };
/** content.photos: the set found for this site, and the words it was found with. */
export type PhotoSet = { words: string; src: string; list: SitePhoto[]; at: string; /** Searched by the owner (a theme change doesn't replace it). */ own?: boolean };

/** The picture slots that show a scene (never a logo, a person's portrait, a signature or a shop's own product). */
export const PHOTO_SLOTS: Record<string, string[]> = {
  restaurant: ["hero.image", "about.image", "gallery.items[].image", "specials.items[].image", "food.categories[].image"],
  business: ["hero.image", "about.image", "work.items[].image"],
  events: ["hero.image", "about.image", "venue.image", "work.items[].image"],
  store: ["home.hero.image", "home.banner.image", "categories[].image", "portfolio.image", "portfolio.work[].image"],
  portfolio: ["work.items[].image", "projects.items[].image", "velocity.stories[].image"],
};

// Theme tags that describe a look, not a business: left out of the search words.
const STYLE = /^(modern|light|dark|ui style|immersive|3d world|bold|neumorphism|spatial ui|hero-centric|bento grid|split-screen|broken grid|single-column|f-pattern|z-pattern|card grid|masonry|sidebar|swiss style|neubrutalism|glassmorphism|claymorphism|cyber-tech|kinetic type|scrollytelling|retro y2k|organic serif|calm|classy|picaffectz|warm|classic|minimal|fresh|rustic|luxury|playful|elegant|tech|soft|vibrant|pastel|mono|retro|neon|cinematic|editorial)$/i;
const BASE: Record<string, string> = { restaurant: "indian restaurant food", business: "business india", events: "event india", store: "shop products india", portfolio: "creative workspace" };

/** Words for a site's photos: its business (from the theme's tags or the event's type) and the kind of site. */
export function photoWords(kind: string, theme?: { tags?: string[]; evt?: { type?: string } } | null): string {
  const own = photoKeyWords(photoKey(kind, theme)); if (own) return own;
  if (kind === "events" && theme?.evt?.type) return `${theme.evt.type} event india`.toLowerCase();
  const what = (theme?.tags || []).filter((t) => !STYLE.test(t.trim())).slice(0, 2).join(" ").toLowerCase();
  if (!what) return BASE[kind] || "business india";
  if (kind === "restaurant") return `${what} restaurant food india`;
  if (kind === "store") return `${what} shop india`;
  if (kind === "portfolio") return `${what} workspace`;
  return `${what} india`;
}

/** Finds photos for the words with the Studio's saved key (each search is kept 30 days by the database). */
export async function findPhotos(words: string, n = 12): Promise<{ list: SitePhoto[]; src: string }> {
  const api = await signedInApi().catch(() => null);
  if (!api) throw new Error("Photos need the Studio's database. Sign in to your Studio on Cloudflare first.");
  const r = await cfCall<{ photos?: SitePhoto[]; error?: string; source?: string }>(api, "/ai/photos", { method: "POST", body: JSON.stringify({ words, n }) });
  if (!r.photos?.length) throw new Error(r.error || "No photos were found for those words.");
  return { list: r.photos, src: r.source || r.photos[0].src };
}
/** Unsplash asks to be told when one of its photos is used. */
export async function photosUsed(list: SitePhoto[]): Promise<void> {
  const api = await signedInApi().catch(() => null); if (!api) return;
  for (const p of list) if (p.src === "unsplash" && p.dl) cfCall(api, "/ai/photo-used", { method: "POST", body: JSON.stringify({ dl: p.dl }) }).catch(() => {});
}

/** A slot the Studio may fill: empty, a drawn placeholder picture, or a photo it filled itself before. */
const fillable = (v: any) => !v || (typeof v === "object" && (!v.url || /^data:image\/svg\+xml/i.test(String(v.url)) || v.auto === true)) || (typeof v === "string" && (!v || /^data:image\/svg\+xml/i.test(v)));

/** Every concrete path for a slot pattern such as "gallery.items[].image" in this content. */
function expand(root: any, pat: string): string[] {
  const i = pat.indexOf("[]."); if (i < 0) return [pat];
  const head = pat.slice(0, i), tail = pat.slice(i + 3), arr = getP(root, head);
  if (!Array.isArray(arr)) return [];
  return arr.flatMap((_: unknown, k: number) => expand(root, `${head}.${k}.${tail}`));
}

/** Writes the set into the site's empty picture slots (and content.photos). Returns the photos actually placed. */
export function fillPhotos(root: any, kind: string, set: PhotoSet): SitePhoto[] {
  root.photos = set;
  const used: SitePhoto[] = []; let i = 0;
  for (const pat of PHOTO_SLOTS[kind] || []) for (const path of expand(root, pat)) {
    if (!fillable(getP(root, path)) || !set.list.length) continue;
    const ph = set.list[i++ % set.list.length];
    setP(root, path, { url: ph.url, alt: ph.alt || "", auto: true, credit: { by: ph.by, link: ph.link, page: ph.page, src: ph.src } });
    if (!used.includes(ph)) used.push(ph);
  }
  return used;
}
/** Takes the filled photos back out (the owner's own pictures stay). */
export function clearPhotos(root: any, kind: string) {
  for (const pat of PHOTO_SLOTS[kind] || []) for (const path of expand(root, pat)) { const v = getP(root, path); if (v && typeof v === "object" && v.auto) setP(root, path, null); }
  delete root.photos;
}
