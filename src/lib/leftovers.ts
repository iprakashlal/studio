// "Before you publish": what in a project is still the starter's sample content, and what an owner usually forgets.
// It compares the project with every starter of its website type (lib/exporter loadStarter): a sentence that is word for
// word the sample's, in the same part of the site, is sample text left. Text the owner wrote is never judged. Shown in the
// Studio's Publish, Host and Export windows, with a link to the part of the editor where each is fixed; it never blocks.
import { loadManifest, loadStarter } from "./exporter";

export type Leftover = { /** The editor category to open. */ cat: string; /** The field to open, when it is one ("hero.stamp", "highlights.items.0.body"). */ path?: string; /** What it is about. */ where: string; text: string };

const starters = new Map<string, Promise<any[]>>();
/** Every starter of a website type (cached). */
export function startersOf(templateId: string): Promise<any[]> {
  if (!starters.has(templateId)) starters.set(templateId, loadManifest(templateId).then((m) => Promise.all(m.starters.map((s) => loadStarter(templateId, s.id).catch(() => null)))).then((l) => l.filter(Boolean)).catch(() => []));
  return starters.get(templateId)!;
}

/** Parts of the content that aren't words on the site (look, settings, lists of sections), or that every site keeps. */
const SKIP = new Set(["theme", "cms", "site", "nav", "sections", "i18n", "poweredBy", "consent", "legal", "emails", "mail", "people", "feeds", "settings", "checkout", "account", "accountPage", "festival", "maint", "maintenance", "code", "custom", "staticPages", "wall", "social", "velocity", "loyalty", "gst", "order", "ordering", "notice", "booking", "forms", "connections", "payments"]);
/** Names of parts, for the list. */
const NAMES: Record<string, string> = { hero: "Hero", highlights: "Highlights", about: "Our story", specials: "Signature dishes", food: "Menu", offers: "Offers", gallery: "Gallery", chef: "Our team", events: "Events", press: "Featured in", testimonials: "Reviews", reserve: "Booking", hours: "Opening hours", contact: "Contact", faq: "Questions", cta: "Closing call to action", footer: "Footer", seo: "Title & metadata", brand: "Name & logo", products: "Products", categories: "Shop categories", shop: "Shop page", services: "Services", work: "Work", team: "Team", clients: "Clients", pricing: "Pricing", stats: "Numbers", process: "Process", profile: "Profile", projects: "Projects", experience: "Experience", skills: "Skills", education: "Education", schedule: "Schedule", speakers: "Speakers", lineup: "Lineup", sponsors: "Sponsors", venue: "Venue", tickets: "Tickets", register: "Registration" };
const nameOf = (k: string) => NAMES[k] || k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());

/** Sentences of a value, with where each is: strings of 3 words and more (short labels like "Book a table" are left alone). */
function sentences(v: any, out: Map<string, string>, at = "") {
  if (typeof v === "string") { const t = v.trim(); if (t.split(/\s+/).length >= 3 && t.length >= 14 && !out.has(t)) out.set(t, at); return; }
  if (Array.isArray(v)) { v.forEach((x, i) => sentences(x, out, at + "." + i)); return; }
  if (v && typeof v === "object") for (const k in v) {
    if (/(Ink|Inks|Fx|Fxs|Label|label|button|cta[A-Z]\w*|Target|target|placeholder|ph)$/.test(k)) continue;
    // A part's own heading ("What guests say", "See all photos") is fine to keep; the hero's and items' words are the site's own.
    if (at.split(".").length === 1 && at !== "hero" && /^(title|eyebrow|all|heading|more)$/.test(k)) continue;
    // Contact details are checked by themselves (below).
    if (at === "contact" && /^(email|phone|whatsapp|address|mapUrl)$/.test(k)) continue;
    sentences(v[k], out, at + "." + k);
  }
}
const short = (s: string) => { const t = s.replace(/\s+/g, " ").replace(/[*_]/g, ""); return t.length > 70 ? t.slice(0, 68) + "…" : t; };

/** The list for a project. `starters` are its website type's starters; `hidden` sections aren't looked at. */
export function findLeftovers(templateId: string, c: any, starterList: any[]): Leftover[] {
  if (!c || typeof c !== "object") return [];
  const out: Leftover[] = [];
  const hidden = new Set<string>((Array.isArray(c.sections) ? c.sections : []).filter((s: any) => s && s.show === false).map((s: any) => String(s.id)));
  // 1. Sample sentences still on the site, part by part.
  for (const k of Object.keys(c)) {
    if (SKIP.has(k) || hidden.has(k)) continue;
    const part = c[k]; if (part && typeof part === "object" && !Array.isArray(part) && (part.on === false || part.enabled === false || part.show === false)) continue;
    const mine = new Map<string, string>(); sentences(c[k], mine, k); if (!mine.size) continue;
    const sample = new Map<string, string>(); for (const s of starterList) sentences(s?.[k], sample, k);
    const left = [...mine.keys()].filter((t) => sample.has(t));
    if (left.length) out.push({ cat: k, path: mine.get(left[0]), where: nameOf(k), text: left.length === 1 ? `Still the sample's: “${short(left[0])}”` : `${left.length} lines are still the sample's, e.g. “${short(left[0])}”` });
  }
  // 2. Opening hours exactly as a starter had them.
  if (Array.isArray(c.hours?.days) && starterList.some((s) => JSON.stringify(s?.hours?.days) === JSON.stringify(c.hours.days)))
    out.push({ cat: "hours", where: "Opening hours", text: "Still the sample's hours: set your own days and times." });
  // 3. Contact details of the sample.
  const ct = c.contact || {}, sct = starterList.map((s) => s?.contact || {});
  const sampleContact = [["email", "email"], ["phone", "phone number"], ["address", "address"], ["whatsapp", "WhatsApp number"]].filter(([f]) => ct[f] && sct.some((s) => s[f] === ct[f])).map(([, n]) => n);
  if (/\.example\b/i.test(String(ct.email || "")) && !sampleContact.includes("email")) sampleContact.unshift("email");
  if (sampleContact.length) out.push({ cat: "contact", where: "Contact", text: `The sample's ${sampleContact.join(", ")}: put in your own.` });
  // 4. Items without a photo or a price (Google and Meta list only items with a photo).
  if (templateId === "restaurant" && !hidden.has("food")) {
    const items = (Array.isArray(c.food?.categories) ? c.food.categories : []).flatMap((x: any) => (Array.isArray(x?.items) ? x.items : [])).filter((d: any) => d && String(d.name || "").trim());
    const noPic = items.filter((d: any) => !d.image).length, noPrice = items.filter((d: any) => !String(d.price || "").trim() && !(Array.isArray(d.variants) && d.variants.some((v: any) => v?.price))).length;
    if (noPic && c.food?.photos !== false) out.push({ cat: "food", where: "Menu", text: `${noPic} of ${items.length} dishes have no photo${c.feeds?.on ? " (Google and Meta won't list them)" : ""}.` });
    if (noPrice) out.push({ cat: "food", where: "Menu", text: `${noPrice} dish${noPrice === 1 ? " has" : "es have"} no price (they can't be ordered).` });
  }
  if (templateId === "store") {
    const ps = (Array.isArray(c.products) ? c.products : []).filter((p: any) => p && p.hidden !== true);
    const sample = ps.filter((p: any) => p.sample === true).length, real = ps.filter((p: any) => p.sample !== true);
    if (sample) out.push({ cat: "products", where: "Products", text: `${sample} sample product${sample === 1 ? " is" : "s are"} still listed: delete ${sample === 1 ? "it" : "them"} or make ${sample === 1 ? "it" : "them"} your own.` });
    const noPic = real.filter((p: any) => !(Array.isArray(p.images) ? p.images.length : p.image)).length;
    if (noPic) out.push({ cat: "products", where: "Products", text: `${noPic} product${noPic === 1 ? " has" : "s have"} no photo.` });
  }
  // 5. What search results show.
  if (!String(c.seo?.description || "").trim()) out.push({ cat: "seo", where: "Title & metadata", text: "No description for search results and link previews." });
  // One line per part of the site.
  const by = new Map<string, Leftover>();
  for (const l of out) { const o = by.get(l.cat); if (o) o.text += " · " + l.text; else by.set(l.cat, { ...l }); }
  return [...by.values()];
}
