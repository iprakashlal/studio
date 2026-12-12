// Site admin tabs: a strip of tabs across the top of the Studio, like files open in an editor. The Studio is the first
// tab; each project's site admin opened gets one. Going to another tab leaves the project as it is (its unsaved edits,
// section and scroll are kept, see src/lib/sitetabs.ts), so a Studio task or another project never costs the edit.
// Shown only while a project is open in a tab; without one the Studio looks as it always did.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { siteTabs, useSiteTabs, TAB_LIMIT, type TabSnap } from "../lib/sitetabs";
import { TEMPLATES } from "../schema";
import type { StudioIndex, ProjectMeta } from "../lib/studio";
import { Modal, useConfirm, useToast } from "./kit";

const BAR = 38;
/** Each website type's dot (the tab and its card name the type too, so the colour is never the only sign). */
const DOT: Record<string, string> = { business: "bg-brand-400", store: "bg-emerald-400", restaurant: "bg-rose-400", events: "bg-violet-400", portfolio: "bg-sky-400" };
const dotOf = (p?: ProjectMeta) => DOT[p?.template || ""] || "bg-ink-400";
const editable = (el: Element | null) => !!el && (/^(input|textarea|select)$/i.test(el.tagName) || (el as HTMLElement).isContentEditable);
const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

function useHashNow() {
  const [h, setH] = useState(location.hash);
  useEffect(() => { const on = () => setH(location.hash); addEventListener("hashchange", on); return () => removeEventListener("hashchange", on); }, []);
  return h;
}

function House({ className = "" }: { className?: string }) {
  return <svg aria-hidden viewBox="0 0 16 16" className={`h-4 w-4 flex-none ${className}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d="M2.5 7.2 8 2.5l5.5 4.7V13a.5.5 0 0 1-.5.5H9.6V10H6.4v3.5H3a.5.5 0 0 1-.5-.5z" /></svg>;
}

export function SiteTabs({ index }: { index: StudioIndex | null }) {
  const st = useSiteTabs(), hash = useHashNow(), toast = useToast(), confirm = useConfirm();
  const route = hash.replace(/^#\/?/, ""), active = route.startsWith("p/") ? route.slice(2) : null;
  const byId = useMemo(() => new Map((index?.projects || []).map((p) => [p.id, p])), [index]);
  const on = st.ready && st.tabs.length > 0;

  // The page leaves room for the strip (the editor's height, the Studio's menu and page tops read --tabs-h).
  useLayoutEffect(() => {
    document.documentElement.style.setProperty("--tabs-h", on ? `calc(${BAR}px + env(safe-area-inset-top, 0px))` : "0px");
    return () => { document.documentElement.style.setProperty("--tabs-h", "0px"); };
  }, [on]);
  // The last Studio screen, for the Studio tab.
  useEffect(() => { if (!active) siteTabs.studioAt(hash || "#/"); }, [hash, active]);
  // Projects that were deleted lose their tabs.
  useEffect(() => { if (st.ready && index) siteTabs.prune(new Set(index.projects.map((p) => p.id))); }, [st.ready, index]);
  // Opening a project opens its tab; past the limit, the longest-unused tab with nothing unsaved makes room.
  useEffect(() => {
    if (!st.ready || !active || !byId.has(active)) return;
    if (!siteTabs.isOpen(active) && st.tabs.length >= TAB_LIMIT) {
      const spare = [...st.tabs].filter((id) => !st.dirty[id] && !st.busy[id]).sort((a, b) => (st.used[a] || 0) - (st.used[b] || 0))[0];
      if (!spare) { toast(`${TAB_LIMIT} site admins are open, each with unsaved edits. Save or close one, then open this project again.`, "bad"); location.hash = siteTabs.get().studioHash; return; }
      toast(`Closed “${byId.get(spare)?.name || "a project"}” to make room (it had nothing unsaved). Up to ${TAB_LIMIT} site admins stay open.`);
      siteTabs.close(spare);
    }
    siteTabs.open(active);
  }, [st.ready, active, byId]);

  // Closing: a tab with unsaved edits asks first.
  const [asking, setAsking] = useState<string | null>(null);
  const goStudio = () => { location.hash = siteTabs.get().studioHash || "#/"; };
  const shut = (id: string) => { const was = active === id; siteTabs.close(id); if (was) goStudio(); };
  const close = (id: string) => { if (siteTabs.get().busy[id]) { toast(`“${byId.get(id)?.name || "This project"}” is still publishing. Its tab can be closed when it is done.`); return; } if (siteTabs.get().dirty[id]) setAsking(id); else shut(id); };
  const closeMany = async (ids: string[]) => {
    ids = ids.filter((id) => !siteTabs.get().busy[id]); if (!ids.length) return;
    const unsaved = ids.filter((id) => siteTabs.get().dirty[id]);
    if (unsaved.length && !(await confirm(`Close ${ids.length} tab${ids.length === 1 ? "" : "s"}?`, `${unsaved.map((id) => byId.get(id)?.name || "A project").join(", ")} ${unsaved.length === 1 ? "has" : "have"} unsaved edits, which will be lost.`, "Close them", true))) return;
    ids.forEach(shut);
  };

  // Keyboard: Alt+1 the Studio, Alt+2… the tabs in order, Alt+W closes the tab on screen (not while typing).
  useEffect(() => {
    if (!on) return;
    const k = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || editable(document.activeElement)) return;
      const n = /^Digit([1-9])$/.exec(e.code)?.[1];
      if (n === "1") { e.preventDefault(); goStudio(); }
      else if (n) { const id = siteTabs.get().tabs[+n - 2]; if (id) { e.preventDefault(); location.hash = "#/p/" + id; } }
      else if (e.code === "KeyW" && active) { e.preventDefault(); close(active); }
    };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [on, active]);

  // How many tabs fit; the rest (never the one on screen) wait under "+N more".
  const strip = useRef<HTMLDivElement>(null), [fit, setFit] = useState(TAB_LIMIT);
  useLayoutEffect(() => {
    const el = strip.current; if (!el) return;
    const ro = new ResizeObserver(() => setFit(Math.max(1, Math.floor((el.clientWidth - 220) / 150))));
    ro.observe(el); return () => ro.disconnect();
  }, [on]);
  const tabs = st.tabs.filter((id) => byId.has(id));
  let shown = tabs.slice(0, fit);
  if (active && tabs.includes(active) && !shown.includes(active)) shown = [...shown.slice(0, Math.max(0, fit - 1)), active];
  const hidden = tabs.filter((id) => !shown.includes(id));

  const [card, setCard] = useState<{ id: string; x: number; y: number } | null>(null), hoverT = useRef<number>(0);
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [more, setMore] = useState(false), [sheet, setSheet] = useState(false);
  const [drag, setDrag] = useState<string | null>(null);
  useEffect(() => { setMenu(null); setMore(false); setSheet(false); setCard(null); }, [hash]);
  useEffect(() => {
    if (!menu && !more && !sheet) return;
    const out = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest?.("[data-tabs-pop]")) { setMenu(null); setMore(false); setSheet(false); } };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setMenu(null); setMore(false); setSheet(false); } };
    addEventListener("mousedown", out); addEventListener("keydown", esc);
    return () => { removeEventListener("mousedown", out); removeEventListener("keydown", esc); };
  }, [menu, more, sheet]);

  if (!on) return null;
  const nameOf = (id: string) => byId.get(id)?.name || "Project";
  const status = (id: string): { text: string; warn: boolean } => {
    const snap = st.snaps[id], dirty = !!st.dirty[id];
    if (st.busy[id]) return { text: "Publishing… you can keep working in other tabs", warn: false };
    if (st.done[id] && id !== active) return { text: "Finished: open it to see how it went", warn: false };
    if (id === active) return { text: dirty ? "Unsaved changes" : "All saved", warn: dirty };
    return dirty ? { text: "Unsaved changes", warn: true } : { text: snap ? "Saved" : "Open", warn: false };
  };

  const tab = (id: string) => {
    const p = byId.get(id), act = id === active, dirty = !!st.dirty[id], busy = !!st.busy[id], done = !!st.done[id] && !act;
    return (
      <div key={id} role="tab" aria-selected={act} tabIndex={0} draggable title={undefined}
        onClick={() => { location.hash = "#/p/" + id; }}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); location.hash = "#/p/" + id; } }}
        onAuxClick={(e) => { if (e.button === 1) { e.preventDefault(); close(id); } }}
        onContextMenu={(e) => { e.preventDefault(); setCard(null); setMenu({ id, x: e.clientX, y: e.clientY }); }}
        onMouseEnter={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); clearTimeout(hoverT.current); hoverT.current = window.setTimeout(() => setCard({ id, x: r.left, y: r.bottom }), 450); }}
        onMouseLeave={() => { clearTimeout(hoverT.current); setCard(null); }}
        onDragStart={(e) => { setDrag(id); setCard(null); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", id); }}
        onDragEnd={() => setDrag(null)}
        onDragOver={(e) => { if (drag && drag !== id) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; } }}
        onDrop={(e) => { e.preventDefault(); if (drag && drag !== id) siteTabs.move(drag, st.tabs.indexOf(id)); setDrag(null); }}
        className={`group relative flex h-[30px] min-w-[120px] max-w-[200px] flex-1 cursor-pointer select-none items-center gap-2 rounded-t-lg pl-3 pr-1.5 text-[12.5px] outline-none transition focus-visible:ring-2 focus-visible:ring-brand-400
          ${act ? "bg-ink-900 font-bold text-ink-100" : "font-semibold text-ink-300 hover:bg-ink-800/70 hover:text-ink-100"} ${drag === id ? "opacity-50" : ""}`}>
        {act && <span aria-hidden className="absolute inset-x-2 top-0 h-[2px] rounded-full bg-brand-400" />}
        <span aria-hidden className={`h-2 w-2 flex-none rounded-full ${dotOf(p)}`} />
        <span className="min-w-0 flex-1 truncate">{p?.name || "Project"}</span>
        {dirty && <span className="sr-only">, unsaved changes</span>}
        {busy && <span role="status" aria-label="Publishing" title="Publishing… you can keep working in other tabs" className="h-3.5 w-3.5 flex-none animate-spin rounded-full border-2 border-brand-400/30 border-t-brand-400" />}
        {done && !busy && <span role="status" aria-label="Finished" title="Finished: open it to see how it went" className="h-2 w-2 flex-none rounded-full bg-emerald-400" />}
        {!busy && <button type="button" aria-label={`Close ${p?.name || "project"}${dirty ? " (has unsaved changes)" : ""}`} title={dirty ? "Unsaved changes. Close…" : "Close (Alt+W on the open tab)"}
          onClick={(e) => { e.stopPropagation(); close(id); }}
          className="relative grid h-5 w-5 flex-none place-items-center rounded-md text-ink-400 hover:bg-ink-700 hover:text-ink-100">
          {dirty
            ? <><span aria-hidden className="h-2 w-2 rounded-full bg-amber-400 group-hover:hidden" /><span aria-hidden className="hidden text-[13px] leading-none group-hover:block">×</span></>
            : <span aria-hidden className="text-[13px] leading-none">×</span>}
        </button>}
      </div>
    );
  };

  const pop = (x: number, y: number, w: number, children: ReactNode, label: string) => createPortal(
    <div data-tabs-pop role="menu" aria-label={label} className="studio-own card fixed z-[60] flex flex-col gap-0.5 p-1.5 shadow-xl" style={{ left: Math.max(8, Math.min(x, innerWidth - w - 8)), top: y + 4, width: w }}>{children}</div>, document.body);
  const item = (label: string, run: () => void, danger = false, disabled = false) => (
    <button key={label} type="button" role="menuitem" disabled={disabled} onClick={() => { setMenu(null); setMore(false); setSheet(false); run(); }}
      className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] font-semibold disabled:opacity-40 ${danger ? "text-rose-300 hover:bg-rose-500/10" : "text-ink-200 hover:bg-ink-800 hover:text-ink-100"}`}>{label}</button>
  );
  const row = (id: string) => { const s = status(id); return (
    <div key={id} data-tabs-pop className={`flex items-center gap-2 rounded-md px-2 py-1.5 ${id === active ? "bg-ink-800" : "hover:bg-ink-800/70"}`}>
      <a href={"#/p/" + id} className="flex min-w-0 flex-1 items-center gap-2 text-[13px] font-semibold text-ink-100"><span aria-hidden className={`h-2 w-2 flex-none rounded-full ${dotOf(byId.get(id))}`} /><span className="truncate">{nameOf(id)}</span></a>
      <span className={`flex-none text-[11.5px] ${s.warn ? "text-amber-300" : "text-ink-400"}`}>{s.text}</span>
      <button type="button" aria-label={`Close ${nameOf(id)}`} onClick={() => close(id)} className="grid h-6 w-6 flex-none place-items-center rounded-md text-ink-400 hover:bg-ink-700 hover:text-ink-100">×</button>
    </div>); };

  const snapCard = (id: string, s: TabSnap | undefined) => {
    const p = byId.get(id), t = status(id), tp = p ? TEMPLATES[p.template] : undefined;
    return (
      <div className="studio-own card pointer-events-none fixed z-[60] flex w-[260px] flex-col gap-1.5 p-3 text-[12.5px] shadow-xl" style={{ left: Math.max(8, Math.min(card!.x, innerWidth - 268)), top: card!.y + 6 }} role="tooltip">
        <span className="flex items-center gap-2 font-extrabold text-ink-100"><span aria-hidden className={`h-2 w-2 rounded-full ${dotOf(p)}`} />{p?.name}</span>
        {tp && <span className="text-ink-400">{tp.name} website</span>}
        <span className={`flex items-start gap-2 ${t.warn ? "text-amber-200" : "text-ink-200"}`}>{t.warn && <span aria-hidden className="mt-[5px] h-2 w-2 flex-none rounded-full bg-amber-400" />}{t.text}{id !== active && s?.names?.length ? ": " + s.names.join(", ") + (s.more ? ` and ${s.more} more` : "") : ""}</span>
        {id !== active && s?.at ? <span className="text-ink-400">Left at {clock(s.at)}. Opens where you left it.</span> : null}
      </div>
    );
  };

  const counts = <span className="rounded-full bg-ink-800 px-1.5 text-[11px] font-bold text-ink-200">{tabs.length}</span>;
  const anyDirty = tabs.some((id) => st.dirty[id]);

  return (<>
    <nav aria-label="Open site admins" className="studio-own fixed inset-x-0 top-0 z-[50] flex items-end text-ink-100 border-b border-ink-700 bg-ink-950 px-2 pt-[env(safe-area-inset-top)]" style={{ height: "var(--tabs-h)" }}>
      {/* Wide screens: the tabs */}
      <div ref={strip} role="tablist" aria-label="Site admins" className="hidden h-full min-w-0 flex-1 items-end gap-0.5 sm:flex">
        <div role="tab" aria-selected={!active} tabIndex={0} onClick={goStudio} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goStudio(); } }} title="The Studio: Home, Projects, Updates, Settings (Alt+1)"
          className={`relative flex h-[30px] flex-none cursor-pointer select-none items-center gap-2 rounded-t-lg px-3 text-[12.5px] outline-none transition focus-visible:ring-2 focus-visible:ring-brand-400 ${!active ? "bg-ink-900 font-bold text-ink-100" : "font-semibold text-ink-300 hover:bg-ink-800/70 hover:text-ink-100"}`}>
          {!active && <span aria-hidden className="absolute inset-x-2 top-0 h-[2px] rounded-full bg-brand-400" />}
          <House />Studio
        </div>
        <span aria-hidden className="mx-1 mb-2 h-4 w-px flex-none bg-ink-700" />
        {shown.map(tab)}
        {hidden.length > 0 && <div className="relative mb-1 flex-none" data-tabs-pop>
          <button type="button" aria-expanded={more} onClick={() => setMore((m) => !m)} className="flex h-6 items-center gap-1 rounded-md border border-ink-700 px-2 text-[12px] font-semibold text-ink-200 hover:border-ink-500 hover:text-ink-100">
            +{hidden.length} more{hidden.some((id) => st.dirty[id]) && <span aria-label="some unsaved" className="h-1.5 w-1.5 rounded-full bg-amber-400" />}<span aria-hidden>▾</span>
          </button>
        </div>}
        <a href="#/projects" title="Open another project" aria-label="Open another project" className="mb-1 ml-0.5 grid h-6 w-7 flex-none place-items-center rounded-md text-[16px] font-bold text-ink-300 hover:bg-ink-800 hover:text-ink-100">+</a>
      </div>
      {/* Phones: the Studio, the tab on screen, and the list of tabs */}
      <div className="flex h-full min-w-0 flex-1 items-center gap-2 sm:hidden" data-tabs-pop>
        <button type="button" onClick={goStudio} aria-label="Studio" aria-pressed={!active} className={`grid h-8 w-9 flex-none place-items-center rounded-lg ${!active ? "bg-ink-900 text-ink-100" : "text-ink-300"}`}><House /></button>
        <button type="button" aria-expanded={sheet} onClick={() => setSheet((x) => !x)} className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg border border-ink-700 bg-ink-900 px-2.5 text-[13px] font-semibold text-ink-100">
          {active ? <><span aria-hidden className={`h-2 w-2 flex-none rounded-full ${dotOf(byId.get(active))}`} /><span className="truncate">{nameOf(active)}</span></> : <span className="truncate text-ink-300">Studio</span>}
          <span className="ml-auto flex flex-none items-center gap-1.5">{anyDirty && <span aria-label="unsaved changes in a tab" className="h-2 w-2 rounded-full bg-amber-400" />}{counts}<span aria-hidden>▾</span></span>
        </button>
      </div>
    </nav>
    {more && strip.current && pop(strip.current.getBoundingClientRect().right - 300, BAR, 300, hidden.map(row), "More open site admins")}
    {sheet && pop(8, BAR, innerWidth - 16, <><a data-tabs-pop href={siteTabs.get().studioHash || "#/"} className={`flex items-center gap-2 rounded-md px-2 py-2 text-[13px] font-semibold text-ink-100 ${!active ? "bg-ink-800" : ""}`}><House />Studio</a>{tabs.map(row)}</>, "Open site admins")}
    {menu && pop(menu.x, menu.y - 4, 220, <>
      {item("Close", () => close(menu.id))}
      {item("Close others", () => closeMany(tabs.filter((x) => x !== menu.id)), false, tabs.length < 2)}
      {item("Close saved tabs", () => closeMany(tabs.filter((x) => !st.dirty[x])), false, !tabs.some((x) => !st.dirty[x]))}
    </>, "Tab")}
    {card && !menu && !drag && createPortal(snapCard(card.id, st.snaps[card.id]), document.body)}
    {asking && <Modal title={`Close “${nameOf(asking)}”?`} onClose={() => setAsking(null)} footer={<div className="flex flex-wrap justify-end gap-2">
      <button type="button" className="btn" onClick={() => setAsking(null)}>Cancel</button>
      <button type="button" className="btn" onClick={() => { const id = asking; setAsking(null); shut(id); }}>Close without saving</button>
      {asking !== active
        ? <button type="button" className="btn btn-pri" onClick={() => { const id = asking; setAsking(null); location.hash = "#/p/" + id; }}>Open it to save</button>
        : <button type="button" className="btn btn-pri" onClick={() => setAsking(null)}>Keep it open</button>}
    </div>}>
      <p className="text-[14px] text-ink-200">
        It has unsaved changes{st.snaps[asking]?.names?.length && asking !== active ? `: ${st.snaps[asking].names.join(", ")}${st.snaps[asking].more ? ` and ${st.snaps[asking].more} more` : ""}` : ""}. Closing the tab throws them away.
        {asking === active ? " Save them with the editor's Save button first if you want to keep them." : " Open it to save them first, or close without saving."}
      </p>
    </Modal>}
  </>);
}
