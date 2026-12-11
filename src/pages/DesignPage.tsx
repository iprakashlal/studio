import { StudioPageLinksHere } from "./StudioPage";
import { inPackage } from "../lib/projdefaults";
import { createPortal } from "react-dom";
import { DiyDomainPanel } from "../site-admin/DiyDomainPanel";
import { setCurrentBadge } from "../lib/badge";
import { BW_PAGE_CSS, BuildSteps, BuildView, GetReady, LP_TAB_CSS, LaunchPost, SAFE_PCT, TellMe, etaText, useBuildTab, useEta, useLaunchSeen } from "./BuildWatch";
import { isStaleChunk, reloadForUpdate } from "../lib/staleChunk";
import { DateField, TimeField } from "../ui/DateTime";
import { DevtoolsGuard, LoadVeil } from "../ui/PageGuard";
import { themeCode } from "../themes/codes";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Theme } from "../themes/catalog";
import { BrandMark, brand, setPageLook, studioMode, useBrand } from "../lib/brand";
import { tellField } from "../lib/themetips";
import { TEMPLATES } from "../schema";
import { Preview } from "../editor/Preview";
import { Logo, Spinner, useToast } from "../ui/kit";
import { packSections, readSections, sectionNames, unpackSections } from "../lib/docsections";
import { relatedThemes } from "../lib/designer";
import { ExplodedBg, isExploded, underExploded } from "./ExplodedBg";
import { COLOUR_DOT, STEPS, STEP_LABEL, buildDesign, fromDoc, isOptional, nextStep, rowsFmt, requestText, stepAt, stepOf, sayAnswer, themeOf, themesFor, tweakTheme, writeCopy, type Answers, type Design, type DesignFiles, type Step } from "../lib/designer";
import { TRACK_OFF_TEXT, kindOff } from "../lib/designlook";
import { maintEmails, maintHash } from "../lib/maintallow";
import { newDesignId, readDesignSettings, readLocalDesigns, writeLocalDesigns, type Copy, type DesignRec } from "../lib/designs";
import { DIY_WORDS, NOTICE_TEXT, readColsAnswer, resolvedLook, REF_EXT, REF_NAME, REF_NOTE, type DiyWord, type Kind as LookKind, type Kind, type RefExt } from "../lib/designlook";
import { inkOn, modeOn } from "../lib/diylook";
import { SITE_ACCENTS, paletteFor, randomPalette } from "../lib/sitepalette";
import { AiDraw } from "../ui/AiDraw";
import { LogoMaker } from "../ui/LogoMaker";
import { diyKind, diyStep, diyVisit } from "../lib/diyanalytics";
import { diyPreset } from "../lib/diypresets";
import { designHost, diyBriefSend, diyCode, diyCouponCheck, diyNoteSend, diyPayDone, diyPayStart, openTrack, otpCheck, otpSend, passLive, readPage, readPass, saveDraft, submitQuery, understandText, writePass, type DesignHost, type Pass, type Track } from "../lib/designapi";
import { BRIEF_ACCEPT, BRIEF_LIMITS, fileB64, fmtSize } from "../lib/diybrief";
import { RichEditor } from "../editor/RichEditor";
import { mdToHtml } from "../lib/richtext";
import { checkDoc, docText } from "../lib/projectdoc";
import { placePics, type PagePic } from "../lib/sitepics";
import { DOC_ACCEPT, DOC_KINDS, DOC_MAX_MB, fileDoc, pairPics, type DocPic } from "../lib/doctext";
import { docFits } from "../lib/docfit";
import { MiniTour, type MiniStep } from "../ui/MiniTour";
import { SHEET_KIND, readSheet, sheetDocx, sheetTxt, sheetXlsx } from "../lib/detailsheet";
import { oneLine, readDoc, rowsOf, textOf, type DocRead } from "../lib/docread";
import { watchDevtools } from "../lib/devtools";
import type { Studio, StudioIndex } from "../lib/studio";
import { setIndexable } from "../lib/robots";

// #/design: a chat that asks plain questions and builds a preview website from the answers.
// It never publishes: the person is asked to connect with the Studio's owners, which saves the request in the
// Studio's own database and emails it to them. Everything it uses is the Studio's own (its look, its AI engine, its database).

const DRAFT = "site-studio:design-draft";
type Draft = { a: Answers; copy: Copy | null; id: string; sent: boolean };
const readDraft = (): Draft => { try { const d = JSON.parse(sessionStorage.getItem(DRAFT) || "{}"); return { a: d.a && typeof d.a === "object" ? d.a : {}, copy: d.copy || null, id: typeof d.id === "string" ? d.id : "", sent: !!d.sent }; } catch { return { a: {}, copy: null, id: "", sent: false }; } };

// ---- Help: a short tour of the page, and one of the preview (shown by itself each time the finished preview opens).
// Settings → DIY Studio → "Help tour" turns both off.
const helpOn = () => readDesignSettings().help !== false;
const CHAT_HELP: MiniStep[] = [
  { title: "Design your website in minutes", text: "Answer a few short questions and your website takes shape as you go. It's only a preview: nothing is published." },
  { sel: '[data-tour="diy-answer"]', title: "Answer here", text: "Tap a choice or type your answer. Questions you can leave out have a Skip." },
  { sel: 'section[aria-label="Start from a file or a link"]', title: "Or upload what you have", text: "A menu, brochure, catalogue or resume fills in most answers for you. No file yet? Download a details sheet, fill it in and upload it." },
  { sel: '[aria-label^="Change your answer"]', title: "Change any answer", text: "Press Edit beside an answer to change it." },
  { sel: '[data-tour="diy-progress"]', title: "Your progress", text: "How far along you are. Preview shows your website so far at any time.", once: "diy-progress" },
  { sel: '[data-tour="diy-help"]', title: "Help is here", text: "Open this help again whenever you need it.", once: "diy-help" },
];
/** The first time someone reaches "upload or type it in" on this device: what each way does. */
const HOW_HELP: MiniStep[] = [
  { title: "Two ways to fill in your website", text: "Upload what you already have and most answers fill themselves in, or answer a few short questions. Either way you see your preview at the end." },
  { sel: '[data-tour="diy-upload"]', title: "Upload a file", text: "A menu, brochure, price list, catalogue or resume: PDF, Word, Excel, CSV or text. It is read on your device, and you check everything before your preview opens." },
  { sel: '[data-tour="diy-link"]', title: "Or your current website", text: "Paste its address and we read your details, products or services from it." },
  { sel: '[data-tour="diy-sheets"]', title: "Nothing ready yet?", text: "Download a details sheet, fill it in (* = must) and upload it here." },
  { sel: '[data-tour="diy-manual"]', title: "Or enter it yourself", text: "Answer a few short questions instead. You can still upload a file later." },
];
const HOW_SEEN = "diy-how-help-seen";
const PREVIEW_HELP: MiniStep[] = [
  { title: "Your preview is ready", text: "This is your website, made from your answers. Look around: it isn't published yet." },
  { sel: '[data-tour="diy-themes"]', title: "Try other designs", text: "Use the arrows to switch between designs that suit you. Your words and pictures stay the same." },
  { sel: '[role=dialog][aria-label="Your website preview"] [aria-label="Device size"]', title: "Phone, tablet or computer", text: "See how it looks on each screen." },
  { sel: '[data-tour="diy-play"]', title: "Make it yours", text: "Tap a colour to recolour your whole website. The first one mixes a new combination every time." },
  { sel: '[data-tour="diy-edit"]', title: "Change your answers", text: "Go back to the questions; the preview updates." },
  { sel: '[data-tour="diy-connect"]', title: "Like it? Connect with us", text: "Send it to us and we'll build and publish your website." },
];
const HelpIcon = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9.5" /><path d="M9.3 9.2a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.5-2.7 4" /><path d="M12 17.3h.01" /></svg>;

const KIND_SAY: Record<string, string> = { portfolio: "a personal website", store: "an online shop", business: "a business website", restaurant: "a restaurant website", events: "an event website" };
/** What kind of website a few free words describe (null when unclear). */
function guessKind(t: string): string | null {
  const x = t.toLowerCase();
  // An event itself (not a business that serves events, such as a wedding photographer or an event planner).
  if (/\bevents?\b|conference|summit|wedding|concert|festival|marathon|hackathon|workshop|webinar|seminar|party|meet-?up|tournament|expo\b|exhibition|fundrais|rsvp|tickets?/.test(x) && !/photograph|planner|planning|cater|decorat|management|agency|company/.test(x)) return "events";
  if (/restaurant|caf[eé]|cafe|food|menu|kitchen|bakery|dhaba|hotel|tiffin|bar\b|biryani|coffee/.test(x)) return "restaurant";
  if (/shop|store|sell|selling|products?|ecommerce|e-commerce|boutique|cart|candles?|gifts?/.test(x)) return "store";
  if (/portfolio|about me|myself|personal|photograph|designer|developer|freelanc|artist|resume|cv\b|creator|writer|model/.test(x)) return "portfolio";
  if (/business|company|service|firm|agency|clinic|consult|repair|salon|school|studio|office|shop for services/.test(x)) return "business";
  return null;
}

/** A picture made at most `max` pixels across (keeps its shape), as a small data URL. */
async function fitImage(file: File, max = 320): Promise<string> {
  const bmp = await createImageBitmap(file), k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  let u = c.toDataURL("image/png"); if (u.length > 120_000) u = c.toDataURL("image/jpeg", 0.85);
  if (u.length > 150_000) throw new Error("That picture is too detailed. Please use a simpler or smaller one.");
  return u;
}
/** A photo made small enough to keep with the request: at most ~1000 px across, as a JPEG under ~150 KB. */
async function fitPhoto(file: File): Promise<string> {
  const bmp = await createImageBitmap(file); let max = 1000, q = 0.8, u = "";
  for (let i = 0; i < 8; i++) {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
    u = c.toDataURL("image/jpeg", q); if (u.length <= 150_000) break; if (q > 0.55) q -= 0.1; else max = Math.round(max * 0.8);
  }
  bmp.close?.(); if (u.length > 190_000) throw new Error("That picture is too detailed. Please use a smaller one.");
  return u;
}
const PIC_STEPS = ["photo", "banner", "bimage", "photos"];
/** Banner pictures are drawn from a description only (no upload). */
const NO_UPLOAD = ["banner", "bimage"];
const toB64 = (buf: ArrayBuffer) => { const b = new Uint8Array(buf); let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };

/** How far a wait has got, in per cent. The work has no real measure, so it runs quickly at first and slows towards 95%, and the wait ends when the work does. */
function WaitPct({ label, secs = 9, card = false }: { label: string; secs?: number; /** The whole card is the glass: the liquid fills it from the left. */ card?: boolean }) {
  const [p, setP] = useState(3);
  useEffect(() => { const t0 = performance.now(), id = setInterval(() => setP(Math.min(95, Math.round(3 + 92 * (1 - Math.exp(-(performance.now() - t0) / (secs * 1000)))))), 200); return () => clearInterval(id); }, [secs]);
  // The words sit on the liquid twice: in the page's text colour over the empty part, and light over the liquid, cut exactly
  // at its surface (see .liq / .lq in index.css), so each letter is light where the liquid covers it and dark above.
  // data-ac-off: the page's automatic contrast leaves it alone (it can't see the liquid behind the words).
  const words = <><span className="truncate">{label}</span><b className="shrink-0 tabular-nums">{p}%</b></>;
  // The words on the liquid: light on a dark liquid, dark on a light one (the theme's brand colour decides).
  const box = useRef<HTMLSpanElement>(null), [pale, setPale] = useState(false), [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    setW(el.clientWidth); const ro = new ResizeObserver(([e]) => setW(e.contentRect.width)); ro.observe(el);
    const [r, g, b] = getComputedStyle(el).getPropertyValue("--brand-500").trim().split(/[\s,]+/).map(Number);
    if ([r, g, b].every((x) => Number.isFinite(x))) { const L = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; setPale(0.2126 * L(r) + 0.7152 * L(g) + 0.0722 * L(b) > 0.42); }
    return () => ro.disconnect();
  }, []);
  if (card) {
    // How far the liquid has reached, in pixels from the card's left edge (mask positions and sizes then agree).
    const reach = Math.round((w * p) / 100);
    return (
      <span ref={box} data-ac-off="" data-pale={pale || undefined} className="lq card w-full max-w-xl shadow-2xl" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p} aria-label={label}
        style={{ "--x": `${reach}px` } as React.CSSProperties}>
        <span className="lq-txt">{words}</span>
        <span className="lq-back" aria-hidden />
        <span className="lq-fill" aria-hidden>{[0.05, 0.22, 0.4, 0.55, 0.7, 0.82].map((f, k) => <i key={k} style={{ left: `calc(var(--x) * ${f} - 30px)`, top: `${[22, 70, 44, 84, 14, 60][k]}%`, animationDelay: `${(k * 0.7) % 3}s`, width: 4 + (k % 3) * 2, height: 4 + (k % 3) * 2 }} />)}</span>
        <span className="lq-txt lq-on" aria-hidden>{words}</span>
      </span>
    );
  }
  return (
    <span ref={box} data-ac-off="" data-pale={pale || undefined} className="liq min-w-[15rem] text-sm" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p} aria-label={label} style={{ "--x": `${Math.round((w * p) / 100)}px` } as React.CSSProperties}>
      <span className="liq-txt">{words}</span>
      <span className="liq-back" aria-hidden />
      <span className="liq-fill" aria-hidden />
      <span className="liq-txt liq-on" aria-hidden>{words}</span>
    </span>
  );
}
/** A list question asked as rows of sub-fields. Each row becomes one line of the answer (so it reads the same as typing it). */
function RowsField({ step, value, onChange, label }: { step: Step; value: string; onChange: (v: string) => void; label: string }) {
  const cols = step.cols!, n = cols.length;
  // A new question starts with empty fields. (The page's answer box still holds the last answer for a moment when the
  // question changes, so the fields are never filled from it: that copied one list's answer into the next.)
  const [rows, setRows] = useState<string[][]>(() => [Array(n).fill("")]);
  const text = (r: string[][]) => r.map((x) => rowsFmt(step, x)).filter(Boolean).join("\n");
  const set = (next: string[][]) => { setRows(next); onChange(text(next)); };
  // The page clears its answer box when a step changes or text is being written: the rows say what they hold again.
  useEffect(() => { const t = text(rows); if (t !== value) onChange(t); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="flex flex-col gap-3" role="group" aria-label={label}>
      {rows.map((r, i) => (
        <div key={i} className="rounded-2xl border border-ink-700 p-3">
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(auto-fit,minmax(${n > 2 ? 9 : 11}rem,1fr))` }}>
            {cols.map((c, j) => (
              <label key={j} className="flex min-w-0 flex-col gap-1 text-xs text-ink-400">{c.label}
                <input className="input" value={r[j]} placeholder={c.ph} onChange={(e) => set(rows.map((x, k) => (k === i ? x.map((y, m) => (m === j ? e.target.value : y)) : x)))} />
              </label>
            ))}
          </div>
          {rows.length > 1 && <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={() => set(rows.filter((_, k) => k !== i))}>Remove</button>}
        </div>
      ))}
      {rows.length < 8 && <button type="button" className="btn btn-sm self-start" onClick={() => set([...rows, Array(n).fill("")])}>+ {step.addLabel || "Add another"}</button>}
    </div>
  );
}

/** Designing is for a screen of at least tablet size: on a phone the page only explains that. */
function useNarrow() {
  const q = "(max-width: 767px)", [n, setN] = useState(() => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(q).matches);
  useEffect(() => { if (!window.matchMedia) return; const m = window.matchMedia(q), f = () => setN(m.matches); f(); m.addEventListener?.("change", f); return () => m.removeEventListener?.("change", f); }, []);
  return n;
}
function NoticeBar() {
  const n = readDesignSettings().notice;
  if (n?.on === false) return null;
  return <div role="note" className="w-full bg-[#b8abba] px-4 py-2 text-center text-[13px] font-medium leading-snug text-white">{n?.text || NOTICE_TEXT}</div>;
}
/** The page's own wording (Settings → DIY Studio → Wording), or the standard text. {brand} is the page's name. */
const diyName = () => readDesignSettings().ui?.name || "Picaffectz";
const word = (k: DiyWord, brandName?: string) => (readDesignSettings().words?.[k] || DIY_WORDS[k][1]).replace(/\{brand\}/g, readDesignSettings().ui?.name || brandName || "Picaffectz");
/** Fonts that don't come in every weight (Google Fonts refuses the whole request when one is asked for that doesn't exist). */
const FONT_WEIGHTS: Record<string, string> = { "Patrick Hand": "400", Caveat: "400;500;600;700", Fredoka: "400;500;600;700", "Short Stack": "400", "Gochi Hand": "400", Lora: "400;500;600;700" };
/** The page's own logo (Settings → DIY Studio → Page look), or the Studio's. */
function DiyMark({ size = 26 }: { size?: number }) { const l = readDesignSettings().ui?.logo; return l ? <img src={l} alt="" width={size} height={size} className="flex-none rounded-md object-contain" style={{ width: size, height: size }} /> : <BrandMark fallback={<Logo />} size={size} />; }
/** Wears the page's own look while it is open: light or dark and the accent (the Studio's own colours come back on leaving),
 *  corners, chat width and fonts. They are set on the document, so dialogs and menus opened from the page wear them too. */
function useDiyLook(auto: "" | "light" | "dark" = "") {
  // Light or dark: what the background says first (see useDiyBg), then the page's own colour when it has one (a light page colour
  // means the light colours, whatever was chosen), then the owner's choice.
  const ui = readDesignSettings().ui || {}, base = useBrand(), pg = readDesignSettings().bg?.on || readDesignSettings().chat?.image ? "" : readDesignSettings().chat?.page || "";
  const byPage = pg && /^#[0-9a-f]{6}$/i.test(pg) ? modeOn(pg) : "";
  const pre = diyPreset(ui.preset), mode = auto || byPage || ui.mode || pre?.mode, accent = ui.accent || pre?.accent;
  // The Studio puts its own colours back on the page whenever its name and logo arrive from the database (for a visitor that is
  // just after the page opens, with the same values as last time). So the page's look is put on again each time that happens, and
  // each time the settings arrive: not only when one of its own values changes.
  const [again, setAgain] = useState(0);
  useEffect(() => { const f = () => setAgain((n) => n + 1); addEventListener("studio:design-page", f); return () => removeEventListener("studio:design-page", f); }, []);
  // The page wears its own look only: the Studio's layout (Settings → Customize → Studio layout) would restyle its cards, fields
  // and buttons over the theme. It is taken off while the page is open (and again if the Studio puts it back), and returned after.
  // With Theme → Studio (no theme, no palette) the page wears the Studio's own current look, its layout included.
  const studioLook = !ui.preset && !ui.pal;
  useEffect(() => {
    if (studioLook) return;
    const de = document.documentElement, was = de.dataset.layout;
    const off = () => { if (de.dataset.layout) delete de.dataset.layout; };
    off(); const mo = new MutationObserver(off); mo.observe(de, { attributes: true, attributeFilter: ["data-layout"] });
    return () => { mo.disconnect(); const now = brand().layout || was; if (now && now !== "classic") de.dataset.layout = now; };
  }, [studioLook]);
  // Put on before the page is drawn, and kept over the Studio's own colours while the page is open (see setPageLook).
  useLayoutEffect(() => { setPageLook(studioLook ? { studio: true, ...(mode ? { mode } : {}), ...(accent ? { tint: accent } : {}) } : { tint: accent || base.tint || null, mode: mode || studioMode() }); }, [mode, accent, base, again, studioLook]);
  useLayoutEffect(() => () => setPageLook(null), []);
  useEffect(() => {
    const de = document.documentElement, id = "diy-look";
    if (ui.radius) de.dataset.diyR = ui.radius; else delete de.dataset.diyR;
    if (pre) de.dataset.diyT = pre.id; else delete de.dataset.diyT;
    const font = ui.font || pre?.font, head = ui.head || pre?.head;
    if (ui.bubble) de.dataset.diyB = ui.bubble; else delete de.dataset.diyB;
    const flag = (k: string, v: unknown) => { if (v) de.dataset[k] = "1"; else delete de.dataset[k]; };
    flag("diyFrame", ui.frame); flag("diyAura", ui.aura); flag("diyGb", ui.glowBub); flag("diyGf", ui.glowField); flag("diyGn", ui.glowBtn);
    const g2 = ui.glow2 || "", gs = ui.glowSpeed === "slow" ? 9 : ui.glowSpeed === "fast" ? 2.6 : 5;
    // text that reads on a colour, and that colour as the three numbers the interface's colours are written in
    const on = inkOn;
    const S = readDesignSettings(), bgk = S.bg?.on ? S.bg : null, pageCol = bgk ? (bgk.kind ? "transparent" : bgk.color || "") : S.chat?.image ? "transparent" : S.chat?.page || "";
    if (ui.width) de.dataset.diyW = ui.width; else delete de.dataset.diyW;
    let st = document.getElementById(id) as HTMLStyleElement | null, link = document.getElementById(id + "-font") as HTMLLinkElement | null;
    const fam = [...new Set([font, head].filter(Boolean))] as string[];
    if (fam.length) { if (!link) { link = document.createElement("link"); link.id = id + "-font"; link.rel = "stylesheet"; document.head.appendChild(link); } const href = "https://fonts.googleapis.com/css2?" + fam.map((f) => "family=" + f.replace(/ /g, "+") + ":wght@" + (FONT_WEIGHTS[f] || "400;500;600;700;800")).join("&") + "&display=swap"; if (link.href !== href) link.href = href; } else link?.remove();
    const css = [
      // the page's theme (Page look → Theme) first: everything below, and the owner's own choices, go over it
      pre?.css || "",
      // the page's own background (see useDiyBg): the colours the drawn backgrounds read, a background that stays put while the chat scrolls, and see-through bars over it
      `.diy-page{--c1:rgb(var(--brand-500,91 124 255));--c2:rgb(var(--brand-300,170 190 255));--c3:rgb(var(--brand-600,63 95 224));--bg:rgb(var(--ink-950,11 15 23));--text:rgb(var(--ink-100,230 235 245));--soft:rgb(var(--ink-300,160 170 190));--surface:rgb(var(--ink-900,15 20 29));--line:rgb(var(--ink-700,34 44 59))}`,
      // On a phone the words sit right on the moving backdrop: it is blurred a little there, so they stay easy to read.
      `@media (max-width:767px){.diy-page.has-sbg>.sbg,.diy-page>.xbg{-webkit-filter:blur(2.5px);filter:blur(2.5px)}}`,
      `.diy-page{overflow-x:clip}.diy-page.has-sbg>.sbg{position:fixed}.diy-page.has-sbg>header{background-color:rgb(var(--ink-950,11 15 23)/.55)!important;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}`,
      // the answer bar at the bottom is no band of its own: it fades into the page's own colour (or shows the picture behind it)
      `${pageCol ? ".diy-page.diy-page.diy-page" : ".diy-page"}{--diy-bg:${pageCol || "rgb(var(--ink-950,11 15 23))"}}.diy-page .sticky.bottom-0{background:linear-gradient(to top,var(--diy-bg) 62%,transparent)!important;border-color:transparent!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}`,
      // the top bar's own colour, with text that reads on it
      !ui.header && pageCol && pageCol !== "transparent" ? `.diy-page:not(.has-sbg)>header,.diy-page.has-sbg[data-sbg=color]>header{background-color:color-mix(in srgb,var(--diy-bg) 92%,transparent)!important}` : "",
      ui.header ? `.diy-page.diy-page.diy-page>header{background:${ui.header}!important;border-color:transparent!important;--ink-100:${on(ui.header)};--ink-200:${on(ui.header)};--ink-300:${on(ui.header)};--ink-400:${on(ui.header)};--ink-500:${on(ui.header)};color:rgb(${on(ui.header)})}.diy-page>header .btn{color:rgb(${on(ui.header)});border-color:rgb(${on(ui.header)}/.35);background:transparent}` : "",
      // the boxes a visitor types in: their own colour, with text and hints that read on it
      ui.field ? `.diy-page .diy-field,.diy-page .input{background-color:${ui.field}!important;border-color:rgb(${on(ui.field)}/.22)!important;color:rgb(${on(ui.field)})!important}.diy-page .diy-field :is(input,textarea),.diy-page .diy-field{--ink-100:${on(ui.field)};--ink-200:${on(ui.field)};color:rgb(${on(ui.field)})}.diy-page .diy-field :is(input,textarea)::placeholder,.diy-page .input::placeholder{color:rgb(${on(ui.field)}/.5)!important}.diy-page .diy-field .btn-ghost{color:rgb(${on(ui.field)}/.75)}` : "",
      // the choices a visitor taps: their own colour (the chosen one keeps the accent)
      ui.chip ? `.diy-page .diy-chip:not([aria-pressed=true]):not([aria-checked=true]){background-color:${ui.chip}!important;border-color:rgb(${on(ui.chip)}/.2)!important;color:rgb(${on(ui.chip)})!important;--ink-100:${on(ui.chip)};--ink-200:${on(ui.chip)};--ink-300:${on(ui.chip)};--ink-400:${on(ui.chip)}}.diy-page .diy-chip:not([aria-pressed=true]):not([aria-checked=true]):hover{border-color:rgb(var(--brand-400,128 153 255))!important}` : "",
      // the buttons' own colour
      ui.btn ? `.diy-page .btn-pri,[role=dialog] .btn-pri{background-color:${ui.btn}!important;border-color:${ui.btn}!important;color:rgb(${on(ui.btn)})!important}.diy-page .btn-pri:hover,[role=dialog] .btn-pri:hover{filter:brightness(.93)}` : "",
      // ---- layout and effects
      // the chat in a framed panel
      `:root[data-diy-frame] .diy-page [role=log]{margin-top:22px;padding:26px clamp(14px,2.4vw,30px);border:1px solid rgb(var(--ink-700,34 44 59)/.9);border-radius:22px;background:rgb(var(--ink-900,15 20 29)/.5);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 24px 60px -30px rgb(0 0 0/.45)}`,
      // soft glows of colour behind the page (under everything, over the page's own colour)
      `:root[data-diy-aura] .diy-page{isolation:isolate}:root[data-diy-aura] .diy-page::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(42% 36% at 86% 18%,rgb(var(--brand-500,91 124 255)/.26),transparent 70%),radial-gradient(38% 32% at 8% 88%,color-mix(in srgb,var(--g2) 22%,transparent),transparent 70%),radial-gradient(30% 26% at 70% 92%,rgb(var(--brand-600,63 95 224)/.18),transparent 70%)}`,
      // over the glows, the answer bar is not a band: what is behind it is blurred, fading out at its edges
      `.diy-page>footer{border-color:transparent!important}`,
      // The answer box with its button built in: the box is the frame; the button takes its top, bottom and right edge.
      `:is(.diy-page,[role=dialog]) .diy-join>.input{border:0!important;background:transparent!important;box-shadow:none!important;border-radius:0!important;outline:0!important}:root:root :is(.diy-page,[role=dialog]) .diy-join>.btn{align-self:stretch;height:auto;margin:-1px -1px -1px 0;border-top-left-radius:0!important;border-bottom-left-radius:0!important;border-top-right-radius:inherit!important;border-bottom-right-radius:inherit!important}:root:root :is(.diy-page,[role=dialog]) .diy-join>.btn:disabled{opacity:1;filter:saturate(.55) brightness(1.25) opacity(.55)}`,
      // The same for the Send button of the main answer box (the box has 8px of padding and a 1px frame to reach across).
      `:root:root .diy-page .diy-field>.btn.diy-edge{align-self:stretch;height:auto;margin:-9px -9px -9px 4px;border-top-left-radius:0!important;border-bottom-left-radius:0!important;border-top-right-radius:inherit!important;border-bottom-right-radius:inherit!important}:root:root .diy-page .diy-field>.btn.diy-edge:disabled{opacity:1;filter:saturate(.55) brightness(1.25) opacity(.55)}`,
      // Over colour glows or a picture / moving background the answer bar is clear: any band of flat colour would show as a strip.
      `:root[data-diy-aura] .diy-page .sticky.bottom-0,.diy-page.has-sbg .sticky.bottom-0{background:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;border-color:transparent!important}`,
      // a moving, glowing border: a ring of two colours that turns, with a soft glow of the first around it
      `@property --diy-ga{syntax:"<angle>";initial-value:0deg;inherits:false}@keyframes diyglow{to{--diy-ga:360deg}}`,
      `.diy-page,[role=dialog]{--g1:rgb(var(--brand-500,91 124 255));--g2:${g2 || "rgb(var(--brand-300,170 190 255))"}}`,
      `:root[data-diy-gb] .diy-bub,:root[data-diy-gn] .diy-page .btn-pri:not(.absolute):not(.fixed),:root[data-diy-gn] [role=dialog] .btn-pri:not(.absolute):not(.fixed){position:relative}:root[data-diy-gb] .diy-bub,:root[data-diy-gn] .diy-page .btn-pri,:root[data-diy-gn] [role=dialog] .btn-pri{box-shadow:0 0 22px -6px var(--g1)}:root[data-diy-gf] .diy-page .diy-field{border-color:rgb(var(--ink-600,80 86 104) / .55);box-shadow:0 14px 34px -16px color-mix(in srgb,var(--g1) 55%,transparent),0 2px 8px -2px rgb(0 0 0/.12);transition:box-shadow .25s,transform .25s}`,
      `:root[data-diy-gf] .diy-page .diy-field:focus-within{transform:translateY(-2px);box-shadow:0 22px 44px -18px color-mix(in srgb,var(--g1) 70%,transparent),0 3px 10px -2px rgb(0 0 0/.14)}`,
      `:root[data-diy-gb] .diy-bub::before,:root[data-diy-gn] .diy-page .btn-pri::before,:root[data-diy-gn] [role=dialog] .btn-pri::before{content:"";position:absolute;inset:-1.5px;border-radius:inherit;padding:1.5px;background:conic-gradient(from var(--diy-ga),var(--g1),var(--g2),transparent 40%,transparent 60%,var(--g2),var(--g1));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:diyglow ${gs}s linear infinite;pointer-events:none}`,
      `:root[data-diy-gb] .diy-bub{border-color:transparent!important}`,
      `@media(prefers-reduced-motion:reduce){.diy-bub::before,.btn-pri::before{animation:none!important}.diy-field{transition:none!important;transform:none!important}}`,
      // the strip of stages above the chat
      `.diy-focus{display:flex;flex-direction:column;width:100%;max-width:760px;margin:0 auto;min-height:calc(100svh - 96px);padding:20px 0 48px}.diy-fq-top{display:flex;align-items:center;gap:8px;min-height:56px}
.diy-ring{margin-left:auto;flex:none;width:56px;height:56px;border-radius:50%;background:conic-gradient(currentColor calc(var(--p) * 1%),rgb(var(--ink-100,230 235 245) / .1) 0);display:grid;place-items:center;transition:background .5s}
.diy-ring span{width:44px;height:44px;border-radius:50%;background:rgb(var(--ink-950,11 15 23));display:grid;place-items:center;font-size:12px;font-weight:800;color:rgb(var(--ink-100,230 235 245))}
.diy-fq{flex:1;display:flex;flex-direction:column;justify-content:center;gap:14px;width:100%;padding:24px 0;animation:fqIn .45s cubic-bezier(.2,.8,.2,1)}
@keyframes fqIn{from{opacity:0;transform:translateY(32px)}to{opacity:1;transform:none}}
.diy-fq-kick{margin:0;font-size:13px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}.diy-fq-q{margin:0;font-size:clamp(26px,3.2vw,40px);line-height:1.15;font-weight:800;letter-spacing:-.02em}
.diy-fq-help{margin:-4px 0 4px;font-size:16px;line-height:1.5}.diy-fq-hint{margin:0;font-size:12.5px}.diy-fq-hint b{font-weight:800}
.diy-fq-ans .diy-join input{min-height:64px!important;font-size:20px!important}.diy-fq-ans .diy-join .btn{font-size:16px;padding-inline:28px}.diy-fq-ans textarea.input{font-size:17px}
.diy-fq-ans .diy-chip:not(.card){font-size:15px;padding:11px 18px}.diy-fq-ans .diy-chip.card{position:relative;padding-right:44px}.diy-fq-ans .diy-chip.card .diy-key{position:absolute;right:12px;top:12px}
.diy-key{display:inline-grid;place-items:center;min-width:22px;height:22px;padding:0 5px;border-radius:6px;border:1.5px solid currentColor;font-size:11px;font-weight:800;line-height:1;opacity:.65;font-family:inherit}
.diy-fq-ans .input.h-10{height:60px!important;font-size:19px!important;padding:0 16px!important}.diy-fq-ans .btn-sm{min-height:42px;padding-inline:20px;font-size:15px}.diy-fq-ans [role=radiogroup] button,.diy-fq-ans [role=group] button{font-size:15px!important;padding:10px 18px!important}
.diy-fq-ans .diy-field:not(.diy-join){padding:8px 8px 8px 20px;border-radius:16px}.diy-fq-ans .diy-field:not(.diy-join) input{font-size:20px!important;min-height:48px}.diy-fq-ans .diy-field:not(.diy-join) .btn{min-height:48px;font-size:16px;padding-inline:24px}
.diy-deck-stage{position:relative;flex:1;display:grid;align-items:center;min-height:420px;margin:12px 0}
.diy-deck-card{grid-area:1/1;display:flex;flex-direction:column;gap:14px;border-radius:22px;border:1px solid rgb(var(--ink-100,230 235 245) / .12);background:rgb(var(--ink-900,15 20 29));padding:28px 30px;box-shadow:0 30px 60px -30px rgb(0 0 0 / .7);transition:transform .5s cubic-bezier(.2,.8,.2,1),opacity .5s,filter .5s;transform-origin:50% 0}
.diy-skip{background:none;border:0;padding:6px 10px;font-size:14px;font-weight:600;color:rgb(var(--ink-300,170 180 195));cursor:pointer;text-underline-offset:4px;text-decoration-thickness:1.5px}.diy-skip:hover,.diy-skip:focus-visible{text-decoration:underline;color:rgb(var(--ink-100,230 235 245))}.diy-skip:disabled{opacity:.5;cursor:default;text-decoration:none}
@media(prefers-reduced-motion:reduce){.diy-fq{animation:none}}`,
      `.diy-steps{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 0;margin:0;padding:0;order:9;flex-basis:100%}.diy-page>header.diy-hs{flex-wrap:wrap}@media(min-width:1100px){.diy-page>header.diy-hs{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)}.diy-page>header.diy-hs .diy-steps{order:0;flex-wrap:nowrap}.diy-page>header.diy-hs>.diy-hr{justify-self:end}}.diy-steps li{list-style:none;position:relative;padding:7px 20px 7px 26px;font-size:12.5px;font-weight:600;line-height:1.2;color:rgb(var(--ink-400,120 132 152));background:rgb(var(--ink-100,230 235 245)/.1);clip-path:polygon(0 0,calc(100% - 11px) 0,100% 50%,calc(100% - 11px) 100%,0 100%,11px 50%);margin-left:-6px;white-space:nowrap}.diy-steps li:first-child{margin-left:0;padding-left:18px;border-radius:999px 0 0 999px;clip-path:polygon(0 0,calc(100% - 11px) 0,100% 50%,calc(100% - 11px) 100%,0 100%)}.diy-steps li:last-child{border-radius:0 999px 999px 0;clip-path:polygon(0 0,100% 0,100% 100%,0 100%,11px 50%);padding-right:18px}`,
      `.diy-steps li[data-s=done]{background:rgb(var(--brand-600,63 95 224));color:#fff}.diy-steps li[data-s=now]{background:linear-gradient(90deg,rgb(var(--brand-500,91 124 255)),rgb(var(--brand-400,128 153 255)));color:#fff;filter:drop-shadow(0 0 8px rgb(var(--brand-500,91 124 255)/.55))}`,
      // the shapes of the chat's messages
      `:root[data-diy-b=round] .diy-bub{border-radius:26px!important}:root[data-diy-b=square] .diy-bub{border-radius:6px!important}`,
      `:root[data-diy-b=tail] .diy-bub{border-radius:18px!important;position:relative}:root[data-diy-b=tail] .diy-bot{border-bottom-left-radius:4px!important}:root[data-diy-b=tail] .diy-you{border-bottom-right-radius:4px!important}:root[data-diy-b=tail] .diy-bub::after{content:"";position:absolute;bottom:0;width:14px;height:14px;background:inherit;border:inherit;border-top:0}:root[data-diy-b=tail] .diy-bot::after{left:-7px;clip-path:polygon(100% 0,0 100%,100% 100%);border-right:0}:root[data-diy-b=tail] .diy-you::after{right:-7px;clip-path:polygon(0 0,0 100%,100% 100%);border-left:0}`,
      `:root[data-diy-b=outline] .diy-bub{background:transparent!important;border:1.5px solid var(--bub,rgb(var(--ink-600,46 58 76)))!important;color:rgb(var(--ink-100,230 235 245))!important;box-shadow:none!important}:root[data-diy-b=outline] .diy-you{border-color:var(--bub,rgb(var(--brand-500,91 124 255)))!important}`,
      `:root[data-diy-b=glass] .diy-bub{background:color-mix(in srgb,var(--bub,rgb(var(--ink-900,15 20 29))) 55%,transparent)!important;-webkit-backdrop-filter:blur(14px) saturate(1.3);backdrop-filter:blur(14px) saturate(1.3);border:1px solid rgb(255 255 255/.18)!important;border-radius:20px!important}:root[data-diy-b=glass] .diy-you{background:color-mix(in srgb,var(--bub,rgb(var(--brand-500,91 124 255))) 78%,transparent)!important}`,
      `:root[data-diy-b=minimal] .diy-bot{background:transparent!important;border-color:transparent!important;box-shadow:none!important;padding-left:2px!important;padding-right:2px!important;color:rgb(var(--ink-100,230 235 245))!important}:root[data-diy-b=minimal] .diy-you{border-radius:20px!important}`,
      `:root[data-diy-b=bar] .diy-bub{border-radius:10px!important}:root[data-diy-b=bar] .diy-bot{border-left:4px solid rgb(var(--brand-500,91 124 255))!important}:root[data-diy-b=bar] .diy-you{border-right:4px solid rgb(0 0 0/.25)!important}`,
      `:root[data-diy-b] .diy-page .input{--cb:rgb(var(--brand-500,91 124 255))}:root[data-diy-b=crayon] .diy-page :is(input,textarea).input:not(.diy-field *){border:2.5px solid var(--cb)!important;border-radius:255px 18px 225px 18px/18px 225px 18px 255px!important;background-color:color-mix(in srgb,var(--cb) 7%,transparent);box-shadow:none}:root[data-diy-b=sketch] .diy-page :is(input,textarea).input:not(.diy-field *){border:2px solid rgb(var(--ink-100,230 235 245))!important;border-radius:18px 24px 16px 26px/24px 16px 26px 18px!important;background-color:var(--diy-bg);box-shadow:4px 5px 0 0 var(--cb)}:root[data-diy-b=tech] .diy-page :is(input,textarea).input:not(.diy-field *){border:1px dashed color-mix(in srgb,var(--cb) 60%,transparent)!important;border-radius:0!important;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;box-shadow:none}`,
      `:root[data-diy-b] .diy-bot{--cb:var(--bub,rgb(var(--ink-400,120 132 152)))}:root[data-diy-b] .diy-you,:root[data-diy-b] .diy-field{--cb:var(--bub,rgb(var(--brand-500,91 124 255)))}`,
      `:root[data-diy-b=crayon] .diy-bub,:root[data-diy-b=crayon] .diy-page .diy-field{position:relative;border-color:transparent!important;box-shadow:none!important;border-radius:255px 18px 225px 18px/18px 225px 18px 255px!important}:root[data-diy-b=crayon] .diy-bub{background:color-mix(in srgb,var(--cb) 13%,transparent)!important;color:rgb(var(--ink-100,230 235 245))!important}:root[data-diy-b=crayon] .diy-page .diy-field{background:color-mix(in srgb,var(--cb) 7%,transparent)}:root[data-diy-b=crayon] .diy-bub::after,:root[data-diy-b=crayon] .diy-page .diy-field::after{content:"";position:absolute;inset:-2px;border-radius:inherit;border:3px solid var(--cb);outline:1.5px solid color-mix(in srgb,var(--cb) 55%,transparent);outline-offset:-7px;filter:url(#diy-crayon);pointer-events:none}`,
      `:root[data-diy-b=sketch] .diy-bub,:root[data-diy-b=sketch] .diy-page .diy-field{position:relative;border-color:transparent!important;box-shadow:none!important;border-radius:18px 24px 16px 26px/24px 16px 26px 18px!important}:root[data-diy-b=sketch] .diy-bub{background:var(--diy-bg)!important;color:rgb(var(--ink-100,230 235 245))!important}:root[data-diy-b=sketch] .diy-you{background:color-mix(in srgb,var(--cb) 16%,var(--diy-bg))!important}:root[data-diy-b=sketch] .diy-page .diy-field{background:var(--diy-bg)}:root[data-diy-b=sketch] .diy-bub::after,:root[data-diy-b=sketch] .diy-page .diy-field::after{content:"";position:absolute;inset:0;border-radius:inherit;border:2px solid rgb(var(--ink-100,230 235 245));box-shadow:4px 5px 0 0 var(--cb);filter:url(#diy-sketch);pointer-events:none}`,
      `:root[data-diy-b=tech] .diy-bub,:root[data-diy-b=tech] .diy-page .diy-field{position:relative;border-radius:0!important;border:1px dashed color-mix(in srgb,var(--cb) 60%,transparent)!important;box-shadow:none!important;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}:root[data-diy-b=tech] .diy-bub{background:linear-gradient(rgb(var(--brand-500,91 124 255)/.08) 1px,transparent 1px) 0 0/100% 14px,linear-gradient(90deg,rgb(var(--brand-500,91 124 255)/.08) 1px,transparent 1px) 0 0/14px 100%,rgb(var(--ink-900,15 20 29)/.65)!important;color:rgb(var(--ink-100,230 235 245))!important}:root[data-diy-b=tech] .diy-page .diy-field{background:linear-gradient(rgb(var(--brand-500,91 124 255)/.08) 1px,transparent 1px) 0 0/100% 14px,linear-gradient(90deg,rgb(var(--brand-500,91 124 255)/.08) 1px,transparent 1px) 0 0/14px 100%,rgb(var(--ink-900,15 20 29)/.65)}:root[data-diy-b=tech] .diy-page .diy-field :is(input,textarea){font-family:inherit}:root[data-diy-b=tech] .diy-bub::after,:root[data-diy-b=tech] .diy-page .diy-field::after{content:"";position:absolute;inset:-5px;border:2px solid var(--cb);pointer-events:none;-webkit-mask:linear-gradient(#000 0 0) 0 0/12px 12px no-repeat,linear-gradient(#000 0 0) 100% 0/12px 12px no-repeat,linear-gradient(#000 0 0) 0 100%/12px 12px no-repeat,linear-gradient(#000 0 0) 100% 100%/12px 12px no-repeat;mask:linear-gradient(#000 0 0) 0 0/12px 12px no-repeat,linear-gradient(#000 0 0) 100% 0/12px 12px no-repeat,linear-gradient(#000 0 0) 0 100%/12px 12px no-repeat,linear-gradient(#000 0 0) 100% 100%/12px 12px no-repeat}`,
      font ? `.diy-page, .diy-page .input, .diy-page .btn, [role=dialog]{font-family:"${font}",ui-sans-serif,system-ui,sans-serif}` : "",
      head || font ? `.diy-page :is(h1,h2,h3,.font-display), [role=dialog] :is(h1,h2,h3,.font-display){font-family:"${head || font}",ui-sans-serif,system-ui,sans-serif}` : "",
      `:root[data-diy-r=sharp] .diy-page :is(.rounded-md,.rounded-lg,.rounded-xl,.rounded-2xl,.rounded-3xl,.btn,.input,.card), :root[data-diy-r=sharp] [role=dialog], :root[data-diy-r=sharp] [role=dialog] :is(.btn,.input){border-radius:4px!important}`,
      `:root[data-diy-r=sharp] .diy-page .rounded-full:not(.w-8):not(.h-1\\.5){border-radius:4px!important}`,
      `:root[data-diy-r=round] .diy-page :is(.btn,.input){border-radius:999px!important}:root[data-diy-r=round] .diy-page textarea.input{border-radius:1.4rem!important}:root[data-diy-r=round] .diy-page :is(.rounded-2xl,.rounded-3xl){border-radius:1.75rem!important}`,
      `:root[data-diy-w=narrow] .diy-page .diy-col{max-width:44rem!important}:root[data-diy-w=wide] .diy-page .diy-col{max-width:none!important}:root[data-diy-w=wide] .diy-page main{max-width:96rem!important}`,
    ].join("");
    if (!st) { st = document.createElement("style"); st.id = id; document.head.appendChild(st); }
    if (st.textContent !== css) st.textContent = css;
    if ((ui.bubble === "crayon" || ui.bubble === "sketch") && !document.getElementById("diy-fx")) {
      // The wobble of a hand-drawn line (and a crayon's waxy gaps), as filters the border alone is drawn through.
      const d = document.createElement("div"); d.id = "diy-fx"; d.setAttribute("aria-hidden", "true"); d.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
      d.innerHTML = '<svg width="0" height="0"><filter id="diy-crayon" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="6" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="1" seed="8" result="g"/><feColorMatrix in="g" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.4 1.75" result="m"/><feComposite in="d" in2="m" operator="in"/></filter><filter id="diy-sketch" x="-5%" y="-10%" width="110%" height="125%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="5" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.5"/></filter></svg>';
      document.body.appendChild(d);
    }
    return () => { for (const k of ["diyFrame", "diyAura", "diyGb", "diyGf", "diyGn"]) delete de.dataset[k]; delete de.dataset.diyR; delete de.dataset.diyT; delete de.dataset.diyW; delete de.dataset.diyB; document.getElementById("diy-fx")?.remove(); document.getElementById(id)?.remove(); document.getElementById(id + "-font")?.remove(); };
  }, [ui.preset, ui.radius, ui.width, ui.font, ui.head, ui.header, ui.btn, ui.field, ui.chip, ui.bubble, ui.frame, ui.aura, ui.glowBub, ui.glowField, ui.glowBtn, ui.glow2, ui.glowSpeed, JSON.stringify([readDesignSettings().bg?.on, readDesignSettings().bg?.kind, readDesignSettings().bg?.color, readDesignSettings().chat?.page, !!readDesignSettings().chat?.image])]);
}
/** The page's own background and text (Settings → DIY Studio → Background and text): drawn by fx.js, the script that draws a
 *  website section's background, so every kind works the same here. It says whether light or dark text suits the background; the
 *  page then wears its dark or light colours to match (returned here), unless the owner chose a text colour. */
/** Light or dark interface colours, from the page background alone where it says so (its text setting, or a plain colour). */
function bgMode(bg: any): "" | "light" | "dark" {
  if (!bg?.on) return "";
  if (bg.text === "light") return "dark"; if (bg.text === "dark") return "light";
  if (!bg.text && bg.color && /^#[0-9a-f]{6}$/i.test(bg.color) && (!bg.kind || bg.kind === "anim" || bg.kind === "pattern" || bg.kind === "exploded")) {
    const n = parseInt(bg.color.slice(1), 16), f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255) < 0.4 ? "dark" : "light";
  }
  return "";
}
/** The DIY page's colours as its settings (kept on this device) say, before anything is drawn: put on at once when the
 *  page opens, so a reload never shows the Studio's own colours or loader first. */
export function diyLookNow(): { tint?: string | null; mode?: string; studio?: boolean } {
  const S = readDesignSettings(), ui = S.ui || {}, b = brand(), pre = diyPreset(ui.preset);
  const pg = S.bg?.on || S.chat?.image ? "" : S.chat?.page || "";
  const byPage = pg && /^#[0-9a-f]{6}$/i.test(pg) ? modeOn(pg) : "";
  // Theme → Studio: the Studio's own look, its layout included; a background of the page's own only turns it light or dark.
  if (!ui.preset && !ui.pal) { const m = bgMode(S.bg) || byPage || ui.mode; return { studio: true, ...(m ? { mode: m } : {}), ...(ui.accent ? { tint: ui.accent } : {}) }; }
  return { tint: ui.accent || pre?.accent || b.tint || null, mode: bgMode(S.bg) || byPage || ui.mode || pre?.mode || studioMode() };
}
function useDiyBg(on: boolean): "" | "light" | "dark" {
  const bg = readDesignSettings().bg, key = JSON.stringify(bg || null);
  const [auto, setAuto] = useState<"" | "light" | "dark">(() => (on ? bgMode(bg) : ""));
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(".diy-page"); if (!el) return;
    const INK = ["--ink-100", "--ink-200", "--ink-300", "--ink-400"];
    const clear = () => {
      el.querySelectorAll(":scope > .sbg, :scope > .sbg-ctl").forEach((n) => { try { (n as any).__ab?.stop?.(); } catch { /* not a drawn one */ } n.remove(); });
      el.classList.remove("has-sbg"); for (const a of [...el.attributes]) if (/^data-(sbg|sfont|sfs|salign)/.test(a.name)) el.removeAttribute(a.name);
      for (const v of ["--sbg", "--sfont", "--scol", ...INK]) el.style.removeProperty(v);
      el.querySelectorAll<HTMLElement>("[data-sbg-fix]").forEach((x) => { x.style.removeProperty("color"); x.removeAttribute("data-sbg-fix"); });
    };
    clear();
    if (!on || !bg?.on) { setAuto(""); return; }
    if (bg.text === "light") setAuto("dark"); else if (bg.text === "dark") setAuto("light");
    // A plain colour (alone, or under an animated background or pattern) says by itself whether the page is light or dark: that
    // doesn't wait for, or depend on, what the page looked like when the background was drawn.
    const known = !bg.text && bg.color && (!bg.kind || bg.kind === "anim" || bg.kind === "pattern" || bg.kind === "exploded") ? (() => { const n = parseInt(bg.color!.slice(1), 16), f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255) < 0.4 ? "dark" : "light"; })() : "";
    const read = () => {
      const t = el.getAttribute("data-sbg-text");
      // light text is what the dark colours have, and the other way round; a colour of the owner's own is put on the page's text
      setAuto(known ? (known as "dark" | "light") : t === "light" ? "dark" : t === "dark" ? "light" : "");
      if (t === "custom" && bg.textColor) { const n = parseInt(bg.textColor.slice(1), 16), rgb = `${n >> 16} ${(n >> 8) & 255} ${n & 255}`; INK.forEach((v) => el.style.setProperty(v, rgb)); } else INK.forEach((v) => el.style.removeProperty(v));
    };
    const mo = new MutationObserver(read); mo.observe(el, { attributes: true, attributeFilter: ["data-sbg-text"] });
    let dead = false;
    // @ts-ignore: a plain script that sets window.SiteFX
    import("../fx/fx.js").then(() => { if (dead) return; (window as any).SiteFX?.bgs({ bgs: { diy: { ...(isExploded(bg) ? underExploded(bg) : bg), on: true } }, asset: (v: unknown) => (typeof v === "string" ? v : "") }, document.body); read(); }).catch(() => {});
    return () => { dead = true; mo.disconnect(); clear(); };
  }, [key, on]);
  return auto;
}
/** The strip of stages above the chat (Settings → DIY Studio → Page look): the questions fall into four stages, and the
 *  finished preview is the fifth. A stage is done when every question of it that applies has an answer. */
const STAGES: DiyWord[] = ["stBasic", "stLook", "stDetails", "stContact", "stPreview"];
const stageOf = (s: Step) => ((s.group || "basics") !== "basics" ? 2 : ["kind", "doc", "name", "tagline"].includes(s.id) ? 0 : ["colour", "logo", "style", "genre"].includes(s.id) ? 1 : 3);
function DiySteps({ a, cur, finished }: { a: Answers; cur: Step | null; finished: boolean }) {
  const live = STEPS.filter((s) => (s.when ? s.when(a) : true)), now = finished ? 4 : cur ? stageOf(cur) : 0;
  const done = (i: number) => finished || (i < 4 && live.some((s) => stageOf(s) === i) && live.filter((s) => stageOf(s) === i).every((s) => s.id in a));
  return <ol className="diy-steps" aria-label="Stages">{STAGES.map((k, i) => <li key={k} data-s={i === now ? "now" : done(i) ? "done" : undefined} aria-current={i === now ? "step" : undefined}>{i + 1}. {word(k)}</li>)}</ol>;
}
function PhoneNotice() {
  useBrand();
  return (
    <div className="flex min-h-screen flex-col bg-ink-950 text-ink-100">
      <header className="flex items-center gap-2 border-b border-ink-800 px-4 py-3 font-extrabold"><DiyMark /><span>{diyName()}</span><span className="text-ink-600" aria-hidden>|</span><span className="font-semibold text-ink-300">{readDesignSettings().ui?.tag || "DIY your web"}</span></header>
      <main className="flex flex-1 items-center justify-center px-5 py-10">
        <div className="card flex max-w-sm flex-col gap-3 p-6 text-center" role="alert">
          <h1 className="m-0 text-lg font-extrabold">DIY Studio is not available on mobile</h1>
          <p className="m-0 text-[14px] leading-relaxed text-ink-300">Website design and editing are available only on a desktop, laptop or tablet display. Please open this page on one of those devices to continue.</p>
          <a href="#/themes" className="btn mx-auto mt-1 inline-flex">← Back to themes</a>
        </div>
      </main>
    </div>
  );
}
export function DesignPage(props: { studio?: Studio; index?: StudioIndex | null; onIndex?: (i: StudioIndex) => void }) {
  // On a phone: the "use a larger screen" notice, unless Settings → DIY Studio lets phones use the page. Decided when the
  // page opens (and when the setting changes), not on every resize: turning a phone sideways must not swap the page out and back,
  // which looked like the page reloading.
  // The setting can arrive after the page opens (a visitor's settings come from the database): follow it when it changes.
  const narrow = useNarrow(), [atOpen] = useState(narrow), [, again] = useState(0);
  useEffect(() => { const f = () => again((n) => n + 1); addEventListener("studio:design-page", f); return () => removeEventListener("studio:design-page", f); }, []);
  // #/design?track[=0001&k=…]: the customer's tracking page (it works on phones too).
  const tq = trackQuery();
  if (tq) return <TrackPage start={tq} studio={!!props.studio} />;
  return atOpen && readDesignSettings().phoneNotice !== false && !props.studio ? <PhoneNotice /> : <DesignPageInner {...props} />;
}
/** The tracking page's address parts, when the page is opened on it (or comes back to it from a payment gateway's page,
 *  as ?diytrack=…&k=…&paid=<gateway>). */
function trackQuery(): { num: string; k: string; paid?: string } | null {
  const clean = (q: URLSearchParams, key: string) => ({ num: (q.get(key) || "").replace(/\D/g, "").slice(0, 6), k: (q.get("k") || "").replace(/[^\w-]/g, "").slice(0, 40) });
  const sq = new URLSearchParams(location.search); if (sq.has("diytrack")) return { ...clean(sq, "diytrack"), paid: (sq.get("paid") || "").replace(/\W/g, "").slice(0, 4) };
  const m = /^#\/design\?(.*)$/.exec(location.hash); if (!m) return null;
  const q = new URLSearchParams(m[1]); if (!q.has("track")) return null;
  return clean(q, "track");
}
export const TRACK_HASH = "#/design?track";
function DesignPageInner({ studio, index, onIndex }: { studio?: Studio; index?: StudioIndex | null; onIndex?: (i: StudioIndex) => void }) {
  const toast = useToast();
  const brand = useBrand();
  const first = useMemo(readDraft, []);
  const [a, setA] = useState<Answers>(first.a);
  const [copy, setCopy] = useState<Copy | null>(first.copy);
  const [files, setFiles] = useState<DesignFiles>({});
  const [host, setHost] = useState<DesignHost | null>(null);
  const [design, setDesign] = useState<Design | null>(null);
  const [ver, setVer] = useState(1);
  const [setsVer, setSetsVer] = useState(0);
  // The background (colour, picture, video or animation) shows on phones too.
  useDiyLook(useDiyBg(true));
  useEffect(() => { const f = () => setSetsVer((v) => v + 1); addEventListener("studio:design-page", f); return () => removeEventListener("studio:design-page", f); }, []);
  const [writing, setWriting] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  // The page's help: by itself once per visit (when it is on), and from the Help button.
  const [help, setHelp] = useState(false);
  useEffect(() => { if (!helpOn()) return; try { if (sessionStorage.getItem("diy-help-seen")) return; } catch { /* private mode */ } const t = setTimeout(() => { setHelp(true); try { sessionStorage.setItem("diy-help-seen", "1"); } catch { /* private mode */ } }, 1200); return () => clearTimeout(t); }, []);
  const [editId, setEditId] = useState<string | null>(null);
  const [connect, setConnect] = useState(false), [connectFrom, setConnectFrom] = useState<DOMRect | null>(null);
  const openConnect = (r?: DOMRect) => { setConnectFrom(r || null); setConnect(true); };
  const [text, setText] = useState("");
  const [many, setMany] = useState<string[]>([]);
  const [savedId, setSavedId] = useState(first.id || newDesignId());
  // The visitor's confirmed email (asked first, with a code). A signed-in owner needs none.
  const [pass, setPass] = useState<Pass | null>(readPass);
  const ownPass = (p: Pass | null) => { setPass(p); writePass(p); };
  const [sent, setSent] = useState(first.sent);
  const [warn, setWarn] = useState(false);
  const [reading, setReading] = useState(false);
  const resetRef = useRef<() => void>(() => {});
  const endRef = useRef<HTMLDivElement>(null);
  const lastCount = useRef(0);
  // The newest question is brought on screen: the page scrolls to a marker placed after the answer area, so that area rests in its
  // own place under the conversation and the question sits just above it instead of behind it. Done again as the area settles to its new height.
  const dockRef = useRef<HTMLDivElement>(null);
  const toLatest = useCallback(() => { const go = (smooth: boolean) => (dockRef.current || endRef.current)?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "end" }); const t = [setTimeout(() => go(true), 80), setTimeout(() => go(true), 450)]; return () => t.forEach(clearTimeout); }, []);
  const field = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const pick = useRef<HTMLInputElement>(null);
  const cur = nextStep(a);
  // "Upload or type it in": its own short help, by itself the first time on this device (when help is on).
  const [howHelp, setHowHelp] = useState(false);
  useEffect(() => {
    if (cur?.id !== "how" || !helpOn() || help) return;
    try { if (localStorage.getItem(HOW_SEEN)) return; } catch { /* private mode: shown */ }
    const t = setTimeout(() => setHowHelp(true), 700); return () => clearTimeout(t);
  }, [cur?.id, help]);
  const curRef = useRef(cur); curRef.current = cur;
  /** Leaves out every remaining optional question (stops at one that is needed). */
  // The quick start (a file or link given on the first screen): on until the person starts over or goes back to change an answer.
  // "all": from the first screen, everything is settled. "look": given after choosing the kind of website, the look (colour, style, and the type when the
  // document doesn't say it) is still asked, then the preview shows.
  const [express, setExpressRaw] = useState<"" | "all" | "look">(""), [qlink, setQlink] = useState(""), [docErr, setDocErr] = useState(""), [linkNote, setLinkNote] = useState("");
  const expressRef = useRef<"" | "all" | "look">("");
  const setExpress = (v: "" | "all" | "look" | boolean) => { const x = v === true ? "all" : v === false ? "" : v; expressRef.current = x; setExpressRaw(x); };
  const qpick = useRef<HTMLInputElement>(null);
  /** Everything that needs no typing is settled: optional questions are left out and a choice takes its standard pick. Stops at a question only the person can answer. */
  const fastForward = (n0: Answers): Answers => {
    const n = { ...n0 }; let s: Step | null, guard = 0;
    while ((s = nextStep(n)) && guard++ < 200) {
      if (isOptional(s, n)) n[s.id] = "";
      else if (s.type === "choice") {
        // The pick: "Surprise me" where it is offered; else the choice the document itself names (its kind of business, say); else "Something else"; else the first.
        const o = s.options?.(n) || [], said = ` ${n.name || ""} ${n.about || ""} ${n.doctext || ""} `.toLowerCase();
        const times = (x: { label: string }) => { const l = x.label.toLowerCase().replace(/s$/, "").replace(/é/g, "e"); return l.length >= 4 ? said.replace(/é/g, "e").split(l).length - 1 : 0; };
        const named = o.filter((x) => times(x) > 0).sort((x, y) => times(y) - times(x) || y.label.length - x.label.length)[0];
        // When they began by choosing the kind of website, the type of business, the theme type and the look are theirs to choose.
        if (expressRef.current === "look" && ["colour", "style", "btype", "ptype", "etype", "genre"].includes(s.id)) break;
        const pick = o.find((x) => /surprise/i.test(x.label)) || named || o.find((x) => /something else|^other|^any\b/i.test(x.label)) || o[0];
        if (!pick) break; n[s.id] = pick.v;
      }
      else break;
    }
    return n;
  };
  const skipRest = () => setA((o) => { const n = { ...o }; let s: Step | null; while ((s = nextStep(n)) && isOptional(s, n)) n[s.id] = ""; return n; });
  const answered = STEPS.filter((s) => s.id in a && (s.when ? s.when(a) : true));
  const total = STEPS.filter((x) => (x.when ? x.when(a) : true)).length;

  useEffect(() => {
    document.title = "DIY Studio · " + brand.name;
    // What search engines show for this public page (the Studio's own pages are kept out of search: lib/robots.ts).
    let m = document.querySelector('meta[name="description"]') as HTMLMetaElement | null;
    if (!m) { m = document.createElement("meta"); m.name = "description"; document.head.appendChild(m); }
    m.content = `Design your own website with ${brand.name}: answer a few quick questions and watch a portfolio, shop, business, restaurant or event site take shape, then ask for it to be made.`;
  }, [brand.name]);
  const [hostDone, setHostDone] = useState(false), [fontsOk, setFontsOk] = useState(false);
  const needMail = !studio && hostDone && !!host && !passLive(pass);
  const mailChat = useEmailChat(host, (p) => { ownPass(p); setA((o) => (o.email ? o : { ...o, email: p.email })); });
  // The "contact email" question switched off in Settings → DIY Studio → Questions: the address the visitor has already given
  // (the one they confirmed at the start) is used for it, so their website still shows an email. It is put back after "Start again" too.
  const emailAsked = STEPS.some((s) => s.id === "email" && (s.when ? s.when(a) : true));
  useEffect(() => { const e = pass?.email; if (!emailAsked && e && passLive(pass) && !a.email) setA((o) => (o.email ? o : { ...o, email: e })); }, [emailAsked, pass, a.email]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { designHost().then(setHost).catch(() => {}).finally(() => setHostDone(true)); const f = (document as any).fonts?.ready; (f ? Promise.race([f, new Promise((r) => setTimeout(r, 4000))]) : Promise.resolve()).finally(() => setFontsOk(true)); }, []);
  useEffect(() => { try { sessionStorage.setItem(DRAFT, JSON.stringify({ a, copy, id: savedId, sent })); } catch { /* private mode */ } }, [a, copy, savedId, sent]);
  useEffect(() => { setText(""); setMany([]); setTimeout(() => field.current?.focus(), 50); }, [cur?.id, answered.length, writing]);
  useEffect(() => { if (!lastCount.current && !answered.length) { lastCount.current = 1; window.scrollTo({ top: 0 }); return; } lastCount.current = 1; return toLatest(); }, [cur?.id, answered.length, writing, toLatest]);

  // The site is rebuilt as each answer arrives.
  useEffect(() => {
    let live = true;
    if (!a.kind) { setDesign(null); return; }
    buildDesign(a, copy, files).then((d) => { if (live && d) { setDesign(d); setVer((v) => v + 1); } }).catch(() => {});
    return () => { live = false; };
  }, [a, copy, files, setsVer]);

  // The last question is answered: the text for each topic is written (by the Studio's AI engine, else the Picaffectz system), then the site is shown.
  const finished = !cur && !!a.kind;
  // Quick start: after an answer only the person could give, the rest is settled again without asking.
  useEffect(() => { if (express && cur && !reading && cur.id !== "kind" && (isOptional(cur, a) || cur.type === "choice")) setA((o) => fastForward(o)); }, [express, cur?.id, reading]);
  useEffect(() => {
    if (!finished || copy || writing) return;
    setWriting(true);
    writeCopy(a, host).then((r) => setCopy(r.copy)).catch(() => setCopy({})).finally(() => setWriting(false));
  }, [finished, copy, host]);

  // Then it is kept (in the Studio when signed in, else on this device) and shown full screen.
  const doneKey = finished && copy && design ? JSON.stringify([a, copy]) : "";
  const lastSaved = useRef("");
  useEffect(() => {
    if (!doneKey || !design || lastSaved.current === doneKey) return;
    lastSaved.current = doneKey;
    const id = savedId || newDesignId();
    const rec: DesignRec = { id, name: a.name || "Untitled", kind: design.kind, themeId: design.themeId, themeName: design.themeName, answers: Object.fromEntries(Object.entries(a).filter(([key]) => key !== "doctext")), createdAt: new Date().toISOString(), summary: design.summary, ...(copy ? { copy } : {}), ...(files.logo && files.logo.length < 60000 ? { logo: files.logo } : {}) };
    (async () => {
      try {
        if (studio) {
          const i = await studio.updateIndex((x) => { const l = x.designs || []; const at = l.findIndex((d) => d.id === id); if (at >= 0) l[at] = { ...rec, createdAt: l[at].createdAt }; else l.unshift(rec); x.designs = l.slice(0, 200); }, "Save a design preview");
          onIndex?.(i);
        } else { const l = readLocalDesigns(), at = l.findIndex((d) => d.id === id); if (at >= 0) l[at] = { ...rec, createdAt: l[at].createdAt }; else l.unshift(rec); writeLocalDesigns(l.slice(0, 50)); }
        setSavedId(id);
      } catch { toast("Couldn't keep this preview. You can still view it.", "bad"); }
    })();
    setShowPreview(true);
  }, [doneKey]);

  // Once the email is confirmed, the progress is kept in the Studio's database as they answer (Projects → Design previews); sending it moves it to DIY Submissions.
  useEffect(() => {
    if (studio || !host || !passLive(pass) || sent || !a.kind) return;
    const t = setTimeout(() => {
      const logo = files.logo && files.logo.length < 60000 ? files.logo : "";
      saveDraft(host, pass, { id: savedId, name: a.name || "Untitled", kind: a.kind || "", themeId: design?.themeId || "", themeName: design?.themeName || "", summary: design?.summary || "", answers: a, ...(copy ? { copy } : {}), ...(logo ? { logo } : {}) }).catch((e: any) => { if (/confirm your email/i.test(e?.message || "")) ownPass(null); });
    }, 1500);
    return () => clearTimeout(t);
  }, [a, copy, design?.themeId, files.logo, pass, host, sent, savedId]);

  // Built-in analytics (Studio → Analytics → DIY Studio page): the visit, and how far the visitor gets. Owners aren't counted.
  useEffect(() => { if (!studio && host) diyVisit(host, "/design"); }, [host, studio]);
  useEffect(() => { if (!studio && passLive(pass)) diyStep("email"); }, [pass, studio, host]);
  useEffect(() => { if (!studio && answered.length) diyStep("start"); }, [answered.length > 0, studio, host]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!studio && express) diyStep("quick"); }, [express, studio]);
  useEffect(() => { if (!studio && a.kind) diyKind(a.kind); }, [a.kind, studio, host]);
  useEffect(() => { if (!studio && showPreview) diyStep("preview"); }, [showPreview, studio]);
  useEffect(() => { if (!studio && connect) diyStep("connect"); }, [connect, studio]);
  // A website type turned off in Settings → DIY Studio can't be picked (by tapping, its letter key or typing it): its message says why.
  const answer = useCallback((s: Step, v: string) => { if (s.id === "kind") { const off = kindOff(readDesignSettings(), v.trim()); if (off) { toast(off, "bad"); return; } } setA((o) => ({ ...o, [s.id]: v.trim() })); }, [toast]);
  const submit = () => {
    if (!cur) return;
    if (cur.type === "many") { if (many.length) answer(cur, many.join(",")); return; }
    if (!text.trim()) return;
    if (cur.id === "doc") { readLink(text); return; }
    if (cur.id === "kind") { const g = guessKind(text); if (g) answer(cur, g); else toast("I'm not sure which one that is. Please tap one of the choices.", "bad"); return; }
    answer(cur, text);
  };
  /** What a document or page says fills in the answers it can (the questions it covers are then not asked). */
  /** kind: set when the file or link is the very first thing given (the quick start): the kind of website it reads as. */
  /** rd: what the document's own labels, tables and price lists say (more exact than a guess from its running text); pics: its pictures. */
  const applyDoc = (label: string, text: string, link: string, meta?: { name?: string; about?: string }, kind?: string, rd?: DocRead, pics: DocPic[] = []) => {
    const a0 = kind ? { ...a, kind } : a;
    // What the document states outright (a labelled name, a priced list) takes the place of the guesses; never of what the person typed.
    const stated = (o: Answers): Answers => {
      if (!rd) return {}; const n: Answers = {}, K = o.kind || "";
      for (const [k0, v] of Object.entries(rd.fields)) { if (k0 === "note" || k0 === "places") { if (!o["doc" + k0]) n["doc" + k0] = v; continue; } if (o[k0] || (k0 === "address" && K === "portfolio")) continue; n[k0] = k0 === "about" ? oneLine(v) : v; }
      // The sections its headings and tables give (how you work, case studies, why you), with the ones read from its text.
      if (rd.sections && Object.keys(rd.sections).length && !o.docsec) { const sec = packSections({ ...readSections(text), ...rd.sections }); if (sec && sec !== "{}") n.docsec = sec; }
      if (rd.fields.about && rd.fields.about.length > 80 && !o.story && !rd.fields.story) n.story = rd.fields.about;
      // No one-line description in it, but a story: the story's opening says what the place is (better than a guess from its first page).
      if (!rd.fields.about && rd.fields.story && !o.about) n.about = oneLine((/^.{20,}?[.!?](?=\s|$)/.exec(rd.fields.story)?.[0] || rd.fields.story));
      if (rd.items.length >= 2 && !o.items) {
        const list = rd.items.slice(0, 80);
        n.items = list.map((i) => (i.price ? `${i.name} - ${i.price}` : i.name)).join("\n");
        n.docitems = JSON.stringify(list.map((i) => ({ n: i.name, d: i.desc.length > 260 ? i.desc.slice(0, 260).replace(/\s+\S*$/, "") + "…" : i.desc, c: i.cat, v: i.diet || "", ...(i.sizes?.length ? { s: i.sizes.slice(0, 6).map((z) => [z.label, z.price]) } : {}), ...(i.points?.length ? { p: i.points } : {}) })));
        if (rd.groupNotes && Object.keys(rd.groupNotes).length) n.docgroups = JSON.stringify(rd.groupNotes);
        if (rd.money) { n.docmoney = rd.money; if (K === "store" && !o.currency) { const cur = ({ "₹": "INR", "$": "USD", "€": "EUR", "£": "GBP", AED: "AED" } as Record<string, string>)[rd.money]; if (cur) n.currency = cur; } }
        const groups = [...new Set(list.map((i) => i.cat).filter(Boolean))]; if (K === "store" && groups.length >= 2 && !o.cats) n.cats = groups.join("\n");
      }
      return n;
    };
    const fill = { ...fromDoc(text, a0, meta), ...stated(a0) }, got = Object.keys(fill).filter((x) => !/^doc/.test(x)), secs = sectionNames(unpackSections(fill.docsec));
    setA((o) => { const o2 = kind ? { ...o, kind } : o; const n = { ...o2, how: "file", doc: label, ...(link ? { doclink: link } : {}), ...(text ? { doctext: text } : {}), ...fromDoc(text, o2, meta), ...stated(o2), ...(got.length ? { docfrom: got.join(",") } : {}) }; return kind ? fastForward(n) : n; });
    // Its pictures: the one beside each item goes with that item; the others become the site's own pictures (top picture, gallery).
    const linked = (rd?.items || []).slice(0, 80).map((i) => i.img || "");
    if (pics.length || linked.some(Boolean)) {
      const K = a0.kind || "", list = (rd?.items || []).slice(0, 80), { per, rest: left } = pairPics(list, pics);
      const place = (per2: string[]) => {
        const rest = left, top = rest.length ? rest : per2.filter(Boolean).slice(0, 1);
        setFiles((o) => ({ ...o, pics: { ...(o.pics || {}), ...(per2.some(Boolean) ? { items: per2 } : {}), ...(K === "restaurant" && top.length ? { photos: top.slice(0, 5) } : K === "store" && top.length ? { banner: top.slice(0, 2) } : (K === "business" || K === "events") && top.length ? { bimage: top.slice(0, 1) } : K === "portfolio" && rest.length ? { photo: rest.slice(0, 1) } : {}) } }));
      };
      if (per.some(Boolean) || pics.length) place(per);
      // A picture the document gives as a link ("Photo: https://…") is used when it really opens (some links are private or have expired).
      const want = linked.map((u, i) => (u && !per[i] ? u : ""));
      if (want.some(Boolean)) void Promise.all(want.map((u) => (!u ? Promise.resolve("") : new Promise<string>((res) => { const im = new Image(), t = setTimeout(() => res(""), 8000); im.onload = () => { clearTimeout(t); res(im.naturalWidth >= 80 ? u : ""); }; im.onerror = () => { clearTimeout(t); res(""); }; im.referrerPolicy = "no-referrer"; im.src = u; })))).then((ok) => {
        const got = ok.filter(Boolean).length, asked = want.filter(Boolean).length;
        if (got) place(per.map((x, i) => x || ok[i]));
        if (got < asked) toast(`${asked - got} of the ${asked} picture links in your file didn't open (they may be private or expired), so those items show without a picture.`, "bad");
      });
    }
    const found = [...got.map((x) => (STEP_LABEL[x] || x).toLowerCase()), ...secs.filter((x) => !got.includes(x))];
    toast(kind && expressRef.current === "look" ? `Read it${found.length ? `: found ${found.join(", ")}` : ""}. Just choose your type and look, and your preview opens.` : kind ? `Read it${found.length ? `: found ${found.join(", ")}` : ""}. Making ${KIND_SAY[kind] || "a website"}; you can change any answer.` : found.length ? `Found ${found.join(", ")}. You can change any answer.` : "Read it. It will help us write your text.");
    // The Studio's AI (when it is the chosen engine) reads it more closely: what it finds replaces the rule-based guesses, never what the person typed.
    if (host && text.length >= 30) void understandText(host, a0.kind || "", text).then((u) => {
      const f = u.fields; if (!f || u.engine === "system") return;
      setA((o) => {
        const typed = new Set((o.docfrom || "").split(",").filter(Boolean)), n: Answers = {}, put = (k: string, v: any) => { if (k === curRef.current?.id) return; /* (the question they are answering now is theirs: it never fills in under their hands) */ if (typeof v === "string" && v.trim() && (!o[k] || typed.has(k))) n[k] = v.trim(); };
        for (const k of ["name", "about", "city", "story", "usp", "phone", "email", "hours", "address", "social"]) { if (k === "address" || k === "hours" || k === "social") { if (!o[k]) put(k, f[k]); } else put(k, f[k]); }
        if (Array.isArray(f.items) && f.items.length && curRef.current?.id !== "items" && !o.docitems && (!o.items || typed.has("items"))) n.items = f.items.filter((x: any) => typeof x === "string" && x.trim()).join("\n");
        if (f.sections && typeof f.sections === "object") { const pk = packSections({ ...unpackSections(o.docsec), ...f.sections }); if (pk) n.docsec = pk; }
        const keys = Object.keys(n).filter((x) => x !== "docsec"); if (!keys.length && !n.docsec) return o;
        return { ...o, ...n, docfrom: [...new Set([...typed, ...keys])].join(",") };
      });
    });
  };
  /** A link pasted for the starting point: the Studio's database reads the page; if it can't, the link goes to the team. */
  /** At "upload or enter manually": the file or link is read for the kind of website already chosen. */
  /** The details sheet for the kind of website chosen, to fill in and upload. */
  const getSheet = (as: RefExt) => refSheet((a.kind || "business") as Kind, as, studio, host, toast);
  const fromFile = (f: File | undefined) => { if (f) void choose(stepOf("doc", a), f); };
  const fromLink = () => { if (qlink.trim()) void readLink(qlink).then(() => setQlink("")); };
  const readLink = async (raw: string) => {
    let url = raw.trim(); if (!/^https?:\/\//i.test(url)) url = "https://" + url.replace(/^\/+/, "");
    let host$ = ""; try { host$ = new URL(url).hostname.replace(/^www\./, ""); } catch { toast("That doesn't look like a web address.", "bad"); return; }
    setLinkNote("");
    // LinkedIn never lets other websites read a profile (it answers 999), so it isn't tried: the link is kept for the team,
    // and the person is shown how to get their profile in as a PDF (LinkedIn's own Save to PDF), which is read here.
    if (/(^|\.)linkedin\.com$/i.test(host$)) {
      setA((o) => ({ ...o, how: "file", doc: "LinkedIn profile", doclink: url }));
      setLinkNote("linkedin");
      toast("LinkedIn doesn't let other websites read profiles. On LinkedIn, open your profile → Resources → Save to PDF, then upload that PDF here.");
      return;
    }
    setReading(true);
    const r = host ? await readPage(host, url) : { error: "no database" };
    if (r.text || r.title) { const text = [r.site || r.title || "", r.description || "", r.text || ""].filter(Boolean).join("\n"); setExpress("look"); applyDoc(host$, text, url, { name: (r.site || (r.title || "").split(/\s+[-–|·:]\s+/)[0] || "").trim(), about: r.description }, a.kind, readDoc(rowsOf(text))); if (r.pics?.length) void sitePictures(r.pics, a.kind || "", (r.site || a.name || "").trim()); }
    else {
      setA((o) => ({ ...o, how: "file", doc: host$, doclink: url }));
      // (a site that turns readers away answers 999, 403, 401 or 429: said in plain words, not as a number)
      const why = /answered (999|403|401|429)\b/.test(String(r.error || "")) ? `${host$} doesn't let other websites read its pages.` : r.error ? String(r.error) : "";
      toast((why ? why + " " : "") + "We've kept the link for our team. You can also upload a file with your details.", "bad");
    }
    setReading(false);
  };
  /** The pictures of the website they gave: each one that opens is placed by what the page says about it (its logo, its
   *  top picture, a gallery; the rest wait to be matched with the items). Never over a picture the person chose themselves. */
  const sitePictures = async (list: PagePic[], K: string, brand: string) => {
    const open = (p: PagePic) => new Promise<PagePic | null>((res) => { const im = new Image(), t = setTimeout(() => res(null), 7000); im.onload = () => { clearTimeout(t); res(im.naturalWidth >= 40 ? { ...p, w: im.naturalWidth, h: im.naturalHeight } : null); }; im.onerror = () => { clearTimeout(t); res(null); }; im.referrerPolicy = "no-referrer"; im.src = p.url; });
    const ok = (await Promise.all(list.slice(0, 30).map(open))).filter(Boolean) as PagePic[]; if (!ok.length) return;
    const P = placePics(K, ok, [], brand);
    setFiles((o) => { const had = o.pics || {}, add: Record<string, string[]> = {};
      if (K === "restaurant") { const ph = [...P.top, ...P.gallery].slice(0, 5); if (ph.length && !had.photos?.length) add.photos = ph; }
      else if (K === "store") { if (P.top.length && !had.banner?.length) add.banner = P.top.slice(0, 2); }
      else if (K === "business" || K === "events") { if (P.top.length && !had.bimage?.length) add.bimage = P.top.slice(0, 1); }
      else if (K === "portfolio") { if (P.portrait && !had.photo?.length) add.photo = [P.portrait]; }
      add.site = ok.filter((p) => p.url !== P.logo).slice(0, 24).map((p) => JSON.stringify({ url: p.url, alt: p.alt || "", near: p.near || "", kind: p.kind || "", w: p.w, h: p.h }));
      return { ...o, ...(P.logo && !o.logo ? { logo: P.logo } : {}), pics: { ...had, ...add } }; });
  };
  /** A picture or PDF chosen for a file question. */
  const choose = async (s: Step, f: File | undefined, extra: File[] = []) => {
    if (!f) return;
    try {
      if (f.size > (s.maxKB || 1000) * 1024) throw new Error(`That file is over ${s.maxKB === 20480 ? 20 : s.maxKB === 51200 ? 50 : Math.round((s.maxKB || 1000) / 1000)} MB. Please choose a smaller one.`);
      if (PIC_STEPS.includes(s.id)) {
        const list = [f, ...extra].filter((x) => /^image\//.test(x.type)).slice(0, s.id === "photos" ? 4 : s.id === "banner" ? 2 : 1);
        if (!list.length) throw new Error("Please choose a picture (PNG, JPG or WebP).");
        const urls = await Promise.all(list.map(fitPhoto));
        setFiles((o) => ({ ...o, pics: { ...(o.pics || {}), [s.id]: urls } })); answer(s, `${urls.length} picture${urls.length > 1 ? "s" : ""} added`);
      } else if (s.id === "logo") { const u = await fitImage(f); setFiles((o) => ({ ...o, logo: u })); answer(s, "added"); }
      else if (s.id === "doc") {
        setReading(true); setDocErr("");
        const doc = await fileDoc(f), text = textOf(doc.rows).slice(0, 12000);
        if (text.length < 30) throw new Error("We couldn't find any text in that file (a scanned PDF has none). Try another one, or skip.");
        // A details sheet (the Studio's own "Label: answer" file for this kind of website) is read answer by answer.
        const sheet = readSheet(a.kind || "", doc.rows.map((r) => r.cells));
        if (sheet.labels >= 4) {
          if (sheet.missing.length) throw new Error(`Your details sheet is missing ${sheet.missing.length === 1 ? "an answer that" : "answers that"} must be filled in (marked *): ${sheet.missing.join("; ")}. Fill ${sheet.missing.length === 1 ? "it" : "them"} in and upload the file again.`);
          const ans = { ...sheet.answers }, n = Object.keys(ans).filter((x) => x !== "kind").length; if (a.kind === "restaurant" && ans.items) ans.menuhow = "type";
          setExpress("look"); setA((o) => fastForward({ ...o, how: "file", doc: f.name.slice(0, 100), ...ans, docfrom: Object.keys(ans).filter((x) => x !== "kind").join(",") }));
          toast(`Read your details sheet: ${n} ${n === 1 ? "answer" : "answers"} filled in. Just choose your type and look, and your preview opens.`);
          if (sheet.unclear.length) toast(`Not understood, so left out: ${sheet.unclear.join("; ")}. You can set ${sheet.unclear.length === 1 ? "it" : "them"} with Edit answers.`, "bad");
          setReading(false); if (pick.current) pick.current.value = ""; return;
        }
        const rd = readDoc(doc.rows);
        // The document has to be about the kind of website chosen: one of the things that kind shows must be in it.
        const fit = docFits(a.kind || "", textOf(doc.rows), rd);
        if (!fit.ok) throw new Error(`This file doesn't look like it is for ${KIND_SAY[a.kind || ""] || "this kind of website"}. Missing: ${fit.missing.join("; ")}. It needs at least one of these. Upload a file that has one, choose Enter manually, or press Start again to pick another kind of website.`);
        setExpress("look");
        applyDoc(f.name.slice(0, 100), text, "", rd.fields.name ? { name: rd.fields.name, about: rd.fields.about ? oneLine(rd.fields.about) : undefined } : undefined, a.kind, rd, doc.pics);
      }
      else { const buf = await f.arrayBuffer(); if (new TextDecoder().decode(new Uint8Array(buf).slice(0, 4)) !== "%PDF") throw new Error("That doesn't look like a PDF."); setFiles((o) => ({ ...o, menu: { name: f.name.slice(0, 100), b64: toB64(buf) } })); answer(s, f.name.slice(0, 100)); }
    } catch (e: any) { toast(e?.message || "Couldn't read that file.", "bad"); if (s.id === "doc") setDocErr(e?.message || "Couldn't read that file."); }
    setReading(false);
    if (pick.current) pick.current.value = "";
  };
  /** Go back to a question: it and every later answer are cleared. */
  const rewind = (id: string) => {
    setExpress(false);
    const at = stepAt(id, a);
    const docAt = stepAt("doc", a), look = ["theme", "accent", "mode", "corners"];
    const keep = Object.fromEntries(Object.entries(a).filter(([key]) => !look.includes(key) && !((key === "doctext" || key === "docfrom" || key === "docsec") && at <= docAt) && stepAt(key, a) < at));
    const old = a[id]; setA(keep); setCopy(null); if (STEPS[at].type === "text" || STEPS[at].type === "long") setTimeout(() => setText(old || ""), 60);
    lastSaved.current = ""; setShowPreview(false);
  };
  resetRef.current = () => { restart(); ownPass(null); try { writeLocalDesigns([]); } catch { /* none */ } setShowPreview(false); setConnect(false); };
  // Developer tools opened on this page (not for a signed-in owner): everything made here is cleared and a warning is shown.
  useEffect(() => { if (studio) return; return watchDevtools(() => { resetRef.current(); setWarn(true); }); }, [studio]);
  const tweak = (p: Answers) => setA((o) => { const n = { ...o, ...p }; for (const key of Object.keys(p)) if (p[key] === "") delete n[key]; return n; });
  // Developer tools opened (see PageGuard): the preview (and its frame) goes and the questions start over.
  useEffect(() => { const f = () => { restart(); setPass(null); setShowPreview(false); setConnect(false); setEditId(null); }; addEventListener("studio:guard", f); return () => removeEventListener("studio:guard", f); }, []);
  function restart() { setExpress(false); setDocErr(""); setA({}); setCopy(null); setFiles({}); setDesign(null); setSavedId(newDesignId()); setSent(false); lastSaved.current = ""; try { sessionStorage.removeItem(DRAFT); } catch { /* none */ } }

  const field$ = cur && (cur.type === "text" || cur.type === "long" || cur.id === "kind" || cur.id === "doc");
  const bar = (
    <form className="mx-auto flex w-full max-w-5xl flex-col gap-2" onSubmit={(e) => { e.preventDefault(); submit(); }} aria-label="Your answer">
      <div className={`diy-field flex flex-wrap items-end gap-2 rounded-3xl border bg-ink-900 p-2 pl-4 shadow-xl transition focus-within:border-brand-400 ${field$ || cur?.type === "file" ? "border-ink-600" : "border-ink-700 opacity-80"}`}>
        {cur?.type === "long"
          ? <textarea ref={field} aria-label={cur.ask(a)} rows={3} className="min-h-[3.5rem] min-w-0 flex-1 basis-[12rem] resize-none bg-transparent py-2 text-[15px] text-ink-100 outline-none placeholder:text-ink-500" placeholder={cur.ph?.(a)} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); } }} />
          : cur?.input === "time" ? <span className="flex min-w-0 flex-1 basis-[12rem]"><TimeField bare value={text} onChange={setText} label={cur.ask(a)} /></span>
          : cur?.input === "date" ? <span className="flex min-w-0 flex-1 basis-[12rem]"><DateField bare value={text} onChange={setText} label={cur.ask(a)} /></span>
          : <input ref={field} aria-label={cur ? cur.ask(a) : "Your answer"} className="min-w-0 flex-1 basis-[12rem] bg-transparent py-2.5 text-[15px] text-ink-100 outline-none placeholder:text-ink-500" disabled={!field$ || reading} placeholder={reading ? "Reading…" : writing ? "Writing your text…" : !cur ? "All done. Your preview is ready." : cur.id === "kind" ? "Tell me what you want, e.g. an online shop for my candles" : field$ ? cur.ph?.(a) : cur.type === "many" ? "Tap what applies above, then press Done" : cur.type === "file" ? "Choose a file, or skip" : "Pick one of the choices above"} value={field$ ? text : ""} onChange={(e) => setText(e.target.value)} />}
        {cur?.type === "file" && !NO_UPLOAD.includes(cur.id) && <>
          <input ref={pick} type="file" accept={cur.accept} multiple={cur.id === "photos" || cur.id === "banner"} className="sr-only" aria-label={cur.ask(a)} onChange={(e) => choose(cur, e.target.files?.[0], Array.from(e.target.files || []).slice(1))} />
          <button type="button" className="btn btn-pri btn-sm rounded-full" onClick={() => pick.current?.click()}>{PIC_STEPS.includes(cur.id) ? (cur.id === "photos" || cur.id === "banner" ? "Choose pictures" : "Choose a picture") : cur.id === "logo" ? "Choose logo" : cur.id === "doc" ? "Upload a file" : "Choose PDF"}</button>
        </>}
        {cur && isOptional(cur, a) && (field$ || cur.type === "file") && <button type="button" className="btn btn-ghost btn-sm" onClick={() => answer(cur, "")}>{word("skipBtn")}</button>}
        {cur?.type === "many" && <button type="submit" className="btn btn-pri diy-edge px-5" disabled={!many.length}>Done</button>}
        {field$ && <button type="submit" className="btn btn-pri diy-edge px-5" disabled={!text.trim()} aria-label="Send">Send ↵</button>}
      </div>
      {cur?.type === "long" && <p className="px-3 text-xs text-ink-500">Press Enter for a new line. Ctrl + Enter sends.</p>}
    </form>
  );

  /** The answer controls inside the question card: a plain field and one row of buttons (nothing for a tap-one question). */
  const cardBar = !cur || cur.type === "choice" ? null : cur.id === "logo" ? (
    <div className="flex flex-col gap-3">
      <LogoMaker key={a.name || ""} name={a.name || ""} color={/^#[0-9a-f]{6}$/i.test(COLOUR_DOT[a.colour || ""] || "") ? COLOUR_DOT[a.colour!] : undefined} disabled={reading} onUse={(f) => choose(cur, f)} />
      <div className="flex justify-center"><button type="button" className="diy-skip" onClick={() => answer(cur, "")}>{word("skipBtn")}</button></div>
    </div>
  ) : (
    <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); submit(); }} aria-label="Your answer">
      {PIC_STEPS.includes(cur.id) && <AiDraw count={2} disabled={reading} onUse={(f) => choose(cur, f)} />}
      {cur.type === "long" && cur.cols
        ? <RowsField key={cur.id + (a.kind || "")} step={cur} value={text} onChange={setText} label={cur.ask(a)} />
        : cur.type === "long"
        ? <textarea ref={field} aria-label={cur.ask(a)} rows={4} className="input min-h-[7rem] resize-y" placeholder={cur.ph?.(a)} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); } }} />
        : cur.input === "time" ? <TimeField key={cur.id} autoFocus value={text} onChange={setText} label={cur.ask(a)} />
        : cur.input === "date" ? <DateField key={cur.id} autoFocus value={text} onChange={setText} label={cur.ask(a)} />
        : field$ ? (
          // One control: the answer box with its button built into the right end (the button fills the top, bottom and right edge).
          <div className="diy-field diy-join flex items-stretch rounded-xl border border-ink-700 bg-ink-900 focus-within:border-brand-400">
            <input ref={field} aria-label={cur.ask(a)} className="input min-h-[60px] min-w-0 flex-1 text-[16px]" disabled={reading} placeholder={reading ? "Reading…" : cur.ph?.(a)} value={text} onChange={(e) => setText(e.target.value)} />
            <button type="submit" className="btn btn-pri shrink-0 px-5" disabled={!text.trim() || reading}>{cur.id === "doc" ? "Read my link" : "Next"}</button>
          </div>
        ) : null}
      {cur.id === "doc" && a.kind === "portfolio" && (
        <label className="flex flex-col gap-1 text-xs text-ink-400">Your LinkedIn profile URL (optional)
          <input className="input" inputMode="url" autoComplete="url" placeholder="e.g. linkedin.com/in/yourname" value={a.linkedin || ""} onChange={(e) => setA((o) => ({ ...o, linkedin: e.target.value.slice(0, 200) }))} />
        </label>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {cur.type === "long" && !cur.cols && <span className="mr-auto text-xs text-ink-500">Enter = new line · Ctrl + Enter = send</span>}
        {(cur.type !== "long" || cur.cols) && <span className="mr-auto" />}
        {cur.type === "file" && !NO_UPLOAD.includes(cur.id) && <>
          <input ref={pick} type="file" accept={cur.accept} multiple={cur.id === "photos" || cur.id === "banner"} className="sr-only" aria-label={cur.ask(a)} onChange={(e) => choose(cur, e.target.files?.[0], Array.from(e.target.files || []).slice(1))} />
          <button type="button" className={`btn ${field$ ? "" : "btn-pri"}`} disabled={reading} onClick={() => pick.current?.click()}>{PIC_STEPS.includes(cur.id) ? (cur.id === "photos" || cur.id === "banner" ? "Choose pictures" : "Choose a picture") : cur.id === "logo" ? "Choose logo" : cur.id === "doc" ? "Upload a file" : "Choose PDF"}</button>
        </>}
        {cur.type === "many" && <button type="submit" className="btn btn-pri" disabled={!many.length}>Done</button>}
        {field$ && (cur.type === "long" || cur.input === "time" || cur.input === "date") && <button type="submit" className="btn btn-pri" disabled={!text.trim() || reading}>{cur.id === "doc" ? "Read my link" : "Next"}</button>}
      </div>
      {/* Skip sits under the answer, in the middle: a plain link, so it is never mistaken for the field's own button. */}
      {isOptional(cur, a) && <div className="flex justify-center"><button type="button" className="diy-skip" disabled={reading} onClick={() => answer(cur, "")}>{word("skipBtn")}</button></div>}
      {answered.length >= 6 && isOptional(cur, a) && !reading && <button type="button" className="self-start text-xs text-ink-400 underline underline-offset-2 hover:text-ink-200" onClick={skipRest}>Skip the remaining optional questions and see my preview</button>}
    </form>
  );

  const chips = (s: Step) => {
    const opts = s.options?.(a) || [];
    if (s.id === "kind") return (
      <div className="grid gap-2 sm:grid-cols-2">{opts.map((o, i) => { const off = kindOff(readDesignSettings(), o.v);
        // Turned off in Settings → DIY Studio: shown dimmed under its message (standard "Coming Soon"), and not picked.
        return off
          ? <div key={o.v} className="diy-chip card relative flex flex-col items-start gap-0.5 overflow-hidden rounded-2xl px-4 py-3 text-left" aria-disabled="true" title={off}>
              <div className="flex flex-col items-start gap-0.5 opacity-35 blur-[1.5px]" aria-hidden>{keyOf(i)}<b className="text-[14.5px] text-ink-100">{o.label}</b><span className="text-[12.5px] leading-snug text-ink-400">{o.hint}</span></div>
              <div className="absolute inset-0 flex items-center justify-center p-3"><span className="rounded-full border border-brand-400/50 bg-ink-950/85 px-4 py-1.5 text-center text-[13px] font-bold tracking-wide text-ink-100 shadow-lg backdrop-blur">{off}</span></div>
            </div>
          : <button key={o.v} type="button" className="diy-chip card flex flex-col items-start gap-0.5 rounded-2xl px-4 py-3 text-left transition hover:border-brand-400 hover:bg-ink-800" onClick={() => answer(s, o.v)}>{keyOf(i)}<b className="text-[14.5px] text-ink-100">{o.label}</b><span className="text-[12.5px] leading-snug text-ink-400">{o.hint}</span></button>; })}</div>
    );
    if (s.id === "pages") return (
      <div className="grid gap-2 sm:grid-cols-2">{opts.map((o, i) => <button key={o.v} type="button" className="diy-chip card flex flex-col items-start gap-0.5 rounded-2xl px-4 py-3 text-left transition hover:border-brand-400 hover:bg-ink-800" onClick={() => answer(s, o.v)}>{keyOf(i)}<b className="text-[14.5px] text-ink-100">{o.label}</b><span className="text-[12.5px] leading-snug text-ink-400">{o.hint}</span></button>)}</div>
    );
    return (
      <><div className="flex flex-wrap gap-2" role={s.type === "many" ? "group" : undefined}>
        {opts.map((o, i) => {
          const on = many.includes(o.v);
          return (
            <button key={o.v} type="button" aria-pressed={s.type === "many" ? on : undefined} className={`diy-chip inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${on ? "border-brand-400 bg-brand-500/20 text-ink-100" : "border-ink-600 bg-ink-900 text-ink-200 hover:border-brand-400"}`}
              onClick={() => (s.type === "many" ? setMany((m) => (m.includes(o.v) ? m.filter((x) => x !== o.v) : [...m, o.v])) : answer(s, o.v))}>
              {keyOf(i)}
              {s.id === "colour" && <span aria-hidden className="h-4 w-4 rounded-full border border-white/20" style={{ background: COLOUR_DOT[o.v] }} />}
              {o.label}
            </button>
          );
        })}
      </div>
      {s.type === "choice" && isOptional(s, a) && <div className="mt-3 flex justify-center"><button type="button" className="diy-skip" onClick={() => answer(s, "")}>{word("skipBtn")}</button></div>}
      </>
    );
  };

  const ch = readDesignSettings().chat, chatBg: React.CSSProperties | undefined = ch && (ch.page || ch.image)
    ? { ...(ch.page ? { backgroundColor: ch.page } : {}), ...(ch.image ? { backgroundImage: `${ch.dim ? `linear-gradient(rgba(0,0,0,${ch.dim / 100}),rgba(0,0,0,${ch.dim / 100})),` : ""}url(${JSON.stringify(ch.image)})`, backgroundSize: "cover", backgroundPosition: "center", backgroundAttachment: "fixed" } : {}) } : undefined;
  // What the chat shows so far: the answers before the question being asked (an email filled in from the sign-in waits for its turn).
  const shown = cur ? answered.filter((x) => STEPS.indexOf(x) < STEPS.indexOf(cur)) : answered, chatStarted = shown.length > 0;
  const saveAnswer = (id: string, v: string) => { setA((o) => { const n: Answers = { ...o, [id]: v, docfrom: (o.docfrom || "").split(",").filter((x) => x && x !== id).join(",") }; if (id === "kind" && o.kind !== v) for (const k of ["theme", "accent", "mode", "corners"]) delete n[k]; /* (a look belongs to one type; everything else they said stays) */ return n; }); setCopy(null); lastSaved.current = ""; setEditId(null); toast("Updated. Your preview follows."); };
  const startEdit = (s: Step) => { if (s.type === "file") { rewind(s.id); return; } setEditId(s.id); setTimeout(() => document.getElementById("answer-" + s.id)?.scrollIntoView({ block: "center", behavior: "smooth" }), 80); };
  const ready = finished && !!copy && !writing;
  
  // (On a phone, the notice is decided once, by DesignPage below the Settings toggle; nothing here swaps the page for it.)

  const showSteps = !!readDesignSettings().ui?.steps && !needMail;
  // "One big question at a time" (Settings → DIY Studio → Layout and effects → Questions): one question fills the page in
  // large type, Enter moves on with a short slide, a ring shows how far they've got, and Back reviews earlier answers
  // without clearing the ones after them. When every question is answered, the page shows the whole conversation again.
  const focusFlow = readDesignSettings().ui?.flow === "focus", focusOn = focusFlow && !needMail;
  const [back, setBack] = useState<string | null>(null);
  useEffect(() => { setBack(null); }, [cur?.id]);
  const backStep = back ? shown.find((x) => x.id === back) || null : null;
  const prevOf = (id: string | null) => { const k = id ? shown.findIndex((x) => x.id === id) : shown.length; return k > 0 ? shown[k - 1].id : null; };
  const nextOf = (id: string) => { const k = shown.findIndex((x) => x.id === id); return k >= 0 && k + 1 < shown.length ? shown[k + 1].id : null; };
  // Choice questions: a letter key picks an option (A, B, C …), as the letter badges on the options show.
  useEffect(() => {
    if (!focusOn || back || !cur || cur.id === "how" || (cur.type !== "choice" && cur.type !== "many")) return;
    const opts = cur.options?.(a) || [];
    const f = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement; if (e.ctrlKey || e.metaKey || e.altKey || /^(input|textarea|select)$/i.test(t?.tagName || "") || t?.isContentEditable) return;
      const k = e.key.length === 1 ? e.key.toUpperCase().charCodeAt(0) - 65 : -1; const o = opts[k]; if (!o) return;
      e.preventDefault();
      if (cur.type === "many") setMany((m) => (m.includes(o.v) ? m.filter((x) => x !== o.v) : [...m, o.v])); else answer(cur, o.v);
    };
    addEventListener("keydown", f); return () => removeEventListener("keydown", f);
  }, [focusOn, back, cur, a, answer]);
  // When every question is answered (big-question layout): the answers become a stack of cards; scrolling, the arrow
  // keys or a swipe move through them, and the last card is "Your preview is ready".
  const [deckAt, setDeckAt] = useState(-1), [deckEdit, setDeckEdit] = useState<string | null>(null);
  // While an answer is being changed, or the preview is being made again after a change, the preview button waits.
  const updating = finished && !ready, editingNow = !!deckEdit || !!editId || !!back;
  const [justEdited, setJustEdited] = useState<string | null>(null);
  useEffect(() => { if (ready) setJustEdited(null); }, [ready]);
  const deckN = answered.length + 1, deckI = deckAt < 0 || deckAt >= deckN ? deckN - 1 : deckAt;
  useEffect(() => { if (!finished) { setDeckAt(-1); setDeckEdit(null); } }, [finished]);
  useEffect(() => {
    if (!focusOn || !finished || deckEdit) return;
    let lock = 0, y0 = 0;
    const go = (d: number) => { const now = Date.now(); if (now < lock) return; lock = now + 420; setDeckAt((i) => Math.max(0, Math.min(deckN - 1, (i < 0 ? deckN - 1 : i) + d))); };
    const wheel = (e: WheelEvent) => { if ((e.target as HTMLElement)?.closest?.("[role=dialog],.pv-wrap")) return; if (Math.abs(e.deltaY) < 8) return; e.preventDefault(); go(e.deltaY > 0 ? 1 : -1); };
    const key = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (/^(input|textarea|select)$/i.test(t?.tagName || "")) return; if (e.key === "ArrowUp" || e.key === "PageUp") { e.preventDefault(); go(-1); } if (e.key === "ArrowDown" || e.key === "PageDown") { e.preventDefault(); go(1); } };
    const ts = (e: TouchEvent) => { y0 = e.touches[0]?.clientY || 0; }, te = (e: TouchEvent) => { const d = y0 - (e.changedTouches[0]?.clientY || 0); if (Math.abs(d) > 40) go(d > 0 ? 1 : -1); };
    addEventListener("wheel", wheel, { passive: false }); addEventListener("keydown", key); addEventListener("touchstart", ts, { passive: true }); addEventListener("touchend", te);
    return () => { removeEventListener("wheel", wheel); removeEventListener("keydown", key); removeEventListener("touchstart", ts); removeEventListener("touchend", te); };
  }, [focusOn, finished, deckEdit, deckN]);
  const keyOf = (i: number) => (focusOn && i < 26 ? <kbd className="diy-key" aria-hidden>{String.fromCharCode(65 + i)}</kbd> : null);
  // Background "Dynamic animated background (exploded website)": the page comes together behind the chat as they answer.
  const xbg = (() => { const b = readDesignSettings().bg; return isExploded(b) ? b! : null; })();
  const readyBody = (
              <section className="flex flex-col gap-4" aria-live="polite">
                <div className="flex flex-col gap-2">
                  <h2 className="font-display text-xl font-extrabold tracking-tight">{word("readyTitle")}</h2>
                  <p className="text-sm leading-relaxed text-ink-300">{design ? <>A <b className="text-ink-100">{TEMPLATES[design.kind].name}</b> in the <b className="text-ink-100">{design.themeName}</b> look (theme ID <b className="font-mono text-ink-100">{themeCode({ id: design.themeId })}</b>). </> : ""}{word("readyText")}</p>
                </div>
                <div className="grid gap-2 sm:flex sm:flex-wrap">
                  <button type="button" className="btn btn-pri justify-center" onClick={() => setShowPreview(true)}>{word("viewBtn")}</button>
                  <button type="button" className="btn justify-center" onClick={(e) => openConnect(e.currentTarget.getBoundingClientRect())}>{sent ? "Request sent ✓" : word("connectBtn")}</button>
                  <button type="button" className="btn btn-ghost justify-center" onClick={restart}>{word("anotherBtn")}</button>
                </div>
                <p className="text-xs text-ink-500">{word("footnote")}</p>
              </section>
  );
  const answerArea = cur ? (
            <>
              {!chatStarted ? <>{chips(cur)}
                <div className="flex items-center gap-3 text-[11px] uppercase tracking-wide text-ink-500"><span className="h-px flex-1 bg-ink-800" />{word("typeOwn")}<span className="h-px flex-1 bg-ink-800" /></div>{bar}</> : cur.id === "how" ? <>
                {/* After the kind of website: a file or a link fills the answers, or the person types them. */}
                <section aria-label="Start from a file or a link" className="mx-auto flex w-full max-w-5xl flex-col gap-3 rounded-2xl border border-dashed border-ink-700 bg-ink-900/40 p-4"
                  onDragOver={(e) => { e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) fromFile(f); }}>
                  <div>
                    <p className="text-[15px] font-bold text-ink-100">Already have your details? Upload them and skip the questions.</p>
                    <p className="mt-0.5 text-[13px] text-ink-400 max-sm:hidden">Choose a {DOC_KINDS} file (up to {DOC_MAX_MB} MB), or paste your current website's link. We read it in whatever order it is written (your details, hours, and your products, dishes or services with their descriptions, prices and pictures), and fill it all in. You then choose your type and look, and your preview opens. The file is read on your device.</p>
                    {/* The details sheets for this kind of website (the owner's own, or the Studio's), and the owner's help line. */}
                    <p data-tour="diy-sheets" className="mt-2 text-[13px] text-ink-300">{readDesignSettings().refs?.[(a.kind || "business") as Kind]?.note || REF_NOTE}{" "}
                      {REF_EXT.map((k2, i2) => <span key={k2}>{i2 ? " · " : ""}<button type="button" className="font-semibold text-brand-400 underline-offset-2 hover:underline" onClick={() => void getSheet(k2)}>{REF_NAME[k2]}</button></span>)}</p>
                  </div>
                  <div className="flex flex-wrap items-stretch gap-2">
                    <input ref={qpick} type="file" accept={DOC_ACCEPT} className="sr-only" aria-label="Upload a file with your details" onChange={(e) => { fromFile(e.target.files?.[0]); e.target.value = ""; }} />
                    <button type="button" data-tour="diy-upload" className="btn btn-pri" disabled={reading} onClick={() => qpick.current?.click()}>{reading ? "Reading…" : "Upload a file"}</button>
                    <div data-tour="diy-link" className="diy-field diy-join flex min-w-[16rem] flex-1 items-stretch rounded-xl border border-ink-700 bg-ink-900 focus-within:border-brand-400">
                      <input className="input min-w-0 flex-1" inputMode="url" aria-label="Your website link" placeholder="or paste your website link, e.g. www.mybusiness.com" disabled={reading} value={qlink} onChange={(e) => setQlink(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); fromLink(); } }} />
                      <button type="button" className="btn btn-pri shrink-0 px-5" disabled={reading || !qlink.trim()} onClick={() => fromLink()}>Read my site</button>
                    </div>
                  </div>
                  {linkNote === "linkedin" && <div role="status" className="flex flex-col gap-2 rounded-xl border border-brand-400/40 bg-brand-500/10 px-4 py-3 text-[13.5px] text-ink-200">
                    <p className="m-0"><b className="text-ink-100">LinkedIn doesn't let other websites read profiles.</b> We've kept your link for our team. To fill your portfolio from it now, save your profile as a PDF and upload it:</p>
                    <ol className="m-0 flex list-decimal flex-col gap-0.5 pl-5 text-[13px] text-ink-300">
                      <li>On LinkedIn, open your profile.</li>
                      <li>Press <b className="text-ink-100">Resources</b> (or <b className="text-ink-100">More</b>) under your name, then <b className="text-ink-100">Save to PDF</b>.</li>
                      <li>Upload that PDF here, and we fill in your details from it.</li>
                    </ol>
                    <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-pri btn-sm" disabled={reading} onClick={() => qpick.current?.click()}>Upload the PDF</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => setLinkNote("")}>Close</button></div>
                  </div>}
                  {docErr && <p role="alert" className="rounded-xl border border-red-400/40 bg-red-500/10 px-3 py-2 text-[13px] text-red-200">{docErr}</p>}
                </section>
                <div className="flex items-center gap-3 text-[11px] uppercase tracking-wide text-ink-500"><span className="h-px flex-1 bg-ink-800" />or<span className="h-px flex-1 bg-ink-800" /></div>
                <button type="button" data-tour="diy-manual" className="diy-chip card mx-auto w-full max-w-5xl rounded-2xl px-4 py-3 text-left transition hover:border-brand-400 hover:bg-ink-800" disabled={reading} onClick={() => answer(cur, "type")}><b className="text-[14.5px] text-ink-100">Enter manually</b><span className="block text-[12.5px] leading-snug text-ink-400">Answer a few short questions instead.</span></button>{cardBar}</> : <>{(cur.type === "choice" || cur.type === "many") && chips(cur)}{cardBar}</>}
            </>
  ) : null;
  // While the text is being written: the page behind the progress card is blurred and can't be used (no clicks, typing or
  // Tab), so nothing is changed halfway through.
  const pageEl = useRef<HTMLDivElement>(null), busyWriting = finished && writing;
  useEffect(() => { const el = pageEl.current; if (!el) return; if (busyWriting) { el.setAttribute("inert", ""); el.setAttribute("aria-busy", "true"); (document.activeElement as HTMLElement | null)?.blur?.(); } else { el.removeAttribute("inert"); el.removeAttribute("aria-busy"); } }, [busyWriting]);
  return (
    <div ref={pageEl} data-sec="diy" className="diy-page flex min-h-screen flex-col bg-ink-950 text-ink-100" style={readDesignSettings().bg?.on ? undefined : chatBg}>
      {xbg && <ExplodedBg a={a} p={total ? answered.length / total : 0} done={finished} strength={xbg.kind === "anim" && xbg.anim !== "exploded" ? 90 : xbg.animStrength || 90} shade={xbg.shade === "light" ? "light" : ""} dim={xbg.dim || 0} over={!!underExploded(xbg).kind} />}
      <DevtoolsGuard /><LoadVeil title="Loading DIY Studio" steps={["Loading the designer", "Reading the Studio's settings"]} done={(fontsOk ? 1 : 0) + (hostDone ? 1 : 0)} />
      <header className={`sticky top-0 z-20 flex w-full items-center gap-3 border-b border-ink-800 bg-ink-950/90 px-4 py-3 backdrop-blur sm:px-6 ${showSteps ? "diy-hs" : ""}`}>
        <div className="flex min-w-0 items-center gap-3">
          {/* The Studio's name is a link only for someone signed in: it goes to their projects. */}
          {studio
            ? <a href="#/" className="flex min-w-0 items-center gap-2 font-extrabold"><DiyMark /><span className="truncate max-sm:hidden">{diyName()}</span></a>
            : <span className="flex min-w-0 items-center gap-2 font-extrabold"><DiyMark /><span className="truncate max-sm:hidden">{diyName()}</span></span>}
          <span className="text-ink-600 max-sm:hidden" aria-hidden>|</span><span className="truncate font-semibold text-ink-300 max-sm:hidden">{readDesignSettings().ui?.tag || "DIY your web"}</span>
        </div>
        {showSteps && <DiySteps a={a} cur={cur} finished={finished} />}
        <span className="diy-hr ml-auto flex shrink-0 items-center gap-2 max-sm:gap-1 max-sm:[&_.btn]:px-2">
          {cur && chatStarted && !needMail && !focusOn && <span data-tour="diy-progress" className="mr-1 text-xs tabular-nums text-ink-500 max-[420px]:hidden" aria-label={`Step ${Math.min(answered.length + 1, total)} of ${total}`}>{Math.min(answered.length + 1, total)} / {total}</span>}
          {design && a.name && <button type="button" className="btn btn-sm" disabled={editingNow || updating} title={editingNow ? "Finish changing your answer first." : updating ? "Your preview is being updated." : undefined} onClick={() => setShowPreview(true)}>{word("previewBtn")}</button>}
          {chatStarted && <button type="button" className="btn btn-ghost btn-sm" onClick={restart}>{word("restartBtn")}</button>}
          {<a className="btn btn-ghost btn-sm" href={TRACK_HASH} title="Already sent us a design? See where it has got to.">Track my web</a>}
          {helpOn() && <button type="button" data-tour="diy-help" className="btn btn-ghost btn-sm gap-1" aria-label="Help" onClick={() => setHelp(true)}><HelpIcon /><span className="max-sm:hidden">Help</span></button>}
        </span>
        <div className="absolute inset-x-0 bottom-0 h-0.5 bg-ink-900" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={answered.length}><div className="h-full bg-brand-500 transition-all duration-500" style={{ width: `${chatStarted && !needMail ? Math.round((answered.length / total) * 100) : 0}%` }} /></div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-3 pb-4 sm:px-6">
        {focusFlow && needMail && (
          <section className="diy-focus" aria-label="Your email">
            <div className="diy-fq-top"><div className="diy-ring text-brand-500" aria-hidden style={{ ["--p" as any]: 0 }}><span>0%</span></div></div>
            <div className="diy-fq">
              <p className="m-0 text-[15px] leading-relaxed text-ink-200">{readDesignSettings().words?.welcome ? word("welcome", brand.name) : <><b className="text-ink-100">Welcome 👋</b> Answer a few quick questions and your website takes shape as you go.</>}</p>
              <p className="diy-fq-kick text-brand-400">Before we start</p>
              <h1 className="diy-fq-q" aria-live="polite">{mailChat.title}</h1>
              <p className="diy-fq-help text-ink-200">{mailChat.help}</p>
              <div className="diy-fq-ans flex flex-col gap-4">{mailChat.composer}</div>
              <p className="diy-fq-hint text-ink-500">{mailChat.busy || <>Press <b>Enter ↵</b> to go on</>}</p>
            </div>
          </section>
        )}
        {focusOn && finished && (() => {
          const cards = [...answered.map((x) => ({ x })), { x: null as Step | null }];
          return (
            <section className="diy-focus diy-deck" aria-label="Your answers">
              <div className="diy-fq-top">
                <span className="text-[13px] font-semibold text-ink-400">{deckI < deckN - 1 ? `Answer ${deckI + 1} of ${answered.length}` : "All done"}</span>
                {deckI < deckN - 1 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setDeckEdit(null); setDeckAt(deckN - 1); }}>Go to the end ↓</button>}
                <div className="diy-ring text-brand-500" aria-hidden style={{ ["--p" as any]: 100 }}><span>100%</span></div>
              </div>
              <div className="diy-deck-stage">
                {cards.map((c, i) => {
                  const d = i - deckI; if (d > 1 || d < -3) return null;
                  const st: React.CSSProperties = d === 0 ? {} : d > 0 ? { transform: "translateY(110%) scale(.96)", opacity: 0, pointerEvents: "none" } : { transform: `translateY(${d * 22}px) scale(${1 + d * 0.05})`, opacity: 1 + d * 0.22, pointerEvents: "none", filter: "saturate(.7)" };
                  return (
                    <article key={c.x ? c.x.id : "ready"} className="diy-deck-card" aria-hidden={d !== 0} style={{ ...st, zIndex: 10 + i }}>
                      {c.x ? <>
                        <p className="diy-fq-kick text-brand-400">{i + 1} → {STEP_LABEL[c.x.id] || "Answer"}</p>
                        <h2 className="m-0 text-[clamp(20px,2.4vw,28px)] font-extrabold leading-snug tracking-tight">{c.x.ask(a)}</h2>
                        {deckEdit === c.x.id && c.x.type !== "file"
                          ? <div className="diy-fq-ans"><AnswerEdit s={c.x} a={a} onSave={(id, v) => { saveAnswer(id, v); setDeckEdit(null); setJustEdited(id); }} onCancel={() => setDeckEdit(null)} /></div>
                          : <p className="m-0 whitespace-pre-line text-[18px] leading-relaxed text-ink-100">{a[c.x.id] ? sayAnswer(c.x, a) : <i className="text-ink-500">Skipped</i>}</p>}
                        {deckEdit !== c.x.id && <div><button type="button" className="btn btn-sm" disabled={updating} onClick={() => (c.x!.type === "file" ? rewind(c.x!.id) : setDeckEdit(c.x!.id))}>✎ Change this answer</button></div>}
                        {justEdited === c.x.id && updating && <div className="max-w-sm"><WaitPct label="Updating your preview" secs={6} /></div>}
                      </> : <>
                        {ready && readyBody}
                      </>}
                    </article>
                  );
                })}
              </div>
              <p className="diy-fq-hint text-center text-ink-500">Scroll, swipe or use ↑ ↓ to look through your answers</p>
            </section>
          );
        })()}
        {focusOn && cur && (() => {
          const live = STEPS.filter((x) => (x.when ? x.when(a) : true)), num = (x: Step) => live.indexOf(x) + 1, pct = total ? Math.round((answered.length / total) * 100) : 0;
          const pv = prevOf(back);
          return (
            <section className="diy-focus" aria-label="Question">
              <div className="diy-fq-top">
                <button type="button" className="btn btn-ghost btn-sm" disabled={!pv} onClick={() => setBack(pv)}>↑ Back</button>
                {back && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setBack(null)}>Return to question {num(cur)} ↓</button>}
                <div data-tour="diy-progress" className="diy-ring text-brand-500" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} style={{ ["--p" as any]: pct }}><span>{pct}%</span></div>
              </div>
              <div key={back || cur.id} className="diy-fq">
                {backStep ? <>
                  <p className="diy-fq-kick text-brand-400">{num(backStep)} → {STEP_LABEL[backStep.id] || "Your answer"} · reviewing</p>
                  <h1 className="diy-fq-q">{backStep.ask(a)}</h1>
                  {backStep.type === "file"
                    ? <div className="flex flex-col items-start gap-3"><p className="text-[16px] text-ink-300">Your answer: <b className="text-ink-100">{a[backStep.id] ? sayAnswer(backStep, a) : "Skipped"}</b></p>
                      <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-pri" onClick={() => setBack(nextOf(backStep.id))}>Keep it ↓</button><button type="button" className="btn" onClick={() => rewind(backStep.id)}>Change it (the answers after it are asked again)</button></div></div>
                    : <div className="diy-fq-ans"><AnswerEdit s={backStep} a={a} onSave={(id, v) => { saveAnswer(id, v); setBack(nextOf(id)); }} onCancel={() => setBack(nextOf(backStep.id))} /></div>}
                </> : <>
                  {!chatStarted && <p className="m-0 text-[15px] leading-relaxed text-ink-200">{readDesignSettings().words?.welcome ? word("welcome", brand.name) : <><b className="text-ink-100">Welcome 👋</b> Answer a few quick questions and your website takes shape as you go.</>}</p>}
                  <p className="diy-fq-kick text-brand-400">{num(cur)} → {STEP_LABEL[cur.id] || "Question"}</p>
                  <h1 className="diy-fq-q" aria-live="polite">{cur.ask(a)}</h1>
                  {cur.help && cur.help(a) && <p className="diy-fq-help text-ink-200">{cur.help(a)}</p>}
                  {reading && <p className="inline-flex items-center gap-2 text-sm text-ink-300"><Spinner />Reading it…</p>}
                  <div className="diy-fq-ans flex flex-col gap-4">{answerArea}</div>
                  <p className="diy-fq-hint text-ink-500">{(cur.type === "choice" || cur.type === "many") && cur.id !== "how" ? <>Press a letter key, or tap your answer</> : cur.type === "text" && !cur.input ? <>Press <b>Enter ↵</b> to go on</> : null}</p>
                </>}
              </div>
            </section>
          );
        })()}
        <div role="log" aria-label="Conversation" className={`diy-col mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 pb-8 pt-8 ${(focusOn && (cur || finished)) || (focusFlow && needMail) ? "hidden" : ""}`}>
          <ChatBot><p className="m-0 text-[15px] leading-relaxed">{readDesignSettings().words?.welcome ? word("welcome", brand.name) : <><b>Welcome 👋</b> I'm the {readDesignSettings().ui?.name || brand.name} design assistant. Answer a few quick questions and your website takes shape as we go. It's only a preview.</>}</p></ChatBot>
          {needMail && mailChat.thread}
          {!needMail && !chatStarted && cur && <ChatBot stack><section aria-live="polite"><h2 className="m-0 text-[15px] font-semibold leading-snug">{cur.ask(a)}</h2>{cur.help && cur.help(a) && <p className="mb-0 mt-1 text-[13px] leading-relaxed text-ink-400">{cur.help(a)}</p>}</section></ChatBot>}
          {!needMail && chatStarted && shown.map((s) => (
            <div key={s.id} id={"answer-" + s.id} className="flex flex-col gap-4">
              <ChatBot><p className="m-0 text-[14px] leading-snug text-ink-200">{s.ask(a)}</p></ChatBot>
              {editId === s.id
                ? <div className="chat-in pl-[42px]"><AnswerEdit s={s} a={a} onSave={saveAnswer} onCancel={() => setEditId(null)} /></div>
                : <ChatYou {...(s.id === "kind" && a.how === "file" && a.doc ? { locked: "Set by the file you uploaded. To make another kind of website, press Start again." } : { onEdit: () => startEdit(s) })} label={STEP_LABEL[s.id] || s.id}>{a[s.id] ? sayAnswer(s, a).replace(/\s*\(from your document\)$/, "") : <i className="opacity-80">Skipped</i>}</ChatYou>}
            </div>
          ))}
          {!needMail && chatStarted && cur && <ChatBot><section aria-live="polite"><h2 className="m-0 text-[15px] font-semibold leading-snug">{cur.ask(a)}</h2>{cur.help && cur.help(a) && <p className="mb-0 mt-1 text-[13px] leading-relaxed text-ink-400">{cur.help(a)}</p>}{reading && <p className="mb-0 mt-2 inline-flex items-center gap-2 text-sm text-ink-300"><Spinner />Reading it…</p>}</section></ChatBot>}
          {ready && <ChatBot>{readyBody}</ChatBot>}
          <div ref={endRef} />
        </div>
        {!needMail && cur && !focusOn && (
          <div data-tour="diy-answer" className="sticky bottom-0 -mx-3 border-t border-ink-800 bg-ink-950/95 px-3 pb-4 pt-4 backdrop-blur sm:-mx-6 sm:px-6">
            {/* The list scrolls when it is long; the room around it (taken back with negative margins) keeps the cards' shadows from being cut off square at its edges. */}
            <div className="diy-col mx-auto max-w-5xl"><div className="-mx-6 -my-4 flex max-h-[calc(62vh+2rem)] flex-col gap-4 overflow-y-auto px-6 py-4">
              {answerArea}
            </div></div>
          </div>
        )}
        {needMail && !focusFlow && <div className="sticky bottom-0 -mx-3 border-t border-ink-800 bg-ink-950/95 px-3 pb-4 pt-4 backdrop-blur sm:-mx-6 sm:px-6"><div className="diy-col mx-auto max-w-5xl">{mailChat.composer}</div></div>}
        <div ref={dockRef} aria-hidden />
      </main>
      <StudioPageLinksHere where="design" />

      {help && !showPreview && <MiniTour label="Help" steps={CHAT_HELP} onEnd={() => setHelp(false)} />}
      {howHelp && !help && !showPreview && <MiniTour label="Help" steps={HOW_HELP} onEnd={() => { setHowHelp(false); try { localStorage.setItem(HOW_SEEN, "1"); } catch { /* private mode */ } }} />}
      {showPreview && design && <PreviewPopup design={design} ver={ver} a={a} build={(id) => buildDesign({ ...a, theme: id }, copy, files)} onClose={() => setShowPreview(false)} onEditLink={(id) => { setShowPreview(false); if (cur && id === cur.id && !(id in a)) { /* the question being asked now: answer it in the box above, nothing is filled in or skipped */ window.scrollTo({ top: 0, behavior: "smooth" }); setTimeout(() => field.current?.focus(), 150); return; } if (!(id in a)) setA((o) => ({ ...o, [id]: "" })); const st = STEPS.find((x) => x.id === id); setTimeout(() => { if (st) startEdit(st); }, 60); }} onEdit={() => { setShowPreview(false); setTimeout(() => endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" }), 80); }} onConnect={openConnect} done={ready} onTweak={ready ? tweak : undefined} />}
      {warn && (
        <div role="alertdialog" aria-modal="true" aria-label="Developer tools detected" className="fixed inset-0 z-[100] grid place-items-center bg-black/85 p-4">
          <div className="card flex w-full max-w-md flex-col gap-3 p-6">
            <h2 className="font-display text-2xl font-extrabold text-amber-200">Developer tools detected</h2>
            <p className="text-sm text-ink-200">This page doesn't allow developer tools while you design. To protect the design and its data, everything has been reset. Please close developer tools and start again.</p>
            <button type="button" className="btn btn-pri self-start" autoFocus onClick={() => setWarn(false)}>OK, start again</button>
          </div>
        </div>
      )}
      {connect && <ConnectPopup member={!!studio} from={connectFrom} pass={pass} draft={savedId} a={a} design={design} copy={copy} files={files} host={host} sent={sent} onSent={() => { setSent(true); if (!studio) diyStep("sent"); }} onClose={() => setConnect(false)} />}
      {busyWriting && createPortal(<div className="fixed inset-0 z-[95] grid place-items-center bg-ink-950/40 p-4 backdrop-blur-md" aria-live="polite">
        <WaitPct card label={word("writing")} />
      </div>, document.body)}
    </div>
  );
}

/** An answer changed in place in the chat: the same question, its choices or box, Save and Cancel. */
function AnswerEdit({ s, a, onSave, onCancel }: { s: Step; a: Answers; onSave: (id: string, v: string) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(a[s.id] || ""), [pick, setPick] = useState<string[]>((a[s.id] || "").split(",").filter(Boolean));
  const opts = s.options?.(a) || [], req = (x: Step) => !(typeof x.optional === "function" ? x.optional(a) : x.optional);
  const save = (x: Step, v: string) => onSave(x.id, v.trim());
  const setEdit = (_: null) => onCancel();
  return (
                <div className="flex flex-col gap-2 rounded-2xl border border-brand-400/60 bg-ink-900 p-4 shadow-sm">
                  {s.type === "choice" && <div className="flex flex-wrap gap-2" role="radiogroup">{opts.map((o) => <button key={o.v} type="button" role="radio" aria-checked={a[s.id] === o.v} onClick={() => save(s, o.v)} className={`diy-chip rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${a[s.id] === o.v ? "border-brand-400 bg-brand-500/15 text-ink-100" : "border-ink-700 text-ink-300 hover:border-brand-400"}`}>{o.label}</button>)}</div>}
                  {s.type === "many" && <><div className="flex flex-wrap gap-2" role="group">{opts.map((o) => { const sel = pick.includes(o.v); return <button key={o.v} type="button" aria-pressed={sel} onClick={() => setPick((m) => (sel ? m.filter((x) => x !== o.v) : [...m, o.v]))} className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${sel ? "border-brand-400 bg-brand-500/15 text-ink-100" : "border-ink-700 text-ink-300 hover:border-brand-400"}`}>{o.label}</button>; })}</div>
                    <div className="flex gap-2"><button type="button" className="btn btn-pri btn-sm" disabled={!pick.length && req(s)} onClick={() => save(s, pick.join(","))}>Save</button><button type="button" className="btn btn-sm" onClick={() => setEdit(null)}>Cancel</button></div></>}
                  {(s.type === "text" || s.type === "long") && <>
                    {s.type === "long" ? <textarea autoFocus rows={4} className="input text-[14px]" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={s.ph?.(a) || ""} />
                      : s.input === "time" ? <TimeField small autoFocus value={draft} onChange={setDraft} label={s.ask(a)} />
                      : s.input === "date" ? <DateField small autoFocus value={draft} onChange={setDraft} label={s.ask(a)} />
                      : <input autoFocus className="input h-10 py-0 text-[14px]" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (draft.trim() || !req(s))) save(s, draft); }} placeholder={s.ph?.(a) || ""} />}
                    {s.type === "long" && <p className="text-xs text-ink-500">One item per line.</p>}
                    <div className="flex gap-2"><button type="button" className="btn btn-pri btn-sm" disabled={!draft.trim() && req(s)} onClick={() => save(s, draft)}>Save</button><button type="button" className="btn btn-sm" onClick={() => setEdit(null)}>Cancel</button></div></>}
                </div>
  );
}

/** The preview, over the whole screen. */
/** The answers whose words show on the page, so hovering them can offer a pencil that opens the answer. */
const answerHints = (a: Answers, logo = ""): { id: string; text?: string; img?: string }[] => {
  const out: { id: string; text?: string; img?: string }[] = [];
  if (logo && a.logo) out.push({ id: "logo", img: logo });
  for (const id of ["name", "about", "city", "phone", "email", "address", "hours", "social"]) if ((a[id] || "").trim()) out.push({ id, text: a[id].trim() });
  if ((a.story || "").trim()) out.push({ id: "story", text: a.story.trim().slice(0, 90) });
  for (const id of ["items", "usp", "work"]) for (const l of (a[id] || "").split("\n")) { const t = l.split(/\s*(?::|\s[-–—]\s)/)[0].trim(); if (t.length >= 3) out.push({ id, text: t }); }
  return out;
};
const PREVIEW_CSS = `
.pv-side{position:absolute;top:50%;z-index:6;display:grid;place-items:center;width:58px;height:58px;border-radius:999px;color:#fff;background:rgba(15,18,30,.42);border:1px solid rgba(255,255,255,.28);box-shadow:0 10px 30px -8px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.25);backdrop-filter:blur(10px) saturate(1.4);-webkit-backdrop-filter:blur(10px) saturate(1.4);transform:translateY(-50%);transition:transform .25s cubic-bezier(.2,.8,.2,1),background .25s,box-shadow .25s,opacity .2s;cursor:pointer}
.pv-side::before{content:"";position:absolute;inset:-6px;border-radius:inherit;border:1.5px solid rgba(255,255,255,.35);opacity:0;animation:pvRing 2.6s ease-out infinite}
.pv-side svg{transition:transform .25s}
.pv-side.l{left:clamp(10px,4vw,56px)} .pv-side.r{right:clamp(10px,4vw,56px)}
.pv-side.l svg{animation:pvNudgeL 2.6s ease-in-out infinite} .pv-side.r svg{animation:pvNudgeR 2.6s ease-in-out infinite}
.pv-side:hover,.pv-side:focus-visible{background:rgb(var(--brand-500,91 124 255)/.92);transform:translateY(-50%) scale(1.1);box-shadow:0 14px 36px -8px rgba(0,0,0,.6),0 0 0 4px rgba(255,255,255,.16)}
.pv-side:focus-visible{outline:2px solid #fff;outline-offset:3px}
.pv-side:active{transform:translateY(-50%) scale(.96)}
.pv-side:disabled{opacity:0;pointer-events:none}
.pv-step{transition:transform .2s,background .2s}
.pv-step.l:not(:disabled){animation:pvNudgeL 2.6s ease-in-out infinite} .pv-step.r:not(:disabled){animation:pvNudgeR 2.6s ease-in-out infinite}
.pv-step:not(:disabled):hover{transform:scale(1.12);animation:none}
@keyframes pvNudgeL{0%,70%,100%{transform:translateX(0)}80%{transform:translateX(-4px)}90%{transform:translateX(1px)}}
@keyframes pvNudgeR{0%,70%,100%{transform:translateX(0)}80%{transform:translateX(4px)}90%{transform:translateX(-1px)}}
@keyframes pvRing{0%{opacity:.55;transform:scale(.92)}70%,100%{opacity:0;transform:scale(1.25)}}
.pv-cta-wrap{position:absolute;bottom:1.5rem;left:50%;z-index:5;transform:translateX(-50%)}
.pv-cta-wrap .pv-cta{position:relative;z-index:1}
.pv-glow{position:absolute;z-index:0;inset:-36px -72px;pointer-events:none}
.pv-glow::before{content:"";position:absolute;inset:0;border-radius:999px;background:radial-gradient(closest-side,rgba(255,196,60,1),rgba(255,184,40,.65) 55%,rgba(255,176,30,0) 100%);filter:blur(16px);animation:pvGlow 2.8s ease-in-out infinite}
.pv-glow i{position:absolute;width:5px;height:5px;border-radius:999px;background:#ffe7a3;box-shadow:0 0 8px 2px rgba(255,210,110,.9);opacity:0;animation:pvSpark 3.2s ease-in-out infinite}
@keyframes pvGlow{0%,100%{opacity:.55;transform:scale(.94)}50%{opacity:1;transform:scale(1.06)}}
@keyframes pvSpark{0%,100%{opacity:0;transform:translateY(4px) scale(.4)}40%{opacity:1;transform:translateY(-6px) scale(1)}70%{opacity:0;transform:translateY(-14px) scale(.5)}}
@media (max-width:767px){.pv-side{width:42px;height:42px}.pv-side svg{width:20px;height:20px}.pv-side.l{left:6px}.pv-side.r{right:6px}.pv-cta-wrap{bottom:.9rem}.pv-cta-wrap .pv-cta{padding:.6rem 1.4rem!important;font-size:.92rem!important}.pv-glow{inset:-22px -40px}}
@media (prefers-reduced-motion:reduce){.pv-side::before,.pv-side svg,.pv-step,.pv-glow::before,.pv-glow i{animation:none!important}}
`;
const Chevron = ({ left }: { left?: boolean }) => <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={left ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} /></svg>;
/** "Connect with Picaffectz": a light golden glow that breathes behind it, with a few sparks rising (nothing drawn over the button). */
const CtaGlow = () => <span className="pv-glow" aria-hidden>{[[8, 30, 0], [22, 8, 0.6], [50, 2, 1.3], [78, 10, 0.3], [92, 34, 1.8], [64, 88, 2.2], [30, 92, 1]].map(([x, y, d], k) => <i key={k} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s` }} />)}</span>;

export function PreviewPopup({ design, ver, a, onClose, onEdit, onEditLink, onConnect, done, onTweak, build }: { design: Design; ver: number; a: Answers; onClose: () => void; onEdit?: () => void; onEditLink?: (id: string) => void; onConnect?: (from?: DOMRect) => void; done: boolean; onTweak?: (p: Answers) => void; /** The same website in another theme (builds the cards of the carousel). */ build?: (themeId: string) => Promise<Design | null> }) {
  const hints = useMemo(() => answerHints(a, design.content?.brand?.logo?.url || ""), [a, design]);
  // Finished: the whole preview is a carousel of the themes that suit the website (the one in use first, at the left); each card is the person's own site in that theme.
  const flow = !!(done && onTweak && build);
  // A phone can't hold several live websites at once (its browser gives up and reloads the page): there only the card in focus is live; its neighbours are light colour cards.
  const lite = useMemo(() => { try { return matchMedia("(max-width: 767px), (pointer: coarse)").matches; } catch { return false; } }, []);
  // A phone's screen: the site is shown at phone size, the cards take nearly the whole width.
  const small = useMemo(() => { try { return matchMedia("(max-width: 767px)").matches; } catch { return false; } }, []);
  const first = useRef(design.themeId);
  const akey = JSON.stringify({ ...a, theme: "" });
  const list = useMemo<Theme[]>(() => {
    if (!flow) return [];
    const l = relatedThemes(a), i = l.findIndex((t) => t.id === first.current);
    if (i > 0) return [l[i], ...l.slice(0, i), ...l.slice(i + 1)];
    if (i < 0) { const cur = themeOf(design.kind as LookKind, first.current); if (cur) return [cur, ...l]; }
    return l;
  }, [flow, akey]);
  const [at, setAt] = useState(0);
  const [built, setBuilt] = useState<Record<string, Design>>({});
  const seen = useRef(new Set<string>());
  useEffect(() => { if (!a.theme) { const i = list.findIndex((t) => t.id === design.themeId); if (i >= 0) setAt(i); } }, [a.theme]);
  useEffect(() => {
    if (!flow || !build) return;
    for (const d of lite ? [0] : [0, 1, -1]) {
      const t = list[at + d], key = t ? akey + t.id : ""; if (!t || seen.current.has(key)) continue;
      seen.current.add(key);
      build(t.id).then((x) => { if (x) setBuilt((b) => ({ ...b, [key]: x })); else seen.current.delete(key); }).catch(() => seen.current.delete(key));
    }
  }, [flow, at, akey, list]);
  // On a phone the old live page is let go before the next one starts, so two never sit in memory together.
  const [settled, setSettled] = useState(true);
  useEffect(() => { if (!lite) return; setSettled(false); const t = setTimeout(() => setSettled(true), 350); return () => clearTimeout(t); }, [at, lite]);
  const go = (n: number) => { const i = Math.max(0, Math.min(list.length - 1, n)); if (i === at || !list[i]) return; setAt(i); onTweak?.({ theme: list[i].id }); };
  useEffect(() => {
    if (!flow) return;
    const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement)?.closest?.("input,textarea,select")) return; if (e.key === "ArrowRight") go(at + 1); else if (e.key === "ArrowLeft") go(at - 1); };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [flow, at, list]);
  // The preview's help: by itself every time the finished preview opens (when help is on), and from its Help button.
  const [help, setHelp] = useState(false);
  useEffect(() => { if (!done || !helpOn()) return; const t = setTimeout(() => setHelp(true), 1500); return () => clearTimeout(t); }, [done]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    addEventListener("keydown", k); const o = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { removeEventListener("keydown", k); document.body.style.overflow = o; };
  }, []);
  return (
    <div role="dialog" aria-modal="true" aria-label="Your website preview" className="fixed inset-0 z-[70] flex flex-col bg-ink-950">
      <style>{PREVIEW_CSS}</style>
      {done && <NoticeBar />}
      <div className="flex items-center gap-2 border-b border-ink-700 bg-ink-900 px-3 py-2 sm:px-4">
        <b className="min-w-0 truncate text-sm">{a.name || "Your website"}</b>
        <span className="chip shrink-0 border-amber-400/50 text-amber-200 max-sm:hidden">{done ? "Preview · not published" : "Preview so far"}</span>
        <span className="ml-auto flex shrink-0 items-center gap-2">
          {onTweak && readDesignSettings().pick !== false && <SitePalette a={a} design={design} onTweak={onTweak} />}
          {onEdit && <button type="button" data-tour="diy-edit" className="btn btn-sm" onClick={onEdit}>Edit answers</button>}
          <button type="button" className="btn btn-sm" onClick={onClose} autoFocus>{done ? "Close" : "Back"}</button>
          {helpOn() && <button type="button" data-tour="diy-help" className="btn btn-ghost btn-sm gap-1" onClick={() => setHelp(true)}><HelpIcon /><span className="max-sm:hidden">Help</span></button>}
        </span>
      </div>
      <div className="relative flex min-h-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {flow && list.length > 1 ? (<>
            <div className="relative min-h-0 flex-1 overflow-hidden" role="group" aria-roledescription="carousel" aria-label="Themes that suit your website">
              {list.map((t, i) => {
                const d = i - at; if (Math.abs(d) > 1) return null;
                const dd = built[akey + t.id] || (t.id === design.themeId ? design : null);
                return (
                  <div key={t.id} role="group" aria-roledescription="slide" aria-label={`${t.name}, ${i + 1} of ${list.length}`} className="absolute bottom-2 top-2 flex flex-col overflow-hidden rounded-2xl border border-ink-600 bg-ink-950 shadow-2xl transition-all duration-300 ease-out"
                    style={{ left: "50%", width: small ? "92%" : "min(78%, 1180px)", transform: `translateX(calc(-50% + ${d * (small ? 100 : 42)}%)) scale(${d ? 0.86 : 1})`, zIndex: d ? 1 : 2, filter: d ? "brightness(.6)" : undefined }}>
                    {d !== 0 && lite ? <div className="flex min-h-0 flex-1 flex-col gap-3 p-4" style={{ background: t.colors.bg, color: t.colors.text }} aria-hidden><span className="h-3 w-1/3 rounded-full" style={{ background: t.colors.c1 }} /><span className="h-6 w-4/5 rounded-full" style={{ background: t.colors.text }} /><span className="h-6 w-3/5 rounded-full" style={{ background: t.colors.text }} /><span className="mt-2 h-8 w-28 rounded-full" style={{ background: t.colors.c1 }} /><b className="mt-auto text-sm">{t.name}</b></div> : dd && settled ? <Preview key={t.id} lite={lite} startDevice={small ? "phone" : "desktop"} tpl={TEMPLATES[design.kind]} base={`templates/${design.kind}/`} content={dd.content} version={ver} assets={{}} editable={false} hidePages onEditLink={d ? undefined : onEditLink} hints={hints} /> : <div className="grid min-h-0 flex-1 place-items-center"><Spinner /></div>}
                    {d !== 0 && <button type="button" aria-label={`Show ${t.name}`} className="absolute inset-0 z-10 cursor-pointer" onClick={() => go(i)} />}
                  </div>
                );
              })}
              <button type="button" className="pv-side l" aria-label="Previous design" title="Previous design" disabled={at === 0} onClick={() => go(at - 1)}><Chevron left /></button>
              <button type="button" className="pv-side r" aria-label="Next design" title="Next design" disabled={at >= list.length - 1} onClick={() => go(at + 1)}><Chevron /></button>
              {onConnect && <span className="pv-cta-wrap"><CtaGlow /><button type="button" data-tour="diy-connect" onClick={(e) => onConnect(e.currentTarget.getBoundingClientRect())} className="pv-cta btn btn-pri whitespace-nowrap rounded-full px-10 py-4 text-base font-extrabold shadow-2xl shadow-black/50 ring-4 ring-brand-400/25">{word("connectBtn")}</button></span>}
            </div>
            <div data-tour="diy-themes" className="flex flex-none items-center justify-center gap-3 border-t border-ink-700 bg-ink-900 px-3 py-2 text-[13px]">
              <button type="button" className="pv-step l btn btn-sm rounded-full px-2.5" aria-label="Previous theme" disabled={at === 0} onClick={() => go(at - 1)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg></button>
              <span className="flex min-w-0 items-center gap-2"><b className="truncate">{list[at]?.name}</b><span className="font-mono text-ink-400">{list[at] ? themeCode(list[at]) : ""}</span><span className="rounded border border-ink-600 px-1.5 py-px text-[11px] text-ink-300">{list[at]?.dark ? "Dark" : "Light"}</span><span className="text-ink-500">{at + 1} of {list.length}</span></span>
              <button type="button" className="pv-step r btn btn-sm rounded-full px-2.5" aria-label="Next theme" disabled={at >= list.length - 1} onClick={() => go(at + 1)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 5l7 7-7 7" /></svg></button>
            </div>
          </>) : (
            <div className="relative flex min-h-0 flex-1 flex-col"><Preview key={design.kind} startDevice={typeof matchMedia === "function" && matchMedia("(max-width: 767px)").matches ? "phone" : "desktop"} tpl={TEMPLATES[design.kind]} base={`templates/${design.kind}/`} content={design.content} version={ver} assets={{}} editable={false} hidePages onEditLink={onEditLink} hints={hints} />
              {onConnect && <span className="pv-cta-wrap"><CtaGlow /><button type="button" data-tour="diy-connect" onClick={(e) => onConnect(e.currentTarget.getBoundingClientRect())} className="pv-cta btn btn-pri whitespace-nowrap rounded-full px-10 py-4 text-base font-extrabold shadow-2xl shadow-black/50 ring-4 ring-brand-400/25">{word("connectBtn")}</button></span>}
            </div>
          )}
        </div>
      </div>
      {help && <MiniTour label="Help" steps={PREVIEW_HELP} onEnd={() => setHelp(false)} />}
    </div>
  );
}

/** The preview's colours: a surprise mix (a new combination each tap), then one dot per accent. Each recolours the whole
 *  website on the theme's own light or dark ground, so text keeps reading (see sitepalette.ts). */
function SitePalette({ a, design, onTweak }: { a: Answers; design: Design; onTweak: (p: Answers) => void }) {
  const theme = themeOf(design.kind as LookKind, design.themeId) || themesFor(design.kind)[0];
  const base = tweakTheme(theme, { ...a, cols: "" }).colors as Record<string, string>, own = readColsAnswer(a.cols);
  const sets = SITE_ACCENTS.map(([name, hex]) => ({ name, hex, cols: paletteFor(base, hex) }));
  const on = own.c1 ? sets.find((p) => p.cols.c1 === own.c1 && p.cols.bg === own.bg)?.name || "mix" : "";
  return (
    <div className="sp-pal" role="group" aria-label="Colours of your website" data-tour="diy-play">
      <button type="button" className="sp-dot sp-mix" aria-pressed={on === "mix"} title="Surprise me: a new colour mix" aria-label="Surprise me: a new colour mix" onClick={() => onTweak({ cols: JSON.stringify(randomPalette(base)) })} />
      <span className="sp-sep" aria-hidden />
      {sets.map((p) => <button key={p.name} type="button" className="sp-dot" aria-pressed={on === p.name} title={p.name} aria-label={p.name} style={{ background: p.hex }} onClick={() => onTweak({ cols: JSON.stringify(p.cols) })} />)}
    </div>
  );
}

const PHONE_RE = /(?:\+?\d[\d\s()-]{8,}\d)/;
/** The person's own name from the answers: a portfolio is named after them; else the first person in a business's team. */
function personFrom(a: Answers): string {
  if (a.kind === "portfolio") return (a.name || "").trim();
  const first = (a.team || "").split("\n").map((x) => x.trim()).find(Boolean) || "";
  return first.split(/\s*[,|–—]\s*|\s+-\s+/)[0].trim().slice(0, 80);
}
/** A phone number from the answers: the one they gave, else one written in their outlets. */
function phoneFrom(a: Answers): string {
  const own = (a.phone || "").trim(); if (own && /\d{6,}/.test(own.replace(/\D/g, ""))) return own;
  return (PHONE_RE.exec(a.outlets || "")?.[0] || "").trim();
}
function lastMe(): { person: string; phone: string } { try { const j = JSON.parse(localStorage.getItem("diy-me") || "{}"); return { person: String(j.person || ""), phone: String(j.phone || "") }; } catch { return { person: "", phone: "" }; } }

/** Send the request: it is saved in the Studio's own database and emailed to its owners. */
export function ConnectPopup({ a, design, copy, files, host, sent, onSent, onClose, from, pass: given, draft, member = false }: { /** Opened inside the Studio by a signed-in member: their sign-in stands in for the email code, so it is sent at once. */ member?: boolean; /** The email already confirmed on this page: nothing more to confirm here. */ pass?: Pass | null; draft?: string; a: Answers; design: Design | null; copy: Copy | null; files: DesignFiles; host: DesignHost | null; sent: boolean; onSent: () => void; onClose: () => void; /** Where the Connect button was: the form grows out of it. */ from?: DOMRect | null }) {
  const toast = useToast();
  // Name and phone start from what they already told the designer (a portfolio's name is theirs; a business's first team
  // member; the phone they gave, or one in their outlets), else what they sent last time on this browser.
  const [f, setF] = useState(() => { const me = lastMe(), email = given?.email || a.email || ""; return { person: personFrom(a) || me.person || (a.name || "").trim().slice(0, 80) || email.split("@")[0], phone: phoneFrom(a) || me.phone, email, note: "" }; });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(sent);
  // Email: confirmed with a code sent to it. `pass` is what the request carries once that is done.
  const [pass, setPass] = useState<{ email: string; otp?: string; skip?: string } | null>(passLive(given ?? null) ? given! : null), [asked, setAsked] = useState(false), [code, setCode] = useState(""), [wait, setWait] = useState(0), [okMail, setOkMail] = useState(true);
  const mail = f.email.trim().toLowerCase(), verified = (!!pass && pass.email === mail) || (member && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail));
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait((w) => w - 1), 1000); return () => clearTimeout(t); }, [wait]);
  const msg = useMemo(() => requestText(a, design), [a, design]);
  // The form grows out of the Connect button: it starts where the button is, the same size and shape, and expands to its place.
  const card = useRef<HTMLDivElement>(null), [grown, setGrown] = useState(!from || matchMedia("(prefers-reduced-motion: reduce)").matches);
  useLayoutEffect(() => {
    const el = card.current; if (!el || grown || !from) return;
    const r = el.getBoundingClientRect();
    el.style.transformOrigin = "top left"; el.style.transition = "none"; el.style.borderRadius = "9999px"; el.style.overflow = "hidden";
    el.style.transform = `translate(${from.left - r.left}px, ${from.top - r.top}px) scale(${Math.max(0.05, from.width / r.width)}, ${Math.max(0.05, from.height / r.height)})`;
    el.getBoundingClientRect();
    requestAnimationFrame(() => { el.style.transition = "transform .55s cubic-bezier(.2,.8,.2,1), border-radius .55s ease, opacity .3s"; el.style.transform = "none"; el.style.borderRadius = ""; setGrown(true); setTimeout(() => { el.style.overflow = ""; el.style.transition = ""; }, 600); });
  }, []);
  const askCode = async () => {
    if (!host) return; if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) return toast("Enter a valid email address.", "bad");
    setBusy(true);
    try {
      const r = await otpSend(host, mail);
      if (r.skip) { setPass({ email: mail, skip: r.skip }); setOkMail(false); toast("We couldn't email a code from here, so your email is accepted without one."); }
      else { setAsked(true); setWait(45); toast("Code sent. Check your email (and spam)."); }
    } catch (e: any) { toast(e?.message || "Couldn't send the code.", "bad"); }
    setBusy(false);
  };
  const checkCode = async () => {
    if (!host || code.trim().length < 6) return; setBusy(true);
    try { const r = await otpCheck(host, mail, code.trim()); setPass({ email: mail, otp: r.token }); setOkMail(true); }
    catch (e: any) { toast(e?.message || "That code isn't right.", "bad"); }
    setBusy(false);
  };
  const [num] = useState<{ n: number; k: string } | null>(null);
  const send = async () => {
    if (!host) return;
    if (!f.person.trim()) return toast("Please tell us your name.", "bad");
    if (!mail) return toast("Please give your email address.", "bad");
    if (!verified || (!pass && !member)) return toast("Please confirm your email with the code we send you.", "bad");
    setBusy(true);
    try {
      const sent = await submitQuery(host, { ...(draft ? { draft } : {}), ...(pass && pass.email === mail ? (pass.otp ? { otp: pass.otp } : { skip: pass.skip }) : {}), kind: a.kind, name: a.name || "Untitled", person: f.person.trim(), phone: f.phone.trim(), email: f.email.trim(), note: f.note.trim(), answers: { ...a, ...(design?.themeId ? { themeid: design.themeId } : {}), ...(a.kind ? { look: resolvedLook(a.kind as LookKind, a.look, readDesignSettings()) } : {}) }, ...(copy ? { copy } : {}), ...(files.logo ? { logo: files.logo } : {}), ...(files.menu ? { pdf: files.menu } : {}), ...(files.pics && Object.keys(files.pics).length ? { pics: files.pics } : {}) }, member && !(pass && pass.email === mail));
      try { localStorage.setItem("diy-me", JSON.stringify({ person: f.person.trim(), phone: f.phone.trim() })); } catch { /* private window */ }
      // The Studio's DIY Studio list and its count pick the new submission up at once.
      dispatchEvent(new Event("studio:diy-sent"));
      if (sent?.num) {
        // Straight to its tracking page (it signs in by itself with the number and key), with nothing more to press.
        setBusy(false); onSent(); onClose();
        location.hash = `${TRACK_HASH}=${String(sent.num).padStart(4, "0")}${sent.k ? "&k=" + sent.k : ""}`.replace(/^#?/, "#");
        return;
      }
      setDone(true); onSent();
    } catch (e: any) { toast(e?.message || "Couldn't send. Please try again.", "bad"); }
    setBusy(false);
  };
  // Connect goes straight on: with the email already confirmed on this page (or a Studio member sending it), the request is
  // sent at once and they land on Track my web (where its DIY number shows, and the Studio gets it in DIY submissions). The form shows only when the email
  // still needs confirming, or the send failed.
  const [auto, setAuto] = useState(!done && verified && !!f.person.trim());
  useEffect(() => { if (!auto) return; (async () => { await send(); setAuto(false); })(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const copyIt = async () => { try { await navigator.clipboard.writeText(msg); toast("Details copied"); } catch { prompt("Copy these details:", msg); } };
  return (
    // Closes only from its own buttons (Not now, Close, ×): a click beside it must not lose what they typed.
    auto ? <div role="status" aria-live="polite" className="fixed inset-0 z-[80] grid place-items-center bg-black/70 p-4">
      <div className="card flex items-center gap-3 px-6 py-5 text-[15px] font-semibold text-ink-100"><span aria-hidden className="h-5 w-5 animate-spin rounded-full border-2 border-brand-400 border-t-transparent" />Sending your design… taking you to Track my web</div>
    </div> :
    <div role="dialog" aria-modal="true" aria-label="Connect with Picaffectz" className="fixed inset-0 z-[80] grid place-items-center bg-black/70 p-4">
      <div ref={card} className="card relative flex max-h-[90vh] w-full max-w-lg flex-col gap-4 overflow-y-auto p-6">
        <button type="button" className="icon-btn absolute right-3 top-3" onClick={onClose} aria-label="Close" title="Close">✕</button>
        {done ? <>
          <h2 className="pr-10 font-display text-2xl font-extrabold">Thank you! Your request is sent.</h2>
          <p className="text-sm text-ink-300">We have your design and your details. Next, on your tracking page: edit it yourself (pay once and it's put online by itself in a few minutes), or let us build it and edit it for you.</p>
          {num && <div className="rounded-xl border border-ink-700 bg-ink-950/40 p-4" aria-label="Your request number">
            <span className="label">Your request number</span>
            <p className="mt-1 font-mono text-2xl font-extrabold tracking-wide text-ink-100">{diyCode(num.n)}</p>
            <p className="mt-1 text-[13px] text-ink-400">It's in the email we just sent you too. Use it with your email address to follow your website, any time.</p>
          </div>}
          <div className="flex flex-wrap gap-2">
            {num && <a className="btn btn-pri" href={`${TRACK_HASH}=${String(num.n).padStart(4, "0")}${num.k ? "&k=" + num.k : ""}`} onClick={onClose}>Track my web and choose</a>}
            <button type="button" className={`btn ${num ? "" : "btn-pri"} self-start`} onClick={onClose}>Close</button>
          </div>
        </> : <>
          <h2 className="pr-10 font-display text-2xl font-extrabold">Let's finish your website</h2>
          <p className="text-sm text-ink-300">This preview isn't published. Send us your design and we'll get back to you about the final website, the price and anything extra you'd like.</p>
          {host ? <>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 sm:col-span-2"><span className="label">Your name</span><input className="input" autoFocus value={f.person} onChange={(e) => setF({ ...f, person: e.target.value })} /></label>
              <label className="flex flex-col gap-1.5"><span className="label">Phone or WhatsApp (optional)</span><input className="input" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
              <div className="flex flex-col gap-1.5"><label className="label" htmlFor="cp-email">Email (required)</label>
                <div className={`flex gap-2 ${verified ? "" : "diy-join items-stretch gap-0 rounded-xl border border-ink-700 bg-ink-900 focus-within:border-brand-400"}`}><input id="cp-email" className="input min-w-0 flex-1" type="email" autoComplete="email" required readOnly={!!given} value={f.email} onChange={(e) => { setF({ ...f, email: e.target.value }); setAsked(false); setCode(""); }} />
                  {verified ? <span className="chip shrink-0 self-center border-emerald-400/60 text-emerald-200">{okMail ? "Verified ✓" : "Accepted ✓"}</span> : <button type="button" className="btn btn-pri shrink-0 px-5" disabled={busy || (asked && wait > 0) || !mail} onClick={askCode}>{asked ? (wait > 0 ? `Resend (${wait})` : "Resend code") : "Send code"}</button>}</div>
              </div>
              {asked && !verified && <div className="flex flex-col gap-1.5 sm:col-span-2"><label className="label" htmlFor="cp-code">The 6-digit code we emailed you</label>
                <div className="diy-join flex max-w-[22rem] items-stretch rounded-xl border border-ink-700 bg-ink-900 focus-within:border-brand-400"><input id="cp-code" className="input min-w-0 flex-1 font-mono text-lg tracking-widest" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} onKeyDown={(e) => { if (e.key === "Enter") checkCode(); }} />
                  <button type="button" className="btn btn-pri shrink-0 px-5" disabled={busy || code.length < 6} onClick={checkCode}>Verify</button></div></div>}
              <label className="flex flex-col gap-1.5 sm:col-span-2"><span className="label">Anything else we should know? (optional)</span><textarea className="input min-h-[70px]" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
            </div>
            <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-pri" disabled={busy || !verified} onClick={send} title={verified ? "" : "Confirm your email first"}>{busy ? "Working…" : "Send to Picaffectz"}</button><button type="button" className="btn btn-ghost" onClick={onClose}>Not now</button></div>
          </> : <>
            <p className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2 text-[13px] text-amber-100">This Studio can't receive requests from this page yet. Copy your details and send them to us directly.</p>
            <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-xl border border-ink-700 bg-ink-950 p-3 text-xs text-ink-300">{msg}</pre>
            <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-pri" onClick={copyIt}>Copy details</button><button type="button" className="btn btn-ghost" onClick={onClose}>Close</button></div>
          </>}
        </>}
      </div>
    </div>
  );
}

/** DIY Studio starts here: the visitor's email, confirmed with a code, before any question. */
function useEmailChat(host: DesignHost | null, onPass: (p: Pass) => void): { thread: React.ReactNode; composer: React.ReactNode; title: string; help: string; busy: string } {
  const toast = useToast();
  const [email, setEmail] = useState(""), [code, setCode] = useState(""), [asked, setAsked] = useState(false), [wait, setWait] = useState(0), [busy, setBusy] = useState(false);
  const mail = email.trim().toLowerCase();
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait((w) => w - 1), 1000); return () => clearTimeout(t); }, [wait]);
  const ask = async (e?: React.FormEvent) => {
    e?.preventDefault(); if (!host) return;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) { if (!tellField("eg-email", "Enter your full email address, like name@example.com.")) toast("Enter a valid email address.", "bad"); return; }
    setBusy(true);
    try {
      const r = await otpSend(host, mail);
      if (r.skip) { onPass({ email: mail, skip: r.skip }); toast("We couldn't email a code from here, so your email is accepted without one."); }
      else { setAsked(true); setWait(45); toast("Code sent. Check your email (and spam)."); }
    } catch (x: any) { toast(x?.message || "Couldn't send the code.", "bad"); }
    setBusy(false);
  };
  const check = async (e?: React.FormEvent) => {
    e?.preventDefault(); if (!host) return;
    if (code.trim().length < 6) { tellField("eg-code", "Type all 6 digits of the code we emailed you."); return; }
    setBusy(true);
    try { const r = await otpCheck(host, mail, code.trim()); onPass({ email: mail, otp: r.token }); }
    catch (x: any) { toast(x?.message || "That code isn't right.", "bad"); }
    setBusy(false);
  };
  const thread = (
    <>
      <ChatBot stack><p className="m-0 text-[15px] leading-relaxed">First, what's your email? I'll send you a code to confirm it. We use it only to keep your design and to get back to you.</p></ChatBot>
      {asked && <ChatYou label="Your email">{mail}</ChatYou>}
      {asked && <ChatBot><p className="m-0 text-[15px] leading-relaxed">Thanks! I've sent a 6-digit code to <b>{mail}</b>. Type it below (check your spam folder too).</p></ChatBot>}
      {busy && <ChatBot typing><span className="text-sm">{asked ? "Checking…" : "Sending…"}</span></ChatBot>}
    </>
  );
  const composer = (
    <form className="flex flex-col gap-2" onSubmit={asked ? check : ask} aria-label={asked ? "Your code" : "Your email"}>
      <div className="diy-field flex items-end gap-2 rounded-3xl border border-ink-600 bg-ink-900 p-2 pl-4 shadow-xl focus-within:border-brand-400">
        {asked
          ? <><label className="sr-only" htmlFor="eg-code">The 6-digit code we emailed you</label><input id="eg-code" className="min-w-0 flex-1 bg-transparent py-2.5 font-mono text-lg tracking-widest text-ink-100 outline-none placeholder:text-ink-500" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="6-digit code" autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
            <button type="submit" className="btn btn-pri diy-edge px-5" disabled={busy}>{busy ? "Checking…" : "Verify and start"}</button></>
          : <><label className="sr-only" htmlFor="eg-email">Your email</label><input id="eg-email" className="min-w-0 flex-1 bg-transparent py-2.5 text-[15px] text-ink-100 outline-none placeholder:text-ink-500" type="email" autoComplete="email" autoFocus required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <button type="submit" className="btn btn-pri diy-edge px-5" disabled={busy}>{busy ? "Sending…" : "Send code"}</button></>}
      </div>
      {asked && <div className="flex flex-wrap gap-2 px-1">
        <button type="button" className="btn btn-ghost btn-sm" disabled={busy || wait > 0} onClick={() => ask()}>{wait > 0 ? `Resend (${wait})` : "Resend code"}</button>
        <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => { setAsked(false); setCode(""); }}>Use another email</button>
      </div>}
    </form>
  );
  // For "One big question at a time": the same step as one large question.
  const title = asked ? "Type the 6-digit code we emailed you" : "First, what's your email?";
  const help = asked ? `We sent it to ${mail}. Check your spam folder too.` : "We'll send you a code to confirm it. We use it only to keep your design and to get back to you.";
  return { thread, composer, title, help, busy: busy ? (asked ? "Checking…" : "Sending…") : "" };
}

/** A message from the designer assistant (left), with the brand's mark as its avatar. `typing` adds animated dots. */
/** Readable text on a colour: dark on light colours, white on dark ones. */
/** What sits inside a message of the owner's own colour (a progress bar, small print, a line) is drawn from the interface's
 *  neutral colours, which belong to the page's light or dark look, not the message's. Inside such a message they are set to suit it. */
const bubVars = (hex: string): React.CSSProperties => {
  const n = parseInt(hex.slice(1), 16), light = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.6;
  const v = light ? { 100: "17 17 17", 200: "40 42 52", 300: "64 68 82", 400: "88 94 110", 500: "120 126 142", 600: "176 180 194", 700: "200 204 216", 800: "216 219 229", 900: "236 238 244" } : { 100: "255 255 255", 200: "236 238 244", 300: "214 218 228", 400: "190 196 210", 500: "160 168 186", 600: "120 128 148", 700: "86 94 114", 800: "64 70 88", 900: "44 50 66" };
  return Object.fromEntries(Object.entries(v).map(([k, x]) => ["--ink-" + k, x])) as React.CSSProperties;
};
const onColour = (hex: string) => { return inkOn(hex) === "17 17 17" ? "#111111" : "#ffffff"; };
function ChatBot({ children, typing, stack }: { children: React.ReactNode; typing?: boolean; stack?: boolean }) {
  const bot = readDesignSettings().chat?.bot, st = bot ? ({ ...bubVars(bot), background: bot, color: onColour(bot), borderColor: "transparent", "--bub": bot } as React.CSSProperties) : undefined;
  return (
    <div className="chat-in flex items-end gap-2.5">
      {stack ? <span className="w-8 flex-none" aria-hidden /> : <span className="grid h-8 w-8 flex-none place-items-center overflow-hidden rounded-full border border-ink-700 bg-ink-900" aria-hidden><DiyMark size={22} /></span>}
      <div style={st} className={`diy-bub diy-bot max-w-[80%] rounded-2xl rounded-bl-md border border-ink-800 bg-ink-900 px-5 py-3.5 text-ink-100 shadow-sm ${bot ? "[&_p]:text-[inherit]" : ""}`}>
        {typing && <span className="mr-2 inline-flex items-center gap-1 align-middle" aria-hidden><i className="chat-dot" /><i className="chat-dot" /><i className="chat-dot" /></span>}
        {children}
      </div>
    </div>
  );
}
/** The person's answer (right). An answer can be changed from here. */
function ChatYou({ children, onEdit, label, locked }: { children: React.ReactNode; onEdit?: () => void; label?: string; /** Can't be changed: why (shown with a lock). */ locked?: string }) {
  const you = readDesignSettings().chat?.you, st = you ? ({ ...bubVars(you), background: you, color: onColour(you), "--bub": you } as React.CSSProperties) : undefined;
  return (
    <div className="chat-in group flex justify-end">
      <div className="flex max-w-[75%] items-end gap-2">
        {onEdit && <button type="button" className="mb-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[12px] font-medium text-ink-400 transition hover:bg-ink-800/60 hover:text-ink-100" onClick={onEdit} aria-label={`Change your answer: ${label || ""}`}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>Edit</button>}
        {locked && <span className="mb-1 inline-flex cursor-help items-center gap-1 px-1.5 py-0.5 text-[12px] text-ink-400" title={locked}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg><span className="sr-only">{locked}</span></span>}
        <div style={st} className="diy-bub diy-you break-words rounded-2xl rounded-br-md bg-brand-500 px-5 py-3 text-[14.5px] font-semibold leading-snug text-white shadow-sm">{children}</div>
      </div>
    </div>
  );
}

/* ============================================================
   DIY tracking: the customer opens their submission with its number (DIY_0001) and the email they sent it with (or
   straight from the emailed link), and sees their design and where it has got to.
   ============================================================ */
/** Track my web: the websites sent with the same email, as a menu at the DIY number (the one open now ticked). */
function SiteSwitch({ cur, orders }: { cur: number; orders: NonNullable<Track["orders"]> }) {
  const [open, setOpen] = useState(false), [hi, setHi] = useState(0), [pos, setPos] = useState<{ left: number; top: number; up: boolean } | null>(null);
  const menu = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null), list = useRef<HTMLUListElement>(null);
  const now = orders.find((o) => o.num === cur) || orders[0];
  const go = (o: (typeof orders)[number]) => { setOpen(false); if (o.num === cur) return btn.current?.focus(); location.hash = `#/design?track=${String(o.num).padStart(4, "0")}&k=${o.k}`; location.reload(); };
  // The menu is drawn at the page's level (above every card on the page), placed under its button, or above it near the bottom.
  const place = () => { const r = btn.current?.getBoundingClientRect(); if (!r) return; const need = Math.min(360, 64 + orders.length * 64), up = innerHeight - r.bottom < need && r.top > innerHeight - r.bottom; setPos({ left: Math.max(12, Math.min(r.left, innerWidth - 380)), top: up ? r.top - 8 : r.bottom + 8, up }); };
  const show = () => { setHi(Math.max(0, orders.findIndex((o) => o.num === cur))); place(); setOpen(true); };
  useEffect(() => {
    if (!open) return;
    list.current?.focus();
    const off = (e: MouseEvent) => { const t = e.target as Node; if (!box.current?.contains(t) && !menu.current?.contains(t)) setOpen(false); };
    const move = (e: Event) => { if (!menu.current?.contains(e.target as Node)) place(); };
    document.addEventListener("mousedown", off); addEventListener("scroll", move, true); addEventListener("resize", move);
    return () => { document.removeEventListener("mousedown", off); removeEventListener("scroll", move, true); removeEventListener("resize", move); };
  }, [open]);
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(orders.length - 1, h + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
    else if (e.key === "Home") { e.preventDefault(); setHi(0); } else if (e.key === "End") { e.preventDefault(); setHi(orders.length - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(orders[hi]); }
    else if (e.key === "Escape" || e.key === "Tab") { setOpen(false); if (e.key === "Escape") btn.current?.focus(); }
  };
  const tplName = (k: string) => TEMPLATES[k]?.name || k;
  return (
    <div ref={box} className="relative mb-1.5 inline-flex max-w-full items-center gap-2.5">
      <button ref={btn} type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={`Your websites (${orders.length}): ${now.code}, ${now.name}`}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); show(); } }}
        className={`inline-flex max-w-full items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-left transition ${open ? "border-brand-400 bg-brand-500/15" : "border-brand-400/40 bg-brand-500/10 hover:border-brand-400"} focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400`}>
        <span className="rounded-full bg-brand-500 px-2 py-0.5 font-mono text-[12px] font-bold tracking-wide text-white">{now.code}</span>
        <span className="truncate text-[13.5px] font-semibold text-ink-100">{now.name}</span>
        <svg aria-hidden viewBox="0 0 12 12" className={`h-3 w-3 shrink-0 text-brand-300 transition-transform ${open ? "rotate-180" : ""}`}><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <span className="whitespace-nowrap text-[12.5px] text-ink-400">{orders.length} websites</span>
      {open && pos && createPortal(<div ref={menu} className="card fixed z-[95] w-[min(23rem,calc(100vw-1.5rem))] overflow-hidden p-1.5 shadow-2xl" style={{ left: pos.left, ...(pos.up ? { bottom: innerHeight - pos.top } : { top: pos.top }) }}>
        <p className="px-3 pb-1.5 pt-1 text-[12px] font-semibold text-ink-400">Your websites</p>
        <ul ref={list} role="listbox" tabIndex={-1} aria-label="Your websites" aria-activedescendant={`site-${orders[hi]?.num}`} onKeyDown={keys} className="flex max-h-80 flex-col gap-0.5 overflow-y-auto focus:outline-none">
          {orders.map((o, n) => { const on = o.num === cur; return (
            <li key={o.num} id={`site-${o.num}`} role="option" aria-selected={on} onMouseEnter={() => setHi(n)} onClick={() => go(o)}
              className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition-colors ${n === hi ? "bg-brand-500/15" : ""}`}>
              <span className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[11.5px] font-bold tracking-wide ${on ? "bg-brand-500 text-white" : "bg-ink-800 text-brand-300"}`}>{o.code}</span>
              <span className="min-w-0 flex-1">
                <span className={`block truncate text-[14px] ${on ? "font-bold text-ink-100" : "font-semibold text-ink-200"}`}>{o.name}</span>
                <span className="block truncate text-[12px] text-ink-400">{tplName(o.kind)}{o.at ? ` · sent ${fmtDay(o.at)}` : ""}</span>
              </span>
              {on ? <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-brand-400"><path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg> : <span className="w-4 shrink-0" />}
            </li>); })}
        </ul>
      </div>, document.body)}
    </div>
  );
}
const fmtDay = (iso: string | null | undefined) => { if (!iso) return ""; try { return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); } catch { return ""; } };
/** Words for the customer: a message that names the Studio's services behind the scenes (hosting, database, email) is replaced by a plain one. */
const plain = (m: string) => /cloudflare|resend|\bd1\b|\bworkers?\b|workers\.dev|pages\.dev|supabase|github|\btoken\b|\bapi\b|account|database/i.test(m) ? "Something went wrong on our side. Please try again in a moment. If it keeps happening, contact us." : m;
const GW_LABEL: Record<string, string> = { rz: "Razorpay (UPI, cards, netbanking)", cf: "Cashfree (UPI, cards, netbanking)", pe: "PhonePe (UPI, cards, netbanking)", st: "Card (Stripe)", pp: "PayPal" };
const loadScript = (src: string) => new Promise<void>((ok, no) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const x = document.createElement("script"); x.src = src; x.onload = () => ok(); x.onerror = () => no(new Error("Couldn't open the payment page. Check your connection and try again.")); document.head.appendChild(x); });
/** The DIY page's own message colour and page background (Settings → DIY Studio → Page look), for the tracking page's cards and page. */
const bubSt = (): React.CSSProperties | undefined => { const bot = readDesignSettings().chat?.bot; return bot ? ({ ...bubVars(bot), background: bot, color: onColour(bot), borderColor: "transparent", "--bub": bot } as React.CSSProperties) : undefined; };
const pageBg = (): React.CSSProperties | undefined => { const ch = readDesignSettings().chat; return ch && (ch.page || ch.image) ? { ...(ch.page ? { backgroundColor: ch.page } : {}), ...(ch.image ? { backgroundImage: `${ch.dim ? `linear-gradient(rgba(0,0,0,${ch.dim / 100}),rgba(0,0,0,${ch.dim / 100})),` : ""}url(${JSON.stringify(ch.image)})`, backgroundSize: "cover", backgroundPosition: "center", backgroundAttachment: "fixed" } : {}) } : undefined; };
/** The details sheet for a kind of website (the Studio owner's own, else the standard one), to fill in and upload. */
async function refSheet(k: Kind, as: RefExt, studio: any, host: DesignHost | null | undefined, toast: (m: string, t?: any) => void) {
    const own = readDesignSettings().refs?.[k]?.[as], save = (blob: Blob, name: string) => { const u = URL.createObjectURL(blob), l = document.createElement("a"); l.href = u; l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
    const builtIn = async () => save(as === "txt" ? new Blob([sheetTxt(k)], { type: "text/plain" }) : as === "xlsx" ? await sheetXlsx(k) : await sheetDocx(k), `${(SHEET_KIND[k] || "Website").replace(/é/g, "e").replace(/[^A-Za-z]+/g, "-").replace(/-$/, "")}-website-details.${as}`);
    if (!own) return builtIn();
    // The Studio owner's own sheet: from the Studio's database for a visitor, from the Studio's data when signed in.
    try {
      let blob: Blob | null = null;
      if (studio) blob = await studio.refDocBlob(k, as);
      else if (host) { const r = await fetch(`${host.api.replace(/\/$/, "")}/sd/${encodeURIComponent(host.studio)}/${k}.${as}?v=${readDesignSettings().refs?.[k]?.v || 0}`); if (r.ok) blob = await r.blob(); }
      if (!blob) throw new Error("");
      save(blob, own.replace(/\.(txt|xlsx|docx)$/i, "") + "." + as);
    } catch { toast(`This website's own ${REF_NAME[as]} sheet couldn't be downloaded right now, so you got the standard one. It works the same way.`, "bad"); await builtIn(); }
  }

function TrackPage({ start, studio }: { start: { num: string; k: string; paid?: string }; studio: boolean }) {
  useDiyLook(useDiyBg(true));
  const [host, setHost] = useState<DesignHost | null | undefined>(undefined);
  // The tracking page is counted too, as its own page of the DIY Studio (not when the Studio itself opens it).
  useEffect(() => { if (!studio && host) diyVisit(host, "/design/track"); }, [host, studio]);
  const [num, setNum] = useState(start.num), [mail, setMail] = useState("");
  const [t, setT] = useState<Track | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const [pv, setPv] = useState<{ design: Design; a: Answers } | null>(null), [opening, setOpening] = useState(false);
  const [declined, setDeclined] = useState<{ code: string; studio: string; next?: { num: number; k: string } | null } | null>(null);
  // Opened with its number and key (Track my web and choose, an emailed link, a bookmark): it signs in by itself, so the
  // sign-in card is not shown (it keeps its place, so the page does not jump) behind "Opening your website…" until it has answered.
  const [autoOpen, setAutoOpen] = useState(!!(start.num && start.k));
  const look = async (h: DesignHost, q: { num: string; email?: string; k?: string }, quiet = false) => {
    if (!quiet) { setBusy(true); setErr(""); }
    try {
      const r = await openTrack(h, q);
      // Declined (its project was deleted): the page is blurred behind the notice, and nothing else of it is shown.
      // The Studio's badge goes on the website this page builds (see lib/badge: the look is a Studio-wide setting).
      if (r.badge) setCurrentBadge(r.badge);
      if (r.declined) { setDeclined({ code: r.code || diyCode(r.num), studio: r.studio || "", next: r.next || null }); setT(null); return; }
      setT(r);
      // The address keeps the key, so a reload (or a bookmark) opens it again without typing.
      history.replaceState(history.state, "", `#/design?track=${String(r.num).padStart(4, "0")}&k=${r.k}`);
    } catch (e: any) { if (!quiet) { setErr(e?.message || "Couldn't open it. Please try again."); setT(null); } }
    if (!quiet) setBusy(false);
  };
  // Settings → DIY Studio → Track my web: under maintenance.
  const [, setSetsSeen] = useState(0);
  useEffect(() => { const f = () => setSetsSeen((n) => n + 1); addEventListener("studio:design-page", f); return () => removeEventListener("studio:design-page", f); }, []);
  const trackOff = readDesignSettings().track;
  // A listed email typed on the maintenance card lets this tab through.
  const [trackPass, setTrackPass] = useState(() => { try { return sessionStorage.getItem("diy-track-pass") === "1"; } catch { return false; } }), [passMail, setPassMail] = useState(""), [passErr, setPassErr] = useState("");
  const [pkg, setPkg] = useState<"basic" | "pro" | "ultimate">("basic");
  const [bill, setBill] = useState(false);
  // Payment received by the Studio for a package it chose: that one is set, and Proceed uses it.
  useEffect(() => { if (t?.waived && t.waivedPkg) setPkg(t.waivedPkg); }, [t?.waived, t?.waivedPkg]);
  const [plan, setPlan] = useState<"self" | "studio" | null>(null), [paying, setPaying] = useState(""), [payErr, setPayErr] = useState(""), [payOk, setPayOk] = useState("");
  // Self edit, paid: this page puts the website online by itself (see lib/diyauto), showing how far it has got.
  const [cameBack, setCameBack] = useState(false);
  const [autoPct, setAutoPct] = useState(0), [autoStep, setAutoStep] = useState(""), [autoErr, setAutoErr] = useState(""), [autoGo, setAutoGo] = useState(0);
  useEffect(() => {
    setIndexable(false);
    designHost().then(async (h) => {
      setHost(h); if (!h || !start.num || !start.k) return;
      // Back from a gateway's own page: the database asks the gateway whether it was paid; the address goes back to the page's own.
      if (start.paid) {
        let ref = ""; try { ref = sessionStorage.getItem("diy-pay:" + start.num) || ""; } catch { /* private mode */ }
        history.replaceState(history.state, "", location.pathname + `#/design?track=${start.num.padStart(4, "0")}&k=${start.k}`);
        if (ref) { setPaying("check"); try { await diyPayDone(h, { num: +start.num, k: start.k, ref }); setPayOk("Payment received. Thank you!"); try { sessionStorage.removeItem("diy-pay:" + start.num); } catch { /* private mode */ } } catch (e: any) { setPayErr(e?.message || "We couldn't confirm the payment yet."); } setPaying(""); }
      }
      await look(h, { num: start.num, k: start.k });
    }).finally(() => setAutoOpen(false));
  }, []);
  // A coupon code (the first payment): checked by the database for the plan and package chosen; what it takes off is shown
  // before paying. Changing the plan or package checks it again (the total changed).
  const [cpIn, setCpIn] = useState(""), [cp, setCp] = useState<{ code: string; pct: number; full: number; off: number; pay: number; for: string } | null>(null), [cpErr, setCpErr] = useState(""), [cpBusy, setCpBusy] = useState(false);
  const cpKey = `${plan || ""}:${pkg || ""}`;
  const applyCoupon = async (code = cpIn) => {
    if (!host || !t || !plan || !code.trim()) return; setCpBusy(true); setCpErr("");
    try { const r = await diyCouponCheck(host, { num: t.num, k: t.k, code: code.trim(), plan, ...(pkg ? { pkg } : {}) }); setCp({ ...r, for: cpKey }); setCpIn(r.code); }
    catch (e: any) { setCp(null); setCpErr(e?.message || "That coupon code isn't valid."); }
    setCpBusy(false);
  };
  useEffect(() => { if (cp && cp.for !== cpKey) applyCoupon(cp.code); }, [cpKey]);
  /** Pays for the chosen plan: Razorpay opens over this page; the others go to their own page and come back here. */
  const pay = async (gw: string, as?: "upgrade" | "more") => {
    const pl = as || plan;
    if (!host || !t || !pl) return; setPaying(gw); setPayErr("");
    try {
      const j = await diyPayStart(host, { num: t.num, k: t.k, plan: pl, gw: gw === "coupon" ? "" : gw, back: location.origin + location.pathname, ...(as ? {} : { pkg, ...(cp && cp.for === cpKey ? { coupon: cp.code } : {}) }) });
      // Payment received by the Studio, or a coupon that covers all of it: Proceed starts the plan at once.
      if (gw === "waived" || j.done) { await look(host, { num: String(t.num), k: t.k }, true); setPaying(""); return; }
      if (gw === "rz") {
        await loadScript("https://checkout.razorpay.com/v1/checkout.js");
        await new Promise<void>((done) => {
          (() => { /* a dark, blurred backdrop behind Razorpay's checkout, removed when the checkout closes */ let b = document.getElementById("rz-blur") as HTMLElement; if (!b) { b = document.createElement("div"); b.id = "rz-blur"; b.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:rgba(6,8,18,.45);-webkit-backdrop-filter:blur(12px) saturate(1.1);backdrop-filter:blur(12px) saturate(1.1)"; document.body.appendChild(b); } const t0 = Date.now(); let seen = false; const iv = setInterval(() => { const c = document.querySelector(".razorpay-container"), on = !!c && getComputedStyle(c).display !== "none"; if (on) { seen = true; const z = parseInt(getComputedStyle(c).zIndex, 10); if (z > 1) b.style.zIndex = String(z - 1); } else if (seen || Date.now() - t0 > 20000) { clearInterval(iv); b.remove(); } }, 250); })(); new (window as any).Razorpay({ theme: { backdrop_color: "rgba(0, 0, 0, 0.45)" }, key: j.key, order_id: j.order_id, amount: j.amount, currency: j.currency, name: j.name, description: `${pl === "more" ? `${t.more?.requests ?? 3} more change requests` : pl === "upgrade" ? `Switch to ${assist}: we make the changes for you` : pl === "self" ? "Self edit: you edit your website yourself" : `${assist}: we edit your website for you`} · ${t.name} (${t.code})`.slice(0, 250), prefill: { email: mail || undefined },
            handler: async (r: any) => { setPaying("check"); try { await diyPayDone(host, { num: t.num, k: t.k, ref: j.ref, rz_payment: r.razorpay_payment_id, rz_sig: r.razorpay_signature }); setPayOk("Payment received. Thank you!"); await look(host, { num: String(t.num), k: t.k }, true); } catch (e: any) { setPayErr(e?.message || "We couldn't confirm the payment."); } done(); },
            modal: { ondismiss: () => { setPayErr("The payment wasn't completed. You can try again."); done(); } } }).open();
        });
        setPaying(""); return;
      }
      try { sessionStorage.setItem("diy-pay:" + t.num, j.ref); } catch { /* private mode */ }
      if (gw === "cf" && j.session) { await loadScript("https://sdk.cashfree.com/js/v3/cashfree.js"); (window as any).Cashfree({ mode: j.mode }).checkout({ paymentSessionId: j.session, redirectTarget: "_self" }); return; }
      if (j.go) { location.href = j.go; return; }
      throw new Error("The payment couldn't start. Please try again.");
    } catch (e: any) { setPayErr(e?.message || "The payment couldn't start. Please try again."); setPaying(""); }
  };
  // While it is open, it keeps itself up to date.
  // Kept up to date while it is open and on screen (every two minutes, and on coming back to the tab).
  useEffect(() => {
    if (!host || !t) return;
    const again = () => { if (document.visibilityState === "visible") look(host, { num: String(t.num), k: t.k }, true); };
    const i = setInterval(again, 120_000); document.addEventListener("visibilitychange", again);
    return () => { clearInterval(i); document.removeEventListener("visibilitychange", again); };
  }, [host, t?.num, t?.k]);
  useEffect(() => {
    if (!host || !t || t.plan !== "self" || t.deployed || autoErr) return;
    setAutoPct((p) => Math.max(p, t.auto?.pct || 0));
    if ((t.auto?.pct || 0) >= 8 && !autoGo) setCameBack(true);
    let live = true;
    import("../lib/diyauto").then(({ diyAutoBuild }) => diyAutoBuild(host, t, (step, pct) => { if (live) { setAutoStep(step); setAutoPct((p) => Math.max(p, pct)); } }))
      .then((r) => { if (r === "done" && live) look(host, { num: String(t.num), k: t.k }, true); })
      .catch((e: any) => { if (isStaleChunk(e) && reloadForUpdate()) return; if (live) setAutoErr(isStaleChunk(e) ? "This page is from before an update. Press Try again to refresh it." : e?.message || "Something went wrong."); });
    return () => { live = false; };
  }, [host, t?.num, t?.plan, t?.deployed, autoGo]);
  // While it's being built: about how long is left, and the tab shows how far it has got (see BuildWatch).
  const stopped = !!t && t.plan === "self" && !t.deployed && (!!autoErr || t.auto?.state === "failed"), building = !!t && t.plan === "self" && !t.deployed && !stopped;
  const eta = useEta(autoPct, building);
  const [bwTab, setBwTab] = useState<"site" | "ready" | "post">("site"), [launchSeen, markLaunch] = useLaunchSeen(t?.num || 0);
  useBuildTab({ building, pct: autoPct, online: !!t?.deployed, name: t?.name || "Your website" });
  // The build's code is fetched as soon as a website that isn't online yet is opened, not when Proceed (or a payment) starts
  // it: a Studio update in between would otherwise leave this page asking for a file that no longer exists, and reloading.
  useEffect(() => { if (t && !t.deployed) import("../lib/diyauto").catch(() => {}); }, [!!t, t?.deployed]);
  const go = (e: React.FormEvent) => { e.preventDefault(); if (host && num && mail.trim()) look(host, { num, email: mail.trim() }); };
  const openDesign = async () => {
    if (!t?.design) return; setOpening(true);
    try { const a = t.design.answers as Answers, d = await buildDesign(a, t.design.copy, { ...(t.design.logo ? { logo: t.design.logo } : {}), ...(t.design.pics ? { pics: t.design.pics } : {}) }); if (d) setPv({ design: d, a }); } catch { /* shown as unavailable */ }
    setOpening(false);
  };
  const assist = `${t?.studio || diyName()} Assist`;
  // The timeline: the same first steps for everyone, then the steps of the development style (chosen, or picked on the card).
  const path = t ? t.plan || t.choice || plan || null : null;
  // The same five steps for both styles; what ticks each one off depends on the style.
  //  Assist: content sent on the upload card → in development once the Studio publishes it → ready once the Studio approves it.
  //  Self edit: the build's own progress bar ticks content (saved, 40%) and development (pages online, 94%);
  //  ready once it is all online.
  const self = path === "self", pct = Math.max(autoPct, t?.auto?.pct || 0), dated = t ? t.choiceAt || t.paid?.at || t.at : null;
  const steps = t ? [
    { id: "sent", title: "Design confirmed", at: t.at, todo: "" },
    { id: "style", title: "Choose your development style", at: t.plan ? t.choiceAt || t.paid?.at || t.at : null, todo: `Edit it yourself, or let ${assist} build it for you. Choose and pay below.` },
    { id: "content", title: "Send your content",
      at: self ? (t.plan === "self" && (t.deployed || pct >= 40) ? t.deployed || dated : null) : t.plan === "studio" ? t.brief?.at || null : null,
      todo: self ? "Your design's words and photos are saved into your new website." : "Upload your documents and notes, so we can build your website with them." },
    { id: "dev", title: "In development",
      at: self ? (t.plan === "self" && (t.deployed || pct >= 94) ? t.deployed || dated : null) : t.plan === "studio" && t.brief?.at ? t.deployed || null : null,
      todo: self ? "Your pages are built and put online." : "We add your content, fine-tune the pages and test everything on phones and computers." },
    { id: "ready", title: "Ready for release",
      at: self ? (t.plan === "self" ? t.deployed || null : null) : t.plan === "studio" ? t.approved || null : null,
      todo: self ? "Your website is online. Edit it from your own admin page and connect your domain." : "Once it's built, published and checked, we release it and your website link opens." },
  ] : [];
  // Approved by the Studio (Assist): released, so every step before it shows as done too.
  if (t?.approved && !self) for (const x of steps) if (!x.at) x.at = t.approved;
  const cur = steps.findIndex((x) => !x.at);
  const tpl = t ? TEMPLATES[t.kind] : null, themeId = t?.design?.answers?.themeid || t?.design?.answers?.theme || "";
  return (
    <div data-sec="diy" className="diy-page diy-track flex min-h-screen flex-col bg-ink-950 text-ink-100" style={readDesignSettings().bg?.on ? undefined : pageBg()}>
      {(() => { const b = readDesignSettings().bg; return isExploded(b) && t?.design?.answers ? <ExplodedBg a={{ ...(t.design.answers as Answers), name: (t.design.answers as Answers).name || t.name }} p={1} done strength={b!.kind === "anim" && b!.anim !== "exploded" ? 90 : b!.animStrength || 90} shade={b!.shade === "light" ? "light" : ""} dim={b!.dim || 0} over={!!underExploded(b!).kind} /> : null; })()}
      {/* A theme's raised, light-edged shadows (Neumorphism's white glow, for one) are drawn for the page's own surface. On a card in your
          own message colour they look out of place, so the buttons and choices on such a card get a plain soft shadow instead. */}
      <style>{`.diy-track .diy-bub[style*="--bub"] :is(.btn,.btn-pri,.diy-chip){box-shadow:0 6px 16px -8px rgb(0 0 0/.45)!important}.diy-track .diy-bub[style*="--bub"] :is(.btn,.btn-pri):active{box-shadow:inset 0 2px 6px rgb(0 0 0/.3)!important}.diy-track .diy-bub[style*="--bub"] .diy-chip:not([aria-checked=true]){background:color-mix(in srgb,currentColor 7%,transparent)!important;border-color:color-mix(in srgb,currentColor 28%,transparent)!important;color:inherit!important}.diy-track .diy-bub[style*="--bub"] .diy-chip[aria-checked=true]{background:color-mix(in srgb,currentColor 14%,transparent)!important}.diy-track .diy-bub .diy-out.diy-out.diy-out{background:color-mix(in srgb,currentColor 8%,transparent)!important;color:inherit!important;opacity:1!important;border:1.5px solid color-mix(in srgb,currentColor 55%,transparent)!important}.diy-track .diy-bub .diy-out.diy-out.diy-out:hover{background:color-mix(in srgb,currentColor 16%,transparent)!important}`}</style>
      <header className="sticky top-0 z-20 flex w-full items-center gap-3 border-b border-ink-800 bg-ink-950/90 px-4 py-3 backdrop-blur sm:px-6">
        <a href={studio ? "#/" : "#/design"} className="flex min-w-0 items-center gap-2 font-extrabold"><DiyMark /><span className="truncate max-sm:hidden">{diyName()}</span></a>
        <span className="text-ink-600" aria-hidden>|</span><span className="truncate font-semibold text-ink-300">Track my web</span>
        {t && <button type="button" className="btn btn-ghost btn-sm ml-auto" onClick={() => { setT(null); setNum(""); setMail(""); history.replaceState(history.state, "", TRACK_HASH); }}>Track another website</button>}
        <a className={`btn btn-ghost btn-sm ${t ? "" : "ml-auto"}`} href="#/design">Design a website</a>
      </header>
      {declined && <div className="fixed inset-0 z-30 grid place-items-center bg-ink-950/40 p-5 backdrop-blur-md" role="alertdialog" aria-modal="true" aria-labelledby="diy-declined">
        <section className="card flex w-full max-w-md flex-col items-center gap-3 p-8 text-center">
          <span aria-hidden className="grid h-12 w-12 place-items-center rounded-full bg-rose-500/15 text-2xl">✕</span>
          <h1 id="diy-declined" className="font-display text-2xl font-extrabold">This project has been declined</h1>
          <p className="text-sm text-ink-300">{declined.studio || diyName()} has declined {declined.code}, so it isn't being built any more and can't be tracked. If you have questions, reply to our email.</p>
          <div className="flex flex-wrap justify-center gap-2"><button type="button" className="btn btn-ghost btn-sm" onClick={() => { const nx = declined.next; if (nx && host) { /* the same email has another website: open it */ setDeclined(null); setNum(String(nx.num)); look(host, { num: String(nx.num), k: nx.k }); return; } setDeclined(null); setT(null); setNum(""); setMail(""); history.replaceState(history.state, "", TRACK_HASH); }}>Track another website</button><a className="btn btn-pri btn-sm" href="#/design">Design a website</a></div>
        </section>
      </div>}
      <main aria-hidden={declined ? true : undefined} className={`mx-auto flex w-full flex-1 flex-col gap-5 px-4 py-8 sm:px-6 lg:py-12 ${t ? "max-w-6xl" : "max-w-3xl justify-center"} ${declined ? "pointer-events-none select-none blur-sm" : ""}`}>
        {trackOff?.off && !trackPass ? <section style={bubSt()} className="diy-bub diy-bot card mx-auto flex w-full max-w-md flex-col items-center gap-3 p-8 text-center" role="status" aria-label="Under maintenance">
          <span aria-hidden className="grid h-12 w-12 place-items-center rounded-full bg-amber-400/15 text-2xl">🛠️</span>
          <h1 className="font-display text-2xl font-extrabold">Under maintenance</h1>
          <p className="text-sm text-ink-300">{trackOff.text || TRACK_OFF_TEXT}</p>
          <a className="btn btn-ghost btn-sm" href="#/design">Back to DIY Studio</a>
          {(!!trackOff.allowH?.length || !!trackOff.allow) && <form className="mt-2 flex w-full flex-col gap-2 border-t border-ink-700 pt-4" onSubmit={async (e) => { e.preventDefault(); const h = await maintHash(passMail); if ((trackOff.allowH || []).includes(h) || maintEmails(trackOff.allow).includes(passMail.trim().toLowerCase())) { try { sessionStorage.setItem("diy-track-pass", "1"); } catch { /* private mode */ } setTrackPass(true); } else setPassErr("That email isn't on the list."); }}>
            <label className="text-[12.5px] text-ink-400" htmlFor="track-pass">Team? Enter your email to open it anyway.</label>
            <div className="flex gap-2"><input id="track-pass" type="email" className="input min-w-0 flex-1" value={passMail} onChange={(e) => { setPassMail(e.target.value); setPassErr(""); }} placeholder="you@example.com" /><button className="btn btn-sm" disabled={!passMail.includes("@")}>Open</button></div>
            {passErr && <p className="text-[12.5px] text-red-300" role="alert">{plain(passErr)}</p>}
          </form>}
        </section> : <>
        {host === null && <div style={bubSt()} className="diy-bub diy-bot card p-6 text-sm text-ink-300" role="alert">Tracking isn't available on this page.</div>}
        {!t && host !== null && (<div className="relative mx-auto w-full max-w-md" aria-busy={autoOpen || undefined}>
          {autoOpen && <div role="status" className="absolute inset-0 z-10 grid place-items-center"><p className="inline-flex items-center gap-2 rounded-full border border-ink-700 bg-ink-900/90 px-4 py-2 text-sm font-semibold text-ink-100 shadow-lg"><Spinner />Opening your website…</p></div>}
          <form onSubmit={go} {...(autoOpen ? ({ inert: "" } as any) : {})} aria-hidden={autoOpen || undefined} style={bubSt()} className={`diy-bub diy-bot card mx-auto flex w-full max-w-md flex-col gap-4 p-6 transition ${autoOpen ? "pointer-events-none invisible select-none" : ""}`} aria-label="Find my website">
            <div><h1 className="font-display text-2xl font-extrabold">Track your website</h1><p className="mt-1 text-sm text-ink-300">Enter the number from the email we sent when you sent your design, and the same email address.</p></div>
            <label className="flex flex-col gap-1.5"><span className="label">Your number</span>
              <span className="input flex items-center gap-0 p-0 focus-within:ring-2 focus-within:ring-brand-400/60">
                <span className="select-none border-r border-ink-600 px-3 py-2.5 font-mono font-bold text-ink-300" aria-hidden>DIY_</span>
                <input aria-label="Your number (the digits after DIY_)" className="min-w-0 flex-1 bg-transparent px-3 py-2.5 font-mono text-[15px] tracking-wider outline-none" inputMode="numeric" autoComplete="off" placeholder="0001" maxLength={6} value={num} onChange={(e) => setNum(e.target.value.replace(/\D/g, ""))} autoFocus={!num} />
              </span>
            </label>
            <label className="flex flex-col gap-1.5"><span className="label">Your email</span><input className="input" type="email" autoComplete="email" value={mail} onChange={(e) => setMail(e.target.value)} placeholder="you@example.com" autoFocus={!!num} /></label>
            {err && <p className="text-[13px] text-red-300" role="alert">{plain(err)}</p>}
            <button type="submit" className="btn btn-pri" disabled={busy || !host || !num || !mail.trim()}>{busy ? "Finding it…" : "Track"}</button>
          </form>
        </div>)}
        {t && (<>
          <section style={bubSt()} className="diy-bub diy-bot card flex flex-col gap-6 p-7 sm:p-8" aria-label="Your website">
            <div className="flex flex-wrap items-start gap-3">
              <div className="min-w-0 flex-1">
                {t.orders && t.orders.length > 1
                  // Several websites sent with the same email: each one opens from here, the one opened now chosen.
                  ? <SiteSwitch cur={t.num} orders={t.orders} />
                  : <span className="mb-1 block font-mono text-sm font-bold tracking-wide text-brand-300">{t.code}</span>}
                <h1 className="font-display text-2xl font-extrabold leading-tight">{t.name}</h1>
                <p className="mt-1.5 text-[13px] text-ink-400">{tpl?.name || t.kind}{themeId ? <> · Theme <b className="font-mono text-ink-200">{themeCode({ id: themeId })}</b></> : null} · sent {fmtDay(t.at)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!!t.purchases?.length && <button type="button" className="btn" onClick={() => setBill(true)}>Purchase details</button>}
                {t.design && <button type="button" className="btn btn-pri" disabled={opening} onClick={openDesign}>{opening ? "Opening…" : "See my design"}</button>}
              </div>
              {bill && !!t.purchases?.length && <PurchaseDetails t={t} onClose={() => setBill(false)} />}
            </div>
            {/* At a glance: how far along it is. */}
            <div className="flex flex-col gap-2.5" aria-hidden>
              <div className="flex items-center gap-2 text-[13px]"><b className="text-ink-100">{steps.filter((x) => x.at).length === steps.length ? "All done" : steps[cur]?.title || ""}</b><span className="ml-auto font-mono text-ink-400">{steps.filter((x) => x.at).length}/{steps.length}</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-ink-800/70"><i className="block h-full rounded-full bg-brand-500 transition-[width] duration-500" style={{ width: `${Math.round((steps.filter((x) => x.at).length / Math.max(1, steps.length)) * 100)}%` }} /></div>
            </div>
          </section>
          {(payOk || payErr || paying === "check") && <p role={payErr ? "alert" : "status"} className={`rounded-lg border px-3 py-2.5 text-sm ${payErr ? "border-red-400/40 bg-red-400/5 text-red-200" : "border-emerald-400/40 bg-emerald-400/5 text-emerald-100"}`}>{paying === "check" ? "Checking your payment…" : payErr ? plain(payErr) : payOk}</p>}
          {t.plan === "self" && !t.deployed && <section style={bubSt()} className="diy-bub diy-bot card flex flex-col gap-5 p-7 sm:p-8" aria-label="Putting your website online">
            <style>{BW_PAGE_CSS}</style>
            <div className="flex items-baseline gap-2"><h2 className="flex-1 text-[17px] font-extrabold">{stopped ? "Putting your website online stopped" : "Putting your website online"}</h2><span className="font-mono text-xl font-extrabold">{Math.round(autoPct)}%</span></div>
            <div className="h-2.5 overflow-hidden rounded-full bg-ink-800/70" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(autoPct)}><i className="block h-full rounded-full bg-brand-500 transition-[width] duration-500" style={{ width: `${autoPct}%` }} /></div>
            <style>{LP_TAB_CSS}</style>
            {/* Two tabs: their own website filling in (beside the steps and about how long is left), and their launch post. */}
            {t.design && <div role="tablist" aria-label="While it's built" className="inline-flex self-start gap-1 rounded-full border border-ink-700 p-1 text-[13px]">
              <button type="button" role="tab" id="bw-tab-site" aria-controls="bw-panel" aria-selected={bwTab === "site"} onClick={() => setBwTab("site")} className={`rounded-full px-3.5 py-1.5 font-semibold transition ${bwTab === "site" ? "bg-brand-500 text-white" : "text-ink-300 hover:text-ink-100"}`}>Your website</button>
              <button type="button" role="tab" id="bw-tab-ready" aria-controls="bw-panel" aria-selected={bwTab === "ready"} onClick={() => setBwTab("ready")} className={`rounded-full px-3.5 py-1.5 font-semibold transition ${bwTab === "ready" ? "bg-brand-500 text-white" : "text-ink-300 hover:text-ink-100"}`}>Get ready</button>
              <button type="button" role="tab" id="bw-tab-post" aria-controls="bw-panel" aria-selected={bwTab === "post"} onClick={() => { setBwTab("post"); markLaunch(); }} className={`rounded-full px-3.5 py-1.5 font-semibold transition ${bwTab === "post" ? "bg-brand-500 text-white" : "text-ink-300 hover:text-ink-100"} ${launchSeen ? "" : "lp-new"}`}><span aria-hidden className={launchSeen ? "" : "lp-spark"}>✦</span> Your launch post{launchSeen ? "" : <span className="sr-only"> (new)</span>}</button>
            </div>}
            <div id="bw-panel" role={t.design ? "tabpanel" : undefined} aria-labelledby={t.design ? (bwTab === "post" ? "bw-tab-post" : bwTab === "ready" ? "bw-tab-ready" : "bw-tab-site") : undefined}>
            {bwTab === "post" && t.design ? <LaunchPost t={t} url="" /> : bwTab === "ready" && t.design ? <GetReady t={t} mail={mail} /> : <div className={`grid items-start gap-5 ${t.design ? "md:grid-cols-[minmax(0,1fr)_15.5rem]" : ""}`}>
              <BuildView t={t} pct={autoPct} stopped={stopped} />
              <div className="flex flex-col gap-4">
                {!stopped && <p className="text-[13.5px] font-semibold text-ink-100" aria-live="off">{etaText(eta, autoPct)}</p>}
                <BuildSteps pct={autoPct} stopped={stopped} />
              </div>
            </div>}
            </div>
            <p className="text-[13px] text-ink-300">{stopped ? plain(autoErr || t.auto?.err || "") : autoStep || t.auto?.step || "Starting…"}</p>
            {stopped ? <button type="button" className="btn btn-pri btn-sm self-start" onClick={() => { if (/from before an update/.test(autoErr)) { reloadForUpdate(true); return; } setAutoErr(""); setAutoGo((n) => n + 1); }}>Try again</button>
              : <TellMe mail={mail} safe={autoPct >= SAFE_PCT} back={cameBack} />}
          </section>}
          {/* Wide screens: what to do now on the left, the timeline beside it. */}
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8">
          <div className="flex min-w-0 flex-col gap-6 lg:gap-8 [&>*]:!my-0">
          {!t.plan && (t.choice === "studio" && !t.approved) && steps[cur] && <section style={bubSt()} className="diy-bub diy-bot card flex flex-col gap-4 p-7 sm:p-8" aria-label="What happens now">
            <span className="text-[12px] font-bold uppercase tracking-wider text-brand-300">Now · step {cur + 1} of {steps.length}</span>
            <h2 className="font-display text-xl font-extrabold leading-snug">{steps[cur].title}</h2>
            {steps[cur].todo && <p className="text-sm text-ink-300">{steps[cur].todo}</p>}
            {steps[cur + 1] && <p className="text-[13px] text-ink-400">Next: <b className="text-ink-200">{steps[cur + 1].title}</b></p>}
            <p className="text-[13px] text-ink-400">We email you as it moves along. Keep this page's link to come back any time.</p>
          </section>}
          {(!!t.confirmed || t.plan === "studio") && t.plan !== "self" && !(!t.plan && t.choice === "self") && host && <BriefCard t={t} host={host} onSent={() => look(host, { num: String(t.num), k: t.k }, true)} />}
          {!t.plan && t.approved && t.choice !== "self" && <section style={bubSt()} className="diy-bub diy-bot card flex flex-col gap-4 p-7 sm:p-8" aria-label="Your website is released">
            <h2 className="text-[17px] font-extrabold">Your website is released</h2>
            <p className="text-sm text-ink-300">It's built, checked and online{t.url ? <> at <b className="text-ink-100">{t.url.replace(/^https:\/\//, "").replace(/\/$/, "")}</b></> : null}.</p>
            {t.url && <a className="btn btn-pri self-start" href={t.url} target="_blank" rel="noopener">View my website ↗</a>}
          </section>}
          {!t.plan && !(t.approved && t.choice !== "self") && <section style={bubSt()} className="diy-bub diy-bot card flex flex-col gap-5 p-7 sm:p-8" aria-label="Choose how it's edited">
            <div><h2 className="text-[17px] font-extrabold">{t.approved ? "Your website is ready. Who edits it from now on?" : "Choose your development style"}</h2><p className="mt-1 text-sm text-ink-300">{t.url ? <>It's online at <a className="text-brand-300 underline" href={t.url} target="_blank" rel="noopener">{t.url.replace(/^https:\/\//, "").replace(/\/$/, "")}</a>. </> : null}{t.approved ? "Choose one, then pay once to finish." : `Edit it yourself: pay once and your website is put online by itself, in a few minutes. Or choose ${assist}: we start on your project as soon as the payment is completed.`}</p></div>
            <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Plan">
              {([["self", "I'll edit it myself", t.prices.self, ["Your own admin page to change text, photos, prices and more", "Connect your own domain yourself (we show you how)", "Up to 3 change requests you can send us", "One payment, no monthly fee"]], ["studio", assist, t.prices.studio, ["Tell us what to change and we do it", "See the changes on a private preview link first", "Up to 3 change requests"]]] as const).map(([k, title, price, pts]) => (
                <button key={k} type="button" role="radio" aria-checked={plan === k} onClick={() => setPlan(k)} className={`diy-chip flex flex-col gap-2 rounded-2xl border-2 p-4 text-left transition ${plan === k ? "border-brand-400 bg-brand-500/10" : "border-ink-700 hover:border-ink-500"}`}>
                  <span className="flex items-baseline gap-2"><b className="flex-1 text-[15px] text-ink-100">{title}</b><span className="font-display text-xl font-extrabold text-ink-100">₹{price.toLocaleString("en-IN")}</span></span>
                  <ul className="flex flex-col gap-1 text-[13px] text-ink-300">{pts.map((x) => <li key={x} className="flex gap-1.5"><span aria-hidden className="text-emerald-400">✓</span>{x}</li>)}</ul>
                </button>
              ))}
            </div>
            {plan && t.pkgs?.length ? (t.waived && t.waivedPkg
              ? <p className="rounded-lg border border-emerald-400/40 bg-emerald-400/5 px-3 py-2.5 text-[13.5px] text-emerald-100">Your package: <b>{({ basic: "Basic", pro: "Pro", ultimate: "Ultimate" } as const)[t.waivedPkg]}</b>, as agreed with {t.studio || diyName()}.</p>
              : <PkgPicker kind={t.kind} pkgs={t.pkgs} value={pkg} onChange={setPkg} />) : null}
            {plan === "studio" && <p className="text-[13px] text-ink-300">We start on your project as soon as the payment is completed.</p>}
            {plan && t.waived ? <div className="flex flex-col gap-2" aria-label="Proceed">
              <p className="text-[13px] text-emerald-300">✓ Your payment has been received by {t.studio || diyName()}.</p>
              <button type="button" className="btn btn-pri self-start" disabled={!!paying} onClick={() => pay("waived")}>{paying === "waived" ? "Starting…" : "Proceed"}</button>
            </div> : plan && (t.gws.length ? (() => {
              // The total, made unmissable: the amount large, what it's made of, and the ways to pay right under it.
              const base = plan === "self" ? t.prices.self : t.prices.studio, add = t.pkgs?.find((x) => x.id === pkg)?.price || 0, inr = (n: number) => "₹" + n.toLocaleString("en-IN");
              const pkgName = pkg ? ({ basic: "Basic", pro: "Pro", ultimate: "Ultimate" } as const)[pkg as "basic" | "pro" | "ultimate"] : "";
              // (the coupon, once the database has checked it for this plan and package)
              const on = cp && cp.for === cpKey ? cp : null, due = on ? on.pay : base + add;
              return <div className="flex flex-col gap-4 rounded-2xl border-2 border-brand-400/60 bg-brand-500/10 p-5 shadow-[0_18px_40px_-24px_rgba(91,108,255,.8)]" aria-label="Pay">
                <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
                  <div className="min-w-0">
                    <span className="block text-[13px] font-semibold text-ink-300">Total to pay</span>
                    {on ? <span className="flex flex-wrap items-baseline gap-x-3"><s className="font-display text-[1.5rem] font-bold leading-none text-ink-400 tabular-nums" aria-label={`Was ${inr(base + add)}`}>{inr(base + add)}</s><span className="block font-display text-[2.6rem] font-extrabold leading-none tracking-tight text-ink-100 tabular-nums">{inr(on.pay)}</span></span>
                      : <span className="block font-display text-[2.6rem] font-extrabold leading-none tracking-tight text-ink-100 tabular-nums">{inr(base + add)}</span>}
                  </div>
                  <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-3 py-1 text-[12.5px] font-semibold text-emerald-200">One-time payment · no monthly fee</span>
                </div>
                <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-t border-ink-700/70 pt-3 text-[13.5px]">
                  <dt className="text-ink-300">{plan === "self" ? "I'll edit it myself" : assist}</dt><dd className="text-right tabular-nums text-ink-100">{inr(base)}</dd>
                  {pkgName && <><dt className="text-ink-300">{pkgName} package</dt><dd className="text-right tabular-nums text-ink-100">{add ? "+ " + inr(add) : "Included"}</dd></>}
                  {on && <><dt className="font-semibold text-emerald-300">Coupon {on.code} · {on.pct}% off</dt><dd className="text-right font-semibold tabular-nums text-emerald-300">− {inr(on.off)}</dd></>}
                </dl>
                {(t.coupons || on) && <div className="flex flex-col gap-1.5">
                  <label htmlFor="diy-coupon" className="text-[13px] font-semibold text-ink-200">Have a coupon code?</label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input id="diy-coupon" className="input h-11 w-48 font-mono uppercase tracking-wider" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20} placeholder="Coupon code" value={cpIn} disabled={!!on || cpBusy} aria-invalid={!!cpErr} aria-describedby={cpErr ? "diy-coupon-err" : undefined}
                      onChange={(e) => { setCpIn(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20)); setCpErr(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyCoupon(); } }} />
                    {on ? <button type="button" className="btn btn-sm" disabled={!!paying} onClick={() => { setCp(null); setCpIn(""); }}>Remove</button>
                      : <button type="button" className="btn btn-sm" disabled={!cpIn.trim() || cpBusy} aria-busy={cpBusy} onClick={() => applyCoupon()}>{cpBusy ? "Checking…" : "Apply"}</button>}
                    {on && <span role="status" className="text-[13px] font-semibold text-emerald-300">Applied: you save {inr(on.off)}.</span>}
                  </div>
                  {cpErr && <p id="diy-coupon-err" role="alert" className="text-[13px] text-red-300">{cpErr}</p>}
                </div>}
                {on && due === 0 ? <div className="flex flex-col gap-2">
                  <span className="text-[13px] font-semibold text-ink-200">Nothing to pay: your coupon covers all of it.</span>
                  <div><button type="button" className="btn btn-pri min-w-[11rem] justify-center py-3 text-[15px]" disabled={!!paying} onClick={() => pay("coupon")}>{paying === "coupon" ? "Starting…" : "Proceed"}</button></div>
                </div> : <div className="flex flex-col gap-2">
                  <span className="text-[13px] font-semibold text-ink-200">Pay securely with</span>
                  <div className="flex flex-wrap gap-2">{t.gws.map((g) => <button key={g} type="button" className="btn btn-pri min-w-[11rem] justify-center py-3 text-[15px]" disabled={!!paying} onClick={() => pay(g)}>{paying === g ? "Opening…" : `Pay ${inr(due)} · ${GW_LABEL[g] || g}`}</button>)}</div>
                </div>}
              </div>;
            })() : <p className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2.5 text-[13px] text-amber-100">Online payment isn't set up yet. We'll contact you about paying; your choice is noted when you tell us.</p>)}
          </section>}
          {t.plan === "self" && <section style={bubSt()} className="diy-bub diy-bot card flex flex-col gap-5 p-7 sm:p-8" aria-label="Your admin page">
            <h2 className="text-[17px] font-extrabold">Edit your website</h2>
            <p className="text-sm leading-relaxed text-ink-300">Open your admin page and sign in with the email you used here. You can change your text, photos and more. To use your own domain, connect it below.</p>
            {t.domain && <p className="flex items-center gap-2 text-sm"><span className="h-2 w-2 rounded-full bg-emerald-400" />Live on <b>{t.domain}</b></p>}
            {!!t.upgrade && <div className="flex flex-col gap-3.5 rounded-2xl border border-brand-400/40 bg-brand-500/5 p-5" aria-label={`Switch to ${assist}`}>
              <p className="text-[13.5px] leading-relaxed text-ink-200"><b className="text-ink-100">Rather have us do it?</b> Switch to <b className="text-ink-100">{assist}</b>: we make all the changes for you, with a private preview first. You pay only the difference: <b className="text-ink-100">₹{t.upgrade.toLocaleString("en-IN")}</b>.</p>
              {t.gws.length ? <div className="flex flex-wrap gap-2">{t.gws.map((g) => <button key={g} type="button" className="btn btn-sm btn-pri" disabled={!!paying} onClick={() => pay(g, "upgrade")}>{paying === g ? "Opening…" : `Pay ₹${t.upgrade!.toLocaleString("en-IN")} · ${GW_LABEL[g] || g}`}</button>)}</div> : <p className="text-[12.5px] text-ink-400">Online payment isn't set up yet. Reply to our email to switch.</p>}
            </div>}
            <div className="flex flex-wrap gap-3">{t.admin && <a className="btn btn-pri" href={t.admin} target="_blank" rel="noopener">Open my admin page ↗</a>}{(t.domain || t.url) && <a className="btn diy-out" href={t.domain ? `https://www.${t.domain}/` : t.url!} target="_blank" rel="noopener">View my website ↗</a>}</div>
            {!!t.deployed && !!t.admin && <p className="text-[12.5px] leading-relaxed text-ink-400">To sign in to your admin page, use the email address you gave us for this website{/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail.trim()) ? <> (<b className="text-ink-200">{mail.trim()}</b>)</> : ""}. We email a one-time code (OTP) to it; enter that code to get in.</p>}
          </section>}
          {!!t.deployed && !!t.url && !!t.design && <section style={bubSt()} className="diy-bub diy-bot card flex flex-col gap-4 p-7 sm:p-8" aria-label="Your launch post">
            <style>{LP_TAB_CSS}</style>
            <h2 className="flex items-center gap-2 text-[17px] font-extrabold"><span aria-hidden className={launchSeen ? "" : "lp-spark"}>✦</span>Share that you're live</h2>
            <div onPointerDown={markLaunch} onFocusCapture={markLaunch}><LaunchPost t={t} url={t.url} /></div>
          </section>}
          {t.plan === "self" && !!t.deployed && !!host && !(t.pkg && t.pkgDef && !inPackage(t.pkgDef, "x-domain", t.pkg, t.kind)) && <section style={bubSt()} className="diy-bub diy-bot card flex flex-col gap-4 p-7 sm:p-8" aria-label="Your own domain">
            <h2 className="text-[17px] font-extrabold">Your own domain</h2>
            <DiyDomainPanel bare conn={{ api: host.api, studio: host.studio, num: +t.num, k: t.k }} />
          </section>}
          {(t.plan === "studio" || t.plan === "self") && <StudioEdits self={t.plan === "self"} t={t} host={host!} onSent={() => host && look(host, { num: String(t.num), k: t.k }, true)} buy={(g) => pay(g, "more")} paying={paying} />}
          </div>
          <div className="lg:sticky lg:top-8 [&>*]:!my-0">
          <section style={bubSt()} className="diy-bub diy-bot card p-7 sm:p-8" aria-label="Progress">
            <h2 className="mb-6 text-[15px] font-extrabold">Where it has got to</h2>
            <ol className="relative flex flex-col gap-0">
              {steps.map((x, i) => {
                const done = !!x.at, now = i === cur;
                return (
                  <li key={x.id} className="relative flex gap-4 pb-7 last:pb-0" aria-current={now ? "step" : undefined}>
                    {i < steps.length - 1 && <span aria-hidden className={`absolute left-[13px] top-7 bottom-0 w-0.5 ${done ? "bg-brand-500/70" : "bg-ink-700"}`} />}
                    <span aria-hidden className={`relative z-10 grid h-7 w-7 flex-none place-items-center rounded-full border-2 text-[12px] font-extrabold ${done ? "border-brand-500 bg-brand-500 text-white" : now ? "border-brand-400 bg-brand-500/15 text-brand-200" : "border-ink-600 text-ink-500"}`}>{done ? "✓" : i + 1}</span>
                    <div className="min-w-0 pt-0.5">
                      <p className={`font-bold ${done || now ? "text-ink-100" : "text-ink-400"}`}>{x.title}{now && <span className="ml-2 rounded-full bg-brand-500/15 px-2 py-0.5 align-middle text-[11px] font-bold text-brand-200">Now</span>}</p>
                      <p className="text-[13px] text-ink-400">{done ? fmtDay(x.at) : x.todo}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
          </div>
          </div>
        </>)}
        </>}
      </main>
      {pv && <PreviewPopup design={pv.design} ver={1} a={pv.a} done onClose={() => setPv(null)} />}
    </div>
  );
}

/** Once the design is confirmed (and they're not editing it themselves): the customer sends their content for the website,
 *  their documents (a filled-in details sheet, a menu, photos…) and notes with text styles. Sending again replaces it. */
function BriefCard({ t, host, onSent }: { t: Track; host: DesignHost; onSent: () => void }) {
  const toast = useToast();
  const sent = t.brief || null;
  const kind = (TEMPLATES[t.kind] ? t.kind : "business") as Kind, typeName = TEMPLATES[kind]?.name || "website";
  const [sheet, setSheet] = useState<File | null>(null), [sheetOk, setSheetOk] = useState<"" | "checking" | "ok">(""), [sheetWhy, setSheetWhy] = useState("");
  const [files, setFiles] = useState<File[]>([]), [body, setBody] = useState("");
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const pickSheet = useRef<HTMLInputElement>(null), pickOther = useRef<HTMLInputElement>(null);
  /** The details sheet is read here first: it must be this kind of website's sheet, with its required answers filled in. */
  const chooseSheet = async (f: File | undefined) => {
    if (!f) return; setErr(""); setSheetWhy(""); setSheet(f); setSheetOk("checking");
    if (f.size > BRIEF_LIMITS.each) { setSheetOk(""); setSheetWhy(`It's larger than ${BRIEF_LIMITS.each / 1e6} MB.`); return; }
    try {
      const doc = await fileDoc(f), c = checkDoc(kind, { name: f.name, doc, text: docText(doc) });
      if (c.ok && c.sheet) { setSheetOk("ok"); return; }
      setSheetOk(""); setSheetWhy(!c.ok && /details sheet/i.test(c.why) ? c.why : `This isn't the details sheet for a ${typeName}. Download it below, fill it in and choose it here.`);
    } catch { setSheetOk(""); setSheetWhy("This file couldn't be read. Use the Word, Excel or text details sheet below."); }
  };
  const addOther = (list: FileList | null) => {
    if (!list) return; setErr(""); const next = [...files];
    for (const f of Array.from(list)) { if (next.length >= BRIEF_LIMITS.files - 1) { setErr(`At most ${BRIEF_LIMITS.files - 1} other documents.`); break; } if (f.size > BRIEF_LIMITS.each) { setErr(`“${f.name}” is larger than ${BRIEF_LIMITS.each / 1e6} MB.`); continue; } if (!next.some((x) => x.name === f.name && x.size === f.size)) next.push(f); }
    if (next.reduce((n, f) => n + f.size, 0) + (sheet?.size || 0) > BRIEF_LIMITS.total) { setErr(`The files come to more than ${BRIEF_LIMITS.total / 1e6} MB together.`); return; }
    setFiles(next);
  };
  const send = async () => {
    if (!sheet || sheetOk !== "ok") return;
    setBusy(true); setErr("");
    try {
      const enc = [{ name: sheet.name, type: sheet.type, data: await fileB64(sheet), kind: "sheet" as const }, ...(await Promise.all(files.map(async (f) => ({ name: f.name, type: f.type, data: await fileB64(f), kind: "other" as const }))))];
      await diyBriefSend(host, { num: t.num, k: t.k, body: body.trim(), files: enc });
      toast("Sent. Thank you! We've been told."); onSent();
    } catch (e: any) { setErr(e?.message || "Couldn't send it. Please try again."); }
    setBusy(false);
  };
  const fileLine = (f: { name: string; size: number; kind?: string; exp?: string; gone?: boolean }, i: number) => (
    <li key={i} className={`rounded-lg border border-ink-700 px-2.5 py-1.5 ${f.gone ? "opacity-60" : ""}`}><b className="font-semibold">{f.name}</b> <span className="text-ink-400">{f.kind === "sheet" ? "· details sheet " : ""}· {fmtSize(f.size)} · {f.gone ? "deleted" : f.exp ? `kept until ${fmtDay(f.exp)}` : ""}</span></li>
  );
  if (sent) return (
    <section style={bubSt()} className="diy-bub diy-bot card flex flex-col gap-3 p-6" aria-label="Your content">
      <div className="flex flex-wrap items-baseline gap-2"><h2 className="flex-1 text-[17px] font-extrabold">Your content is with us</h2><span className="text-[12.5px] text-ink-400">Sent {fmtDay(sent.at)}</span></div>
      {sent.files.length > 0 && <ul className="flex flex-wrap gap-2 text-[13px]">{sent.files.map(fileLine)}</ul>}
      {sent.body.trim() && <div className="rte-body max-h-48 overflow-y-auto rounded-lg border border-ink-700 px-3 py-2 text-[13.5px]" dangerouslySetInnerHTML={{ __html: mdToHtml(sent.body) }} />}
      <p className="text-[12.5px] text-ink-400">What you sent can't be changed. Documents are kept for 3 days, then deleted. To send more documents, attach them to a change request.</p>
    </section>
  );
  return (
    <section style={bubSt()} className="diy-bub diy-bot card flex flex-col gap-4 p-6" aria-label="Send your content">
      <div><h2 className="text-[17px] font-extrabold">Send us your content</h2><p className="mt-1 text-sm text-ink-300">Your design is confirmed. Send your website details sheet, any other documents (photos, menu, price list…) and anything we should know. You can send this once; more documents can go with a change request later.</p></div>
      <div className="flex flex-col gap-2">
        <span className="label">1 · Website details document</span>
        <span className="text-[13px] text-ink-300">The details sheet for a <b className="text-ink-100">{typeName}</b>, filled in. Download it:</span>
        <div className="flex flex-wrap gap-2">{REF_EXT.map((x) => <button key={x} type="button" className="btn btn-sm diy-out" onClick={() => void refSheet(kind, x, null, host, toast)}>↓ {REF_NAME[x]}</button>)}</div>
        <input ref={pickSheet} type="file" accept=".docx,.xlsx,.csv,.txt" className="sr-only" aria-label="Choose your details sheet" onChange={(e) => { void chooseSheet(e.target.files?.[0]); e.target.value = ""; }} />
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-sm btn-pri" onClick={() => pickSheet.current?.click()}>{sheet ? "Choose another" : "Choose the filled-in sheet"}</button>
          {sheet && <span className="text-[13px]"><b className="font-semibold">{sheet.name}</b> <span className={sheetOk === "ok" ? "text-emerald-300" : "text-ink-400"}>{sheetOk === "checking" ? "· checking…" : sheetOk === "ok" ? `· ✓ matches a ${typeName}` : ""}</span></span>}
        </div>
        {sheetWhy && <p role="alert" className="text-[13px] text-amber-200">{sheetWhy}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <span className="label">2 · Other documents (optional)</span>
        <input ref={pickOther} type="file" multiple accept={BRIEF_ACCEPT} className="sr-only" aria-label="Upload other documents" onChange={(e) => { addOther(e.target.files); e.target.value = ""; }} />
        <div role="button" tabIndex={0} className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed border-ink-600 px-4 py-4 text-center text-[13px] text-ink-300 transition hover:border-brand-400" onClick={() => pickOther.current?.click()} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pickOther.current?.click(); } }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); addOther(e.dataTransfer.files); }}>
          <b className="text-ink-100">Choose files, or drop them here</b>
          <span className="text-ink-400">Word, Excel, text, PDF, PowerPoint or pictures · up to {BRIEF_LIMITS.files - 1} files, {BRIEF_LIMITS.each / 1e6} MB each</span>
        </div>
        {files.length > 0 && <ul className="flex flex-col gap-1.5">{files.map((f, i) => <li key={i} className="flex items-center gap-2 rounded-lg border border-ink-700 px-2.5 py-1.5 text-[13px]"><span className="min-w-0 flex-1 truncate"><b className="font-semibold">{f.name}</b> <span className="text-ink-400">{fmtSize(f.size)}</span></span><button type="button" className="text-[12.5px] text-ink-400 underline" onClick={() => setFiles(files.filter((_, k) => k !== i))}>Remove</button></li>)}</ul>}
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="label">3 · Comments</span>
        <RichEditor value={body} onChange={setBody} label="Comments" minRows={6} />
      </div>
      <p className="text-[12.5px] text-ink-400">Documents are kept for 3 days after you send them, then deleted.</p>
      {err && <p role="alert" className="text-[13px] text-red-300">{err}</p>}
      <button type="button" className="btn btn-pri self-start" disabled={busy || sheetOk !== "ok"} title={sheetOk === "ok" ? "" : "Choose your filled-in details sheet first"} onClick={send}>{busy ? "Sending…" : "Send"}</button>
    </section>
  );
}

/** "We edit it for you": the preview link of their website (changes show there before they're published) and up to
 *  DIY_NOTES_MAX change requests, with the Studio's replies: like Share for approval, kept short. */
function StudioEdits({ t, host, onSent, buy, paying, self }: { /** Self edit: they edit it themselves, and may also send us change requests. */ self?: boolean; t: Track; host: DesignHost; onSent: () => void; /** Buys 3 more change requests with this way to pay. */ buy: (gw: string) => void; paying: string }) {
  const toast = useToast();
  const [text, setText] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [att, setAtt] = useState<File[]>([]);
  const pick = useRef<HTMLInputElement>(null);
  const attach = (list: FileList | null) => { if (!list) return; setErr(""); const next = [...att]; for (const f of Array.from(list)) { if (next.length >= 3) { setErr("At most 3 files with a request."); break; } if (f.size > BRIEF_LIMITS.each) { setErr(`“${f.name}” is larger than ${BRIEF_LIMITS.each / 1e6} MB.`); continue; } next.push(f); } setAtt(next); };
  const left = t.left ?? 0, notes = t.notes || [], link = t.preview ? `${location.origin}${location.pathname}#/preview/${t.preview}` : "";
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); if (!text.trim()) return; setBusy(true); setErr("");
    try { const files = att.length ? await Promise.all(att.map(async (f) => ({ name: f.name, type: f.type, data: await fileB64(f) }))) : undefined; const r = await diyNoteSend(host, { num: t.num, k: t.k, body: text.trim(), files }); setText(""); setAtt([]); toast(r.left ? `Sent. ${r.left} request${r.left === 1 ? "" : "s"} left.` : "Sent. That was your last request."); onSent(); }
    catch (x: any) { setErr(x?.message || "Couldn't send it. Try again."); }
    setBusy(false);
  };
  const when = (iso: string) => { try { return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }); } catch { return ""; } };
  return (
    <section style={bubSt()} className="diy-bub diy-bot card flex flex-col gap-6 p-7 sm:p-8" aria-label="Changes">
      <div><h2 className="text-[17px] font-extrabold">{self ? "Need us to change something?" : `${t.studio || diyName()} Assist`}</h2><p className="mt-2 text-sm leading-relaxed text-ink-300">{self ? <>You can edit your website yourself any time. If you'd rather have {t.studio || diyName()} make a change, send a request: you have <b className="text-ink-100">{left} of {t.max ?? 3}</b> change requests left.</> : <>{t.upgradedAt ? "You switched to Assist: we make the changes now. " : ""}{t.studio || diyName()} makes the changes. See them on your preview link, then tell us what else to change: you have <b className="text-ink-100">{left} of {t.max ?? 3}</b> change requests left.</>}</p></div>
      {!self && <div className="flex flex-wrap gap-2">
        {link ? <a className="btn btn-pri" href={link} target="_blank" rel="noopener">Open my preview ↗</a> : <span className="rounded-lg border border-ink-600 px-3 py-2 text-[13px] text-ink-400">Your preview link appears here once we've set it up.</span>}
        {t.url && (t.approved ? <a className="btn" href={t.url} target="_blank" rel="noopener">View my website ↗</a> : <button type="button" className="btn" disabled title="Available once your website is released">View my website ↗</button>)}
      </div>}
      {notes.length > 0 && <ol className="flex flex-col gap-2" aria-label="Requests and replies">{notes.map((n, i) => <li key={i} className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13.5px] ${n.who === "customer" ? "self-end bg-brand-500/15 text-ink-100" : "self-start border border-ink-700 bg-ink-900 text-ink-200"}`}><span className="mb-0.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">{n.who === "customer" ? "You" : t.studio || diyName()} · {when(n.at)}</span><span className="whitespace-pre-line">{n.body}</span>{!!n.files?.length && <span className="mt-1.5 flex flex-wrap gap-1.5">{n.files.map((f, k) => <span key={k} className={`rounded-md border border-current/20 px-2 py-0.5 text-[11.5px] ${f.gone ? "opacity-60" : ""}`}>📎 {f.name}{f.gone ? " · deleted" : f.exp ? ` · kept until ${fmtDay(f.exp)}` : ""}</span>)}</span>}</li>)}</ol>}
      {left > 0 ? <form onSubmit={send} className="flex flex-col gap-3" aria-label="Ask for a change">
        <label className="label" htmlFor="diy-note">Ask for a change</label>
        <textarea id="diy-note" className="input min-h-[5.5rem]" maxLength={2000} placeholder="Say what you'd like changed, and where. Put everything for this round in one request." value={text} onChange={(e) => setText(e.target.value)} />
        <input ref={pick} type="file" multiple accept={BRIEF_ACCEPT} className="sr-only" aria-label="Attach documents" onChange={(e) => { attach(e.target.files); e.target.value = ""; }} />
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-sm diy-out gap-1.5" onClick={() => pick.current?.click()}><svg aria-hidden width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m21.4 11.1-8.8 8.8a5.5 5.5 0 0 1-7.8-7.8l8.8-8.8a3.7 3.7 0 0 1 5.2 5.2l-8.8 8.8a1.8 1.8 0 0 1-2.6-2.6l8.1-8.1" /></svg>Attach documents</button>
          {att.map((f, i) => <span key={i} className="flex items-center gap-1 rounded-lg border border-ink-700 px-2 py-1 text-[12.5px]">{f.name} <span className="text-ink-400">{fmtSize(f.size)}</span><button type="button" aria-label={`Remove ${f.name}`} className="text-ink-400" onClick={() => setAtt(att.filter((_, k) => k !== i))}>×</button></span>)}
          <span className="text-[12px] text-ink-400">Up to 3 files, kept for 3 days.</span>
        </div>
        {err && <p role="alert" className="text-[13px] text-red-300">{err}</p>}
        <button type="submit" className="btn btn-pri mt-2 self-start" disabled={busy || text.trim().length < 3}>{busy ? "Sending…" : `Send request (${left} left)`}</button>
      </form> : <div className="flex flex-col gap-2 rounded-xl border border-brand-400/40 bg-brand-500/5 p-3" aria-label="More change requests">
        <p className="text-[13.5px] text-ink-200">You've used all {t.max ?? 3} change requests.{t.more ? <> Get <b className="text-ink-100">{t.more.requests} more</b> for <b className="text-ink-100">₹{t.more.price.toLocaleString("en-IN")}</b>.</> : " Reply to our email if you need anything else."}</p>
        {t.more && (t.gws.length ? <div className="flex flex-wrap gap-2">{t.gws.map((g) => <button key={g} type="button" className="btn btn-sm btn-pri" disabled={!!paying} onClick={() => buy(g)}>{paying === g ? "Opening…" : `Get ${t.more!.requests} more · ₹${t.more!.price.toLocaleString("en-IN")} · ${GW_LABEL[g] || g}`}</button>)}</div> : <p className="text-[12.5px] text-ink-400">Online payment isn't set up yet. Reply to our email to get more.</p>)}
      </div>}
    </section>
  );
}

/** What each add-on package gives the website's own admin page, in a line, by website type. */
const PKG_BRIEF: Record<string, Record<"basic" | "pro" | "ultimate", string>> = {
  store: { basic: "Edit your products, categories, prices, pages and contact details.", pro: "Everything in Basic, plus customer accounts, GST invoices, video, photo wall, languages and analytics.", ultimate: "Everything in Pro, plus Google & Meta product feeds, customer data, warranty records and your own chat and widget code." },
  restaurant: { basic: "Edit your menu, prices, opening hours, photos and contact details.", pro: "Everything in Basic, plus offers & coupons, customer accounts, reviews, video, languages and analytics.", ultimate: "Everything in Pro, plus online ordering, Google & Meta feeds, customer data and your own chat and widget code." },
  business: { basic: "Edit your services, products, pages, photos and contact details.", pro: "Everything in Basic, plus team, pricing, case studies, enquiries inbox, video, languages and analytics.", ultimate: "Everything in Pro, plus selling online with payments, warranty records and your own chat and widget code." },
  events: { basic: "Edit your event details, schedule, venue, photos and contact details.", pro: "Everything in Basic, plus line-up, sponsors, online payment, video, languages and analytics.", ultimate: "Everything in Pro, plus past editions, enquiries inbox and your own chat and widget code." },
  portfolio: { basic: "Edit your profile, work, skills, photos and contact details.", pro: "Everything in Basic, plus LinkedIn import, video, photo wall, languages and analytics.", ultimate: "Everything in Pro, plus your own chat, badges and widget code." },
};
const PKG_NAME = { basic: "Basic", pro: "Pro", ultimate: "Ultimate" } as const;
/** Tracking page, after choosing who edits it: the add-on package for the website's own admin page. */
function PkgPicker({ kind, pkgs, value, onChange }: { kind: string; pkgs: NonNullable<Track["pkgs"]>; value: "basic" | "pro" | "ultimate"; onChange: (v: "basic" | "pro" | "ultimate") => void }) {
  const brief = PKG_BRIEF[kind] || PKG_BRIEF.business;
  const themes = (n: number) => (n === 0 ? "Every theme to choose from" : n === 1 ? "One theme: your website's current look" : `Up to ${n} themes to choose from`);
  return (
    <div className="flex flex-col gap-2.5" aria-label="Add-on package">
      <div><h3 className="text-[15px] font-extrabold">Add-on: your studio (configuration control panel) page package</h3><p className="mt-0.5 text-[13px] text-ink-300">What you can change yourself in your website’s studio page (its configuration control panel). Pro has everything in Basic; Ultimate has everything in Pro.</p></div>
      <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Package">
        {pkgs.map((p) => (
          <button key={p.id} type="button" role="radio" aria-checked={value === p.id} onClick={() => onChange(p.id)} className={`diy-chip flex flex-col gap-1.5 rounded-2xl border-2 p-4 text-left transition ${value === p.id ? "border-brand-400 bg-brand-500/10" : "border-ink-700 hover:border-ink-500"}`}>
            <span className="flex items-baseline gap-2"><b className="flex-1 text-[15px] text-ink-100">{PKG_NAME[p.id]}</b><span className="font-display text-[15px] font-extrabold text-ink-100">{p.price ? `+₹${p.price.toLocaleString("en-IN")}` : "Included"}</span></span>
            <span className="text-[13px] text-ink-300">{brief[p.id]}</span>
            <span className="text-[12.5px] font-semibold text-ink-200">{themes(p.themes)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Track my web → Purchase details: what the customer paid for, the total, and the bill as a PDF. */
function PurchaseDetails({ t, onClose }: { t: Track; onClose: () => void }) {
  const lines = t.purchases || [], total = lines.reduce((a, l) => a + (+l.amount || 0), 0), inv = t.invoice || undefined;
  const money = (n: number) => "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const when = (iso: string) => { const d = new Date(iso); return isNaN(+d) ? "" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); };
  const last = lines.reduce((a, l) => (l.at > a ? l.at : a), lines[0]?.at || new Date().toISOString());
  const number = (inv?.prefix || "INV-") + t.code;
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);
  const download = async () => { const { downloadInvoice } = await import("../lib/invoicepdf"); downloadInvoice({ cfg: inv, seller: t.studio || diyName(), number, date: last, ref: t.code, to: { name: t.billTo?.name || t.name, email: t.billTo?.email }, lines }); };
  const gst = inv?.gst ? (() => { const r = inv.rate || 18, taxable = lines.reduce((a, l) => a + Math.round(((+l.amount || 0) * 100 / (100 + r)) * 100) / 100, 0); return { r, tax: Math.round((total - taxable) * 100) / 100 }; })() : null;
  // Over the whole page (mounted on the body: a card with effects would otherwise hold it), on a blurred backdrop.
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Purchase details" className="fixed inset-0 z-[80] grid place-items-center bg-black/40 p-4 backdrop-blur-md" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="card flex max-h-[90vh] w-full max-w-lg flex-col gap-4 overflow-auto p-6">
        <div className="flex items-start gap-3"><div className="flex-1"><h2 className="text-lg font-extrabold">Purchase details</h2><p className="text-[12.5px] text-ink-400">{t.code} · {t.name}</p></div><button type="button" className="btn btn-ghost btn-sm" aria-label="Close" onClick={onClose}>✕</button></div>
        <ul className="flex flex-col divide-y divide-ink-700 rounded-xl border border-ink-700">{lines.map((l, i) => <li key={i} className="flex items-start gap-3 px-4 py-3">
          <div className="min-w-0 flex-1"><b className="block text-[14px] text-ink-100">{l.what}</b><span className="text-[12px] text-ink-400">{[when(l.at), l.how].filter(Boolean).join(" · ")}</span></div>
          <span className="whitespace-nowrap text-[14px] font-semibold tabular-nums text-ink-100">{l.amount ? money(l.amount) : "—"}</span></li>)}</ul>
        <div className="flex flex-col gap-1 text-[13.5px]">
          {gst && <div className="flex justify-between text-ink-400"><span>Includes GST ({gst.r}%)</span><span className="tabular-nums">{money(gst.tax)}</span></div>}
          <div className="flex justify-between text-[16px] font-extrabold text-ink-100"><span>Total paid</span><span className="tabular-nums">{money(total)}</span></div>
        </div>
        {total > 0
          ? <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-pri" onClick={download}>Download invoice (PDF)</button><span className="self-center text-[12px] text-ink-400">Invoice no. {number}</span></div>
          : <p className="text-[13px] text-ink-300">You paid {t.studio || diyName()} directly, so there's no online bill here. Ask them if you need one.</p>}
      </div>
    </div>,
    document.body,
  );
}
