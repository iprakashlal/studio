// "DIY Studio": the looks a visitor can change (layout dropdowns and a colour palette) and how the Studio's owner
// sets them up in Settings → DIY Studio. Everything the owner chooses is stored as little as possible: only what
// differs from the theme's own look is kept.
import { AXES, FX_AXES, HERO_FX_AXIS, KIT_AXIS, LOADER_ON_AXIS, MOTIF_AXIS, PORTFOLIO_AXES, STORE_AXES, type Axis } from "../themes/catalog";
import { BIZ_AXES } from "../themes/business";
import { REST_AXES } from "../themes/restaurant";
import { EVT_AXES } from "../themes/events";

export type Kind = "portfolio" | "store" | "business" | "restaurant" | "events";
export const KINDS: Kind[] = ["business", "restaurant", "portfolio", "store", "events"];

/** The colours of the Brand & theme → Colours editor, in its order. */
export const COLOUR_SLOTS: [string, string][] = [["bg", "Background"], ["surface", "Cards"], ["text", "Text"], ["soft", "Secondary text"], ["line", "Borders"], ["deep", "Dark panels & footer"], ["c1", "Primary (buttons, links)"], ["c2", "Secondary"], ["c3", "Highlight"]];
export type Colours = Record<string, string>;

/** One layout choice in the owner's settings: the default it fills in, the options offered, or hidden. */
export type LookRule = { /** default option ("" = the theme's own) */ d?: string; /** options offered (empty = all) */ a?: string[]; /** not shown to visitors */ h?: boolean };
export type Gallery = {
  /** Its own web address: it opens straight on the gallery. */
  domain?: string;
  /** The text of the Studio's link to it (default "Themes"). */
  link?: string;
  /** Reserved themes (their ids): kept for the Studio's own projects, hidden from the public gallery and from DIY Studio. */
  reserved?: string[];
  /** The count line: "found" = "12 of 48 themes" (default), "total" = "48 themes", "off" = none. */
  count?: "found" | "total" | "off";
  /** The types of site shown (none listed = all four). */
  types?: Kind[];
  /** Show the tag filters (default on). */
  tags?: boolean;
  /** The page's heading and the line under it (default text when empty). */
  title?: string; intro?: string;
};
/** Track my web, under maintenance: the standard message. */
export const TRACK_OFF_TEXT = "Track my web is getting a few improvements. Please check back shortly; your website and your request are safe, and we'll email you as it moves along.";
export const NOTICE_TEXT = "Please note that this is just a preview to help you select a theme. Both the theme and the actual development can be customized to fit your specific requirements.";
export { DIY_BUBBLES, DIY_FONTS, DIY_WORDS, type DiyBg, type DiyUi, type DiyWord } from "./diylook";
import type { DiyBg, DiyUi, DiyWord } from "./diylook";
export type DesignSettings = {
  /** Project defaults → Studio → Page DNA: so DIY websites follow the Studio's choice (themes/dna.ts). */
  dna?: { on: boolean; unique: boolean; allow?: Record<string, string[]> };
  /** Project defaults → DIY → Invoice: the bill customers download from Track my web. */
  invoice?: import("./invoicecfg").InvoiceCfg;
  on?: boolean;
  /** Settings → DIY payments: your prices for the two plans, by website type (rupees). */
  prices?: import("./diyplans").DiyPrices;
  /** Coupon codes for DIY payments: each takes a percentage off the total. Never sent to the DIY page: the database checks a code itself. */
  coupons?: import("./diyplans").DiyCoupon[];
  /** The Cloudflare account DIY self-edit websites are hosted on (always that one, with the Studio's email and a database of their own). */
  selfAcc?: { id: string; name: string };
  /** Visitors may change each colour (default on). */
  pick?: boolean;
  /** Which AI reads a visitor's document or link and writes their text: "" = the engine chosen in Settings → AI. */
  ai?: "cloudflare" | "system" | "custom";
  /** The page's own web address (a domain connected in Settings → DIY Studio): it opens straight on DIY Studio. */
  domain?: string;
  /** The public theme gallery (Settings → Themes): its own address, the Studio's link to it, what it shows and says. */
  gallery?: Gallery;
  /** Per type: the themes visitors are offered (none listed = all of them). */
  themes?: Partial<Record<Kind, string[]>>;
  /** Per type: what the carousel on a visitor's finished preview shows: "answers" (default) = the themes that match what they said (business type, genre); "custom" = the themes the owner ticked above. */
  carousel?: Partial<Record<Kind, "answers" | "custom">>;
  /** Visitors can describe a banner or logo and it is drawn or found for them (style is added to the words). */
  images?: { on?: boolean; style?: "photo" | "illustration" | "3d" | "flat"; /** Who makes the pictures: the Studio's own AI engine (the default), or ("unsplash") real photos found on Unsplash. */ source?: "engine" | "unsplash" };
  /** How the DIY Studio chat looks: bubble colours, page colour, and a background picture (dimmed by `dim` %). */
  chat?: { you?: string; bot?: string; page?: string; image?: string; dim?: number };
  /** How the whole DIY Studio page looks, beyond the chat colours above: light or dark, the accent (buttons, progress, links),
   *  fonts, corners, how wide the chat is, and its own logo, name and tagline in the header. Anything left out keeps the Studio's own. */
  ui?: DiyUi;
  /** The page's own background and text (a colour, picture, slideshow, video, animated background or pattern, with blur, backdrop,
   *  text colour, font and text style): the same choices as a website section's "Background & text". It replaces the chat's page colour and picture. */
  bg?: DiyBg;
  /** The page's own wording, by key (see DIY_WORDS): anything left out keeps the standard text. */
  words?: Partial<Record<DiyWord, string>>;
  /** The order questions are asked in, per group ("basics" or a type): the ids in the owner's order. The first question (the type) stays first. */
  qorder?: Record<string, string[]>;
  /** false: the site editor has no "Draw with AI" button (on unless turned off). */
  adminAi?: boolean;
  /** false: no help tour on the DIY Studio page (no Help button, nothing shown by itself). On unless turned off. */
  help?: boolean;
  /** false: phones get the DIY Studio page itself instead of the "use a larger screen" notice (the notice shows unless turned off). */
  phoneNotice?: boolean;
  /** The yellow notice bar at the top of "DIY Studio": hidden when on === false, own words in text. */
  notice?: { on?: boolean; text?: string };
  /** Per website type: turned off (off) on the DIY Studio page, where its card shows dimmed with a message (text, or COMING_SOON) and can't be picked. */
  kinds?: Partial<Record<Kind, { off?: boolean; text?: string }>>;
  /** Track my web under maintenance: the tracking page shows this card instead (its message, or the standard one). */
  track?: { off?: boolean; text?: string; /** Emails let through (Studio side only). */ allow?: string; /** Their hashes, as the public page gets them. */ allowH?: string[] };
  /** The questions DIY Studio asks: per group ("basics" or a type), per question: hidden (h), own wording (t), own help line (p). */
  questions?: Record<string, Record<string, { h?: boolean; t?: string; p?: string }>>;
  /** Per type: the owner's own details sheets (the file names kept; the files are in the Studio's data at refDocPath) and the help line shown with them. */
  refs?: Partial<Record<Kind, RefDocs>>;
  /** Per type, per layout / style / interaction / intro choice. */
  look?: Partial<Record<Kind, Record<string, LookRule>>>;
};

/** A type's reference documents: the original name of each file uploaded (none = the Studio's own sheet is offered), the help line, and when they last changed. */
export type RefDocs = { txt?: string; docx?: string; xlsx?: string; note?: string; v?: number };
export const REF_EXT = ["txt", "xlsx", "docx"] as const;
export type RefExt = (typeof REF_EXT)[number];
export const REF_NAME: Record<RefExt, string> = { txt: "Text (.txt)", xlsx: "Excel (.xlsx)", docx: "Word (.docx)" };
/** The standard message over a website type turned off in Settings → DIY Studio. */
export const COMING_SOON = "Coming Soon";
/** The message over a type that is off, or "" when the type is offered. */
export const kindOff = (s: DesignSettings, k: string): string => { const r = (s.kinds as any)?.[k]; return r?.off ? (r.text || COMING_SOON) : ""; };
export const REF_NOTE = "Nothing ready yet? Download a details sheet, fill it in (* = must) and upload it here:";
export const refDocPath = (k: Kind, ext: RefExt) => `studio-assets/diy-docs/${k}.${ext}`;
export function cleanRefs(x: any): DesignSettings["refs"] {
  if (!x || typeof x !== "object") return undefined; const o: any = {};
  for (const k of KINDS) {
    const r = x[k]; if (!r || typeof r !== "object") continue; const c: RefDocs = {};
    for (const e of REF_EXT) if (typeof r[e] === "string" && r[e].trim()) c[e] = r[e].replace(/[<>"\\/]/g, "").trim().slice(0, 100);
    if (typeof r.note === "string" && r.note.trim()) c.note = r.note.replace(/[<>]/g, "").trim().slice(0, 300);
    if (Number.isFinite(+r.v) && +r.v > 0) c.v = Math.round(+r.v);
    if (c.txt || c.docx || c.xlsx || c.note) o[k] = c;
  }
  return Object.keys(o).length ? o : undefined;
}
export type Group = "Layout" | "Style" | "Interactions" | "Intro screen";
export const GROUPS: Group[] = ["Layout", "Style", "Interactions", "Intro screen"];
const AX = (a: Axis, forAnswer: string, group: Group = "Layout"): [Axis, string, Group] => [a, forAnswer, group];
const ST = (a: Axis, f: string) => AX(a, f, "Style");
/** One long page or separate pages (business and restaurant sites). Not a theme value: it sets the site's page mode. */
export const PAGES_AXIS: Axis = { key: "pages", label: "Site pages", options: [["single", "One page (everything scrolls)"], ["multi", "Separate pages (Home, About, Contact…)"]] };
const NAV_MODE: Axis = { key: "navMode", label: "Menu when scrolling", options: [["fixed", "Always visible (fixed at the top)"], ["hide", "Hide on scroll down, show on scroll up"], ["scroll", "Scrolls away with the page"]] };
const INTRO_FONT: Axis = { key: "introFont", label: "Intro font", options: [["display", "Same as the headline (headings font)"], ["body", "Body text font"]] };
const INTRO_CASE: Axis = { key: "introCase", label: "Intro letters", options: [["upper", "CAPITALS"], ["asis", "As typed"]] };
/** Interactions and the intro screen, as in the site admin's Theme & layout (every type has them). */
const FX = (): [Axis, string, Group][] => [
  ...(["cursor", "loader", "textfx", "hoverfx", "scrollfx", "overlay"] as const).map((k) => AX(FX_AXES[k], "Feel", "Interactions")),
  AX(LOADER_ON_AXIS, "Feel", "Interactions"), AX(HERO_FX_AXIS, "Your logo and picture", "Interactions"),
  AX(INTRO_FONT, "Your name", "Intro screen"), AX(INTRO_CASE, "Your name", "Intro screen"),
];
/** The choices of each type, the answer each one shapes, and the group it belongs to (the cards of Theme & layout). */
export const LOOK_AXES: Record<Kind, [Axis, string, Group][]> = {
  business: [
    AX(PAGES_AXIS, "One page or separate pages"), AX(BIZ_AXES.layout, "Your name and what you do"), AX(BIZ_AXES.heroArt, "Your logo and picture"), AX(BIZ_AXES.nav, "Pages and menu"), AX(NAV_MODE, "Pages and menu"), AX(BIZ_AXES.width, "Page width"), AX(BIZ_AXES.bands, "What you offer and highlights"),
    ST(BIZ_AXES.heading, "Your name and headings"), ST(BIZ_AXES.shead, "Section titles"), ST(BIZ_AXES.cards, "What you offer"), ST(BIZ_AXES.buttons, "What you want visitors to do"), ST(BIZ_AXES.pattern, "Feel"), ST(BIZ_AXES.motionStyle, "Feel"), ...FX(),
  ],
  restaurant: [
    AX(PAGES_AXIS, "One page or separate pages"), AX(REST_AXES.layout, "Your name and what you serve"), AX(REST_AXES.heroArt, "Your logo and picture"), AX(REST_AXES.nav, "Pages and menu bar"), AX(NAV_MODE, "Pages and menu bar"), AX(REST_AXES.menuStyle, "Your food menu"), AX(REST_AXES.gallery, "Photos"), AX(REST_AXES.width, "Page width"), AX(REST_AXES.bands, "Sections"),
    ST(REST_AXES.heading, "Your name and headings"), ST(REST_AXES.shead, "Section titles"), ST(REST_AXES.cards, "Highlights"), ST(REST_AXES.buttons, "What you want visitors to do"), ST(REST_AXES.ornament, "Feel"), ST(REST_AXES.divider, "Feel"), ST(REST_AXES.pattern, "Feel"), ST(REST_AXES.motionStyle, "Feel"), ST(MOTIF_AXIS, "Feel"), ...FX(),
  ],
  events: [
    AX(PAGES_AXIS, "One page or separate pages"), AX(EVT_AXES.layout, "Your event's name and date"), AX(EVT_AXES.heroArt, "Your logo and picture"), AX(EVT_AXES.dateBadge, "Date and place"), AX(EVT_AXES.count, "Date and place"), AX(EVT_AXES.nav, "Pages and menu"), AX(NAV_MODE, "Pages and menu"), AX(EVT_AXES.width, "Page width"), AX(EVT_AXES.bands, "Page width"),
    AX(EVT_AXES.flow, "Order of the page"), AX(EVT_AXES.high, "Highlights"), AX(EVT_AXES.about, "About"), AX(EVT_AXES.stat, "Numbers"), AX(EVT_AXES.cta, "What you want visitors to do"), AX(EVT_AXES.sched, "The schedule"), AX(EVT_AXES.lineup, "Who is on stage"), AX(EVT_AXES.tix, "Tickets"), AX(EVT_AXES.reg, "Registration"),
    ST(EVT_AXES.heading, "Your name and headings"), ST(EVT_AXES.shead, "Section titles"), ST(EVT_AXES.cards, "Highlights"), ST(EVT_AXES.buttons, "What you want visitors to do"), ST(EVT_AXES.pattern, "Feel"), ST(EVT_AXES.motionStyle, "Feel"), ...FX(),
  ],
  portfolio: [
    AX({ ...AXES.layout, options: [...AXES.layout.options, ["velocity", "★ Velocity: signature layout"]] }, "Your name and what you do"), AX(KIT_AXIS, "Page layout"), AX(AXES.nav, "Pages and menu"), AX(NAV_MODE, "Pages and menu"), AX(AXES.width, "Page width"),
    AX(PORTFOLIO_AXES.about, "Your story"), AX(PORTFOLIO_AXES.skills, "What you do (offerings)"), AX(PORTFOLIO_AXES.work, "Your work"),
    ST(AXES.heading, "Your name and headings"), ST(AXES.shead, "Section titles"), ST(AXES.cards, "Highlights"), ST(AXES.buttons, "What you want visitors to do"), ST(AXES.motionStyle, "Feel"), ST(AXES.pattern, "Feel"), ST(AXES.ornament, "Feel"), ST(MOTIF_AXIS, "Feel"), ...FX(),
  ],
  store: [
    AX(AXES.layout, "Your name and what you sell"), AX(STORE_AXES.grid, "Your products"), AX(STORE_AXES.product, "Your products"), AX(AXES.nav, "Pages and menu"), AX(NAV_MODE, "Pages and menu"), AX(AXES.width, "Page width"),
    ST(AXES.heading, "Your name and headings"), ST(AXES.shead, "Section titles"), ST(AXES.cards, "Highlights"), ST(AXES.buttons, "What you want visitors to do"), ST(AXES.motionStyle, "Feel"), ST(AXES.pattern, "Feel"), ST(AXES.ornament, "Feel"), ST(MOTIF_AXIS, "Feel"), ...FX(),
  ],
};

const HEX = /^#[0-9a-f]{6}$/i;
const SLOT = new Set(COLOUR_SLOTS.map(([k]) => k));
export function cleanColours(x: any): Colours {
  const o: Colours = {}; if (!x || typeof x !== "object") return o;
  for (const k of Object.keys(x)) if (SLOT.has(k) && typeof x[k] === "string" && HEX.test(x[k])) o[k] = x[k].toLowerCase();
  return o;
}
export const cleanDomain = (v: unknown): string | undefined => (typeof v === "string" && /^(?=.{4,100}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(v.trim().toLowerCase()) ? v.trim().toLowerCase() : undefined);
export function cleanGallery(x: any): Gallery | undefined {
  if (!x || typeof x !== "object") return undefined;
  const o: Gallery = {}, t = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[<>]/g, "").trim().slice(0, n) : "");
  const dm = cleanDomain(x.domain); if (dm) o.domain = dm;
  if (t(x.link, 24)) o.link = t(x.link, 24);
  if (x.count === "total" || x.count === "off") o.count = x.count;
  if (Array.isArray(x.types)) { const l = KINDS.filter((k) => x.types.includes(k)); if (l.length && l.length < KINDS.length) o.types = l; }
  if (x.tags === false) o.tags = false;
  if (t(x.title, 80)) o.title = t(x.title, 80);
  if (t(x.intro, 400)) o.intro = t(x.intro, 400);
  if (Array.isArray(x.reserved)) { const l = [...new Set(x.reserved.filter((v: any) => typeof v === "string" && /^[\w-]{1,60}$/.test(v)))].slice(0, 3000) as string[]; if (l.length) o.reserved = l; }
  return Object.keys(o).length ? o : undefined;
}
export const cleanAi = (v: unknown): DesignSettings["ai"] => (v === "cloudflare" || v === "system" || v === "custom" ? v : undefined);
export function cleanThemes(x: any): NonNullable<DesignSettings["themes"]> {
  const o: NonNullable<DesignSettings["themes"]> = {}; if (!x || typeof x !== "object") return o;
  for (const k of KINDS) if (Array.isArray(x[k])) { const l = x[k].filter((v: any) => typeof v === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(v)).slice(0, 400); if (l.length) o[k] = l; }
  return o;
}
export function cleanLook(x: any): NonNullable<DesignSettings["look"]> {
  const out: NonNullable<DesignSettings["look"]> = {}; if (!x || typeof x !== "object") return out;
  for (const k of KINDS) {
    const src = x[k]; if (!src || typeof src !== "object") continue;
    const known = new Map(LOOK_AXES[k].map(([a]) => [a.key, a] as const));
    const rules: Record<string, LookRule> = {};
    for (const key of Object.keys(src)) {
      const ax = known.get(key), r = src[key]; if (!ax || !r || typeof r !== "object") continue;
      const vals = new Set(ax.options.map(([v]) => v)), o: LookRule = {};
      if (typeof r.d === "string" && vals.has(r.d)) o.d = r.d;
      if (Array.isArray(r.a)) { const a = r.a.filter((v: any) => typeof v === "string" && vals.has(v)); if (a.length && a.length < vals.size) o.a = a; }
      if (r.h === true) o.h = true;
      if (Object.keys(o).length) rules[key] = o;
    }
    if (Object.keys(rules).length) out[k] = rules;
  }
  return out;
}

/** What a visitor has chosen so far, kept in the answers as one small text: option per layout choice ("-" = the theme's own). */
export const readLookAnswer = (s: string | undefined): Record<string, string> => {
  try { const o = JSON.parse(s || "{}"); return Object.fromEntries(Object.entries(o).filter(([k, v]) => /^[A-Za-z]{1,20}$/.test(k) && typeof v === "string").map(([k, v]) => [k, (v as string).slice(0, 30)])); } catch { return {}; }
};
export const readColsAnswer = (s: string | undefined): Colours => { try { return cleanColours(JSON.parse(s || "{}")); } catch { return {}; } };

/** The theme values to lay over a theme: the owner's defaults, then the visitor's own picks ("-" = the theme's own). */
export function lookValues(kind: Kind, answer: string | undefined, s: DesignSettings): Record<string, string> {
  const own = readLookAnswer(answer), out: Record<string, string> = {}, rules = s.look?.[kind] || {};
  for (const [a] of LOOK_AXES[kind] || []) {
    if (a.key === "pages") continue;
    const v = own[a.key] ?? rules[a.key]?.d ?? "";
    if (v && v !== "-" && a.options.some(([o]) => o === v)) out[a.key] = v;
  }
  return out;
}

/** Everything the visitor and the owner's defaults decide, as one answer to keep with a request (so it looks the same later). */
export const resolvedLook = (kind: Kind, answer: string | undefined, s: DesignSettings): string => JSON.stringify(lookValues(kind, answer, s));


/** One page or separate pages: what the visitor chose, else the owner's starting choice, else one page. */
export const pagesChoice = (kind: Kind, own: string | undefined, s: DesignSettings): "single" | "multi" => {
  const r = s.look?.[kind]?.pages, ok = (v?: string) => (v === "single" || v === "multi") && (!r?.a?.length || r.a.includes(v));
  return ok(own) ? (own as "single" | "multi") : ok(r?.d) ? (r!.d as "single" | "multi") : r?.a?.length === 1 && ok(r.a[0]) ? (r.a[0] as "single" | "multi") : "single";
};
