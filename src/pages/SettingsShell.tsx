// The Settings screen's own furniture: its menu (sections in named groups, each with a coloured mark) and its front door
// (Overview: what needs you, then a board with one tile per section showing how it stands).
// The sections themselves, and who may see which, are decided in Workspace: this only draws what it is given.

import { useEffect, useState, type ReactNode } from "react";
import { useUpdateStatus } from "../lib/autodb";
import { UI_LAYOUTS, useBrand } from "../lib/brand";
import { cfCall } from "../lib/cfdb";
import type { Studio, StudioIndex } from "../lib/studio";
import { HIST_KEYS, canUndo, restorePlan, type Change, type History } from "../lib/history";
import { explain } from "../lib/repo";
import { Skel, useConfirm, useToast } from "../ui/kit";

/** Parts of General, listed under it in the phone's section menu. */
export const SUB_TABS = ["social", "login"];
/** A small line icon for each settings section. */
export const SET_ICONS: Record<string, string> = {
  overview: "M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  history: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2",
  flows: "M5 4h5v5H5zM14 15h5v5h-5zM7.5 9v4a3 3 0 003 3H14M14 6.5h2.500a2.500 2.500 0 012.500 2.500V11",
  all: "M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01",
  map: "M6 8a2 2 0 100-4 2 2 0 000 4zM18 8a2 2 0 100-4 2 2 0 000 4zM12 20a2 2 0 100-4 2 2 0 000 4zM7.7 7.2l3.3 9M16.3 7.2l-3.3 9M8 6h8",
  live: "M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.600-3.8-5.600-3.8-9S9.500 5.600 12 3z",
  pdefs: "M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5",
  roles: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  social: "M7 3h10a4 4 0 014 4v10a4 4 0 01-4 4H7a4 4 0 01-4-4V7a4 4 0 014-4zM12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM17.2 6.8h.01",
  login: "M12 3a4 4 0 00-4 4v3H6.5A1.5 1.5 0 005 11.5v8A1.5 1.5 0 006.5 21h11a1.5 1.5 0 001.5-1.5v-8a1.5 1.5 0 00-1.5-1.5H16V7a4 4 0 00-4-4zM10 10V7a2 2 0 014 0v3M12 14v3",
  ai: "M9 4h6a3 3 0 013 3v6a3 3 0 01-3 3H9a3 3 0 01-3-3V7a3 3 0 013-3zM9.5 9.5h.01M14.5 9.5h.01M9.5 12.5c.8.7 1.6 1 2.5 1s1.7-.3 2.5-1M12 4V2M8 16v3M16 16v3M6 10H4M20 10h-2",
  general: "M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM19 12a7 7 0 00-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 00-2-1.2L14.2 3h-4.4l-.4 2.6a7 7 0 00-2 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 000 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 002 1.2l.4 2.6h4.4l.4-2.6a7 7 0 002-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z",
  customize: "M4 20l4-1 11-11-3-3L5 16l-1 4zM14 6l3 3",
  hostings: "M4 5h16v6H4zM4 13h16v6H4zM7.5 8h.01M7.5 16h.01",
  dbm: "M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3zM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6",
  design: "M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z",
  themes: "M4 5h7v7H4zM13 5h7v4h-7zM13 11h7v8h-7zM4 14h7v5H4z",
  update: "M20 12a8 8 0 01-14.3 4.9M4 12a8 8 0 0114.3-4.9M18.5 3.5v4h-4M5.5 20.5v-4h4",
  migration: "M4 8h13l-3-3M20 16H7l3 3",
  help: "M12 21a9 9 0 100-18 9 9 0 000 18zM9.6 9.3a2.5 2.5 0 114 2c-.9.6-1.6 1.2-1.6 2.3M12 17h.01",
};
/** The groups the sections are listed in, in order, and each section's own colour. A section not named here goes last. */
export const SET_GROUPS: [name: string, tabs: string[]][] = [
  ["", ["overview", "all", "map"]],
  ["Studio", ["general", "customize", "login", "roles"]],
  ["Connections", ["social", "ai", "hostings", "dbm"]],
  ["Websites", ["design", "themes", "pdefs", "flows"]],
  ["System", ["update", "history", "migration", "help"]],
];
export const SET_HUES: Record<string, string> = { overview: "#334155", general: "#64748b", customize: "#db2777", login: "#4f5fe8", roles: "#7c3aed", social: "#ea580c", ai: "#0891b2", hostings: "#0284c7", dbm: "#ca8a04", design: "#059669", themes: "#0d9488", pdefs: "#4f46e5", update: "#dc2626", migration: "#78716c", help: "#64748b", history: "#9333ea", flows: "#c026d3", all: "#0f766e", map: "#be185d", live: "#16a34a" };
export const setHref = (k: string) => "#/settings" + (k === "overview" ? "" : "/" + k);

/** A section's mark: its icon in white on its own colour. */
export function SetChip({ k, size = 24 }: { k: string; size?: number }) {
  return <span aria-hidden className="grid shrink-0 place-items-center rounded-lg text-white shadow-sm" style={{ width: size, height: size, background: SET_HUES[k] || SET_HUES.general }}>
    <svg width={Math.round(size * 0.6)} height={Math.round(size * 0.6)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={SET_ICONS[k] || SET_ICONS.general} /></svg>
  </span>;
}
/** The sections a person may open, sorted into the groups (an empty group is left out). */
export function groupTabs(tabs: [string, string][]): [string, [string, string][]][] {
  const known = new Set(SET_GROUPS.flatMap(([, ks]) => ks));
  const out = SET_GROUPS.map(([name, ks]) => [name, ks.map((k) => tabs.find((t) => t[0] === k)).filter(Boolean)] as [string, [string, string][]]);
  const rest = tabs.filter(([k]) => !known.has(k));
  if (rest.length) out.push(["More", rest]);
  return out.filter(([, ts]) => ts.length);
}

/** The settings menu. A wide screen: the groups down the side, each section with its mark. In between: one row of tabs. */
export function SettingsMenu({ tabs, tab }: { tabs: [string, string][]; tab: string }) {
  return (
    <nav className="hidden flex-wrap gap-1 border-b border-ink-700 sm:flex lg:flex-col lg:flex-nowrap lg:gap-0 lg:border-b-0" role="tablist" aria-label="Settings" aria-orientation="vertical">
      {groupTabs(tabs).map(([name, ts], gi) => <div key={name} className="contents lg:flex lg:flex-col lg:gap-0.5" role="presentation">
        {name && <span aria-hidden className={`hidden px-2 pb-1 text-[11px] font-bold text-ink-500 lg:block ${gi ? "lg:pt-3.5" : ""}`}>{name}</span>}
        {ts.map(([k, l]) => <a key={k} href={setHref(k)} role="tab" aria-selected={tab === k}
          className={`-mb-px flex items-center gap-2.5 border-b-2 px-3 py-2 text-sm font-semibold transition lg:mb-0 lg:rounded-xl lg:border-b-0 lg:px-2 lg:py-1.5 ${tab === k ? "border-brand-400 text-ink-100 lg:bg-brand-500/15" : "border-transparent text-ink-400 hover:text-ink-100 lg:hover:bg-ink-800"}`}>
          <span className="hidden lg:block"><SetChip k={k} /></span>{l}</a>)}
      </div>)}
    </nav>
  );
}

/* ------------------------------------------------------------------ Overview: the front door */

/** What each section is for, in a line (shown on its tile when there is nothing livelier to say). */
const SET_ABOUT: Record<string, string> = {
  general: "WhatsApp, header links, dashboard numbers and your account", customize: "Name, logo, colours, layout and background", login: "The sign-in email, PIN and who may sign in",
  roles: "People, their roles and what each role may do", social: "Instagram photos and signing in with Google", ai: "The engine that writes, reads and draws", hostings: "Hosting accounts and where each site lives",
  dbm: "Every record the Studio keeps, by kind", design: "The DIY Studio page: questions, look, payments", themes: "The shareable theme gallery", pdefs: "Emails, policies, payments and menus every new project starts with",
  update: "This build onto the Studio, its databases and live sites", migration: "Move the Studio and its data to another home", help: "Guided tours of the Studio", history: "What changed in the Studio-wide settings, with undo", flows: "The journey of each website type: purchase, account, enquiry, booking", all: "Every setting in one list, with a filter", map: "The Studio and what it depends on, as a picture",
};
type Check = { level: "need" | "worth" | "good"; title: string; why: string; tab: string; act: string };
const ENGINES: Record<string, string> = { system: "Picaffectz system", cloudflare: "Cloudflare AI", custom: "Your own AI key" };

/** Settings → Overview. First what needs the owner (worked out from what the Studio already knows: nothing is guessed), then a
 *  board with one tile per section. Only sections this person may open are shown. */
export function SettingsHome({ tabs, index, hosted, api, scope, people: peopleIn }: { tabs: [string, string][]; index: StudioIndex; hosted?: boolean; api?: string; scope?: string; people?: number }) {
  const st = useUpdateStatus(), b = useBrand();
  const has = (k: string) => tabs.some((t) => t[0] === k), label = (k: string) => tabs.find((t) => t[0] === k)?.[1] || "";
  // How many people can sign in (asked once; a role that may not ask simply has no line about it).
  const [people, setPeople] = useState<number | undefined>(peopleIn);
  useEffect(() => { if (peopleIn !== undefined || !api || !has("roles")) return; let on = true; cfCall<any>(api, "/roles?scope=" + encodeURIComponent(scope || "")).then((r) => { if (on && Array.isArray(r?.members)) setPeople(r.members.length); }).catch(() => {}); return () => { on = false; }; }, [api, scope]); // eslint-disable-line react-hooks/exhaustive-deps

  const checks: Check[] = [];
  const pend = st.dbs.filter((d) => d.state === "pending").length, dead = st.dbs.filter((d) => d.state === "unreachable").length;
  if (has("update")) {
    if (hosted && st.studio === "pending") checks.push({ level: "need", title: "A Studio update is waiting", why: "New features and fixes are not on this Studio until it runs.", tab: "update", act: "Open Updates" });
    else if (hosted && st.studio === "current") checks.push({ level: "good", title: "Studio build", why: "", tab: "update", act: "" });
    if (pend || (!st.dbs.length && st.db === "pending")) checks.push({ level: "need", title: pend > 1 ? `${pend} databases are on an older build` : "The database is on an older build", why: "Newer features that keep their data there won't work until it is updated.", tab: "update", act: "Open Updates" });
    else if (st.dbs.length ? !dead : st.db === "current") checks.push({ level: "good", title: "Databases", why: "", tab: "update", act: "" });
    if (dead) checks.push({ level: "need", title: dead > 1 ? `${dead} databases don't answer` : "A database doesn't answer", why: "The sites that use it can't save or read their records.", tab: "update", act: "See which" });
  }
  if (has("customize")) checks.push(b.logo ? { level: "good", title: "Studio logo", why: "", tab: "customize", act: "" } : { level: "worth", title: "The Studio has no logo of its own", why: "It is shown in the header, the browser tab and on the sign-in screen.", tab: "customize", act: "Add a logo" });
  if (people !== undefined && has("roles")) checks.push(people > 1 ? { level: "good", title: "More than one person can sign in", why: "", tab: "roles", act: "" } : { level: "worth", title: "Only one person can sign in", why: "Add a second person, so the Studio can still be opened if one sign-in is lost.", tab: "roles", act: "Add a person" });
  const need = checks.filter((c) => c.level === "need"), worth = checks.filter((c) => c.level === "worth"), good = checks.filter((c) => c.level === "good");
  const waiting = has("update") && ((hosted && st.studio === "unknown") || (!st.dbs.length && st.db === "unknown"));
  const C = 2 * Math.PI * 42, part = checks.length ? good.length / checks.length : 1;
  const tone = need.length ? "#ef4444" : worth.length ? "#f59e0b" : "#22c55e";
  const head = need.length ? (need.length === 1 ? "One thing needs you" : `${need.length} things need you`) : worth.length ? "Nothing is wrong" : checks.length ? "Everything checked is in order" : "Nothing to check yet";
  const sub = need.length ? "Each one says what it holds up, and takes you to where it is fixed." : worth.length ? (worth.length === 1 ? "One thing is worth doing when you have a minute." : `${worth.length} things are worth doing when you have a minute.`) : "This page looks at updates, databases, your logo and who can sign in.";

  // The board: one tile per section, in the menu's order, with how that section stands where the Studio knows.
  const pub = index.projects.filter((p) => p.publish || p.host).length, own = index.projects.filter((p) => p.host?.cf?.api).length;
  const layout = UI_LAYOUTS.find(([k]) => k === (b.layout || "classic"))?.[1] || "Classic";
  const line = (k: string): string => {
    if (k === "ai") return ENGINES[index.ai?.engine || "cloudflare"] || SET_ABOUT.ai;
    if (k === "hostings") return pub ? `${pub} of ${index.projects.length} sites published${own ? ` · ${own} with a database of ${own === 1 ? "its" : "their"} own` : ""}` : "No site is published yet";
    if (k === "roles" && people !== undefined) return people === 1 ? "1 person can sign in" : `${people} people can sign in`;
    if (k === "design" && index.designs?.length) return `${index.designs.length} preview${index.designs.length === 1 ? "" : "s"} made by visitors`;
    if (k === "dbm" && st.dbs.length) return dead ? `${dead} of ${st.dbs.length} not answering` : pend ? `${pend} of ${st.dbs.length} on an older build` : st.dbs.length === 1 ? "Up to date" : `All ${st.dbs.length} up to date`;
    return SET_ABOUT[k] || "";
  };
  const upd = need.filter((c) => c.tab === "update").length;
  const tiles = groupTabs(tabs).flatMap(([, ts]) => ts).filter(([k]) => k !== "overview" && k !== "all" && k !== "map");
  const Row = ({ c }: { c: Check }) => <li className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-ink-700 px-3.5 py-3">
    <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.level === "need" ? "#ef4444" : "#f59e0b", boxShadow: `0 0 0 4px ${c.level === "need" ? "#ef444433" : "#f59e0b33"}` }} />
    <span className="min-w-0 flex-1 basis-56"><b className="block text-[14px] text-ink-100">{c.title}</b><span className="text-[12.5px] text-ink-300">{c.why}</span></span>
    <a href={setHref(c.tab)} className={`btn btn-sm ${c.level === "need" ? "btn-pri" : ""}`}>{c.act}</a></li>;
  return (
    <div className="flex flex-col gap-4" data-settings-home>
      <section className="card grid gap-5 p-5 md:grid-cols-[15rem_minmax(0,1fr)] md:items-center" aria-label="How the Studio stands">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="relative h-32 w-32" role="img" aria-label={checks.length ? `${good.length} of ${checks.length} checks are in order` : "Nothing checked yet"}>
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90"><circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="9" className="text-ink-700" /><circle cx="50" cy="50" r="42" fill="none" stroke={tone} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${Math.max(0.001, part) * C} ${C}`} /></svg>
            <span className="absolute inset-0 grid place-items-center"><span className="flex flex-col leading-none"><b className="font-display text-4xl font-extrabold text-ink-100">{good.length}<span className="text-xl text-ink-400">/{checks.length}</span></b><span className="mt-1 text-[11.5px] text-ink-400">in order</span></span></span>
          </div>
          <h2 className="text-lg font-extrabold text-ink-100">{head}</h2>
          <p className="text-[12.5px] text-ink-300">{sub}</p>
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          {need.length > 0 && <div className="flex flex-col gap-2"><h3 className="text-[13px] font-extrabold text-ink-100">Needs you</h3><ul className="flex flex-col gap-2">{need.map((c) => <Row key={c.title} c={c} />)}</ul></div>}
          {worth.length > 0 && <div className="flex flex-col gap-2"><h3 className="text-[13px] font-extrabold text-ink-100">Worth doing</h3><ul className="flex flex-col gap-2">{worth.map((c) => <Row key={c.title} c={c} />)}</ul></div>}
          {good.length > 0 && <div className="flex flex-col gap-2"><h3 className="text-[13px] font-extrabold text-ink-100">In order</h3><ul className="flex flex-wrap gap-1.5">{good.map((c) => <li key={c.title} className="flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[12px] font-semibold text-emerald-300"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-emerald-400" />{c.title}</li>)}</ul></div>}
          {waiting && <p className="hint" role="status">Still checking the Studio's build and databases…</p>}
          {!checks.length && !waiting && <p className="text-sm text-ink-300">Open a section below to change it.</p>}
        </div>
      </section>
      {/* A phone: the sections as grouped rows, each with how it stands. Wider: the board below. */}
      <div className="flex flex-col gap-3 sm:hidden" aria-label="Settings sections">
        {groupTabs(tabs.filter(([k]) => k !== "overview")).map(([name, ts]) => <div key={name} className="flex flex-col gap-1.5">
          {name && <h3 className="px-2 text-[11.5px] font-bold text-ink-400">{name}</h3>}
          <ul className="card flex flex-col divide-y divide-ink-700 overflow-hidden p-0">
            {ts.map(([k, l]) => <li key={k}><a href={setHref(k)} className="flex min-h-[3.25rem] items-center gap-3 px-3 py-2 active:bg-ink-800">
              <SetChip k={k} size={30} />
              <span className="min-w-0 flex-1"><b className="block truncate text-[14.5px] font-semibold text-ink-100">{l}</b><span className="block truncate text-[12px] text-ink-400">{k === "customize" ? `${b.name} · ${layout} · ${b.mode === "light" ? "Light" : "Dark"}` : k === "update" ? (upd ? (upd === 1 ? "1 update waiting" : `${upd} updates waiting`) : waiting ? "Checking…" : "Up to date") : line(k)}</span></span>
              {k === "update" && upd > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1.5 text-[11px] font-bold text-white">{upd}</span>}
              <svg aria-hidden width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-ink-500"><path d="m9 6 6 6-6 6" /></svg>
            </a></li>)}
          </ul>
        </div>)}
      </div>
      <ul className="hidden gap-3 sm:grid sm:grid-cols-2 xl:grid-cols-4" aria-label="Settings sections">
        {tiles.map(([k, l]) => {
          const wide = k === "customize" || k === "update";
          let extra: ReactNode = null;
          if (k === "customize") extra = <span className="mt-1 flex items-center gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-ink-600 bg-ink-950 text-lg font-extrabold text-ink-300">{b.logo ? <img src={b.logo} alt="" className="h-full w-full object-cover" /> : (b.name || "S")[0].toUpperCase()}</span><span className="min-w-0"><b className="block truncate text-[17px] text-ink-100">{b.name}</b><span className="flex items-center gap-1.5 text-[12.5px] text-ink-300">{b.tint && <span aria-hidden className="h-3 w-3 rounded-full" style={{ background: b.tint }} />}{layout} layout · {b.mode === "light" ? "Light" : "Dark"}{b.bg ? " · own background" : ""}</span></span></span>;
          if (k === "update") extra = <span className="mt-1 flex flex-col"><b className="font-display text-2xl font-extrabold text-ink-100">{upd ? (upd === 1 ? "1 update waiting" : `${upd} updates waiting`) : waiting ? "Checking…" : "Up to date"}</b><span className="text-[12.5px] text-ink-300">{upd ? "Update everything runs them in order, in one press." : `${pub} published site${pub === 1 ? "" : "s"} follow this Studio's build.`}</span></span>;
          return <li key={k} className={wide ? "sm:col-span-2" : ""}>
            <a href={setHref(k)} className={`card group flex h-full min-h-[7.25rem] flex-col gap-1.5 p-4 transition hover:border-brand-400/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-400 ${k === "update" && upd ? "border-red-400/50" : ""}`}>
              <span className="flex items-center gap-2.5 text-[13px] font-bold text-ink-200"><SetChip k={k} />{l || label(k)}<svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="ml-auto text-ink-500 transition group-hover:translate-x-0.5 group-hover:text-ink-200"><path d="m9 6 6 6-6 6" /></svg></span>
              {extra || <span className="mt-auto text-[12.5px] leading-snug text-ink-300">{line(k)}</span>}
            </a></li>;
        })}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ History: what changed, undo, back to a moment */

const dayOf = (t: number) => { const d = new Date(t), n = new Date(), y = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1); return d.toDateString() === n.toDateString() ? "Today" : d.toDateString() === y.toDateString() ? "Yesterday" : d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: d.getFullYear() === n.getFullYear() ? undefined : "numeric" }); };
const timeOf = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
const localInput = (t: number) => { const d = new Date(t - new Date(t).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };

/** Settings → History. The changes made to the Studio-wide settings kept with the project list, newest first: who, when, and
 *  what it was before. The newest change to each part can be undone; "Go back in time" puts every part back to a moment. */
export function SettingsHistory({ studio, onIndex, load }: { studio: Studio; onIndex: (i: StudioIndex) => void; load?: () => Promise<History> }) {
  const toast = useToast(), confirm = useConfirm();
  const [h, setH] = useState<History | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const [when, setWhen] = useState(() => localInput(Date.now() - 24 * 3600_000));
  const read = () => (load ? load() : studio.loadHistory()).then((x) => { setH(x); setErr(""); }).catch((e) => setErr(explain(e)));
  useEffect(() => { read(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (changes: Change[], message: string, done: string) => {
    setBusy(true);
    try { onIndex(await studio.putBack(changes, message)); toast(done); await read(); } catch (e) { toast(explain(e), "bad"); }
    setBusy(false);
  };
  const undo = async (c: Change) => {
    const [label] = HIST_KEYS[c.key];
    if (!(await confirm(`Undo the change to ${label}?`, `${label} goes back to how it was before ${timeOf(c.at)} on ${dayOf(c.at).toLowerCase()}. Pictures that were uploaded since are not taken back. This is itself listed here, so it can be undone too.`, "Undo it"))) return;
    run([c], `Undo: ${label}`, `${label} is back to how it was.`);
  };
  const at = new Date(when).getTime(), plan = h && !isNaN(at) ? restorePlan(h, at) : null;
  const restore = async () => {
    if (!plan?.undo.length) return;
    const names = plan.undo.map((c) => HIST_KEYS[c.key][0]).join(", ");
    if (!(await confirm("Put the settings back to that moment?", `These go back to how they were at ${timeOf(at)} on ${dayOf(at).toLowerCase()}: ${names}.${plan.blocked.length ? ` Not put back (too large to have been kept, or holding a key): ${plan.blocked.map((c) => HIST_KEYS[c.key][0]).join(", ")}.` : ""} Sign-in, people, keys and anything not listed on this page are not touched.`, "Put them back"))) return;
    run(plan.undo, "Put settings back to an earlier moment", "The settings are back to that moment.");
  };
  // the newest change to each part is the one that can be undone on its own
  const newest = new Set<string>(); const firstOf = new Map<string, string>();
  (h?.changes || []).forEach((c) => { if (!firstOf.has(c.key)) { firstOf.set(c.key, c.id); newest.add(c.id); } });
  const days: [string, Change[]][] = []; (h?.changes || []).forEach((c) => { const d = dayOf(c.at); if (days[days.length - 1]?.[0] === d) days[days.length - 1][1].push(c); else days.push([d, [c]]); });
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start" data-settings-history>
      <section className="card flex min-w-0 flex-col gap-3 p-5" aria-label="What changed">
        <h2 className="text-lg font-extrabold text-ink-100">What changed</h2>
        <p className="text-sm text-ink-300">Changes to the Studio's name and look, the “Powered by” badge, the Site Studio Menu, Project defaults, the AI engine, dashboard numbers and pinned tools, from the day this page was added. Sign-in, people and roles, keys, hosting and DIY Studio settings are not recorded here.</p>
        {err && <p className="text-sm text-amber-200" role="alert">{err}</p>}
        {!h && !err && <div role="status" aria-label="Reading the history" className="flex flex-col gap-2"><Skel className="h-3 w-20" /><div className="flex flex-col gap-2 border-l-2 border-ink-700 pl-4">{[0, 1, 2].map((i) => <div key={i} className="flex flex-col gap-2 rounded-xl border border-ink-700 px-3.5 py-3"><div className="flex items-center gap-2.5"><Skel className="h-4 w-40" /><Skel className="h-5 w-12 rounded-full" /><span className="flex-1" /><Skel className="h-3 w-24" /></div><Skel className="h-3 w-1/2" /><Skel className="h-8 w-16 rounded-lg" /></div>)}</div></div>}
        {h && !h.changes.length && <p className="rounded-xl border border-dashed border-ink-600 px-4 py-6 text-center text-sm text-ink-300">Nothing has been changed since this page was added. The next change to one of those settings is listed here, with who made it and what it was before.</p>}
        {days.map(([d, cs]) => <div key={d} className="flex flex-col gap-2">
          <h3 className="text-[12.5px] font-bold text-ink-400">{d}</h3>
          <ol className="flex flex-col gap-2 border-l-2 border-ink-700 pl-4">
            {cs.map((c) => { const [label, tab] = HIST_KEYS[c.key]; return <li key={c.id} className="relative rounded-xl border border-ink-700 px-3.5 py-3">
              <span aria-hidden className="absolute -left-[1.45rem] top-4 h-3 w-3 rounded-full border-[3px] border-brand-400 bg-ink-900" />
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                <b className="text-[14px] text-ink-100">{label}</b>
                <a href={setHref(tab)} className="chip px-2 py-0 text-[11px] hover:border-brand-400">Open</a>
                <span className="ml-auto text-[12px] text-ink-400">{c.who || "Someone"} · {timeOf(c.at)}</span>
              </div>
              <ul className="mt-1.5 flex flex-col gap-0.5 text-[12.5px] text-ink-300">{c.what.map((w, i) => <li key={i} className="break-words">{w}</li>)}</ul>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {newest.has(c.id) && canUndo(c) ? <button type="button" className="btn btn-sm" disabled={busy} onClick={() => undo(c)}>Undo</button>
                  : <span className="hint">{c.priv ? "This part holds a key, so its earlier values are not kept and it can't be undone from here." : c.big ? "Too large to have been kept, so it can't be undone from here." : "Changed again since. Use “Go back in time” to reach this one."}</span>}
              </div>
            </li>; })}
          </ol>
        </div>)}
      </section>
      <section className="card flex flex-col gap-3 p-5 xl:sticky xl:top-6" aria-label="Go back in time">
        <h2 className="text-lg font-extrabold text-ink-100">Go back in time</h2>
        <p className="text-sm text-ink-300">Put every setting listed on this page back to how it was at a moment you pick.</p>
        <label className="flex flex-col gap-1.5"><span className="label">Date and time</span><input type="datetime-local" className="input" value={when} max={localInput(Date.now())} onChange={(e) => setWhen(e.target.value)} /></label>
        <p className="rounded-xl border border-ink-700 px-3 py-2.5 text-[13px] text-ink-300" role="status">{!plan ? "Pick a date and time." : !plan.count ? "Nothing has changed since then." : `${plan.count} change${plan.count === 1 ? "" : "s"} since then, in ${plan.undo.length + plan.blocked.length} part${plan.undo.length + plan.blocked.length === 1 ? "" : "s"} of the settings.${plan.blocked.length ? ` ${plan.blocked.length} can't be put back.` : ""}`}</p>
        <button type="button" className="btn btn-pri" disabled={busy || !plan?.undo.length} onClick={restore}>{busy ? "Working…" : "Put settings back to then"}</button>
        <p className="hint">You are asked before anything changes, and the restore is listed here so it can be undone. The last 80 changes are kept.</p>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ All settings: one dense list */

/** A line of the find index (Workspace's SET_INDEX): the section, the setting's title, other words for it, the word that finds its card. */
export type SetRow = [tab: string, title: string, words: string, find?: string];
/** Asks the find box to open a setting: its section, with the cards that aren't about it put away. */
export const openSetting = (tab: string, find: string) => dispatchEvent(new CustomEvent("settings:find", { detail: { tab, find } }));
/** Which recorded part (lib/history.ts) a listed setting belongs to, for its "Changed" column. */
const HIST_OF: Record<string, string> = { "customize|Studio name & logo": "brand", "pdefs|“Powered by” badge": "badge", "pdefs|Site Studio Menu": "menus", "pdefs|Project defaults": "pdefs", "ai|AI engine": "ai", "general|Dashboard numbers": "dash" };

/** Settings → All settings. Every setting in one list: where it lives, how it stands where the Studio knows, and when it last
 *  changed where History records it. Filter by typing or by group; move with the arrow keys (or J and K), Enter opens. */
export function SettingsAll({ tabs, rows, index, studio, load }: { tabs: [string, string][]; rows: SetRow[]; index: StudioIndex; studio?: Studio; load?: () => Promise<History> }) {
  const st = useUpdateStatus(), b = useBrand();
  const [q, setQ] = useState(""), [group, setGroup] = useState("all"), [at, setAt] = useState(0), [hist, setHist] = useState<History | null>(null);
  useEffect(() => { (load ? load() : studio ? studio.loadHistory() : Promise.resolve(null)).then(setHist).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const label = (k: string) => tabs.find((t) => t[0] === k)?.[1] || "";
  const groups = groupTabs(tabs).filter(([n]) => n);
  const groupOf = (k: string) => groups.find(([, ts]) => ts.some((t) => t[0] === k))?.[0] || "";
  const pub = index.projects.filter((p) => p.publish || p.host).length, pend = st.dbs.filter((d) => d.state === "pending").length;
  const layout = UI_LAYOUTS.find(([k]) => k === (b.layout || "classic"))?.[1] || "Classic";
  /** How a setting stands, where the Studio knows without asking anything; "" where it doesn't. */
  const now = (tab: string, title: string): [string, "" | "ok" | "warn"] => {
    if (tab === "customize" && title.startsWith("Studio name")) return [`${b.name} · ${layout} · ${b.mode === "light" ? "Light" : "Dark"}`, ""];
    if (tab === "ai" && title === "AI engine") return [ENGINES[index.ai?.engine || "cloudflare"] || "", ""];
    if (tab === "hostings" && title.startsWith("Sites")) return [pub ? `${pub} published` : "None published", ""];
    if (tab === "update" && title === "Studio updates") return st.studio === "pending" ? ["Update waiting", "warn"] : st.studio === "current" ? ["Up to date", "ok"] : ["", ""];
    if (tab === "update" && title === "Update everything") return pend ? [`${pend} database${pend === 1 ? "" : "s"} behind`, "warn"] : st.dbs.length ? ["Databases up to date", "ok"] : ["", ""];
    if (tab === "pdefs" && title.includes("badge")) return [index.badge ? "Set" : "Standard", ""];
    return ["", ""];
  };
  const changed = (tab: string, title: string) => { const key = HIST_OF[tab + "|" + title]; const c = key ? hist?.changes.find((x) => x.key === key) : undefined; return c ? { at: c.at, who: c.who } : null; };
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  // in the menu's order, a section's settings together
  const order = groupTabs(tabs).flatMap(([, ts]) => ts.map((t) => t[0]));
  const mine = rows.filter(([t]) => label(t)).map((r, i) => [r, i] as const).sort((a, b) => order.indexOf(a[0][0]) - order.indexOf(b[0][0]) || a[1] - b[1]).map(([r]) => r);
  const list = mine.filter(([t, title, extra]) => (group === "all" || (group === "changed" ? !!changed(t, title) : groupOf(t) === group)) && words.every((w) => `${title} ${extra} ${label(t)}`.toLowerCase().includes(w)));
  const cur = Math.min(at, Math.max(0, list.length - 1)), sel = list[cur];
  const open = (r: SetRow) => openSetting(r[0], r[3] || r[1]);
  const onKey = (e: React.KeyboardEvent) => {
    const typing = (e.target as HTMLElement).tagName === "INPUT";
    if (e.key === "ArrowDown" || (!typing && e.key.toLowerCase() === "j")) { e.preventDefault(); setAt(Math.min(list.length - 1, cur + 1)); }
    else if (e.key === "ArrowUp" || (!typing && e.key.toLowerCase() === "k")) { e.preventDefault(); setAt(Math.max(0, cur - 1)); }
    else if (e.key === "Enter" && sel) { e.preventDefault(); open(sel); }
  };
  const when = (t: number) => `${dayOf(t)}, ${timeOf(t)}`;
  const chips: [string, string, number][] = [["all", "All", mine.length], ...groups.map(([n]) => [n, n, mine.filter(([t]) => groupOf(t) === n).length] as [string, string, number]), ...(hist ? [["changed", "Changed lately", mine.filter(([t, title]) => !!changed(t, title)).length] as [string, string, number]] : [])];
  let lastSec = "";
  return (
    <div className="card flex min-w-0 flex-col overflow-hidden p-0" data-settings-all onKeyDown={onKey}>
      <div className="flex flex-wrap items-center gap-2 border-b border-ink-700 px-4 py-3">
        <h2 className="mr-1 text-[15px] font-extrabold text-ink-100">All settings <span className="font-normal text-ink-400">{list.length}</span></h2>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Show">{chips.map(([k, l, n]) => <button key={k} type="button" role="radio" aria-checked={group === k} onClick={() => { setGroup(k); setAt(0); }} className={`rounded-lg border px-2.5 py-1 text-[12px] font-semibold ${group === k ? "border-brand-400 bg-brand-500/15 text-ink-100" : "border-ink-600 text-ink-300 hover:bg-ink-800"}`}>{l} <span className="font-normal text-ink-400">{n}</span></button>)}</div>
        <input type="text" inputMode="search" autoComplete="off" aria-label="Filter the list" placeholder="Filter" className="input ml-auto w-full py-1.5 text-sm sm:w-48" value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} />
      </div>
      <div className="grid min-w-0 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0" role="listbox" aria-label="Settings" tabIndex={0}>
          <div aria-hidden className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1.2fr)_7.5rem] gap-3 border-b border-ink-700 px-4 py-1.5 text-[11px] font-bold text-ink-400 sm:grid"><span>Setting</span><span>Now</span><span className="text-right">Changed</span></div>
          {list.map((r, i) => { const [t, title] = r, [val, tone] = now(t, title), ch = changed(t, title), head = t !== lastSec; lastSec = t;
            return <div key={t + title} role="presentation">
              {head && <div className="flex items-center gap-2 border-b border-ink-800 bg-ink-950/40 px-4 py-1.5 text-[11.5px] font-bold text-ink-300"><SetChip k={t} size={18} />{label(t)}</div>}
              <div role="option" aria-selected={i === cur} ref={i === cur && at ? (el) => el?.scrollIntoView({ block: "nearest" }) : undefined} onClick={() => setAt(i)} onDoubleClick={() => open(r)}
                className={`grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-b border-ink-800 px-4 py-2 text-[13px] sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1.2fr)_7.5rem] ${i === cur ? "bg-brand-500/15 shadow-[inset_2px_0_0_rgb(var(--brand-400,128_153_255))]" : "hover:bg-ink-800/60"}`}>
                <span className="truncate font-semibold text-ink-100">{title}</span>
                <span className={`hidden truncate font-mono text-[11.5px] sm:block ${tone === "warn" ? "text-amber-300" : tone === "ok" ? "text-emerald-300" : "text-ink-300"}`}>{val || "—"}</span>
                <span className="hidden truncate text-right text-[11.5px] text-ink-400 sm:block">{ch ? dayOf(ch.at) : ""}</span>
                <button type="button" className="text-[12px] font-semibold text-brand-300 underline sm:hidden" onClick={(e) => { e.stopPropagation(); open(r); }}>Open</button>
              </div></div>; })}
          {!list.length && <p className="px-4 py-8 text-center text-sm text-ink-300">No setting is listed under that. Clear the filter, or choose All.</p>}
        </div>
        <aside className="hidden border-l border-ink-700 bg-ink-950/30 lg:block" aria-label="The chosen setting"><div className="sticky top-4 flex flex-col gap-3 p-4">
          {sel ? <>
            <span className="flex items-center gap-2 text-[12px] font-bold text-ink-300"><SetChip k={sel[0]} size={20} />{label(sel[0])}</span>
            <h3 className="text-lg font-extrabold leading-tight text-ink-100">{sel[1]}</h3>
            <dl className="flex flex-col divide-y divide-ink-700 text-[13px]">
              <div className="flex gap-3 py-2"><dt className="w-20 shrink-0 text-ink-400">Now</dt><dd className="min-w-0 break-words text-ink-100">{now(sel[0], sel[1])[0] || "Shown in its section"}</dd></div>
              <div className="flex gap-3 py-2"><dt className="w-20 shrink-0 text-ink-400">Changed</dt><dd className="min-w-0 text-ink-100">{(() => { const c = changed(sel[0], sel[1]); return c ? `${when(c.at)}${c.who ? " · " + c.who : ""}` : HIST_OF[sel[0] + "|" + sel[1]] ? "Not since History began" : "Not recorded for this setting"; })()}</dd></div>
              <div className="flex gap-3 py-2"><dt className="w-20 shrink-0 text-ink-400">Found by</dt><dd className="min-w-0 break-words text-ink-300">{sel[2].split(/\s+/).slice(0, 9).join(", ")}</dd></div>
            </dl>
            <button type="button" className="btn btn-pri" onClick={() => open(sel)}>Open this setting</button>
            <p className="hint">↑ ↓ or J K to move · Enter to open · double-click a row</p>
          </> : <p className="text-sm text-ink-300">Choose a setting to see where it lives.</p>}
        </div></aside>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Studio map: what depends on what */

/** Where each part sits on the map (a 1000 × 640 canvas; a part is 190 wide). Left: what the Studio leans on. Middle: the
 *  Studio itself. Right: what it produces. */
const MAP_AT: Record<string, [x: number, y: number]> = {
  login: [20, 26], social: [20, 128], ai: [20, 230], hostings: [20, 332], dbm: [20, 434], update: [20, 536],
  customize: [395, 36], studio: [395, 300], roles: [395, 500],
  live: [770, 110], design: [770, 250], themes: [770, 390], pdefs: [770, 520],
};
/** What uses what, and for what. Only links the Studio really has. */
const MAP_LINKS: [from: string, to: string, why: string][] = [
  ["login", "studio", "decides who gets in to the Studio"], ["social", "login", "provides signing in with Google"], ["social", "live", "feeds the Instagram photo walls on sites"],
  ["ai", "studio", "writes and translates in the editors"], ["ai", "design", "reads a visitor's PDF or link and writes their text"],
  ["hostings", "live", "is where each site is published"], ["dbm", "studio", "keeps the Studio's own records"], ["dbm", "live", "keeps the records of sites that have a database"],
  ["update", "studio", "brings the Studio onto the newest build"], ["update", "live", "pushes the newest templates and admin pages to sites"],
  ["customize", "studio", "sets its name, logo, colours and layout"], ["roles", "studio", "decides what each person may do"],
  ["studio", "live", "builds and edits every site"], ["studio", "design", "builds the sites visitors design"], ["themes", "design", "are the looks visitors choose from"], ["pdefs", "live", "is what every new site starts with"],
];
const MAP_FAIL: Record<string, string> = {
  login: "People can't sign in to the Studio.", social: "Instagram photo walls stop refreshing, and signing in with Google stops.", ai: "Writing, translating and DIY Studio's reading of a PDF or link stop. Nothing else is affected.",
  hostings: "Sites can't be published or updated. Sites already live stay up.", dbm: "The Studio, and sites that keep records there, can't save or read them.",
};

/** Settings → Studio map. The Studio in the middle, what it leans on to the left, what it produces to the right, and a line
 *  for each real dependency. A part that needs attention is amber, and so are its lines. Choosing a part says what uses it. */
export function SettingsMap({ tabs, index, hosted }: { tabs: [string, string][]; index: StudioIndex; hosted?: boolean }) {
  const st = useUpdateStatus(), b = useBrand();
  const [sel, setSel] = useState("studio");
  const has = (k: string) => k === "studio" || k === "live" || tabs.some((t) => t[0] === k);
  const pub = index.projects.filter((p) => p.publish || p.host).length;
  const pend = st.dbs.filter((d) => d.state === "pending").length, dead = st.dbs.filter((d) => d.state === "unreachable").length;
  const name = (k: string) => k === "studio" ? b.name : k === "live" ? "Live sites" : tabs.find((t) => t[0] === k)?.[1] || k;
  const sub = (k: string): string => k === "studio" ? "This Studio" : k === "live" ? (pub ? `${pub} published` : "None published yet") : k === "ai" ? ENGINES[index.ai?.engine || "cloudflare"] || "" : k === "dbm" ? (dead ? `${dead} not answering` : pend || st.db === "pending" ? "On an older build" : st.dbs.length || st.db === "current" ? "Up to date" : "") : k === "update" ? (hosted && st.studio === "pending" ? "Update waiting" : hosted && st.studio === "current" ? "Up to date" : "") : k === "customize" ? (UI_LAYOUTS.find(([x]) => x === (b.layout || "classic"))?.[1] || "Classic") + " · " + (b.mode === "light" ? "Light" : "Dark") : k === "design" && index.designs?.length ? `${index.designs.length} previews made` : "";
  const warn = (k: string) => (k === "dbm" && (dead > 0 || pend > 0 || st.db === "pending")) || (k === "update" && hosted && st.studio === "pending");
  const nodes = Object.keys(MAP_AT).filter(has), links = MAP_LINKS.filter(([a, c]) => has(a) && has(c));
  const W = 1000, H = 640, NW = 210, NH = 64;
  const path = (a: string, c: string) => { const [ax, ay] = MAP_AT[a], [cx, cy] = MAP_AT[c];
    // same column: neighbours join top to bottom; parts further apart go round the outside, clear of what sits between them
    if (ax === cx && Math.abs(ay - cy) > 200) { const x = ax + NW, y1 = ay + NH / 2, y2 = cy + NH / 2; return `M${x} ${y1} C${x + 26} ${y1} ${x + 26} ${y2} ${x} ${y2}`; }
    if (ax === cx) { const x = ax + NW / 2, y1 = ay < cy ? ay + NH : ay, y2 = ay < cy ? cy : cy + NH; return `M${x} ${y1} L${x} ${y2}`; }
    const x1 = ax < cx ? ax + NW : ax, x2 = ax < cx ? cx : cx + NW, y1 = ay + NH / 2, y2 = cy + NH / 2, m = (x1 + x2) / 2; return `M${x1} ${y1} C${m} ${y1} ${m} ${y2} ${x2} ${y2}`; };
  const uses = links.filter(([, c]) => c === sel), usedBy = links.filter(([a]) => a === sel);
  const href = sel === "studio" ? setHref("overview") : sel === "live" ? "#/" : setHref(sel);
  const Words = ({ k }: { k: string }) => { const out = links.filter(([a]) => a === k); return out.length ? <li className="rounded-xl border border-ink-700 px-3.5 py-2.5"><b className="flex items-center gap-2 text-[14px] text-ink-100"><SetChip k={k === "studio" ? "overview" : k} size={20} />{name(k)}{warn(k) && <span className="chip border-amber-400/50 px-1.5 py-0 text-[10.5px] text-amber-200">Needs you</span>}</b><ul className="mt-1 flex flex-col gap-0.5 text-[12.5px] text-ink-300">{out.map(([, c, why]) => <li key={c}>{why} <span className="text-ink-400">→ {name(c)}</span></li>)}</ul></li> : null; };
  return (
    <div className="flex flex-col gap-4" data-settings-map>
      <p className="text-sm text-ink-300">The Studio in the middle, what it leans on to the left and what it produces to the right. A line means one part uses the other; choose a part to see how. Amber means it needs you.</p>
      <div className="hidden gap-4 xl:grid xl:grid-cols-[minmax(0,1fr)_19rem] xl:items-start">
        <div className="card relative overflow-hidden p-0" style={{ aspectRatio: `${W} / ${H}`, backgroundImage: "radial-gradient(rgb(var(--ink-600, 46 58 76) / .55) 1px, transparent 1.3px)", backgroundSize: "22px 22px" }}>
          <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" fill="none">
            {links.map(([a, c]) => { const on = sel === a || sel === c, w = warn(a); return <path key={a + c} d={path(a, c)} vectorEffect="non-scaling-stroke" stroke={w ? "#f59e0b" : on ? "rgb(var(--brand-400, 128 153 255))" : "rgb(var(--ink-500, 74 88 112))"} strokeWidth={on ? 2.2 : 1.4} strokeDasharray={w ? "5 6" : undefined} opacity={on || w ? 1 : 0.7} />; })}
          </svg>
          {nodes.map((k) => { const [x, y] = MAP_AT[k], core = k === "studio"; return <button key={k} type="button" aria-pressed={sel === k} onClick={() => setSel(k)}
            className={`absolute flex items-center gap-2.5 rounded-2xl border px-2.5 text-left shadow-lg transition bg-ink-900 ${core ? "shadow-[inset_0_0_0_999px_rgb(var(--brand-500,91_124_255)/.16)]" : ""} ${sel === k ? "border-brand-400 ring-4 ring-brand-400/20" : warn(k) ? "border-amber-400/70" : "border-ink-600 hover:border-ink-400"}`}
            style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${(NW / W) * 100}%`, height: `${(NH / H) * 100}%` }}>
            {core ? <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-lg border border-ink-600 bg-ink-950 text-sm font-extrabold text-ink-200">{b.logo ? <img src={b.logo} alt="" className="h-full w-full object-cover" /> : (b.name || "S")[0].toUpperCase()}</span> : <SetChip k={k} size={28} />}
            <span className="min-w-0"><b className="block truncate text-[12.5px] text-ink-100">{name(k)}</b><span className={`block truncate text-[11.5px] ${warn(k) ? "text-amber-300" : "text-ink-400"}`}>{sub(k) || " "}</span></span>
          </button>; })}
          <div className="absolute bottom-3 right-4 flex gap-4 text-[11px] text-ink-400"><span><i className="mr-1.5 inline-block h-0.5 w-4 align-middle" style={{ background: "rgb(var(--ink-500, 74 88 112))" }} />Uses</span><span><i className="mr-1.5 inline-block h-0.5 w-4 align-middle" style={{ background: "rgb(var(--brand-400, 128 153 255))" }} />Chosen</span><span><i className="mr-1.5 inline-block h-0.5 w-4 align-middle bg-amber-500" />Needs you</span></div>
        </div>
        <section className="card flex flex-col gap-3 p-5 xl:sticky xl:top-6" aria-label="The chosen part" aria-live="polite">
          <div className="flex items-center gap-2.5"><SetChip k={sel === "studio" ? "overview" : sel} size={32} /><div className="min-w-0"><h2 className="truncate text-lg font-extrabold leading-tight text-ink-100">{name(sel)}</h2><p className={`text-[12.5px] ${warn(sel) ? "text-amber-300" : "text-ink-400"}`}>{sub(sel) || SET_ABOUT[sel] || ""}</p></div></div>
          {SET_ABOUT[sel] && sub(sel) && <p className="text-[13px] text-ink-300">{SET_ABOUT[sel]}.</p>}
          {usedBy.length > 0 && <div><h3 className="text-[12px] font-bold text-ink-400">What it does for others</h3><ul className="mt-1 flex flex-col gap-1 text-[13px] text-ink-200">{usedBy.map(([, c, why]) => <li key={c}><button type="button" className="font-semibold text-brand-300 underline" onClick={() => setSel(c)}>{name(c)}</button>: {why}</li>)}</ul></div>}
          {uses.length > 0 && <div><h3 className="text-[12px] font-bold text-ink-400">What it leans on</h3><ul className="mt-1 flex flex-col gap-1 text-[13px] text-ink-200">{uses.map(([a, , why]) => <li key={a}><button type="button" className="font-semibold text-brand-300 underline" onClick={() => setSel(a)}>{name(a)}</button> {why}</li>)}</ul></div>}
          {MAP_FAIL[sel] && <div><h3 className="text-[12px] font-bold text-ink-400">If this stops working</h3><p className="mt-1 text-[13px] text-ink-200">{MAP_FAIL[sel]}</p></div>}
          <a href={href} className="btn btn-pri mt-1">{sel === "studio" ? "Open Overview" : sel === "live" ? "Open Projects" : `Open ${name(sel)}`}</a>
        </section>
      </div>
      {/* A narrower screen (and anyone who prefers words): the same links as a list. */}
      <ul className="flex flex-col gap-2 xl:hidden" aria-label="What uses what">{nodes.map((k) => <Words key={k} k={k} />)}</ul>
    </div>
  );
}
