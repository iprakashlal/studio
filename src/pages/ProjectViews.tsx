// The Projects page's other layouts (Settings → Customize → Project / DIY view style):
//  - Pro table: dense and sortable, a tab for All and for each website type, pages of 20 (All) or 10 (a type).
//    A coloured left edge tells DIY websites (blue) from Studio projects (turquoise).
//  - Bento: per website type, the most recently edited project large and the next ones as smaller tiles.
import { useMemo, useState, type ReactNode } from "react";
import { TEMPLATES, TEMPLATE_LIST } from "../schema";
import type { ProjectMeta } from "../lib/studio";
import { siteAddress } from "../lib/hosting";
import { timeAgo } from "../lib/util";
import { DiyPill } from "../ui/kit";
import { diyCode } from "../lib/designapi";

/** DIY websites and Studio projects, told apart by the edge of each table row. */
export const DIY_EDGE = "#3b82f6", STUDIO_EDGE = "#2dd4bf";

const STATUS: Record<ProjectMeta["status"], { label: string; cls: string }> = {
  draft: { label: "Draft", cls: "border-ink-500 text-ink-300" },
  exported: { label: "Exported", cls: "border-sky-400/60 text-sky-200" },
  published: { label: "Published", cls: "border-emerald-400/60 text-emerald-200" },
};

/** The live address of a project, when it has one. */
export function liveUrl(p: ProjectMeta): string {
  if (p.host) return siteAddress(p.host);
  if (p.publish) return `https://${p.publish.owner}.github.io/${p.publish.repo === `${p.publish.owner}.github.io` ? "" : p.publish.repo + "/"}`;
  return "";
}
const shortUrl = (u: string) => u.replace(/^https?:\/\//, "").replace(/\/$/, "");

type Mark = (p: ProjectMeta, cls?: string) => ReactNode;
type Quick = (p: ProjectMeta, e: React.MouseEvent) => void;

const StatusChip = ({ s }: { s: ProjectMeta["status"] }) => <span className={`chip gap-1.5 whitespace-nowrap ${STATUS[s].cls}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{STATUS[s].label}</span>;

type Col = "name" | "type" | "status" | "client" | "updated";
const COLS: [Col, string, string][] = [["name", "Project", ""], ["type", "Website type", "w-[10rem]"], ["status", "Status", "w-[8rem]"], ["client", "Client", "w-[8.5rem]"], ["updated", "Edited", "w-[6.5rem]"]];
// The table always fits its box, with no sideways scroll (index.css, .rows-fit): as the box narrows the Client, Website
// type, Edited and Status columns leave in that order, and a row's buttons wrap onto a second line.
const RF: Record<string, string> = { client: "rf-h1", type: "rf-h2", updated: "rf-h3", status: "rf-h4" };
/** DIY content waiting to be looked at: the row's edge pulses yellow, as the card's top bar does. */
export const PENDING_EDGE = "#facc15";

export function ProTable({ list, only, mark, onQuick, extra, pending, onDelete, onDeleteOne }: { list: ProjectMeta[]; only?: string; mark: Mark; onQuick: Quick;
  /** A row's dustbin, after Open: deletes that project (with its live site, asking for its name to be typed). */ onDeleteOne?: (p: ProjectMeta) => void;
  /** Delete the selected projects. With it, a click on a row's empty space selects the row (again: clears it). */ onDelete?: (ps: ProjectMeta[]) => void;
  /** Buttons before Quick Setup (the payment pill and Client details). */ extra?: (p: ProjectMeta) => ReactNode;
  /** DIY content sent and waiting: the edge pulses yellow. */ pending?: (p: ProjectMeta) => boolean }) {
  const [tab, setTab] = useState(only || ""), [page, setPage] = useState(0);
  const [sort, setSort] = useState<{ c: Col; up: boolean }>({ c: "updated", up: false });
  const types = TEMPLATE_LIST.filter((t) => list.some((p) => p.template === t.id));
  const cur = only || (types.some((t) => t.id === tab) ? tab : "");
  const size = cur ? 10 : 20;
  const rows = useMemo(() => {
    const key = (p: ProjectMeta): string => sort.c === "name" ? p.name.toLowerCase() : sort.c === "type" ? (TEMPLATES[p.template]?.name || p.template) : sort.c === "status" ? String(["draft", "exported", "published"].indexOf(p.status)) : sort.c === "client" ? p.client.trim().toLowerCase() || "￿" : p.updatedAt;
    const l = list.filter((p) => !cur || p.template === cur);
    return [...l].sort((a, b) => { const x = key(a), y = key(b); const r = x < y ? -1 : x > y ? 1 : 0; return sort.up ? r : -r; });
  }, [list, cur, sort]);
  const pages = Math.max(1, Math.ceil(rows.length / size)), at = Math.min(page, pages - 1), shown = rows.slice(at * size, at * size + size);
  const go = (t: string) => { setTab(t); setPage(0); };
  // Selected rows (only those still in the list count, so a deleted project drops out by itself).
  const [sel, setSel] = useState<Set<string>>(new Set());
  const picked = list.filter((p) => sel.has(p.id));
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  /** A click on the row itself, not on a link, button or field in it. */
  const rowClick = (e: React.MouseEvent | React.KeyboardEvent, id: string) => { if (!onDelete || (e.target as HTMLElement).closest("a,button,input,select,textarea,label,summary")) return; toggle(id); };
  const by = (c: Col) => { setSort((s) => (s.c === c ? { c, up: !s.up } : { c, up: c === "name" || c === "type" || c === "client" })); setPage(0); };

  return (
    <section className="flex flex-col gap-3" aria-label="Projects table">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {!only && <div className="flex flex-wrap gap-1 rounded-2xl border border-ink-700 bg-ink-900 p-1" role="tablist" aria-label="Website type">
          {[["", "All", list.length] as const, ...types.map((t) => [t.id, t.name, list.filter((p) => p.template === t.id).length] as const)].map(([id, l, n]) => (
            <button key={id} type="button" role="tab" aria-selected={cur === id} onClick={() => go(id)} className={`rounded-full px-3 py-1.5 text-[13px] font-semibold transition ${cur === id ? "bg-ink-100 text-ink-950" : "text-ink-400 hover:text-ink-100"}`}>{l} <span className="tabular-nums opacity-60">{n}</span></button>
          ))}
        </div>}
        {picked.length > 0 && onDelete && <div className="flex items-center gap-2" role="group" aria-label="Selected projects">
          <button type="button" className="inline-flex h-9 items-center rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 text-[13px] font-semibold text-rose-200 transition hover:bg-rose-500/25" onClick={() => onDelete(picked)}>Delete {picked.length === 1 ? "1 project" : `${picked.length} projects`}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSel(new Set())}>Clear</button>
        </div>}
        <div className="ml-auto flex items-center gap-4 text-[12.5px] text-ink-400" aria-label="Row colours">
          <span className="flex items-center gap-1.5"><span className="h-3.5 w-1 rounded-full" style={{ background: DIY_EDGE }} />DIY website</span>
          <span className="flex items-center gap-1.5"><span className="h-3.5 w-1 rounded-full" style={{ background: STUDIO_EDGE }} />Studio project</span>
          {list.some((p) => pending?.(p)) && <span className="flex items-center gap-1.5"><span className="diy-pulse h-3.5 w-1 rounded-full" style={{ background: PENDING_EDGE }} />Content waiting</span>}
        </div>
      </div>
      <div className="rows-fit rounded-2xl border border-ink-700 bg-ink-900">
        <table className="w-full border-collapse text-left text-[13.5px]">
          <thead>
            <tr className="border-b border-ink-700 text-[11.5px] font-bold uppercase tracking-wider text-ink-400">
              <th className="w-1 p-0" aria-hidden />
              {COLS.map(([c, l, w]) => (
                <th key={c} className={`px-3 py-2.5 font-bold ${w} ${RF[c] || ""}`} aria-sort={sort.c === c ? (sort.up ? "ascending" : "descending") : "none"}>
                  <button type="button" onClick={() => by(c)} className={`inline-flex items-center gap-1 uppercase tracking-wider hover:text-ink-100 ${sort.c === c ? "text-ink-100" : ""}`}>{l}<span aria-hidden className="text-[10px]">{sort.c === c ? (sort.up ? "▲" : "▼") : "↕"}</span></button>
                </th>
              ))}
              <th className="rf-act px-3 py-2.5 text-right font-bold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => { const t = TEMPLATES[p.template], url = liveUrl(p), wait = !!pending?.(p); return (
              <tr key={p.id} aria-selected={onDelete ? sel.has(p.id) : undefined} onClick={(e) => rowClick(e, p.id)}
                className={`border-b border-ink-800 last:border-0 ${sel.has(p.id) ? "bg-ink-700 hover:bg-ink-700" : "hover:bg-ink-800/60"} ${onDelete ? "cursor-pointer select-none" : ""}`}>
                <td className="relative w-1 p-0" title={wait ? "The customer sent content: see Client details" : p.diy ? "DIY website" : "Studio project"}>
                  <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${wait ? "diy-pulse" : ""}`} style={{ background: wait ? PENDING_EDGE : p.diy ? DIY_EDGE : STUDIO_EDGE }} />
                  <span className="sr-only">{p.diy ? "DIY website" : "Studio project"}{wait ? ", content waiting" : ""}</span>
                </td>
                <td className="px-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="group/dp relative flex-none">
                      {mark(p, "h-9 w-9 rounded-xl")}
                      {url && <a href={url} target="_blank" rel="noopener" aria-label={`Open ${p.name}'s live site`} title="Live site" className="absolute inset-0 grid place-items-center rounded-xl bg-ink-950/75 text-emerald-300 opacity-0 transition focus-visible:opacity-100 group-hover/dp:opacity-100">
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9s1.3-6.4 3.8-9Z" /></svg>
                      </a>}
                    </span>
                    <div className="min-w-0">
                      <a href={`#/p/${p.id}`} className="flex min-w-0 items-center gap-2 font-bold text-ink-100 hover:underline"><span className="truncate">{p.name}</span>{p.diy && <DiyPill code={diyCode(p.diy.num)} />}</a>
                      <span className="block truncate text-[12px] text-ink-400">{url ? shortUrl(url) : "Not online yet"}</span>
                    </div>
                  </div>
                </td>
                <td className={`truncate px-3 py-2.5 text-ink-200 ${RF.type}`}>{t?.name || p.template}</td>
                <td className={`px-3 py-2.5 ${RF.status}`}><StatusChip s={p.status} /></td>
                <td className={`truncate px-3 py-2.5 text-ink-200 ${RF.client}`}>{p.client.trim() || <span className="text-ink-500">—</span>}</td>
                <td className={`whitespace-nowrap px-3 py-2.5 tabular-nums text-ink-300 ${RF.updated}`} title={new Date(p.updatedAt).toLocaleString()}>{timeAgo(p.updatedAt)}</td>
                <td className="px-3 py-2.5">
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {extra?.(p)}
                    <button type="button" className="btn btn-sm" onClick={(e) => onQuick(p, e)}>Quick Setup</button>
                    <a className="btn btn-pri btn-sm" href={`#/p/${p.id}`}>Open</a>
                    {onDeleteOne && <button type="button" className="btn btn-sm px-2 text-rose-400 hover:border-rose-400/60 hover:bg-rose-500/10 hover:text-rose-300" aria-label={`Delete ${p.name}`} title="Delete" onClick={() => onDeleteOne(p)}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 6h18" /><path d="M8 6V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V6" /><path d="M5.5 6l1 13.2A2 2 0 0 0 8.5 21h7a2 2 0 0 0 2-1.8L18.5 6" /><path d="M10 10.5v6M14 10.5v6" /></svg>
                    </button>}
                  </div>
                </td>
              </tr>
            ); })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-400">
        <span className="tabular-nums">{rows.length ? `${at * size + 1}–${Math.min(rows.length, at * size + size)} of ${rows.length}` : "No projects"}</span>
        {pages > 1 && <div className="ml-auto flex items-center gap-1.5">
          <button type="button" className="btn btn-sm" disabled={at === 0} onClick={() => setPage(at - 1)}>‹ Previous</button>
          <span className="px-1 tabular-nums">Page {at + 1} of {pages}</span>
          <button type="button" className="btn btn-sm" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>Next ›</button>
        </div>}
      </div>
    </section>
  );
}

/** One website type as a bento grid: the newest edit large, the next ones as tiles. `all`: every project, else the first five. */
export function BentoGroup({ items, all, mark, onQuick, acc }: { items: ProjectMeta[]; all?: boolean; mark: Mark; onQuick: Quick; acc: (p: ProjectMeta) => string }) {
  const [head, ...rest] = items, tiles = all ? rest : rest.slice(0, 4);
  if (!head) return null;
  const hc = acc(head), hu = liveUrl(head), hl = head.exports[0];
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:auto-rows-[minmax(150px,auto)]">
      <article className="card relative flex flex-col gap-4 overflow-hidden rounded-3xl p-6 sm:col-span-2 lg:row-span-2" style={{ background: `linear-gradient(140deg, ${hc}33, transparent 60%)` }}>
        <div className="flex items-center gap-2 text-[11.5px] font-bold uppercase tracking-widest text-ink-400"><span>Latest edit</span><span className="ml-auto"><StatusChip s={head.status} /></span></div>
        <div className="flex items-center gap-4">
          {mark(head, "h-16 w-16 rounded-2xl text-xl")}
          <div className="min-w-0">
            <a href={`#/p/${head.id}`} className="after:absolute after:inset-0"><h3 className="flex min-w-0 items-center gap-2 font-display text-2xl font-extrabold leading-tight"><span className="truncate">{head.name}</span>{head.diy && <DiyPill code={diyCode(head.diy.num)} />}</h3></a>
            <p className="mt-0.5 truncate text-[13px] text-ink-400">{TEMPLATES[head.template]?.name}{head.client.trim() ? ` · ${head.client.trim()}` : ""}</p>
          </div>
        </div>
        <dl className="grid grid-cols-3 gap-3 text-[12.5px]">
          <div className="rounded-xl border border-ink-700 bg-ink-900/60 p-3"><dt className="text-ink-400">Edited</dt><dd className="mt-0.5 font-bold text-ink-100">{timeAgo(head.updatedAt)}</dd></div>
          <div className="rounded-xl border border-ink-700 bg-ink-900/60 p-3"><dt className="text-ink-400">Last export</dt><dd className="mt-0.5 font-bold text-ink-100">{hl ? timeAgo(hl.at) : "Not yet"}</dd></div>
          <div className="min-w-0 rounded-xl border border-ink-700 bg-ink-900/60 p-3"><dt className="text-ink-400">Online at</dt><dd className="mt-0.5 truncate font-bold text-ink-100">{hu ? shortUrl(hu) : "Not yet"}</dd></div>
        </dl>
        <div className="relative z-10 mt-auto flex flex-wrap gap-2">
          <a className="btn btn-pri btn-sm" href={`#/p/${head.id}`}>Open</a>
          <button type="button" className="btn btn-sm" onClick={(e) => onQuick(head, e)}>Quick Setup</button>
          {hu && <a className="btn btn-sm" href={hu} target="_blank" rel="noopener">Live site ↗</a>}
        </div>
      </article>
      {tiles.map((p) => { const u = liveUrl(p); return (
        <article key={p.id} className="card relative flex flex-col gap-3 overflow-hidden rounded-3xl p-4">
          <div className="flex items-start gap-3">
            {mark(p, "h-10 w-10 rounded-xl")}
            <div className="min-w-0 flex-1">
              <a href={`#/p/${p.id}`} className="after:absolute after:inset-0"><h3 className="flex min-w-0 items-center gap-1.5 font-bold leading-snug text-ink-100"><span className="truncate">{p.name}</span>{p.diy && <DiyPill />}</h3></a>
              <p className="truncate text-[12px] text-ink-400">{u ? shortUrl(u) : p.client.trim() || TEMPLATES[p.template]?.name}</p>
            </div>
          </div>
          <div className="mt-auto flex items-center gap-2 text-[12px] text-ink-400"><StatusChip s={p.status} /><span className="ml-auto whitespace-nowrap">{timeAgo(p.updatedAt)}</span></div>
        </article>
      ); })}
    </div>
  );
}

/* A Pro table for other lists (DIY Submissions, Design previews): the same look as the projects table, with sortable
   columns, an edge colour per row, the row's buttons at the right, and an optional details line that opens under a row. */
/** Which columns leave first as the box narrows: the last ones, the first column never. */
const rfCol = (i: number, n: number) => (i === 0 ? "" : ["rf-h1", "rf-h2", "rf-h3", "rf-h4"][Math.min(n - 1 - i, 3)]);
export type ProCol<T> = { key: string; label: string; w?: string; sort?: (r: T) => string | number; cell: (r: T) => ReactNode };
export function ProList<T>({ rows, cols, rowKey, edge, actions, details, per = 20, label, legend, sortBy }: {
  rows: T[]; cols: ProCol<T>[]; rowKey: (r: T) => string; label: string;
  /** The row's left edge: its colour, pulsing while it needs looking at, and what it means (read aloud). */ edge: (r: T) => { color: string; pulse?: boolean; title: string };
  actions: (r: T) => ReactNode; details?: (r: T) => ReactNode; per?: number;
  legend?: { color: string; label: string; pulse?: boolean }[]; /** The column sorted first, newest or largest first. */ sortBy?: string;
}) {
  const [page, setPage] = useState(0), [sort, setSort] = useState<{ c: string; up: boolean }>({ c: sortBy || cols.find((c) => c.sort)?.key || "", up: false });
  const [open, setOpen] = useState<string>("");
  const sorted = useMemo(() => { const c = cols.find((x) => x.key === sort.c); if (!c?.sort) return rows; const f = c.sort; return [...rows].sort((a, b) => { const x = f(a), y = f(b); const r = x < y ? -1 : x > y ? 1 : 0; return sort.up ? r : -r; }); }, [rows, sort, cols]);
  const pages = Math.max(1, Math.ceil(sorted.length / per)), at = Math.min(page, pages - 1), shown = sorted.slice(at * per, at * per + per);
  const by = (c: string) => { setSort((s) => (s.c === c ? { c, up: !s.up } : { c, up: false })); setPage(0); };
  return (
    <section className="flex flex-col gap-3" aria-label={label}>
      {legend && <div className="flex flex-wrap justify-end gap-4 text-[12.5px] text-ink-400" aria-label="Row colours">{legend.map((l) => <span key={l.label} className="flex items-center gap-1.5"><span className={`h-3.5 w-1 rounded-full ${l.pulse ? "diy-pulse" : ""}`} style={{ background: l.color }} />{l.label}</span>)}</div>}
      <div className="rows-fit rounded-2xl border border-ink-700 bg-ink-900">
        <table className="w-full border-collapse text-left text-[13.5px]">
          <thead>
            <tr className="border-b border-ink-700 text-[11.5px] font-bold uppercase tracking-wider text-ink-400">
              <th className="w-1 p-0" aria-hidden />
              {cols.map((c, ci) => <th key={c.key} className={`px-3 py-2.5 font-bold ${c.w || ""} ${rfCol(ci, cols.length)}`} aria-sort={sort.c === c.key ? (sort.up ? "ascending" : "descending") : undefined}>
                {c.sort ? <button type="button" onClick={() => by(c.key)} className={`inline-flex items-center gap-1 uppercase tracking-wider hover:text-ink-100 ${sort.c === c.key ? "text-ink-100" : ""}`}>{c.label}<span aria-hidden className="text-[10px]">{sort.c === c.key ? (sort.up ? "▲" : "▼") : "↕"}</span></button> : c.label}
              </th>)}
              <th className="rf-act px-3 py-2.5 text-right font-bold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => { const k = rowKey(r), e = edge(r), more = details?.(r), isOpen = open === k; return [
              <tr key={k} className={`group border-b border-ink-800 hover:bg-ink-800/60 ${isOpen ? "bg-ink-800/40" : ""}`}>
                <td className="relative w-1 p-0" title={e.title}><span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${e.pulse ? "diy-pulse" : ""}`} style={{ background: e.color }} /><span className="sr-only">{e.title}</span></td>
                {cols.map((c, ci) => <td key={c.key} className={`overflow-hidden break-words px-3 py-2.5 align-middle ${rfCol(ci, cols.length)}`}>{c.cell(r)}</td>)}
                <td className="px-3 py-2.5"><div className="flex flex-wrap items-center justify-end gap-1.5">
                  {more && <button type="button" className="btn btn-ghost btn-sm w-[6.25rem] px-2" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? "" : k)}>{isOpen ? "Less ▴" : "Details ▾"}</button>}
                  {actions(r)}
                </div></td>
              </tr>,
              isOpen && more ? <tr key={k + ":d"} className="border-b border-ink-800 bg-ink-950/40"><td className="w-1 p-0" /><td colSpan={cols.length + 1} className="px-3 py-3 text-[13px] text-ink-300">{more}</td></tr> : null,
            ]; })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-400">
        <span className="tabular-nums">{sorted.length ? `${at * per + 1}–${Math.min(sorted.length, at * per + per)} of ${sorted.length}` : "Nothing here"}</span>
        {pages > 1 && <div className="ml-auto flex items-center gap-1.5">
          <button type="button" className="btn btn-sm" disabled={at === 0} onClick={() => setPage(at - 1)}>‹ Previous</button>
          <span className="px-1 tabular-nums">Page {at + 1} of {pages}</span>
          <button type="button" className="btn btn-sm" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>Next ›</button>
        </div>}
      </div>
    </section>
  );
}
