// The site admin's Home (it opens here): the jobs an owner comes back for, not a tree of settings. The lines visitors read
// first, editable right here; the sections this device changes most; what came in; and a short list of what the site still
// lacks, each a click away from its setting. The whole menu stays beside it.
import { useEffect, useState, type ReactNode } from "react";
import { siteStats, type SiteStats } from "../lib/cfdb";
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

/** The last 7 days, from the site's own counting (the same numbers as Analytics, and kept beside its own on this device):
 *  visitors with the change on the 7 days before, who is on the site now, and what came in. Nothing is shown when the
 *  site isn't counted yet, or this person's role may not see the numbers. */
function HomeNumbers({ cf, account, kind, api }: { cf: { api: string; site: string }; account?: string; kind: string; api: HomeApi }) {
  const key = `site-analytics:${cf.site}:d7`;
  const read = (): { at: number; stats: SiteStats } | null => { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; } };
  const [got, setGot] = useState(read);
  useEffect(() => {
    const c = read(); setGot(c);
    if (c && Date.now() - c.at < 5 * 60_000) return;
    let live = true;
    siteStats(cf, { days: 7 }, account).then((stats) => { if (!live || !stats) return; const v = { at: Date.now(), stats }; setGot(v); try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* full */ } }).catch(() => { /* not counted yet, or not allowed: nothing to show */ });
    return () => { live = false; };
  }, [cf.api, cf.site, account]);
  const s = got?.stats; if (!s || typeof s.visitors !== "number") return null;
  const to = (ids: string[]) => { const n = api.nav.find((x) => ids.some((id) => x.from.includes(id) || x.id === id)); return n ? () => api.go(n.id) : undefined; };
  const change = s.prevVisitors > 0 ? Math.round(((s.visitors - s.prevVisitors) / s.prevVisitors) * 100) : null;
  const tiles: { k: string; n: number; label: string; sub?: string; tone?: string; run?: () => void }[] = [
    { k: "v", n: s.visitors, label: "Visitors, last 7 days", sub: change === null ? (s.visitors ? "None in the 7 days before" : "") : change === 0 ? "The same as the 7 days before" : `${change > 0 ? "Up" : "Down"} ${Math.abs(change)}% on the 7 days before`, tone: change !== null && change > 0 ? "text-emerald-300" : change !== null && change < 0 ? "text-amber-300" : "", run: to(["analytics"]) },
    ...(s.live > 0 ? [{ k: "l", n: s.live, label: s.live === 1 ? "Person on your site now" : "People on your site now", run: to(["analytics"]) }] : []),
    ...(kind === "events" && typeof s.regs === "number" ? [{ k: "r", n: s.regs, label: "Registrations, last 7 days", run: to(["enquiries"]) }] : []),
    ...((kind === "store" || kind === "restaurant") && typeof s.orders === "number" ? [{ k: "o", n: s.orders, label: "Orders, last 7 days", run: to(["purchased"]) }] : []),
    ...(kind !== "store" && typeof s.enquiries === "number" ? [{ k: "e", n: s.enquiries, label: kind === "events" ? "Messages, last 7 days" : "Enquiries, last 7 days", run: to(["enquiries"]) }] : []),
  ];
  return (
    <ul className="grid gap-4" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${tiles.length > 3 ? 180 : 210}px, 1fr))` }} aria-label="The last 7 days">
      {tiles.slice(0, 4).map((t) => { const body = <><span className="block text-[26px] font-extrabold leading-none tracking-tight text-ink-100 tabular-nums">{t.n.toLocaleString()}</span><span className="mt-1.5 block text-[13px] font-semibold text-ink-200">{t.label}</span>{t.sub && <span className={`mt-0.5 block text-[12px] ${t.tone || "text-ink-400"}`}>{t.sub}</span>}</>;
        return <li key={t.k} className="min-w-0">{t.run ? <button type="button" onClick={t.run} className="card flex h-full w-full flex-col items-start justify-start p-4 text-left transition hover:border-brand-400/60 sm:p-5">{body}</button> : <div className="card flex h-full flex-col items-start p-4 sm:p-5">{body}</div>}</li>; })}
    </ul>
  );
}

/** Google and other search engines: one switch for whether the site may be listed. Off, every page tells them
 *  "noindex" (the same setting as Search & sharing → Hide this site from search engines), so the site drops out of
 *  results as they next visit; on, it may be listed again. The site's own pages are read to say when a page still
 *  carries the old answer from the last publish. */
function SearchListing({ draft, viewUrl, hosted }: { draft: any; viewUrl?: string | null; hosted: boolean }) {
  const [baked, setBaked] = useState<boolean | null>(null);
  useEffect(() => { let live = true; if (!viewUrl) return;
    fetch(new URL("index.html", new URL(viewUrl, location.href)).href, { cache: "no-store" }).then((r) => (r.ok ? r.text() : "")).then((t) => { if (live && t) setBaked(/<meta[^>]+name=["']robots["'][^>]+noindex/i.test(t)); }).catch(() => { /* another address: not readable from here */ });
    return () => { live = false; }; }, [viewUrl]);
  const o = { get listed() { return !draft?.seo?.noindex; }, set listed(v: boolean) { draft.seo = { ...(draft.seo || {}), noindex: !v }; } };
  const on = o.listed;
  return (
    <section className="card flex min-w-0 flex-col gap-3 p-4 sm:p-5" aria-label="Google and search engines" data-home-search>
      <div><h3 className="text-[15px] font-extrabold">Google and search engines</h3><p className="mt-0.5 text-[12.5px] text-ink-400">Whether your site may be found in search results.</p></div>
      <FieldView f={{ t: "toggle", path: "listed", label: "Show this site in search results" } as any} obj={o} base="home-search" />
      <p className={`text-[12.5px] ${on ? "text-ink-400" : "text-amber-200"}`} role="status">{on
        ? "On: Google and others may read and list your pages."
        : "Paused: every page asks search engines not to list it. Pages already listed drop out as Google next visits them, usually within days to a few weeks. Your site stays open to anyone with the link."}</p>
      {on && baked === true && <p className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-[12.5px] text-amber-100" role="note">The pages now online were published while this was paused, and still say so. {hosted ? "Publish the site once more for the switch to take effect." : "Save & publish for the switch to take effect."}</p>}
    </section>
  );
}

export function AdminHome({ tpl, draft, api, name, state, viewUrl = "./", tour = true, cf, account }: { /** The site's database on Cloudflare, when it has one: its last 7 days are shown. */ cf?: { api: string; site: string } | null; /** The Studio only: the hosting account the numbers are read through. */ account?: string; tpl: TemplateDef; draft: any; api: HomeApi; name: string; /** "saved": the Studio's project editor (saved in the Studio, published from its tools). */ state: "dirty" | "draft" | "live" | "saved"; /** The live site ("./" beside a site's own admin); null: no such row. */ viewUrl?: string | null; /** Offer the site admin's quick tour. */ tour?: boolean }) {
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
      {cf && <HomeNumbers cf={cf} account={account} kind={tpl.id} api={api} />}
      {/* Three columns, each stacked on its own, so a short card never leaves a hole beside a tall one. Without first-screen words to show: two. */}
      <div className={`grid items-start gap-4 ${words ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
        {words && <div className="flex min-w-0 flex-col gap-4">
          {box("Your words", "The lines visitors read first. Change them right here.", <>
            <div className="flex min-w-0 flex-col gap-4">{words.fields.map((f, i) => <FieldView key={i} f={f} obj={draft} base={"home-" + words.cat.id} />)}</div>
            <button type="button" className="self-start text-[13px] font-semibold text-brand-300 hover:underline" onClick={() => api.go(words.cat.id)}>Everything in {words.cat.label} ›</button>
          </>)}
        </div>}
        <div className="flex min-w-0 flex-col gap-4">
          {box(top.length ? "Where you work most" : "Start here", top.length ? "The sections you change most on this device." : "The main parts of your site.", <ul className="-mx-2.5 flex flex-col">{starts.map((n) => row(n.id, n.label, n.label, n.group, () => api.go(n.id)))}</ul>)}
          {records.length > 0 && box("What came in", "Messages, orders and visits.", <ul className="-mx-2.5 flex flex-col">{records.slice(0, 5).map((n) => row(n.id, n.label, n.label, "", () => api.go(n.id)))}</ul>)}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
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
          {inMenu.has("seo") && <SearchListing draft={draft} viewUrl={viewUrl} hosted={!!cf} />}
          {box("Quick jobs", "", <ul className="-mx-2.5 flex flex-col">
            {look && row("look", "theme", "Change the look", "Theme, colours and layout", () => api.go(look.id))}
            {row("find", "search", "Find any setting", "Type a word, like “phone” or “logo”", openPalette, PALETTE_KEYS)}
            {viewUrl && row("view", "domain", "View your site", "Opens the live site in a new tab", () => { window.open(viewUrl, "_blank", "noopener"); })}
            {tour && row("tour", "help", "Take the quick tour", "A look around the admin", () => tourPref.replay())}
          </ul>)}
        </div>
      </div>
    </div>
  );
}
