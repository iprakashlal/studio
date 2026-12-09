// The site admin's Home (it opens here): the jobs an owner comes back for, not a tree of settings. The lines visitors read
// first, editable right here; the sections this device changes most; what came in; and a short list of what the site still
// lacks, each a click away from its setting. The whole menu stays beside it.
import type { ReactNode } from "react";
import type { TemplateDef } from "../schema/types";
import { FieldView } from "../editor/fields";
import { cardTab } from "../editor/Editor";
import { locateField } from "../editor/locate";
import { NavIcon } from "../editor/NavDrawer";
import { PALETTE_KEYS, openPalette } from "../editor/CommandPalette";
import { cardSections } from "../lib/projdefaults";
import { tourPref } from "../ui/Tour";

export type HomeApi = { nav: { id: string; label: string; group: string; desc?: string; extra?: boolean; /** The sections shown under this entry (itself, or those combined into it). */ from: string[] }[]; go: (id: string) => void; goPath: (path: string) => void; /** How often each section was changed on this device. */ used: Record<string, number> };
const RECORDS = ["enquiries", "purchased", "inventory", "recovery", "reviews", "customer-data", "warranty-records", "analytics"];
const get = (o: any, path: string) => path.split(".").reduce((v, k) => (v == null ? v : v[k]), o);
const filled = (v: any) => (v && typeof v === "object" ? !!(v.path || v.url) : !!String(v ?? "").trim());
const sample = (v: any) => /(@|\.)example(\.|$)|example\.com/i.test(String(v || ""));

/** The first screen's own words: up to three plain text settings of the opening section (not ones the Studio's defaults hold). */
function firstWords(tpl: TemplateDef, draft: any, shown: Set<string>) {
  const cat = ["hero", "home", "brand"].map((id) => tpl.schema.find((c) => c.id === id && shown.has(id) && (!c.showIf || c.showIf(draft)))).find(Boolean);
  if (!cat) return null;
  const out: any[] = [];
  const walk = (fs: any[]) => { for (const f of fs || []) { if (!f || out.length >= 3) continue; if (f.t === "grid") walk(f.fields); else if ((f.t === "text" || f.t === "textarea") && f.path && f.label && !f.rich && !f.code && (!f.showIf || f.showIf(draft)) && filled(get(draft, f.path))) out.push(f); } };
  for (const card of cat.cards) { if (card.studio || (card.showIf && !card.showIf(draft)) || cardTab(card.title) !== "content" || cardSections(draft, cat.id, card).length) continue; walk(card.fields as any[]); }
  return out.length ? { cat, fields: out } : null;
}

export function AdminHome({ tpl, draft, api, name, state, viewUrl = "./", tour = true }: { tpl: TemplateDef; draft: any; api: HomeApi; name: string; /** "saved": the Studio's project editor (saved in the Studio, published from its tools). */ state: "dirty" | "draft" | "live" | "saved"; /** The live site ("./" beside a site's own admin); null: no such row. */ viewUrl?: string | null; /** Offer the site admin's quick tour. */ tour?: boolean }) {
  const ids = new Set(api.nav.map((n) => n.id)), inMenu = new Set(api.nav.flatMap((n) => n.from)), words = firstWords(tpl, draft, inMenu);
  const h = new Date().getHours(), hello = h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  // What the site still lacks: only the settings this website type has (and this admin shows) are listed.
  const todo = ([
    ["logo", "Add your logo", ["brand.logo", "brand.icon"], (v: any) => filled(v)],
    ["desc", "Write your line for Google", ["seo.description"], (v: any) => filled(v)],
    ["share", "Add a picture for when your link is shared", ["seo.image"], (v: any) => filled(v)],
    ["mail", "Put in your own email address", ["contact.email"], (v: any) => filled(v) && !sample(v)],
    ["phone", "Add a phone number", ["contact.phone"], (v: any) => filled(v)],
    ["url", "Tell search engines your web address", ["seo.siteUrl"], (v: any) => filled(v)],
  ] as const).map(([id, label, paths, ok]) => { const path = paths.find((p) => { const l = locateField(tpl.schema, p, draft); return !!l && inMenu.has(l.cat); }); return path ? { id, label, path, done: paths.some((p) => ok(get(draft, p))) } : null; }).filter(Boolean) as { id: string; label: string; path: string; done: boolean }[];
  const doneN = todo.filter((t) => t.done).length;
  const top = Object.entries(api.used).filter(([id]) => ids.has(id)).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id]) => api.nav.find((n) => n.id === id)!);
  // Nothing changed here yet: the parts most sites change first, in that order, then whatever else the menu starts with.
  const FIRST = ["hero", "home", "products", "food", "services", "projects", "work", "event", "tickets", "schedule", "about", "gallery", "hours", "contact"];
  const plain = api.nav.filter((n) => !n.extra && !/^(settings|advanced|publish|look|legal|insights|analytics)/i.test(n.group));
  const firsts = FIRST.map((id) => plain.find((n) => n.from.includes(id))).filter(Boolean) as typeof plain;
  const starts = top.length ? top : [...new Set([...firsts, ...plain])].slice(0, 5);
  const records = api.nav.filter((n) => RECORDS.includes(n.id)), look = api.nav.find((n) => n.from.includes("theme")) || api.nav.find((n) => /^look/i.test(n.group));
  const row = (key: string, icon: string, label: string, sub: string, run: () => void, kbd?: string) => (
    <li key={key}><button type="button" onClick={run} className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-ink-200 hover:bg-ink-800 hover:text-ink-100">
      <NavIcon name={icon} className="h-[18px] w-[18px] text-brand-300" /><span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-semibold">{label}</span>{sub && <span className="block truncate text-[12px] text-ink-400">{sub}</span>}</span>
      {kbd ? <kbd className="flex-none rounded-md border border-ink-600 px-1.5 py-0.5 text-[11px] font-semibold text-ink-400">{kbd}</kbd> : <span aria-hidden className="flex-none text-ink-500">›</span>}
    </button></li>
  );
  const box = (title: string, sub: string, body: ReactNode, cls = "") => (
    <section className={`card flex min-w-0 flex-col gap-3 p-4 sm:p-5 ${cls}`} aria-label={title}><div><h3 className="text-[15px] font-extrabold">{title}</h3>{sub && <p className="mt-0.5 text-[12.5px] text-ink-400">{sub}</p>}</div>{body}</section>
  );
  return (
    <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-5 px-4 py-6 sm:px-6" data-tour="home-page">
      <header>
        <h2 className="text-2xl font-extrabold tracking-tight">{hello}</h2>
        <p className="mt-1 text-sm text-ink-300"><b className="text-ink-100">{name}</b> · {state === "dirty" ? "You have changes that aren't saved yet." : state === "draft" ? "A saved draft is waiting. Visitors see it once you press Save & publish." : state === "saved" ? "Everything is saved in the Studio. Publish it from the tools at the top." : "Everything is published. What visitors see is what you see here."}</p>
      </header>
      <div className="grid items-start gap-4 lg:grid-cols-3">
        {words && box("Your words", "The lines visitors read first. Change them right here.", <>
          <div className="flex min-w-0 flex-col gap-4">{words.fields.map((f, i) => <FieldView key={i} f={f} obj={draft} base={"home-" + words.cat.id} />)}</div>
          <button type="button" className="self-start text-[13px] font-semibold text-brand-300 hover:underline" onClick={() => api.go(words.cat.id)}>Everything in {words.cat.label} ›</button>
        </>, "lg:row-span-2")}
        {box(top.length ? "Where you work most" : "Start here", top.length ? "The sections you change most on this device." : "The main parts of your site.", <ul className="-mx-2.5 flex flex-col">{starts.map((n) => row(n.id, n.label, n.label, n.group, () => api.go(n.id)))}</ul>)}
        {todo.length > 0 && box(`Finish your site · ${doneN} of ${todo.length}`, doneN === todo.length ? "Nothing is missing. Nicely done." : "Small things that make your site look complete.", <>
          <div className="h-1.5 overflow-hidden rounded-full bg-ink-800/70" aria-hidden><i className="block h-full rounded-full bg-emerald-400 transition-[width] duration-500" style={{ width: `${(doneN / todo.length) * 100}%` }} /></div>
          <ul className="flex flex-col">{todo.map((t) => (
            <li key={t.id} className="flex items-center gap-2.5 border-b border-ink-700/60 py-2 last:border-b-0">
              <span aria-hidden className={`grid h-5 w-5 flex-none place-items-center rounded-md border text-[12px] font-bold ${t.done ? "border-emerald-400 bg-emerald-400 text-ink-950" : "border-ink-500 text-transparent"}`}>✓</span>
              <span className={`min-w-0 flex-1 text-[13.5px] ${t.done ? "text-ink-400" : "text-ink-100"}`}>{t.label}<span className="sr-only">{t.done ? " (done)" : " (to do)"}</span></span>
              <button type="button" className="flex-none text-[13px] font-semibold text-brand-300 hover:underline" onClick={() => api.goPath(t.path)}>{t.done ? "Change" : "Add"} ›</button>
            </li>
          ))}</ul>
        </>)}
        {records.length > 0 && box("What came in", "Messages, orders and visits.", <ul className="-mx-2.5 flex flex-col">{records.slice(0, 5).map((n) => row(n.id, n.label, n.label, "", () => api.go(n.id)))}</ul>)}
        {box("Quick jobs", "", <ul className="-mx-2.5 flex flex-col">
          {look && row("look", "theme", "Change the look", "Theme, colours and layout", () => api.go(look.id))}
          {row("find", "search", "Find any setting", "Type a word, like “phone” or “logo”", openPalette, PALETTE_KEYS)}
          {viewUrl && row("view", "domain", "View your site", "Opens the live site in a new tab", () => { window.open(viewUrl, "_blank", "noopener"); })}
          {tour && row("tour", "help", "Take the quick tour", "A look around the admin", () => tourPref.replay())}
        </ul>)}
      </div>
    </div>
  );
}
