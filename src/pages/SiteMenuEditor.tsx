// Project defaults → Site Studio Menu: for one website type, the menu of the Studio's editor and of the sites' own admin
// pages (two tabs), each starting as it shows today. Rename an entry or a heading, move entries (drag, or the arrows) within
// and between headings, add a heading, hide an entry or bring it back. Saved as a layer on the standard menu (MenuCfg v2):
// anything added to the Studio later still shows, in its usual place.
import { useEffect, useMemo, useState } from "react";
import { TEMPLATES } from "../schema";
import { buildNav } from "../editor/Editor";
import { type MenuCfg, type MenuItem, type Menus } from "../lib/menus";
import { studioPanels, sitePanels } from "../lib/adminPanels";
import { loadMergeBase } from "../lib/exporter";
import type { Studio, StudioIndex } from "../lib/studio";
import { explain } from "../lib/repo";
import { useToast } from "../ui/kit";

type Side = "studio" | "site";
type Row = { id: string; std: string; label: string; group: string; hidden: boolean; tree: boolean };

export function SiteMenuEditor({ kind, typeName, menus, studio, onIndex, demo }: { kind: string; typeName: string; menus: Menus; studio: Studio; onIndex: (i: StudioIndex) => void; demo?: boolean }) {
  const tpl = TEMPLATES[kind];
  const [side, setSide] = useState<Side>("studio");
  const [draft, setDraft] = useState<any>(null);
  useEffect(() => { let live = true; setDraft(null); loadMergeBase(kind).then((c) => { tpl.prepare?.(c); if (live) setDraft(c); }).catch(() => { if (live) setDraft({}); }); return () => { live = false; }; }, [kind]);
  const saved = menus[kind]?.v === 2 ? menus[kind] : undefined, legacy = menus[kind] && menus[kind].v !== 2;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-xl border border-ink-600 p-1" role="tablist" aria-label="Which admin">
          {([["studio", "Studio site admin"], ["site", "User site admin"]] as [Side, string][]).map(([id, l]) => (
            <button key={id} type="button" role="tab" aria-selected={side === id} onClick={() => setSide(id)} className={`rounded-lg px-4 py-2 text-sm font-bold ${side === id ? "bg-brand-500 text-white" : "text-ink-300 hover:text-ink-100"}`}>{l}</button>))}
        </div>
        <p className="min-w-[14rem] flex-1 text-[12.5px] text-ink-400">{side === "studio" ? `The menu of a ${typeName} project's editor in the Studio.` : `The menu of every ${typeName} site's own admin page, from its next publish or Push updates.`}</p>
      </div>
      {legacy && <p className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-[13px] text-amber-100">This type has a menu saved in an older version of the Studio. Saving here replaces it.</p>}
      {!draft ? <p className="text-sm text-ink-400">Loading the menu…</p>
        : <SideEditor key={kind + side + JSON.stringify(saved || null)} kind={kind} side={side} draft={draft} saved={saved} studio={studio} onIndex={onIndex} demo={demo} />}
    </div>
  );
}

function SideEditor({ kind, side, draft, saved, studio, onIndex, demo }: { kind: string; side: Side; draft: any; saved?: MenuCfg; studio: Studio; onIndex: (i: StudioIndex) => void; demo?: boolean }) {
  const toast = useToast();
  const tpl = TEMPLATES[kind], site = side === "site";
  const extras = useMemo(() => (site ? sitePanels(kind) : studioPanels(kind)), [kind, site]);
  // The standard menu (no saved layer): every entry in its place, the components tree's under its heading.
  const std = useMemo(() => buildNav(tpl, draft, { site, extras }), [kind, site, draft]);
  const mine = site ? saved?.items : saved?.studioItems;
  const start = (layer?: MenuItem[]): Row[] => {
    const rows: Row[] = [];
    for (const g of std.groups) {
      for (const e of std.nav.filter((x) => x.group === g.group && std.inTree(x))) rows.push({ id: e.id, std: e.label, label: "", group: g.group, hidden: false, tree: true });
      for (const e of g.items) rows.push({ id: e.id, std: e.label, label: "", group: g.group, hidden: false, tree: false });
    }
    if (!layer?.length) return rows;
    const conf = new Map(layer.map((x) => [x.id, x])), pos = new Map(layer.map((x, i) => [x.id, i]));
    const listed = rows.filter((r) => pos.has(r.id)).sort((a, b) => pos.get(a.id)! - pos.get(b.id)!), out = [...listed];
    for (const r of rows.filter((x) => !pos.has(x.id))) { const i = rows.indexOf(r), prev = rows.slice(0, i).reverse().find((x) => out.includes(x)); out.splice(prev ? out.indexOf(prev) + 1 : 0, 0, r); }
    return out.map((r) => { const c = conf.get(r.id); return c ? { ...r, label: c.label && c.label !== r.std ? c.label : "", group: c.group || r.group, hidden: !!c.hidden } : r; });
  };
  const [rows, setRows] = useState<Row[]>(() => start(mine));
  const [extraGroups, setExtraGroups] = useState<string[]>([]);
  const [drag, setDrag] = useState<string | null>(null), [over, setOver] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const shown = rows.filter((r) => !r.hidden), hidden = rows.filter((r) => r.hidden);
  const groups = [...new Set([...shown.map((r) => r.group), ...extraGroups])];
  const layer = (): MenuItem[] => rows.map((r) => ({ id: r.id, group: r.group, ...(r.label.trim() ? { label: r.label.trim() } : {}), ...(r.hidden ? { hidden: true } : {}) }));
  const isStd = JSON.stringify(layer()) === JSON.stringify(start().map((r) => ({ id: r.id, group: r.group })));
  const dirty = JSON.stringify(layer()) !== JSON.stringify(start(mine).map((r) => ({ id: r.id, group: r.group, ...(r.label ? { label: r.label } : {}), ...(r.hidden ? { hidden: true } : {}) })));

  const set = (id: string, o: Partial<Row>) => setRows((l) => l.map((r) => (r.id === id ? { ...r, ...o } : r)));
  /** Put an entry before another one (taking its heading), or at the end of a heading. */
  const place = (id: string, before: string | null, group: string) => setRows((l) => {
    const r = l.find((x) => x.id === id); if (!r || r.tree) return l;
    const rest = l.filter((x) => x.id !== id), moved = { ...r, group, hidden: false };
    if (before) { const i = rest.findIndex((x) => x.id === before); rest.splice(i < 0 ? rest.length : i, 0, moved); return rest; }
    const lastIn = rest.map((x) => x.group === group && !x.hidden).lastIndexOf(true);
    if (lastIn >= 0) { rest.splice(lastIn + 1, 0, moved); return rest; }
    // an empty heading: after the last entry of the heading before it
    const gi = groups.indexOf(group), prevG = groups.slice(0, gi).reverse().find((g) => rest.some((x) => x.group === g && !x.hidden));
    const at = prevG ? rest.map((x) => x.group === prevG && !x.hidden).lastIndexOf(true) + 1 : 0; rest.splice(at, 0, moved); return rest;
  });
  const step = (id: string, d: -1 | 1) => { const list = shown.filter((r) => !r.tree), i = list.findIndex((r) => r.id === id), j = i + d; if (j < 0 || j >= list.length) return; const other = list[j]; d < 0 ? place(id, other.id, other.group) : place(id, list[j + 1]?.id ?? null, other.group); };
  const moveGroup = (g: string, d: -1 | 1) => setRows((l) => {
    const order = [...new Set(l.filter((x) => !x.hidden).map((x) => x.group))], i = order.indexOf(g), j = i + d; if (i < 0 || j < 0 || j >= order.length) return l;
    [order[i], order[j]] = [order[j], order[i]];
    return [...order.flatMap((x) => l.filter((r) => r.group === x && !r.hidden)), ...l.filter((r) => r.hidden)];
  });
  const renameGroup = (from: string, to: string) => { const t = to.replace(/\s+/g, " ").slice(0, 30); if (!t.trim()) return; setRows((l) => l.map((r) => (r.group === from ? { ...r, group: t } : r))); setExtraGroups((x) => x.map((g) => (g === from ? t : g))); };
  const save = async (reset = false) => {
    if (demo) { toast("Not saved in the demo."); return; }
    setBusy(true);
    try {
      const mineNext = reset || isStd ? undefined : layer();
      // the other tab's menu stays as saved
      const items = site ? mineNext || [] : saved?.items || [], studioItems = site ? saved?.studioItems : mineNext;
      const next: MenuCfg = { v: 2, items, ...(studioItems?.length ? { studioItems } : {}) };
      onIndex(await studio.saveMenu(kind, next.items.length || next.studioItems?.length ? next : null));
      toast(reset ? "Back to the standard menu." : site ? "Saved. Sites' admin pages use it from their next publish or Push updates." : "Saved. The Studio's editor uses it now.");
    } catch (e) { toast(explain(e), "bad"); }
    setBusy(false);
  };

  const ROW = "flex items-center gap-2 rounded-lg border px-2 py-1.5";
  const item = (r: Row) => {
    const list = shown.filter((x) => !x.tree), i = list.findIndex((x) => x.id === r.id);
    return (
      <li key={r.id} draggable onDragStart={(e) => { setDrag(r.id); e.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => { setDrag(null); setOver(null); }}
        onDragOver={(e) => { if (drag && drag !== r.id) { e.preventDefault(); e.stopPropagation(); setOver(r.id); } }} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); if (drag) place(drag, r.id, r.group); setDrag(null); setOver(null); }}
        className={`${ROW} ${over === r.id ? "border-brand-400 bg-brand-500/10" : "border-ink-600 bg-ink-950"} ${drag === r.id ? "opacity-40" : ""}`}>
        <span aria-hidden className="cursor-grab select-none px-1 text-ink-500" title="Drag to move">⠿</span>
        <input className="input min-w-0 flex-1 px-2 py-1 text-[13px]" aria-label={`Name for ${r.std}`} placeholder={r.std} value={r.label} maxLength={40} onChange={(e) => set(r.id, { label: e.target.value })} />
        {r.label && <span className="hidden text-[11px] text-ink-500 sm:inline">was {r.std}</span>}
        <button type="button" className="btn btn-sm px-2" disabled={i <= 0} onClick={() => step(r.id, -1)} aria-label={`Move ${r.std} up`}>↑</button>
        <button type="button" className="btn btn-sm px-2" disabled={i >= list.length - 1} onClick={() => step(r.id, 1)} aria-label={`Move ${r.std} down`}>↓</button>
        <button type="button" className="btn btn-sm px-2" onClick={() => set(r.id, { hidden: true })} aria-label={`Remove ${r.std} from the menu`} title="Remove from the menu">✕</button>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] text-ink-300">Rename an entry by typing over its name; drag it (or use the arrows) to move it, also to another heading; ✕ takes it out of the menu (bring it back below). Click a heading's name to rename it.</p>
      {groups.map((g, gi) => { const tree = shown.filter((r) => r.group === g && r.tree), its = shown.filter((r) => r.group === g && !r.tree); return (
        <fieldset key={g} className="rounded-xl border border-ink-700 p-2.5" onDragOver={(e) => { if (drag) { e.preventDefault(); setOver("g:" + g); } }} onDrop={(e) => { e.preventDefault(); if (drag && over === "g:" + g) place(drag, null, g); setDrag(null); setOver(null); }}>
          <legend className="flex items-center gap-1.5 px-1">
            <input className={`input h-8 w-56 px-2 py-0.5 text-[13px] font-extrabold ${over === "g:" + g ? "border-brand-400" : ""}`} aria-label={`Heading name: ${g}`} defaultValue={g} maxLength={30} onBlur={(e) => { if (e.target.value.trim() && e.target.value !== g) renameGroup(g, e.target.value.trim()); }} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
            <button type="button" className="btn btn-sm px-2" disabled={gi === 0 || !its.length && !tree.length} onClick={() => moveGroup(g, -1)} aria-label={`Move the ${g} heading up`}>↑</button>
            <button type="button" className="btn btn-sm px-2" disabled={gi === groups.length - 1 || !its.length && !tree.length} onClick={() => moveGroup(g, 1)} aria-label={`Move the ${g} heading down`}>↓</button>
          </legend>
          <ol className="flex flex-col gap-1">
            {tree.length > 0 && <li className={`${ROW} border-dashed border-ink-600 text-[12.5px] text-ink-400`}><span aria-hidden className="px-1">▤</span><span>Web components: header, pages and their components ({tree.map((r) => r.std).join(", ")}). Arranged in the editor's own tree.</span></li>}
            {its.map(item)}
            {!its.length && !tree.length && <li className="rounded-lg border border-dashed border-ink-600 px-3 py-2 text-[12.5px] text-ink-500">Empty: drag entries here. An empty heading isn't shown.</li>}
          </ol>
        </fieldset>); })}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-sm" onClick={() => { let n = "New heading", k = 2; while (groups.includes(n)) n = `New heading ${k++}`; setExtraGroups((x) => [...x, n]); }}>+ New heading</button>
      </div>
      {hidden.length > 0 && <div className="rounded-xl border border-ink-700 p-2.5" aria-label="Not in the menu">
        <p className="px-1 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-400">Not in the menu</p>
        <ul className="flex flex-wrap gap-1.5">{hidden.map((r) => <li key={r.id}><button type="button" className="btn btn-sm" onClick={() => set(r.id, { hidden: false })}>{r.label || r.std} · bring back</button></li>)}</ul>
      </div>}
      {/* Always in view at the bottom of the screen while the menu is edited, so the change is saved here (not with Save project defaults). */}
      <div className="sticky bottom-2 z-20 flex flex-wrap items-center gap-2 rounded-xl border border-ink-700 bg-ink-950/95 px-3 py-2.5 shadow-lg backdrop-blur">
        <button type="button" className="btn btn-pri" disabled={busy || !dirty} onClick={() => save()}>{busy ? "Saving…" : "Save menu"}</button>
        <span className={`text-[12.5px] font-semibold ${dirty ? "text-amber-300" : "text-ink-400"}`} aria-live="polite">{demo ? "Not saved in the demo." : dirty ? "Unsaved changes" : "All changes saved"}</span>
        <button type="button" className="btn" disabled={busy || !mine?.length} onClick={() => save(true)}>Reset to the standard menu</button>
        <span className="text-[12.5px] text-ink-400">{site ? "Applies to every site of this type at its next publish or Push updates. Panels a site doesn't have (its own domain, say) simply don't show there." : "Applies to this type's projects in the Studio."}</span>
      </div>
    </div>
  );
}
