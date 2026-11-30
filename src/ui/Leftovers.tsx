// "Before you publish": sample content left on the site and things owners usually forget (lib/leftovers.ts), each with a
// Fix button that opens that place in the editor. Only shown when there is something; it never stops a publish.
import { useEffect, useState } from "react";
import { findLeftovers, startersOf, type Leftover } from "../lib/leftovers";
import { GOTO_EVENT } from "../editor/Editor";

export function useLeftovers(templateId: string, content: any): Leftover[] | null {
  const [list, setList] = useState<Leftover[] | null>(null);
  useEffect(() => { let live = true; startersOf(templateId).then((s) => { if (live) setList(findLeftovers(templateId, content, s)); }); return () => { live = false; }; }, [templateId, content]);
  return list;
}

/** The list, for a Publish / Host / Export window. `onFix` closes the window before the editor moves to the place. */
export function Leftovers({ templateId, content, onFix }: { templateId: string; content: any; onFix?: () => void }) {
  const list = useLeftovers(templateId, content), [all, setAll] = useState(false);
  if (!list?.length) return null;
  const shown = all ? list : list.slice(0, 6);
  const fix = (l: Leftover) => { onFix?.(); setTimeout(() => dispatchEvent(new CustomEvent(GOTO_EVENT, { detail: l.path ? { path: l.path, cat: l.cat } : { cat: l.cat } })), 60); };
  return (
    <div className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2.5 text-[13px] text-amber-100">
      <b>Before you publish: {list.length} thing{list.length === 1 ? "" : "s"} to look at</b>
      <span className="ml-1 text-[12px] text-amber-200/80">You can still publish now.</span>
      <ul className="scroll-thin mt-2 flex max-h-[45vh] flex-col gap-1.5 overflow-auto pr-1">{shown.map((l, i) => (
        <li key={i} className="flex items-start gap-2">
          <span className="min-w-0 flex-1"><b className="font-semibold text-amber-50">{l.where}:</b> {l.text}</span>
          {onFix && <button type="button" className="btn btn-sm flex-none py-0.5" onClick={() => fix(l)}>Fix</button>}
        </li>))}</ul>
      {list.length > shown.length && <button type="button" className="mt-1.5 text-[12.5px] font-semibold text-amber-200 underline" onClick={() => setAll(true)}>Show all {list.length}</button>}
    </div>
  );
}
