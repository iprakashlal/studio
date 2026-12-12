// The Studio's own name and logo (Settings → Customize → Studio name & logo). Saved in the data repository's
// studio.json so every signed-in device gets them, and remembered in this browser so the sign-in
// screen and the public theme gallery show them too.

import { useEffect, useState, type ReactNode } from "react";
import { basePath } from "./util";
import { applyStudioScope, applyTint, isHex, type UiMode } from "./tint";

export const DEFAULT_NAME = "Picaffectz Studio";
export type Brand = { name: string; logo: string /* small data: URL, or "" */; v?: number; /** The interface is coloured from the logo: its main colour (#rrggbb), or "" for the standard colours. */ tint?: string; /** Light or dark interface (dark when unset). */ mode?: UiMode; /** A quiet movement on the Studio's logo: one of LOGO_ANIMS, or "" for still. */ anim?: string; /** The shape of the Studio's screens: one of UI_LAYOUTS ("classic" when unset). */ layout?: string; /** The Studio's own background (Settings → Customize → Studio layout): none = the layout's own. */ bg?: StudioBg };
/** A background of the Studio's own: one colour, a gradient of two (at an angle), or a picture (dimmed by dim %). img is a data URL here, the file's path in studio.json. */
export type StudioBg = { t: "solid" | "gradient" | "image"; c1?: string; c2?: string; a?: number; img?: string; dim?: number };
export function cleanBg(x: any): StudioBg | undefined {
  if (!x || !["solid", "gradient", "image"].includes(x.t)) return undefined;
  const hex = (v: any) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : undefined), o: StudioBg = { t: x.t };
  if (hex(x.c1)) o.c1 = hex(x.c1); if (hex(x.c2)) o.c2 = hex(x.c2);
  if (Number.isFinite(+x.a)) o.a = Math.max(0, Math.min(360, Math.round(+x.a)));
  if (typeof x.img === "string" && x.img.length < 3_000_000 && /^(data:image\/(jpeg|png|webp);base64,|studio-assets\/)/.test(x.img)) o.img = x.img;
  if (Number.isFinite(+x.dim)) o.dim = Math.max(0, Math.min(80, Math.round(+x.dim)));
  return o;
}
/** How bright a background is: "dark" or "light" (a picture: its average colour, after the darkening). */
const lum = (hex: string) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const toneOf = (l: number): "dark" | "light" => (l > 0.36 ? "light" : "dark");
const toneCache = new Map<string, "dark" | "light">();
export function bgTone(b?: StudioBg): Promise<"dark" | "light" | ""> {
  if (!b) return Promise.resolve("");
  if (b.t === "solid") return Promise.resolve(b.c1 ? toneOf(lum(b.c1)) : "");
  if (b.t === "gradient") return Promise.resolve(b.c1 && b.c2 ? toneOf((lum(b.c1) + lum(b.c2)) / 2) : "");
  if (!b.img?.startsWith("data:")) return Promise.resolve("");
  const key = b.img.length + ":" + b.img.slice(-64) + ":" + (b.dim ?? 30);
  if (toneCache.has(key)) return Promise.resolve(toneCache.get(key)!);
  return new Promise((ok) => {
    const im = new Image();
    im.onload = () => { try { const c = document.createElement("canvas"); c.width = c.height = 16; const x = c.getContext("2d")!; x.drawImage(im, 0, 0, 16, 16); const d = x.getImageData(0, 0, 16, 16).data; let r = 0, g = 0, bl = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; bl += d[i + 2]; } const n = d.length / 4, k = 1 - (b.dim ?? 30) / 100, h = (v: number) => Math.round((v / n) * k).toString(16).padStart(2, "0"); const t = toneOf(lum("#" + h(r) + h(g) + h(bl))); toneCache.set(key, t); ok(t); } catch { ok(""); } };
    im.onerror = () => ok(""); im.src = b.img!;
  });
}

/** The CSS background for a StudioBg, or "" (nothing to paint). */
export function bgCss(b?: StudioBg): string {
  if (!b) return "";
  if (b.t === "solid") return b.c1 || "";
  if (b.t === "gradient") return b.c1 && b.c2 ? `linear-gradient(${b.a ?? 135}deg, ${b.c1}, ${b.c2})` : "";
  if (!b.img || !b.img.startsWith("data:")) return "";
  const d = (b.dim ?? 30) / 100;
  return `linear-gradient(rgba(0,0,0,${d}), rgba(0,0,0,${d})), url("${b.img}") center / cover no-repeat`;
}
/** The layouts the Studio can wear (Settings → Customize → Studio name & logo). */
export const UI_LAYOUTS: [string, string, string][] = [["classic", "Classic", "The workbench as it has always been."], ["glass", "Glass", "Frosted, translucent panels floating over soft colour, like iOS."], ["soft", "Soft", "Big rounded cards, pill buttons, airy spacing and gentle shadows."], ["sharp", "Sharp", "Compact and crisp: hairline borders, small corners, more on screen."], ["neu", "Neumorphism", "Soft panels raised out of one surface, fields pressed into it. No borders, only depth."], ["spatial", "Spatial UI", "Glass windows floating in a lit room, like a headset: deep shadows, capsule buttons that light up."], ["obsidian", "Frosted Obsidian", "Dark glassmorphism: deep charcoal-slate glass with a heavy blur, hairline light edges, soft shadows and icy-blue highlights. Always dark."], ["midnight", "Midnight Pro", "Near-black and precise, like Linear or Vercel: hairline borders with a light top edge, small corners and a white main button. Always dark."], ["aurora", "Aurora", "A slow northern-lights gradient behind softly frosted cards, with a gradient main button. Dark or light."], ["paper", "Paper", "Calm and editorial: warm off-white pages, ink-black type, serif headings and no shadows. Always light."], ["clay", "Clay", "Claymorphism: puffy, rounded cards and buttons with soft inner light and deep shadows. Dark or light."], ["brutal", "Neo-brutal", "Bold and playful: thick outlines, hard offset shadows and chunky buttons that press in. Dark or light."]];
/** Layouts that are always dark or always light, whatever the Dark / Light choice. */
export const LAYOUT_MODE: Record<string, UiMode> = { obsidian: "dark", midnight: "dark", paper: "light" };
const layoutOk = (a: unknown) => (UI_LAYOUTS.some(([k]) => k !== "classic" && k === a) ? String(a) : "");
/** The movements the Studio's logo can have (Settings → Customize → Studio name & logo). */
export const LOGO_ANIMS: [string, string][] = [["", "None (still)"], ["float", "Float"], ["pulse", "Pulse"], ["spin", "Spin"], ["swing", "Swing"], ["bounce", "Bounce"], ["flip", "Flip"], ["jelly", "Jelly"], ["glow", "Glow"], ["shine", "Shine"], ["heartbeat", "Heartbeat"], ["wobble", "Wobble"], ["tada", "Ta-da"], ["rubber", "Rubber band"], ["tilt", "Tilt"], ["drop", "Drop in and land"], ["pop", "Pop in"], ["neon", "Neon flicker"], ["hue", "Colour cycle"], ["glitch", "Glitch"]];
const animOk = (a: unknown) => (LOGO_ANIMS.some(([k]) => k && k === a) ? String(a) : "");

const KEY = () => "studio-brand:" + basePath();
// The background picture is kept apart from the rest (it is big): if it can't be kept, the name and colours still are.
const BG_KEY = () => "studio-brand-bg:" + basePath();
function loadBg(): StudioBg | undefined { try { return cleanBg(JSON.parse(localStorage.getItem(BG_KEY()) || "null")); } catch { return undefined; } }
function load(): Brand {
  try { const b = JSON.parse(localStorage.getItem(KEY()) || "null"); if (b && typeof b.name === "string") return { anim: animOk(b.anim), layout: layoutOk(b.layout), name: b.name || DEFAULT_NAME, logo: typeof b.logo === "string" && b.logo.startsWith("data:image/") ? b.logo : "", v: b.v, tint: isHex(b.tint) ? b.tint : "", mode: b.mode === "light" ? "light" : "dark" }; } catch { /* ignore */ }
  return { name: DEFAULT_NAME, logo: "" };
}
let cur: Brand = { ...load(), bg: loadBg() };
const subs = new Set<(b: Brand) => void>();

/** A page that wears a look of its own (the DIY Studio page): while it's set, the Studio's colours, arriving or changing,
 *  don't go over it, so the page never shows the Studio's colours for a moment. */
let pageLook: { tint?: string | null; mode?: string; studio?: boolean } | null = null;
/** The Studio's own light or dark, as its current layout makes it (a dark or light layout wins over the mode). */
export const studioMode = () => LAYOUT_MODE[layoutOk(cur.layout)] || cur.mode || "dark";
/** Screens with a fixed shape of their own: a site's editor in the Studio and every site admin are always flat
 *  (Material-style), whatever layout the Studio wears; the Studio's colours and light / dark still apply. */
let layoutOverride = "";
export function setLayoutOverride(l: string | null) { layoutOverride = l || ""; applyDoc(cur); }

export function setPageLook(l: { tint?: string | null; mode?: string; studio?: boolean } | null) {
  const same = JSON.stringify(l) === JSON.stringify(pageLook); pageLook = l;
  if (!same) applyDoc(cur);
}
function applyDoc(b: Brand) {
  let l = document.querySelector<HTMLLinkElement>("link[rel=icon]");
  if (b.logo) { if (!l) { l = document.createElement("link"); l.rel = "icon"; document.head.appendChild(l); } l.href = b.logo; }
  else if (l) l.remove();
  // (studio: the Studio's own look exactly, as below; otherwise the page's own colours, without the Studio's layout)
  const root = document.documentElement, css = pageLook && !pageLook.studio ? "" : bgCss(b.bg);
  // The Studio's own background, over whatever the layout paints (a page with a look of its own keeps its own).
  if (css) { root.dataset.studioBg = ""; root.style.setProperty("--studio-bg", css); } else { delete root.dataset.studioBg; root.style.removeProperty("--studio-bg"); }
  // Text sitting straight on that background reads light on a dark one and dark on a light one.
  bgTone(css ? b.bg : undefined).then((t) => { if (bgCss(cur.bg) !== css) return; if (t) root.dataset.bgTone = t; else delete root.dataset.bgTone; });
  // (the Studio's own parts, such as the Site admin tabs, keep the Studio's own colours whatever the page wears)
  applyStudioScope(b.tint || null, studioMode() as UiMode);
  if (pageLook && !pageLook.studio) { applyTint(pageLook.tint || null, (pageLook.mode || studioMode()) as any); delete document.documentElement.dataset.layout; return; }
  // Theme → Studio: the Studio's own layout always; a background of the page's own (or a light / dark or accent picked over
  // the Studio) only changes the colours, never the layout.
  applyTint(pageLook?.tint || b.tint || null, ((pageLook?.mode as UiMode) || LAYOUT_MODE[layoutOk(b.layout)] || b.mode) as any);
  const lay = layoutOverride || layoutOk(b.layout);
  if (lay) document.documentElement.dataset.layout = lay; else delete document.documentElement.dataset.layout;
}
applyDoc(cur);

export const brand = () => cur;
export function setBrand(b: Partial<Brand>) {
  cur = { name: (b.name ?? cur.name).trim() || DEFAULT_NAME, logo: b.logo ?? cur.logo, v: b.v ?? cur.v, tint: b.tint ?? cur.tint ?? "", mode: b.mode ?? cur.mode ?? "dark", anim: animOk(b.anim ?? cur.anim), layout: layoutOk(b.layout ?? cur.layout) , bg: "bg" in b ? cleanBg(b.bg) : cur.bg };
  const { bg, ...rest } = cur;
  try { localStorage.setItem(KEY(), JSON.stringify(rest)); } catch { /* private mode: this session only */ }
  try { if (bg) localStorage.setItem(BG_KEY(), JSON.stringify(bg)); else localStorage.removeItem(BG_KEY()); } catch { /* too big for this browser: this session only */ }
  applyDoc(cur);
  subs.forEach((f) => f(cur));
}
export function useBrand(): Brand {
  const [b, setB] = useState(cur);
  useEffect(() => { subs.add(setB); return () => { subs.delete(setB); }; }, []);
  return b;
}

/** The Studio logo if one is set, otherwise `fallback` (the three shapes). */
export function BrandMark({ fallback, size = 26 }: { fallback: ReactNode; size?: number }) {
  const b = useBrand();
  return b.logo ? <img src={b.logo} alt="" width={size} height={size} data-logo-anim={animOk(b.anim) || undefined} className="flex-none rounded-md object-cover" style={{ width: size, height: size }} /> : <span data-logo-anim={animOk(b.anim) || undefined} className="inline-flex flex-none">{fallback}</span>;
}

/** Squares and shrinks an image file (for the logo): PNG data URL, `px` wide. */
export function shrinkImage(file: Blob, px = 192): Promise<string> {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const c = document.createElement("canvas"); c.width = c.height = px;
      const x = c.getContext("2d")!, s = Math.max(px / im.width, px / im.height);
      x.drawImage(im, (px - im.width * s) / 2, (px - im.height * s) / 2, im.width * s, im.height * s);
      URL.revokeObjectURL(url); ok(c.toDataURL("image/png"));
    };
    im.onerror = () => { URL.revokeObjectURL(url); no(new Error("That file isn't an image this browser can read.")); };
    im.src = url;
  });
}
