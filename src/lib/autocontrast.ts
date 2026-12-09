// Readable text and icons everywhere: text whose colour is too close to what is behind it (dark text on a dark panel, light text on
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
const MIN = 3;      // below this, text and icons are hard to read (the usual minimum for labels and icons)
const TARGET = 3.6;
const PH_MIN = 2.6, PH_TARGET = 3.1; // a placeholder may stay softer than typed text, but must still be readable // what a fixed colour is moved to: clearly readable, still softer than the main text when it was muted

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

/** The colour nearest to `fg` (moved toward dark or light, whichever the backdrop needs) that reads at TARGET on `bg`:
 *  muted text stays a little softer than the main text instead of all of it turning the same black or white. */
function fixed(fg: RGBA, bg: RGBA, target = TARGET): string {
  const dark: RGBA = [15, 23, 42, 1], light: RGBA = [248, 250, 252, 1], to = ratio(dark, bg) >= ratio(light, bg) ? dark : light;
  for (let t = 0.15; t < 1; t += 0.05) { const c: RGBA = [fg[0] + (to[0] - fg[0]) * t, fg[1] + (to[1] - fg[1]) * t, fg[2] + (to[2] - fg[2]) * t, 1]; if (ratio(c, bg) >= target) return `rgb(${c.slice(0, 3).map(Math.round).join(" ")})`; }
  return `rgb(${to.slice(0, 3).join(" ")})`;
}
function judge(el: Element, cache: Map<Element, RGBA | null>, from: Element) {
  const h = el as HTMLElement | SVGElement;
  if (h.dataset.ac) { delete h.dataset.ac; h.style.removeProperty("--ac"); }   // judge its own colour, not our fix
  const fg = parse(getComputedStyle(el).color), bg = behind(from, cache);
  if (!fg || !bg || fg[3] < 0.3) return;
  const fgOn = over(fg, bg);
  if (ratio(fgOn, bg) >= MIN) return;
  h.style.setProperty("--ac", fixed(fgOn, bg)); h.dataset.ac = "1";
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
    if (!own) { if (el.dataset.ac) { delete el.dataset.ac; el.style.removeProperty("--ac"); } continue; }
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    judge(el, cache, el);
  }
  // Boxes people type in (search, text, dropdowns): their typed text, and their placeholder (which isn't an element of
  // its own: its colour is read from ::placeholder and fixed through --acph).
  n = 0;
  for (const f of Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=file]):not([type=hidden]),textarea,select"))) {
    if (++n > 600) break;
    if (f.closest("[data-ac-off],iframe,.fx-anim")) continue;
    const r = f.getBoundingClientRect(); if (!r.width || !r.height) continue;
    judge(f, cache, f);
    if (f.tagName !== "SELECT") {
      if (f.dataset.acph) { delete f.dataset.acph; f.style.removeProperty("--acph"); }
      const ph = parse(getComputedStyle(f, "::placeholder").color), bg = behind(f, cache);
      if (ph && bg && ph[3] >= 0.05) { const on = over(ph, bg); if (ratio(on, bg) < PH_MIN) { f.style.setProperty("--acph", fixed(on, bg, PH_TARGET)); f.dataset.acph = "1"; } }
    }
  }
  // Icons drawn in the text colour (stroke or fill "currentColor"): the rail, toolbars, icon buttons. Pictures and
  // coloured drawings are left alone.
  n = 0;
  for (const svg of Array.from(document.querySelectorAll<SVGSVGElement>("svg"))) {
    if (++n > 1500) break;
    if (svg.parentElement?.closest("svg") || svg.closest("[data-ac-off],iframe,.fx-anim")) continue;
    const r = svg.getBoundingClientRect(); if (!r.width || !r.height || r.width > 64 || r.height > 64) continue;
    const cur = (svg.getAttribute("stroke") || svg.getAttribute("fill") || "") === "currentColor" || !!svg.querySelector('[stroke="currentColor"],[fill="currentColor"]');
    if (!cur) continue;
    judge(svg, cache, svg.parentElement || svg);
  }
}

let timer = 0, last = 0, on = false, mo: MutationObserver | null = null;
function soon() { if (timer) return; const wait = Math.max(250, 1200 - (Date.now() - last)); timer = window.setTimeout(() => { timer = 0; last = Date.now(); const run = () => { try { pass(); } catch { /* never worth breaking the page */ } mo?.takeRecords(); /* its own changes don't start another pass */ }; (window as any).requestIdleCallback ? (window as any).requestIdleCallback(run, { timeout: 800 }) : run(); }, wait); }

/** Starts watching the page (once). */
export function startAutoContrast() {
  if (on || typeof document === "undefined") return; on = true;
  const st = document.createElement("style"); st.id = "auto-contrast";
  st.textContent = "[data-ac]{color:var(--ac)!important}[data-acph]::placeholder{color:var(--acph)!important;opacity:1!important}";
  document.head.appendChild(st);
  mo = new MutationObserver(soon); mo.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "style", "data-layout", "data-ui", "data-diy-t", "data-bg-tone"] });
  addEventListener("resize", soon); soon();
}
