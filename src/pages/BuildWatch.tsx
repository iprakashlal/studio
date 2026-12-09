// Track my web, while a self-edit website is being put online (idea 1 and idea 4 of the waiting plan):
//  BuildView  their own website, drawn small, filling in section by section as the build moves on;
//  BuildSteps the build's stages in plain words, ticked off as they finish;
//  useEta     about how long is left, worked out from how fast it has been going;
//  TellMe     "you don't have to watch": the email we send when it's online, a notice on this device, and what closing the tab does;
//  useBuildTab the tab's title shows the percentage, closing the tab asks first, and the notice goes out when it's online.
import { useEffect, useMemo, useRef, useState } from "react";
import { STUDIO_BUILD } from "../build-info";
import { buildDesign, themeOf, type Answers } from "../lib/designer";
import type { Track } from "../lib/designapi";
import { TEMPLATES } from "../schema";

/* ---------- the stages, matched to the build's own percentages (lib/diyauto) ---------- */
const STAGES: [string, number][] = [
  ["Getting ready", 8],
  ["Building your pages from your design", 10],
  ["Uploading your photos", 25],
  ["Saving your words", 40],
  ["Putting your pages online", 94],
  ["Making sure it opens everywhere", 99],
  ["Online", 100],
];

export function BuildSteps({ pct, stopped }: { pct: number; stopped: boolean }) {
  const cur = STAGES.findIndex(([, end]) => pct < end);
  return (
    <ol className="flex flex-col gap-2 text-[13.5px]" aria-label="Steps">
      {STAGES.map(([name], i) => {
        const done = cur === -1 || i < cur, now = i === cur;
        return (
          <li key={name} className={`flex items-center gap-2.5 ${done ? "text-ink-200" : now ? "font-semibold text-ink-100" : "text-ink-500"}`}>
            <span aria-hidden className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[11px] ${done ? "border-emerald-400/60 bg-emerald-400/15 text-emerald-300" : now ? (stopped ? "border-rose-400/60 text-rose-300" : "border-brand-400 text-brand-300") : "border-ink-700"}`}>
              {done ? "✓" : now ? (stopped ? "!" : <i className="bw-dot block h-1.5 w-1.5 rounded-full bg-current" />) : null}
            </span>
            <span>{name}</span>
            <span className="sr-only">{done ? " (done)" : now ? (stopped ? " (stopped)" : " (now)") : ""}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** About how many milliseconds are left: from how fast the percentage has moved on this page (null until it can tell). */
export function useEta(pct: number, on: boolean): number | null {
  const first = useRef<{ t: number; p: number } | null>(null), [eta, setEta] = useState<number | null>(null);
  useEffect(() => {
    if (!on) return;
    const now = Date.now();
    if (!first.current) { if (pct > 0 && pct < 90) first.current = { t: now, p: pct }; return; }
    const dp = pct - first.current.p, dt = now - first.current.t;
    if (dp >= 4 && dt > 8000) { const left = ((100 - pct) * dt) / dp; setEta((e) => (e == null ? left : e * 0.6 + left * 0.4)); }
  }, [pct, on]);
  return eta;
}
export const etaText = (eta: number | null, pct: number) =>
  pct >= 96 ? "Almost there" : eta == null ? "Usually a few minutes" : eta < 60_000 ? "Less than a minute left" : `About ${Math.ceil(eta / 60_000)} minute${Math.ceil(eta / 60_000) === 1 ? "" : "s"} left`;

/* ---------- their own website, filling in ---------- */
/** The page's sections, top to bottom: past single wrappers, with a main's own sections counted one by one. */
function sectionsOf(doc: Document): HTMLElement[] {
  const shown = (e: Element) => !/^(SCRIPT|STYLE|LINK|TEMPLATE|NOSCRIPT)$/.test(e.tagName) && (e as HTMLElement).offsetHeight > 0 && getComputedStyle(e).position !== "fixed";
  let root: Element = doc.body;
  for (let i = 0; i < 4; i++) { const k = [...root.children].filter(shown); if (k.length === 1) root = k[0]; else break; }
  const out: HTMLElement[] = [], tall = doc.documentElement.clientHeight * 2.2;
  for (const k of [...root.children].filter(shown) as HTMLElement[]) {
    const inner = [...k.children].filter(shown) as HTMLElement[];
    if (k.tagName === "MAIN" || (k.offsetHeight > tall && inner.length > 2)) out.push(...inner); else out.push(k);
  }
  return out.filter((e) => e.offsetHeight >= 60);
}
const top = (e: HTMLElement) => e.getBoundingClientRect().top + (e.ownerDocument.defaultView?.scrollY || 0);
const BW_CSS = `[data-bw=wait]{filter:blur(7px) grayscale(.7);opacity:.28;transition:filter .9s ease,opacity .9s ease}
[data-bw=now]{filter:blur(2px);opacity:.75;transition:filter .9s ease,opacity .9s ease}
[data-bw=done]{transition:filter .9s ease,opacity .9s ease}
#bw-shine{position:absolute;left:0;right:0;z-index:2147483000;pointer-events:none;background:linear-gradient(100deg,transparent 25%,rgba(255,255,255,.42) 50%,transparent 75%);background-size:250% 100%;animation:bwShine 1.7s linear infinite;transition:top .6s ease,height .6s ease}
@keyframes bwShine{from{background-position:130% 0}to{background-position:-130% 0}}
html,body{scrollbar-width:none}::-webkit-scrollbar{display:none}
@media (prefers-reduced-motion:reduce){#bw-shine{animation:none;background:rgba(255,255,255,.12)}}`;

export function BuildView({ t, pct, stopped }: { t: Track; pct: number; stopped: boolean }) {
  const box = useRef<HTMLDivElement>(null), frame = useRef<HTMLIFrameElement>(null);
  const [content, setContent] = useState<any>(null), [w, setW] = useState(0), [ready, setReady] = useState(false);
  const secs = useRef<HTMLElement[]>([]);
  // Their design, built the same way "See my design" builds it.
  useEffect(() => {
    if (!t.design) return; let live = true;
    buildDesign(t.design.answers as Answers, t.design.copy, { ...(t.design.logo ? { logo: t.design.logo } : {}), ...(t.design.pics ? { pics: t.design.pics } : {}) })
      .then((d) => { if (live && d && TEMPLATES[d.kind]) setContent({ kind: d.kind, content: d.content }); }).catch(() => {});
    return () => { live = false; };
  }, [t.num]);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width)); ro.observe(el); return () => ro.disconnect();
  }, [!!content]);
  // The page asks for its content; once it has drawn, its sections are found and the reveal starts.
  useEffect(() => {
    if (!content) return; let tm = 0;
    const on = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.data?.type !== "cms:ready") return;
      frame.current?.contentWindow?.postMessage({ type: "cms:content", content: content.content, assets: {} }, location.origin);
      clearTimeout(tm); tm = window.setTimeout(() => {
        try {
          const doc = frame.current?.contentDocument; if (!doc) return;
          if (!doc.getElementById("bw-css")) { const s = doc.createElement("style"); s.id = "bw-css"; s.textContent = BW_CSS; doc.head.appendChild(s); }
          secs.current = sectionsOf(doc); setReady(true);
        } catch { /* another origin: shown without the reveal */ setReady(true); }
      }, 1400);
    };
    addEventListener("message", on);
    return () => { removeEventListener("message", on); clearTimeout(tm); };
  }, [content]);
  // How much of it has come together: nothing until the pages start being built, all of it once they're online.
  useEffect(() => {
    if (!ready) return;
    const doc = frame.current?.contentDocument, win = frame.current?.contentWindow, list = secs.current;
    if (!doc || !win || !list.length) return;
    const f = pct >= 94 ? 1 : Math.max(0, Math.min(1, (pct - 8) / (94 - 8))), n = list.length, done = Math.floor(f * n);
    list.forEach((s, i) => s.setAttribute("data-bw", i < done ? "done" : i === done && !stopped ? "now" : "wait"));
    let shine = doc.getElementById("bw-shine");
    const now = done < n && !stopped ? list[done] : null;
    if (now) {
      if (!shine) { shine = doc.createElement("div"); shine.id = "bw-shine"; doc.body.appendChild(shine); }
      shine.style.top = top(now) + "px"; shine.style.height = now.offsetHeight + "px";
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      win.scrollTo({ top: Math.max(0, top(now) - 60), behavior: calm ? "auto" : "smooth" });
    } else { shine?.remove(); if (f >= 1) win.scrollTo({ top: 0, behavior: "smooth" }); }
  }, [ready, pct, stopped]);
  const scale = w ? w / 1280 : 0.3, hgt = w ? Math.min(440, Math.round(w * 0.66)) : 320;
  const base = useMemo(() => (content ? `templates/${content.kind}/` : ""), [content]);
  if (!t.design) return null;
  return (
    <figure className="m-0 flex min-w-0 flex-col overflow-hidden rounded-2xl border border-ink-700 bg-ink-900/60 shadow-[0_24px_50px_-30px_rgba(0,0,0,.7)]" aria-label="Your website, coming together">
      <figcaption className="flex items-center gap-2 border-b border-ink-700/80 px-3.5 py-2 text-[12px] text-ink-400">
        <span aria-hidden className={`h-2 w-2 rounded-full ${stopped ? "bg-rose-400" : pct >= 94 ? "bg-emerald-400" : "bw-dot bg-brand-400"}`} />
        <span className="truncate font-semibold text-ink-200">{t.name}</span>
        <span className="ml-auto shrink-0">{stopped ? "Paused" : pct >= 94 ? "All pages in" : "Being built"}</span>
      </figcaption>
      <div ref={box} aria-hidden className="pointer-events-none relative w-full overflow-hidden" style={{ height: hgt, background: "rgb(var(--ink-950, 10 12 20))" }}>
        {content && w > 0 && (
          <iframe ref={frame} name="cms-preview" title="" tabIndex={-1} src={`${base}index.html?v=${STUDIO_BUILD.id}&lite=1`}
            className="absolute left-0 top-0 origin-top-left border-0 transition-opacity duration-700"
            style={{ width: 1280, height: hgt / scale, transform: `scale(${scale})`, opacity: ready ? 1 : 0 }} />
        )}
        {!ready && <div className="absolute inset-0 flex flex-col gap-3 p-5">
          {[60, 90, 75, 40].map((x, i) => <span key={i} className="bw-bone block rounded-lg bg-ink-800/80" style={{ width: `${x}%`, height: i === 1 ? 64 : 16 }} />)}
        </div>}
      </div>
    </figure>
  );
}

/** The page's own bits: the pulsing dot of the step being done and the placeholder bones before the website has drawn. */
export const BW_PAGE_CSS = `.bw-dot{animation:bwPulse 1.4s ease-in-out infinite}.bw-bone{animation:bwBone 1.6s ease-in-out infinite}
@keyframes bwPulse{0%,100%{opacity:1}50%{opacity:.35}}@keyframes bwBone{0%,100%{opacity:.55}50%{opacity:1}}
@media (prefers-reduced-motion:reduce){.bw-dot,.bw-bone{animation:none}}`;

/* ---------- you don't have to watch ---------- */
const canNotify = () => typeof window !== "undefined" && "Notification" in window;
async function notify(title: string, body: string) {
  try {
    if (!canNotify() || Notification.permission !== "granted") return;
    const reg = await navigator.serviceWorker?.getRegistration?.().catch(() => undefined);
    if (reg) { await reg.showNotification(title, { body, tag: "diy-online" }); return; }
    const n = new Notification(title, { body, tag: "diy-online" }); n.onclick = () => { window.focus(); n.close(); };
  } catch { /* the browser said no */ }
}

/** From here the website is saved and its email has gone out: the page can be closed (see diyauto). */
export const SAFE_PCT = 97;
export function TellMe({ mail, safe, back }: { mail: string; safe?: boolean; back?: boolean }) {
  const [perm, setPerm] = useState<NotificationPermission | "none">(canNotify() ? Notification.permission : "none");
  const ok = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail.trim());
  const ask = async () => { try { setPerm(await Notification.requestPermission()); } catch { setPerm("denied"); } };
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-ink-700 bg-ink-900/40 p-5" aria-label="You don't have to watch">
      <div><h3 className="text-[15px] font-extrabold text-ink-100">You don't have to watch</h3>
        <p className="mt-1 text-[13px] text-ink-300">Do something else while it works. We'll let you know when it's online.</p></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex gap-3 rounded-xl border border-ink-700/80 p-3.5">
          <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0 text-brand-300"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3.5 6.5 8.5 6.5 8.5-6.5" /></svg>
          <p className="text-[13px] leading-relaxed text-ink-300"><b className="block text-ink-100">We'll email you</b>The moment it's online, with your website's link and your admin page, to {ok ? <b className="text-ink-200">{mail.trim()}</b> : "the email address you gave us for this website"}.</p>
        </div>
        {perm !== "none" && <div className="flex gap-3 rounded-xl border border-ink-700/80 p-3.5">
          <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0 text-brand-300"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10.3 20a1.9 1.9 0 0 0 3.4 0" /></svg>
          <div className="flex min-w-0 flex-col gap-2 text-[13px] leading-relaxed text-ink-300">
            <p><b className="block text-ink-100">A notice on this device</b>{perm === "granted" ? "On. You'll get a notice here when it's online, even in another tab." : perm === "denied" ? "Notices are blocked for this page. You can allow them in your browser's site settings." : "Get a notice here when it's online, even in another tab."}</p>
            {perm === "default" && <button type="button" className="btn btn-sm self-start" onClick={ask}>Turn on notices</button>}
          </div>
        </div>}
      </div>
      {safe ? <p role="status" className="flex items-start gap-2.5 rounded-xl border border-emerald-400/40 bg-emerald-400/5 p-3.5 text-[13px] leading-relaxed text-ink-200"><span aria-hidden className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-400 text-[12px] font-bold text-ink-950">✓</span><span><b className="block text-ink-100">You can close this page now</b>Your website is saved and your email is on its way. We're only checking that it opens everywhere.</span></p>
        : <p className="text-[12.5px] leading-relaxed text-ink-400">{back && <b className="mb-1 block text-ink-200">Welcome back. It's carrying on from where it stopped.</b>}Keep this tab open until the last step. You can use other tabs and apps meanwhile. If the tab is closed before then, nothing is lost: the work pauses and carries on when you open this page again.</p>}
    </div>
  );
}

/** While it's being built: the tab's title shows how far it has got, and closing the tab asks first. When it's online and the
 *  page isn't being looked at, a notice goes out (if allowed) and the title says so until the page is looked at again. */
export function useBuildTab({ building, pct, online, name }: { building: boolean; pct: number; online: boolean; name: string }) {
  const safe = pct >= SAFE_PCT;
  const was = useRef(false), title = useRef("");
  useEffect(() => {
    if (!building) return;
    title.current ||= document.title; was.current = true;
    document.title = `${Math.round(pct)}% · Putting your website online`;
  }, [building, pct]);
  useEffect(() => {
    if (!building || safe) return;
    const stay = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    addEventListener("beforeunload", stay); return () => removeEventListener("beforeunload", stay);
  }, [building, safe]);
  useEffect(() => {
    if (building || !was.current) return;
    const back = title.current; was.current = false;
    if (!online) { if (back) document.title = back; return; }
    if (document.visibilityState === "visible") { if (back) document.title = back; return; }
    document.title = "✓ Online · " + (back || name);
    notify("Your website is online", `${name} is live. Open the tab to see it and edit it.`);
    const seen = () => { if (document.visibilityState === "visible") { if (back) document.title = back; document.removeEventListener("visibilitychange", seen); } };
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [building, online]);
  useEffect(() => () => { if (was.current && title.current) document.title = title.current; }, []);
}

/* ---------- your launch post (idea 5): a "We're live" picture from their own design, ready to share ---------- */
type Fmt = "square" | "story";
const wrap = (g: CanvasRenderingContext2D, text: string, max: number, lines: number): string[] => {
  const out: string[] = []; let cur = "";
  for (const w of text.split(/\s+/).filter(Boolean)) { const t = cur ? cur + " " + w : w; if (g.measureText(t).width > max && cur) { out.push(cur); cur = w; if (out.length === lines) break; } else cur = t; }
  if (out.length < lines && cur) out.push(cur);
  if (out.length === lines && text.split(/\s+/).join(" ").length > out.join(" ").length) out[lines - 1] = out[lines - 1].replace(/\s*\S*$/, "") + "…";
  return out;
};
const seeded = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296; };
const hostOf = (u: string) => u.replace(/^https?:\/\//, "").replace(/\/$/, "");

type Pal = { bg: string; surface: string; deep: string; text: string; soft: string; line: string; c1: string; c2: string; c3: string };
const postColors = (t: Track): Pal => { const a = (t.design?.answers || {}) as Answers, th = themeOf(t.kind as any, String(a.themeid || a.theme || "")); return th?.colors || { bg: "#0f1226", surface: "#1a1f3d", deep: "#090b18", text: "#f8fafc", soft: "#a5acc8", line: "#2a3060", c1: "#6b6af5", c2: "#23c4c4", c3: "#ffb020" }; };
/** The launch post's backgrounds, all in the design's own colours. Patterns stay faint where the words go. */
export const BGS = [["confetti", "Confetti"], ["gradient", "Soft gradient"], ["spotlight", "Spotlight"], ["stripes", "Stripes"], ["grid", "Grid paper"], ["dots", "Dots"], ["waves", "Waves"], ["sunburst", "Sunburst"], ["split", "Split"], ["rings", "Rings"]] as const;
export type BgKind = typeof BGS[number][0];
function drawBg(g: CanvasRenderingContext2D, W: number, H: number, C: Pal, kind: BgKind, rnd: () => number) {
  const k = W / 1080, S = Math.max(W, H);
  g.save(); g.globalAlpha = 1; g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
  const circle = (x: number, y: number, r: number, c: string, o: number) => { g.globalAlpha = o; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; };
  const radial = (x: number, y: number, r: number, c: string, o: number) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); g.globalAlpha = o; gr.addColorStop(0, c); gr.addColorStop(1, "transparent"); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.globalAlpha = 1; };
  switch (kind) {
    case "confetti":
      circle(W * 0.92, H * 0.1, 380 * k, C.c1, 0.9); circle(W * 0.05, H * 0.95, 300 * k, C.c2, 0.75); circle(W * 0.8, H * 0.88, 90 * k, C.c3, 0.85);
      for (let i = 0; i < 34; i++) { g.save(); g.translate(rnd() * W, rnd() * H * 0.55 + 40 * k); g.rotate(rnd() * Math.PI); g.fillStyle = [C.c1, C.c2, C.c3][i % 3]; g.globalAlpha = 0.85; g.fillRect(-9 * k, -4 * k, (18 + rnd() * 10) * k, 8 * k); g.restore(); }
      break;
    case "gradient":
      radial(W * 0.1, H * 0.05, S * 0.75, C.c1, 0.55); radial(W * 0.95, H * 0.35, S * 0.6, C.c2, 0.45); radial(W * 0.4, H * 1.05, S * 0.7, C.c3, 0.4);
      break;
    case "spotlight":
      g.fillStyle = C.deep; g.fillRect(0, 0, W, H); radial(W * 0.5, -H * 0.1, S * 0.95, C.c1, 0.6); radial(W * 0.5, H * 0.2, S * 0.5, C.bg, 0.55);
      for (let i = 0; i < 900 * k * k + 200; i++) { g.globalAlpha = 0.05; g.fillStyle = rnd() > 0.5 ? "#fff" : "#000"; g.fillRect(rnd() * W, rnd() * H, 2 * k + 0.5, 2 * k + 0.5); }
      break;
    case "stripes":
      g.save(); g.translate(W / 2, H / 2); g.rotate(-Math.PI / 5);
      for (let x = -S * 1.2, n = 0; x < S * 1.2; x += 110 * k, n++) { g.globalAlpha = 0.16; g.fillStyle = [C.c1, C.c2, C.c3][n % 3]; g.fillRect(x, -S * 1.2, 52 * k, S * 2.4); }
      g.restore(); circle(W * 0.95, H * 0.08, 200 * k, C.c1, 0.9);
      break;
    case "grid":
      g.strokeStyle = C.line; g.lineWidth = Math.max(1, 2 * k); g.globalAlpha = 0.8;
      for (let x = 0; x <= W; x += 60 * k) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (let y = 0; y <= H; y += 60 * k) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      g.globalAlpha = 1; g.fillStyle = C.c1; g.fillRect(W - 300 * k, 60 * k, 240 * k, 240 * k); circle(W - 300 * k, 300 * k, 70 * k, C.c3, 0.95);
      break;
    case "dots":
      for (let y = 30 * k, r = 0; y < H; y += 54 * k, r++) for (let x = (r % 2 ? 57 : 30) * k; x < W; x += 54 * k) circle(x, y, 7 * k, [C.c1, C.c2, C.c3][(r + Math.round(x)) % 3], 0.22);
      circle(W * 0.9, H * 0.12, 160 * k, C.c2, 0.85);
      break;
    case "waves":
      for (let n = 0; n < 4; n++) {
        const base = H * (0.81 + n * 0.05), amp = (24 - n * 4) * k; g.globalAlpha = 0.55 + n * 0.12; g.fillStyle = [C.c1, C.c2, C.c3, C.c1][n];
        g.beginPath(); g.moveTo(0, H); g.lineTo(0, base);
        for (let x = 0; x <= W; x += 10 * k) g.lineTo(x, base + Math.sin((x / W) * Math.PI * 2 * (1.2 + n * 0.3) + n) * amp);
        g.lineTo(W, H); g.closePath(); g.fill();
      }
      g.globalAlpha = 1;
      break;
    case "sunburst":
      g.save(); g.translate(W * 1.02, -H * 0.02);
      for (let i = 0; i < 28; i++) { g.globalAlpha = i % 2 ? 0.14 : 0.06; g.fillStyle = i % 4 < 2 ? C.c1 : C.c2; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, S * 1.6, (i * Math.PI * 2) / 28, ((i + 1) * Math.PI * 2) / 28); g.closePath(); g.fill(); }
      g.restore(); circle(W * 1.02, -H * 0.02, 230 * k, C.c3, 0.95);
      break;
    case "split":
      g.fillStyle = C.c1; g.beginPath(); g.moveTo(W * 0.8, 0); g.lineTo(W, 0); g.lineTo(W, H); g.lineTo(W * 0.92, H); g.closePath(); g.fill();
      g.globalAlpha = 0.85; g.fillStyle = C.c2; g.beginPath(); g.moveTo(W * 0.88, 0); g.lineTo(W, 0); g.lineTo(W, H * 0.4); g.closePath(); g.fill(); g.globalAlpha = 1;
      break;
    case "rings":
      g.lineWidth = 26 * k;
      for (let n = 0; n < 9; n++) { g.globalAlpha = 0.5 - n * 0.045; g.strokeStyle = [C.c1, C.c2, C.c3][n % 3]; g.beginPath(); g.arc(W * 0.92, H * 0.12, (90 + n * 62) * k, 0, Math.PI * 2); g.stroke(); }
      g.globalAlpha = 1;
      break;
  }
  g.restore();
}
/** A background's small picture, for its button. */
function BgThumb({ t, kind }: { t: Track; kind: BgKind }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const c = cv.current; if (!c) return; c.width = 112; c.height = 112; drawBg(c.getContext("2d")!, 112, 112, postColors(t), kind, seeded(t.name + "square")); }, [t.num, kind]);
  return <canvas ref={cv} aria-hidden className="h-full w-full" />;
}

async function drawPost(cv: HTMLCanvasElement, t: Track, fmt: Fmt, url: string, bg: BgKind) {
  const a = (t.design?.answers || {}) as Answers, th = themeOf(t.kind as any, String(a.themeid || a.theme || ""));
  const C = postColors(t);
  const W = 1080, H = fmt === "story" ? 1920 : 1080; cv.width = W; cv.height = H;
  const g = cv.getContext("2d", { willReadFrequently: true })!, font = (th?.display ? `"${th.display}", ` : "") + "Inter, system-ui, sans-serif";
  try { if (th?.display) await (document as any).fonts?.load?.(`800 80px "${th.display}"`); } catch { /* the fallback font is fine */ }
  drawBg(g, W, H, C, bg, seeded(t.name + fmt));
  const x = 90; let y = fmt === "story" ? 640 : 300;
  // their logo, top left
  if (t.design?.logo) { try { const im = new Image(); im.src = t.design.logo; await im.decode(); const s = 120, k = Math.min(s / im.width, s / im.height); g.drawImage(im, x, 90, im.width * k, im.height * k); } catch { /* no logo then */ } }
  // Every piece of text is checked against the pixels actually behind it (the backgrounds differ a lot): the theme's own
  // colour when it reads clearly there, else light or dark, whichever reads better.
  const rgb = (c: string): number[] => { g.fillStyle = "#000"; g.fillStyle = c; const v = String(g.fillStyle); if (v[0] === "#") return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)); const m = /([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/.exec(v); return m ? [+m[1], +m[2], +m[3]] : [0, 0, 0]; };
  const lin = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L = (c: number[]) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const cr = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const ink = (want: string, rx: number, ry: number, rw: number, rh: number, need = 4.5) => {
    const X = Math.max(0, Math.floor(rx)), Y = Math.max(0, Math.floor(ry)), w = Math.max(1, Math.min(W - X, Math.ceil(rw))), h = Math.max(1, Math.min(H - Y, Math.ceil(rh)));
    let d: Uint8ClampedArray; try { d = g.getImageData(X, Y, w, h).data; } catch { return want; }
    const ls: number[] = [];
    for (let i = 0; i < d.length; i += 4 * 37) ls.push(L([d[i], d[i + 1], d[i + 2]]));
    const worst = (c: string) => { const l = L(rgb(c)); return Math.min(...ls.map((b) => cr(l, b))); };
    if (worst(want) >= need) return want;
    const light = "#ffffff", dark = "#111827"; return worst(light) >= worst(dark) ? light : dark;
  };
  // "We're live" pill
  g.font = `800 38px ${font}`; const pill = "We're live!"; const pw = g.measureText(pill).width + 56;
  g.fillStyle = C.c1; g.beginPath(); (g as any).roundRect ? (g as any).roundRect(x, y, pw, 72, 36) : g.rect(x, y, pw, 72); g.fill();
  g.fillStyle = ink(C.bg, x + 6, y + 6, pw - 12, 60); g.textBaseline = "middle"; g.fillText(pill, x + 28, y + 37);
  // the name, big
  y += 130; g.textBaseline = "alphabetic";
  let size = 128; g.font = `800 ${size}px ${font}`;
  while (size > 72 && wrap(g, t.name, W - 2 * x, 3).some((l) => g.measureText(l).width > W - 2 * x)) { size -= 8; g.font = `800 ${size}px ${font}`; }
  const names = wrap(g, t.name, W - 2 * x, 3), nw = Math.max(...names.map((l) => g.measureText(l).width));
  g.fillStyle = ink(C.text, x, y + size * 0.15, nw, names.length * size);
  for (const l of names) { y += size; g.fillText(l, x, y); }
  // what it is
  const about = String(a.about || "").trim();
  if (about) {
    y += 40; g.font = `500 40px ${font}`; const lines = wrap(g, about, W - 2 * x - 60, 3), aw = Math.max(...lines.map((l) => g.measureText(l).width));
    g.fillStyle = ink(C.soft, x, y + 14, aw, lines.length * 54); for (const l of lines) { y += 54; g.fillText(l, x, y); }
  }
  // where to find it
  const by = H - (fmt === "story" ? 300 : 150), label = url ? hostOf(url) : "Opening very soon";
  g.font = `700 40px ${font}`; const bw = Math.min(W - 2 * x, g.measureText(label).width + 80);
  g.fillStyle = C.surface; g.globalAlpha = 0.95; g.beginPath(); (g as any).roundRect ? (g as any).roundRect(x, by, bw, 88, 44) : g.rect(x, by, bw, 88); g.fill(); g.globalAlpha = 1;
  g.fillStyle = ink(C.text, x + 20, by + 10, bw - 40, 68); g.textBaseline = "middle"; g.fillText(label, x + 40, by + 46, bw - 80);
}

export function LaunchPost({ t, url }: { t: Track; url: string }) {
  const cv = useRef<HTMLCanvasElement>(null), [fmt, setFmt] = useState<Fmt>("square"), [note, setNote] = useState(""), [bg, setBg] = useState<BgKind>("confetti");
  const about = String((t.design?.answers as Answers | undefined)?.about || "").trim();
  const auto = `We're live! ${t.name} is now online${url ? `: ${url.replace(/\/$/, "")}` : ""}.${about ? " " + about + "." : ""}`.replace(/\.\.$/, ".");
  const [cap, setCap] = useState(auto), edited = useRef(false);
  useEffect(() => { if (!edited.current) setCap(auto); }, [auto]);
  useEffect(() => { if (cv.current) drawPost(cv.current, t, fmt, url, bg).catch(() => {}); }, [t.num, fmt, url, bg]);
  const blob = () => new Promise<Blob | null>((ok) => cv.current ? cv.current.toBlob(ok, "image/png") : ok(null));
  const fname = `${(t.name || "website").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "website"}-launch-post.png`;
  const say = (s: string) => { setNote(s); setTimeout(() => setNote(""), 2200); };
  const download = async () => { const b = await blob(); if (!b) return; const u = URL.createObjectURL(b), x = document.createElement("a"); x.href = u; x.download = fname; x.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); say("Picture saved"); };
  const canShare = typeof navigator !== "undefined" && !!(navigator as any).canShare;
  const share = async () => { const b = await blob(); if (!b) return; const f = new File([b], fname, { type: "image/png" }); try { if ((navigator as any).canShare({ files: [f] })) await navigator.share({ files: [f], text: cap }); else await navigator.share({ text: cap }); } catch { /* closed */ } };
  const copy = async () => { try { await navigator.clipboard.writeText(cap); say("Caption copied"); } catch { say("Select the caption and copy it"); } };
  return (
    <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_17rem]">
      <figure className="m-0 grid place-items-center overflow-hidden rounded-2xl border border-ink-700 bg-ink-900/60 p-3">
        <canvas ref={cv} aria-label={`Your launch picture: We're live, ${t.name}`} role="img" className="h-auto max-h-[440px] w-auto max-w-full rounded-xl shadow-[0_20px_40px_-24px_rgba(0,0,0,.7)]" />
      </figure>
      <div className="flex flex-col gap-3.5">
        <div><h3 className="text-[15px] font-extrabold text-ink-100">Your launch post, ready</h3>
          <p className="mt-1 text-[13px] text-ink-300">Made from your design. Share it the moment your website is online.</p></div>
        <div className="inline-flex self-start rounded-full border border-ink-700 p-0.5 text-[12.5px]" role="radiogroup" aria-label="Size">
          {([["square", "Post (square)"], ["story", "Story"]] as const).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={fmt === k} onClick={() => setFmt(k)} className={`rounded-full px-3 py-1 font-semibold ${fmt === k ? "bg-brand-500 text-white" : "text-ink-300 hover:text-ink-100"}`}>{l}</button>)}
        </div>
        <div className="flex flex-col gap-1.5"><span className="text-[12.5px] font-semibold text-ink-300" id="lp-bg">Background</span>
          <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-labelledby="lp-bg">
            {BGS.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={bg === k} aria-label={l} title={l} onClick={() => setBg(k)}
              className={`aspect-square overflow-hidden rounded-lg border-2 transition ${bg === k ? "border-brand-500 ring-2 ring-brand-500/30" : "border-ink-700 hover:border-ink-500"}`}><BgThumb t={t} kind={k} /></button>)}
          </div>
        </div>
        <label className="flex flex-col gap-1.5"><span className="text-[12.5px] font-semibold text-ink-300">Caption</span>
          <textarea className="input min-h-[6.5rem] text-[13.5px]" value={cap} onChange={(e) => { edited.current = true; setCap(e.target.value); }} /></label>
        {!url && <p className="text-[12px] text-ink-400">Your website's link is added to the picture and the caption as soon as it's online.</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-pri btn-sm" onClick={download}>Save picture</button>
          {canShare && <button type="button" className="btn btn-sm" onClick={share}>Share</button>}
          <button type="button" className="btn btn-sm" onClick={copy}>Copy caption</button>
        </div>
        {note && <p role="status" className="text-[12.5px] font-semibold text-emerald-400">{note}</p>}
      </div>
    </div>
  );
}

/** The launch post tab: it sparkles until it's opened once (for this website, on this device). */
export function useLaunchSeen(num: number): [boolean, () => void] {
  const key = "diy-launch-seen:" + num;
  const read = () => { try { return localStorage.getItem(key) === "1"; } catch { return false; } };
  const [seen, setSeen] = useState(read);
  useEffect(() => { setSeen(read()); }, [key]);
  return [seen, () => { setSeen(true); try { localStorage.setItem(key, "1"); } catch { /* private mode */ } }];
}
export const LP_TAB_CSS = `.lp-new{position:relative}
.lp-new::before{content:"";position:absolute;inset:-2px;padding:2px;border-radius:inherit;pointer-events:none;background:conic-gradient(from var(--lpa),#ff7ab6,#ffb020,#23c4c4,#6b6af5,#ff7ab6);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);animation:lpSpin 2.4s linear infinite}
.lp-spark{display:inline-block;animation:lpTwinkle 1.2s ease-in-out infinite}
@property --lpa{syntax:"<angle>";inherits:false;initial-value:0deg}
@keyframes lpSpin{to{--lpa:360deg}}@keyframes lpTwinkle{0%,100%{transform:scale(1) rotate(0);opacity:1}50%{transform:scale(1.35) rotate(25deg);opacity:.6}}
@media (prefers-reduced-motion:reduce){.lp-new::before,.lp-spark{animation:none}}`;

/* ---------- get ready while we build (idea 2): small things to do now, ticked off on this device ---------- */
export function GetReady({ t, mail }: { t: Track; mail: string }) {
  const key = "diy-ready:" + t.num;
  const [done, setDone] = useState<Record<string, boolean>>(() => { try { return JSON.parse(localStorage.getItem(key) || "{}") || {}; } catch { return {}; } });
  const tick = (k: string, v = !done[k]) => { const n = { ...done, [k]: v }; setDone(n); try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* private mode */ } };
  const about = String((t.design?.answers as Answers | undefined)?.about || "").trim();
  const [line, setLine] = useState(() => { try { return localStorage.getItem(key + ":line") ?? `${t.name}${about ? ` · ${about}` : ""}`.slice(0, 155); } catch { return t.name; } });
  const [copied, setCopied] = useState(false), [dom, setDom] = useState<"" | "yes" | "no">(() => (done.domYes ? "yes" : done.domNo ? "no" : ""));
  const saveLine = (v: string) => { setLine(v); try { localStorage.setItem(key + ":line", v); } catch { /* private mode */ } };
  const ok = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail.trim());
  const items = ["line", "photos", "domain", "inbox"], n = items.filter((k) => done[k]).length;
  // (a plain function, not a component: a component made here would be new on every keystroke and lose the text box's focus)
  const item = (id: string, title: string, children: React.ReactNode) => (
    <li className={`flex gap-3 rounded-xl border p-4 transition ${done[id] ? "border-emerald-400/40 bg-emerald-400/5" : "border-ink-700/80"}`}>
      <button type="button" role="checkbox" aria-checked={!!done[id]} aria-label={title} onClick={() => tick(id)}
        className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 text-[13px] font-bold transition ${done[id] ? "border-emerald-400 bg-emerald-400 text-ink-950" : "border-ink-500 text-transparent hover:border-brand-400"}`}>✓</button>
      <div className="flex min-w-0 flex-1 flex-col gap-2 text-[13.5px] leading-relaxed text-ink-300"><b className={`text-[14.5px] ${done[id] ? "text-ink-300 line-through decoration-ink-500" : "text-ink-100"}`}>{title}</b>{children}</div>
    </li>
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-[15px] font-extrabold text-ink-100">Get ready while we build</h3>
        <span className="text-[13px] font-semibold text-ink-400" aria-live="polite">{n} of {items.length} ready</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-ink-800/70" aria-hidden><i className="block h-full rounded-full bg-emerald-400 transition-[width] duration-500" style={{ width: `${(n / items.length) * 100}%` }} /></div>
      <ul className="flex flex-col gap-2.5">
        {item("line", "Write your line for Google", <>
          <p>One sentence people see under your name in search results and when your link is shared.</p>
          <textarea className="input min-h-[4.5rem] text-[13.5px]" maxLength={160} value={line} onChange={(e) => saveLine(e.target.value)} aria-label="Your line for Google" />
          <div className="flex flex-wrap items-center gap-2"><span className={`text-[12px] ${line.length > 155 ? "text-amber-300" : "text-ink-500"}`}>{line.length} / 155</span>
            <button type="button" className="btn btn-sm" onClick={async () => { try { await navigator.clipboard.writeText(line); setCopied(true); setTimeout(() => setCopied(false), 1800); tick("line", true); } catch { /* the browser said no: select and copy */ } }}>{copied ? "Copied" : "Copy"}</button></div>
          <p className="text-[12.5px] text-ink-400">Once it's online, paste it in your admin page: Settings → Title &amp; metadata → Description. It's kept on this device until then.</p>
        </>)}
        {item("photos", "Pick a few photos", <>
          <p>Four to six of your best: {t.kind === "restaurant" ? "your food, the place and the people" : t.kind === "store" ? "your products on a plain background" : t.kind === "events" ? "past events, the venue and the people" : t.kind === "portfolio" ? "your work and a friendly photo of you" : "your work, your place and your team"}. Wide (landscape), well lit, and sharp. You'll add them in your admin page once it's online.</p>
        </>)}
        {item("domain", "Your own web address", <>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Do you have your own domain?">
            {([["yes", "I have a domain"], ["no", "Not yet"]] as const).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={dom === k} onClick={() => { setDom(k); const nn = { ...done, domYes: k === "yes", domNo: k === "no", domain: true }; setDone(nn); try { localStorage.setItem(key, JSON.stringify(nn)); } catch { /* private mode */ } }}
              className={`rounded-full border px-3 py-1 text-[12.5px] font-semibold ${dom === k ? "border-brand-400 bg-brand-500/15 text-ink-100" : "border-ink-700 text-ink-300 hover:text-ink-100"}`}>{l}</button>)}
          </div>
          {dom === "yes" && <p>Good. Once it's online, come back to this page and use "Your own domain": we'll show you the one setting to add where you bought it.</p>}
          {dom === "no" && <p>No problem. Your website gets its own address straight away, ready to share. You can connect a domain any time later.</p>}
        </>)}
        {item("inbox", "Check your inbox", <>
          <p>We'll email {ok ? <b className="text-ink-200">{mail.trim()}</b> : "you"} your website's link and your admin page the moment it's online. Add us to your contacts so it doesn't land in spam.</p>
        </>)}
      </ul>
    </div>
  );
}
