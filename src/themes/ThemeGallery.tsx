import { useMemo, useState } from "react";
import { LiveThumb } from "./LiveThumb";
import { THEMES, THEME_TAGS, hasFx, Motifs, type Theme } from "./catalog";
import { themeCode } from "./codes";
import { RestSwatch, restLine } from "./RestSwatch";
import { themePhoto } from "../lib/pictures";
import { Logo } from "../ui/kit";
import { BIZ_TYPES } from "./businessTypes";
import { EVT_TYPES } from "./events";

/** How many themes a long list shows at first (the events list has close to two thousand). */
const PAGE = 240;

/** A small drawing of the theme: background, a card in its card style, a button in its button style, and the hero layout. */
export function ThemeSwatch({ t }: { t: Theme }) {
  const c = t.colors, r = Math.min(t.radius, 16) / 2;
  if (t.id.startsWith("biz-") || t.id.startsWith("evt-")) return <BizSwatch t={t} />;
  if (t.id.startsWith("rest-")) return <RestSwatch t={t} />;
  if (t.signature)
    return (
      <div className="relative flex h-[84px] flex-col justify-between overflow-hidden p-2" style={{ background: c.bg }}>
        <div className="flex items-center justify-between">
          <span className="block h-1.5 w-6 rounded" style={{ background: c.text }} />
          <span className="block h-2 w-7 rounded-full" style={{ background: c.c1 }} />
        </div>
        <span className="absolute bottom-1 left-1/2 h-12 w-9 -translate-x-1/2 rounded-t-full" style={{ background: c.surface, border: `1px solid ${c.line}` }} />
        <div className="relative leading-[.82]" style={{ color: c.text, fontFamily: "Impact, 'Arial Narrow', sans-serif", fontSize: 22, letterSpacing: ".01em" }}>
          <div>FIRST</div><div className="text-right">NAME</div>
        </div>
        <span className="absolute right-3 top-8 text-[18px] italic" style={{ color: c.c1, fontFamily: "'Brush Script MT', cursive", transform: "rotate(-10deg)" }}>Signature</span>
      </div>
    );
  const btnRadius = { pill: 99, sharp: 0, brutal: r, rounded: 6, outline: 6, glow: 7 }[t.style.buttons] ?? 6;
  const card: React.CSSProperties = {
    background: t.style.cards === "outline" ? "transparent" : t.style.cards === "glass" ? c.surface + "AA" : c.surface,
    border: t.style.cards === "brutal" ? `1.5px solid ${c.text}` : t.style.cards === "flat" || t.style.cards === "elevated" ? "1px solid transparent" : `1px solid ${c.line}`,
    boxShadow: t.style.cards === "brutal" ? `2px 2px 0 ${c.text}` : t.style.cards === "elevated" ? "0 6px 12px -6px rgba(0,0,0,.45)" : "none",
    borderRadius: r,
  };
  // A real photo when the Studio has a photo key, else a calm surface in the theme's colours (no drawn shapes).
  // Of what the theme's card names when there are photos for it (a YouTuber, a homemade shop…), else of its kind of website.
  const pk = t.id.startsWith("biz-") ? "business" : t.id.startsWith("rest-") ? "restaurant" : t.id.startsWith("evt-") ? "events" : (t.tags || []).some((x) => x === "Craft" || x === "Homemade" || x === "Products") ? "store" : "portfolio";
  const ph = themePhoto(pk, t as any);
  const art = (
    <div className="flex flex-1 items-center justify-center" style={{ minWidth: 0 }}>
      {ph ? <img src={ph} alt="" loading="lazy" className="block h-12 w-16 object-cover" style={{ borderRadius: Math.max(4, r) }} />
        : <span className="block h-12 w-16" style={{ borderRadius: Math.max(4, r), background: `linear-gradient(160deg, ${c.c1}2e, ${c.surface})`, border: `1px solid ${c.line}` }} />}
    </div>
  );
  const text = (
    <div className={`flex flex-1 flex-col gap-1 ${t.style.layout === "center" ? "items-center" : ""}`} style={{ minWidth: 0 }}>
      <span className="block truncate text-[13px] font-extrabold leading-none" style={{ color: c.text, textTransform: t.style.heading === "upper" ? "uppercase" : undefined, fontStyle: t.style.heading === "italic" ? "italic" : undefined, letterSpacing: t.style.heading === "tight" ? "-.06em" : undefined }}>Aa</span>
      <span className="block h-1 w-10 rounded" style={{ background: c.soft, opacity: 0.6 }} />
      <span className="mt-0.5 block h-3 w-10" style={{ background: t.style.buttons === "outline" ? "transparent" : c.c1, border: `1.5px solid ${t.style.buttons === "brutal" ? c.text : c.c1}`, borderRadius: btnRadius, boxShadow: t.style.buttons === "brutal" ? `2px 2px 0 ${c.text}` : t.style.buttons === "glow" ? `0 2px 8px ${c.c1}` : undefined }} />
    </div>
  );
  const pattern = ""; // natural looks only: no drawn background patterns
  return (
    <div className="relative flex h-[84px] flex-col gap-1.5 overflow-hidden p-2" style={{ background: c.bg, backgroundImage: pattern, backgroundSize: t.style.pattern === "lines" ? "100% 9px" : "10px 10px" }}>
      <div className="flex items-center gap-1" style={{ justifyContent: t.style.nav === "center" ? "center" : "space-between" }}>
        <span className="block h-1.5 w-6 rounded" style={{ background: c.text }} />
        <span className="block h-1.5 w-10" style={{ background: t.style.nav === "bar" ? c.deep : "transparent", border: t.style.nav === "pill" ? `1px solid ${c.line}` : undefined, borderRadius: t.style.nav === "pill" ? 99 : 0 }} />
      </div>
      <div className={`flex flex-1 gap-1.5 p-1.5 ${t.style.layout === "reverse" ? "flex-row-reverse" : t.style.layout === "center" || t.style.layout === "stacked" ? "flex-col" : ""}`} style={card}>
        {text}
        {t.style.layout !== "minimal" && art}
      </div>
    </div>
  );
}

const fxSummary = (t: Theme) => [t.fx.cursor !== "none" && t.fx.cursor + " cursor", t.fx.loader !== "none" && t.fx.loader, t.fx.textfx !== "none" && t.fx.textfx].filter(Boolean).join(" · ") || "interactive";

/** Theme gallery with tag filters. `current` is the selected theme id. */
export function ThemeGallery({ current, onPick, compact, dense, live, liveBase, liveSample, themes = THEMES, tags = THEME_TAGS, chosen }: { /** the live cards' page and content (default the Studio's template and its sample) */ liveBase?: string; liveSample?: any; /** The template whose real page each card shows (else the drawn swatch only). */ live?: string; current?: string; onPick: (t: Theme) => void; compact?: boolean; /** Small tiles: shorter preview, code and name only. */ dense?: boolean; themes?: Theme[]; tags?: string[]; /** Several can be ticked (checkboxes) instead of one current theme. */ chosen?: string[] }) {
  const on = (t: Theme) => (chosen ? chosen.includes(t.id) : current === t.id);
  const [tag, setTag] = useState("");
  const [q, setQ] = useState("");
  const num = (x: string) => x.trim().toUpperCase().replace(/^[TBRE]-?0*/, "");
  const [more, setMore] = useState(1);
  const list = useMemo(() => themes.filter((t) => (!tag || t.tags.includes(tag)) && (!q || t.name.toLowerCase().includes(q.toLowerCase()) || num(themeCode(t)) === num(q))), [themes, tag, q]);
  // Business themes also carry the kind of business they suit (60 of them): those go in a menu, the styles stay as buttons.
  const present = tags.filter((x) => themes.some((t) => t.tags.includes(x))), evt = themes.some((t) => t.id.startsWith("evt-")), typeSet = new Set<string>(evt ? EVT_TYPES : BIZ_TYPES), typeTags = present.filter((x) => typeSet.has(x)), styleTags = typeTags.length >= 20 ? present.filter((x) => !typeSet.has(x)) : present;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <input className="input w-40 py-1.5 text-sm" placeholder="Search name or ID" aria-label="Search themes" value={q} onChange={(e) => setQ(e.target.value)} />
        {["", ...styleTags].map((x) => (
          <button key={x || "all"} type="button" aria-pressed={tag === x} onClick={() => setTag(x)}
            className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${tag === x ? "border-brand-500 bg-brand-500/15 text-ink-100" : "border-ink-600 text-ink-400 hover:text-ink-100"}`}>{x || `All ${themes.length}`}</button>
        ))}
        {typeTags.length >= 20 && <select aria-label={evt ? "Kind of event" : "Type of business"} className={`input w-auto py-1 text-xs ${typeSet.has(tag) ? "border-brand-500" : ""}`} value={typeSet.has(tag) ? tag : ""} onChange={(e) => { setTag(e.target.value); setMore(1); }}><option value="">{evt ? "Kind of event…" : "Type of business…"}</option>{typeTags.map((x) => <option key={x} value={x}>{x}</option>)}</select>}
      </div>
      <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${dense ? 92 : compact ? 150 : 112}px, 1fr))` }} role={chosen ? "group" : "radiogroup"} aria-label="Themes">
        {list.slice(0, PAGE * more).map((t) => (
          <button key={t.id} type="button" role={chosen ? "checkbox" : "radio"} aria-checked={on(t)} onClick={() => onPick(t)} title={t.blurb ? `${t.name}: ${t.blurb}` : `${t.name}: ${t.style.layout} layout, ${t.style.cards} cards, ${t.style.buttons} buttons, ${t.style.motionStyle} animation`}
            className={`flex flex-col overflow-hidden rounded-xl border text-left transition ${on(t) ? "border-brand-500 ring-2 ring-brand-500/50" : "border-ink-600 hover:border-ink-400"}`}>
            {dense ? <span className="relative block"><MiniSwatch t={t} />{live && <LiveThumb kind={live} theme={t} base={liveBase} sample={liveSample} />}</span> : <span className="relative block">{<ThemeSwatch t={t} />}{live && <LiveThumb kind={live} theme={t} base={liveBase} sample={liveSample} />}</span>}
            <span className={`flex flex-1 items-start justify-between gap-1.5 bg-ink-950 ${dense ? "px-2 py-1.5" : "px-2.5 py-2"}`}>
              <span className="min-w-0">
                <span className="block font-mono text-[11px] leading-tight text-ink-400">{themeCode(t)}</span>
                <b className={`line-clamp-2 block leading-snug ${dense ? "text-[12px]" : "text-[13px]"}`}>{t.signature && <span className="mr-1 text-brand-400" title="Signature layout">★</span>}{t.tags.includes("Picaffectz") && <span className="mr-1 inline-block translate-y-[3px]" title="Picaffectz theme"><Logo size={6} /></span>}{t.name}</b>
                {!dense && <span className="line-clamp-2 block text-[11px] leading-snug text-ink-400">{t.signature ? "Signature layout · own sections" : <>{t.kit !== "classic" ? "Own layout · " : ""}{t.id.startsWith("rest-") ? restLine(t) : Motifs.packs[t.motif]?.name || t.display}{hasFx(t) ? " · " + fxSummary(t) : ""}</>}</span>}
              </span>
              {on(t) ? <span className="text-xs font-bold text-brand-400">✓</span> : !dense && hasFx(t) && <span className="shrink-0 rounded-full border border-brand-500/50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-400" title="Interactive theme: cursor, intro and scroll effects">fx</span>}
            </span>
          </button>
        ))}
        {!list.length && <p className="col-span-full text-sm text-ink-400">No themes match.</p>}
        {list.length > PAGE * more && <button type="button" className="btn btn-sm col-span-full justify-self-center" onClick={() => setMore(more + 1)}>Show more ({list.length - PAGE * more} more of {list.length})</button>}
      </div>
    </div>
  );
}

/** A business theme in miniature: menu bar, headline, button and a figures panel, in its colours and styles. */
function BizSwatch({ t }: { t: Theme }) {
  const c = t.colors, s = t.style, r = Math.min(t.radius, 14) / 2, dark = s.nav === "dark";
  const btn: React.CSSProperties = { background: s.buttons === "outline" || s.buttons === "underline" ? "transparent" : c.c1, border: s.buttons === "underline" ? "none" : `1.5px solid ${c.c1}`, borderBottom: `2px solid ${c.c1}`, borderRadius: s.buttons === "pill" ? 99 : s.buttons === "sharp" || s.buttons === "underline" ? 0 : 3 };
  const panel = s.layout === "panel";
  const serif = s.heading === "serif";
  return (
    <div className="relative flex h-[84px] flex-col overflow-hidden" style={{ background: c.bg, fontFamily: serif ? "Georgia,serif" : undefined }}>
      <div className="flex h-[14px] flex-none items-center justify-between px-2" style={{ background: dark ? c.deep : "transparent", borderBottom: s.nav === "line" ? `1px solid ${c.line}` : undefined }}>
        <span className="flex items-center gap-1"><i className="block h-1.5 w-1.5" style={{ background: c.c1, borderRadius: 2 }} /><i className="block h-1 w-6 rounded" style={{ background: dark ? "#ffffffcc" : c.text }} /></span>
        <span className="flex gap-1">{[0, 1, 2].map((i) => <i key={i} className="block h-[3px] w-3 rounded" style={{ background: dark ? "#ffffff88" : c.soft, opacity: 0.7 }} />)}<i className="ml-1 block h-[6px] w-5" style={{ ...btn, borderWidth: 1 }} /></span>
      </div>
      <div className={`m-1.5 flex flex-1 gap-2 p-1.5 ${s.layout === "center" ? "flex-col items-center" : ""}`} style={{ background: panel ? c.deep : "transparent", borderRadius: r }}>
        <div className={`flex flex-1 flex-col justify-center gap-1 ${s.layout === "center" ? "items-center" : ""}`} style={{ minWidth: 0 }}>
          <span className="block truncate text-[12.5px] leading-[1.05]" style={{ color: panel ? "#fff" : c.text, fontWeight: s.heading === "light" || serif ? 500 : 800, textTransform: s.heading === "upper" ? "uppercase" : undefined, fontStyle: serif ? "italic" : undefined }}>{t.name}</span>
          <span className="block h-[3px] w-12 rounded" style={{ background: panel ? "#ffffff66" : c.soft, opacity: 0.6 }} />
          <span className="mt-0.5 block h-[9px] w-11" style={btn} />
        </div>
        {s.layout !== "center" && (
          <div className="flex w-[42%] flex-none flex-col justify-end gap-[3px] p-1.5" style={{ background: c.surface, border: s.cards === "lined" ? "none" : `1px solid ${c.line}`, borderTop: s.cards === "lined" || s.cards === "accent" ? `2px solid ${s.cards === "accent" ? c.c1 : c.text}` : undefined, borderRadius: s.cards === "lined" ? 0 : r, boxShadow: s.cards === "elevated" ? "0 4px 10px -4px rgba(0,0,0,.35)" : undefined }}>
            <span className="flex h-6 items-end gap-[2px]">{[40, 55, 48, 70, 62, 85, 100].map((h, i) => <i key={i} className="block flex-1 rounded-sm" style={{ height: h + "%", background: i > 3 ? c.c1 : c.c2, opacity: i > 3 ? 1 : 0.45 }} />)}</span>
            <i className="block h-[3px] w-2/3 rounded" style={{ background: c.c3 }} />
          </div>
        )}
      </div>
    </div>
  );
}

/** The same preview, scaled down to two-thirds for dense tiles. */
function MiniSwatch({ t }: { t: Theme }) {
  return <div className="h-[56px] overflow-hidden" aria-hidden="true"><div style={{ transform: "scale(.667)", transformOrigin: "top left", width: "150%" }}><ThemeSwatch t={t} /></div></div>;
}

/** A themes list behind a toggle: a one-line summary while closed. */
export function ThemeDrawer({ label, summary, defaultOpen = false, children }: { label: string; summary: React.ReactNode; defaultOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="flex flex-col gap-3">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex items-center gap-3 rounded-lg border border-ink-600 bg-ink-950 px-3 py-2.5 text-left hover:border-ink-400">
        <span className="min-w-0 flex-1 text-[13px] text-ink-300">{summary}</span>
        <span className="shrink-0 text-[13px] font-semibold text-brand-300">{open ? "Hide" : label} <span aria-hidden="true" className={`inline-block transition ${open ? "rotate-180" : ""}`}>▾</span></span>
      </button>
      {open && children}
    </div>
  );
}
