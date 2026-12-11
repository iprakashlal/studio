import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { fieldApplies, optionApplies } from "../themes/applies";
import { ADMIN_EXTRAS, PKGS, adminFeatures, applyPackage, capThemes, defaultPkg, pkgThemeList, siteThemeCap, sitePkg, themeCap } from "../lib/projdefaults";
import { ThemeDrawer, ThemeGallery, ThemeSwatch } from "../themes/ThemeGallery";
import { ThemeFromRef } from "./ThemeFromRef";
import { BulkPhotos } from "./BulkPhotos";
import { AdminLookField } from "./AdminLook";
import { SiteWords, Translations } from "./Translations";
import type { Made } from "../lib/themefrom";
import { LinkedInImport } from "./LinkedInImport";
import { pdfToText } from "../lib/pdftext";
import { clearPhotos, fillPhotos, findPhotos, photosUsed, photoWords, type PhotoSet } from "../lib/photoset";
import { accentFromImage } from "../lib/tint";
import { EVERY_THEME, Motifs, Natural, THEMES, type Theme } from "../themes/catalog";
import { COLOUR_KEYS, darkBg, genresOf, savedStyle, styleOnly, themesOfGenre, uiChoice, uiLookOf, uiStylesOf } from "../themes/themestyle";
import { GENES, allowedOf, cleanDna, cleanDnaPrefs, dnaPrefs, newSeed, shuffleDna, type Dna, type DnaPrefs, type GeneKey } from "../themes/dna";
import { putDna, siteDnaFor } from "../themes/dnapos";
import { studioHidden } from "../lib/features";
import { limitThemes } from "../themes/limit";
import { themeCode } from "../themes/codes";
import type { Field as F, TemplateDef } from "../schema/types";
import { staticPageDefault } from "../schema/common";
import { LEGAL_PAGES, a11yChecks, collects, identity, legalPage, makeLegalPage, type LegalKind } from "../lib/legal";
import { getP, setP, clone, vpaOk, paypalOk, httpsOk, hostIs, emailOk, phoneOk } from "../lib/util";
import { AiDraw, aiDrawInEditor } from "../ui/AiDraw";
import { Field, ProgressBar, Toggle, useConfirm, useToast } from "../ui/kit";
import { feedItems } from "../lib/feeds";
import { siteBase } from "../lib/head";
import { GatewayForm, SiteDbSignIn, WhatsAppForm, useSiteDbSigned } from "../pages/Connections";
import { MAIL_KINDS, fromOk } from "../lib/mailtpl";
import { MailTemplateEditor } from "./MailTemplate";
import { RichEditor } from "./RichEditor";

export type EditorCtx = {
  tpl: TemplateDef;
  root: any;
  bump: () => void;
  upload: (file: File) => Promise<{ path: string }>;
  img: (v: any) => string;
  /** True in the site's own admin page. */
  site?: boolean;
  /** The site's own Cloudflare database, when it is hosted on one (for keys kept there). */
  cf?: { api: string; site: string } | null;
  /** Settings → Project defaults: connections are the Studio's own for a website type, kept here. */
  pd?: import("../pages/Connections").Where | null;
};
/** Asks the project view to open "Fill in from a pamphlet". */
export const PAMPHLET_EVENT = "studio:pamphlet";
/** Asks the project view to open "Add reviews from Google". */
export const GOOGLE_EVENT = "studio:google-reviews";
/** Asks the live preview to show a page: detail { file }. */
export const PREVIEW_PAGE_EVENT = "studio:preview-page";
/** Brings one part of a page into view in the live preview (detail: { file?, part? }); the page is opened first when it isn't the one shown. */
export const PREVIEW_PART_EVENT = "studio:preview-part";
export const Ctx = createContext<EditorCtx>(null as any);
const useCtx = () => useContext(Ctx);

export const SHAPES: [string, string][] = [["circle", "Circle"], ["square", "Square"], ["triangle", "Triangle"], ["diamond", "Diamond"], ["ring", "Ring"], ["hexagon", "Hexagon"], ["half", "Half circle"], ["pill", "Pill"]];
const openItems = new Set<string>();
/** Opens a list item (by its key, "hero.work.items#2") so its fields render; used by click-to-edit. */
export const openListItem = (key: string) => openItems.add(key);

function checkMsg(kind: string | undefined, v: string): string | undefined {
  if (!kind || !v) return;
  if (kind === "vpa" && !vpaOk(v)) return "This doesn't look like a UPI ID (name@bank).";
  if (kind === "paypal" && !paypalOk(v)) return "Use only the PayPal.me username: letters and numbers.";
  if (kind === "https" && !httpsOk(v)) return "Use a full https:// link.";
  if (kind === "razorpay" && (!httpsOk(v) || !hostIs(v, /(^|\.)razorpay\.com$|(^|\.)rzp\.io$/i))) return "This isn't a razorpay.com or rzp.io link. Check it before saving.";
  if (kind === "stripe" && (!httpsOk(v) || !hostIs(v, /(^|\.)stripe\.com$/i))) return "This isn't a stripe.com link. Check it before saving.";
  if (kind === "email" && !emailOk(v)) return "This doesn't look like an email address.";
  if (kind === "phone" && !phoneOk(v)) return "Use digits with the country code, e.g. +91 98765 43210.";
}

/** Text boxes whose words don't show on the page as text (addresses, codes, keys): no colour button there. */
const NO_INK = /(url|href|link|email|phone|mobile|whats|slug|domain|vpa|upi|gstin|pan|code|css|html|js|id|key|token|secret|password|handle|username|map|embed|src|file|path|color|colour|lang|currency|pin|zip|date|time|verification)$/i;
export const canInk = (path: string) => !/^feeds\./.test(path) && !NO_INK.test(path.split(".").pop() || "");
const INK_HEX = /^#[0-9a-f]{6}$/i;
/** Words as the site matches them for colours (assets/fx.js tcNorm): case, spaces, quotes and dashes don't count. */
const inkNorm = (t: string) => String(t).replace(/[*_\u201c\u201d"\u2018\u2019']/g, "").replace(/[\u2013\u2014\u2012\u2212-]/g, "-").replace(/\s+/g, "").toLowerCase();
/** The page colours text by its words, so the same words kept in two places (the shop's name and a hero title that repeats
 *  it) are one piece of text on the page: a colour picked for one is given to the others that already carry a colour of
 *  their own, or one of them would win over the other. */
function inkSameWords(root: any, self: any, sk: string, words: string, colour: string) {
  const want = inkNorm(words); if (!want) return;
  (function walk(o: any, d: number) {
    if (!o || typeof o !== "object" || d > 9) return;
    if (Array.isArray(o)) { o.forEach((x) => walk(x, d + 1)); return; }
    for (const key of Object.keys(o)) {
      const v = o[key];
      if (typeof v === "string" && !(o === self && key === sk) && typeof o[key + "Ink"] === "string" && o[key + "Ink"] && inkNorm(v) === want) o[key + "Ink"] = colour;
      else if (v && typeof v === "object" && key !== "code" && key !== "i18n" && key !== "cms") walk(v, d + 1);
    }
  })(root, 0);
}
/** A colour for one piece of text. It is kept beside the text (title → titleInk) so it follows the item when a list is moved or copied. */
function TextInk({ obj, k, label }: { obj: any; k: string; label: string }) {
  const { bump, root } = useCtx();
  const ck = k + "Ink", cur = String(getP(obj, ck) ?? ""), on = INK_HEX.test(cur);
  return (
    <span className="mt-1 flex shrink-0 items-center gap-1" data-ink-ctl>
      <label className="icon-btn relative cursor-pointer" title={on ? "Text colour (click to change)" : "Choose a colour for this text"}>
        <span aria-hidden className="text-[13px] font-bold leading-none" style={{ borderBottom: `3px solid ${on ? cur : "currentColor"}`, paddingBottom: 1 }}>A</span>
        <input type="color" aria-label={`Text colour: ${label}`} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" value={on ? cur : "#ffffff"} onChange={(e) => { setP(obj, ck, e.target.value); inkSameWords(root, getP(obj, k.split(".").slice(0, -1).join(".")) ?? obj, k.split(".").pop()!, String(getP(obj, k) ?? ""), e.target.value); bump(); }} />
      </label>
      {on && <button type="button" className="icon-btn" title="Back to the theme's colour" aria-label={`Use the theme's colour for ${label}`} onClick={() => { setP(obj, ck, ""); inkSameWords(root, getP(obj, k.split(".").slice(0, -1).join(".")) ?? obj, k.split(".").pop()!, String(getP(obj, k) ?? ""), ""); bump(); }}>↺</button>}
    </span>
  );
}
/** The same for one line of a list of lines; kept as lines Inks = { "<line>": "#hex" } so reordering never mixes them up. */
function LineInk({ obj, k, line, label }: { obj: any; k: string; line: string; label: string }) {
  const { bump } = useCtx();
  const ck = k + "Inks", map: Record<string, string> = getP(obj, ck) && typeof getP(obj, ck) === "object" ? getP(obj, ck) : {};
  const cur = String(map[line] ?? ""), on = INK_HEX.test(cur);
  const put = (v: string) => { const m = { ...map }; if (v) m[line] = v; else delete m[line]; setP(obj, ck, m); bump(); };
  return (
    <span className="mt-1 flex shrink-0 items-center gap-1" data-ink-ctl>
      <label className="icon-btn relative cursor-pointer" title={on ? "Text colour (click to change)" : "Choose a colour for this line"}>
        <span aria-hidden className="text-[13px] font-bold leading-none" style={{ borderBottom: `3px solid ${on ? cur : "currentColor"}`, paddingBottom: 1 }}>A</span>
        <input type="color" aria-label={`Text colour: ${label}`} disabled={!line.trim()} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" value={on ? cur : "#ffffff"} onChange={(e) => put(e.target.value)} />
      </label>
      {on && <button type="button" className="icon-btn" title="Back to the theme's colour" aria-label={`Use the theme's colour for ${label}`} onClick={() => put("")}>↺</button>}
    </span>
  );
}

/** Bold, italic, underline and size for one piece of text, kept beside it like its colour (title → titleFx = "b i 120").
 *  The site's script puts it on the text wherever it shows (assets/fx.js tcStyle). */
const FX_OK = /^(?:[biu]|\d{2,3})(?: (?:[biu]|\d{2,3}))*$/;
const FX_SIZES: [string, string][] = [["", "Size"], ["85", "Smaller"], ["115", "Larger"], ["135", "Much larger"], ["165", "Big"], ["200", "Huge"]];
const fxRead = (v: unknown) => { const w = typeof v === "string" && FX_OK.test(v.trim()) ? v.trim().split(" ") : []; return { b: w.includes("b"), i: w.includes("i"), u: w.includes("u"), s: w.find((x) => /^\d+$/.test(x)) || "" }; };
const fxWrite = (o: { b: boolean; i: boolean; u: boolean; s: string }) => [o.b && "b", o.i && "i", o.u && "u", o.s].filter(Boolean).join(" ");
function FxBar({ value, onChange, label, disabled }: { value: unknown; onChange: (v: string) => void; label: string; disabled?: boolean }) {
  const o = fxRead(value), on = o.b || o.i || o.u || !!o.s, set = (p: Partial<typeof o>) => onChange(fxWrite({ ...o, ...p }));
  const tog = (k: "b" | "i" | "u", txt: string, cls: string, name: string) => (
    <button type="button" className={`grid h-8 w-8 place-items-center rounded-lg border text-[14px] leading-none transition ${o[k] ? "border-brand-500 bg-brand-500 text-white" : "border-ink-700 text-ink-300 hover:border-ink-500 hover:text-ink-100"}`}
      aria-pressed={o[k]} aria-label={`${name}: ${label}`} title={name} disabled={disabled} onClick={() => set({ [k]: !o[k] })}><span className={cls}>{txt}</span></button>
  );
  return (
    <div data-ink-ctl className={`basis-full items-center gap-1.5 ${on ? "flex" : "hidden group-focus-within/tx:flex"}`} role="group" aria-label={`Text style: ${label}`}>
      {tog("b", "B", "font-extrabold", "Bold")}{tog("i", "I", "font-serif italic", "Italic")}{tog("u", "U", "underline underline-offset-2", "Underline")}
      <select className="h-8 rounded-lg border border-ink-700 bg-transparent px-2 text-[12.5px] text-ink-200" aria-label={`Text size: ${label}`} title="Text size" disabled={disabled} value={o.s} onChange={(e) => set({ s: e.target.value })}>
        {FX_SIZES.map(([v, l]) => <option key={v} value={v}>{v ? l : "Standard size"}</option>)}
      </select>
      {on && <button type="button" className="text-[12px] text-ink-400 underline hover:text-ink-100" onClick={() => onChange("")}>Plain</button>}
    </div>
  );
}
function TextFx({ obj, k, label }: { obj: any; k: string; label: string }) {
  const { bump } = useCtx();
  return <FxBar value={getP(obj, k + "Fx")} label={label} onChange={(v) => { setP(obj, k + "Fx", v); bump(); }} />;
}
function LineFx({ obj, k, line, label }: { obj: any; k: string; line: string; label: string }) {
  const { bump } = useCtx();
  const ck = k + "Fxs", map: Record<string, string> = getP(obj, ck) && typeof getP(obj, ck) === "object" ? getP(obj, ck) : {};
  return <FxBar value={map[line]} label={label} disabled={!line.trim()} onChange={(v) => { const m = { ...map }; if (v) m[line] = v; else delete m[line]; setP(obj, ck, m); bump(); }} />;
}

/** The product feed's links and what to do with them: copy, open, and the page in each service where it is added. */
function FeedLinks() {
  const { root, tpl, site, cf } = useCtx();
  const toast = useToast();
  const here = site && typeof location !== "undefined" ? new URL("./", location.href).href : "";
  const base = siteBase(root, here);
  const items = base ? feedItems(tpl.id, root, base) : [];
  const noPic = items.filter((i) => !i.image).length;
  // A site on its own Cloudflare database serves the feed live from there (always current); any other site has the files beside its pages.
  const live = cf?.api && cf.site ? `${cf.api.replace(/\/+$/, "")}/feed/${encodeURIComponent(cf.site)}/` : "";
  const q = live && !siteBase(root) && base ? "?base=" + encodeURIComponent(base) : "";
  const url = (f: string) => (live ? live + f + q : base ? base + "feeds/" + f : "");
  const copy = (u: string, what: string) => navigator.clipboard?.writeText(u).then(() => toast(what + " link copied."), () => toast("Couldn't copy: select the link and copy it.", "bad"));
  const row = (f: string, label: string, note: string) => { const u = url(f); return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-ink-700 p-3">
      <div className="flex items-baseline justify-between gap-2"><b className="text-[13.5px]">{label}</b><span className="text-[11.5px] text-ink-400">{note}</span></div>
      {u ? <div className="flex items-stretch gap-1.5"><input className="input min-w-0 flex-1 py-1.5 font-mono text-[12px]" readOnly value={u} onFocus={(e) => e.currentTarget.select()} aria-label={label + " link"} />
        <button type="button" className="btn btn-sm" onClick={() => copy(u, label)}>Copy</button><a className="btn btn-ghost btn-sm" href={u} target="_blank" rel="noopener">Open</a></div>
        : <p className="text-[12.5px] text-amber-200">Set your site's address under SEO → Site address (or publish the site) to get this link.</p>}
    </div>); };
  return (
    <div className="flex flex-col gap-3">
      {base && <p className={`rounded-lg border px-3 py-2 text-[12.5px] ${items.length ? "border-ink-700 text-ink-300" : "border-amber-400/40 text-amber-100"}`}>
        {items.length ? <>{items.length} {tpl.id === "restaurant" ? "dish" + (items.length === 1 ? "" : "es") : "product" + (items.length === 1 ? "" : "s")} in the feed{noPic ? <>. <b className="text-amber-200">{noPic} without a photo</b>: Google and Meta need one for each, so add photos to list them all</> : ""}.</>
          : tpl.id === "restaurant" ? "No dish with a name and a price yet." : "No product with a name and a price yet (sample products are left out)."}
        {!live && " The feed files are updated each time you save here or publish."}</p>}
      {row("google.xml", "Google feed", "Google Merchant Center · Meta can use it too")}
      {row("meta.csv", "Meta feed", "Facebook & Instagram Shops")}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-xl border border-ink-700 p-3 text-[12.5px] text-ink-300">
          <b className="text-[13.5px] text-ink-100">Google Shopping</b>
          <ol className="list-decimal space-y-0.5 pl-4"><li>Copy the Google feed link.</li><li>In Merchant Center: <b>Add products → Add products from a file → Add a link to your file</b>.</li><li>Paste it and choose <b>Daily</b>.</li></ol>
          <a className="btn btn-pri btn-sm self-start" href="https://merchants.google.com/mc/products/sources" target="_blank" rel="noopener" onClick={() => url("google.xml") && copy(url("google.xml"), "Google feed")}>Copy link & open Merchant Center ↗</a>
        </div>
        <div className="flex flex-col gap-2 rounded-xl border border-ink-700 p-3 text-[12.5px] text-ink-300">
          <b className="text-[13.5px] text-ink-100">Facebook & Instagram</b>
          <ol className="list-decimal space-y-0.5 pl-4"><li>Copy the Meta feed link.</li><li>In Commerce Manager: <b>Catalogue → Data sources → Add items → Data feed → Scheduled feed</b>.</li><li>Paste it and choose <b>Daily</b>. Instagram uses the same catalogue.</li></ol>
          <a className="btn btn-pri btn-sm self-start" href="https://business.facebook.com/commerce/" target="_blank" rel="noopener" onClick={() => url("meta.csv") && copy(url("meta.csv"), "Meta feed")}>Copy link & open Commerce Manager ↗</a>
        </div>
      </div>
    </div>
  );
}

/** A grid row of one-line boxes and switches, none with a hint under it. */
const gridFlat = (fields: F[]) => fields.every((x: any) => ["text", "number", "select", "color", "toggle"].includes(x.t) && !x.hint && !x.rich && !x.code && !x.ml && !x.warn);

export function FieldView({ f, obj, base }: { f: F; obj: any; base: string }) {
  const ctx = useCtx(); const { bump, root, tpl } = ctx;
  const id = `f-${base}-${"path" in f ? f.path : ""}`.replace(/[^\w-]/g, "_");
  const val = "path" in f ? getP(obj, f.path) : undefined;
  const set = (v: any) => {
    if ("path" in f) setP(obj, f.path, v);
    bump();
  };

  switch (f.t) {
    case "when": {
      const v = String(getP(f.local ? obj : root, f.path) ?? "");
      if (f.isAny ? !f.isAny.includes(v) : f.notAny ? f.notAny.includes(v) : f.is !== undefined ? v !== f.is : v === f.not) return null;
      return <>{f.fields.map((x, i) => <FieldView key={i} f={x} obj={obj} base={base} />)}</>;
    }
    case "grid":
      return (
        // A switch beside a labelled box lines up with the box itself (below the label's line), not stretched to the row's height.
        // A row of plain boxes with nothing written under them lines up along the boxes' bottom edge, so a label that
        // wraps onto a second line (or a switch with a long name) doesn't push its box out of line with its neighbours.
        <div className={`grid gap-3.5 ${gridFlat(f.fields) ? "items-end" : f.fields.some((x) => x.t === "toggle") && f.fields.some((x) => x.t !== "toggle") ? "items-start" : ""} ${f.cols === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : f.cols === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
          {f.fields.map((x, i) => x.t === "toggle" && f.fields.some((y) => y.t !== "toggle") ? <div key={i} className={`min-w-0 [&>label]:min-h-[46px] ${gridFlat(f.fields) ? "" : "sm:pt-[26px]"}`}><FieldView f={x} obj={obj} base={base} /></div> : <FieldView key={i} f={x} obj={obj} base={base} />)}
        </div>
      );
    case "translations":
      return <Translations root={root} bump={bump} />;
    case "feedLinks":
      return <FeedLinks />;
    case "siteWords":
      return <SiteWords root={root} bump={bump} />;
    case "mailtpl":
      return <MailTplField kind={f.kind} subject={f.subject} />;
    case "note":
      if (f.studio && ctx.site) return null;
      return <p className={`rounded-lg border px-3 py-2.5 text-[13px] ${f.tone === "warn" ? "border-amber-400/40 bg-amber-400/5 text-amber-100" : "border-ink-700 bg-ink-850 text-ink-300"}`}>{f.text}</p>;
    case "text":
      if (f.ml) {
        return (
          <Field label={f.label} htmlFor={id} hint={f.hint || "Enter starts a new line."}>
            <div className="group/tx flex flex-wrap items-start gap-1.5">
              <div className="min-w-0 flex-1"><GrowText id={id} value={val ?? ""} ph={f.ph} onChange={set} /></div>
              {canInk(f.path) && <><TextInk obj={obj} k={f.path} label={f.label} /><TextFx obj={obj} k={f.path} label={f.label} /></>}
            </div>
          </Field>
        );
      }
      return (
        <Field label={f.label} htmlFor={id} hint={f.show ? f.show(String(val ?? "")) : f.hint} warn={checkMsg(f.check, String(val ?? ""))}>
          <div className="group/tx flex flex-wrap items-start gap-1.5">
            <input id={id} className="input min-w-0 flex-1" value={val ?? ""} placeholder={f.ph} spellCheck={!f.check} onChange={(e) => set(e.target.value)} />
            {!f.check && canInk(f.path) && <><TextInk obj={obj} k={f.path} label={f.label} /><TextFx obj={obj} k={f.path} label={f.label} /></>}
          </div>
        </Field>
      );
    case "date":
      return (
        <Field label={f.label} htmlFor={id} hint={f.hint}>
          <input id={id} className="input" type="date" value={/^\d{4}-\d{2}-\d{2}$/.test(String(val ?? "")) ? val : ""} onChange={(e) => set(e.target.value)} />
        </Field>
      );
    case "textarea":
      return (
        <Field label={f.label} htmlFor={id} hint={f.hint}>
          {f.pdf && <PdfFill id={id} has={!!String(val ?? "").trim()} onText={(r, mode) => {
            set(mode === "add" && String(val ?? "").trim() ? String(val).replace(/\s+$/, "") + "\n\n" + r.text : r.text);
            const t = getP(obj, "title");
            if (r.title && (!String(t ?? "").trim() || /^(new page|untitled page)$/i.test(String(t)))) { setP(obj, "title", r.title); bump(); }
          }} />}
          {f.rich ? <RichEditor id={id} value={String(val ?? "")} onChange={set} label={f.label} minRows={f.rows || 14} /> : <div className="group/tx flex flex-wrap items-start gap-1.5">
          <textarea id={id} className={`input min-w-0 flex-1 min-h-[84px] resize-y leading-relaxed${f.code ? " font-mono text-[13px]" : ""}${f.code ? " whitespace-pre" : ""}`} rows={f.rows || 3} value={val ?? ""} placeholder={f.ph} spellCheck={f.code ? false : undefined} autoCapitalize={f.code ? "off" : undefined} autoCorrect={f.code ? "off" : undefined} wrap={f.code ? "off" : undefined}
            onKeyDown={f.code ? (e) => { if (e.key !== "Tab" || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return; e.preventDefault(); const el = e.currentTarget, a = el.selectionStart, b = el.selectionEnd; set(el.value.slice(0, a) + "  " + el.value.slice(b)); requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = a + 2; }); } : undefined}
            onChange={(e) => set(e.target.value)} />
            {!f.code && !f.pdf && canInk(f.path) && <><TextInk obj={obj} k={f.path} label={f.label} /><TextFx obj={obj} k={f.path} label={f.label} /></>}
          </div>}
        </Field>
      );
    case "number":
      return (
        <Field label={f.label} htmlFor={id} hint={f.hint}>
          <input id={id} type="number" className="input tabular-nums" min={f.min} step={f.step ?? "any"} value={val ?? 0} onChange={(e) => set(e.target.value === "" ? 0 : Number(e.target.value))} />
        </Field>
      );
    case "select": {
      // Theme & layout: a dropdown that does nothing on this theme's page style is left out, and so is a choice that does nothing (the one picked always shows).
      const tk = /^theme\./.test(f.path) ? f.path.slice(6) : "";
      if (tk && !fieldApplies(tpl.id, root?.theme, tk)) return null;
      return (
        <Field label={f.label} htmlFor={id}>
          {(() => {
            // Choices kept for the Studio's editor stay out of a site's own admin page, unless the Studio allowed them for this site.
            const allow: string[] = Array.isArray(ctx.root?.cms?.allow) ? ctx.root.cms.allow : [];
            const opts = f.options.filter((o) => typeof o === "string" || !ctx.site || !o.studio || (!!o.siteIf && allow.includes(o.siteIf)))
              .filter((o) => { const v = typeof o === "string" ? o : o.value; return !tk || v === (val ?? "") || optionApplies(tpl.id, root?.theme, tk, v); });
            const cur = val ?? "", shown = opts.some((o) => (typeof o === "string" ? o : o.value) === cur) ? cur : opts.length ? (typeof opts[0] === "string" ? opts[0] : opts[0].value) : cur;
            return <select id={id} className="input" value={shown} onChange={(e) => { for (const a of f.also ? ([] as { path: string; value: any }[]).concat(f.also) : []) setP(obj, a.path, a.value); set(e.target.value); }}>
              {opts.map((o) => (typeof o === "string" ? <option key={o} value={o}>{o[0].toUpperCase() + o.slice(1)}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
            </select>;
          })()}
        </Field>
      );
    }
    case "ref": {
      const list: any[] = getP(root, f.source) || [];
      return (
        <Field label={f.label} htmlFor={id}>
          <select id={id} className="input" value={val ?? ""} onChange={(e) => set(e.target.value)}>
            <option value="">{f.empty || "None"}</option>
            {list.map((o) => <option key={o[f.valueKey]} value={o[f.valueKey]}>{o[f.labelKey]}</option>)}
          </select>
        </Field>
      );
    }
    case "toggle":
      return <Toggle id={id} label={f.label} checked={val === undefined || val === null ? !!f.def : !!val} onChange={set} />;
    case "range":
      return (
        <Field label={f.label} htmlFor={id}>
          <div className="flex items-center gap-3">
            <input id={id} type="range" className="flex-1 accent-brand-500" min={f.min} max={f.max} step={f.step} value={val ?? 0} onChange={(e) => set(Number(e.target.value))} />
            <output className="w-12 text-right font-mono text-xs">{val}{f.unit}</output>
          </div>
        </Field>
      );
    case "color": {
      const bp = f.border, bv = bp ? String(getP(obj, bp) ?? "") : "", bOn = bv === "on";
      const aside = bp ? (
        <label className="relative flex cursor-pointer items-center gap-1.5 text-[11.5px] font-semibold text-ink-300" title={bv ? (bOn ? "Border shown" : "No border") : "The theme's own border; switch to choose"}>
          <span>Border</span>
          <input type="checkbox" className="peer sr-only left-0 top-0" aria-label={`Border: ${f.label}`} checked={bOn} onChange={(e) => { setP(obj, bp, e.target.checked ? "on" : "off"); bump(); }} />
          <span aria-hidden className={`relative h-4 w-7 flex-none rounded-full transition peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400 after:absolute after:left-[2px] after:top-[2px] after:h-3 after:w-3 after:rounded-full after:bg-white after:transition ${bOn ? "bg-brand-500 after:translate-x-3" : bv ? "bg-ink-600" : "bg-ink-700 opacity-70"}`} />
          {bv && <button type="button" className="text-ink-500 hover:text-ink-100" title="Back to the theme's own border" aria-label={`Theme's own border: ${f.label}`} onClick={(e) => { e.preventDefault(); setP(obj, bp, ""); bump(); }}>↺</button>}
        </label>) : undefined;
      return (
        <Field label={f.label} htmlFor={id} aside={aside}>
          <div className="flex gap-2">
            {/* No colour chosen: the swatch shows "none" (a struck-through tile), not black. */}
            <span className="relative flex-none">
              <input type="color" aria-label={`${f.label} picker`} className="block h-[46px] w-10 cursor-pointer rounded-lg border border-ink-600 bg-ink-950 p-0" value={/^#[0-9a-f]{6}$/i.test(val) ? val : "#000000"} onChange={(e) => set(e.target.value)} />
              {!/^#[0-9a-f]{6}$/i.test(val || "") && <span aria-hidden data-no-colour className="pointer-events-none absolute inset-[3px] rounded-md border border-dashed border-ink-500 bg-ink-900" style={{ backgroundImage: "linear-gradient(to top right, transparent calc(50% - 1px), rgb(248 113 113 / .9) calc(50% - 1px), rgb(248 113 113 / .9) calc(50% + 1px), transparent calc(50% + 1px))" }} />}
            </span>
            <ColorText id={id} value={val} onValid={set} />
          </div>
        </Field>
      );
    }
    case "colorKey": {
      const theme = getP(root, tpl.themePath) || {};
      return (
        <div className="flex flex-col gap-1.5">
          <span className="label">{f.label}</span>
          <div role="radiogroup" aria-label={f.label} className="flex flex-wrap gap-2">
            {tpl.colorKeys.map((c) => (
              <button key={c.key} type="button" role="radio" aria-checked={val === c.key} title={c.label} aria-label={c.label}
                onClick={() => set(c.key)} style={{ background: theme[c.key] }}
                className={`h-8 w-8 rounded-lg border-2 ${val === c.key ? "border-white ring-2 ring-brand-500" : "border-ink-600"}`} />
            ))}
          </div>
        </div>
      );
    }
    case "shape": {
      const pack = Motifs.resolve(getP(root, tpl.themePath) || {}, "tech");
      const names = Motifs.names(pack);
      return (
        <div className="flex flex-col gap-1.5">
          <span className="label">{f.label}</span>
          <div role="radiogroup" aria-label={f.label} className="flex flex-wrap gap-2">
            {SHAPES.map(([k, l], i) => {
              const name = names[i] || l;
              return (
                <button key={k} type="button" role="radio" aria-checked={val === k} title={name} aria-label={name} onClick={() => set(k)}
                  className={`grid place-items-center rounded-lg border ${names.length ? "h-12 w-12" : "h-10 w-10"} ${val === k ? "border-brand-500 bg-brand-500/15 text-brand-300" : "border-ink-600 bg-ink-950 text-ink-400"}`}>
                  {names.length
                    ? <span className="block h-8 w-8" style={{ ["--mo2" as any]: "#FFC83A" }} dangerouslySetInnerHTML={{ __html: Motifs.svg(pack, k) }} />
                    : <span className={`shp ${k}`} style={{ width: 18, height: 18, background: "currentColor" }} />}
                </button>
              );
            })}
          </div>
        </div>
      );
    }
    case "image":
      return <ImageField id={id} label={f.label} hint={f.hint} value={val} onChange={set} ai={canDraw(f.path)} />;
    case "videoFile":
      return <VideoFileField id={id} label={f.label} hint={f.hint} value={val} onChange={set} />;
    case "connection":
      return <ConnectionField kind={f.kind} />;
    case "fontFile":
      return <FontFileField id={id} label={f.label} hint={f.hint} value={val} onChange={set} />;
    case "images":
      return <ImagesField id={id} label={f.label} hint={f.hint} value={Array.isArray(val) ? val : []} onChange={set} ai={canDraw(f.path)} />;
    case "strings":
      return <StringsField f={f} arr={Array.isArray(val) ? val : []} set={set} id={id} obj={obj} />;
    case "list":
      return <ListField f={f} obj={obj} base={base} />;
    case "themes":
      return <ThemesField />;
    case "themeStyle":
      return <ThemeStyleField />;
    case "dna":
      return <DnaField />;
    case "paletteFrom":
      return <PaletteFromField />;
    case "adminThemes":
      return <AdminThemesField />;
    case "adminSections":
      return <AdminSectionsField />;
    case "codeTemplate":
      return <CodeTemplateField />;
    case "code":
      return <CodeBox label={f.label} hint={f.hint || ""} value={String(getP(obj, f.path) ?? "")} onSave={(v) => { setP(obj, f.path, v); bump(); }} />;
    case "placePick":
      return <PlacePick f={f} obj={obj} />;
    case "bulkPhotos":
      return <BulkPhotos kind={f.kind} />;
    case "adminLook":
      return <AdminLookField />;
    case "legalPages":
      return <LegalPagesField />;
    case "a11yCheck":
      return <A11yCheckField />;
    case "previewPages":
      return (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-brand-500/40 bg-brand-500/5 p-3">
          <p className="min-w-0 flex-[1_1_100%] text-[13px] text-ink-300">{f.text || "See it in the live preview:"}</p>
          {f.pages.map((pg) => <button key={pg.file} type="button" className="btn btn-sm" onClick={() => dispatchEvent(new CustomEvent(PREVIEW_PAGE_EVENT, { detail: { file: pg.file } }))}>{pg.label}</button>)}
        </div>
      );
    case "googleReviews":
      return (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-brand-500/40 bg-brand-500/5 p-3">
          <p className="min-w-0 flex-1 text-[13px] text-ink-300">Show your Google reviews here, with the stars you choose, the reviewer's name and your Google rating.</p>
          <button type="button" className="btn btn-sm btn-pri" onClick={() => dispatchEvent(new CustomEvent(GOOGLE_EVENT))}>Add reviews from Google</button>
        </div>
      );
    case "pamphlet":
      return (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-brand-500/40 bg-brand-500/5 p-3">
          <p className="min-w-0 flex-1 text-[13px] text-ink-300">{f.text || "Have a product pamphlet or brochure? Upload it and the products are filled in for you."}</p>
          <button type="button" className="btn btn-sm btn-pri" onClick={() => dispatchEvent(new CustomEvent(PAMPHLET_EVENT))}>{f.button || "Fill in from a pamphlet"}</button>
        </div>
      );
    case "linkedin":
      return <LinkedInImport root={root} bump={bump} />;
    case "presets":
      return (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {f.presets.map((p) => (
            <button key={p.name} type="button" className="flex flex-col gap-2 rounded-xl border border-ink-600 bg-ink-950 p-2.5 text-left text-[13px] font-bold hover:border-brand-500"
              onClick={() => {
                Object.assign(getP(root, f.target), p.values);
                bump();
              }}>
              <span className="flex h-7 overflow-hidden rounded-md">{Object.values(p.values).slice(0, 6).map((c, i) => <i key={i} className="flex-1" style={{ background: c }} />)}</span>
              {p.name}
            </button>
          ))}
        </div>
      );
  }
}

function ColorText({ id, value, onValid }: { id: string; value: string; onValid: (v: string) => void }) {
  const [txt, setTxt] = useState(value);
  const last = useRef(value);
  if (value !== last.current) {
    last.current = value;
    if (txt !== value) setTxt(value);
  }
  return <input id={id} className="input min-w-0 !px-2 font-mono text-[12.5px]" maxLength={7} spellCheck={false} placeholder="None" value={txt ?? ""} onChange={(e) => { setTxt(e.target.value); if (/^#[0-9a-f]{6}$/i.test(e.target.value)) { last.current = e.target.value; onValid(e.target.value); } }} />;
}

function useUpload() {
  const { upload } = useCtx();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async (files: File[]): Promise<{ path: string }[]> => {
    const ok: File[] = [];
    for (const file of files) {
      if (!/^image\/(png|jpe?g|webp|gif|svg\+xml)$/.test(file.type)) toast(`${file.name}: use JPG, PNG, WebP, GIF or SVG.`, "bad");
      else if (file.size > 20 * 1024 * 1024) toast(`${file.name} is over 20 MB. Choose a smaller image.`, "bad");
      else ok.push(file);
    }
    if (!ok.length) return [];
    setBusy(true);
    try {
      const out: { path: string }[] = [];
      for (const f of ok) out.push(await upload(f));
      toast(out.length > 1 ? `${out.length} images uploaded. Save to keep them.` : "Image uploaded. Save to keep it.");
      return out;
    } catch (e: any) {
      toast("Upload failed: " + (e?.message || "try again"), "bad");
      return [];
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

/** Pictures may be drawn by AI (when allowed in Settings), except logos and icons. */
const canDraw = (path: string) => aiDrawInEditor() && !/logo|icon|favicon|avatar/i.test(path || "");

function ImageField({ id, label, hint, value, onChange, ai }: { id: string; label: string; hint?: string; value: any; onChange: (v: any) => void; ai?: boolean }) {
  const { img } = useCtx();
  const { busy, run } = useUpload();
  const [draw, setDraw] = useState(false);
  return (
    <div data-field className="flex flex-col gap-1.5 rounded-lg">
      <span className="label">{label}</span>
      <div className="flex flex-wrap items-center gap-3.5">
        <div className="grid h-20 w-20 flex-none place-items-center overflow-hidden rounded-xl border border-dashed border-ink-600 bg-ink-950 text-[11px] text-ink-500">
          {value ? <img src={img(value)} alt="" className="h-full w-full object-cover" /> : "No image"}
        </div>
        <div className="flex flex-wrap gap-2">
          <label htmlFor={id} className="btn btn-sm cursor-pointer">{busy ? "Uploading…" : value ? "Replace" : "Upload"}</label>
          <input id={id} type="file" accept="image/*" hidden disabled={busy} onChange={async (e) => { const [r] = await run([...(e.target.files || [])].slice(0, 1)); e.target.value = ""; if (r) onChange(r); }} />
          {ai && <button type="button" className="btn btn-sm" aria-expanded={draw} disabled={busy} onClick={() => setDraw((x) => !x)}>Draw with AI</button>}
          {value && <button type="button" className="btn btn-sm btn-danger" onClick={() => onChange(null)}>Remove</button>}
        </div>
      </div>
      {ai && draw && <AiDraw count={2} disabled={busy} label={`Describe the picture for "${label}"`} onUse={async (f) => { const [r] = await run([f]); if (r) { onChange(r); setDraw(false); } }} />}
      <span className="hint">{hint || "JPG, PNG, WebP or SVG, up to 20 MB."}</span>
    </div>
  );
}

/** An uploaded video: MP4 or WebM up to 20 MB, stored with the site's pictures (so it is saved, backed up and published with them). */
/** Whether a font file is a variable font (it carries an "fvar" table), read from the file's table list. */
export async function isVariableFont(file: Blob): Promise<boolean> {
  try {
    const b = new Uint8Array(await file.slice(0, 4096).arrayBuffer()), sig = String.fromCharCode(b[0], b[1], b[2], b[3]);
    const tag = (i: number) => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]), u16 = (i: number) => (b[i] << 8) | b[i + 1];
    if (sig === "wOFF") { const n = u16(12); for (let i = 0; i < n; i++) if (tag(44 + i * 20) === "fvar") return true; return false; }
    if (sig === "wOF2") {
      // Table list: a flag byte (known tag number, or 63 = the tag follows), then lengths as base-128 numbers.
      const n = u16(12); let p = 48;
      const num = () => { for (let i = 0; i < 5; i++) if (!(b[p++] & 0x80)) break; };
      for (let i = 0; i < n && p < b.length - 8; i++) {
        const fl = b[p++], k = fl & 63, ver = fl >> 6; let t = "";
        if (k === 63) { t = tag(p); p += 4; }
        if (k === 47 || t === "fvar") return true;
        num(); if (k === 10 || k === 11 ? ver === 0 : ver !== 0) num();
      }
      return false;
    }
    const n = u16(4); for (let i = 0; i < n; i++) if (tag(12 + i * 16) === "fvar") return true;
  } catch { /* unreadable: treated as one weight */ }
  return false;
}
function FontFileField({ id, label, hint, value, onChange }: { id: string; label: string; hint?: string; value: any; onChange: (v: any) => void }) {
  const { img, upload } = useCtx();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const pick = async (file?: File) => {
    if (!file) return;
    if (!/\.(woff2|woff|ttf|otf)$/i.test(file.name)) { toast(`${file.name}: use a font file (WOFF2, WOFF, TTF or OTF).`, "bad"); return; }
    if (file.size > 20 * 1024 * 1024) { toast(`${file.name} is ${(file.size / 1048576).toFixed(1)} MB. Font uploads go up to 20 MB: a WOFF2 version is usually far smaller.`, "bad"); return; }
    setBusy(true);
    try { const variable = await isVariableFont(file); onChange({ ...(await upload(file)), ...(variable ? { variable: true } : {}) }); toast("Font uploaded. Save to keep it."); }
    catch (e: any) { toast("Upload failed: " + (e?.message || "try again"), "bad"); }
    finally { setBusy(false); }
  };
  const src = value?.path ? img(value) : "", name = String(value?.path || "").split("/").pop()?.replace(/^\d+-/, "") || "";
  // The sample line is drawn in the uploaded font itself.
  const fam = "ed-font-" + id.replace(/[^a-z0-9]/gi, "");
  const [shown, setShown] = useState(false);
  useEffect(() => {
    setShown(false); if (!src || typeof FontFace === "undefined") return;
    let on = true; const ff = new FontFace(fam, `url("${src}")`, value?.variable ? { weight: "100 900" } : {});
    ff.load().then((f) => { if (!on) return; (document.fonts as any).add(f); setShown(true); }).catch(() => {});
    return () => { on = false; try { (document.fonts as any).delete(ff); } catch { /* not added */ } };
  }, [src, fam, value?.variable]);
  return (
    <div data-field className="flex flex-col gap-1.5 rounded-lg">
      <span className="label">{label}</span>
      <div className="flex flex-wrap items-center gap-3">
        <div className="grid h-14 min-w-[150px] flex-none place-items-center overflow-hidden rounded-xl border border-dashed border-ink-600 bg-ink-950 px-3 text-ink-200" aria-label={value ? `Sample of ${name}` : undefined}>
          {value ? <span style={{ fontFamily: shown ? `"${fam}"` : undefined, fontSize: 22, lineHeight: 1 }}>{shown ? "Aa Bb Cc 123" : src ? "Loading…" : "…"}</span> : <span className="text-[11px] text-ink-500">No file</span>}
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          {value && <span className="break-words text-[13px] text-ink-300">{name}{value.variable ? " · variable font (every weight)" : " · one weight (bold is drawn by the browser)"}</span>}
          <div className="flex flex-wrap gap-2">
            <label htmlFor={id} className="btn btn-sm cursor-pointer">{busy ? "Uploading…" : value ? "Replace" : "Upload a font"}</label>
            <input id={id} type="file" accept=".woff2,.woff,.ttf,.otf,font/woff2,font/woff,font/ttf,font/otf" hidden disabled={busy} onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; await pick(f); }} />
            {value && <button type="button" className="btn btn-sm btn-danger" onClick={() => onChange(null)}>Remove</button>}
          </div>
        </div>
      </div>
      <span className="hint">{hint || "WOFF2, WOFF, TTF or OTF, up to 20 MB. WOFF2 loads fastest."}</span>
    </div>
  );
}
/** "Edit template" under an email's wording boxes: opens the notepad; says when a template is in use. */
function MailTplField({ kind, subject }: { kind: string; subject?: string }) {
  const { root, bump, cf } = useCtx(), [open, setOpen] = useState(false);
  const path = `emails.${kind}.tpl`, value = String(getP(root, path) ?? ""), fromPath = `emails.${kind}.from`, from = String(getP(root, fromPath) ?? "");
  if (!MAIL_KINDS[kind]) return null;
  return (
    <div className="flex flex-col gap-3">
    <label className="flex flex-col gap-1.5"><span className="label">From email</span>
      <input className="input" type="text" inputMode="email" value={from} maxLength={160} placeholder="Leave empty to use the standard sender, or write orders@yourdomain.com" aria-label={`From email for ${MAIL_KINDS[kind].label}`} onChange={(e) => { setP(root, fromPath, e.target.value); bump(); }} />
      <span className={`text-[12px] ${from.trim() && !fromOk(from) ? "text-amber-200" : "text-ink-400"}`}>{from.trim() && !fromOk(from) ? "That isn't an email address, so the standard sender is used. Write name@yourdomain.com or Your Name <name@yourdomain.com>." : "The address this email is sent from. Its domain must be verified in your Resend account; if it isn't accepted, the standard sender is used instead."}</span></label>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <button type="button" className="btn btn-sm" onClick={() => setOpen(true)}>Edit template</button>
      <span className="text-[12.5px] text-ink-400">{value.trim() ? "A template is in use: it replaces the boxes above (the subject stays)." : "Write the whole email yourself, with a preview and a test email."}</span>
      {open && <MailTemplateEditor kind={kind} value={value} subject={String((subject && getP(root, subject)) || "")} siteName={String(getP(root, "brand.name") || getP(root, "brand.logoText") || "")} cf={cf} from={fromOk(from) ? from.trim() : ""} onClose={() => setOpen(false)} onSave={(t) => { setP(root, path, t); bump(); }} />}
    </div>
    </div>
  );
}
/** A connection's own form (its keys go to the site's database, never into the site's content). */
function ConnectionField({ kind }: { kind: "rz" | "wa" | "cf" | "pe" | "st" | "pp" }) {
  const { cf, pd } = useCtx();
  const signed = useSiteDbSigned(cf), where = pd !== undefined ? pd : cf && signed ? { api: cf.api, scope: "site:" + cf.site } : null;
  if (pd === null) return null; // Settings → Project defaults without the Studio's database: the page says so once
  if (pd === undefined && cf && !signed) return <SiteDbSignIn cf={cf} small what="show the boxes for these keys" />;
  return kind === "wa" ? <WhatsAppForm where={where} kind="site" /> : <GatewayForm where={where} gw={kind} />;
}
function VideoFileField({ id, label, hint, value, onChange }: { id: string; label: string; hint?: string; value: any; onChange: (v: any) => void }) {
  const { img, upload } = useCtx();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const pick = async (file?: File) => {
    if (!file) return;
    if (!/^video\/(mp4|webm)$/.test(file.type) && !/\.(mp4|webm)$/i.test(file.name)) { toast(`${file.name}: use an MP4 or WebM video.`, "bad"); return; }
    if (file.size > 20 * 1024 * 1024) { toast(`${file.name} is ${(file.size / 1048576).toFixed(0)} MB. Uploads go up to 20 MB: shorten or compress it, or put it on YouTube or Vimeo and paste the link.`, "bad"); return; }
    setBusy(true);
    try { onChange(await upload(file)); toast("Video uploaded. Save to keep it."); }
    catch (e: any) { toast("Upload failed: " + (e?.message || "try again"), "bad"); }
    finally { setBusy(false); }
  };
  const src = value ? img(value) : "", name = String(value?.path || "").split("/").pop()?.replace(/^\d+-/, "") || "";
  return (
    <div data-field className="flex flex-col gap-1.5 rounded-lg">
      <span className="label">{label}</span>
      <div className="flex flex-wrap items-center gap-3.5">
        <div className="grid h-20 w-36 flex-none place-items-center overflow-hidden rounded-xl border border-dashed border-ink-600 bg-ink-950 text-[11px] text-ink-500">
          {value ? (src ? <video src={src} muted playsInline preload="metadata" className="h-full w-full object-cover" aria-label={`Uploaded video ${name}`} /> : "Loading…") : "No video"}
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          {value && <span className="truncate text-[13px] text-ink-300">{name}</span>}
          <div className="flex flex-wrap gap-2">
            <label htmlFor={id} className="btn btn-sm cursor-pointer">{busy ? "Uploading…" : value ? "Replace" : "Upload a video"}</label>
            <input id={id} type="file" accept="video/mp4,video/webm,.mp4,.webm" hidden disabled={busy} onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; await pick(f); }} />
            {value && <button type="button" className="btn btn-sm btn-danger" onClick={() => onChange(null)}>Remove</button>}
          </div>
        </div>
      </div>
      {busy && <ProgressBar value={null} label="Uploading the video" detail="Uploading… a large video can take a minute." />}
      <span className="hint">{hint || "MP4 or WebM, up to 20 MB."}</span>
    </div>
  );
}

function ImagesField({ id, label, hint, value, onChange, ai }: { id: string; label: string; hint?: string; value: any[]; onChange: (v: any[]) => void; ai?: boolean }) {
  const { img } = useCtx();
  const { busy, run } = useUpload();
  const [draw, setDraw] = useState(false);
  const move = (i: number, d: number) => { const a = [...value]; [a[i], a[i + d]] = [a[i + d], a[i]]; onChange(a); };
  return (
    <div data-field className="flex flex-col gap-1.5 rounded-lg">
      <span className="label">{label}</span>
      <div className="flex flex-wrap gap-2.5">
        {value.map((v, i) => (
          <div key={(v?.path || "") + i} className="group relative h-20 w-20 overflow-hidden rounded-xl border border-ink-600">
            <img src={img(v)} alt="" className="h-full w-full object-cover" />
            {i === 0 && <span className="absolute left-1 top-1 rounded bg-black/70 px-1.5 text-[10px] font-bold">Main</span>}
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/70 p-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
              <button type="button" aria-label="Move earlier" disabled={i === 0} onClick={() => move(i, -1)} className="px-1 text-xs disabled:opacity-30">←</button>
              <button type="button" aria-label="Remove" onClick={() => onChange(value.filter((_, j) => j !== i))} className="px-1 text-xs text-red-300">✕</button>
              <button type="button" aria-label="Move later" disabled={i === value.length - 1} onClick={() => move(i, 1)} className="px-1 text-xs disabled:opacity-30">→</button>
            </div>
          </div>
        ))}
        <label htmlFor={id} className="grid h-20 w-20 cursor-pointer place-items-center rounded-xl border border-dashed border-ink-500 text-center text-[11px] font-semibold text-ink-300 hover:border-brand-400">{busy ? "Uploading…" : "+ Add photos"}</label>
        <input id={id} type="file" accept="image/*" multiple hidden disabled={busy} onChange={async (e) => { const r = await run([...(e.target.files || [])].slice(0, 10)); e.target.value = ""; if (r.length) onChange([...value, ...r]); }} />
      </div>
      {ai && <button type="button" className="btn btn-sm self-start" aria-expanded={draw} disabled={busy} onClick={() => setDraw((x) => !x)}>Draw with AI</button>}
      {ai && draw && <AiDraw count={2} disabled={busy} label={`Describe a picture to add to "${label}"`} onUse={async (f) => { const r = await run([f]); if (r.length) onChange([...value, ...r]); }} />}
      <span className="hint">{hint || "Up to 20 MB each."}</span>
    </div>
  );
}

function StringsField({ f, arr, set, id, obj }: { f: Extract<F, { t: "strings" }>; arr: any[]; set: (v: any) => void; id: string; obj?: any }) {
  const upd = (i: number, v: any) => {
    const a = [...arr], old = a[i]; a[i] = v;
    // a line's colour follows its words while they are being edited
    if (obj && typeof old === "string" && typeof v === "string" && old !== v) {
      const m = getP(obj, f.path + "Inks");
      if (m && typeof m === "object" && m[old]) { const n = { ...m }; if (v.trim()) n[v] = n[old]; delete n[old]; setP(obj, f.path + "Inks", n); }
      const x = getP(obj, f.path + "Fxs");
      if (x && typeof x === "object" && x[old]) { const n = { ...x }; if (v.trim()) n[v] = n[old]; delete n[old]; setP(obj, f.path + "Fxs", n); }
    }
    set(a);
  };
  const move = (i: number) => { const a = [...arr]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; set(a); };
  return (
    <div className="flex flex-col gap-1.5">
      <span className="label">{f.label}</span>
      <div className="flex flex-col gap-2">
        {arr.map((s, i) => (
          <div key={i} className="group/tx flex flex-wrap items-start gap-2">
            {f.multiline
              ? <textarea id={`${id}-${i}`} aria-label={`${f.label} ${i + 1}`} rows={2} className="input min-h-[56px] min-w-0 flex-1 resize-y" value={s} onChange={(e) => upd(i, e.target.value)} />
              : <input id={`${id}-${i}`} aria-label={`${f.label} ${i + 1}`} className="input min-w-0 flex-1" type={f.number ? "number" : "text"} value={s} onChange={(e) => upd(i, f.number ? Number(e.target.value) || 0 : e.target.value)} />}
            {obj && !f.number && canInk(f.path) && <LineInk obj={obj} k={f.path} line={String(s ?? "")} label={`${f.label} ${i + 1}`} />}
            <button type="button" className="icon-btn mt-1.5" aria-label="Move up" disabled={i === 0} onClick={() => move(i)}>↑</button>
            <button type="button" className="icon-btn mt-1.5 hover:text-red-300" aria-label="Remove" onClick={() => set(arr.filter((_, j) => j !== i))}>✕</button>
            {obj && !f.number && canInk(f.path) && <LineFx obj={obj} k={f.path} line={String(s ?? "")} label={`${f.label} ${i + 1}`} />}
          </div>
        ))}
      </div>
      <button type="button" className="btn btn-sm self-start" onClick={() => set([...arr, f.number ? 0 : ""])}>+ {f.addLabel || "Add"}</button>
    </div>
  );
}

function ListField({ f, obj, base }: { f: Extract<F, { t: "list" }>; obj: any; base: string }) {
  const { bump } = useCtx();
  const confirm = useConfirm();
  const [, force] = useState(0);
  const arr: any[] = getP(obj, f.path) || [];
  const key = (i: number) => `${base}.${f.path}#${i}`;
  const toggle = (i: number) => { const k = key(i); openItems.has(k) ? openItems.delete(k) : openItems.add(k); force((n) => n + 1); };
  const swap = (a: number, b: number) => {
    [arr[a], arr[b]] = [arr[b], arr[a]];
    const A = openItems.has(key(a)), B = openItems.has(key(b));
    openItems.delete(key(a)); openItems.delete(key(b));
    if (A) openItems.add(key(b));
    if (B) openItems.add(key(a));
    bump();
  };
  return (
    <div className="flex flex-col gap-2">
      {f.label && <span className="label">{f.label}</span>}
      {!arr.length && <p className="hint">Nothing here yet.</p>}
      {arr.map((it, i) => {
        const open = openItems.has(key(i));
        return (
          <div key={i} className="overflow-hidden rounded-xl border border-ink-600 bg-ink-950">
            <div className="flex items-center gap-2 px-3 py-2">
              <button type="button" aria-expanded={open} onClick={() => toggle(i)} className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left text-sm font-bold">
                <span className={`text-ink-400 transition ${open ? "rotate-90" : ""}`}>›</span>
                <span className="truncate">{f.title(it, i) || "Untitled"}</span>
              </button>
              <button type="button" className="icon-btn" aria-label="Move up" disabled={i === 0} onClick={() => swap(i, i - 1)}>↑</button>
              <button type="button" className="icon-btn" aria-label="Move down" disabled={i === arr.length - 1} onClick={() => swap(i, i + 1)}>↓</button>
              {!f.fixed && <button type="button" className="icon-btn hover:text-red-300" aria-label="Delete" onClick={async () => { if (await confirm("Delete this item?", `“${f.title(it, i) || "Untitled"}” will be removed when you save.`, "Delete", true)) { arr.splice(i, 1); openItems.clear(); bump(); } }}>✕</button>}
            </div>
            {open && (
              <div className="flex flex-col gap-3.5 border-t border-ink-700 px-3.5 py-3.5">
                {f.item.map((sf, j) => <FieldView key={j} f={sf} obj={it} base={`${base}.${f.path}.${i}`} />)}
              </div>
            )}
          </div>
        );
      })}
      {!f.fixed && !(f.max && arr.length >= f.max) && (
        <button type="button" className="btn btn-sm self-start" onClick={() => { const next = [...arr, clone(f.add())]; setP(obj, f.path, next); openItems.add(key(next.length - 1)); bump(); }}>+ Add</button>
      )}
    </div>
  );
}

/** A heading box that grows with its text: one row for one line, more as lines are added or wrap. */
function GrowText({ id, value, ph, onChange }: { id: string; value: string; ph?: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = el.scrollHeight + 2 + "px";
  }, [value]);
  // Its width can change without its text changing (the layout around it settles, a panel opens): measured again then,
  // so a box sized while it was narrow doesn't stay tall.
  useEffect(() => {
    const el = ref.current; if (!el || typeof ResizeObserver === "undefined") return;
    let w = el.clientWidth;
    const ro = new ResizeObserver(() => { if (el.clientWidth === w) return; w = el.clientWidth; el.style.height = "auto"; el.style.height = el.scrollHeight + 2 + "px"; });
    ro.observe(el); return () => ro.disconnect();
  }, []);
  return <textarea ref={ref} id={id} rows={1} className="input resize-none overflow-hidden leading-snug" value={value} placeholder={ph} onChange={(e) => onChange(e.target.value)} />;
}

/** The last thing the automatic photo search said (no key yet, a limit…), shown in the Photos panel instead of a pop-up. */
let photoNote = "";
async function autoPhotos(root: any, kind: string, words: string, bump: () => void) {
  try { const r = await findPhotos(words); const used = fillPhotos(root, kind, { words, src: r.src, list: r.list, at: new Date().toISOString() }); photosUsed(used); photoNote = ""; }
  catch (e: any) { photoNote = String(e?.message || e); }
  bump();
}
/** Design → Theme: the site's real photos (Unsplash or Pexels with the Studio's key), what they were found with, and their colours. */
function PhotosPanel() {
  const { tpl, root, bump } = useCtx(), toast = useToast();
  const set: PhotoSet | undefined = root.photos, cur = [...(tpl.themes || []), ...EVERY_THEME].find((t) => t.id === root.theme?.preset);
  const [words, setWords] = useState(set?.words || photoWords(tpl.id, cur)), [busy, setBusy] = useState("");
  useEffect(() => { setWords(root.photos?.words || photoWords(tpl.id, cur)); }, [root.photos?.words, root.theme?.preset]);
  const find = async () => {
    setBusy("find");
    try { const r = await findPhotos(words.trim()); const used = fillPhotos(root, tpl.id, { words: words.trim(), src: r.src, list: r.list, at: new Date().toISOString(), own: true } as PhotoSet); photosUsed(used); photoNote = ""; bump(); toast(used.length ? `${used.length} photos placed on the site` : "Photos found. Every picture slot already has your own picture."); }
    catch (e: any) { toast(String(e?.message || e), "bad"); }
    setBusy("");
  };
  const colours = async () => {
    setBusy("colours");
    const a = set?.list[0] ? await accentFromImage(set.list[0].thumb || set.list[0].url) : null;
    if (a) { root.theme = { ...root.theme, [tpl.id === "store" ? "accent" : "c1"]: a }; bump(); toast("The accent colour now comes from the photos"); } else toast("The photo's colours couldn't be read. Please try again.", "bad");
    setBusy("");
  };
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-ink-700 bg-ink-900/60 p-3.5">
      <div className="flex flex-wrap items-baseline gap-2"><b className="text-[14px]">Photos</b><span className="text-[12.5px] text-ink-400">{set?.list.length ? `${set.list.length} real photos from ${set.src === "pexels" ? "Pexels" : "Unsplash"}, in the site's empty picture slots` : "Real photos that suit the business, in place of drawn shapes"}</span></div>
      {set?.list.length ? <div className="scroll-thin flex gap-1.5 overflow-x-auto pb-1">{set.list.slice(0, 12).map((p) => <a key={p.url} href={p.page} target="_blank" rel="noopener noreferrer" title={`Photo by ${p.by}`} className="flex-none"><img src={p.thumb} alt={p.alt || ""} loading="lazy" className="h-14 w-20 rounded-md object-cover" /></a>)}</div> : null}
      {photoNote && !set?.list.length && <p className="text-[12.5px] text-amber-200">{photoNote}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <input className="input min-w-[12rem] flex-1 py-1.5" aria-label="What the photos should show" value={words} onChange={(e) => setWords(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && words.trim().length > 1 && !busy) { e.preventDefault(); find(); } }} placeholder="For example: south indian restaurant food" />
        <button type="button" className="btn btn-sm btn-pri" disabled={words.trim().length < 2 || !!busy} onClick={find}>{busy === "find" ? "Finding…" : set ? "Find new photos" : "Find photos"}</button>
        {!!set?.list.length && <button type="button" className="btn btn-sm" disabled={!!busy} onClick={colours} title="Take the accent colour from the photos, for natural colours">{busy === "colours" ? "Reading…" : "Colours from photos"}</button>}
        {set && <button type="button" className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => { clearPhotos(root, tpl.id); bump(); }}>Remove</button>}
      </div>
      <p className="text-[12px] leading-snug text-ink-500">Only empty picture slots get photos: your own pictures, logos and people's photos stay. Photographers are credited in the site's footer. Needs a free Unsplash or Pexels key under Settings → AI → Photos for themes.</p>
    </div>
  );
}

/** Which themes the site's own admin page offers: content.cms.themes = { mode, list }. Default: only the current one. */
export function adminThemeChoice(root: any, all: Theme[]): { mode: "current" | "some" | "all"; themes: Theme[] } {
  const cfg = root?.cms?.themes || {}, cur = root?.theme?.preset;
  const mode = cfg.mode === "all" || cfg.mode === "some" ? cfg.mode : "current";
  if (mode === "all") return { mode, themes: all };
  const ids = new Set<string>([...(mode === "some" && Array.isArray(cfg.list) ? cfg.list : []), ...(cur ? [cur] : [])]);
  return { mode, themes: all.filter((t) => ids.has(t.id)) };
}

/** Theme & layout → Layout → Theme style: pick a genre (or a UI style) and the site takes the style of one of its themes
 *  (colours, fonts, cards, buttons, effects; a UI style also its outlines, glass or depth, as a skin), keeping its whole
 *  layout, page style included. “Another” steps to the
 *  next theme of it; “Current saved theme” puts back the style the site had when it was opened. Kept in content.theme.genre /
 *  genreAt so the choice shows when the site is opened again. */
/** The themes a Theme style choice draws from (light or dark as the saved site first). */
function styleThemes(tpl: TemplateDef, T: any, g: string): Theme[] {
  const themes: Theme[] = tpl.themes || THEMES, look = uiLookOf(g);
  return look ? uiStylesOf(tpl.id, themes).find((x) => x.look === look)?.themes || [] : themesOfGenre(themes, g, darkBg(savedStyle(T).bg));
}
/** Colours → “Saved colours”: the colour keys go back to the saved ones (the rest of the Theme style stays). */
const keepSavedColours = (T: any) => { const base = savedStyle(T); for (const k of COLOUR_KEYS) if (k in base) { if (base[k] === undefined) delete T[k]; else T[k] = base[k]; } };

/** Theme & layout → Page DNA: the seven layout genes (themes/dna.ts, drawn by assets/dna.js). Each can be changed or
 *  locked; Shuffle draws the unlocked ones afresh; "Back to the theme's" gives the theme's DNA as this site wears it. */
function DnaField() {
  const { tpl, root, bump, site } = useCtx() as EditorCtx & { site?: boolean };
  const T = root.theme || (root.theme = {}), dna = cleanDna(T.dna);
  // The options allowed: the Studio's choice here; in a site's own admin page, the ones the Studio gave this site.
  const prefs: DnaPrefs = site ? cleanDnaPrefs({ on: true, unique: true, allow: T.dnaAllow }) : dnaPrefs();
  const lock: GeneKey[] = Array.isArray(T.dnaLock) ? T.dnaLock.filter((k: any) => GENES.some((g) => g.key === k)) : [];
  const theme = [...(tpl.themes || []), ...EVERY_THEME].find((t) => t.id === T.preset);
  const fromTheme = () => { const seed = String(T.dnaSeed || newSeed()); return { d: siteDnaFor(theme, seed, { ...prefs, on: true }) || cleanDna({})!, seed }; };
  const set = (d: Dna | null, seed = String(T.dnaSeed || newSeed())) => {
    if (d) { if (site) { T.dna = d; T.dnaSeed = seed; } else putDna(T, d, seed, prefs); } else { delete T.dna; delete T.dnaLock; }
    bump();
  };
  const toggleLock = (k: GeneKey) => { const n = lock.includes(k) ? lock.filter((x) => x !== k) : [...lock, k]; if (n.length) T.dnaLock = n; else delete T.dnaLock; bump(); };
  const classicOnly = tpl.id === "portfolio" && T.kit && T.kit !== "classic";
  // A client Studio whose Studio Partner keeps Page DNA to themselves.
  if (!site && studioHidden().has("dna")) return <p className="hint">Page DNA for this site is set by your Studio Partner.</p>;
  if (!dna) return (
    <div className="flex flex-col gap-2.5">
      <p className="text-[13.5px] text-ink-300">Page DNA rearranges this site's sections: where titles sit, how cards are laid out, which side pictures are on, their shapes, the rhythm and edges of the sections. This site keeps its classic layout until you turn it on.</p>
      <button type="button" className="btn btn-pri btn-sm self-start" onClick={() => { const f = fromTheme(); set(f.d, f.seed); }}>Turn on Page DNA</button>
    </div>
  );
  return (
    <div className="flex flex-col gap-3">
      {classicOnly && <p className="hint">Page DNA arranges the Classic page layout. This site uses another page layout, so it shows once you switch to Classic.</p>}
      <div className="grid gap-x-4 gap-y-2.5 sm:grid-cols-2">
        {GENES.map((g) => { const ok = allowedOf(g.key, prefs); return (
          <div key={g.key} className="flex flex-col gap-1">
            <label className="label" htmlFor={"dna-" + g.key}>{g.label}</label>
            <div className="flex items-center gap-1.5">
              <select id={"dna-" + g.key} className="input min-w-0 flex-1" value={dna[g.key]} title={g.hint} onChange={(e) => set({ ...dna, [g.key]: e.target.value })}>
                {g.options.map(([v, l]) => <option key={v} value={v} disabled={!ok.includes(v) && v !== dna[g.key]}>{l}{ok.includes(v) ? "" : " (not allowed)"}</option>)}
              </select>
              <button type="button" className={`icon-btn h-9 w-9 shrink-0 ${lock.includes(g.key) ? "text-brand-300" : "text-ink-500"}`} aria-pressed={lock.includes(g.key)}
                aria-label={(lock.includes(g.key) ? "Unlock " : "Lock ") + g.label} title={lock.includes(g.key) ? "Locked: Shuffle and theme changes keep it" : "Lock it"} onClick={() => toggleLock(g.key)}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="4.5" y="10.5" width="15" height="10" rx="2" />{lock.includes(g.key) ? <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /> : <path d="M8 10.5V7.5a4 4 0 0 1 7.6-1.7" />}</svg>
              </button>
            </div>
          </div>
        ); })}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-pri btn-sm" disabled={lock.length === GENES.length} onClick={() => set(shuffleDna(dna, lock, prefs))}>Shuffle{lock.length ? " the unlocked" : ""}</button>
        <button type="button" className="btn btn-sm" onClick={() => { const f = fromTheme(); set(f.d, f.seed); }}>Back to the theme's</button>
        <button type="button" className="btn btn-sm" onClick={() => set(null)}>Turn off</button>
      </div>
      <p className="hint">Your content stays as it is: only where things sit changes. Phones keep a clean single column. Locked genes stay when you shuffle or pick another theme.</p>
    </div>
  );
}

function ThemeStyleField() {
  const { tpl, root, bump } = useCtx();
  const themes: Theme[] = tpl.themes || THEMES, T = root.theme || (root.theme = {});
  const base = savedStyle(T);
  const { moods, kinds } = useMemo(() => genresOf(themes), [themes]);
  const ui = useMemo(() => uiStylesOf(tpl.id, themes), [themes, tpl]);
  const listOf = (g: string) => styleThemes(tpl, T, g);
  const atSaved = Object.keys(base).every((k) => JSON.stringify(T[k]) === JSON.stringify(base[k]));
  const choice = atSaved ? "" : T.genre || "";
  const list = choice ? listOf(choice) : [];
  const choose = (g: string, at = 0) => {
    if (!g) { for (const [k, v] of Object.entries(base)) if (v === undefined) delete T[k]; else T[k] = v; bump(); return; }
    const of = listOf(g), look = uiLookOf(g); if (!of.length && !look) return;
    // A UI style is worn as a skin over the page style the site has, with a suiting theme's colours and type when there is
    // one; a mood or kind of site changes colours and type and keeps the skin.
    const i = of.length ? at % of.length : 0;
    if (of.length) Object.assign(T, styleOnly(tpl.themeValues(of[i])));
    if (T.paletteFrom === "saved") keepSavedColours(T); // Colours → Saved colours: only fonts, cards, buttons and effects change
    if (look) T.skin = look;
    T.genre = g; T.genreAt = i; bump();
  };
  return (
    <div className="flex flex-col gap-1.5">
      <label className="label" htmlFor="theme-style">Theme style</label>
      <div className="flex gap-2">
        <select id="theme-style" className="input min-w-0 flex-1" value={choice} onChange={(e) => choose(e.target.value)}>
          <option value="">Current saved theme</option>
          {ui.length > 0 && <optgroup label="UI style">{ui.map((x) => <option key={x.look} value={uiChoice(x.look)}>{x.label}</option>)}</optgroup>}
          {moods.length > 0 && <optgroup label="Mood">{moods.map((g) => <option key={g} value={g}>{g}</option>)}</optgroup>}
          {kinds.length > 0 && <optgroup label="Kind of site">{kinds.map((g) => <option key={g} value={g}>{g}</option>)}</optgroup>}
        </select>
        {list.length > 1 && <button type="button" className="btn btn-sm shrink-0" title={`Another style like this (${(T.genreAt || 0) + 1} of ${list.length})`} onClick={() => choose(choice, (T.genreAt || 0) + 1)}>↻ Another</button>}
      </div>
      <span className="text-[12px] text-ink-400">Changes colours, fonts, cards, buttons and effects. The layout stays as it is. “Current saved theme” puts back the style as last saved.</span>
    </div>
  );
}

/** Theme & layout → Colours: the saved colours, or the colours of the Theme style picked under Layout. Switching puts the
 *  chosen palette on at once (the colour boxes below follow). Kept in content.theme.paletteFrom ("saved", or unset). */
function PaletteFromField() {
  const { tpl, root, bump } = useCtx();
  const T = root.theme || (root.theme = {}), saved = T.paletteFrom === "saved";
  const set = (keep: boolean) => {
    if (keep) { T.paletteFrom = "saved"; keepSavedColours(T); }
    else {
      delete T.paletteFrom;
      const of = T.genre ? styleThemes(tpl, T, T.genre) : [], th = of.length ? of[(T.genreAt || 0) % of.length] : undefined;
      if (th) { const v = tpl.themeValues(th) as Record<string, unknown>; for (const k of COLOUR_KEYS) if (k in v) T[k] = v[k]; }
    }
    bump();
  };
  return (
    <div className="flex flex-col gap-1.5">
      <span className="label">Colour palette</span>
      <div className="grid max-w-md grid-cols-2 gap-1 rounded-xl border border-ink-600 p-1" role="radiogroup" aria-label="Colour palette">
        {([[true, "Saved colours"], [false, "Theme style colours"]] as const).map(([k, l]) => (
          <button key={l} type="button" role="radio" aria-checked={saved === k} onClick={() => saved !== k && set(k)} className={`h-9 rounded-lg text-[13px] font-semibold transition ${saved === k ? "bg-ink-700 text-ink-100" : "text-ink-400 hover:text-ink-100"}`}>{l}</button>
        ))}
      </div>
      <span className="text-[12px] text-ink-400">{saved ? "The colours below stay as saved, whatever Theme style you pick: it changes only fonts, cards, buttons and effects." : T.genre ? "The colours below come from the Theme style picked under Layout." : "Pick a Theme style under Layout to change the colours with it; you can still edit each colour below."}</span>
    </div>
  );
}

function ThemesField() {
  const { tpl, root, bump, site } = useCtx();
  const all = limitThemes(tpl.themes || THEMES, root?.theme?.preset, tpl.id);
  const locked = !!root?.code?.on;
  const pick = (th: Theme) => {
    if (locked) return;
    // With a shortlist, the theme being left stays on it: the current theme only counts while it's current.
    const cfg = root.cms?.themes, prev = root.theme?.preset;
    if (cfg?.mode === "some" && prev && prev !== th.id) { const list: string[] = Array.isArray(cfg.list) ? cfg.list : []; if (!list.includes(prev)) cfg.list = [...list, prev]; }
    applyTheme(root, tpl, th); bump();
    // Real photos for the new theme's business, once per business (a set the owner searched for themselves stays).
    if (!site) { const words = photoWords(tpl.id, th); if (!root.photos || (!root.photos.own && root.photos.words !== words)) autoPhotos(root, tpl.id, words, bump); }
  };
  /** A theme made from a reference: its nearest Studio theme becomes the current one, with the measured look over it. */
  const useMade = (m: Made) => { const base = all.find((t) => t.id === m.base.id) || m.base; applyTheme(root, tpl, base); Object.assign(root.theme, m.values, { preset: base.id }); bump(); };
  const fromRef = <ThemeFromRef tpl={tpl} onApply={useMade} />;
  const cur = all.find((t) => t.id === root.theme?.preset);
  const tweaked = !!cur && themeTweaked(root, tpl, cur);
  const reset = tweaked && cur ? <p className="flex flex-wrap items-center gap-2 text-[13px] text-ink-400">Your changes to {cur.name} are kept when you switch themes and come back.<button type="button" className="text-brand-300 underline" onClick={() => { Object.assign(root.theme, tpl.themeValues(cur)); if (root.themeMemory) delete root.themeMemory[cur.id]; bump(); }}>Reset {cur.name} to its defaults</button></p> : null;
  if (locked) return <p className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2.5 text-[13px] text-amber-100" role="note">The theme is locked: this site is running its own code (Code Update). {cur ? <>It stays on <b>{themeCode(cur)} · {cur.name}</b>. </> : null}{site ? "Code Update has to be switched off before the theme can be changed." : "Switch off “Use this code on the site” under Code Update to change the theme."}</p>;
  if (!site) return <>{reset}<PhotosPanel />{fromRef}<ThemeDrawer label={`Show ${all.length} themes`} summary={<>Current: <b className="text-ink-100">{cur ? `${themeCode(cur)} · ${cur.name}` : "the template's own look"}</b> · {all.length} themes to choose from</>}><ThemeGallery dense live={tpl.id} current={root.theme?.preset} themes={tpl.themes} tags={tpl.themeTags} onPick={pick} /></ThemeDrawer></>;
  const { mode, themes } = adminThemeChoice(root, all);
  // A site's own admin page: each card shows this site's own content in that theme (the page is the site's own).
  const ownSample = siteSample(root);
  const drawer = (list: Theme[], tags: string[]) => {
    const gallery = <ThemeGallery dense live={tpl.id} liveBase="" liveSample={ownSample} current={root.theme?.preset} themes={list} tags={tags} onPick={pick} />;
    return list.length > 5 ? <ThemeDrawer label={`Show ${list.length} themes`} summary={<>Current: <b className="text-ink-100">{cur ? `${themeCode(cur)} · ${cur.name}` : "the site's own design"}</b> · {list.length} themes to choose from</>}>{gallery}</ThemeDrawer> : gallery;
  };
  if (mode === "all") return <>{reset}<p className="text-[13px] text-ink-300">Picking a theme restyles the whole site; your content stays as it is.</p>{fromRef}{drawer(all, tpl.themeTags || [])}</>;
  if (themes.length <= 1) {
    const t = themes[0];
    return (
      <div className="flex flex-col gap-3">
        <p className="text-[13px] text-ink-300">{t ? <>This site uses the theme <b className="text-ink-100">{themeCode(t)} · {t.name}</b>, set by the site's designer. You can still change colours, fonts and the settings below.</> : "This site uses its own design, set by the site's designer. You can still change colours, fonts and the settings below."}</p>
        {t && <div className="w-48 overflow-hidden rounded-xl border border-ink-600" aria-label="Current theme"><ThemeSwatch t={t} /><span className="block bg-ink-950 px-2.5 py-2 text-[13px]"><span className="block font-mono text-[11px] text-ink-400">{themeCode(t)}</span><b>{t.name}</b></span></div>}
      </div>
    );
  }
  return <>{reset}<p className="text-[13px] text-ink-300">{themes.length} themes chosen for this site. Picking one restyles the whole site; your content stays as it is.</p>{drawer(themes, [])}</>;
}

function AdminThemesField() {
  const { tpl, root, bump } = useCtx();
  const toast = useToast();
  const all = limitThemes(tpl.themes || THEMES, root?.theme?.preset, tpl.id);
  root.cms = root.cms || {};
  const cfg = root.cms.themes || {};
  const mode: "current" | "some" | "all" = cfg.mode === "all" || cfg.mode === "some" ? cfg.mode : "current";
  const list: string[] = Array.isArray(cfg.list) ? cfg.list : [];
  const cur = all.find((t) => t.id === root.theme?.preset);
  // The package's limit (Settings › Project defaults › Site admin Features): how many themes, the current one counted.
  const PV = Array.isArray(root.studioDefaults?.on) && root.studioDefaults.on.includes("adminfeat") ? root.studioDefaults.v?.adminfeat : null;
  const which = PV ? sitePkg(root) : "custom", pkgName = which === "default" ? defaultPkg(PV) : which, capPkg = PV && which !== "custom" ? themeCap(PV, pkgName as any) : 0;
  const cap = siteThemeCap(root, PV), free = root.cms.themesFree === true;
  const shown = new Set([...list, ...(cur ? [cur.id] : [])]).size;
  // Themes chosen for the package in Project defaults: this site follows them until the Studio picks its own here.
  const central = PV && which !== "custom" && !free ? pkgThemeList(PV, pkgName as any) : undefined, own = root.cms.themesOwn === true;
  const set = (o: any) => { if (central) root.cms.themesOwn = true; root.cms.themes = { mode, list, ...o }; bump(); };
  const useCentral = () => { delete root.cms.themesOwn; applyPackage(root, tpl.id, PV); bump(); };
  const opts: [typeof mode, string, string][] = [
    ["current", "Only the current theme", cur ? `${themeCode(cur)} · ${cur.name}. The admin can still change colours, fonts and layout settings.` : "The template's own look. The admin can still change colours, fonts and layout settings."],
    ["some", "Themes I choose", "Pick a shortlist below. The current theme is always included."],
    ["all", `All ${all.length} themes`, "The admin can switch to any theme."],
  ];
  const blocked = (v: string) => cap != null && (v === "all" || (v === "some" && cap <= 1));
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] text-ink-300">Which themes the site's own admin page shows under Theme. This setting is only in the Studio; it takes effect when you publish.</p>
      {PV && which !== "custom" && capPkg !== 0 && (
        <div className="flex flex-col gap-1.5 rounded-lg border border-brand-400/40 bg-brand-500/10 p-3">
          <p className="text-[13px] text-ink-200"><b className="text-ink-100">{PKGS.find((x) => x.id === pkgName)?.label} package:</b> {capPkg === 1 ? "the current theme only" : `up to ${capPkg} themes, the current one included`} (Settings › Project defaults › Site admin Features).</p>
          {central && (own
            ? <p className="text-[12.5px] text-ink-300">This site uses its own themes below. <button type="button" className="font-semibold text-brand-300 underline" onClick={useCentral}>Use the package's themes</button> ({central.length} chosen in Project defaults).</p>
            : <p className="text-[12.5px] text-ink-300">The themes below come from the package ({central.length} chosen in Project defaults) and follow it when it changes. Change anything to give this site its own.</p>)}
          <label className="flex items-start gap-2 text-[13px] text-ink-300"><input type="checkbox" className="mt-0.5 accent-brand-500" checked={free} onChange={() => { if (free) { delete root.cms.themesFree; capThemes(root, siteThemeCap(root, PV)); } else root.cms.themesFree = true; bump(); }} />
            <span>No theme limit for this site <span className="block text-[12.5px] text-ink-400">This project only. The package's other features stay as they are.</span></span></label>
        </div>
      )}
      <div role="radiogroup" aria-label="Themes in the admin page" className="flex flex-col gap-2">
        {opts.map(([v, label, hint]) => (
          <label key={v} className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 ${blocked(v) ? "cursor-not-allowed opacity-50" : "cursor-pointer"} ${mode === v ? "border-brand-500 bg-brand-500/10" : "border-ink-600 hover:border-ink-400"}`} title={blocked(v) ? "Not in this site's package" : undefined}>
            <input type="radio" name="admin-themes" className="mt-1 accent-brand-400" disabled={blocked(v)} checked={mode === v} onChange={() => { if (v === "some" && cap != null) { const keep = [...(cur ? [cur.id] : []), ...list.filter((x) => x !== cur?.id)].slice(0, cap); return set({ mode: v, list: keep }); } set({ mode: v, ...(v === "some" && cur && !list.includes(cur.id) ? { list: [...list, cur.id] } : {}) }); }} />
            <span><b className="block text-sm">{label}</b><span className="block text-[12.5px] text-ink-400">{hint}</span></span>
          </label>
        ))}
      </div>
      {mode === "some" && (
        <div className="flex flex-col gap-2">
          <p className="text-[13px] text-ink-300"><b className="text-ink-100">{shown}</b>{cap != null ? ` of ${cap}` : ""} shown in the admin page{list.length ? "" : " (tick themes below)"}.{list.length > 0 && <> <button type="button" className="text-brand-300 underline" onClick={() => set({ list: [] })}>Clear</button></>}</p>
          <ThemeDrawer label="Choose themes" summary={<>{(() => { const ids = [...new Set([...(cur ? [cur.id] : []), ...list])]; const names = ids.map((id) => all.find((t) => t.id === id)).filter(Boolean).map((t) => themeCode(t!)); return names.length ? <>Shown: <b className="text-ink-100">{names.slice(0, 8).join(", ")}{names.length > 8 ? ` +${names.length - 8}` : ""}</b></> : "None chosen yet"; })()}</>}>
          <ThemeGallery dense chosen={[...list, ...(cur && !list.includes(cur.id) ? [cur.id] : [])]} themes={all} tags={tpl.themeTags} onPick={(t) => { if (t.id === cur?.id) return toast("The current theme is always shown. Pick another theme under Theme & layout first to remove it."); if (cap != null && !list.includes(t.id) && shown >= cap) return toast(`This site’s package allows ${cap} themes. Untick one first, or tick “No theme limit for this site”.`); set({ list: list.includes(t.id) ? list.filter((x) => x !== t.id) : [...list, t.id] }); }} />
          </ThemeDrawer>
        </div>
      )}
    </div>
  );
}

/** A site's content as the theme cards show it: taken once per admin page (kept stable so the cards don't redraw on each edit). */
const SITE_SAMPLES = new WeakMap<object, any>();
function siteSample(root: any) {
  let c = SITE_SAMPLES.get(root);
  if (!c) { c = JSON.parse(JSON.stringify({ ...root, theme: {}, themeMemory: undefined })); SITE_SAMPLES.set(root, c); }
  return c;
}

/** Switches theme, remembering the one being left: its settings as you changed them come back when you return to it. */
export function applyTheme(root: any, tpl: TemplateDef, th: Theme) {
  root.theme = root.theme || {};
  const prevId = root.theme.preset, all = [...(tpl.themes || []), ...EVERY_THEME], prev = all.find((t) => t.id === prevId); /* (a retired theme still on a site is found too) */
  root.themeMemory = root.themeMemory && typeof root.themeMemory === "object" ? root.themeMemory : {};
  if (prev && prev.id !== th.id) {
    // Only the settings a theme controls, and only when they differ from that theme's own defaults.
    const def = tpl.themeValues(prev), snap: Record<string, unknown> = {};
    for (const k of Object.keys(def)) if (root.theme[k] !== undefined) snap[k] = clone(root.theme[k]);
    if (themeTweaked(root, tpl, prev)) root.themeMemory[prev.id] = snap; else delete root.themeMemory[prev.id];
  }
  Object.assign(root.theme, tpl.themeValues(th), root.themeMemory[th.id] || {});
  root.theme.preset = th.id;
  // Page DNA: the new theme's layout genes, varied by this site (its own seed), keeping the genes the owner locked. With
  // Page DNA switched off in the Studio, the site's layout is left as it is.
  if (dnaPrefs().on) {
    const seed = String(root.theme.dnaSeed || newSeed()), nd = siteDnaFor(th, seed);
    if (nd) {
      const cur = cleanDna(root.theme.dna), lock: GeneKey[] = Array.isArray(root.theme.dnaLock) ? root.theme.dnaLock : [];
      putDna(root.theme, { ...nd, ...(cur ? Object.fromEntries(lock.filter((k) => k in cur).map((k) => [k, cur[k]])) : {}) } as Dna, seed);
    }
  }
  for (const k of ["skin", "genre", "genreAt"]) delete root.theme[k]; // a new theme is worn as it is: no Theme style over it
  // Portfolio: the hero graphic changes with the theme, unless the owner picked one of the others themselves
  // (the monogram and work cards were what every site was given before, so those follow the theme too).
  if (tpl.id === "portfolio" && root.hero && typeof root.hero === "object" && /^(|monogram|cards)$/.test(String(root.hero.graphic || ""))) root.hero.graphic = "theme";
  if (Natural) Object.assign(root.theme, Natural.theme(root.theme)); // only natural settings (src/fx/natural.js)
  delete root.themeMemory[th.id]; // the current theme's settings live in content.theme
  if (!Object.keys(root.themeMemory).length) delete root.themeMemory;
}
/** True when the content's settings differ from this theme's defaults. */
export function themeTweaked(root: any, tpl: TemplateDef, th: Theme): boolean {
  const def = tpl.themeValues(th);
  return Object.entries(def).some(([k, v]) => JSON.stringify(root.theme?.[k] ?? null) !== JSON.stringify(v ?? null));
}

/** "Fill from a PDF": reads the PDF's text into a long text box (replace, or add at the end when there's text). */
function PdfFill({ id, has, onText }: { id: string; has: boolean; onText: (r: { title: string; text: string }, mode: "replace" | "add") => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const mode = useRef<"replace" | "add">("replace");
  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const r = await pdfToText(file);
      onText(r, mode.current);
      toast(`Text from ${file.name} added. Check the headings and lists, then save.`);
    } catch (e: any) { toast(e?.message || "Couldn't read that PDF.", "bad"); }
    setBusy(false);
  };
  const open = (m: "replace" | "add") => { mode.current = m; document.getElementById(id + "-pdf")?.click(); };
  return (
    <div className="mb-1.5 flex flex-wrap items-center gap-2">
      <input id={id + "-pdf"} type="file" accept="application/pdf,.pdf" className="sr-only" aria-label="PDF to read" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; pick(f); }} />
      <button type="button" className="btn btn-sm" disabled={busy} onClick={() => open("replace")}>{busy ? "Reading the PDF…" : has ? "Replace with a PDF" : "Fill from a PDF"}</button>
      {has && !busy && <button type="button" className="btn btn-sm" onClick={() => open("add")}>Add a PDF at the end</button>}
      <span className="hint">Copies the PDF's text here, with its headings and lists. Scanned PDFs have no text to copy.</span>
    </div>
  );
}

/** Buttons over a reading-page text box: they add the marks src/fx/pages.js understands around the selected words
 *  (bold, highlight, colour…), at the start of the selected lines (headings, lists, quote…), or insert a table. */

/** Legal & privacy → Legal pages: writes the privacy policy and the terms from the business's details, as custom pages. */
function LegalPagesField() {
  const { tpl, root, bump } = useCtx();
  const [ask, setAsk] = useState<"" | LegalKind>("");
  const F = collects(tpl.id, root), I = identity(root);
  const row = (kind: LegalKind, need: boolean, why: string) => {
    const p = legalPage(root, kind), ours = !!p && p.id === LEGAL_PAGES[kind].id, name = LEGAL_PAGES[kind].title;
    const make = () => { makeLegalPage(tpl.id, root, kind, staticPageDefault); setAsk(""); bump(); };
    return (
      <div className="flex flex-col gap-2 rounded-lg border border-ink-700 p-3" aria-label={name}>
        <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-[14px]">{name}</b>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${p ? "bg-emerald-400/15 text-emerald-200" : need ? "bg-red-400/15 text-red-200" : "bg-ink-700 text-ink-300"}`}>{p ? (p.external ? "Linked" : ours ? "Written here" : "Your own page") : need ? "Missing: required" : "Not made"}</span></div>
        <p className="text-[13px] text-ink-300">{p ? (p.external ? "The consent banner links to a privacy policy at another address." : ours ? `On the site as “${p.title}”, linked at the bottom of every page. Edit its text under Custom pages; “Write it again” replaces the text with a fresh one from your details.` : `Your page “${p.title}” is used.`) : why}</p>
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          {ask === kind ? <><span className="text-ink-200">Replace the page's text with a fresh one from your details? Changes you made to it are lost.</span><button type="button" className="btn btn-sm" onClick={make}>Yes, write it again</button><button type="button" className="btn btn-sm" onClick={() => setAsk("")}>Keep it</button></>
            : !p ? <button type="button" className="btn btn-sm btn-pri" onClick={make}>Write the {name.toLowerCase()} from my details</button>
            : ours ? <button type="button" className="btn btn-sm" onClick={() => setAsk(kind)}>Write it again</button> : null}
        </div>
      </div>
    );
  };
  return (
    <div className="flex flex-col gap-3" aria-label="Legal pages">
      <p className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2.5 text-[13px] text-amber-100">These pages are written from what you entered: {I.name || "no name yet"}{I.address ? ", " + I.address.split("\n")[0] : ""}{I.email ? ", " + I.email : ""}. They are a sound starting point, not legal advice: read them, change what does not fit your business, and have them checked if you can.</p>
      {row("privacy", F.form || F.checkout || F.accounts, F.form || F.checkout || F.accounts ? "This site collects personal details, so it needs a privacy policy before it is published." : "Not required for this site yet: it has no form or checkout.")}
      {row("terms", F.checkout, F.checkout ? "This site takes orders, so it needs terms before it is published." : "Recommended. Required once the site takes orders.")}
    </div>
  );
}
type A11yIssue = { kind: string; text: string; where: string };
/** Legal & privacy → Accessibility check: asks the preview to look at the page it shows. */
function A11yCheckField() {
  const { root } = useCtx();
  const [busy, setBusy] = useState(false), [res, setRes] = useState<{ page: string; issues: A11yIssue[]; seen: number } | null>(null), [err, setErr] = useState("");
  const run = () => {
    setBusy(true); setErr("");
    const fr = document.querySelector<HTMLIFrameElement>('iframe[name="cms-preview"]'), w = fr?.contentWindow;
    if (!w) { setErr("Open the preview first: the check looks at the page shown there."); setBusy(false); return; }
    const done = () => { window.clearTimeout(tm); removeEventListener("message", on); setBusy(false); };
    const on = (e: MessageEvent) => { if (e.source !== w || e.origin !== location.origin || e.data?.type !== "cms:a11y") return; done(); setRes({ page: String(e.data.page || ""), issues: Array.isArray(e.data.issues) ? e.data.issues : [], seen: Number(e.data.seen) || 0 }); };
    const tm = window.setTimeout(() => { done(); setErr("The preview did not answer. If this site runs an older build, update the site first."); }, 5000);
    addEventListener("message", on); w.postMessage({ type: "cms:a11y" }, location.origin);
  };
  const fromSettings = a11yChecks(root);
  return (
    <div className="flex flex-col gap-3" aria-label="Accessibility check">
      <p className="text-[13px] text-ink-300">Checks the page shown in the preview the way a visitor gets it: text that is hard to read on its background, pictures without a description, buttons and links without a name, form boxes without a label, and the order of headings. Open each page in the preview and check it before you publish.</p>
      {fromSettings.length > 0 && <ul className="list-disc rounded-lg border border-amber-400/40 bg-amber-400/5 py-2.5 pl-8 pr-3 text-[13px] text-amber-100">{fromSettings.map((x) => <li key={x}>{x.replace(/^Accessibility: /, "")}</li>)}</ul>}
      <div className="flex flex-wrap items-center gap-2"><button type="button" className="btn btn-sm btn-pri" disabled={busy} onClick={run}>{busy ? "Checking…" : "Check the page in the preview"}</button>{err && <span className="text-[13px] text-red-300" role="alert">{err}</span>}</div>
      {res && (res.issues.length === 0
        ? <p className="rounded-lg border border-emerald-400/30 bg-emerald-400/5 px-3 py-2.5 text-[13px] text-emerald-100" role="status">No problems found on this page ({res.seen} pieces of text and controls looked at). A check like this cannot find everything: also try the page with the keyboard only (Tab, Enter).</p>
        : <div className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2.5 text-[13px] text-amber-100" role="status"><b>{res.issues.length} thing{res.issues.length === 1 ? "" : "s"} to look at on this page:</b>
          <ul className="mt-1 list-disc pl-5">{res.issues.map((x, i) => <li key={i}>{x.text}{x.where ? <span className="text-amber-100/70"> ({x.where})</span> : null}</li>)}</ul></div>)}
    </div>
  );
}

/** The files that make up each template's own code. The portfolio keeps both in index.html (marked main-css, main-js). */
const CODE_FILES: Record<string, { css: string; js: string }> = { business: { css: "assets/biz.css", js: "assets/biz.js" }, restaurant: { css: "assets/rest.css", js: "assets/rest.js" }, events: { css: "assets/evt.css", js: "assets/evt.js" }, store: { css: "assets/store.css", js: "assets/store.js" } };
export async function templateCode(tplId: string, base: string): Promise<{ css: string; js: string }> {
  const get = async (f: string) => { const r = await fetch(base + f, { cache: "no-store" }); if (!r.ok) throw new Error(`Could not read ${f} (${r.status}).`); return r.text(); };
  const files = CODE_FILES[tplId];
  if (files) { const [css, js] = await Promise.all([get(files.css), get(files.js)]); return { css, js }; }
  const page = await get("index.html"), c = /<style id="main-css">([\s\S]*?)<\/style>/.exec(page), j = /<script id="main-js">([\s\S]*?)<\/script>/.exec(page);
  if (!c || !j) throw new Error("This site runs an older build of the template. Update the site first (Settings → Updates in the Studio), then copy its code.");
  return { css: c[1].replace(/^\n/, ""), js: j[1].replace(/^\n/, "") };
}
/** A page's markup set out one tag per line, so it can be read and edited. */
export function prettyHtml(html: string): string {
  const t = document.createElement("template"); t.innerHTML = html; const out: string[] = [], esc = document.createElement("div");
  const text = (s: string) => { esc.textContent = s; return esc.innerHTML; };
  const walk = (n: Node, d: number) => {
    const pad = "  ".repeat(Math.min(d, 14));
    if (n.nodeType === 3) { const s = (n.nodeValue || "").replace(/\s+/g, " ").trim(); if (s) out.push(pad + text(s)); return; }
    if (n.nodeType !== 1) return;
    const el = n as Element, tag = el.localName, kids = Array.from(el.childNodes).filter((c) => c.nodeType === 1 || (c.nodeType === 3 && (c.nodeValue || "").trim()));
    if (!kids.length || /^(script|style|pre|textarea|svg|math)$/.test(tag)) { out.push(pad + el.outerHTML.replace(/\s*\n\s*/g, " ")); return; }
    const open = (el.cloneNode(false) as Element).outerHTML.replace(new RegExp(`</${tag}>$`), "");
    if (kids.length === 1 && kids[0].nodeType === 3) { out.push(pad + open + text((kids[0].nodeValue || "").replace(/\s+/g, " ").trim()) + `</${tag}>`); return; }
    out.push(pad + open); kids.forEach((c) => walk(c, d + 1)); out.push(`${pad}</${tag}>`);
  };
  t.content.childNodes.forEach((c) => walk(c, 0));
  return out.join("\n");
}
/** Asks the preview for the markup of the page it shows, as the template drew it (before any of your HTML is laid over it). */
function previewHtml(): Promise<{ key: string; html: string }> {
  return new Promise((ok, no) => {
    const fr = document.querySelector<HTMLIFrameElement>('iframe[name="cms-preview"]'), w = fr?.contentWindow;
    if (!w) { no(new Error("Open the preview first: the page's HTML is copied from it.")); return; }
    const done = () => { window.clearTimeout(tm); removeEventListener("message", on); };
    const on = (e: MessageEvent) => { if (e.source !== w || e.origin !== location.origin || e.data?.type !== "cms:snap") return; done(); if (e.data.ok && e.data.html) ok({ key: String(e.data.key), html: String(e.data.html) }); else no(new Error("The preview has not drawn this page yet. Wait a moment and try again.")); };
    const tm = window.setTimeout(() => { done(); no(new Error("The preview did not answer. If this site runs an older build, update the site first; otherwise open the preview and try again.")); }, 4000);
    addEventListener("message", on); w.postMessage({ type: "cms:snap" }, location.origin);
  });
}
/** One code box. It keeps its own text while you type and hands it on after a short pause, so a long file stays quick to edit. */
function CodeBox({ label, hint, value, onSave }: { label: string; hint: string; value: string; onSave: (v: string) => void }) {
  const [txt, setTxt] = useState(value); const t = useRef<number>(0), last = useRef(value), id = "f-code-" + label.replace(/\W/g, "").toLowerCase();
  useEffect(() => { if (value !== last.current) { last.current = value; setTxt(value); } }, [value]);
  const push = (v: string) => { window.clearTimeout(t.current); if (v !== last.current) { last.current = v; onSave(v); } };
  const edit = (v: string) => { setTxt(v); window.clearTimeout(t.current); t.current = window.setTimeout(() => push(v), 500); };
  useEffect(() => () => window.clearTimeout(t.current), []);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="flex flex-wrap items-baseline justify-between gap-2 text-[13px] font-semibold text-ink-200">{label}<span className="font-normal text-ink-400">{txt.split("\n").length.toLocaleString()} lines</span></label>
      <textarea id={id} className="input min-h-[220px] resize-y whitespace-pre font-mono text-[12.5px] leading-relaxed" rows={16} wrap="off" spellCheck={false} autoCapitalize="off" autoCorrect="off" value={txt} onBlur={() => push(txt)}
        onKeyDown={(e) => { if (e.key !== "Tab" || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return; e.preventDefault(); const el = e.currentTarget, a = el.selectionStart, b = el.selectionEnd; edit(el.value.slice(0, a) + "  " + el.value.slice(b)); requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = a + 2; }); }}
        onChange={(e) => edit(e.target.value)} />
      <p className="text-[12.5px] text-ink-400">{hint}</p>
    </div>
  );
}
/** Where a code block goes: after one of the sections on the page in the preview (read from it), or at the top or end. */
function PlacePick({ f, obj }: { f: { path: string; label: string; hint?: string }; obj: any }) {
  const { bump } = useCtx();
  const [list, setList] = useState<[string, string][]>([]);
  const read = () => {
    const doc = (document.querySelector('iframe[name="cms-preview"]') as HTMLIFrameElement | null)?.contentDocument; if (!doc) return;
    const main = doc.querySelector("main") || doc.body, out: [string, string][] = [], seen = new Set<string>();
    main.querySelectorAll("section[id],[data-sec]").forEach((el) => {
      const id = el.id || el.getAttribute("data-sec") || ""; if (!id || seen.has(id) || el.closest(".cc-block,.cc-site")) return; seen.add(id);
      const h = ((el.querySelector("h1,h2,h3") as HTMLElement | null)?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 50);
      out.push([id, h ? `${id} · ${h}` : id]);
    });
    setList(out);
  };
  useEffect(() => { read(); const t = window.setTimeout(read, 1500); return () => window.clearTimeout(t); }, []);
  const v = String(getP(obj, f.path) ?? "");
  const opts: [string, string][] = [["", "At the end of the page"], ["^top", "At the top of the page"], ...list.map(([id, l]) => [id, "After " + l] as [string, string])];
  if (v && !opts.some(([x]) => x === v)) opts.push([v, "After " + v + " (not on the page in the preview)"]);
  return (
    <Field label={f.label} hint={f.hint}>
      <div className="flex gap-2"><select className="input min-w-0 flex-1" aria-label={f.label} value={v} onChange={(e) => { setP(obj, f.path, e.target.value); bump(); }}>{opts.map(([x, l]) => <option key={x} value={x}>{l}</option>)}</select>
        <button type="button" className="btn btn-sm" onClick={read} title="Read the sections from the preview again">↻</button></div>
    </Field>
  );
}
function CodeTemplateField() {
  const { tpl, root, bump, site } = useCtx();
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [ask, setAsk] = useState<"" | "delete" | "again" | "page">(""), [sel, setSel] = useState("");
  const k = root.code && typeof root.code === "object" ? root.code : null;
  const pages: Record<string, { html: string; base: string }> = k && k.pages && typeof k.pages === "object" ? k.pages : {};
  const keys = Object.keys(pages), cur = pages[sel] ? sel : keys[0] || "";
  const has = !!k && !!(String(k.js || "").trim() || String(k.css || "").trim() || keys.length), on = has && !!k.on;
  const name = (key: string) => { const f = key.split("?")[0] + ".html", p = tpl.pages.find((x) => x.file === f); return (p ? p.label : f) + (key.includes("?") ? " (" + key.split("?").slice(1).join(", ") + ")" : ""); };
  /** Copies the HTML of the page the preview shows. */
  const snap = async (code: any) => { const s = await previewHtml(), html = prettyHtml(s.html); code.pages = { ...(code.pages || {}), [s.key]: { html, base: html } }; setSel(s.key); };
  const copy = async (thenOn: boolean) => {
    setBusy(true); setErr(""); setAsk("");
    try { const c = await templateCode(tpl.id, site ? "" : `templates/${tpl.id}/`); const code: any = { on: false, css: c.css, js: c.js, pages: {} };
      try { await snap(code); } catch (e: any) { setErr((e?.message || "The page's HTML could not be copied.") + " The CSS and JavaScript were copied."); }
      code.on = thenOn; root.code = code; bump(); }
    catch (e: any) { setErr(e?.message || "Could not read the template's code."); }
    setBusy(false);
  };
  const page = async () => { setBusy(true); setErr(""); setAsk(""); try { const code = { ...(root.code || {}) }; await snap(code); root.code = code; bump(); } catch (e: any) { setErr(e?.message || "The page's HTML could not be copied."); } setBusy(false); };
  const turn = (v: boolean) => { if (busy) return; if (v && !has) { void copy(true); return; } root.code = { ...(k || {}), on: v }; setAsk(""); bump(); };
  const save = (key: "css" | "js") => (v: string) => { root.code = { ...(root.code || {}), [key]: v }; bump(); };
  const saveHtml = (v: string) => { if (!cur) return; root.code = { ...(root.code || {}), pages: { ...pages, [cur]: { ...pages[cur], html: v } } }; bump(); };
  const edited = !!cur && pages[cur].html !== pages[cur].base;
  return (
    <div className="flex flex-col gap-4" aria-label="Code Update">
      <p className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2.5 text-[13px] text-amber-100">This is a copy of the site's code: each page's finished HTML, the whole stylesheet and the whole script. Switched on, the site runs this copy in place of the template's own code, and the theme is locked. What you change in a page's HTML stays as you wrote it; the parts you leave alone keep following your content. The copy no longer follows Studio updates to the template, and a mistake in it can break the site: switch it off to go back to the template at once.</p>
      <Toggle id="f-code-on" label="Use this code on the site" checked={on} onChange={turn} />
      {busy && <p className="text-[13px] text-ink-300" role="status">Copying the code…</p>}
      {err && <p className="text-[13px] text-red-300" role="alert">{err}</p>}
      {!has && !busy && <div className="flex flex-wrap items-center gap-2 text-[13px]"><button type="button" className="btn btn-sm" onClick={() => void copy(false)}>Copy the template's code here</button><span className="text-ink-400">Nothing is copied yet. Switching it on copies the code first.</span></div>}
      {has && on && <p className="text-[13px] text-ink-300">The site is running this code. The theme cannot be changed while it is on. Switch it off to change the theme or to delete this code; the code stays saved.</p>}
      {has && !on && <div className="flex flex-col gap-2 text-[13px]">
        <p className="text-ink-300">Switched off: the site runs the template's own code. Your copy below is kept.</p>
        <div className="flex flex-wrap items-center gap-2">
          {ask === "delete" ? <><span className="text-ink-200">Delete your copy of the code? This cannot be undone.</span><button type="button" className="btn btn-sm border-red-400/50 text-red-200" onClick={() => { delete root.code; setAsk(""); bump(); }}>Yes, delete it</button><button type="button" className="btn btn-sm" onClick={() => setAsk("")}>Keep it</button></>
            : ask === "again" ? <><span className="text-ink-200">Replace your copy with the template's current code? Your changes are lost.</span><button type="button" className="btn btn-sm" onClick={() => void copy(false)}>Yes, replace it</button><button type="button" className="btn btn-sm" onClick={() => setAsk("")}>Keep mine</button></>
            : <><button type="button" className="btn btn-sm border-red-400/50 text-red-200" onClick={() => setAsk("delete")}>Delete this code</button><button type="button" className="btn btn-sm" onClick={() => setAsk("again")}>Copy the template's code again</button></>}
        </div>
      </div>}
      {has && <>
        <div className="flex flex-col gap-2 rounded-lg border border-ink-700 p-3">
          <div className="flex flex-wrap items-end gap-2 text-[13px]">
            {keys.length > 0 && <label className="flex flex-col gap-1"><span className="font-semibold text-ink-200">Page</span><select className="input py-1.5" aria-label="Page whose HTML is shown" value={cur} onChange={(e) => { setSel(e.target.value); setAsk(""); }}>{keys.map((x) => <option key={x} value={x}>{name(x)}{pages[x].html !== pages[x].base ? " (changed)" : ""}</option>)}</select></label>}
            {ask === "page" ? <><span className="text-ink-200">Copy the page in the preview again? If it is a page you changed, those changes are lost.</span><button type="button" className="btn btn-sm" onClick={() => void page()}>Yes, copy it</button><button type="button" className="btn btn-sm" onClick={() => setAsk("")}>Cancel</button></>
              : <button type="button" className="btn btn-sm" disabled={busy} onClick={() => (keys.some((x) => pages[x].html !== pages[x].base) ? setAsk("page") : void page())}>Copy the HTML of the page in the preview</button>}
            {edited && ask !== "page" && <button type="button" className="btn btn-sm" onClick={() => { root.code = { ...(root.code || {}), pages: { ...pages, [cur]: { html: pages[cur].base, base: pages[cur].base } } }; bump(); }}>Undo my changes to this page</button>}
          </div>
          <p className="text-[12.5px] text-ink-400">Each page has its own HTML. To edit another page, open it in the preview, then press “Copy the HTML of the page in the preview”.</p>
          {cur ? <CodeBox key={cur} label="HTML" value={pages[cur].html} onSave={saveHtml} hint="The finished HTML of this page: menu bar, every section, footer. Change, add, move or remove anything. Your changes show in the preview after a short pause, and stay as you wrote them even if the content changes later; the parts you did not touch keep following your content." />
            : <p className="text-[13px] text-ink-300">No page's HTML is copied yet.</p>}
        </div>
        <CodeBox label="CSS" value={String(k.css || "")} onSave={save("css")} hint="The template's whole stylesheet. A change shows in the preview after a short pause. Left empty, the template's own styles are used." />
        <CodeBox label="JavaScript" value={String(k.js || "")} onSave={save("js")} hint="The template's whole script: it draws the pages from your content and makes them work. The preview reloads after a change. If it cannot start, the template's own code is shown and the preview says why." />
      </>}
    </div>
  );
}

/** Studio only: tick the sections this site's own admin page shows. Unticked ones are listed in content.cms.hide and
 *  left out of that admin page's menu (the Studio always shows everything). */
export { ADMIN_EXTRAS };
function AdminSectionsField() {
  const { tpl, root, bump } = useCtx();
  root.cms = root.cms || {};
  const hide: string[] = Array.isArray(root.cms.hide) ? root.cms.hide : [];
  const allow: string[] = Array.isArray(root.cms.allow) ? root.cms.allow : [];
  const rows = adminFeatures(tpl.id, root);
  // Packages (Settings → Project defaults → Site admin Features): this site takes one, or is ticked by hand.
  const PV = Array.isArray(root.studioDefaults?.on) && root.studioDefaults.on.includes("adminfeat") ? root.studioDefaults.v?.adminfeat : null, pkg = PV ? sitePkg(root) : "custom";
  const pick = (v: string) => { root.cms.pkg = v; if (v !== "custom") applyPackage(root, tpl.id, PV); bump(); };
  const byHand = () => { if (PV) root.cms.pkg = "custom"; };
  const groups = [...new Set(rows.map((r) => r[2]))];
  const set = (next: string[]) => { byHand(); root.cms.hide = next; bump(); };
  const toggle = (id: string) => set(hide.includes(id) ? hide.filter((x) => x !== id) : [...hide, id]);
  return (
    <div className="flex flex-col gap-3" aria-label="Features in this site's admin page">
      <p className="text-[13px] text-ink-300">Untick what this site's owner shouldn't see in their admin page. It applies to this site only, the next time you publish. The Studio keeps showing everything, and anything already set up keeps working on the site.</p>
      {PV && <fieldset className="rounded-lg border border-brand-400/40 bg-brand-500/10 p-3" aria-label="Package">
        <legend className="px-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-300">Package</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Package for this site">
          {([["default", `${tpl.name || "Type"} default (${PKGS.find((x) => x.id === defaultPkg(PV))!.label})`], ...PKGS.map((x) => [x.id, x.label]), ["custom", "Custom"]] as [string, string][]).map(([id, label]) => (
            <label key={id} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-[13px] font-semibold ${pkg === id ? "border-brand-400 bg-brand-500/20 text-ink-100" : "border-ink-600 text-ink-300 hover:text-ink-100"}`}>
              <input type="radio" name="site-admin-pkg" className="accent-brand-500" checked={pkg === id} onChange={() => pick(id)} />{label}</label>))}
        </div>
        <p className="mt-2 text-[12.5px] text-ink-400">{pkg === "custom" ? "This site's features are ticked by hand below and stay as they are when the packages change. Choose a package to go back to it." : "The ticks below come from the package (Settings → Project defaults → Site admin Features) and follow it when it changes. Tick or untick anything to make this site Custom."}</p>
      </fieldset>}
      {groups.map((g) => (
        <fieldset key={g} className="rounded-lg border border-ink-700 p-3">
          <legend className="px-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-400">{g}</legend>
          <div className="grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
            {rows.filter((r) => r[2] === g).map(([id, label]) => <label key={id} className="flex items-center gap-2 text-[13px]"><input type="checkbox" className="accent-brand-500" checked={!hide.includes(id)} onChange={() => toggle(id)} />{label}</label>)}
          </div>
        </fieldset>
      ))}
      <fieldset className="rounded-lg border border-ink-700 p-3" aria-label="Codes this site may send">
        <legend className="px-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-400">Codes by WhatsApp and SMS</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-[13px]"><span className="font-semibold text-ink-100">Sign-in codes for this site's admin page</span>
            <select className="input py-1.5 text-[13px]" aria-label="Sign-in codes for this site's admin page" value={root.cms.msg?.login ?? "both"} onChange={(e) => { root.cms.msg = { ...(root.cms.msg || {}), login: e.target.value }; bump(); }}>
              <option value="email">Email only</option><option value="wa">Email, and WhatsApp</option><option value="sms">Email, and SMS</option><option value="both">Email, WhatsApp and SMS</option></select></label>
          <label className="flex flex-col gap-1 text-[13px]"><span className="font-semibold text-ink-100">Codes for customers at checkout</span>
            <select className="input py-1.5 text-[13px]" aria-label="Codes for customers at checkout" value={root.cms.msg?.checkout ?? "both"} onChange={(e) => { root.cms.msg = { ...(root.cms.msg || {}), checkout: e.target.value }; bump(); }}>
              <option value="none">None (no mobile verification)</option><option value="wa">WhatsApp only</option><option value="sms">SMS only</option><option value="both">WhatsApp or SMS (the customer chooses when both are set up)</option></select></label>
        </div>
        <p className="mt-2 text-[12.5px] text-ink-400">What this site's owner may switch on under WhatsApp and SMS in their admin page. A way that isn't allowed is greyed out there (the SMS card is hidden when SMS isn't allowed for anything), and the site's database refuses to send those codes. Sign-in always works by email. Email verification at checkout is a separate switch under the checkout settings. Applies the next time you publish.</p>
      </fieldset>
      <fieldset className="rounded-lg border border-ink-700 p-3" aria-label="Extras for this site's admin page">
        <legend className="px-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-400">Extras (off unless ticked)</legend>
        <label className="flex items-start gap-2 text-[13px]"><input type="checkbox" className="mt-0.5 accent-brand-500" checked={allow.includes("customEngine")} onChange={() => { byHand(); root.cms.allow = allow.includes("customEngine") ? allow.filter((x) => x !== "customEngine") : [...allow, "customEngine"]; bump(); }} />
          <span>Custom engine for translations<span className="block text-ink-400">Lets this site's owner choose “Custom engine” under Languages → Translate with. Without it their admin page offers Cloudflare AI and the Picaffectz system only.</span></span></label>
        <label className="mt-2 flex items-start gap-2 text-[13px]"><input type="checkbox" className="mt-0.5 accent-brand-500" checked={allow.includes("code")} onChange={() => { byHand(); root.cms.allow = allow.includes("code") ? allow.filter((x) => x !== "code") : [...allow, "code"]; bump(); }} />
          <span>Code Update<span className="block text-ink-400">Shows the “Code Update” section in this site's admin page, so its owner can edit and run their own copy of the site's code. Without it only the Studio can change that code; what is already saved keeps working either way.</span></span></label>
      </fieldset>
      <div className="flex flex-wrap items-center gap-2 text-[13px]"><button type="button" className="btn btn-sm" disabled={!hide.length} onClick={() => set([])}>Show everything</button><span className="text-ink-400">{hide.length ? `${hide.length} hidden` : "Everything is shown"}</span></div>
    </div>
  );
}
