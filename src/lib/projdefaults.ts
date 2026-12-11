// Project defaults (Settings → Project defaults): wording and setup the Studio gives every project of a website type —
// email templates, the cookie banner's wording, the privacy policy and terms, payment methods — and, kept encrypted on
// the Studio's database, the Resend, WhatsApp/SMS and payment gateway connections those sites use.
//
// How it reaches a site: when a project is opened in the Studio, published, or rebuilt by Push updates, the sections the
// Studio switched on are written into the site's content (the fields those sections own), together with a copy of the
// defaults (content.studioDefaults) so the site's own admin page can switch a section back on after editing its own.
// A section the site's admin switched off (content.defaultsOff[section] = true) is left as the site has it.
// The connections are read by the database itself: a site that follows the section uses the Studio's connection.

import { TEMPLATES } from "../schema";
import type { Card, Field } from "../schema/types";
import { LEGAL_PAGES, identity, privacyText, termsText, type LegalKind } from "./legal";
import { staticPageDefault } from "../schema/common";
import { clone, getP, setP } from "./util";

export type PdId = "emails" | "mail" | "msg" | "privacy" | "terms" | "consent" | "pay" | "policies" | "formprivacy" | "footer" | "gst" | "checkout" | "adminfeat" | "booking" | "accounts" | "docs" | "selling";
export type PdSec = { on?: boolean; /** Content sections: the values (a part of a site's content; privacy/terms: { text }). */ v?: any };
export type PdKind = Partial<Record<PdId, PdSec>>;
export type ProjectDefaults = Record<string, PdKind>;

export const PD_KINDS = ["portfolio", "business", "store", "restaurant", "events"] as const;
export const PD_SECTIONS: { id: PdId; label: string; desc: string; conn?: boolean }[] = [
  { id: "emails", label: "Email templates", desc: "The wording of the emails sites send: enquiry copies, thank-you notes and order emails." },
  { id: "mail", label: "Email (Resend)", desc: "The Resend account and sender every site's emails go out through.", conn: true },
  { id: "msg", label: "WhatsApp & SMS", desc: "The WhatsApp Business and SMS accounts that send codes and order messages.", conn: true },
  { id: "privacy", label: "Privacy policy", desc: "The text of the Privacy policy page." },
  { id: "terms", label: "Terms of use", desc: "The text of the Terms of use page." },
  { id: "consent", label: "Cookie consent", desc: "What the cookie banner says to visitors in India and to international visitors." },
  { id: "pay", label: "Payment config", desc: "Which ways to pay are on, their labels, the UPI ID, and the gateway keys." },
  { id: "policies", label: "Shop policies", desc: "Shipping, returns, refunds and cancellation pages, linked at the bottom of the shop." },
  { id: "formprivacy", label: "Form consent & spam", desc: "The tick box on forms and checkout, what waits for consent (Google Fonts and Maps), and spam protection." },
  { id: "footer", label: "Footer credit", desc: "The legal or credit line at the bottom of every page, and whether the “Powered by” badge shows. {name} becomes the site's name; {year} the current year." },
  { id: "gst", label: "GST invoices & tax", desc: "Tax on prices, GST invoice settings, and the invoice's look and wording. Each business's own GSTIN, name, address, PAN, logo, signature and bank details stay its own." },
  { id: "docs", label: "PDF templates", desc: "An event's ticket and invoice: whether each is offered to download, its wording, and its template code." },
  { id: "adminfeat", label: "Site admin Features", desc: "Which features each site's own admin page shows, as packages: Basic, Pro (Basic and more) and Ultimate (everything in Pro and more)." },
  { id: "accounts", label: "Customer accounts", desc: "Whether customers sign in before checkout (a shop or a restaurant) or to a client area (a business), and what it asks for or offers. Off until you switch it on here: until then every site keeps its own." },
  { id: "selling", label: "Selling online", desc: "What the payment page of a business site that sells asks its customers (phone, address, notes, consent). Off until you switch it on here: until then every site keeps its own." },
  { id: "booking", label: "Booking form", desc: "What the booking or registration form asks. Off until you switch it on here: until then every site keeps its own." },
  { id: "checkout", label: "Checkout rules", desc: "What checkout asks, verification of the phone or email, the message after ordering, and abandoned-cart reminders." },
];
export const PD_LABEL = Object.fromEntries(PD_SECTIONS.map((s) => [s.id, s.label])) as Record<PdId, string>;
/** The connections each section brings (names of the database's settings). */
export const PD_CONN: Partial<Record<PdId, string[]>> = { mail: ["mail"], msg: ["wa", "sms"], pay: ["rz", "cf", "pe", "st", "pp"] };
const CONSENT_CARDS = ["Wording for visitors in India", "Wording for international visitors"];

/** Fields of a section that stay each site's own (its identity, its bank, its own links). */
const SKIP: Partial<Record<PdId, string[]>> = {
  gst: ["gst.legalName", "gst.gstin", "gst.address", "gst.state", "gst.pan", "gst.sign", "invoice.logo", "invoice.bank", "invoice.sign"],
  checkout: ["recovery.url", "recovery.offer"],
};
/** The footer: only its legal or credit line (the description and links are each site's own) and the badge switch. */
const FOOTER = ["footer.legal", "contact.footerLeft", "contact.footerRight", "poweredBy.show"];

/** Booking form: only its questions (the form's wording, times, where it is saved and who is told stay each site's own),
 *  as cards of their own, so they show here whether or not a site has the form switched on. */
const BOOKING_CARDS: Record<string, Card[]> = {
  restaurant: [{ title: "What the table-booking form asks", fields: [
    { t: "toggle", path: "contact.form.askDate", label: "Ask for the date", def: true }, { t: "toggle", path: "contact.form.askTime", label: "Ask for the time", def: true }, { t: "toggle", path: "contact.form.askGuests", label: "Ask how many guests", def: true },
    { t: "toggle", path: "contact.form.askEmail", label: "Ask for an email", def: true }, { t: "toggle", path: "contact.form.askOccasion", label: "Ask for the occasion" }, { t: "toggle", path: "contact.form.askType", label: "Ask what the request is for", def: true }] }],
  events: [{ title: "Registering", fields: [{ t: "toggle", path: "register.payLater", label: "Let people register now and pay later", def: true }, { t: "toggle", path: "register.confirmMail", label: "Email people their registration number and what they chose", def: true }] }],
};
/** Customer accounts: whether shoppers are asked to sign in before checkout, and what the profile asks. How the code is
 *  sent (email or the phone) stays each shop's own. The shop's database only offers sign-in when a code can be sent, so
 *  switching it on here can't block the checkout of a shop that can't. */
const ACCOUNT_CARDS: Card[] = [{ title: "Signing in", fields: [{ t: "toggle", path: "account.on", label: "Ask every customer to sign in (or sign up) before checkout" },
  { t: "note", text: "A site only asks when it can send the code (its own database, and email or WhatsApp / SMS set up): a site that can't simply doesn't ask, and its checkout works as before. How the code is sent stays each site's own choice." }] }, { title: "What the profile asks for", fields: [
  { t: "toggle", path: "account.addresses", label: "Let shoppers keep several addresses (up to 6)", def: true }, { t: "toggle", path: "account.dob", label: "Ask for the date of birth" }, { t: "toggle", path: "account.gender", label: "Ask for the gender" }] }];
/** The cards of a template's own editor that a section stands for (what the Studio edits, and what a site's admin locks). */
export function pdCards(kind: string, sec: PdId): Card[] {
  const S = TEMPLATES[kind]?.schema || [], cat = (id: string) => S.find((c) => c.id === id), cards = (id: string, titles?: string[]) => (cat(id)?.cards || []).filter((c) => !titles || titles.includes(c.title));
  if (sec === "emails") return cards("emails").filter((c) => c.title !== "How templates work");
  if (sec === "consent") return cards("consent", CONSENT_CARDS);
  if (sec === "pay") return cards("payments");
  if (sec === "policies") return kind === "store" ? cards("contact", ["Policies"]) : [];
  if (sec === "formprivacy") return cards("legal", ["Consent on forms", "Before consent", "Spam protection"]);
  if (sec === "footer") return [...cards("footer", ["Footer"]), ...(kind === "store" || kind === "portfolio" ? cards("contact", ["Footer"]) : []), ...cards("features", ["“Powered by” badge"])];
  if (sec === "gst") return [...cards("pricing", ["Tax"]).filter(() => kind === "store"), ...cards("gst"), ...(kind === "restaurant" ? cards("checkout", ["GST invoice", "Invoice style & layout", "Invoice contents & wording"]) : [])];
  if (sec === "booking") return BOOKING_CARDS[kind] || [];
  if (sec === "selling") return kind === "business" ? cards("selling", ["What the customer fills in"]) : [];
  if (sec === "docs") return cards("docs").filter((c) => c.title !== "How they work");
  if (sec === "accounts") return kind === "store" || kind === "restaurant" ? ACCOUNT_CARDS : kind === "business" ? cards("clientarea") : [];
  if (sec === "checkout") return kind === "store" ? cards("checkout") : kind === "restaurant" ? cards("checkout", ["Cart extras", "Contact details before checkout", "Abandoned carts"]) : [];
  return [];
}
/** Which sections a website type has. */
export function pdSections(kind: string): PdId[] {
  const S = TEMPLATES[kind]?.schema || [], has = (id: string) => S.some((c) => c.id === id);
  return PD_SECTIONS.map((s) => s.id).filter((id) => {
    if (id === "privacy" || id === "terms") return has("legal");
    if (id === "msg") return kind !== "portfolio";
    if (id === "mail" || id === "adminfeat") return true;
    return pdPaths(kind, id).length > 0;
  });
}

/** The content paths inside some fields (a list is one value; "when" and grids are looked into). */
export function fieldPaths(fields: Field[] | undefined, out: string[] = [], conns?: string[]): string[] {
  for (const f of fields || []) {
    const x = f as any; if (!x) continue;
    if (x.t === "grid" || x.t === "when") { if (x.t === "when" && x.path) out.push(x.path); fieldPaths(x.fields, out, conns); }
    else if (x.t === "connection") conns?.push(x.kind);
    else if (x.t === "legalPages") out.push("@legal");
    else if (x.t === "mailtpl") out.push(`emails.${x.kind}.tpl`, `emails.${x.kind}.from`);
    else if (x.path) out.push(x.path);
  }
  return out;
}
const uniq = <T,>(l: T[]) => [...new Set(l)];
export function pdPaths(kind: string, sec: PdId): string[] {
  const skip = SKIP[sec] || [];
  return uniq(pdCards(kind, sec).flatMap((c) => fieldPaths(c.fields))).filter((p) => p !== "@legal" && !skip.includes(p) && (sec !== "footer" || FOOTER.includes(p)));
}

/** A field's own path(s), without what is inside a "when" (that is judged field by field). */
function ownPaths(f: any): string[] { return f?.t === "grid" ? fieldPaths(f.fields) : f?.t === "when" ? [f.path] : f?.t === "legalPages" ? ["@legal"] : f?.t === "connection" ? ["@conn:" + f.kind] : f?.t === "mailtpl" ? [`emails.${f.kind}.tpl`, `emails.${f.kind}.from`] : f?.path ? [f.path] : []; }
/** Splits fields into those a set of paths owns and the rest, keeping their order; grids and "when" blocks are split inside. */
export function splitFields(fields: Field[], owns: (path: string) => boolean): { f: Field; own: boolean }[] {
  const out: { f: Field; own: boolean }[] = [];
  for (const f of fields || []) {
    const x = f as any; if (!x) continue;
    if (x.t === "note") { out.push({ f, own: false }); continue; }
    if (x.t === "grid" || x.t === "when") {
      const inner = splitFields(x.fields, owns), mine = inner.filter((i) => i.own).map((i) => i.f), rest = inner.filter((i) => !i.own && (i.f as any).t !== "note").map((i) => i.f);
      const head = x.t === "when" && owns(x.path);
      if (!rest.length && (mine.length || head)) { out.push({ f, own: true }); continue; }
      if (!mine.length && !head) { out.push({ f, own: false }); continue; }
      if (x.t === "grid") { out.push({ f: { ...x, fields: mine }, own: true }); out.push({ f: { ...x, fields: rest }, own: false }); }
      else { if (mine.length) out.push({ f: { ...x, fields: mine }, own: true }); out.push({ f: { ...x, fields: inner.filter((i) => !i.own).map((i) => i.f) }, own: false }); }
      continue;
    }
    const ps = ownPaths(x); out.push({ f, own: ps.length > 0 && ps.every(owns) });
  }
  return out;
}
/** What a section owns, as a test of one path (or "@legal" / "@conn:<kind>"). */
export function ownsOf(kind: string, secs: PdId[], catId?: string): (p: string) => boolean {
  const set = new Set<string>();
  for (const s of secs) {
    if (s === "privacy" || s === "terms") set.add("@legal");
    for (const k of PD_CONN[s] || []) set.add("@conn:" + k);
    if (s === "pay" && catId === "payments") return () => true;
    for (const p of pdPaths(kind, s)) set.add(p);
  }
  return (p) => set.has(p);
}

/** The standard wording of each email box (shown in grey when empty), written into the boxes, so the Studio's default
 *  shows and sends real words. Says whether anything was filled in. */
export function fillStandard(kind: string, v: any): boolean {
  let n = 0;
  const walk = (fields: Field[] | undefined) => { for (const f of fields || []) { const x = f as any; if (!x) continue;
    if (x.t === "grid" || x.t === "when") { walk(x.fields); continue; }
    if ((x.t !== "text" && x.t !== "textarea") || !x.path || String(getP(v, x.path) ?? "").trim()) continue;
    const std = typeof x.ph === "string" && x.ph.trim() ? x.ph : /^Standard:\s*/.test(String(x.hint || "")) ? String(x.hint).replace(/^Standard:\s*/, "").replace(/\s+\/\s+/g, "\n").replace(/\.$/, (m: string) => m) : "";
    if (std) { setP(v, x.path, x.path === "emails.signin.intro" ? "Enter this code to sign in to {site}:" : std); n++; }
  } };
  for (const c of pdCards(kind, "emails")) walk(c.fields);
  return n > 0;
}
/** What the Studio's Settings show first when a section is switched on: the template's own standard values. */
export function pdSeed(kind: string, sec: PdId, base: any): any {
  if (sec === "privacy" || sec === "terms") return { text: legalTemplate(kind, sec) };
  if (sec === "adminfeat") return { def: "ultimate", tier: {}, themes: { ...CAP_STD } };
  const v: any = {};
  for (const p of pdPaths(kind, sec)) { const x = getP(base, p); if (x !== undefined) setP(v, p, clone(x)); }
  if (sec === "emails") fillStandard(kind, v);
  if (sec === "footer") {
    // The sample's own name and year become placeholders; a shop's bottom line (footer.legal) starts as the copyright line.
    const nm = identity(base).name, gen = (t: string) => (nm ? t.split(nm).join("{name}") : t).replace(/\b20\d\d\b/g, "{year}");
    for (const p of pdPaths(kind, sec)) { const x = getP(v, p); if (typeof x === "string") setP(v, p, gen(x)); }
    if (kind === "store" && !getP(v, "footer.legal")) setP(v, "footer.legal", "© {year} {name}");
  }
  return v;
}

// ---- privacy policy and terms: written once with placeholders, filled from each site's own business details
const PH = { name: "{name}", address: "{address}", phone: "{phone}", email: "{email}", gstin: "{gstin}", cin: "{cin}" };
/** The standard text of the page for this website type, with {name}, {address}, {phone}, {email}, {gstin} and {cin} in it. */
export function legalTemplate(kind: string, which: LegalKind): string {
  const c = { legal: PH, brand: {}, contact: {}, consent: { on: true } };
  return (which === "privacy" ? privacyText(kind, c) : termsText(kind, c)).replace(/Last updated: .*$/m, "Last updated: {date}");
}
export const LEGAL_PH = ["{name}", "{address}", "{phone}", "{email}", "{gstin}", "{cin}", "{date}"];
/** The page's text for one site: its details in the place of the placeholders; a line left with nothing after its label goes. */
export function fillLegal(text: string, c: any): string {
  const I = identity(c), one = (v: string) => v.replace(/\s*\n\s*/g, ", ");
  const map: Record<string, string> = { name: I.name || "this website's owner", address: one(I.address), phone: I.phone, email: I.email, gstin: I.gstin, cin: I.cin, date: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) };
  return String(text || "").replace(/\{(name|address|phone|email|gstin|cin|date)\}/g, (_, k) => map[k] || "")
    .split("\n").filter((l) => !/^\s*(Phone|Email|GSTIN|CIN|Address):\s*$/i.test(l)).join("\n").replace(/, ,/g, ",").replace(/\n{3,}/g, "\n\n").trim();
}

// ---- the Studio's defaults, for the code that publishes (set by the Studio screen when its data loads)
let current: ProjectDefaults = {}, ready: Promise<void> = Promise.resolve(), gen = 0;
export const currentPdefs = () => current;
/** Every section is on unless the Studio switched it off; a section with no values saved yet uses the template's standard ones. */
/** Sections that are off until the Studio switches them on (added after sites were live: switching them on is a decision). */
const OPT_IN: PdId[] = ["booking", "accounts", "selling"];
export const optIn = (sec: PdId) => OPT_IN.includes(sec);
export const secOn = (x: PdSec | undefined, sec?: PdId) => (sec && OPT_IN.includes(sec) ? x?.on === true : x?.on !== false);
export const setCurrentPdefs = (d: any) => { const me = ++gen; const c = cleanPdefs(d); current = c; ready = withSeeds(c).then((f) => { if (me === gen) current = f; }).catch(() => {}); };
/** Resolves once the standard values of the sections the Studio hasn't written yet are loaded (publishing waits for it). */
export const pdReady = () => ready;
const seedCache: Record<string, any> = {};
/** The template's standard content (with what its editor prepares), for seeding. */
export async function pdBase(kind: string): Promise<any> {
  if (!seedCache[kind]) { const { loadMergeBase } = await import("./exporter"); const b = await loadMergeBase(kind); TEMPLATES[kind]?.prepare?.(b); seedCache[kind] = b; }
  return clone(seedCache[kind]);
}
/** The defaults with every switched-on section given values (the template's standard ones where none were saved). */
export async function withSeeds(d: ProjectDefaults): Promise<ProjectDefaults> {
  const out: ProjectDefaults = clone(d);
  for (const k of PD_KINDS) for (const s of pdSections(k)) {
    if (PD_CONN[s] && s !== "pay") continue;
    const x = ((out[k] ||= {})[s] ||= {});
    if (secOn(x, s) && x.v != null && s === "emails") fillStandard(k, x.v);
    if (!secOn(x, s) || x.v != null) continue;
    x.v = pdSeed(k, s, s === "privacy" || s === "terms" ? {} : await pdBase(k));
  }
  return out;
}
export function cleanPdefs(d: any): ProjectDefaults {
  const out: ProjectDefaults = {};
  for (const k of PD_KINDS) {
    const K = d?.[k]; if (!K || typeof K !== "object") continue; const o: PdKind = {};
    for (const s of pdSections(k)) { const x = K[s]; if (!x || typeof x !== "object") continue; o[s] = { ...(x.on === false ? { on: false } : OPT_IN.includes(s) && x.on === true ? { on: true } : {}), ...(x.v && typeof x.v === "object" ? { v: clone(x.v) } : {}) }; }
    if (Object.keys(o).length) out[k] = o;
  }
  return out;
}
/** The sections the Studio gives this website type. */
export const pdOn = (kind: string, d: ProjectDefaults = current): PdId[] => pdSections(kind).filter((s) => secOn(d[kind]?.[s], s));
/** A short fingerprint of what this website type gets, kept in cms/site.json so Push updates can tell it changed. */
export function pdVersion(kind: string, d: ProjectDefaults = current): string {
  const on = pdOn(kind, d); if (!on.length) return "";
  const s = JSON.stringify(on.map((x) => [x, d[kind]?.[x]?.v ?? null])); let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}

// ---- on a site's content
/** The sections this site follows now: given by the Studio and not switched off in its own admin page. */
export const following = (c: any): PdId[] => (Array.isArray(c?.studioDefaults?.on) ? c.studioDefaults.on : []).filter((s: PdId) => c?.defaultsOff?.[s] !== true);
export const followsSec = (c: any, s: PdId) => following(c).includes(s);

/** Writes one section's values (from the copy the site holds) into its content. */
export function applySection(c: any, sec: PdId): void {
  const D = c?.studioDefaults, kind = D?.kind, v = D?.v?.[sec];
  if (!kind || v == null) return;
  if (sec === "adminfeat") { applyPackage(c, kind, v); return; }
  if (sec === "privacy" || sec === "terms") {
    if (!String(v.text || "").trim()) return;
    const meta = LEGAL_PAGES[sec];
    c.staticPages = Array.isArray(c.staticPages) ? c.staticPages : [];
    let p = c.staticPages.find((x: any) => x && (x.id === meta.id || x.legal === sec));
    if (!p) { p = { ...staticPageDefault(meta.title), id: meta.id, slug: meta.slug, legal: sec, inFooter: true }; c.staticPages.push(p); }
    const body = fillLegal(v.text, c);
    if (p.body !== body) { p.body = body; p.updated = new Date().toISOString().slice(0, 10); }
    p.show = true;
    if (sec === "privacy") { c.consent = c.consent || {}; if (!String(c.consent.policyUrl || "").trim()) c.consent.policyPage = meta.id; }
    return;
  }
  const name = identity(c).name, year = String(new Date().getFullYear());
  for (const p of pdPaths(kind, sec)) { let x = getP(v, p); if (sec === "footer" && typeof x === "string") { x = x.replace(/\{name\}/g, name); if (p !== "footer.legal") x = x.replace(/\{year\}/g, year); } if (x === undefined) { const at = p.split("."), last = at.pop()!, o = getP(c, at.join(".")); if (o && typeof o === "object") delete o[last]; } else setP(c, p, clone(x)); }
}

/** Puts the Studio's defaults for this website type into a site's content. Says whether anything changed. */
export function applyDefaults(c: any, kind: string, d: ProjectDefaults = current): boolean {
  if (!c || typeof c !== "object") return false;
  const before = JSON.stringify(c);
  const on = pdOn(kind, d);
  if (!on.length) { if (c.studioDefaults) delete c.studioDefaults; }
  else {
    const v: any = {}; for (const s of on) if (d[kind]?.[s]?.v != null) v[s] = clone(d[kind]![s]!.v);
    c.studioDefaults = { kind, on, v };
    for (const s of on) if (c.defaultsOff?.[s] !== true) applySection(c, s);
  }
  return before !== JSON.stringify(c);
}

/** The site's admin switches a section between the Studio's default and its own. */
export function setFollow(c: any, sec: PdId, use: boolean): void {
  if (use) { if (c.defaultsOff) { delete c.defaultsOff[sec]; if (!Object.keys(c.defaultsOff).length) delete c.defaultsOff; } applySection(c, sec); }
  else c.defaultsOff = { ...(c.defaultsOff || {}), [sec]: true };
}

/** Which of the sections the Studio gives a card of the editor belongs to (followed: its fields are then the Studio's). */
export function cardSections(c: any, catId: string, card: Card): PdId[] {
  const f: PdId[] = Array.isArray(c?.studioDefaults?.on) ? c.studioDefaults.on : []; if (!f.length) return [];
  const kind = c.studioDefaults.kind;
  return f.filter((s) => splitFields(card.fields, ownsOf(kind, [s], catId)).some((x) => x.own));
}

// ---- Site admin Features: packages of what a site's own admin page shows
export type Pkg = "basic" | "pro" | "ultimate";
export const PKGS: { id: Pkg; label: string; has: string }[] = [
  { id: "basic", label: "Basic", has: "The essentials" },
  { id: "pro", label: "Pro", has: "Everything in Basic, and more" },
  { id: "ultimate", label: "Ultimate", has: "Everything in Pro, and more" },
];
const RANK: Record<string, number> = { basic: 1, pro: 2, ultimate: 3 };
/** Sections that aren't in a template's own list but have a place in the admin page's menu: [id, label, group]. */
export const ADMIN_EXTRAS: [string, string, string][] = [["analytics", "Analytics", "Insights"], ["enquiries", "Enquiries", "Forms & records"], ["warranty-records", "Warranty records", "Forms & records"], ["orders", "Orders", "Shop"], ["customers", "Customers", "Shop"], ["customer-data", "Customer Data", "Forms & records"],
  ["client-docs", "Client Document Sharing", "Forms & records"], ["people", "Team Roles & Permissions", "Settings"], ["backup", "Backup & Restore", "Settings"]];
/** Features that are a part of a section rather than a whole one (a card, a tab, a button), each with a key of its own
 *  ("x-…") in content.cms.hide. cards: [section id or "*", the card's title]; the site's admin leaves those cards out.
 *  The others are checked where they are drawn (see partOff). */
export const ADMIN_PARTS: { id: string; label: string; group: string; what: string; cards?: [string, RegExp][]; kinds?: string[] }[] = [
  { id: "x-maintenance", label: "Maintenance Mode", group: "Site management", what: "Switch the site to a maintenance page, with its wording and who is let through.", cards: [["cms", /^Maintenance mode$/]] },
  { id: "x-admin-url", label: "Custom Admin URL", group: "Site management", what: "Choose the address of the site's own admin page.", cards: [["cms", /^Admin page address$/]] },
  { id: "x-admin-theme", label: "Admin Theme Customization", group: "Site management", what: "The admin page's own colours and look.", cards: [["cms", /^Editor colours$/]] },
  { id: "x-spam", label: "Spam Protection", group: "Site management", what: "The checks that keep automated submissions out of the site's forms.", cards: [["legal", /^Spam protection$/]] },
  { id: "x-a11y", label: "Accessibility Audit", group: "Site management", what: "Checks the page shown in the preview for accessibility problems.", cards: [["legal", /^Accessibility check$/]] },
  { id: "x-section-adv", label: "Advanced Section Styling", group: "Design", what: "Each section's alignment, shape, design, background and text colours.", cards: [["*", /^(Advanced section customization|Background & text|Alignment|Shape, design & colours)/]] },
  { id: "x-festival-dates", label: "Custom Festival Calendar", group: "Design", what: "The owner's own occasions and dates for the festival overlay.", cards: [["festival", /^Your own occasions$/]] },
  { id: "x-add-component", label: "Component Library", group: "Design", what: "“Add a component”: adding sections and blocks to a page from the list." },
  { id: "x-reports", label: "Analytics Reports & Export", group: "Insights", what: "The Reports & downloads tab of Analytics (PDF, Excel and CSV).", kinds: ["store", "restaurant", "business", "events"] },
  { id: "x-photos", label: "Stock Photo Library", group: "Studio services", what: "Real photos found for the site's empty picture slots (Design → Theme → Photos, in the Studio)." },
  { id: "x-brandkit", label: "Brand Kit", group: "Studio services", what: "A visiting card, QR standee, pamphlet and festival posts drawn from the site's theme and logo." },
  { id: "x-github", label: "GitHub Publishing", group: "Studio services", what: "A copy of the site published on GitHub Pages." },
  { id: "x-zip", label: "Site Export & Import (ZIP)", group: "Studio services", what: "The whole site as a ZIP file, and a ZIP loaded back into the project." },
  { id: "x-domain", label: "Custom Domain", group: "Site management", what: "A self-edit customer connects their own domain from their tracking page." },
];
/** The professional name of a feature that is a whole section, where it differs from the section's name in the menu. */
export const FEATURE_NAME: Record<string, string> = { languages: "Multilingual Website", "static-pages": "Custom Pages", clientarea: "Client Portal & Customer Login", selling: "Online Store (Ecommerce)", payments: "Online Payments" };
/** Whether a part is left out of this site's admin page (content.cms.hide). */
export const partOff = (c: any, id: string): boolean => Array.isArray(c?.cms?.hide) && c.cms.hide.includes(id);
/** The cards a site's admin page leaves out because their feature isn't in its package. */
export function cardOff(c: any, cat: string, title: string): boolean {
  const hide: string[] = Array.isArray(c?.cms?.hide) ? c.cms.hide : []; if (!hide.length) return false;
  return ADMIN_PARTS.some((p) => hide.includes(p.id) && (p.cards || []).some(([k, re]) => (k === "*" || k === cat) && re.test(title)));
}
/** What is off unless given (content.cms.allow): [id, label, what it does]. */
export const ADMIN_ALLOW: [string, string, string][] = [
  ["customEngine", "Custom engine for translations", "Lets the site's owner choose “Custom engine” under Languages → Translate with."],
  ["code", "Code Update", "Shows the “Code Update” section, so the owner can edit and run their own copy of the site's code."],
  ["pageDna", "Page DNA", "Lets the owner change, lock and shuffle the layout genes under Theme & layout → Page DNA, within the options your Studio allows."],
];
/** The features a site's admin page can show for a website type: [id, label, group]. With a site's content, the ones that site has. */
export function adminFeatures(kind: string, root?: any): [string, string, string][] {
  const S = TEMPLATES[kind]?.schema || [];
  return [...S.filter((c) => (!root || !c.showIf || c.showIf(root)) && !c.siteIf).map((c) => [c.id, FEATURE_NAME[c.id] || c.site?.label || c.label, c.site?.group || c.group] as [string, string, string]),
    // parts of sections: those whose card this website type has, and the ones checked where they are drawn
    ...ADMIN_PARTS.filter((p) => (!p.kinds || p.kinds.includes(kind)) && (!p.cards || p.cards.some(([k, re]) => S.some((c) => (k === "*" || c.id === k) && c.cards.some((d) => re.test(d.title)))))).map((p) => [p.id, p.label, p.group] as [string, string, string]),
    ...ADMIN_EXTRAS.filter(([id]) => (id === "client-docs" ? kind === "business" : id === "people" ? true : id === "backup" ? kind !== "portfolio" : id === "customer-data" ? kind === "store" || kind === "restaurant" : id === "orders" || id === "customers" ? kind === "store" : id === "enquiries" ? kind === "business" || kind === "restaurant" || kind === "events" : id === "warranty-records" ? kind !== "portfolio" && kind !== "restaurant" && kind !== "events" : kind !== "portfolio"))];
}
/** The smallest package a feature comes with ("off": in none). Menu sections start in Basic; the extras start in none. */
/** The standard package of each feature, until the Studio chooses (Settings › Project defaults › Site admin Features):
 *  the essentials in Basic, features that grow a site in Pro, advanced selling, data and code in Ultimate. */
const STD_PRO = new Set(["x-photos", "x-brandkit", "x-admin-url", "x-admin-theme", "x-a11y", "x-festival-dates", "x-add-component", "x-domain", "people", "backup", "pageDna", "menu", "video", "wall", "static-pages", "languages", "analytics", "festival", "enquiries", "linkedin", "gst", "coupons", "users", "warranty", "customers", "testimonials", "offers", "press", "clients", "work", "process", "pricing", "team", "stats", "chef", "events"]);
const STD_ULT = new Set(["x-github", "x-zip", "x-section-adv", "x-reports", "clientarea", "client-docs", "feeds", "features", "customer-data", "warranty-records", "ordering", "selling", "customEngine"]);
export function stdTier(kind: string, id: string): Pkg | "off" {
  if (id === "code") return "off";
  if (id === "payments") return kind === "business" ? "ultimate" : kind === "events" ? "pro" : "basic";
  if (id === "pricing" && kind !== "business") return "basic";   // a shop's prices & tax are essential
  return STD_ULT.has(id) ? "ultimate" : STD_PRO.has(id) ? "pro" : "basic";
}
/** The smallest package a feature comes with ("off": in none): the Studio's choice, else the standard one. */
export const tierOf = (v: any, id: string, kind: string): Pkg | "off" => { const t = v?.tier?.[id]; return t === "basic" || t === "pro" || t === "ultimate" || t === "off" ? t : stdTier(kind, id); };
export const inPackage = (v: any, id: string, pkg: Pkg, kind: string) => { const t = tierOf(v, id, kind); return t !== "off" && RANK[t] <= RANK[pkg]; };
export const defaultPkg = (v: any): Pkg => (RANK[v?.def] ? v.def : "ultimate");
/** How many themes the site's own admin page may offer with each package (1: only the current theme; 0: every theme). */
export const THEME_CAPS: [number, string][] = [[1, "Current only"], [3, "Up to 3"], [7, "Up to 7"], [0, "All"]];
const CAP_STD: Record<Pkg, number> = { basic: 1, pro: 3, ultimate: 7 };
export const themeCap = (v: any, pkg: Pkg): number => { const n = v?.themes?.[pkg]; return n === 0 || n === 1 || n === 3 || n === 7 ? n : CAP_STD[pkg]; };
/** The themes the Studio chose for a package (Project defaults); undefined: none chosen (each project picks its own). */
export const pkgThemeList = (v: any, pkg: Pkg): string[] | undefined => (Array.isArray(v?.themeList?.[pkg]) ? v.themeList[pkg].filter((x: unknown) => typeof x === "string") : undefined);
export const capLabel = (n: number) => (n === 0 ? "All themes" : n === 1 ? "Current theme only" : `Up to ${n} themes`);
/** The theme limit this site has from its package (null: no limit, for a Custom site or one the Studio freed). */
export function siteThemeCap(c: any, v: any): number | null {
  if (!v || c?.cms?.themesFree === true) return null;
  const which = sitePkg(c); if (which === "custom") return null;
  const n = themeCap(v, which === "default" ? defaultPkg(v) : which); return n === 0 ? null : n;
}
/** Keeps the themes a site's admin page offers within a limit (the current theme counts as one). */
export function capThemes(c: any, cap: number | null): void {
  const cfg = c?.cms?.themes; if (!cfg || typeof cfg !== "object" || cap == null) return;
  const cur = c?.theme?.preset;
  if (cap <= 1) { if (cfg.mode === "some" || cfg.mode === "all") c.cms.themes = { ...cfg, mode: "current" }; return; }
  const list: string[] = Array.isArray(cfg.list) ? cfg.list : [];
  const others = list.filter((id) => id !== cur).slice(0, cap - 1), next = [...(cur && list.includes(cur) ? [cur] : []), ...others];
  if (cfg.mode === "all" || next.length !== list.length) c.cms.themes = { ...cfg, mode: cfg.mode === "all" ? "some" : cfg.mode, list: next };
}
/** What a site's package is: one of the three, "default" (the website type's own), or "custom" (ticked by hand in the project).
 *  A site from before packages counts as custom when it already hides or allows something, so nothing it has changes. */
export function sitePkg(c: any): Pkg | "default" | "custom" {
  const x = c?.cms?.pkg; if (x === "default" || x === "custom" || RANK[x]) return x;
  const hide = Array.isArray(c?.cms?.hide) ? c.cms.hide : [], allow = Array.isArray(c?.cms?.allow) ? c.cms.allow : [], th = c?.cms?.themes;
  // A site that already offers every theme, or a long shortlist, keeps it.
  const wide = th?.mode === "all" || (th?.mode === "some" && Array.isArray(th.list) && th.list.length > 6);
  return hide.length || allow.some((a: string) => ADMIN_ALLOW.some((y) => y[0] === a)) || wide ? "custom" : "default";
}
/** Writes the package's features into a site's content (content.cms.hide and .allow). A custom site is left as it is. */
export function applyPackage(c: any, kind: string, v: any): void {
  const which = sitePkg(c); if (which === "custom") return;
  const pkg = which === "default" ? defaultPkg(v) : which;
  if (c?.cms?.themesFree !== true) {
    const n = themeCap(v, pkg), list = pkgThemeList(v, pkg);
    // The package's own themes (Project defaults), unless the Studio chose this site's themes itself.
    if (c?.cms?.themesOwn !== true && (n === 0 || n === 1 || list)) { c.cms = c.cms || {}; c.cms.themes = n === 0 ? { mode: "all", list: [] } : n === 1 || !list?.length ? { mode: "current", list: [] } : { mode: "some", list: [...list] }; }
    capThemes(c, n === 0 ? null : n);
  }
  const hide = adminFeatures(kind).map((r) => r[0]).filter((id) => !inPackage(v, id, pkg, kind));
  const old: string[] = Array.isArray(c?.cms?.allow) ? c.cms.allow : [], managed = ADMIN_ALLOW.map((a) => a[0]);
  const allow = [...old.filter((a) => !managed.includes(a)), ...managed.filter((a) => inPackage(v, a, pkg, kind))];
  const cur: string[] = Array.isArray(c?.cms?.hide) ? c.cms.hide : [];
  const same = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join("|") === [...b].sort().join("|");
  if (same(cur, hide) && same(old, allow) && (c?.cms?.pkg || which === "default" && !hide.length)) return;
  c.cms = c.cms || {};
  if (hide.length) c.cms.hide = hide; else if (c.cms.hide) c.cms.hide = [];
  if (allow.length) c.cms.allow = allow; else if (c.cms.allow) delete c.cms.allow;
  c.cms.pkg = which;
}

/** A DIY project: the add-on package its customer paid for becomes the site's package, unless the Studio already chose one. */
export function diyPkgInto(c: any, p: { diy?: { pkg?: string } } | null | undefined): void {
  const k = p?.diy?.pkg; if (!(k === "basic" || k === "pro" || k === "ultimate") || !c || typeof c !== "object" || c.cms?.pkg) return;
  c.cms = { ...(c.cms && typeof c.cms === "object" ? c.cms : {}), pkg: k };
}
