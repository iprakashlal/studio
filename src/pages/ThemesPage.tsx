import { diyButtonCss } from "../lib/diypresets";
import { BrandMark, useBrand } from "../lib/brand";
import { STUDIO_BUILD } from "../build-info";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { THEMES, THEME_TAGS, type Theme } from "../themes/catalog";
import { withTheme } from "../lib/themepreview";
import { useKindPhotos } from "../lib/pictures";
import { BIZ_STYLE_TAGS, BIZ_TYPES, BIZ_THEMES } from "../themes/business";
import { REST_TAGS, REST_THEMES } from "../themes/restaurant";
import { EVT_GROUPS, EVT_THEMES, EVT_TYPES } from "../themes/events";
import { limitThemes } from "../themes/limit";
import { withoutReserved } from "../lib/designer";
import { ThemeSwatch } from "../themes/ThemeGallery";
import { themeCode } from "../themes/codes";
import { TEMPLATES } from "../schema";
import { Preview } from "../editor/Preview";
import { Logo, useToast, Skel } from "../ui/kit";
import { DevtoolsGuard, LoadVeil } from "../ui/PageGuard";
import { StudioPageLinksHere } from "./StudioPage";
import { designPageOn, readDesignSettings, useDesignSettings } from "../lib/designs";

// A public page (no sign-in) that shows every theme, so you can send it to a client.
// Hover a card for a live preview, click it for a bigger one, and quote the theme ID (T-07) to choose.
// URL: #/themes?v=store&t=velocity&list=velocity,blueprint

type Kind = "portfolio" | "store" | "business" | "restaurant" | "events";
/** How many cards a long list shows at first (events have close to two thousand themes). */
const STEP = 96;
/** Which list of themes a type uses: business and restaurant sites have their own. */
const family = (k: Kind) => (k === "business" || k === "restaurant" || k === "events" ? k : "shared");
const familyOf = (t: Theme) => (t.id.startsWith("biz-") ? "business" : t.id.startsWith("rest-") ? "restaurant" : t.id.startsWith("evt-") ? "events" : "shared");
const KINDS: { id: Kind; label: string }[] = [{ id: "portfolio", label: "Personal portfolio" }, { id: "store", label: "Shop" }, { id: "business", label: "Business portfolio" }, { id: "restaurant", label: "Restaurant & café" }, { id: "events", label: "Event" }];
/** Business sites have their own themes; personal portfolios and shops share the rest. */
const poolOf = (k: Kind): Theme[] => withoutReserved(limitThemes(k === "business" ? BIZ_THEMES : k === "restaurant" ? REST_THEMES : k === "events" ? EVT_THEMES : THEMES, undefined, k));
const ALL: Theme[] = [...THEMES, ...BIZ_THEMES, ...REST_THEMES, ...EVT_THEMES];
const LS = "site-studio:theme-shortlist";

function parse(): { v: Kind; t: string; list: string[] } {
  const q = new URLSearchParams(location.hash.split("?")[1] || "");
  const v: Kind = q.get("v") === "store" ? "store" : q.get("v") === "business" ? "business" : q.get("v") === "restaurant" ? "restaurant" : q.get("v") === "events" ? "events" : "portfolio";
  return { v, t: q.get("t") || "", list: (q.get("list") || "").split(",").filter((id) => ALL.some((t) => t.id === id)) };
}
function link(p: { v: Kind; t?: string; list?: string[] }) {
  const q = new URLSearchParams();
  if (p.v !== "portfolio") q.set("v", p.v);
  if (p.t) q.set("t", p.t);
  if (p.list && p.list.length) q.set("list", p.list.join(","));
  const s = q.toString();
  return location.origin + location.pathname + "#/themes" + (s ? "?" + s : "");
}
const readList = (): string[] => { try { return JSON.parse(localStorage.getItem(LS) || "[]").filter((id: string) => ALL.some((t) => t.id === id)); } catch { return []; } };

export function ThemesPage({ signedIn }: { signedIn: boolean }) {
  const toast = useToast();
  const init = useMemo(parse, []);
  const [designOn, setDesignOn] = useState(designPageOn);
  useEffect(() => { const f = () => setDesignOn(designPageOn()); addEventListener("studio:design-page", f); return () => removeEventListener("studio:design-page", f); }, []);
  const gal = useDesignSettings().gallery || {};
  const shownKinds = KINDS.filter((k) => !gal.types || (gal.types as string[]).includes(k.id));
  const [lim, setLim] = useState(STEP);
  const [kind, setKind] = useState<Kind>(init.v);
  // The owner may show only some types: a link to another one opens the first that is shown.
  useEffect(() => { if (shownKinds.length && !shownKinds.some((k) => k.id === kind)) setKind(shownKinds[0].id); }, [gal.types?.join(",")]);
  const [tag, setTag] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string>(init.t);
  const [mine, setMine] = useState<string[]>(readList);
  const [shared] = useState<string[]>(init.list);
  const [only, setOnly] = useState<"" | "shared" | "mine">(init.list.length ? "shared" : "");
  const [samples, setSamples] = useState<Record<Kind, any>>({ portfolio: null, store: null, business: null, restaurant: null, events: null });
  const pool = poolOf(kind), tags = kind === "business" ? BIZ_STYLE_TAGS : kind === "restaurant" ? REST_TAGS : kind === "events" ? [...EVT_GROUPS, "Light", "Dark", "Bold", "Classy", "Modern", "Minimal", "Warm", "Calm", "Luxury", "Nature"] : THEME_TAGS;
  useEffect(() => setLim(STEP), [kind, tag, q, only]);
  // Switching between business and the other types changes the theme list: clear what doesn't belong.
  // Developer tools opened (see PageGuard): the big preview and the hover preview (their frames) are removed.
  useEffect(() => { const f = () => { setOpen(""); setHover(null); }; addEventListener("studio:guard", f); return () => removeEventListener("studio:guard", f); }, []);
  const switchKind = (k: Kind) => { if (family(k) !== family(kind)) { setTag(""); setOpen(""); setHover(null); } setKind(k); };

  const [settled, setSettled] = useState(0), [fontsOk, setFontsOk] = useState(false);
  useEffect(() => {
    for (const k of ["portfolio", "store", "business", "restaurant", "events"] as Kind[])
      fetch(`templates/${k}/content.json`, { cache: "no-store" }).then((r) => r.json()).then((c) => {
        TEMPLATES[k].prepare?.(c);
        setSamples((s) => ({ ...s, [k]: c }));
      }).catch(() => {}).finally(() => setSettled((n) => n + 1));
    const f = (document as any).fonts?.ready; (f ? Promise.race([f, new Promise((r) => setTimeout(r, 4000))]) : Promise.resolve()).finally(() => setFontsOk(true));
  }, []);
  useEffect(() => { try { localStorage.setItem(LS, JSON.stringify(mine)); } catch { /* private mode */ } }, [mine]);
  useEffect(() => { history.replaceState(null, "", link({ v: kind, t: open, list: only === "shared" ? shared : undefined })); }, [kind, open, only]);
  const studioBrand = useBrand();
  useEffect(() => { document.title = "Theme gallery · " + studioBrand.name; }, [studioBrand.name]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase().replace(/^[tbre]-?0*/, "");
    return pool.filter((t) => {
      if (only === "shared" && !shared.includes(t.id)) return false;
      if (only === "mine" && !mine.includes(t.id)) return false;
      if (tag && !t.tags.includes(tag)) return false;
      if (!s) return true;
      const code = themeCode(t).toLowerCase().replace(/^[tbre]-?0*/, "");
      return code === s || t.name.toLowerCase().includes(q.trim().toLowerCase()) || t.tags.some((g) => g.toLowerCase() === q.trim().toLowerCase());
    });
  }, [q, tag, only, mine, shared, pool]);

  const toggle = (id: string) => setMine((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  const copy = async (text: string, msg: string) => {
    try { await navigator.clipboard.writeText(text); toast(msg); } catch { prompt("Copy this:", text); }
  };
  const shareMine = () => {
    const ts = mine.map((id) => pool.find((t) => t.id === id)!).filter(Boolean);
    copy(ts.map((t) => `${themeCode(t)} · ${t.name}`).join("\n") + "\n\n" + link({ v: kind, list: mine }), "Shortlist and link copied");
  };

  const openTheme = pool.find((t) => t.id === open);
  const idx = openTheme ? list.findIndex((t) => t.id === open) : -1;
  const step = (d: number) => { if (!list.length) return; const i = idx < 0 ? 0 : (idx + d + list.length) % list.length; setOpen(list[i].id); };

  // ---------- hover preview (pointer devices only)
  const [hover, setHover] = useState<{ id: string; rect: DOMRect } | null>(null);
  const timer = useRef<number>();
  const fine = useMemo(() => matchMedia("(hover: hover) and (pointer: fine)").matches, []);
  const onEnter = (t: Theme, el: HTMLElement) => {
    if (!fine) return;
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setHover({ id: t.id, rect: el.getBoundingClientRect() }), 380);
  };
  const onLeave = () => { clearTimeout(timer.current); timer.current = window.setTimeout(() => setHover(null), 120); };
  useEffect(() => { const s = () => setHover(null); addEventListener("scroll", s, { passive: true }); return () => removeEventListener("scroll", s); }, []);

  return (
    <div className="min-h-screen bg-ink-950 text-ink-100">
      <DevtoolsGuard /><LoadVeil title="Loading the themes" steps={["Loading the themes", "Preparing the previews"]} done={(fontsOk ? 1 : 0) + (settled >= 4 ? 1 : 0)} />
      <header className="sticky top-0 z-30 border-b border-ink-700 bg-ink-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          {/* The Studio's name goes to the projects only for someone signed in. */}
          {signedIn ? <a href="#/" className="flex items-center gap-2.5 font-extrabold"><BrandMark fallback={<Logo />} />{studioBrand.name}</a> : <span className="flex items-center gap-2.5 font-extrabold"><BrandMark fallback={<Logo />} />{studioBrand.name}</span>}
          <span className="text-ink-500">/</span><span className="font-bold">Theme gallery</span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {designOn && <><style>{diyButtonCss("diy-cta-btn", readDesignSettings().ui)}</style><a href="#/design" className="diy-cta-btn btn btn-pri btn-sm">✦ DIY Studio</a></>}
            <button type="button" className="btn btn-sm" onClick={() => copy(link({ v: kind }), "Gallery link copied")}>Copy gallery link</button>
            {signedIn && <a href="#/projects" className="btn btn-sm">Back to projects</a>}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-24 pt-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{gal.title || "Pick a look for your site"}</h1>
            <p className="mt-2 text-ink-300">{gal.intro || <>{kind === "events" ? `${EVT_THEMES.length} event themes: 20 for each of ${EVT_TYPES.length} kinds of event, from conferences and concerts to weddings, marathons and markets. No two alike, and each comes with the registration that suits it.` : kind === "restaurant" ? `${REST_THEMES.length} restaurant themes for restaurants, cafés, bakeries and bars: half classic, half modern, no two alike.` : kind === "business" ? `${BIZ_THEMES.length} business themes for companies, firms, agencies and practices.` : `${THEMES.length} themes for personal portfolios and shops.`} Hover a theme to preview it, or click it to open a bigger preview. When you've chosen, send the <b className="text-ink-100">theme ID</b> (like <code className="rounded bg-ink-800 px-1.5 py-0.5 text-brand-300">{kind === "events" ? "E-0007" : kind === "restaurant" ? "R-007" : kind === "business" ? "B-07" : "T-07"}</code>), or star a few and share your shortlist.</>}</p>
          </div>
          <div className="flex rounded-xl border border-ink-600 p-1" role="group" aria-label="Preview as">
            {shownKinds.map((k) => (
              <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => switchKind(k.id)}
                className={`rounded-lg px-4 py-2 text-sm font-bold ${kind === k.id ? "bg-brand-500 text-white" : "text-ink-300 hover:text-ink-100"}`}>{k.label}</button>
            ))}
          </div>
        </div>

        {only === "shared" && (
          <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-brand-500/40 bg-brand-500/10 px-4 py-3 text-sm">
            <span>You're viewing a <b>shared shortlist</b> of {shared.length} theme{shared.length === 1 ? "" : "s"}.</span>
            <button type="button" className="btn btn-sm ml-auto" onClick={() => setOnly("")}>Show all themes</button>
          </div>
        )}

        <div className="sticky top-[57px] z-20 -mx-4 mt-6 flex flex-wrap items-center gap-2 border-b border-ink-800 bg-ink-950/95 px-4 py-3 backdrop-blur">
          <input className="input w-56 py-2 text-sm" placeholder={`Search name or ID, e.g. ${kind === "events" ? "E-0007" : kind === "restaurant" ? "R-007" : kind === "business" ? "B-07" : "T-07"}`} aria-label="Search themes" value={q} onChange={(e) => setQ(e.target.value)} />
          {(gal.tags === false ? [] : ["", ...tags]).map((x) => (
            <button key={x || "all"} type="button" aria-pressed={tag === x} onClick={() => setTag(x)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${tag === x ? "border-brand-500 bg-brand-500/15 text-ink-100" : "border-ink-600 text-ink-400 hover:text-ink-100"}`}>{x || "All"}</button>
          ))}
          {kind === "business" && gal.tags !== false && <select aria-label="Type of business" className={`input w-auto py-1.5 text-xs font-semibold ${BIZ_TYPES.includes(tag) ? "border-brand-500 bg-brand-500/15" : ""}`} value={BIZ_TYPES.includes(tag) ? tag : ""} onChange={(e) => setTag(e.target.value)}><option value="">Type of business…</option>{BIZ_TYPES.map((x) => <option key={x} value={x}>{x}</option>)}</select>}
          {kind === "events" && gal.tags !== false && <select aria-label="Kind of event" className={`input w-auto py-1.5 text-xs font-semibold ${EVT_TYPES.includes(tag) ? "border-brand-500 bg-brand-500/15" : ""}`} value={EVT_TYPES.includes(tag) ? tag : ""} onChange={(e) => setTag(e.target.value)}><option value="">Kind of event…</option>{EVT_TYPES.map((x) => <option key={x} value={x}>{x}</option>)}</select>}
          <div className="ml-auto flex items-center gap-2">
            <button type="button" aria-pressed={only === "mine"} onClick={() => setOnly(only === "mine" ? "" : "mine")}
              className={`btn btn-sm ${only === "mine" ? "border-amber-400 text-amber-300" : ""}`}>★ My shortlist ({mine.length})</button>
            {mine.length > 0 && <button type="button" className="btn btn-sm" onClick={shareMine}>Share shortlist</button>}
          </div>
        </div>

        {gal.count !== "off" && <p className="mt-4 text-sm text-ink-400">{gal.count === "total" ? `${pool.length} themes` : `${list.length} of ${pool.length} themes`}</p>}
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.slice(0, lim).map((t) => {
            const starred = mine.includes(t.id);
            return (
              <article key={t.id} className="group relative overflow-hidden rounded-2xl border border-ink-700 bg-ink-900 transition hover:-translate-y-0.5 hover:border-ink-500"
                onMouseEnter={(e) => onEnter(t, e.currentTarget)} onMouseLeave={onLeave}>
                <button type="button" className="block w-full text-left" onClick={() => { setHover(null); setOpen(t.id); }} aria-label={`Preview ${themeCode(t)} ${t.name}`}>
                  <div className="relative h-[150px] overflow-hidden">
                    <div className="absolute left-0 top-0 w-[60.6%] origin-top-left scale-[1.65]"><ThemeSwatch t={t} /></div>
                    <LiveThumb kind={kind} sample={samples[kind]} theme={t} />
                    <span className="absolute left-3 top-3 rounded-lg bg-black/75 px-2 py-1 font-mono text-xs font-bold tracking-wider text-white">{themeCode(t)}</span>
                  </div>
                  <div className="flex flex-col gap-1.5 px-4 pb-4 pt-3">
                    <b className="truncate text-[15px]">{t.signature && <span className="mr-1 text-brand-400">★</span>}{t.name}</b>
                    <div className="flex flex-wrap gap-1">{t.tags.slice(0, 4).map((g) => <span key={g} className="rounded-full bg-ink-800 px-2 py-0.5 text-[11px] text-ink-300">{g}</span>)}</div>
                  </div>
                </button>
                <button type="button" onClick={() => toggle(t.id)} aria-pressed={starred} aria-label={starred ? `Remove ${t.name} from shortlist` : `Add ${t.name} to shortlist`}
                  className={`absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full text-lg shadow ${starred ? "bg-amber-400 text-ink-950" : "bg-black/60 text-white opacity-80 hover:opacity-100"}`}>{starred ? "★" : "☆"}</button>
              </article>
            );
          })}
        </div>
        {!list.length && <p className="mt-10 text-center text-ink-400">No themes match. Try another filter, or clear the search.</p>}
        {list.length > lim && <p className="mt-8 text-center"><button type="button" className="btn" onClick={() => setLim(lim + STEP)}>Show more themes ({list.length - lim} more)</button></p>}
      </main>
      <StudioPageLinksHere where="themes" repo={undefined} />

      {hover && !openTheme && pool.some((t) => t.id === hover.id) && <HoverPreview kind={kind} sample={samples[kind]} theme={pool.find((t) => t.id === hover.id)!} rect={hover.rect} onEnter={() => clearTimeout(timer.current)} onLeave={onLeave} />}

      {openTheme && (
        <ThemeModal key={kind} theme={openTheme} kind={kind} setKind={setKind} sample={samples[kind]} starred={mine.includes(openTheme.id)}
          onStar={() => toggle(openTheme.id)} onClose={() => setOpen("")} onStep={step} pos={idx >= 0 ? `${idx + 1} / ${list.length}` : ""}
          onCopyId={() => copy(`${themeCode(openTheme)} · ${openTheme.name}`, `Copied ${themeCode(openTheme)} · ${openTheme.name}`)}
          onCopyLink={() => copy(link({ v: kind, t: openTheme.id }), "Link to this theme copied")} />
      )}
    </div>
  );
}

/* ---------- live card pictures ----------
   Each card shows the theme's real page (the same template, sample content, photos and theme as the preview it opens), so
   the picture on the card is the page you get. A card loads its page when it comes near the screen (three at a time, so
   scrolling stays smooth), shows it once the page has drawn, and lets it go again when it is far off screen; the drawn
   swatch underneath shows until then. */
const THUMB_MAX = 3;
let thumbBusy = 0;
const thumbWait: (() => void)[] = [];
const thumbTake = (go: () => void) => { if (thumbBusy < THUMB_MAX) { thumbBusy++; go(); } else thumbWait.push(go); };
const thumbGive = () => { const n = thumbWait.shift(); if (n) n(); else thumbBusy = Math.max(0, thumbBusy - 1); };

function LiveThumb({ kind, sample, theme }: { kind: Kind; sample: any; theme: Theme }) {
  const box = useRef<HTMLDivElement>(null), frame = useRef<HTMLIFrameElement>(null);
  const [near, setNear] = useState(false), [slot, setSlot] = useState(false), [shown, setShown] = useState(false), [w, setW] = useState(0);
  const held = useRef(false);
  useKindPhotos(kind);
  useEffect(() => {
    const el = box.current; if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "300px 0px" });
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    io.observe(el); ro.observe(el); return () => { io.disconnect(); ro.disconnect(); };
  }, []);
  // Ask for a loading slot when near; give it back when the page has drawn or the card goes away.
  const give = () => { if (held.current) { held.current = false; thumbGive(); } };
  useEffect(() => {
    if (!near || !sample) { setSlot(false); setShown(false); give(); return; }
    let live = true; thumbTake(() => { if (live) { held.current = true; setSlot(true); } else thumbGive(); });
    return () => { live = false; };
  }, [near, !!sample]);
  useEffect(() => () => give(), []);
  const content = useMemo(() => (sample ? withTheme(sample, kind, theme) : null), [sample, kind, theme]);
  useEffect(() => {
    if (!slot) return;
    let t = 0;
    const on = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.data?.type !== "cms:ready" || !content) return;
      frame.current?.contentWindow?.postMessage({ type: "cms:content", content, assets: {} }, location.origin);
      // the page's own entrance has played and its photos have come in
      clearTimeout(t); t = window.setTimeout(() => { setShown(true); give(); }, 1600);
    };
    addEventListener("message", on);
    const safety = window.setTimeout(give, 9000);
    return () => { removeEventListener("message", on); clearTimeout(t); clearTimeout(safety); };
  }, [slot, content]);
  const scale = w ? w / 1280 : 0.25;
  return (
    <div ref={box} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {slot && content && (
        <iframe ref={frame} name="cms-preview" title="" tabIndex={-1} src={`templates/${kind}/index.html?v=${STUDIO_BUILD.id}`}
          className="absolute left-0 top-0 origin-top-left border-0 transition-opacity duration-500"
          style={{ width: 1280, height: 150 / scale, transform: `scale(${scale})`, opacity: shown ? 1 : 0, background: theme.colors.bg }} />
      )}
    </div>
  );
}

/** One live preview iframe per template, kept mounted so hovering from card to card is instant. */
function HoverPreview({ kind, sample, theme, rect, onEnter, onLeave }: { kind: Kind; sample: any; theme: Theme; rect: DOMRect; onEnter: () => void; onLeave: () => void }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  useKindPhotos(kind);
  const content = withTheme(sample, kind, theme);
  const send = useCallback(() => { if (ready.current && content) ref.current?.contentWindow?.postMessage({ type: "cms:content", content, assets: {} }, location.origin); }, [content]);
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.source === ref.current?.contentWindow && e.data?.type === "cms:ready") { ready.current = true; send(); } };
    addEventListener("message", on); return () => removeEventListener("message", on);
  }, [send]);
  useEffect(send, [theme.id, sample, send]);
  const W = 520, H = 340, scale = W / 1280;
  const right = rect.right + 16 + W < innerWidth;
  const left = right ? rect.right + 16 : Math.max(12, rect.left - 16 - W);
  const top = Math.min(Math.max(12, rect.top + rect.height / 2 - H / 2), innerHeight - H - 12);
  return (
    <div className="fixed z-40 overflow-hidden rounded-2xl border border-ink-500 bg-ink-900 shadow-2xl" style={{ left, top, width: W }} onMouseEnter={onEnter} onMouseLeave={onLeave}>
      <div className="flex items-center gap-2 border-b border-ink-700 px-3 py-2 text-xs">
        <span className="rounded bg-ink-800 px-1.5 py-0.5 font-mono font-bold text-brand-300">{themeCode(theme)}</span>
        <b className="truncate">{theme.name}</b><span className="ml-auto text-ink-400">Click the card to open</span>
      </div>
      <div className="relative overflow-hidden bg-white" style={{ height: H - 36 }}>
        <iframe ref={ref} key={kind} name="cms-preview" title={`${theme.name} preview`} src={`templates/${kind}/index.html?v=${STUDIO_BUILD.id}`} tabIndex={-1}
          className="pointer-events-none absolute left-0 top-0 origin-top-left border-0" style={{ width: 1280, height: (H - 36) / scale, transform: `scale(${scale})` }} />
      </div>
    </div>
  );
}

function ThemeModal(p: { theme: Theme; kind: Kind; setKind: (k: Kind) => void; sample: any; starred: boolean; pos: string; onStar: () => void; onClose: () => void; onStep: (d: number) => void; onCopyId: () => void; onCopyLink: () => void }) {
  useKindPhotos(p.kind);
  const { theme: t } = p;
  const [v, setV] = useState(0);
  useEffect(() => setV((x) => x + 1), [t.id, p.sample]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") p.onClose();
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "ArrowRight") p.onStep(1);
      if (e.key === "ArrowLeft") p.onStep(-1);
    };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [p.onClose, p.onStep]);
  const c = t.colors;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-3 sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && p.onClose()}>
      <div role="dialog" aria-modal="true" aria-label={`${themeCode(t)} ${t.name}`} className="card flex h-[min(860px,calc(100vh-24px))] w-full max-w-6xl flex-col overflow-hidden shadow-2xl">
        <div className="flex flex-wrap items-center gap-3 border-b border-ink-700 px-4 py-3">
          <span className="rounded-lg bg-brand-500 px-2.5 py-1 font-mono text-sm font-bold text-white">{themeCode(t)}</span>
          <div className="min-w-0">
            <h2 className="truncate text-lg font-extrabold">{t.signature && <span className="mr-1 text-brand-400">★</span>}{t.name}</h2>
            <p className="line-clamp-2 text-xs text-ink-400 sm:line-clamp-none">{t.tags.join(" · ")}{t.blurb ? ` · ${t.blurb}` : ""}</p>
          </div>
          <div className="flex items-center gap-1" aria-label="Colours">{[c.bg, c.surface, c.text, c.c1, c.c2, c.c3].map((x, i) => <span key={i} className="h-5 w-5 rounded-full border border-white/20" style={{ background: x }} title={x} />)}</div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-ink-600 p-0.5" role="group" aria-label="Preview as">
              {KINDS.filter((k) => family(k.id) === familyOf(t)).map((k) => <button key={k.id} type="button" aria-pressed={p.kind === k.id} onClick={() => p.setKind(k.id)} className={`rounded-md px-3 py-1.5 text-xs font-bold ${p.kind === k.id ? "bg-ink-700 text-ink-100" : "text-ink-400"}`}>{k.label}</button>)}
            </div>
            <button type="button" className="btn btn-sm" onClick={p.onCopyId}>Copy ID</button>
            <button type="button" className="btn btn-sm" onClick={p.onCopyLink}>Copy link</button>
            <button type="button" className={`btn btn-sm ${p.starred ? "border-amber-400 text-amber-300" : ""}`} aria-pressed={p.starred} onClick={p.onStar}>{p.starred ? "★ Shortlisted" : "☆ Shortlist"}</button>
            <button type="button" className="icon-btn" aria-label="Previous theme" onClick={() => p.onStep(-1)}>‹</button>
            {p.pos && <span className="text-xs tabular-nums text-ink-400">{p.pos}</span>}
            <button type="button" className="icon-btn" aria-label="Next theme" onClick={() => p.onStep(1)}>›</button>
            <button type="button" className="icon-btn" aria-label="Close" onClick={p.onClose}>✕</button>
          </div>
        </div>
        {p.sample ? (
          <Preview key={t.id + p.kind} tpl={TEMPLATES[p.kind]} base={`templates/${p.kind}/`} content={withTheme(p.sample, p.kind, t)} version={v} assets={{}} editable={false} />
        ) : <div role="status" aria-label="Loading the preview" className="flex flex-1 flex-col gap-4 p-6"><Skel className="h-10 w-full rounded-lg" /><Skel className="min-h-[40vh] w-full flex-1 rounded-xl" /><div className="grid grid-cols-3 gap-4"><Skel className="h-24 rounded-xl" /><Skel className="h-24 rounded-xl" /><Skel className="h-24 rounded-xl" /></div></div>}
        <p className="border-t border-ink-700 px-4 py-2 text-xs text-ink-400">Sample content shown. Your own text, photos and products replace it. To choose this design, quote <b className="text-ink-200">{themeCode(t)} · {t.name}</b>.</p>
      </div>
    </div>
  );
}
