// Website flows, canvas view: the same flow as the list, drawn as boxes joined by lines, from "A visitor arrives" to "Done".
// Drag a box to another place on the line; drag a step in from the side; press a box to set when it applies or take it out.
// A step that only applies under a condition is drawn with a dashed way round it: the path of everyone else.
// A split is drawn as it is: the line forks at a diamond into two lanes, one per side, and the lanes meet again. The
// diamond moves the whole split; what is on each side is changed in the list.
// It is a view of the same saved flow: nothing here is kept separately, and the list shows the same thing.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CONDS, STEPS, isSplit, stepId, type Flow, type FlowStep, type Journey } from "../lib/flows";

const ICON: Record<string, string> = {
  cart: "M4 5h2l2 10h9l2-7H7M9 19h.01M17 19h.01", plus: "M12 5v14M5 12h14", user: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0", ask: "M4 5h16v11H9l-5 4zM9 9.5h6M9 12.5h3", pin: "M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.800 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4z",
  note: "M6 3h9l4 4v14H6zM9 12h7M9 16h5", shield: "M12 3l7 3v6c0 4.400-3 7.400-7 9-4-1.600-7-4.600-7-9V6zM9 12l2 2 4-4", pay: "M3 7h18v11H3zM3 11h18M7 15h3", ok: "M5 12.5l4.5 4.500L19 7.500", bell: "M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20a2 2 0 004 0",
  mail: "M4 6h16v12H4zM4 7l8 6 8-6", wait: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2", pick: "M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v5H4zM13 14h7v5h-7z",
};
const HUE: Record<string, string> = { pay: "#059669", tellme: "#d97706", mailcust: "#db2777", signin: "#7c3aed", code: "#7c3aed", verify: "#7c3aed", thanks: "#16a34a", confirm: "#16a34a", remind: "#0891b2", spam: "#64748b", consent: "#64748b" };
export function StepMark({ j, k, size = 28 }: { j: Journey; k: string; size?: number }) {
  return <span aria-hidden className="grid shrink-0 place-items-center rounded-lg text-white" style={{ width: size, height: size, background: HUE[k] || "#4f5fe8" }}><svg width={size * 0.58} height={size * 0.58} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ICON[STEPS[j][k]?.[2]] || ICON.ok} /></svg></span>;
}


const W = 172, H = 62, GX = 54, GY = 46, PAD = 26, LG = 20, FK = 22, LBL = 18;
type Drag = { k: string; from: "node" | "box"; x: number; y: number; sx: number; sy: number; moved: boolean };
/** One entry of the line as it is laid out: where it starts, how many columns it takes, and the height of the line it sits on. */
type Unit = { id: string; s?: FlowStep; split: boolean; cols: number; x: number; cy: number; top: number; band: number };

export function FlowCanvas({ j, flow, spare, conds, state, words, fixedLabel, met, onMove, onAdd, onRemove, onWhen }: {
  j: Journey; flow: Flow; spare: string[]; conds: string[];
  /** A step's standing on sites ("" when the journey isn't connected), and the words for it. */ state: (k: string) => "live" | "fixed" | "auto" | "wait" | "later" | ""; words: (state: string) => string;
  fixedLabel: string; /** The test run: which steps the pretend visitor meets. */ met: Record<string, boolean>;
  onMove: (k: string, to: number) => void; onAdd: (k: string, at: number) => void; onRemove: (k: string) => void; onWhen: (k: string, when: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null), [wide, setWide] = useState(760), [sel, setSel] = useState(""), [drag, setDrag] = useState<Drag | null>(null);
  useLayoutEffect(() => { const el = box.current; if (!el) return; const f = () => setWide(el.clientWidth); f(); const ro = new ResizeObserver(f); ro.observe(el); return () => ro.disconnect(); }, []);
  useEffect(() => { if (sel && !flow.steps.some((s) => stepId(s) === sel)) setSel(""); }, [flow, sel]);
  // The line runs left to right and carries on underneath when it runs out of room. A line that holds a split is two lanes tall.
  const fit = Math.max(1, Math.floor((wide - PAD * 2 + GX) / (W + GX)));
  const raw: { id: string; s?: FlowStep; split: boolean; cols: number }[] = [{ id: "@start", split: false, cols: 1 }, ...flow.steps.map((s) => ({ id: stepId(s), s, split: isSplit(s), cols: isSplit(s) ? Math.max(1, (s.yes || []).length, (s.no || []).length) : 1 })), { id: "@end", split: false, cols: 1 }];
  const bands: (typeof raw)[] = []; { let cur: typeof raw = [], n = 0; for (const u of raw) { if (n && n + u.cols > fit) { bands.push(cur); cur = []; n = 0; } cur.push(u); n += u.cols; } if (cur.length) bands.push(cur); }
  const most = Math.max(...bands.map((b) => b.reduce((n, u) => n + u.cols, 0))), inner = Math.max(wide, PAD * 2 + most * (W + GX) - GX), off = Math.max(PAD, (inner - (most * (W + GX) - GX)) / 2);
  const units: Unit[] = []; let y = PAD;
  bands.forEach((b, bi) => { const two = b.some((u) => u.split), top = y + (two ? LBL : 0), h = two ? 2 * H + LG : H; let col = 0; for (const u of b) { units.push({ ...u, x: off + col * (W + GX), cy: top + h / 2, top, band: bi }); col += u.cols; } y = top + h + (two ? LBL : 0) + GY; });
  const tall = y - GY + PAD;
  const right = (u: Unit) => u.x + u.cols * (W + GX) - GX, inP = (u: Unit) => ({ x: u.split ? u.x - FK : u.id[0] === "@" && !u.s ? u.x + 16 : u.x, y: u.cy }), outP = (u: Unit) => ({ x: u.split ? right(u) + FK : u.id[0] === "@" && !u.s ? u.x + W - 16 : right(u), y: u.cy });
  /** The middle of the join after entry t: where a dragged box would land. */
  const gap = (t: number) => { const a = units[t], b = units[t + 1], o = outP(a), i = inP(b); return a.band === b.band ? { x: (o.x + i.x) / 2, y: o.y } : { x: i.x - 18, y: i.y }; };
  const nearest = (x: number, yy: number) => { let best = 0, d = Infinity; for (let t = 0; t < units.length - 1; t++) { const g = gap(t), q = (g.x - x) ** 2 + (g.y - yy) ** 2; if (q < d) { d = q; best = t; } } return best; };
  const at = drag && drag.moved ? nearest(drag.x, drag.y) : -1;
  const local = (e: React.PointerEvent | PointerEvent) => { const r = box.current!.getBoundingClientRect(); return { x: e.clientX - r.left + box.current!.scrollLeft, y: e.clientY - r.top }; };
  const down = (k: string, from: "node" | "box") => (e: React.PointerEvent) => { if (e.button) return; const p = local(e); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setDrag({ k, from, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false }); };
  const moveP = (e: React.PointerEvent) => { if (!drag) return; const p = local(e); setDrag({ ...drag, x: p.x, y: p.y, moved: drag.moved || Math.abs(p.x - drag.sx) + Math.abs(p.y - drag.sy) > 6 }); };
  const up = (e: React.PointerEvent) => {
    if (!drag) return; const d = drag; setDrag(null);
    if (!d.moved) { if (d.from === "node") setSel((s) => (s === d.k ? "" : d.k)); else { onAdd(d.k, flow.steps.length); setSel(d.k); } return; }
    const p = local(e), inside = p.x > -20 && p.x < inner + 20 && p.y > -20 && p.y < tall + 20; if (!inside) return;
    const t = nearest(p.x, p.y);
    if (d.from === "box") { onAdd(d.k, t); setSel(d.k); } else { const cur = flow.steps.findIndex((s) => stepId(s) === d.k); onMove(d.k, cur < t ? t - 1 : t); }
  };
  const short = (c: string) => CONDS[c][0].replace(/^the visitor |^they |^the ticket /, "");
  const L = (k: string) => (k.startsWith("@if:") ? "Split: " + short(k.slice(4)) : STEPS[j][k]?.[0] || k), step = flow.steps.find((s) => stepId(s) === sel);
  /** The line from one entry to the next: straight along a line, and round the end to the start of the line underneath. */
  const join = (t: number) => { const a = units[t], b = units[t + 1], o = outP(a), i = inP(b); if (a.band === b.band) return `M${o.x} ${o.y} L${i.x} ${i.y}`; const my = (Math.max(o.y, a.top) + i.y) / 2 + 6; return `M${o.x} ${o.y} L${o.x + 14} ${o.y} Q${o.x + 24} ${o.y} ${o.x + 24} ${o.y + 10} L${o.x + 24} ${my - 10} Q${o.x + 24} ${my} ${o.x + 14} ${my} L${i.x - 14} ${my} Q${i.x - 24} ${my} ${i.x - 24} ${my + 10} L${i.x - 24} ${i.y - 10} Q${i.x - 24} ${i.y} ${i.x - 14} ${i.y} L${i.x} ${i.y}`; };
  /** A split's own lines: out from the fork along each lane, through that lane's boxes, and in to where the lanes meet. */
  const lanes = (u: Unit) => (["yes", "no"] as const).map((side, li) => { const n = (u.s![side] || []).length, ly = u.top + li * (H + LG) + H / 2, x0 = u.x, x1 = right(u), f = inP(u), m = outP(u);
    let d = `M${f.x} ${f.y} C${f.x + FK * 0.7} ${f.y} ${x0 - FK * 0.7} ${ly} ${x0} ${ly}`;
    for (let c = 0; c < n; c++) d += ` M${x0 + c * (W + GX) + W} ${ly} L${c === n - 1 ? x1 : x0 + (c + 1) * (W + GX)} ${ly}`;
    if (!n) d += ` L${x1} ${ly}`;
    return d + ` M${x1} ${ly} C${x1 + FK * 0.7} ${ly} ${m.x - FK * 0.7} ${m.y} ${m.x} ${m.y}`; });
  const stepBox = (k: string, s: FlowStep, x: number, top: number, n: number, lane?: boolean) => { const st = state(k), mine = !lane && drag?.k === k && drag.moved, skipped = met[k] === false, on = lane ? false : sel === k;
    return <button key={(lane ? "l" + n + ":" : "") + k} type="button" aria-pressed={lane ? undefined : on} aria-label={lane ? `${L(k)}, on one side of the split` : `${L(k)}, step ${n}${s.when ? ", only when " + CONDS[s.when][0] : ""}`} {...(lane ? { onClick: () => setSel(units.find((u) => u.split && [...(u.s!.yes || []), ...(u.s!.no || [])].includes(s))?.id || "") } : { onPointerDown: down(k, "node"), onPointerMove: moveP, onPointerUp: up, onPointerCancel: () => setDrag(null), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); onMove(k, Math.max(0, n - 2)); } else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); onMove(k, Math.min(flow.steps.length - 1, n)); } } })}
      className={`absolute flex items-center gap-2.5 rounded-2xl border bg-ink-900 px-2.5 text-left shadow-lg transition-[box-shadow,opacity] ${lane ? "border-amber-400/40" : "cursor-grab"} ${on ? "border-brand-400 ring-4 ring-brand-400/20" : s.when ? "border-amber-400/70" : lane ? "" : "border-ink-600 hover:border-ink-400"} ${mine ? "opacity-30" : skipped ? "opacity-45" : ""}`}
      style={{ left: x, top, width: W, height: H, touchAction: lane ? undefined : "none" }}>
      <StepMark j={j} k={k} size={30} />
      <span className="min-w-0 flex-1"><b className="block overflow-hidden text-[12px] leading-[1.2] text-ink-100" style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{L(k)}</b>
        <span className={`flex items-center gap-1.5 truncate text-[11px] ${s.when ? "text-amber-300" : "text-ink-400"}`}>{st && <i aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${st === "live" ? "bg-emerald-400" : st === "fixed" || st === "auto" ? "bg-ink-400" : "bg-amber-400"}`} />}<span className="truncate">{skipped ? "Skipped in the test run" : s.when ? "Only when " + short(s.when) : lane ? "On this side" : `Step ${n}`}</span></span></span>
    </button>; };
  return (
    <div className="flex min-w-0 flex-col gap-3" data-flow-canvas>
      <div ref={box} className="relative min-w-0 select-none overflow-x-auto overflow-y-hidden rounded-2xl border border-ink-700" style={{ height: tall, backgroundImage: "radial-gradient(rgb(var(--ink-600, 46 58 76) / .5) 1px, transparent 1.3px)", backgroundSize: "20px 20px", touchAction: drag ? "none" : undefined }}>
        <svg aria-hidden className="absolute left-0 top-0" width={inner} height={tall} fill="none">
          {units.slice(0, -1).map((_, t) => <path key={t} d={join(t)} stroke={at === t ? "rgb(var(--brand-400, 128 153 255))" : "rgb(var(--ink-500, 74 88 112))"} strokeWidth={at === t ? 3 : 1.6} />)}
          {units.filter((u) => u.split).map((u) => lanes(u).map((d, li) => <path key={u.id + li} d={d} stroke="#f59e0b" strokeOpacity={0.75} strokeWidth={1.6} strokeDasharray={(u.s![li ? "no" : "yes"] || []).length ? undefined : "5 5"} />))}
          {/* a conditional step: the dashed way round it, for everyone it doesn't apply to */}
          {units.map((u) => (u.s && !u.split && u.s.when ? <path key={"w" + u.id} d={`M${u.x - 10} ${u.cy} C${u.x - 10} ${u.cy - H / 2 - 26} ${u.x + W + 10} ${u.cy - H / 2 - 26} ${u.x + W + 10} ${u.cy}`} stroke="#f59e0b" strokeWidth={1.5} strokeDasharray="5 5" /> : null))}
        </svg>
        {at >= 0 && (() => { const g = gap(at); return <span aria-hidden className="pointer-events-none absolute z-10 grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-brand-500 text-sm font-bold text-white shadow-lg ring-4 ring-brand-400/30" style={{ left: g.x, top: g.y }}>+</span>; })()}
        {units.map((u, i) => {
          if (!u.s) return <span key={u.id} className="absolute grid place-items-center rounded-full border border-ink-600 bg-ink-900 px-3 text-center text-[12px] font-bold text-ink-300" style={{ left: u.x + 16, top: u.cy - (H - 24) / 2, width: W - 32, height: H - 24 }}>{u.id === "@start" ? "A visitor arrives" : "Done"}</span>;
          if (!u.split) return stepBox(u.id, u.s, u.x, u.cy - H / 2, i);
          const s = u.s, f = inP(u), mine = drag?.k === u.id && drag.moved;
          return <div key={u.id} className={mine ? "opacity-30" : ""}>
            <button type="button" aria-pressed={sel === u.id} aria-label={`${L(u.id)}, step ${i}: drag to move the whole split`} onPointerDown={down(u.id, "node")} onPointerMove={moveP} onPointerUp={up} onPointerCancel={() => setDrag(null)}
              onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); onMove(u.id, Math.max(0, i - 2)); } else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); onMove(u.id, Math.min(flow.steps.length - 1, i)); } }}
              className={`absolute z-[5] grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 rotate-45 cursor-grab place-items-center rounded-md bg-amber-500 text-white shadow-lg ${sel === u.id ? "ring-4 ring-brand-400/50" : ""}`} style={{ left: f.x, top: f.y, touchAction: "none" }}>
              <svg aria-hidden className="-rotate-45" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M6 4v6a4 4 0 004 4h8M6 10v10M15 11l3 3-3 3" /></svg></button>
            <span aria-hidden className="absolute truncate text-[11px] font-bold text-amber-300" style={{ left: u.x, top: u.top - LBL + 1, maxWidth: u.cols * (W + GX) - GX }}>When {CONDS[s.when || ""][0]}</span>
            <span aria-hidden className="absolute truncate text-[11px] font-bold text-amber-300/80" style={{ left: u.x, top: u.top + 2 * H + LG + 3, maxWidth: u.cols * (W + GX) - GX }}>Otherwise ({CONDS[CONDS[s.when || ""][1]][0]})</span>
            {(["yes", "no"] as const).flatMap((side, li) => (s[side] || []).map((x, c) => stepBox(x.k, x, u.x + c * (W + GX), u.top + li * (H + LG), li * 100 + c, true)))}
            {(["yes", "no"] as const).map((side, li) => ((s[side] || []).length ? null : <span key={side} aria-hidden className="absolute -translate-y-1/2 rounded-full bg-ink-900 px-2 text-[10.5px] text-ink-400" style={{ left: u.x + 10, top: u.top + li * (H + LG) + H / 2 }}>straight on</span>))}
          </div>; })}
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
            <span className="hint">Both lanes meet again at the next box. Drag the diamond to move the whole split; change what is on each side in the List view.</span>
            <button type="button" className="btn btn-sm self-start" onClick={() => onRemove(stepId(step))}>Remove split</button>
          </> : step ? <>
            <div className="flex items-center gap-2.5"><StepMark j={j} k={step.k} size={30} /><div className="min-w-0"><b className="block text-[14px] text-ink-100">{L(step.k)}</b><span className="block text-[12px] text-ink-400">{STEPS[j][step.k][1]}</span></div></div>
            {state(step.k) && <span className={`self-start rounded-full px-2 py-0.5 text-[11px] font-semibold ${state(step.k) === "live" ? "bg-emerald-500/15 text-emerald-300" : state(step.k) === "fixed" || state(step.k) === "auto" ? "bg-ink-800 text-ink-300" : "bg-amber-500/15 text-amber-200"}`}>{words(state(step.k))}</span>}
            {conds.length > 0 && <label className="flex flex-col gap-1"><span className="label">When it applies</span><select className="input py-1.5 text-[13px]" value={step.when || ""} onChange={(e) => onWhen(step.k, e.target.value)}><option value="">Always</option>{conds.map((c) => <option key={c} value={c}>Only when {CONDS[c][0]}</option>)}</select></label>}
            <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-sm" disabled={state(step.k) === "fixed"} title={state(step.k) === "fixed" ? fixedLabel : undefined} onClick={() => onRemove(step.k)}>Take it out</button><span className="hint self-center">Arrow keys move the chosen box along the line.</span></div>
          </> : <><b className="text-[13px] text-ink-100">Press a box</b><span className="text-[12.5px] text-ink-400">to see what the step does, set when it applies, or take it out. Drag a box to move it along the line.</span></>}
        </div>
      </div>
    </div>
  );
}
