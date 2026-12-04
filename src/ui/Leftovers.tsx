// "Before you publish": sample content left on the site and things owners usually forget (lib/leftovers.ts), each with a
// Fix button that opens that place in the editor. Only shown when there is something; it never stops a publish.
// It folds away (remembered on this device) and groups what is left by section.
import { useEffect, useState } from "react";
import { findLeftovers, startersOf, type Leftover } from "../lib/leftovers";
import { GOTO_EVENT } from "../editor/Editor";

export function useLeftovers(templateId: string, content: any): Leftover[] | null {
  const [list, setList] = useState<Leftover[] | null>(null);
  useEffect(() => { let live = true; startersOf(templateId).then((s) => { if (live) setList(findLeftovers(templateId, content, s)); }); return () => { live = false; }; }, [templateId, content]);
  return list;
}

const KEY = "studio-leftovers-open";
/** The list, for a Publish / Host / Export window. `onFix` closes the window before the editor moves to the place. */
export function Leftovers({ templateId, content, onFix }: { templateId: string; content: any; onFix?: () => void }) {
  const list = useLeftovers(templateId, content), [all, setAll] = useState(false);
  const [open, setOpen] = useState(() => { try { return localStorage.getItem(KEY) !== "0"; } catch { return true; } });
  if (!list?.length) return null;
  const shown = all ? list : list.slice(0, 6);
  const fix = (l: Leftover) => { onFix?.(); setTimeout(() => dispatchEvent(new CustomEvent(GOTO_EVENT, { detail: l.path ? { path: l.path, cat: l.cat } : { cat: l.cat } })), 60); };
  const sample = list.filter((l) => /sample/i.test(l.text)).length;
  return (
    <details className="group rounded-xl border border-amber-400/40 bg-amber-400/5 text-[13px] text-amber-100" open={open}
      onToggle={(e) => { const o = e.currentTarget.open; setOpen(o); try { localStorage.setItem(KEY, o ? "1" : "0"); } catch { /* private mode */ } }}>
      <summary className="flex cursor-pointer select-none list-none flex-wrap items-center gap-x-2 gap-y-1 px-3.5 py-3 [&::-webkit-details-marker]:hidden">
        <span className="grid h-6 w-6 flex-none place-items-center rounded-full bg-amber-400/20 text-[12px] font-extrabold text-amber-200 ring-1 ring-amber-400/40" aria-hidden>{list.length}</span>
        <b className="text-amber-50">Before you publish: {list.length} thing{list.length === 1 ? "" : "s"} to look at</b>
        <span className="text-[12px] text-amber-200/80">{sample ? `${sample} still the sample's · ` : ""}You can still publish now.</span>
        <span className="ml-auto text-amber-200/80 transition-transform group-open:rotate-180" aria-hidden>▾</span>
      </summary>
      <ul className="scroll-thin flex max-h-[45vh] flex-col overflow-auto border-t border-amber-400/20 px-3.5 pb-2 pt-1">{shown.map((l, i) => (
        <li key={i} className="flex items-center gap-3 border-b border-amber-400/10 py-2 last:border-0">
          <span className="min-w-0 flex-1 leading-snug"><b className="font-semibold text-amber-50">{l.where}</b><span className="block text-amber-100/85">{l.text}</span></span>
          {onFix && <button type="button" className="btn btn-sm flex-none self-center" onClick={() => fix(l)} aria-label={`Fix: ${l.where}`}>Fix</button>}
        </li>))}</ul>
      {list.length > shown.length && <button type="button" className="mx-3.5 mb-3 text-[12.5px] font-semibold text-amber-200 underline" onClick={() => setAll(true)}>Show all {list.length}</button>}
    </details>
  );
}
