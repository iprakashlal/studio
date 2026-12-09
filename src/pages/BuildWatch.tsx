// Track my web, while a self-edit website is being put online (idea 1 and idea 4 of the waiting plan):
//  BuildView  their own website, drawn small, filling in section by section as the build moves on;
//  BuildSteps the build's stages in plain words, ticked off as they finish;
//  useEta     about how long is left, worked out from how fast it has been going;
//  TellMe     "you don't have to watch": the email we send when it's online, a notice on this device, and what closing the tab does;
//  useBuildTab the tab's title shows the percentage, closing the tab asks first, and the notice goes out when it's online.
import { useEffect, useMemo, useRef, useState } from "react";
import { STUDIO_BUILD } from "../build-info";
import { buildDesign, type Answers } from "../lib/designer";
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

export function TellMe({ mail }: { mail: string }) {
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
      <p className="text-[12.5px] leading-relaxed text-ink-400">Keep this tab open. You can use other tabs and apps meanwhile. If the tab is closed, the work pauses and carries on when you open this page again.</p>
    </div>
  );
}

/** While it's being built: the tab's title shows how far it has got, and closing the tab asks first. When it's online and the
 *  page isn't being looked at, a notice goes out (if allowed) and the title says so until the page is looked at again. */
export function useBuildTab({ building, pct, online, name }: { building: boolean; pct: number; online: boolean; name: string }) {
  const was = useRef(false), title = useRef("");
  useEffect(() => {
    if (!building) return;
    title.current ||= document.title; was.current = true;
    document.title = `${Math.round(pct)}% · Putting your website online`;
  }, [building, pct]);
  useEffect(() => {
    if (!building) return;
    const stay = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    addEventListener("beforeunload", stay); return () => removeEventListener("beforeunload", stay);
  }, [building]);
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
