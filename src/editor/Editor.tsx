import { MENU_LAYOUTS, applyForced, applyLayout } from "./menuLayout";
import { savedStyle } from "../themes/themestyle";
import { Layouts, Motifs, Natural } from "../themes/catalog";
import { packMedia } from "../lib/pictures";
import { pushPref } from "../lib/prefs";
import { tourSections } from "../ui/Tour";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, Fragment } from "react";
import { useToast } from "../ui/kit";
import type { Field, TemplateDef } from "../schema/types";
import { Ctx, FieldView, openListItem, type EditorCtx } from "./fields";
import { locateField } from "./locate";
import { NavDrawer } from "./NavDrawer";
import { DefaultsLock, Locked } from "./DefaultsLock";
import { cardOff, cardSections, following, ownsOf, partOff, splitFields } from "../lib/projdefaults";
import { studioHidden } from "../lib/features";
import { applyMenu, type MenuCfg, type MenuItem } from "../lib/menus";

/** Click-to-edit: the preview asks the editor to show a field ({ path }) or a whole section ({ cat }). */
export const GOTO_EVENT = "studio:goto";
/** Back to the site admin's Home. */
export const HOME_EVENT = "studio:home";
/** What onCategory is told while Home is shown (not a section id: a shop has a section called "home"). */
export const AT_HOME = "@home";
/** A phone's bottom bar asks for the list of every section. */
export const SECTIONS_EVENT = "studio:sections";
/** The menu heading for sign-in people, email, codes, the backend and payments (it used to be "Advanced setup"). */
import { treeFor, resolveTree, type CompDef, type PageDef } from "./components";
import { CompTree } from "./CompTree";
import { CommandPalette, type Command } from "./CommandPalette";
import { PREVIEW_PART_EVENT } from "./fields";
export const ADV_GROUP = "Advanced configuration";
const LOOK_GROUP = "Look & feel";

export type ExtraPanel = { id: string; label: string; group: string; desc: string; render: () => ReactNode };

/** Category navigation + the cards of the selected category. Mutates `draft` and calls `onChange`. */
/** Field types that choose a theme or its style. */
const LOOK_FIELDS = ["themes", "themeStyle", "paletteFrom"];
/** A card's fields without those that set the site's look (theme pickers, every setting under content.theme and the
 *  sections' own backgrounds); a group left with nothing but notes goes too. */
function withoutLook(fields: Field[]): Field[] {
  const out: Field[] = [];
  for (const f of fields as any[]) {
    if (LOOK_FIELDS.includes(f.t) || (typeof f.path === "string" && /^(theme|sectionBg)\./.test(f.path) && f.t !== "list")) continue;
    if (Array.isArray(f.fields)) { const inner = withoutLook(f.fields); if (inner.some((x: any) => x.t !== "note")) out.push({ ...f, fields: inner }); continue; }
    out.push(f);
  }
  return out;
}

/** A section's cards are split into tabs by purpose (from each card's title), the same for every website type and both admins. */
const CARD_TABS = [["content", "Content"], ["links", "Buttons & links"], ["media", "Graphics & media"], ["style", "Style"]] as const;
export function cardTab(title: string): string {
  const t = title.toLowerCase();
  if (/advanced|style|colou?r|shape|align|spacing|font|typograph|animation|motion/.test(t)) return "style";
  if (/graphic|image|photo|picture|slide|video|gallery|logo|icon|\bband\b|ticker|wall|media|cover|(?<!consent )banner|carousel/.test(t)) return "media";
  if (/background|layout|theme|look/.test(t)) return "style";
  if (/^(main )?buttons?\b|links?\b(?! previews)|call to action|\bcta\b/.test(t)) return "links";
  return "content";
}

/** A card that needs the whole row when cards sit side by side: lists, long texts, connections and big cards. */
function bigCard(fields: any[]): boolean {
  let n = 0;
  const walk = (fs: any[]): boolean => fs.some((f) => { if (!f) return false; if (f.t === "grid") return walk(f.fields || []); if (f.t !== "note") n++;
    return ["list", "mailtpl", "connection", "images", "strings", "themes", "adminThemes", "adminSections", "code", "codeTemplate", "legalPages", "translations", "siteWords", "feedLinks", "previewPages", "googleReviews", "presets", "a11yCheck", "adminLook", "themeStyle"].includes(f.t) || (f.t === "textarea" && (f.rich || f.code || (f.rows || 0) > 5)); });
  return walk(fields || []) || n > 6;
}

export function Editor({ tpl, draft, version, onChange, upload, img, extras = [], onCategory, site = false, menu: savedMenu, cf, noLook = false, full = false, commands, flow, home, start }: {
  /** Opens on this section (AT_HOME: Home) rather than the first: a site admin tab coming back where it was left. */
  start?: string;
  /** The site admin's Home (it opens there): drawn in place of a section, with the menu beside it. Given what it needs to send people on. */
  home?: (api: { nav: { id: string; label: string; group: string; desc?: string; extra?: boolean; from: string[] }[]; go: (id: string) => void; goPath: (path: string) => void; used: Record<string, number> }) => ReactNode;
  /** The site admin's layout: the menu, then the site, then this form on the right ("side"), or the form using the whole width ("whole": the preview is put away). The form is flat: plain headings, nothing folds. */
  flow?: "side" | "whole";
  /** Search first (Ctrl+K): the admin's own actions (save, publish…) offered beside every section and setting. Given: the palette is on. */
  commands?: Command[];
  tpl: TemplateDef;
  draft: any;
  version: number;
  onChange: () => void;
  upload: EditorCtx["upload"];
  img: EditorCtx["img"];
  extras?: ExtraPanel[];
  /** Told the open section; and, each time it settles, whether it is a site-wide settings section (Settings, Legal, Advanced configuration, Title & metadata), which the site admin shows as one open page. */
  onCategory?: (id: string, settings?: boolean, /** A panel of records or setup (orders, enquiries, customers, reviews, connections…): nothing on the site to look at beside it. */ panel?: boolean) => void;
  /** In the site's own admin page: hides Studio-only settings and limits themes to those the Studio allows. */
  site?: boolean;
  /** Renamed, reordered, regrouped or combined sections (Settings → Project defaults → Site Studio Menu). */
  menu?: MenuCfg;
  /** Leave out the settings that change the look (the Studio's project editor with its live preview switched off). */
  noLook?: boolean;
  /** No live preview beside the editor: use the whole width, with smaller cards side by side on large screens. */
  full?: boolean;
  /** The site's own Cloudflare database, when it is hosted on one. */
  cf?: EditorCtx["cf"];
}) {
  // The site's style as opened (its last saved state), kept for Theme style's “Current saved theme” and Colours → Saved colours.
  if (draft?.theme && typeof draft.theme === "object") savedStyle(draft.theme);
  tpl.prepare?.(draft);
  // Only natural looks: older mesh, blob and floating-shape settings take their nearest natural setting (src/fx/natural.js).
  if (draft?.theme && Natural) Object.assign(draft.theme, Natural.theme(draft.theme));
  const [cat, setCat] = useState(start && start !== AT_HOME ? start : tpl.schema[0].id);
  // Modify web components: one component open by itself (only its own cards), reached from the tree in the menu.
  // The old standard admin page name reads as what it is now: studio.
  if (draft?.cms && /^\s*admin(\.html?)?\s*$/i.test(String(draft.cms.adminPage ?? ""))) draft.cms.adminPage = "studio";
  // Cards fold away on their title; what is folded is remembered on this device.
  // Every card starts open (the tabs keep a section short); a card closed by hand stays closed.
  const [shut, setShut] = useState<Record<string, true>>(() => { try { return JSON.parse(localStorage.getItem("editor-cards-shut2") || "{}") || {}; } catch { return {}; } });
  const fold = (k: string) => setShut((m) => { const n = { ...m }; if (n[k]) delete n[k]; else n[k] = true; try { localStorage.setItem("editor-cards-shut2", JSON.stringify(n)); } catch { /* private mode */ } return n; });
  // The tab open in each section, and whether the editor is wide enough for two columns of cards.
  const [tabSel, setTabSel] = useState<Record<string, string>>({}), [twoCol, setTwoCol] = useState(false);
  const [only, setOnly] = useState<{ key: string; label: string; where: string; refs: { cat: string; title: string }[] } | null>(null), [selKey, setSelKey] = useState("");
  // Home (the site admin opens there). Going to any section leaves it; the Home button, or HOME_EVENT, comes back.
  const [atHome, setAtHome] = useState(!!home && (!start || start === AT_HOME));
  useEffect(() => { if (!home) return; const on = () => { setAtHome(true); setQ(""); setSheet(false); }; addEventListener(HOME_EVENT, on); return () => removeEventListener(HOME_EVENT, on); }, [!!home]);
  /** Opens a section whole (the plain menu, search, a jump from the preview). */
  const goCat = (id: string) => { setAtHome(false); setOnly(null); setSelKey(""); setCat(id); };
  // A photo or video element pack fetches its pictures or clips once it is picked (kept in theme.motifMedia, so the site
  // itself never asks for them); until then, and without a photo key, it shows its emoji.
  const packNow = String(draft?.theme?.motif || ""), packKind = Motifs.kindOf?.(packNow) || "";
  useEffect(() => {
    const th = draft?.theme; if (!th || (packKind !== "photo" && packKind !== "video") || th.motifMedia?.pack === packNow) return;
    let live = true;
    packMedia(packNow, packKind).then((items) => { if (!live || !items.length || draft.theme?.motif !== packNow) return; draft.theme.motifMedia = { pack: packNow, items }; onChange(); });
    return () => { live = false; };
  }, [packNow]);
  // A page layout built from parts (portfolio): when picked, it writes the motion, reveal, hover, scrolling and section
  // layouts it suits into the theme (all still editable), and fetches its video loop when it has a video hero or page.
  const kitNow = String(draft?.theme?.kit || ""), kitWas = useRef(kitNow);
  useEffect(() => {
    const th = draft?.theme, was = kitWas.current; kitWas.current = kitNow;
    const L = Layouts.pl?.(kitNow); if (!th || !L || was === kitNow) return;
    const before = Layouts.pl?.(was);
    if (before && !L.values.animBg && th.animBg === before.live) th.animBg = "";
    Object.assign(th, L.values); onChange();
    if ((L.attrs.hero === "media" || L.attrs.bg === "video") && th.plMedia?.kit !== kitNow)
      packMedia(L.clip, "video").then((items) => { const v = items[(kitNow.length) % Math.max(1, items.length)]; if (!v || draft.theme?.kit !== kitNow) return; draft.theme.plMedia = { kit: kitNow, url: v.url, poster: v.poster, auto: true, credit: v.credit }; onChange(); });
  }, [kitNow]);
  const { nav, tree, groups, shown, allCards } = buildNav(tpl, draft, { site, extras, menu: savedMenu, noLook, noFestival: !site && studioHidden().has("festival") });
  /** The menu entry showing a section (itself, or the one it was combined into). */
  const entryOf = (id: string) => nav.find((e) => e.from.includes(id));
  // The standard menu leaves out the sections the tree reaches in full; a custom admin menu keeps every one of them.
  const openComp = (pg: PageDef | null, c: CompDef) => {
    if (!tree) return;
    const cards = tree.cardsOf(c), key = (pg?.id || "") + "/" + c.id;
    setAtHome(false);
    if (cards.length) { setOnly({ key, label: c.label, where: pg ? `On the ${pg.label} page` : "Shared by every page", refs: cards.map((x) => ({ cat: x.cat, title: x.card.title })) }); setCat(entryOf(cards[0].cat)?.id || cards[0].cat); }
    else if (c.open && entryOf(c.open)) { setOnly(null); setCat(entryOf(c.open)!.id); }
    else return;
    setSelKey(key); setQ(""); setSheet(false); scroller.current?.scrollTo({ top: 0 });
    setTimeout(() => dispatchEvent(new CustomEvent(PREVIEW_PART_EVENT, { detail: { file: pg?.file, part: c.part } })), 60);
  };
  const openMore = (id: string) => { const e = entryOf(id); if (!e) return; setAtHome(false); setOnly(null); setCat(e.id); setSelKey("more/" + id); setQ(""); setSheet(false); };
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = scroller.current; if (!el || typeof ResizeObserver === "undefined") return; const ro = new ResizeObserver(() => setTwoCol(el.clientWidth >= 820)); ro.observe(el); return () => ro.disconnect(); }, []);
  const [focus, setFocus] = useState<{ id: string; n: number } | null>(null);
  const [, poke] = useState(0);
  useEffect(() => {
    // (told every time, also on a jump to a field: whether this is a settings page is only said here)
    onCategory?.(atHome ? AT_HOME : cat, !atHome && isSettings, !atHome && !!entry?.extra && !only);
    if (focus) return; // a jump scrolls to its field instead
    scroller.current?.scrollTo(0, 0);
  }, [cat, atHome]);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent).detail || {};
      if (d.path) {
        const loc = locateField(tpl.schema, d.path, draft);
        // A place that isn't one field (a line inside a list): its section, when one was given.
        if (!loc) { if (d.cat && entryOf(d.cat)) { goCat(entryOf(d.cat)!.id); onCategory?.(entryOf(d.cat)!.id); scroller.current?.scrollTo({ top: 0, behavior: "smooth" }); } return; }
        loc.open.forEach(openListItem);
        setAtHome(false);
        setFocus({ id: loc.domId || "", n: Date.now() });
        const to = entryOf(loc.cat)?.id || loc.cat;
        if (loc.card) { const tb = cardTab(loc.card); setTabSel((m) => ({ ...m, [to]: tb })); }
        // (already in that section: only this screen is drawn again, to open a list item; nothing was changed, so nothing becomes "unsaved")
        if (to !== curId || only) { goCat(to); onCategory?.(to); } else poke((n) => n + 1);
      } else if (d.cat && entryOf(d.cat)) { goCat(entryOf(d.cat)!.id); onCategory?.(entryOf(d.cat)!.id); scroller.current?.scrollTo({ top: 0, behavior: "smooth" }); }
    };
    addEventListener(GOTO_EVENT, on);
    return () => removeEventListener(GOTO_EVENT, on);
  }, [tpl, draft, cat, nav.map((c) => c.id + ":" + c.from.join("+")).join()]);
  useEffect(() => {
    if (!focus) return;
    const t = setTimeout(() => {
      let el = focus.id ? document.getElementById(focus.id) : null;
      // File inputs are hidden: use their label (the Upload button) and the field around it.
      if (el && !el.offsetParent) el = document.querySelector<HTMLElement>(`label[for="${focus.id}"]`) || el.parentElement;
      const box = (el?.closest(".field, [data-field]") as HTMLElement | null) || el?.parentElement || el;
      if (box) {
        box.scrollIntoView({ block: "center", behavior: "smooth" });
        box.classList.remove("jump-flash"); void box.offsetWidth; box.classList.add("jump-flash");
        setTimeout(() => box.classList.remove("jump-flash"), 1800);
      }
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el.offsetParent) (el as HTMLInputElement).focus({ preventScroll: true });
      setFocus(null);
    }, 80);
    return () => clearTimeout(t);
  }, [focus]);
  // Menu headings fold their sections away (the open section stays visible); remembered in this browser.
  const [folded, setFolded] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("studio-menu-fold") || "[]"); } catch { return []; } });
  const foldGroup = (g: string) => setFolded((f) => { const n = f.includes(g) ? f.filter((x) => x !== g) : [...f, g]; try { localStorage.setItem("studio-menu-fold", JSON.stringify(n)); } catch { /* private mode */ } pushPref({ nav: { fold: n } }); return n; });
  // Changing the menu's list of links (order, a name, where one goes, hiding, adding, removing) is asking for that
  // list on the site: "Use my own menu" switches itself on, so the site follows the list straight away. Switched
  // off by hand afterwards, it stays off until the list is changed again.
  const toast = useToast(), menuWas = useRef<{ d: any; s: string }>({ d: null, s: "" });
  const menuSig = () => JSON.stringify(draft?.menu?.items ?? null);
  if (menuWas.current.d !== draft) menuWas.current = { d: draft, s: menuSig() };
  const bump = useCallback(() => {
    const s = menuSig();
    if (menuWas.current.d === draft && s !== menuWas.current.s) {
      menuWas.current.s = s;
      if (draft?.menu && Array.isArray(draft.menu.items) && draft.menu.custom !== true) { draft.menu.custom = true; toast("“Use my own menu” is now on: the site's menu follows this list."); }
    }
    onChange();
  }, [draft, onChange]); // eslint-disable-line react-hooks/exhaustive-deps
  const ctx = useMemo<EditorCtx>(() => ({ tpl, root: draft, bump, upload, img, site, cf }), [tpl, draft, bump, upload, img, version, site, cf?.api, cf?.site]);
  // Search the menu: section names, what each is for, card titles and the labels of the settings inside.
  const [q, setQ] = useState("");
  const index = useMemo(() => {
    const rows: { id: string; label: string; group: string; where: string; text: string; path?: string }[] = [];
    const walk = (fields: any[], add: (label: string, path?: string) => void, top = true) => { for (const f of fields || []) {
      if (!f) continue;
      if (f.t === "grid" || f.t === "when") walk(f.fields, add, top);
      else if (f.t === "list") { if (f.label) add(f.label, top ? f.path : undefined); walk(f.item, (l) => add(l, top ? f.path : undefined), false); }
      else if (f.t === "note") continue;
      else if (f.label) add(f.label, top ? f.path : undefined);
    } };
    for (const e of nav) {
      rows.push({ id: e.id, label: e.label, group: e.group, where: "", text: (e.label + " " + ((e as any).desc || "")).toLowerCase() });
      for (const cid of e.from) { const c = shown.find((x) => x.id === cid); if (!c) continue;
        if (c.desc) rows.push({ id: e.id, label: e.label, group: e.group, where: "", text: c.desc.toLowerCase() });
        for (const card of c.cards) { rows.push({ id: e.id, label: e.label, group: e.group, where: card.title, text: card.title.toLowerCase() }); walk(card.fields, (l, path) => rows.push({ id: e.id, label: e.label, group: e.group, where: `${card.title} → ${l}`, text: l.toLowerCase(), path })); } }
      const x = extras.find((y) => y.id === e.id); if (x?.desc) rows.push({ id: e.id, label: e.label, group: e.group, where: "", text: x.desc.toLowerCase() });
    }
    return rows;
  }, [tpl, nav.map((c) => c.id + ":" + c.label).join(), site]);
  const found = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) return null;
    const out: typeof index = [], seen = new Set<string>();
    // A section's own name first, then the settings inside sections.
    for (const pass of [0, 1]) for (const r of index) { if ((pass === 0) !== !r.where) continue; if (!words.every((w) => r.text.includes(w))) continue; const k = r.id + "|" + r.where; if (seen.has(k) || (pass === 0 && seen.has(r.id + "|"))) continue; seen.add(k); out.push(r); if (out.length >= 14) return out; }
    return out;
  }, [q, index]);
  // On a phone the menu is a full-screen list opened from one bar (the section's name, with previous and next beside it).
  const [sheet, setSheet] = useState(false), navRef = useRef<HTMLElement>(null);
  // On a computer the menu is a drawer: a row with an icon for each main group, which opens a list beside it. It can be
  // narrow (icons only) or wide, or swapped for the full list; both choices are remembered on this device.
  const pref = (k: string, d: string) => { try { return localStorage.getItem(k) || d; } catch { return d; } }, keep = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private window */ } };
  const [wide, setWide] = useState(() => pref("studio-nav-wide", "1") === "1"), [landed, setLanded] = useState(0);
  useEffect(() => { const on = () => setSheet(true); addEventListener(SECTIONS_EVENT, on); return () => removeEventListener(SECTIONS_EVENT, on); }, []);
  const drawer = true; // one menu for everyone: the drawer (the old "full list" view is gone; phones keep their own list)
  const drawerPick = (id: string) => { setQ(""); goCat(id); onCategory?.(id); scroller.current?.scrollTo({ top: 0 }); setLanded(Date.now()); };
  useEffect(() => {
    if (!sheet) return;
    const cur = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]'); cur?.scrollIntoView({ block: "center" });
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setSheet(false); }; addEventListener("keydown", esc); return () => removeEventListener("keydown", esc);
  }, [sheet]);
  const pick = (r: { id: string; path?: string }) => { setQ(""); setSheet(false); if (r.path) dispatchEvent(new CustomEvent(GOTO_EVENT, { detail: { path: r.path } })); else { goCat(r.id); onCategory?.(r.id); } };
  // The site admin's quick tour walks through these sections, opening each one and saying what it is for.
  if (site) tourSections.list = nav.map((n: any) => ({ id: n.id, label: n.label, group: n.group, desc: String(n.desc || ""), cards: (n.cards || []).map((c: any) => String(c?.card?.title || "")).filter(Boolean) }));
  const entry = entryOf(cat) || nav[0];
  const curId = entry?.id;
  // Home's "Where you work most": a section counts once each time the admin is opened and something in it is changed (kept on this device).
  const useKey = "studio-sec-use:" + tpl.id, counted = useRef(new Set<string>()), v0 = useRef(version);
  const [used, setUsed] = useState<Record<string, number>>(() => { try { return JSON.parse(localStorage.getItem(useKey) || "{}") || {}; } catch { return {}; } });
  useEffect(() => {
    if (!home || atHome || version <= v0.current || !curId || counted.current.has(curId)) { if (version < v0.current) v0.current = version; return; }
    counted.current.add(curId);
    setUsed((u) => { const n = { ...u, [curId]: (u[curId] || 0) + 1 }; try { localStorage.setItem(useKey, JSON.stringify(n)); } catch { /* private mode */ } return n; });
  }, [version]);
  const extra = entry?.extra ? extras.find((e) => e.id === entry.id) : undefined;
  // Site-wide settings (the site admin): one open page, every group shown with a list to jump between them, no tabs.
  const isSettings = !!flow && !!entry && (/^(settings|advanced|legal)/i.test(entry.group) || entry.from.includes("seo"));
  const page = isSettings && flow === "whole" && !entry?.extra && !only && !atHome;
  const [jumpAt, setJumpAt] = useState(0);
  useEffect(() => {
    const el = scroller.current; if (!page || !el) return;
    const on = () => { const top = el.getBoundingClientRect().top + 96; let at = 0; el.querySelectorAll<HTMLElement>("[data-jump]").forEach((x, i) => { if (x.getBoundingClientRect().top <= top) at = i; }); if (el.scrollTop + el.clientHeight >= el.scrollHeight - 4) at = Math.max(at, el.querySelectorAll("[data-jump]").length - 1); setJumpAt(at); };
    on(); el.addEventListener("scroll", on, { passive: true }); return () => el.removeEventListener("scroll", on);
  }, [page, curId]);
  const flat = groups.flatMap((g) => g.items), at = flat.findIndex((x) => x.id === curId), step = (d: number) => { const n = flat[at + d]; if (n) { goCat(n.id); onCategory?.(n.id); } };

  const treeNode = (done?: () => void) => tree && <CompTree tree={tree} content={draft} sel={selKey} onOpen={(pg, c) => { openComp(pg, c); done?.(); }} onMore={(id) => { openMore(id); done?.(); }} onChange={onChange} noAdd={!!site && partOff(draft, "x-add-component")} />;
  return (
    <Ctx.Provider value={ctx}>
      {commands && <CommandPalette index={index} commands={commands} onPick={pick} />}
      <div className={`flex min-h-0 flex-1 flex-col md:flex-row ${flow ? "lg:contents" : ""}`}>
        <div className="flex flex-none items-center gap-1.5 border-b border-ink-700 bg-ink-900 p-2 md:hidden" aria-label="Section">
          <button type="button" className="btn btn-sm flex-none px-3 text-base" aria-label="Previous section" disabled={at <= 0} onClick={() => step(-1)}>‹</button>
          <button type="button" onClick={() => setSheet(true)} aria-haspopup="dialog" aria-expanded={sheet} className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-ink-600 bg-ink-950 px-3 py-1.5 text-left">
            <span className="min-w-0 flex-1">{atHome ? <><span className="block truncate text-[10.5px] font-bold uppercase tracking-widest text-ink-500">{flat.length} sections</span><span className="block truncate text-[15px] font-extrabold text-ink-100">Home</span></> : <><span className="block truncate text-[10.5px] font-bold uppercase tracking-widest text-ink-500">{[entry?.group, entry?.sub].filter(Boolean).join(" · ")}{at >= 0 ? ` · ${at + 1} of ${flat.length}` : ""}</span><span className="block truncate text-[15px] font-extrabold text-ink-100">{entry?.label}</span></>}</span>
            <span className="flex-none text-[12px] font-semibold text-ink-400">All <span aria-hidden>▾</span></span>
          </button>
          <button type="button" className="btn btn-sm flex-none px-3 text-base" aria-label="Next section" disabled={at < 0 || at >= flat.length - 1} onClick={() => step(1)}>›</button>
        </div>
        <nav ref={navRef} aria-label="Content categories" className={`scroll-thin ${sheet ? "fixed inset-0 z-[80] flex" : "hidden"} flex-none flex-col gap-1 overflow-y-auto bg-ink-900 p-3 md:static md:z-auto md:flex md:border-r md:border-ink-700 ${flow ? "lg:order-1" : ""} ${drawer && !wide ? "md:w-[64px] md:p-2" : "md:w-60"}`}>
          <div className="sticky -top-3 z-10 -mx-3 -mt-3 flex-none bg-ink-900 px-3 pb-1 pt-3">
            <div className="mb-2 flex items-center md:hidden"><b className="flex-1 text-base font-extrabold">All sections</b><button type="button" className="btn btn-sm" onClick={() => setSheet(false)}>Close</button></div>
            <label className="sr-only" htmlFor="menu-search">Search the settings</label>
            <input id="menu-search" type="search" className={`input w-full py-2 text-[15px] md:py-1.5 md:text-[13px] ${drawer && !wide ? "md:hidden" : ""}`} placeholder="Search settings" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setQ(""); if (e.key === "Enter" && found?.length) pick(found[0]); }} />
          </div>
          {home && !found && <button type="button" data-tour="home" aria-current={atHome ? "page" : undefined} title="Home" onClick={() => { setAtHome(true); setSheet(false); scroller.current?.scrollTo({ top: 0 }); }}
            className={`flex flex-none items-center gap-3 rounded-lg px-2.5 py-2.5 text-left text-[15px] font-bold transition md:py-2 md:text-[13.5px] ${drawer && !wide ? "md:justify-center" : ""} ${atHome ? "bg-brand-500/15 text-ink-100" : "text-ink-300 hover:bg-ink-800 hover:text-ink-100"}`}>
            <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 flex-none" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 11 12 4l8 7" /><path d="M6 10v9.5h4.5V15h3v4.5H18V10" /></svg>
            <span className={drawer && !wide ? "md:hidden" : ""}>Home</span>
          </button>}
          {found && (
            <ul className="flex flex-col gap-1" aria-label="Search results">
              {found.map((r, i) => (
                <li key={i} className="flex-none"><button type="button" onClick={() => pick(r)} className="flex w-full flex-col rounded-lg px-2.5 py-2 text-left text-[13.5px] font-semibold text-ink-200 hover:bg-ink-800 hover:text-ink-100">
                  <span>{r.label}</span>{r.where ? <span className="whitespace-normal text-[11.5px] font-normal text-ink-400">{r.where}</span> : <span className="text-[11px] font-normal uppercase tracking-wide text-ink-500">{r.group}</span>}
                </button></li>
              ))}
              {!found.length && <li className="px-2.5 py-2 text-[13px] text-ink-400">Nothing matches “{q}”.</li>}
            </ul>
          )}
          {!found && drawer && <div className="hidden md:block"><NavDrawer groups={groups} cur={selKey || atHome ? "" : curId} tree={tree ? { label: tree.def.label, group: tree.def.group, active: !!selKey, render: treeNode } : undefined} wide={wide} onWide={(v) => { setWide(v); keep("studio-nav-wide", v ? "1" : "0"); pushPref({ nav: { wide: v } }); }} onPick={drawerPick} /></div>}
          {!found && groups.map((g) => { const shut = folded.includes(g.group); return (
            <div key={g.group} className={`flex flex-col gap-1 ${drawer ? "md:hidden" : ""}`}>
              <button type="button" onClick={() => foldGroup(g.group)} aria-expanded={!shut} className="flex items-center px-2.5 pb-1 pt-3 text-left text-[11.5px] font-bold uppercase tracking-widest text-ink-500 hover:text-ink-300 md:text-[10.5px]">
                <span className="flex-1">{g.group}</span><span aria-hidden className={`inline-block text-[9px] transition-transform ${shut ? "-rotate-90" : ""}`}>▾</span>
              </button>
              {tree && g.group === tree.def.group && !shut && treeNode()}
              {g.items.filter((it) => !shut || curId === it.id).map((it, i, list) => {
                // A sub-heading ("Sections") folds its entries away too; the open one stays visible.
                const key = it.sub ? g.group + "/" + it.sub : "", subShut = !!key && folded.includes(key);
                const head = it.sub && !shut && (i === 0 || list[i - 1].sub !== it.sub);
                return (
                  <Fragment key={it.id}>
                    {head && (
                      <button type="button" onClick={() => foldGroup(key)} aria-expanded={!subShut} className="flex items-center rounded-lg px-2.5 py-2 text-left text-[14px] font-bold text-ink-300 hover:bg-ink-800 hover:text-ink-100 md:py-1.5 md:text-[12.5px]">
                        <span className="flex-1">{it.sub}</span><span className="mr-1.5 text-[11px] font-semibold text-ink-500">{list.filter((x) => x.sub === it.sub).length}</span><span aria-hidden className={`inline-block text-[9px] transition-transform ${subShut ? "-rotate-90" : ""}`}>▾</span>
                      </button>
                    )}
                    {(!subShut || curId === it.id) && (
                      <button type="button" onClick={() => { goCat(it.id); setSheet(false); }} aria-current={!selKey && !atHome && curId === it.id ? "page" : undefined}
                        className={`w-full flex-none rounded-lg px-2.5 py-2.5 text-left text-[15px] font-semibold transition md:whitespace-nowrap md:py-2 md:text-[13.5px] ${it.sub && !shut ? "ml-2.5 w-[calc(100%-10px)] rounded-l-none border-l border-ink-700 pl-3" : ""} ${!selKey && !atHome && curId === it.id ? "bg-brand-500/15 text-ink-100" : "text-ink-400 hover:bg-ink-800 hover:text-ink-100"}`}>
                        {it.label}
                      </button>
                    )}
                  </Fragment>
                );
              })}
            </div>
          ); })}
        </nav>
        {/* The flat form has no cards of its own, so it carries the editor's background itself: in the Studio the page
            behind is the Studio's (its own colour or picture), which a site's "own colours" for its editor don't change. */}
        {/* (relative: anything placed absolutely inside, such as text for screen readers only, then scrolls and is clipped
            with this box. Without it such text sits on the page itself and makes the whole page scroll into blank space.) */}
        <div ref={scroller} data-tour="form" className={`scroll-thin relative min-w-0 flex-1 overflow-y-auto ${flow ? "bg-ink-950 lg:order-3" : ""} ${flow === "side" ? "lg:w-[38%] lg:min-w-[380px] lg:max-w-[540px] lg:flex-none" : ""}`}>
          {home && atHome ? home({ nav: nav.map((e: any) => ({ id: e.id, label: e.label, group: e.group, desc: e.desc, extra: !!e.extra, from: e.from })), go: (id) => { const to = entryOf(id)?.id || id; goCat(to); onCategory?.(to); scroller.current?.scrollTo({ top: 0 }); }, goPath: (path) => dispatchEvent(new CustomEvent(GOTO_EVENT, { detail: { path } })), used }) :
          <div className={page ? "mx-auto flex w-full max-w-[1120px] flex-col gap-4 px-4 py-5 sm:px-6" : full ? "mx-auto grid w-full max-w-[1680px] grid-cols-1 content-start gap-4 px-4 py-5 sm:px-6 lg:px-8 xl:grid-cols-2 xl:gap-5" : `mx-auto flex w-full ${extra?.id === "analytics" ? "max-w-[1400px]" : ""} flex-col gap-4 px-4 py-5 sm:px-6`}>
            <div key={landed} data-tour="section-head" className={`${full ? "xl:col-span-2 " : ""}${landed ? "hub-landed -mx-2 rounded-lg px-2 py-1" : ""}`}>
              <h2 className="text-lg font-extrabold">{only ? only.label : entry?.label}</h2>
              <p className="mt-1 text-sm text-ink-400">{only ? <>{only.where}. <button type="button" className="font-semibold text-brand-300 hover:underline" onClick={() => goCat(curId || cat)}>Show everything in {entry?.label}</button></> : entry?.desc}</p>
            </div>
            {(only || !entry?.extra) && (() => { const shownPd = new Set<string>(), list = (only ? allCards.filter((x) => only.refs.some((r) => r.cat === x.cat && r.title === x.card.title)) : entry?.cards || []).filter(({ card }) => !(site && card.studio && !(card.siteIf && (Array.isArray(draft?.cms?.allow) ? draft.cms.allow : []).includes(card.siteIf))) && (!card.showIf || card.showIf(draft)));
              // Tabs by purpose (Content, Buttons & links, Graphics & media, Style) when a section has 4 cards or more in 2 kinds or more.
              const all = list, kinds = CARD_TABS.filter(([k]) => all.some((x) => cardTab(x.card.title) === k)), tabbed = !only && !page && all.length >= 4 && kinds.length >= 2, tabKey = curId || cat;
              const curTab = kinds.some(([k]) => k === tabSel[tabKey]) ? tabSel[tabKey] : kinds[0]?.[0];
              const inTab = tabbed ? all.filter((x) => cardTab(x.card.title) === curTab) : all;
              // side by side: small cards go in pairs; a big card, or a small one with no partner beside it, takes the whole row
              const span: boolean[] = []; if (twoCol && !page) { let i = 0; while (i < inTab.length) { if (bigCard(inTab[i].card.fields) || i + 1 >= inTab.length || bigCard(inTab[i + 1].card.fields)) { span[i] = true; i++; } else { span[i] = span[i + 1] = false; i += 2; } } }
              // Every card here is hidden for now (with the live preview off, the theme and layout settings are): say so instead of a blank page.
              if (!list.length) return <p className={`rounded-xl border border-ink-700 bg-ink-900/60 px-4 py-3 text-sm text-ink-300 ${full ? "xl:col-span-2" : ""}`}>{noLook ? "The theme and layout settings are shown with the live preview. Choose Show preview at the top to change them." : "Nothing to set here right now."}</p>;
              const tabBar = tabbed ? <div role="tablist" aria-label={`${entry?.label || ""} settings`} className={`flex flex-wrap gap-1 border-b border-ink-700 ${full ? "xl:col-span-2" : ""}`}>
                {kinds.map(([k, label]) => { const n = all.filter((x) => cardTab(x.card.title) === k).length, on = k === curTab; return <button key={k} type="button" role="tab" aria-selected={on} onClick={() => setTabSel((m) => ({ ...m, [tabKey]: k }))}
                  className={`-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-[13.5px] font-semibold transition ${on ? "border-brand-400 text-ink-100" : "border-transparent text-ink-400 hover:text-ink-100"}`}>{label}<span className={`rounded-full px-1.5 text-[11px] font-bold ${on ? "bg-brand-500/25 text-brand-200" : "bg-ink-800 text-ink-400"}`}>{n}</span></button>; })}
              </div> : null;
              const jump = page && inTab.length > 1 ? <nav aria-label="On this page" className="sticky top-4 hidden w-52 flex-none flex-col gap-0.5 lg:flex">
                <p className="px-3 pb-1 text-[11.5px] font-bold text-ink-500">On this page</p>
                {inTab.map(({ card }, i) => <button key={card.title + i} type="button" aria-current={i === jumpAt ? "true" : undefined} onClick={() => scroller.current?.querySelectorAll<HTMLElement>("[data-jump]")[i]?.scrollIntoView({ behavior: "smooth", block: "start" })}
                  className={`rounded-r-lg border-l-2 px-3 py-1.5 text-left text-[13px] font-semibold transition ${i === jumpAt ? "border-brand-400 bg-brand-500/10 text-ink-100" : "border-ink-700 text-ink-400 hover:text-ink-100"}`}>{card.title}</button>)}
              </nav> : null;
              const wrap = (grid: ReactNode) => (page ? <div className="flex min-w-0 items-start gap-6">{jump}<div className="min-w-0 flex-1">{grid}</div></div> : grid);
              return <>{tabBar}{wrap(<div role={tabbed ? "tabpanel" : undefined} className={`grid min-w-0 items-start gap-4 ${twoCol && !page ? "grid-cols-2" : "grid-cols-1"} ${full && !page ? "xl:col-span-2" : ""}`}>{inTab.map(({ card, cat: from }, ci) => { const secs = cardSections(draft, from, card), quiet = secs.length > 0 && secs.every((x) => shownPd.has(x)); secs.forEach((x) => shownPd.add(x)); const ck = tpl.id + ":" + from + ":" + card.title, closed = !flow && !!shut[ck] && !only; return (
              <section key={from + ":" + card.title} data-jump={page ? "" : undefined} style={page ? { scrollMarginTop: 16 } : undefined} className={`${flow === "side" ? "flat-sec flex min-w-0 flex-col gap-4 pb-2" : "card flex min-w-0 flex-col gap-4 p-4 sm:p-5"} ${twoCol && span[ci] ? "col-span-2" : ""}`}>
                {flow ? <h3 className={flow === "side" ? "flat-head sticky top-0 z-[5] -mx-4 border-y border-ink-700/80 px-4 py-2 text-[12.5px] font-extrabold tracking-wide text-ink-200 sm:-mx-6 sm:px-6" : "text-[15px] font-extrabold"}>{card.title}</h3> : <h3 className="text-[15px] font-extrabold"><button type="button" className="-m-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-lg p-2 text-left hover:bg-ink-800/60" aria-expanded={!closed} onClick={() => fold(ck)}>
                  <span className="min-w-0 flex-1">{card.title}</span>
                  <svg viewBox="0 0 24 24" className={`h-4 w-4 flex-none text-ink-400 transition-transform ${closed ? "" : "rotate-180"}`} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
                </button></h3>}
                <div className={closed ? "hidden" : "flex min-w-0 flex-col gap-4"}>
                <DefaultsLock root={draft} secs={secs} quiet={quiet} onChange={onChange} site={site}>{(use) => {
                  if (!use) return card.fields.map((f, i) => <FieldView key={i} f={f} obj={draft} base={from} />);
                  // The fields the Studio's default sets are shown locked; the rest of the card stays this site's own.
                  const owns = ownsOf(draft.studioDefaults.kind, following(draft).filter((x) => secs.includes(x)), from);
                  return splitFields(card.fields, owns).map(({ f, own }, i) => own ? <Locked key={i}><FieldView f={f} obj={draft} base={from} /></Locked> : <FieldView key={i} f={f} obj={draft} base={from} />);
                }}</DefaultsLock>
                </div>
              </section>
            ); })}</div>)}</>; })()}
            {only ? null : full && !page ? <div className="min-w-0 xl:col-span-2">{extra?.render()}</div> : extra?.render()}
          </div>}
        </div>
      </div>
    </Ctx.Provider>
  );
}

/** The editor's menu, as the Studio or a site's own admin page shows it: the template's sections (those shown for this
 *  content) and the extra panels, arranged by the website type's standard layout or a saved menu, the components tree
 *  and the headings in order. Used by the editor and by Project defaults → Site Studio Menu (which edits the layer on top). */
export function buildNav(tpl: TemplateDef, draft: any, o: { site?: boolean; extras: { id: string; label: string; group: string; desc: string }[]; menu?: MenuCfg; noLook?: boolean; noFestival?: boolean }) {
  const site = !!o.site, extras = o.extras, savedMenu = o.menu, noLook = !!o.noLook, noFestival = !!o.noFestival;
  // A menu saved in Project defults → Site Studio Menu (v2) is a layer on the standard menu; an older saved menu replaces it.
  const v2 = savedMenu?.v === 2 ? savedMenu.items : undefined;
  // A website type whose menu is fixed (the personal portfolio) looks the same in the Studio and the site's own admin: no saved menu.
  const menu = v2 || MENU_LAYOUTS[tpl.id]?.fixed ? undefined : savedMenu;
  // The site's own admin page leaves out the sections its Studio unticked for this site (content.cms.hide).
  const cmsHide: string[] = site && Array.isArray(draft?.cms?.hide) ? draft.cms.hide : [];
  const cmsAllow: string[] = Array.isArray(draft?.cms?.allow) ? draft.cms.allow : [];
  const shown = tpl.schema.filter((c) => (!c.showIf || c.showIf(draft)) && !cmsHide.includes(c.id) && !(site && c.siteIf && !cmsAllow.includes(c.siteIf)) && !(c.id === "festival" && noFestival)).map((c) => (site && c.site ? { ...c, label: c.site.label || c.label, group: c.site.group || c.group } : c));
  // …and the cards whose feature isn't in the site's package (a part of a section: Project defaults → Site admin Features).
  const shownP = site ? shown.map((c) => ({ ...c, cards: c.cards.filter((k) => !cardOff(draft, c.id, k.title)) })).filter((c) => c.cards.length) : shown;
  // Without the live preview the look isn't edited: the settings that set the theme, layout, colours, fonts or section
  // backgrounds are left out, and a card or a section left with none goes too.
  const shownL = noLook ? shownP.map((c) => ({ ...c, cards: c.cards.map((k) => (k.fields ? { ...k, fields: withoutLook(k.fields) } : k)).filter((k) => !k.fields || k.fields.some((x: any) => x.t !== "note")) })).filter((c) => c.cards.length) : shownP;
  const nav0 = applyMenu(shownL, extras.filter((e) => !cmsHide.includes(e.id)), menu);
  const byOwnerDay = !menu?.items?.length ? MENU_LAYOUTS[tpl.id] : undefined;
  const nav1 = byOwnerDay ? applyLayout(byOwnerDay, nav0, site) : applyForced(MENU_LAYOUTS[tpl.id], nav0, site);
  // The admin (in the Studio and on the site) keeps the setup that makes it work (sign-in people, email, codes, payments) together in one place, each once.
  const ADV = ["people", "connections", "payments"];
  // Standard menu (no custom one): Look & feel first (the Design heading counts as it), then the content, then
  // Publish & tools, Settings, and Advanced configuration last.
  const navStd: typeof nav1 = !menu?.items?.length ? nav1.map((e) => (ADV.includes(e.id) ? { ...e, group: ADV_GROUP, sub: undefined } : e.group === "Design" ? { ...e, group: LOOK_GROUP } : e)) : nav1;
  const nav = v2 ? layerMenu(navStd, v2) : navStd;
  const treeDef = treeFor(tpl.id, draft, nav);
  const allCards = nav.flatMap((e) => e.cards);
  const tree = treeDef ? resolveTree(treeDef, allCards, new Set(nav.flatMap((e) => e.from)), draft) : null;
  const inTree = (e: { from: string[] }) => !!tree && (!menu?.items?.length || !!MENU_LAYOUTS[tpl.id]?.treeAlways) && e.from.every((id) => tree.covered.has(id));
  const groups: { group: string; items: typeof nav }[] = [];
  for (const it of nav) {
    // (a saved menu keeps its heading order: the components tree's heading takes its place too)
    if (inTree(it)) { if (v2 && !groups.some((x) => x.group === it.group)) groups.push({ group: it.group, items: [] }); continue; }
    let g = groups.find((x) => x.group === it.group);
    if (!g) groups.push((g = { group: it.group, items: [] }));
    g.items.push(it);
  }
  if (tree && !groups.some((x) => x.group === tree.def.group)) groups.push({ group: tree.def.group, items: [] });
  // The usual order of the headings (a custom admin menu keeps its own order).
  if (!menu?.items?.length && !v2) {
    const base = byOwnerDay ? byOwnerDay.groups : ["Insights", "Design", "Event", "Pages", "Catalogue", "Selling", "Shop", "Forms & records", "Features", "Settings", "Project"];
    const LAST = ["Publish & tools", "Settings", ADV_GROUP];
    const ORDER = byOwnerDay?.order || [LOOK_GROUP, "Insights", ...base.filter((g) => g !== LOOK_GROUP && g !== "Design" && g !== "Insights" && !LAST.includes(g))];
    // Anything else keeps its place after the usual headings, but always before the last three.
    const at = (g: string) => { const l = LAST.indexOf(g); if (l >= 0) return 1000 + l; const i = ORDER.indexOf(g); return i < 0 ? ORDER.length : i; };
    groups.sort((a, b) => at(a.group) - at(b.group));
    const adv = groups.find((g) => g.group === ADV_GROUP); if (adv) { const r = (id: string) => { const i = ADV.indexOf(id); return i < 0 ? 99 : i; }; adv.items.sort((a: any, b: any) => r(a.id) - r(b.id)); }
  }
  return { menu: v2 ? ({ items: v2, v: 2 } as MenuCfg) : menu, nav, tree, inTree, groups, byOwnerDay, shown, allCards };
}
/** A saved Site Studio Menu on top of the standard one: each listed entry takes its place in the list, its heading and
 *  (if renamed) its name, or is left out (hidden); anything not listed (newer) keeps its place after the entry before it. */
export function layerMenu<T extends { id: string; label: string; group: string; sub?: string }>(nav: T[], items: MenuItem[]): T[] {
  const conf = new Map(items.map((x) => [x.id, x])), pos = new Map(items.map((x, i) => [x.id, i]));
  const listed = nav.filter((e) => pos.has(e.id)).sort((a, b) => pos.get(a.id)! - pos.get(b.id)!), out: T[] = [...listed];
  // A section newer than the saved menu: when the saved menu moved the sections that share its heading to another
  // heading, it goes there with them (right after the last of them), instead of being left alone under the old one.
  const moved = new Map<string, string>(), to = (x: T) => { const g = conf.get(x.id)?.group || moved.get(x.id); return g && g !== x.group ? g : ""; };
  for (const e of nav.filter((x) => !pos.has(x.id))) {
    const i = nav.indexOf(e), sibs = nav.filter((x) => x !== e && x.group === e.group && out.includes(x) && !!to(x));
    if (sibs.length) { const before = sibs.filter((x) => nav.indexOf(x) < i), at = before.length ? before[before.length - 1] : sibs[sibs.length - 1]; moved.set(e.id, to(at)); out.splice(out.indexOf(at) + 1, 0, e); continue; }
    const prev = nav.slice(0, i).reverse().find((x) => out.includes(x)); out.splice(prev ? out.indexOf(prev) + 1 : 0, 0, e);
  }
  return out.filter((e) => !conf.get(e.id)?.hidden).map((e) => { const c = conf.get(e.id), m = moved.get(e.id); return c ? { ...e, label: c.label || e.label, ...(c.group && c.group !== e.group ? { group: c.group, sub: undefined } : {}) } : m ? { ...e, group: m, sub: undefined } : e; });
}
