// Website flows, canvas view: the same flow as the list, drawn as boxes joined by lines, from "A visitor arrives" to "Done".
// Drag a box to another place on the line; drag a step in from the side; press a box to set when it applies or take it out.
// A step that only applies under a condition is drawn with a dashed way round it: the path of everyone else. A split
// (two sides that rejoin) is one amber box here, moved as a unit; its two sides are changed in the list.
// It is a view of the same saved flow: nothing here is kept separately, and the list shows the same thing.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CONDS, STEPS, isSplit, stepId, type Flow, type Journey } from "../lib/flows";

const ICON: Record<string, string> = {
  cart: "M4 5h2l2 10h9l2-7H7M9 19h.01M17 19h.01", plus: "M12 5v14M5 12h14", user: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0", ask: "M4 5h16v11H9l-5 4zM9 9.5h6M9 12.5h3", pin: "M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.800 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4z",
  note: "M6 3h9l4 4v14H6zM9 12h7M9 16h5", shield: "M12 3l7 3v6c0 4.400-3 7.400-7 9-4-1.600-7-4.600-7-9V6zM9 12l2 2 4-4", pay: "M3 7h18v11H3zM3 11h18M7 15h3", ok: "M5 12.5l4.5 4.500L19 7.500", bell: "M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20a2 2 0 004 0",
  mail: "M4 6h16v12H4zM4 7l8 6 8-6", wait: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2", pick: "M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v5H4zM13 14h7v5h-7z",
};
const HUE: Record<string, string> = { pay: "#059669", tellme: "#d97706", mailcust: "#db2777", signin: "#7c3aed", code: "#7c3aed", verify: "#7c3aed", thanks: "#16a34a", confirm: "#16a34a", remind: "#0891b2", spam: "#64748b", consent: "#64748b" };
export function StepMark({ j, k, size = 28 }: { j: Journey; k: string; size?: number }) {
  return <span aria-hidden className="grid shrink-0 place-items-center rounded-lg text-white" style={{ width: size, height: size, background: HUE[k] || "#4f5fe8" }}><svg width={size * 0.58} height={size * 0.58} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ICON[STEPS[j][k]?.[2]] || ICON.ok} /></svg></span>;
}

const W = 172, H = 62, GX = 54, GY = 58, PAD = 26;
type Drag = { k: string; from: "node" | "box"; x: number; y: number; sx: number; sy: number; moved: boolean };

export function FlowCanvas({ j, flow, spare, conds, state, fixedLabel, met, onMove, onAdd, onRemove, onWhen }: {
  j: Journey; flow: Flow; spare: string[]; conds: string[];
  /** A step's standing on sites ("" when the journey isn't connected). */ state: (k: string) => "live" | "fixed" | "later" | "";
  fixedLabel: string; /** The test run: which steps the pretend visitor meets. */ met: Record<string, boolean>;
  onMove: (k: string, to: number) => void; onAdd: (k: string, at: number) => void; onRemove: (k: string) => void; onWhen: (k: string, when: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null), [wide, setWide] = useState(760), [sel, setSel] = useState(""), [drag, setDrag] = useState<Drag | null>(null);
  useLayoutEffect(() => { const el = box.current; if (!el) return; const f = () => setWide(el.clientWidth); f(); const ro = new ResizeObserver(f); ro.observe(el); return () => ro.disconnect(); }, []);
  useEffect(() => { if (sel && !flow.steps.some((s) => stepId(s) === sel)) setSel(""); }, [flow, sel]);
  // The line runs left to right, then back right to left on the next row, so every join is short.
  const seq = ["@start", ...flow.steps.map(stepId), "@end"], cols = Math.max(1, Math.floor((wide - PAD * 2 + GX) / (W + GX))), rows = Math.ceil(seq.length / cols);
  const used = Math.min(cols, seq.length) * (W + GX) - GX, off = Math.max(PAD, (wide - used) / 2);
  const pos = (i: number) => { const r = Math.floor(i / cols), c = i % cols; return { x: off + (r % 2 ? Math.min(cols, seq.length) - 1 - c : c) * (W + GX), y: PAD + r * (H + GY), r }; };
  const mid = (i: number) => { const p = pos(i); return { x: p.x + W / 2, y: p.y + H / 2 }; };
  const tall = PAD * 2 + rows * H + (rows - 1) * GY;
  /** Where a dragged step would land: the join nearest the pointer (0: before the first step … n: after the last). */
  const nearest = (x: number, y: number) => { let best = 0, d = Infinity; for (let t = 0; t < seq.length - 1; t++) { const a = mid(t), b = mid(t + 1), gx = (a.x + b.x) / 2, gy = (a.y + b.y) / 2, q = (gx - x) ** 2 + (gy - y) ** 2; if (q < d) { d = q; best = t; } } return best; };
  const at = drag && drag.moved ? nearest(drag.x, drag.y) : -1;
  const local = (e: React.PointerEvent | PointerEvent) => { const r = box.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const down = (k: string, from: "node" | "box") => (e: React.PointerEvent) => { if (e.button) return; const p = local(e); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setDrag({ k, from, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false }); };
  const moveP = (e: React.PointerEvent) => { if (!drag) return; const p = local(e); setDrag({ ...drag, x: p.x, y: p.y, moved: drag.moved || Math.abs(p.x - drag.sx) + Math.abs(p.y - drag.sy) > 6 }); };
  const up = (e: React.PointerEvent) => {
    if (!drag) return; const d = drag; setDrag(null);
    if (!d.moved) { if (d.from === "node") setSel((s) => (s === d.k ? "" : d.k)); else { onAdd(d.k, flow.steps.length); setSel(d.k); } return; }
    const p = local(e), inside = p.x > -20 && p.x < wide + 20 && p.y > -20 && p.y < tall + 20; if (!inside) return;
    const t = nearest(p.x, p.y);
    if (d.from === "box") { onAdd(d.k, t); setSel(d.k); } else { const cur = flow.steps.findIndex((s) => stepId(s) === d.k); onMove(d.k, cur < t ? t - 1 : t); }
  };
  const short = (c: string) => CONDS[c][0].replace(/^the visitor |^they |^the ticket /, "");
  const L = (k: string) => (k.startsWith("@if:") ? "Split: " + short(k.slice(4)) : STEPS[j][k]?.[0] || k), step = flow.steps.find((s) => stepId(s) === sel);
  const join = (i: number) => { const a = pos(i), b = pos(i + 1); if (a.r === b.r) { const y = a.y + H / 2, x1 = a.x < b.x ? a.x + W : a.x, x2 = a.x < b.x ? b.x : b.x + W; return `M${x1} ${y} L${x2} ${y}`; } const x = a.x + W / 2; return `M${x} ${a.y + H} L${x} ${b.y}`; };
  return (
    <div className="flex min-w-0 flex-col gap-3" data-flow-canvas>
      <div ref={box} className="relative min-w-0 select-none overflow-hidden rounded-2xl border border-ink-700" style={{ height: tall, backgroundImage: "radial-gradient(rgb(var(--ink-600, 46 58 76) / .5) 1px, transparent 1.3px)", backgroundSize: "20px 20px", touchAction: drag ? "none" : undefined }}>
        <svg aria-hidden className="absolute inset-0" width={wide} height={tall} fill="none">
          {seq.slice(0, -1).map((_, i) => <path key={i} d={join(i)} stroke={at === i ? "rgb(var(--brand-400, 128 153 255))" : "rgb(var(--ink-500, 74 88 112))"} strokeWidth={at === i ? 3 : 1.6} />)}
          {/* a conditional step: the dashed way round it, for everyone it doesn't apply to */}
          {flow.steps.map((s, n) => { if (!s.when || isSplit(s)) return null; const p = pos(n + 1); return <path key={s.k} d={`M${p.x - 10} ${p.y + H / 2} C${p.x - 10} ${p.y - 26} ${p.x + W + 10} ${p.y - 26} ${p.x + W + 10} ${p.y + H / 2}`} stroke="#f59e0b" strokeWidth={1.5} strokeDasharray="5 5" />; })}
        </svg>
        {at >= 0 && (() => { const a = mid(at), b = mid(at + 1); return <span aria-hidden className="pointer-events-none absolute z-10 grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-brand-500 text-sm font-bold text-white shadow-lg ring-4 ring-brand-400/30" style={{ left: (a.x + b.x) / 2, top: (a.y + b.y) / 2 }}>+</span>; })()}
        {seq.map((k, i) => { const p = pos(i);
          if (k === "@start" || k === "@end") return <span key={k} className="absolute grid place-items-center rounded-full border border-ink-600 bg-ink-900 px-3 text-center text-[12px] font-bold text-ink-300" style={{ left: p.x + 16, top: p.y + 12, width: W - 32, height: H - 24 }}>{k === "@start" ? "A visitor arrives" : "Done"}</span>;
          const s = flow.steps[i - 1], split = isSplit(s), st = split ? "" : state(k), mine = drag?.k === k && drag.moved, skipped = !split && met[k] === false;
          return <button key={k} type="button" aria-pressed={sel === k} aria-label={split ? `${L(k)}, step ${i}, ${(s.yes || []).length} on one side and ${(s.no || []).length} on the other` : `${L(k)}, step ${i}${s.when ? ", only when " + CONDS[s.when][0] : ""}`} onPointerDown={down(k, "node")} onPointerMove={moveP} onPointerUp={up} onPointerCancel={() => setDrag(null)}
            onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); onMove(k, Math.max(0, i - 2)); } else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); onMove(k, Math.min(flow.steps.length - 1, i)); } }}
            className={`absolute flex cursor-grab items-center gap-2.5 rounded-2xl border bg-ink-900 px-2.5 text-left shadow-lg transition-[box-shadow,opacity] ${sel === k ? "border-brand-400 ring-4 ring-brand-400/20" : s.when ? "border-amber-400/70" : "border-ink-600 hover:border-ink-400"} ${mine ? "opacity-30" : skipped ? "opacity-45" : ""}`}
            style={{ left: p.x, top: p.y, width: W, height: H, touchAction: "none" }}>
            {split ? <span aria-hidden className="grid h-[30px] w-[30px] shrink-0 rotate-45 place-items-center rounded-md bg-amber-500 text-white"><svg className="-rotate-45" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 4v6a4 4 0 004 4h8M6 10v10M15 11l3 3-3 3" /></svg></span> : <StepMark j={j} k={k} size={30} />}
            <span className="min-w-0 flex-1"><b className="block overflow-hidden text-[12px] leading-[1.2] text-ink-100" style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{L(k)}</b>
              <span className={`flex items-center gap-1.5 truncate text-[11px] ${s.when ? "text-amber-300" : "text-ink-400"}`}>{st && <i aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${st === "live" ? "bg-emerald-400" : st === "fixed" ? "bg-ink-400" : "bg-amber-400"}`} />}<span className="truncate">{split ? `${(s.yes || []).length} step${(s.yes || []).length === 1 ? "" : "s"} · otherwise ${(s.no || []).length}` : skipped ? "Skipped in the test run" : s.when ? "Only when " + CONDS[s.when][0].replace(/^the visitor |^they |^the ticket /, "") : `Step ${i}`}</span></span></span>
          </button>; })}
        {drag && drag.moved && <span aria-hidden className="pointer-events-none absolute z-20 flex items-center gap-2 rounded-2xl border border-brand-400 bg-ink-900 px-2.5 text-[12.5px] font-bold text-ink-100 shadow-2xl" style={{ left: drag.x + 14, top: drag.y + 14, width: W, height: H, transform: "rotate(-2deg)", opacity: 0.92 }}>{!drag.k.startsWith("@if:") && <StepMark j={j} k={drag.k} size={30} />}<span className="truncate">{L(drag.k)}</span></span>}
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2 rounded-2xl border border-ink-700 p-3.5" aria-label="Steps not in this flow">
          <b className="text-[13px] text-ink-100">Steps not in this flow</b>
          {spare.length ? <div className="flex flex-wrap gap-2">{spare.map((k) => <div key={k} role="button" tabIndex={0} title={STEPS[j][k][1]} onPointerDown={down(k, "box")} onPointerMove={moveP} onPointerUp={up} onPointerCancel={() => setDrag(null)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onAdd(k, flow.steps.length); setSel(k); } }}
            className="flex cursor-grab select-none items-center gap-2 rounded-xl border border-dashed border-ink-600 px-2.5 py-1.5 text-[13px] font-semibold text-ink-200 hover:border-brand-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-400" style={{ touchAction: "none" }}><StepMark j={j} k={k} size={22} />{L(k)}</div>)}</div> : <span className="text-[12.5px] text-ink-400">Every step this journey has is in the flow.</span>}
          <span className="hint">Drag one onto a line, or press it to add it at the end.</span>
        </div>
        <div className="flex min-w-0 flex-col gap-2 rounded-2xl border border-ink-700 p-3.5" aria-label="The chosen step" aria-live="polite">
          {step && isSplit(step) ? <>
            <b className="text-[14px] text-amber-100">{L(stepId(step))}</b>
            {(["yes", "no"] as const).map((side) => <div key={side} className="text-[12.5px] text-ink-300"><b className="text-ink-100">{side === "yes" ? `When ${CONDS[step.when || ""][0]}` : `Otherwise (${CONDS[CONDS[step.when || ""][1]][0]})`}:</b> {(step[side] || []).map((x) => STEPS[j][x.k]?.[0] || x.k).join(", ") || "nothing extra"}</div>)}
            <span className="hint">Both sides rejoin at the next box. Change the two sides in the List view; here the split moves as one box.</span>
            <button type="button" className="btn btn-sm self-start" onClick={() => onRemove(stepId(step))}>Remove split</button>
          </> : step ? <>
            <div className="flex items-center gap-2.5"><StepMark j={j} k={step.k} size={30} /><div className="min-w-0"><b className="block text-[14px] text-ink-100">{L(step.k)}</b><span className="block text-[12px] text-ink-400">{STEPS[j][step.k][1]}</span></div></div>
            {state(step.k) && <span className={`self-start rounded-full px-2 py-0.5 text-[11px] font-semibold ${state(step.k) === "live" ? "bg-emerald-500/15 text-emerald-300" : state(step.k) === "fixed" ? "bg-ink-800 text-ink-300" : "bg-amber-500/15 text-amber-200"}`}>{state(step.k) === "live" ? "Sites follow this" : state(step.k) === "fixed" ? fixedLabel : "Not connected yet"}</span>}
            {conds.length > 0 && <label className="flex flex-col gap-1"><span className="label">When it applies</span><select className="input py-1.5 text-[13px]" value={step.when || ""} onChange={(e) => onWhen(step.k, e.target.value)}><option value="">Always</option>{conds.map((c) => <option key={c} value={c}>Only when {CONDS[c][0]}</option>)}</select></label>}
            <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-sm" disabled={state(step.k) === "fixed"} title={state(step.k) === "fixed" ? fixedLabel : undefined} onClick={() => onRemove(step.k)}>Take it out</button><span className="hint self-center">Arrow keys move the chosen box along the line.</span></div>
          </> : <><b className="text-[13px] text-ink-100">Press a box</b><span className="text-[12.5px] text-ink-400">to see what the step does, set when it applies, or take it out. Drag a box to move it along the line.</span></>}
        </div>
      </div>
    </div>
  );
}
