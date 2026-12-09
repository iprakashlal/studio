// Search first (Ctrl+K, ⌘K on a Mac): one box that finds any section, any setting inside one, and the admin's own actions
// (save, publish, view the site…), from anywhere in the admin. Arrow keys move, Enter opens, Esc closes.
import { useEffect, useMemo, useRef, useState } from "react";

export const PALETTE_EVENT = "studio:palette";
export const openPalette = () => dispatchEvent(new CustomEvent(PALETTE_EVENT));
export type Command = { id: string; label: string; hint?: string; keys?: string; run: () => void; off?: boolean };
export type PaletteRow = { id: string; label: string; group: string; where: string; text: string; path?: string };
const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export const PALETTE_KEYS = mac ? "⌘K" : "Ctrl K";
const RECENT = "studio-palette-recent";

type Hit = { kind: "action" | "section" | "setting"; key: string; title: string; sub: string; keys?: string; go: () => void };

export function CommandPalette({ index, commands, onPick }: { index: PaletteRow[]; commands: Command[]; onPick: (r: { id: string; path?: string }) => void }) {
  const [open, setOpen] = useState(false), [q, setQ] = useState(""), [at, setAt] = useState(0);
  const box = useRef<HTMLInputElement>(null), list = useRef<HTMLUListElement>(null), back = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const show = () => { back.current = document.activeElement as HTMLElement | null; setQ(""); setAt(0); setOpen(true); };
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => { if (o) return false; show(); return true; }); } };
    addEventListener("keydown", k); addEventListener(PALETTE_EVENT, show);
    return () => { removeEventListener("keydown", k); removeEventListener(PALETTE_EVENT, show); };
  }, []);
  // (focused as it mounts, so keys typed straight after the shortcut land in the box, not in the field behind it)
  useEffect(() => { if (!open) back.current?.focus?.(); }, [open]);
  const recent = useMemo<string[]>(() => { try { return JSON.parse(localStorage.getItem(RECENT) || "[]") || []; } catch { return []; } }, [open]);
  const hits = useMemo<Hit[]>(() => {
    if (!open) return [];
    const words = q.toLowerCase().split(/\s+/).filter(Boolean), has = (t: string) => words.every((w) => t.includes(w));
    const close = (key: string, f: () => void) => () => { setOpen(false); try { localStorage.setItem(RECENT, JSON.stringify([key, ...recent.filter((x) => x !== key)].slice(0, 6))); } catch { /* private mode */ } setTimeout(f, 0); };
    const acts: Hit[] = commands.filter((c) => !c.off && (!words.length || has((c.label + " " + (c.hint || "")).toLowerCase()))).map((c) => ({ kind: "action", key: "a:" + c.id, title: c.label, sub: c.hint || "", keys: c.keys, go: close("a:" + c.id, c.run) }));
    const secs: Hit[] = [], sets: Hit[] = [], seen = new Set<string>();
    for (const r of index) {
      if (words.length && !has(r.text) && !(r.where && has((r.label + " " + r.where).toLowerCase()))) continue;
      const key = (r.where ? "f:" : "s:") + r.id + "|" + r.where; if (seen.has(key)) continue;
      if (!r.where) { if (seen.has("s:" + r.id + "|")) continue; seen.add("s:" + r.id + "|"); secs.push({ kind: "section", key: "s:" + r.id + "|", title: r.label, sub: r.group, go: close("s:" + r.id + "|", () => onPick({ id: r.id })) }); }
      else if (words.length) { seen.add(key); sets.push({ kind: "setting", key, title: r.where.split(" → ").pop() || r.where, sub: r.label + " → " + r.where, go: close(key, () => onPick({ id: r.id, path: r.path })) }); }
    }
    // Nothing typed yet: what was opened last, then the actions and every section.
    if (!words.length) { const all = [...acts, ...secs], last = recent.map((k) => all.find((h) => h.key === k)).filter(Boolean) as Hit[]; return [...last.map((h) => ({ ...h, key: "r:" + h.key, sub: h.sub ? "Recent · " + h.sub : "Recent" })), ...acts, ...secs]; }
    return [...acts.slice(0, 5), ...secs.slice(0, 8), ...sets.slice(0, 40)];
  }, [open, q, index, commands]);
  useEffect(() => { setAt(0); }, [q]);
  useEffect(() => { list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" }); }, [at]);
  if (!open) return null;
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setAt((n) => Math.min(hits.length - 1, n + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAt((n) => Math.max(0, n - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); hits[at]?.go(); }
  };
  const HEAD = { action: "Actions", section: "Sections", setting: "Settings inside sections" } as const;
  return (
    <div className="fixed inset-0 z-[150] flex items-start justify-center bg-black/55 px-3 pt-[10vh]" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div role="dialog" aria-modal="true" aria-label="Search the admin" className="flex max-h-[70vh] w-full max-w-[600px] flex-col overflow-hidden rounded-2xl border border-ink-600 bg-ink-900 shadow-2xl" onKeyDown={key}>
        <div className="flex items-center gap-3 border-b border-ink-700 px-4">
          <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="flex-none text-ink-400"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input ref={box} autoFocus type="text" role="combobox" aria-expanded="true" aria-controls="palette-list" aria-activedescendant={hits[at] ? "palette-" + at : undefined} autoComplete="off" spellCheck={false} value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Find a setting, a section or an action" className="min-w-0 flex-1 border-0 bg-transparent py-4 text-[16px] text-ink-100 outline-none placeholder:text-ink-500" />
          <kbd className="flex-none rounded-md border border-ink-600 px-1.5 py-0.5 text-[11px] font-semibold text-ink-400">Esc</kbd>
        </div>
        <ul ref={list} id="palette-list" role="listbox" aria-label="Results" className="scroll-thin flex-1 overflow-y-auto p-2">
          {hits.map((h, i) => { const first = i === 0 || hits[i - 1].kind !== h.kind || (h.key.startsWith("r:") !== hits[i - 1].key.startsWith("r:")); return (
            <li key={h.key} role="presentation">
              {first && <p className="px-2.5 pb-1 pt-2.5 text-[11.5px] font-bold text-ink-500">{h.key.startsWith("r:") ? "Opened lately" : HEAD[h.kind]}</p>}
              <button type="button" id={"palette-" + i} role="option" aria-selected={i === at} onMouseMove={() => setAt(i)} onClick={h.go}
                className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left ${i === at ? "bg-brand-500/20 text-ink-100" : "text-ink-200"}`}>
                <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-semibold">{h.title}</span>{h.sub && <span className="block truncate text-[12px] text-ink-400">{h.sub}</span>}</span>
                {h.keys && <kbd className="flex-none rounded-md border border-ink-600 px-1.5 py-0.5 text-[11px] font-semibold text-ink-400">{h.keys}</kbd>}
              </button>
            </li>
          ); })}
          {!hits.length && <li className="px-3 py-6 text-center text-[13.5px] text-ink-400">Nothing matches “{q}”. Try one word, like “phone”, “logo” or “colour”.</li>}
        </ul>
        <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-ink-700 px-4 py-2 text-[11.5px] text-ink-500"><span>↑ ↓ to move</span><span>Enter to open</span><span>{PALETTE_KEYS} opens this from anywhere</span></p>
      </div>
    </div>
  );
}
