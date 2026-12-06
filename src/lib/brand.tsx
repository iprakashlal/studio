// The Studio's own name and logo (Settings → Customize → Studio name & logo). Saved in the data repository's
// studio.json so every signed-in device gets them, and remembered in this browser so the sign-in
// screen and the public theme gallery show them too.

import { useEffect, useState, type ReactNode } from "react";
import { basePath } from "./util";
import { applyTint, isHex, type UiMode } from "./tint";

export const DEFAULT_NAME = "Picaffectz Studio";
export type Brand = { name: string; logo: string /* small data: URL, or "" */; v?: number; /** The interface is coloured from the logo: its main colour (#rrggbb), or "" for the standard colours. */ tint?: string; /** Light or dark interface (dark when unset). */ mode?: UiMode; /** A quiet movement on the Studio's logo: one of LOGO_ANIMS, or "" for still. */ anim?: string; /** The shape of the Studio's screens: one of UI_LAYOUTS ("classic" when unset). */ layout?: string };
/** The layouts the Studio can wear (Settings → Customize → Studio name & logo). */
export const UI_LAYOUTS: [string, string, string][] = [["classic", "Classic", "The workbench as it has always been."], ["glass", "Glass", "Frosted, translucent panels floating over soft colour, like iOS."], ["soft", "Soft", "Big rounded cards, pill buttons, airy spacing and gentle shadows."], ["sharp", "Sharp", "Compact and crisp: hairline borders, small corners, more on screen."], ["neu", "Neumorphism", "Soft panels raised out of one surface, fields pressed into it. No borders, only depth."], ["spatial", "Spatial UI", "Glass windows floating in a lit room, like a headset: deep shadows, capsule buttons that light up."], ["obsidian", "Frosted Obsidian", "Dark glassmorphism: deep charcoal-slate glass with a heavy blur, hairline light edges, soft shadows and icy-blue highlights. Always dark."], ["midnight", "Midnight Pro", "Near-black and precise, like Linear or Vercel: hairline borders with a light top edge, small corners and a white main button. Always dark."], ["aurora", "Aurora", "A slow northern-lights gradient behind softly frosted cards, with a gradient main button. Dark or light."], ["paper", "Paper", "Calm and editorial: warm off-white pages, ink-black type, serif headings and no shadows. Always light."], ["clay", "Clay", "Claymorphism: puffy, rounded cards and buttons with soft inner light and deep shadows. Dark or light."], ["brutal", "Neo-brutal", "Bold and playful: thick outlines, hard offset shadows and chunky buttons that press in. Dark or light."]];
/** Layouts that are always dark or always light, whatever the Dark / Light choice. */
export const LAYOUT_MODE: Record<string, UiMode> = { obsidian: "dark", midnight: "dark", paper: "light" };
const layoutOk = (a: unknown) => (UI_LAYOUTS.some(([k]) => k !== "classic" && k === a) ? String(a) : "");
/** The movements the Studio's logo can have (Settings → Customize → Studio name & logo). */
export const LOGO_ANIMS: [string, string][] = [["", "None (still)"], ["float", "Float"], ["pulse", "Pulse"], ["spin", "Spin"], ["swing", "Swing"], ["bounce", "Bounce"], ["flip", "Flip"], ["jelly", "Jelly"], ["glow", "Glow"], ["shine", "Shine"], ["heartbeat", "Heartbeat"], ["wobble", "Wobble"], ["tada", "Ta-da"], ["rubber", "Rubber band"], ["tilt", "Tilt"], ["drop", "Drop in and land"], ["pop", "Pop in"], ["neon", "Neon flicker"], ["hue", "Colour cycle"], ["glitch", "Glitch"]];
const animOk = (a: unknown) => (LOGO_ANIMS.some(([k]) => k && k === a) ? String(a) : "");

const KEY = () => "studio-brand:" + basePath();
function load(): Brand {
  try { const b = JSON.parse(localStorage.getItem(KEY()) || "null"); if (b && typeof b.name === "string") return { anim: animOk(b.anim), layout: layoutOk(b.layout), name: b.name || DEFAULT_NAME, logo: typeof b.logo === "string" && b.logo.startsWith("data:image/") ? b.logo : "", v: b.v, tint: isHex(b.tint) ? b.tint : "", mode: b.mode === "light" ? "light" : "dark" }; } catch { /* ignore */ }
  return { name: DEFAULT_NAME, logo: "" };
}
let cur = load();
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
  cur = { name: (b.name ?? cur.name).trim() || DEFAULT_NAME, logo: b.logo ?? cur.logo, v: b.v ?? cur.v, tint: b.tint ?? cur.tint ?? "", mode: b.mode ?? cur.mode ?? "dark", anim: animOk(b.anim ?? cur.anim), layout: layoutOk(b.layout ?? cur.layout) };
  try { localStorage.setItem(KEY(), JSON.stringify(cur)); } catch { /* private mode: this session only */ }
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
