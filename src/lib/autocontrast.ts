// Readable text everywhere: text whose colour is too close to what is behind it (dark text on a dark panel, light text on
// a light one, as a custom colour, a theme or a mix of them can give) is switched to light or dark by itself. It looks at
// what is on screen a moment after the page changes, never more than once a second or so, and only touches text whose
// contrast is clearly too low; text over a picture or a gradient is left as it is.

type RGBA = [number, number, number, number];
const parse = (s: string): RGBA | null => { const m = /rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+%?))?/.exec(s); if (!m) return null; const a = m[4] == null ? 1 : /%$/.test(m[4]) ? parseFloat(m[4]) / 100 : +m[4]; return [+m[1], +m[2], +m[3], a]; };
const lin = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const lum = (c: RGBA) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratio = (a: RGBA, b: RGBA) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const over = (top: RGBA, under: RGBA): RGBA => { const a = top[3]; return [top[0] * a + under[0] * (1 - a), top[1] * a + under[1] * (1 - a), top[2] * a + under[2] * (1 - a), 1]; };

const TEXT = "h1,h2,h3,h4,h5,h6,p,span,label,a,button,li,td,th,dt,dd,b,strong,em,small,summary,legend,figcaption,code,blockquote";
const MIN = 2.3;   // below this the text is hard to read; the theme's own muted labels stay above it

/** The colour behind `el`: its own background or the nearest one above it, see-through layers mixed in.
 *  Null when a picture or gradient is behind it (its colour can't be known here). */
function behind(el: Element, cache: Map<Element, RGBA | null>): RGBA | null {
  const layers: RGBA[] = []; let n: Element | null = el; const seen: Element[] = [];
  while (n) {
    if (cache.has(n)) { const c = cache.get(n)!; if (!c) { seen.forEach((s) => cache.set(s, null)); return null; } let out = c; for (let i = layers.length - 1; i >= 0; i--) out = over(layers[i], out); return out; }
    const cs = getComputedStyle(n);
    // The Studio's own background (a gradient or a picture on the page itself): judged by how bright it is (dark or light).
    if (n === document.documentElement && (n as HTMLElement).dataset.bgTone) { const tone: RGBA = (n as HTMLElement).dataset.bgTone === "dark" ? [17, 24, 39, 1] : [241, 245, 249, 1]; let out = tone; cache.set(n, tone); for (let i = layers.length - 1; i >= 0; i--) out = over(layers[i], out); return out; }
    if (cs.backgroundImage && cs.backgroundImage !== "none") { seen.concat(n).forEach((s) => cache.set(s, null)); return null; }
    const c = parse(cs.backgroundColor);
    seen.push(n);
    if (c && c[3] >= 0.98) { let out: RGBA = [c[0], c[1], c[2], 1]; cache.set(n, out); for (let i = layers.length - 1; i >= 0; i--) out = over(layers[i], out); return out; }
    if (c && c[3] > 0.02) layers.push(c);
    n = n.parentElement;
  }
  const root = parse(getComputedStyle(document.documentElement).backgroundColor) || [11, 15, 23, 1];
  let out: RGBA = root[3] < 0.5 ? [255, 255, 255, 1] : [root[0], root[1], root[2], 1];
  for (let i = layers.length - 1; i >= 0; i--) out = over(layers[i], out);
  return out;
}

function pass() {
  const cache = new Map<Element, RGBA | null>();
  const list = document.querySelectorAll<HTMLElement>(TEXT);
  let n = 0;
  for (const el of Array.from(list)) {
    if (++n > 2500) break;
    if (el.closest("[data-ac-off],canvas,svg,iframe,.fx-anim")) continue;
    // only elements that hold text of their own
    let own = false; for (const c of Array.from(el.childNodes)) if (c.nodeType === 3 && (c.textContent || "").trim()) { own = true; break; }
    if (!own) { if (el.dataset.ac) delete el.dataset.ac; continue; }
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const had = el.dataset.ac; if (had) delete el.dataset.ac;   // judge the text's own colour, not our fix
    const fg = parse(getComputedStyle(el).color), bg = behind(el, cache);
    if (!fg || !bg || fg[3] < 0.3) continue;
    const fgOn = over(fg, bg);
    if (ratio(fgOn, bg) >= MIN) continue;
    el.dataset.ac = lum(bg) > 0.4 ? "dark" : "light";
  }
}

let timer = 0, last = 0, on = false;
function soon() { if (timer) return; const wait = Math.max(250, 1200 - (Date.now() - last)); timer = window.setTimeout(() => { timer = 0; last = Date.now(); const run = () => { try { pass(); } catch { /* never worth breaking the page */ } }; (window as any).requestIdleCallback ? (window as any).requestIdleCallback(run, { timeout: 800 }) : run(); }, wait); }

/** Starts watching the page (once). */
export function startAutoContrast() {
  if (on || typeof document === "undefined") return; on = true;
  const st = document.createElement("style"); st.id = "auto-contrast";
  st.textContent = "[data-ac=light]{color:#F8FAFC!important}[data-ac=dark]{color:#0F172A!important}";
  document.head.appendChild(st);
  new MutationObserver(soon).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "style", "data-layout", "data-ui", "data-diy-t", "data-bg-tone"] });
  addEventListener("resize", soon); soon();
}
