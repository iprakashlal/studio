// The "Modify web components" tree in the admin menu: the parts every page shares (header, footer), then each page with
// its components in the order they are on the page. A component opens its own settings; the movable ones can be dragged
// (or moved with the arrows), taken off the page and added back.
import { useState } from "react";
import { orderOf, type CompDef, type PageDef, type Resolved } from "./components";

const Lock = () => <svg aria-hidden viewBox="0 0 24 24" className="h-3.5 w-3.5 flex-none text-ink-500" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;
const Chev = ({ open }: { open: boolean }) => <svg aria-hidden viewBox="0 0 24 24" className={`h-3.5 w-3.5 flex-none text-ink-500 transition-transform ${open ? "rotate-90" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg>;
const ROW = "flex w-full items-center gap-2 rounded-lg text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60";
const tone = (on: boolean) => (on ? "bg-brand-500/15 text-ink-100" : "text-ink-300 hover:bg-ink-800 hover:text-ink-100");
const keep = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private window */ } };
const kept = (k: string) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } };

/** How many things a component lists (services, team members, menu categories…), shown beside its name; 0 when it isn't a list. */
const LISTS = ["items", "members", "plans", "steps", "logos", "categories", "days", "projects"];
function countOf(content: any, c: CompDef): number {
  const o = content?.[c.open || c.id] ?? content?.[c.id];
  if (Array.isArray(o)) return o.length;
  if (o && typeof o === "object") for (const k of LISTS) if (Array.isArray(o[k]) && o[k].length && typeof o[k][0] === "object") return o[k].length;
  return 0;
}

export function CompTree({ tree, content, sel, onOpen, onMore, onChange, noAdd }: {
  tree: Resolved; content: any; /** "page/component" now open ("" for none). */ sel: string;
  onOpen: (page: PageDef | null, c: CompDef) => void; onMore?: (cat: string) => void; onChange: () => void;
  /** Without "Add a component" (a site whose package leaves the Component Library out). */ noAdd?: boolean;
}) {
  const selPage = sel.split("/")[0];
  const [openPage, setOpenPage] = useState(() => (tree.pages.some((p) => p.id === selPage) ? selPage : kept("studio-comp-page") || tree.pages[0]?.id || ""));
  const [lib, setLib] = useState(false), [drag, setDrag] = useState<string | null>(null), [over, setOver] = useState<string | null>(null);
  const page = (id: string) => { const n = openPage === id ? "" : id; setOpenPage(n); setLib(false); keep("studio-comp-page", n); };
  const shared = (c: CompDef) => tree.usable(c) && (
    <button type="button" onClick={() => onOpen(null, c)} aria-current={sel === "/" + c.id ? "page" : undefined} title="Shared by every page" className={`${ROW} py-2 pl-3 pr-2 text-[13.5px] font-semibold md:py-1.5 md:text-[13px] ${tone(sel === "/" + c.id)}`}>
      <Lock /><span className="min-w-0 flex-1 truncate">{c.label}</span>
    </button>
  );
  return (
    <div className="flex flex-col gap-0.5" aria-label={tree.def.label}>
      {shared(tree.def.head)}
      {tree.def.afterHead && onMore && (
        <button type="button" onClick={() => onMore(tree.def.afterHead!.open)} aria-current={sel === "more/" + tree.def.afterHead.open ? "page" : undefined} className={`${ROW} py-2 pl-3 pr-2 text-[13.5px] font-semibold md:py-1.5 md:text-[13px] ${tone(sel === "more/" + tree.def.afterHead.open)}`}>
          <svg aria-hidden viewBox="0 0 24 24" className="h-3.5 w-3.5 flex-none text-ink-500" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="5" width="16" height="5.5" rx="1.5" /><rect x="4" y="13.5" width="16" height="5.5" rx="1.5" /></svg>
          <span className="min-w-0 flex-1 truncate">{tree.def.afterHead.label}</span>
        </button>
      )}
      {tree.pages.map((p) => {
        const open = openPage === p.id, fixed = (p.fixed || []).filter(tree.usable), parts = p.parts.filter(tree.usable);
        const ids = parts.map((c) => c.id), order = p.order ? orderOf(p.order.get(content), ids) : ids;
        const on = order.map((id) => parts.find((c) => c.id === id)!).filter((c) => !c.flag || c.flag.on(content)), off = parts.filter((c) => c.flag && !c.flag.on(content));
        const shown = on.filter((c) => !c.still), still = on.filter((c) => c.still);
        const save = (list: string[]) => { p.order?.set(content, list.concat(order.filter((k) => !list.includes(k)))); onChange(); };
        const move = (id: string, to: number) => { const l = shown.map((c) => c.id), at = l.indexOf(id); if (at < 0 || to < 0 || to >= l.length || at === to) return; l.splice(at, 1); l.splice(to, 0, id); save(l); };
        // By finger (or pen): the handle is dragged over another row and let go there. (A mouse uses the browser's own drag.)
        const dropAt = (x: number, y: number) => { const id = document.elementFromPoint(x, y)?.closest(`[data-comp-page="${p.id}"]`)?.getAttribute("data-comp") || ""; return shown.some((k) => k.id === id) ? id : ""; };
        const row = (c: CompDef, i: number, movable: boolean) => { const key = p.id + "/" + c.id, on = sel === key, n = countOf(content, c); return (
          <div key={c.id} data-comp={c.id} data-comp-page={p.id} draggable={movable} onDragStart={(e) => { setDrag(c.id); e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", c.id); } catch { /* some browsers */ } }} onDragEnd={() => { setDrag(null); setOver(null); }}
            onDragOver={(e) => { if (movable && drag && drag !== c.id) { e.preventDefault(); setOver(c.id); } }} onDragLeave={() => setOver((o) => (o === c.id ? null : o))} onDrop={(e) => { e.preventDefault(); if (drag) move(drag, i); setDrag(null); setOver(null); }}
            className={`group/c ml-4 flex items-center rounded-lg ${over === c.id ? "outline-dashed outline-1 outline-brand-400" : ""} ${drag === c.id ? "opacity-60" : ""} ${tone(on)}`}>
            <span aria-hidden title={movable ? "Drag to move" : c.still ? "Placed by its own setting" : "Always first"} style={movable ? { touchAction: "none" } : undefined}
              onPointerDown={(e) => { if (!movable || e.pointerType === "mouse") return; e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* old browser */ } setDrag(c.id); }}
              onPointerMove={(e) => { if (e.pointerType === "mouse" || drag !== c.id) return;
                // near the top or bottom of the list, the list scrolls to bring more rows within reach
                const box = e.currentTarget.closest("nav"), r = box?.getBoundingClientRect(); if (box && r) { if (e.clientY > Math.min(r.bottom, innerHeight) - 48) box.scrollTop += 14; else if (e.clientY < Math.max(r.top, 0) + 48) box.scrollTop -= 14; }
                const id = dropAt(e.clientX, e.clientY); setOver(id && id !== c.id ? id : null); }}
              onPointerUp={(e) => { if (e.pointerType === "mouse" || drag !== c.id) return; const id = dropAt(e.clientX, e.clientY), to = shown.findIndex((k) => k.id === id); if (id && id !== c.id && to >= 0) move(c.id, to); setDrag(null); setOver(null); }}
              onPointerCancel={() => { setDrag(null); setOver(null); }}
              className={`flex-none select-none py-2 pl-2 text-[11px] leading-none [@media(pointer:coarse)]:px-2.5 [@media(pointer:coarse)]:text-[15px] ${movable ? "cursor-grab text-ink-500" : "text-ink-700"}`}>{movable ? "⋮⋮" : "·"}</span>
            <button type="button" onClick={() => onOpen(p, c)} aria-current={on ? "page" : undefined} className={`${ROW} min-w-0 flex-1 px-2 py-2 text-[13.5px] font-medium md:py-1.5 md:text-[12.5px]`}><span className="min-w-0 flex-1 truncate">{c.label}</span>{n > 0 && <span className="flex-none text-[11px] font-semibold text-ink-500" title={`${n} in ${c.label}`}>{n}</span>}</button>
            {(movable || c.flag) && <span className={`flex-none items-center pr-1 ${on ? "flex" : "hidden group-hover/c:flex group-focus-within/c:flex [@media(pointer:coarse)]:flex"}`}>
              {movable && <><button type="button" className="rounded px-1 py-0.5 text-[12px] [@media(pointer:coarse)]:px-2 [@media(pointer:coarse)]:py-1.5 [@media(pointer:coarse)]:text-[15px] text-ink-400 hover:bg-ink-700 hover:text-ink-100 disabled:opacity-30" aria-label={`Move ${c.label} up`} title="Move up" disabled={i === 0} onClick={() => move(c.id, i - 1)}>↑</button>
              <button type="button" className="rounded px-1 py-0.5 text-[12px] [@media(pointer:coarse)]:px-2 [@media(pointer:coarse)]:py-1.5 [@media(pointer:coarse)]:text-[15px] text-ink-400 hover:bg-ink-700 hover:text-ink-100 disabled:opacity-30" aria-label={`Move ${c.label} down`} title="Move down" disabled={i === shown.length - 1} onClick={() => move(c.id, i + 1)}>↓</button></>}
              {c.flag && <button type="button" className="rounded px-1 py-0.5 text-[12px] [@media(pointer:coarse)]:px-2 [@media(pointer:coarse)]:py-1.5 [@media(pointer:coarse)]:text-[15px] text-ink-400 hover:bg-ink-700 hover:text-red-300" aria-label={`Take ${c.label} off the ${p.label} page`} title="Take off this page (its content is kept)" onClick={() => { c.flag!.set(content, false); onChange(); }}>✕</button>}
            </span>}
          </div>
        ); };
        return (
          <div key={p.id} className="flex flex-col gap-0.5">
            <button type="button" onClick={() => page(p.id)} aria-expanded={open} className={`${ROW} py-2 pl-3 pr-2 text-[13.5px] font-semibold md:py-1.5 md:text-[13px] ${selPage === p.id && !open ? "bg-brand-500/15 text-ink-100" : "text-ink-200 hover:bg-ink-800 hover:text-ink-100"}`}>
              <Chev open={open} /><span className="min-w-0 flex-1 truncate">{p.label}</span><span className="text-[11px] font-semibold text-ink-500">{fixed.length + on.length}</span>
            </button>
            {open && <>
              {fixed.map((c) => row(c, -1, false))}
              {shown.map((c, i) => row(c, i, !!p.order && shown.length > 1))}
              {still.map((c) => row(c, -1, false))}
              {off.length > 0 && !noAdd && <>
                <button type="button" onClick={() => setLib((v) => !v)} aria-expanded={lib} className={`${ROW} ml-4 w-auto px-3 py-2 text-[13px] font-semibold text-brand-300 hover:bg-ink-800 md:py-1.5 md:text-[12.5px]`}>{lib ? "− Close the list" : "+ Add a component"}</button>
                {lib && <div className="mb-1 ml-7 mr-1 flex flex-col gap-1.5">{off.map((c) => (
                  <button key={c.id} type="button" className="w-full rounded-md border border-ink-600 px-2.5 py-1.5 text-left text-[12px] font-medium text-ink-200 hover:border-brand-400 hover:text-ink-100" onClick={() => { c.flag!.set(content, true); if (p.order) p.order.set(content, shown.map((x) => x.id).concat(c.id, order.filter((k) => k !== c.id && !shown.some((x) => x.id === k)))); setLib(false); onChange(); onOpen(p, c); }}>{c.label}</button>
                ))}</div>}
              </>}
            </>}
          </div>
        );
      })}
      {tree.def.more && onMore && <>
        <button type="button" onClick={() => onMore(tree.def.more!.open)} aria-current={sel === "more/" + tree.def.more.open ? "page" : undefined} className={`${ROW} py-2 pl-3 pr-2 text-[13.5px] font-semibold md:py-1.5 md:text-[13px] ${tone(sel === "more/")}`}><Chev open={false} /><span className="min-w-0 flex-1 truncate">{tree.def.more.label}</span></button>
        {tree.def.more.add &&         <button type="button" onClick={() => onMore(tree.def.more!.open)} className={`${ROW} py-2 pl-3 pr-2 text-[13px] font-semibold text-brand-300 hover:bg-ink-800 md:py-1.5 md:text-[12.5px]`}>{tree.def.more.add}</button>}
      </>}
      {shared(tree.def.foot)}
    </div>
  );
}
