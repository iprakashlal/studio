// DIY Studio background "Exploded website" (Settings → DIY Studio → Background and text → Dynamic animated background):
// a whole website, its parts pulled apart in 3D, that comes together as the visitor answers. The page is the kind they
// picked (business, shop, restaurant, portfolio, event); the brand on it is the name they typed, the accent their colour.
// Each part fills in as its own questions are answered (or as the answers go on); at the end the parts close up into one
// page that floats gently. Drawn with plain HTML and CSS 3D; still for visitors who ask for less motion.
import { useEffect, useMemo, useState } from "react";
import { COLOUR_DOT, type Answers } from "../lib/designer";

type Part = { k: string; h: number; needs?: string[]; last?: boolean };
/** The parts of each kind of page, top to bottom, with their height and the answers that fill them (else: progress). */
const PAGES: Record<string, Part[]> = {
  business: [{ k: "nav", h: 46, needs: ["name"] }, { k: "hero", h: 250, needs: ["name"] }, { k: "about", h: 160, needs: ["about", "story"] }, { k: "cards", h: 170, needs: ["items"] }, { k: "stats", h: 80, needs: ["stats"] },
    { k: "gallery", h: 180, needs: ["work"] }, { k: "people", h: 150, needs: ["team"] }, { k: "quotes", h: 120, needs: ["quotes"] }, { k: "cta", h: 90, needs: ["cta"] }, { k: "contact", h: 180, last: true }, { k: "footer", h: 70, needs: ["name"] }],
  store: [{ k: "nav", h: 46, needs: ["name"] }, { k: "hero", h: 250, needs: ["name"] }, { k: "chips", h: 70, needs: ["cats"] }, { k: "products", h: 230, needs: ["items"] }, { k: "banner", h: 150, needs: ["story"] },
    { k: "products", h: 230, needs: ["items"] }, { k: "quotes", h: 120 }, { k: "contact", h: 150, last: true }, { k: "footer", h: 70, needs: ["name"] }],
  restaurant: [{ k: "nav", h: 46, needs: ["name"] }, { k: "hero", h: 250, needs: ["name"] }, { k: "stats", h: 80 }, { k: "cards", h: 170 }, { k: "menu", h: 220 }, { k: "gallery", h: 180 },
    { k: "quotes", h: 120 }, { k: "contact", h: 180, last: true }, { k: "footer", h: 70, needs: ["name"] }],
  portfolio: [{ k: "nav", h: 46, needs: ["name"] }, { k: "hero", h: 260, needs: ["name", "about"] }, { k: "about", h: 160, needs: ["story"] }, { k: "chips", h: 70, needs: ["items"] }, { k: "gallery", h: 180, needs: ["projects"] },
    { k: "timeline", h: 170, needs: ["exp"] }, { k: "quotes", h: 120, needs: ["quotes"] }, { k: "contact", h: 150, last: true }, { k: "footer", h: 70, needs: ["name"] }],
  events: [{ k: "nav", h: 46, needs: ["name"] }, { k: "hero", h: 250, needs: ["name", "edate"] }, { k: "stats", h: 80, needs: ["edate", "evenue"] }, { k: "about", h: 150, needs: ["eabout"] }, { k: "people", h: 150, needs: ["elineup"] },
    { k: "timeline", h: 170, needs: ["eschedule"] }, { k: "tickets", h: 160, needs: ["etickets"] }, { k: "contact", h: 150, last: true }, { k: "footer", h: 70, needs: ["name"] }],
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const first = (v?: string) => (v || "").split(/\n|,|·/).map((x) => x.trim()).filter(Boolean);

function partHTML(p: Part, a: Answers, acc: string): string {
  const name = esc((a.name || "").trim() || "Your brand"), tag = esc((a.tagline || "").trim()), bar = (w: number, o = 1) => `<i class="xb" style="width:${w}%;opacity:${o}"></i>`;
  const logo = /^(data:image|https?:)/.test(a.logo || "") ? `<img class="xl" src="${esc(a.logo!)}" alt="">` : `<span class="xl" style="background:${acc}">${esc(name.charAt(0))}</span>`;
  const btn = (w = 70) => `<span class="xbtn" style="background:${acc};width:${w}px"></span>`;
  switch (p.k) {
    case "nav": return `<div class="xnav">${logo}<b>${name}</b><span class="xlinks">${bar(10)}${bar(10)}${bar(10)}${bar(10)}</span>${btn(64)}</div>`;
    case "hero": {
      const items = first(a.items).slice(0, 1)[0];
      return `<div class="xhero"><div><p class="xe" style="color:${acc}">${esc((a.about || a.btype || a.etype || "").slice(0, 40).toUpperCase())}</p><h1>${tag || name}</h1>${tag ? `<p class="xs">${name}</p>` : `${bar(80, .5)}${bar(60, .5)}`}<div class="xrow">${btn(84)}<span class="xbtn o" style="border-color:${acc}"></span></div>${items ? `<p class="xs">${esc(items)}</p>` : ""}</div><div class="ximg" style="background:linear-gradient(135deg,${acc}33,${acc}99)"></div></div>`;
    }
    case "about": return `<div class="xsec xabout"><div><p class="xe" style="color:${acc}">ABOUT</p><h2>${name}</h2>${bar(92, .45)}${bar(86, .45)}${bar(70, .45)}</div><div class="ximg sm" style="background:${acc}22"></div></div>`;
    case "cards": { const t = first(a.items).slice(0, 3); while (t.length < 3) t.push("");
      return `<div class="xsec"><h2>${esc(a.kind === "restaurant" ? "Signature dishes" : "Services")}</h2><div class="xg3">${t.map((x) => `<div class="xc"><span class="xi" style="background:${acc}33"></span><b>${esc(x.slice(0, 28))}</b>${x ? "" : bar(70)}${bar(90, .4)}${bar(60, .4)}</div>`).join("")}</div></div>`; }
    case "products": return `<div class="xsec"><h2>Products</h2><div class="xg4">${[0, 1, 2, 3].map((i) => `<div class="xp"><span class="ximg sq" style="background:${acc}${["22", "44", "33", "55"][i]}"></span>${bar(70)}<b style="color:${acc}">₹ ${[499, 899, 1299, 649][i]}</b></div>`).join("")}</div></div>`;
    case "chips": { const c = first(a.cats || a.items).slice(0, 5); return `<div class="xsec xchips">${(c.length ? c : ["", "", "", ""]).map((x) => `<span style="border-color:${acc}">${esc(x.slice(0, 18)) || "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"}</span>`).join("")}</div>`; }
    case "stats": return `<div class="xstats">${[0, 1, 2, 3].map((i) => `<span><b style="color:${acc}">${["120+", "12", "4.9★", "98%"][i]}</b>${bar(50, .4)}</span>`).join("")}</div>`;
    case "gallery": return `<div class="xsec"><h2>${a.kind === "portfolio" ? "Projects" : a.kind === "restaurant" ? "Gallery" : "Our work"}</h2><div class="xg3">${[0, 1, 2].map((i) => `<div class="ximg md" style="background:linear-gradient(${120 + i * 40}deg,${acc}22,${acc}77)"></div>`).join("")}</div></div>`;
    case "people": return `<div class="xsec"><h2>${a.kind === "events" ? "Line-up" : "Team"}</h2><div class="xg4">${[0, 1, 2, 3].map((i) => `<div class="xpp"><span style="background:${acc}${["33", "55", "44", "66"][i]}"></span>${bar(60)}</div>`).join("")}</div></div>`;
    case "quotes": return `<div class="xsec xg2">${[0, 1].map(() => `<div class="xq" style="border-color:${acc}">${bar(90, .5)}${bar(70, .5)}<b>— ${bar(30)}</b></div>`).join("")}</div>`;
    case "menu": return `<div class="xsec"><h2>Menu</h2><div class="xg2">${[0, 1, 2, 3, 4, 5].map(() => `<div class="xm">${bar(55)}<b style="color:${acc}">₹ 320</b></div>`).join("")}</div></div>`;
    case "timeline": return `<div class="xsec"><h2>${a.kind === "events" ? "Schedule" : "Experience"}</h2>${[0, 1, 2].map(() => `<div class="xt"><span style="background:${acc}"></span>${bar(18)}${bar(55, .5)}</div>`).join("")}</div>`;
    case "tickets": return `<div class="xsec"><h2>Tickets</h2><div class="xg3">${[0, 1, 2].map((i) => `<div class="xc xtk" ${i === 1 ? `style="border-color:${acc}"` : ""}><b style="color:${acc}">₹ ${[499, 999, 1999][i]}</b>${bar(70, .4)}${btn(60)}</div>`).join("")}</div></div>`;
    case "banner": return `<div class="xcta" style="background:${acc}"><b>${tag || name}</b>${btn(70).replace(acc, "#fff")}</div>`;
    case "cta": return `<div class="xcta" style="background:${acc}"><b>${esc((a.cta || "").split("\n")[0].slice(0, 40)) || "Get in touch"}</b>${btn(70).replace(acc, "#fff")}</div>`;
    case "contact": return `<div class="xsec xcontact"><div><h2>Contact</h2><p class="xs">${esc(a.email || "")}</p><p class="xs">${esc(a.phone || "")}</p><p class="xs">${esc(a.city || a.evenue || "")}</p></div><div class="xform">${bar(100, .25)}${bar(100, .25)}${bar(100, .25)}${btn(90)}</div></div>`;
    case "footer": return `<div class="xfoot">${logo}<b>${name}</b><span>${bar(20, .5)}</span></div>`;
  }
  return "";
}

/** The page's sections in turn: sunny yellow, sky blue, fresh green and white, all with black text. */
const PAL = ["#FFFFFF", "#FFD43B", "#4DABF7", "#51CF66", "#FFF3BF", "#74C0FC", "#8CE99A"];
/** Loose bits of a website drifting at the edges of the screen: where each sits (% of the screen), its kind, colour, tilt. */
const BITS: [number, number, string, string, number][] = [[4, 12, "btn", "#FFD43B", -14], [11, 34, "img", "#4DABF7", 9], [3, 58, "card", "#51CF66", -7], [9, 82, "chip", "#FFFFFF", 12],
  [24, 92, "star", "#FFD43B", -10], [88, 8, "card", "#4DABF7", 11], [95, 30, "chip", "#51CF66", -12], [90, 55, "img", "#FFD43B", 8], [96, 78, "btn", "#4DABF7", -9],
  [76, 93, "avatar", "#51CF66", 14], [30, 4, "lines", "#FFFFFF", -6], [68, 3, "star", "#51CF66", 7], [50, 96, "lines", "#4DABF7", 4], [17, 70, "avatar", "#FFD43B", -16]];
const bitHTML = (k: string, c: string, acc: string) => k === "btn" ? `<span class="bt" style="background:${acc}">Get started</span>` : k === "img" ? `<span class="bi" style="background:linear-gradient(135deg,${c},#fff)"></span>`
  : k === "card" ? `<span class="bc" style="background:${c}"><i></i><i></i><i></i></span>` : k === "chip" ? `<span class="bh" style="background:${c}">● ● ●</span>` : k === "star" ? `<span class="bs" style="background:${c}">★★★★★</span>`
  : k === "avatar" ? `<span class="ba" style="background:${c}"></span>` : `<span class="bl" style="background:${c}"><i></i><i></i></span>`;
const CSS = `
.xbg .bit{position:absolute;transform:translate(-50%,-50%) rotate(var(--r));transition:opacity 1s,translate 1s;animation:xBit var(--d) ease-in-out infinite alternate}
@keyframes xBit{from{margin-top:-10px;rotate:-3deg}to{margin-top:10px;rotate:3deg}}
.xbg .bit>span{display:block;border:2.5px solid #111;box-shadow:5px 5px 0 #111;color:#111;font:800 13px Inter,system-ui,sans-serif}
.xbg .bt{padding:10px 18px;border-radius:999px;color:#fff!important}.xbg .bi{width:110px;height:76px;border-radius:12px}.xbg .bc{width:120px;padding:12px;border-radius:12px}
.xbg .bc i,.xbg .bl i{display:block;height:7px;border-radius:9px;background:rgba(0,0,0,.25);margin:5px 0}.xbg .bc i:first-child{width:60%;height:10px;background:#111}
.xbg .bh{padding:7px 14px;border-radius:999px;letter-spacing:3px}.xbg .bs{padding:6px 12px;border-radius:10px}.xbg .ba{width:54px;height:54px;border-radius:50%}.xbg .bl{width:110px;padding:8px 12px;border-radius:10px}
@media (max-width:900px){.xbg .bit{display:none}}
@media (prefers-reduced-motion:reduce){.xbg .bit{animation:none}}
.xbg{position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden;perspective:3200px}
.xbg .xwrap{position:absolute;left:50%;top:50%;width:760px;transform-style:preserve-3d;transition:transform 1s cubic-bezier(.2,.8,.2,1)}
.xbg .xsway{transform-style:preserve-3d;animation:xSway 18s ease-in-out infinite alternate}
@keyframes xSway{from{transform:rotateZ(-1.5deg) translateY(-8px)}to{transform:rotateZ(1.5deg) translateY(8px)}}
.xbg .xs-l{position:relative;background:var(--xc,#fff);color:#111;border-radius:14px;overflow:hidden;box-shadow:0 34px 60px -28px rgba(0,0,0,.6),0 0 0 2.5px #111;
  transition:transform .9s cubic-bezier(.2,.8,.2,1),opacity .9s,filter .9s;transform-style:preserve-3d;font:12px/1.4 Inter,system-ui,sans-serif}
.xbg .xs-l.ghost{background:color-mix(in srgb,var(--xc,#fff) 22%,transparent);box-shadow:0 0 0 2px color-mix(in srgb,var(--xc,#fff) 80%,transparent) inset;backdrop-filter:blur(2px)}
.xbg .xs-l.ghost>*{opacity:0}.xbg .xs-l>*{transition:opacity .9s}
.xbg .xs-l.fresh{box-shadow:0 0 0 3px var(--xacc),0 30px 60px -24px var(--xacc)}
.xbg b,.xbg h1,.xbg h2{color:#111}.xbg .xs{color:#222!important}.xbg .xb{background:rgba(0,0,0,.22)!important}.xbg .xc,.xbg .xq,.xbg .xform .xb{background:#fff!important;border:2px solid #111!important}.xbg .xe{color:#111!important}.xbg h1{font-size:34px;line-height:1.05;margin:6px 0 8px;letter-spacing:-.02em}.xbg h2{font-size:20px;margin:0 0 10px}
.xbg p{margin:0}.xbg .xe{font-size:9px;font-weight:800;letter-spacing:.14em}.xbg .xs{color:#5b6461;margin-top:4px}
.xbg .xb{display:block;height:7px;border-radius:9px;background:#d9dfdc;margin:5px 0}
.xbg .xbtn{display:inline-block;height:24px;border-radius:999px;margin-right:6px}.xbg .xbtn.o{width:76px;border:2px solid;background:transparent}
.xbg .xnav{display:flex;align-items:center;gap:9px;padding:11px 18px;height:46px}.xbg .xnav b{font-size:13px}.xbg .xlinks{margin-left:auto;display:flex;gap:14px;width:220px}.xbg .xlinks .xb{flex:1}
.xbg .xl{width:24px;height:24px;border-radius:7px;display:grid;place-items:center;color:#fff;font-weight:800;object-fit:cover}
.xbg .xhero{display:grid;grid-template-columns:1.1fr 1fr;gap:18px;padding:30px 20px;height:250px;align-items:center}.xbg .xrow{margin-top:12px}
.xbg .ximg{border-radius:12px;height:180px}.xbg .ximg.sm{height:110px}.xbg .ximg.md{height:120px}.xbg .ximg.sq{display:block;height:110px;border-radius:10px}
.xbg .xsec{padding:20px}.xbg .xabout{display:grid;grid-template-columns:1.3fr 1fr;gap:18px;align-items:center}
.xbg .xg3{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.xbg .xg4{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.xbg .xg2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.xbg .xc{border:1px solid #e3e7e5;border-radius:10px;padding:12px;min-height:110px}.xbg .xc b{display:block;margin:6px 0 2px;font-size:12px}.xbg .xi{display:block;width:26px;height:26px;border-radius:8px}
.xbg .xp b{font-size:12px}.xbg .xpp{text-align:center}.xbg .xpp span{display:block;width:64px;height:64px;border-radius:50%;margin:0 auto 6px}.xbg .xpp .xb{margin:4px auto}
.xbg .xstats{display:grid;grid-template-columns:repeat(4,1fr);padding:16px 20px;height:80px}.xbg .xstats b{font-size:22px;display:block}
.xbg .xq{border-left:3px solid;background:#f5f7f6;border-radius:8px;padding:12px}.xbg .xm{display:flex;align-items:center;gap:10px;border-bottom:1px dashed #dfe4e2;padding:6px 0}.xbg .xm .xb{flex:1}
.xbg .xt{display:flex;align-items:center;gap:12px;margin:8px 0}.xbg .xt span{width:10px;height:10px;border-radius:50%;flex:none}.xbg .xt .xb:first-of-type{width:60px!important}
.xbg .xchips{display:flex;gap:8px;flex-wrap:wrap;align-items:center;height:70px}.xbg .xchips span{border:1.5px solid;border-radius:999px;padding:5px 12px;font-weight:700;font-size:11px}
.xbg .xcta{margin:16px 20px;border-radius:12px;padding:20px;display:flex;align-items:center;gap:12px;height:58px}.xbg .xcta b{color:#fff;flex:1;font-size:17px}
.xbg .xcontact{display:grid;grid-template-columns:1fr 1.1fr;gap:16px}.xbg .xform .xb{height:22px;border-radius:7px}
.xbg .xfoot{display:flex;align-items:center;gap:9px;padding:14px 20px;background:#111;height:70px}.xbg .xfoot b{color:#FFD43B}.xbg .xfoot span{margin-left:auto;width:120px}
.xbg .xveil{position:absolute;inset:0}
.diy-page>.sbg{z-index:-2!important}
@media (prefers-reduced-motion:reduce){.xbg .xsway{animation:none}.xbg .xwrap,.xbg .xs-l{transition:none}}
`;

/** Is this DIY background the exploded website? It is kept as an animated background named "exploded" (so a database
 *  that does not know the newer kind still keeps it), or as its own kind. */
export const isExploded = (b?: { on?: boolean; kind?: string; anim?: string; pattern?: string } | null) => !!b?.on && (b.kind === "exploded" || (b.kind === "anim" && b.anim === "exploded") || (b.kind !== "pattern" && b.pattern === "exploded"));
/** The background drawn behind the exploded website: an animation or picture of its own, or just the colour. */
export const underExploded = <T extends { kind?: string; anim?: string; pattern?: string }>(b: T): T => (b.kind === "exploded" || (b.kind === "anim" && b.anim === "exploded") ? { ...b, kind: "" } : b);
/** The exploded page behind the DIY chat. p: how far along (0–1); done: the design is finished. */
export function ExplodedBg({ a, p, done, strength = 70, shade, dim = 0, over }: { a: Answers; p: number; done?: boolean; strength?: number; shade?: "light" | ""; dim?: number; over?: boolean }) {
  const kind = PAGES[a.kind || ""] ? a.kind! : "business", parts = PAGES[kind];
  const acc = /^#/.test(COLOUR_DOT[a.colour || ""] || "") ? COLOUR_DOT[a.colour!] : a.colour === "any" ? "#8b5cf6" : "#6b7c86";
  const ans = done ? 1 : Math.max(0, Math.min(1, p));
  // Scrolling up the chat pulls the page apart again; scrolling back down brings it together (to where the answers have got).
  const [down, setDown] = useState(1);
  useEffect(() => {
    let raf = 0;
    const read = (e?: Event) => {
      const t = e?.target as HTMLElement | Document | undefined, el = t && t !== document && (t as HTMLElement).scrollHeight > (t as HTMLElement).clientHeight + 40 ? (t as HTMLElement) : document.scrollingElement as HTMLElement;
      if (!el) return; const max = el.scrollHeight - el.clientHeight; const f = max > 40 ? Math.max(0, Math.min(1, el.scrollTop / max)) : 1;
      cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setDown(Math.round(f * 40) / 40));
    };
    addEventListener("scroll", read, { passive: true, capture: true }); read();
    return () => { removeEventListener("scroll", read, { capture: true } as any); cancelAnimationFrame(raf); };
  }, []);
  const prog = ans * (0.3 + 0.7 * down);
  // which parts are filled: their own answers are in, or the answers have gone far enough down the page
  const filled = parts.map((x, i) => !!done || (x.last ? false : (x.needs ? x.needs.some((n) => (a[n] || "").trim()) : false) || ans >= (i + 1) / (parts.length + 1)));
  const sig = filled.map((f) => (f ? 1 : 0)).join("");
  const [fresh, setFresh] = useState<number[]>([]), [last, setLast] = useState(sig);
  useEffect(() => { if (sig !== last) { const n = [...sig].map((c, i) => (c === "1" && last[i] !== "1" ? i : -1)).filter((i) => i >= 0); setFresh(n); setLast(sig); const t = setTimeout(() => setFresh([]), 1800); return () => clearTimeout(t); } }, [sig, last]);
  // its layer sits just above the page's own background (z-index -1 inside the page)
  useEffect(() => { const el = document.querySelector<HTMLElement>(".diy-page"); if (!el) return; const was = el.style.isolation; el.style.isolation = "isolate"; return () => { el.style.isolation = was; }; }, []);
  const [vh, setVh] = useState(() => (typeof innerHeight === "number" ? innerHeight : 900));
  useEffect(() => { const on = () => setVh(innerHeight); addEventListener("resize", on); return () => removeEventListener("resize", on); }, []);
  // exploded: parts spread apart in depth and sideways; together: closed up into one page
  const gap = 120 * (1 - prog) + 2, total = parts.reduce((s, x) => s + x.h, 0);
  const span = total + (parts.length - 1) * gap * 0.75, tiltR = ((52 - 10 * prog) * Math.PI) / 180, spinR = ((32 - 6 * prog) * Math.PI) / 180;
  // the height the tilted, turned page takes on screen, so it always fits the window with a margin
  const proj = span * Math.cos(tiltR) * Math.cos(spinR) + 760 * Math.sin(spinR) * Math.cos(tiltR) + gap * 0.6;
  const scale = Math.max(0.22, Math.min(0.72, (vh * 0.8) / proj));
  const tilt = 52 - 10 * prog, spin = -32 + 6 * prog;
  const html = useMemo(() => parts.map((x) => partHTML(x, a, acc)), [kind, acc, a.name, a.tagline, a.logo, a.items, a.cats, a.about, a.story, a.btype, a.etype, a.email, a.phone, a.city, a.evenue, a.cta]); // eslint-disable-line react-hooks/exhaustive-deps
  let y = 0;
  return (
    <div className="xbg" aria-hidden style={{ opacity: Math.max(0.2, Math.min(1, strength / 100)), ["--xacc" as any]: acc }}>
      <style>{CSS}</style>
      <div className="xwrap" style={{ height: span, transform: `translate(-50%,-50%) translateY(${4 - 6 * prog}vh) scale(${scale}) rotateX(${tilt}deg) rotateZ(${spin}deg)` }}>
        <div className="xsway">
          {parts.map((x, i) => {
            const top = y; y += x.h;
            const z = (parts.length - i) * gap * 0.35, side = (1 - prog) * (i % 2 ? 26 : -26), lift = i * gap * 0.75;
            const xc = x.k === "footer" ? "#111" : PAL[i % PAL.length];
            return <div key={i} className={`xs-l ${filled[i] ? "" : "ghost"} ${fresh.includes(i) ? "fresh" : ""}`} style={{ ["--xc" as any]: xc, position: "absolute", left: 0, width: 760, top, height: x.h, transform: `translate3d(${side}px,${lift}px,${z}px)` }} dangerouslySetInnerHTML={{ __html: html[i] }} />;
          })}
        </div>
      </div>
      {BITS.map(([x, y, k, c, r], i) => {
        // they hang at the edges while the page is apart, and drift in and fade as it comes together
        const pull = prog * 0.12;
        return <div key={"b" + i} className="bit" style={{ left: `${x + (50 - x) * pull}%`, top: `${y + (50 - y) * pull}%`, opacity: 0.95 - prog * 0.8, ["--r" as any]: `${r}deg`, ["--d" as any]: `${5 + (i % 5)}s` }} dangerouslySetInnerHTML={{ __html: bitHTML(k, c, acc) }} />;
      })}
      {dim > 0 && !over && <div className="xveil" style={{ background: shade === "light" ? `rgba(255,255,255,${dim / 100})` : `rgba(8,10,14,${dim / 100})`, backdropFilter: `blur(${Math.round(dim / 12)}px)` }} />}
    </div>
  );
}
