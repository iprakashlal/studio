// Settings → Website flows. For each website type, the journeys a visitor takes (lib/flows.ts): pick a ready-made flow or
// arrange the steps yourself (drag a row, or use its arrows), say when a step applies, and walk a pretend visitor through.
// Two views of the same flow: a list, and a canvas of boxes and lines (FlowCanvas).
// A connected journey (lib/flowlink.ts) is the Studio's Project defaults seen as a journey: sites follow it.
// The rules a flow must keep are checked as you go, and a flow that breaks one can't be saved.
import { useEffect, useMemo, useState } from "react";
import { FLOW_KINDS, FLOW_KIND_LABEL, JOURNEY_LABEL, KIND_JOURNEYS, STEPS, CONDS, SPLIT, checks, cleanFlows, condsFor, flowOf, inFlow, isSplit, recipes, runFlow, stepId, stepsFor, type Flow, type FlowKind, type FlowStep, type Flows, type Journey } from "../lib/flows";
import { featuresOf, flowFromDefaults, flowToDefaults, isLinked, linkOf, stepLink, type Feature } from "../lib/flowlink";
import { cleanPdefs, optIn, pdPaths, secOn, setFollow, withSeeds, type PdId, type ProjectDefaults } from "../lib/projdefaults";
import { clone, getP, setP } from "../lib/util";
import type { Studio, StudioIndex } from "../lib/studio";
import { explain } from "../lib/repo";
import { SkelSettingsBody, useToast } from "../ui/kit";
import { FlowCanvas, StepMark } from "./FlowCanvas";

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** One website's own flow, in the Studio's project editor: the same designer, reading and changing that project's own
 *  settings (its content) instead of the Studio's defaults. Until it is changed the website shows the Studio's flow. */
export type ProjectFlow = { kind: FlowKind; name: string; draft: any; onChange: () => void };
/** The sections of a website type's connected journeys (what a project makes its own when its flow is changed). */
const flowSections = (k: FlowKind) => [...new Set(KIND_JOURNEYS[k].flatMap((x) => { const l = linkOf(k, x); return l ? [...l.sections, ...Object.values(l.optional || {})] : []; }))];
/** Whether a project has a flow of its own (a part of its flow no longer follows the Studio's). */
export const ownFlow = (kind: FlowKind, draft: any) => !!draft?.flows || flowSections(kind).some((sec) => draft?.defaultsOff?.[sec] === true);

export function SettingsFlows({ studio, index, onIndex, project }: { studio: Studio; index: StudioIndex; onIndex: (i: StudioIndex) => void; project?: ProjectFlow }) {
  const toast = useToast();
  const [tick, setTick] = useState(0);
  // A connected journey (Store → Purchase) is read from the Studio's Project defaults, which is what sites follow: a step
  // switched there shows here, and saving here writes there (lib/flowlink.ts).
  const [defs, setDefs] = useState<ProjectDefaults | null>(null);
  useEffect(() => { if (project) { setDefs({}); return; } let on = true; withSeeds(cleanPdefs(index.pdefs)).then((d) => { if (on) setDefs(d); }).catch(() => { if (on) setDefs({}); }); return () => { on = false; }; }, [index.pdefs, !!project]); // eslint-disable-line react-hooks/exhaustive-deps
  /** The values of the sections a journey is connected to, or null when it isn't connected or a section is switched off. */
  // (a project: every section is read from the website's own content, which holds the Studio's values until it has its own)
  const secVal = (k: FlowKind, sec: string) => { if (project) return k === project.kind ? project.draft : undefined; const e = (defs?.[k] as any)?.[sec]; return secOn(e, sec as any) && e?.v != null ? e.v : undefined; };
  const valsOf = (k: FlowKind, x: Journey): Record<string, any> | null => { const l = linkOf(k, x); if (!l || !defs) return null; const out: Record<string, any> = {}; for (const sec of l.sections) { const v = secVal(k, sec); if (v === undefined) return null; out[sec] = v; } for (const sec of new Set(Object.values(l.optional || {}))) { const v = secVal(k, sec); if (v !== undefined) out[sec] = v; } return out; };
  /** A journey's sections that are off until switched on, and still off. */
  const offOf = (k: FlowKind, x: Journey) => [...new Set(Object.values(linkOf(k, x)?.optional || {}))].filter((sec) => secVal(k, sec) === undefined);
  const saved = useMemo(() => {
    const f = cleanFlows(project ? project.draft?.flows ?? index.flows : index.flows);
    for (const k of FLOW_KINDS) for (const x of KIND_JOURNEYS[k]) { const vals = valsOf(k, x); if (!vals) continue; const std = recipes(k, x)[0].flow, now = flowFromDefaults(k, x, flowOf(f, k, x), std, vals); if (f[k]?.[x] || !same(now, std)) (f[k] ||= {})[x] = now; }
    return f;
  }, [index.flows, defs, tick, project?.draft]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setWork(saved); }, [saved]);
  const [work, setWork] = useState<Flows>(saved), [kind, setKind] = useState<FlowKind>(project?.kind || "store"), [jRaw, setJ] = useState<Journey>("purchase"), [busy, setBusy] = useState(false);
  const [view, setView0] = useState<"list" | "canvas">(() => { try { return localStorage.getItem("studio-flow-view") === "canvas" ? "canvas" : "list"; } catch { return "list"; } });
  const setView = (v: "list" | "canvas") => { setView0(v); try { localStorage.setItem("studio-flow-view", v); } catch { /* private mode */ } };
  const [drag, setDrag] = useState<{ k: string; from: "list" | "box" } | null>(null), [over, setOver] = useState(-1), [facts, setFacts] = useState<string[]>([]);
  const j = KIND_JOURNEYS[kind].includes(jRaw) ? jRaw : KIND_JOURNEYS[kind][0];
  const link = linkOf(kind, j);
  const off = defs ? offOf(kind, j) : [];
  const stateWords = (l: string) => (l === "live" ? "Sites follow this" : l === "fixed" ? link?.fixedLabel || "" : l === "auto" ? link?.autoLabel || "Happens by itself" : l === "wait" ? "Follows once Customer accounts is on" : "Not connected yet");
  const flow = flowOf(work, kind, j), list = checks(kind, j, flow), good = list.every((c) => c.ok);
  const set = (f: Flow) => setWork((w) => ({ ...w, [kind]: { ...(w[kind] || {}), [j]: f } }));
  const L = (k: string) => STEPS[j][k][0];
  const spare = stepsFor(kind, j).filter((k) => !inFlow(flow, k)), conds = condsFor(kind, j);
  // (entries of the main line are told apart by stepId: a step's name, or a split's condition)
  const move = (k: string, to: number) => { const rest = flow.steps.filter((s) => stepId(s) !== k), cur = flow.steps.find((s) => stepId(s) === k) || { k }; rest.splice(Math.max(0, Math.min(rest.length, to)), 0, cur); set({ steps: rest }); };
  const drop = (i: number) => { if (drag) { const at = flow.steps.findIndex((s) => stepId(s) === drag.k); move(drag.k, at >= 0 && at < i ? i - 1 : i); } setDrag(null); setOver(-1); };
  // Splits: on a condition the visitor takes one side, otherwise the other, then both rejoin. One per condition.
  const asked = flow.steps.filter(isSplit).map((x) => x.when || ""), freeConds = conds.filter((c) => !asked.includes(c) && !asked.includes(CONDS[c][1]));
  const setSplit = (when: string, fn: (x: FlowStep) => FlowStep | null) => set({ steps: flow.steps.flatMap((x) => { if (!isSplit(x) || x.when !== when) return [x]; const n = fn(x); return n ? [n] : []; }) });
  /** Puts a step on one side of a split, taking it off the main line if it was there. */
  const intoSide = (when: string, side: "yes" | "no", k: string) => set({ steps: flow.steps.filter((x) => x.k !== k).map((x) => (isSplit(x) && x.when === when ? { ...x, [side]: [...(x[side] || []).filter((y) => y.k !== k), { k }] } : x)) });
  /** Takes a split away: its steps go back on the main line, where it was (a step that was on both sides once). */
  const dissolve = (when: string) => set({ steps: flow.steps.flatMap((x) => (isSplit(x) && x.when === when ? [...(x.yes || []), ...(x.no || [])].filter((y, i2, a) => a.findIndex((z) => z.k === y.k) === i2) : [x])) });
  const payWhen = flow.steps.find((x) => x.k === "pay")?.when;
  const standard: Flow = isLinked(kind, j) ? { steps: recipes(kind, j)[0].flow.steps.map((x) => (x.k === "pay" && payWhen ? { k: "pay", when: payWhen } : x)) } : recipes(kind, j)[0].flow;
  const dirty = !same(cleanFlows(work), saved);
  // every flow that was changed must keep its rules, not only the one on screen
  const broken = FLOW_KINDS.flatMap((k) => KIND_JOURNEYS[k].filter((x) => work[k]?.[x] && !checks(k, x, work[k]![x]!).every((c) => c.ok)).map((x) => `${FLOW_KIND_LABEL[k]} · ${JOURNEY_LABEL[x]}`));
  const save = async () => {
    setBusy(true);
    try {
      const next = cleanFlows(work);
      // connected journeys also go into the defaults sites follow: only a journey that was changed, and only a section it changes
      const acc: Record<string, any> = {}, writes: [string, string, any][] = [];
      for (const k of FLOW_KINDS) for (const x of KIND_JOURNEYS[k]) {
        const base = valsOf(k, x); if (!base || same(flowOf(next, k, x), flowOf(saved, k, x))) continue;
        const vals: Record<string, any> = {}; for (const sec of Object.keys(base)) vals[sec] = acc[k + "/" + sec] ?? base[sec];
        const out = flowToDefaults(k, x, flowOf(next, k, x), vals);
        // (a project: a part counts as changed only when the new flow writes it differently from the flow it had, so a part the change doesn't touch stays the Studio's)
        const was = project ? flowToDefaults(k, x, flowOf(saved, k, x), vals) : vals;
        for (const sec of Object.keys(out)) if (!same(out[sec], was[sec])) { acc[k + "/" + sec] = out[sec]; const at = writes.findIndex((w) => w[0] === k && w[1] === sec); if (at >= 0) writes[at][2] = out[sec]; else writes.push([k, sec, out[sec]]); }
      }
      if (project) {
        // This website only: the parts of its settings the flow changes become its own (Custom), and the flow is kept with it.
        const c = project.draft, k = project.kind;
        for (const [, sec, v] of writes.filter((w) => w[0] === k)) {
          for (const p of pdPaths(k, sec as PdId)) { const x = getP(v, p); if (x === undefined) { const at = p.split("."), last = at.pop()!, o = getP(c, at.join(".")); if (o && typeof o === "object") delete o[last]; } else setP(c, p, clone(x)); }
          setFollow(c, sec as PdId, false);
        }
        if (next[k]) c.flows = { [k]: next[k] }; else delete c.flows;
        project.onChange(); setTick((n) => n + 1);
        toast("Applied to this website. Save or publish the project to keep it.");
        setBusy(false); return;
      }
      onIndex(await studio.updateIndex((i) => {
        if (Object.keys(next).length) i.flows = next; else delete i.flows;
        for (const [k, sec, v] of writes) { const st: any = ((i as any).pdefs ||= {})[k] ||= {}; st[sec] = { ...(st[sec] || {}), v }; }
      }, "Update website flows"));
      toast(writes.length ? "Saved. Sites follow the change when they are next opened, published or pushed." : "Saved. The flows are kept with the Studio's settings.");
    } catch (e) { toast(explain(e), "bad"); }
    setBusy(false);
  };
  /* The whole-feature switches of this type (Login accounts, Payment): where each stands, and switching it. In Settings
     it is the Studio's default for every site of the type; in a project it is that website's own. */
  const featOn = (f: Feature) => { const v = project ? project.draft : secVal(kind, f.sec); return v !== undefined && (getP(v, f.path) === true) === f.on; };
  const featFollowed = (f: Feature) => !!project || secVal(kind, f.sec) !== undefined;
  const setFeat = async (f: Feature, to: boolean) => {
    const val = to === f.on;
    if (project) { setP(project.draft, f.path, val); setFollow(project.draft, f.sec as PdId, false); project.onChange(); setTick((n) => n + 1); toast(`${f.label} ${to ? "on" : "off"} for this website. Save or publish the project to keep it.`); return; }
    setBusy(true);
    try {
      onIndex(await studio.updateIndex((i) => { const st: any = ((i as any).pdefs ||= {})[kind] ||= {}, was: any = st[f.sec] || {}, v = clone(was.v ?? (defs?.[kind] as any)?.[f.sec]?.v ?? {}); setP(v, f.path, val);
        st[f.sec] = { ...was, v, ...(optIn(f.sec as PdId) && to ? { on: true } : {}) }; }, `${f.label} ${to ? "on" : "off"} for ${FLOW_KIND_LABEL[kind]} websites`));
      toast(`${f.label} ${to ? "on" : "off"} for ${FLOW_KIND_LABEL[kind]} websites. Each changes at its next publish or Push update.`);
    } catch (e) { toast(explain(e), "bad"); }
    setBusy(false);
  };
  /** A project goes back to the Studio's flow: its parts follow the Studio's defaults again, and its own flow is dropped. */
  const useStudioFlow = () => { if (!project) return; const c = project.draft; for (const sec of flowSections(project.kind)) { setFollow(c, sec as PdId, true);
      // (a group the change had made, now empty again, goes too: the content is as it was)
      for (const p of pdPaths(project.kind, sec as PdId)) { const at = p.split("."); while (at.length > 1) { at.pop(); const o = getP(c, at.join(".")); if (!o || typeof o !== "object" || Array.isArray(o) || Object.keys(o).length) break; const up = at.length > 1 ? getP(c, at.slice(0, -1).join(".")) : c; if (up && typeof up === "object") delete up[at[at.length - 1]]; } } }
    delete c.flows; project.onChange(); setTick((n) => n + 1); toast("This website follows the Studio's flow again. Save or publish the project to keep it."); };
  // a pretend visitor: one side of each pair of conditions
  const pairs = conds.filter((c) => conds.indexOf(CONDS[c][1]) > conds.indexOf(c)).map((c) => [c, CONDS[c][1]] as const);
  const fact = (a: string, b: string) => (facts.includes(b) ? b : a);
  const path = runFlow(flow, pairs.map(([a, b]) => fact(a, b)));
  // Where a dragged step would land is shown as a line between rows. A row takes the drop itself: its top half puts the
  // step before it, its bottom half after, so there is no thin target to hit.
  const Slot = ({ i }: { i: number }) => <li aria-hidden className={`rounded-lg text-center text-[11.5px] font-semibold transition-all ${drag && over === i ? "my-1 border border-dashed border-brand-400 bg-brand-500/15 py-1.5 text-brand-200" : "h-1.5"}`}>{drag && over === i ? "It goes here" : ""}</li>;
  const half = (e: React.DragEvent, i: number) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); return e.clientY < r.top + r.height / 2 ? i : i + 1; };
  const onRow = (i: number) => ({ onDragOver: (e: React.DragEvent) => { if (!drag) return; e.preventDefault(); setOver(half(e, i)); }, onDrop: (e: React.DragEvent) => { e.preventDefault(); drop(half(e, i)); } });
  // Until the Studio's defaults are read the flows can't be shown as sites have them: the page's outline meanwhile.
  if (!defs) return <SkelSettingsBody tab="flows" label="Reading the flows" />;
  const SplitBlock = ({ s: sp, i }: { s: FlowStep; i: number }) => {
    const when = sp.when || "", other = CONDS[when][1];
    const Side = ({ side, title }: { side: "yes" | "no"; title: string }) => { const mine = sp[side] || [], can = [...flow.steps.filter((x) => !isSplit(x)).map((x) => x.k), ...spare, ...(sp[side === "yes" ? "no" : "yes"] || []).map((x) => x.k)].filter((k, n, a) => a.indexOf(k) === n && !mine.some((x) => x.k === k));
      return <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1.5 rounded-xl border border-ink-700 bg-ink-950/40 p-2.5" aria-label={title}>
        <b className="text-[12px] text-ink-200">{title}</b>
        {mine.map((x, n) => <div key={x.k} className="flex items-center gap-2 rounded-lg border border-ink-700 bg-ink-900 px-2 py-1.5"><StepMark j={j} k={x.k} size={22} /><span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink-100">{L(x.k)}</span>
          <button type="button" className="btn btn-sm px-1.5" aria-label={`Move “${L(x.k)}” up on this side`} disabled={!n} onClick={() => setSplit(when, (y) => { const a = [...(y[side] || [])]; a.splice(n - 1, 0, a.splice(n, 1)[0]); return { ...y, [side]: a }; })}>↑</button>
          <button type="button" className="btn btn-sm px-1.5" aria-label={`Move “${L(x.k)}” down on this side`} disabled={n === mine.length - 1} onClick={() => setSplit(when, (y) => { const a = [...(y[side] || [])]; a.splice(n + 1, 0, a.splice(n, 1)[0]); return { ...y, [side]: a }; })}>↓</button>
          <button type="button" className="btn btn-sm px-1.5" aria-label={`Take “${L(x.k)}” off this side`} onClick={() => setSplit(when, (y) => ({ ...y, [side]: (y[side] || []).filter((z) => z.k !== x.k) }))}>×</button></div>)}
        {!mine.length && <span className="text-[12px] text-ink-400">Nothing extra: these visitors go straight on.</span>}
        {can.length > 0 && <select className="input py-1 text-[12.5px]" aria-label={`Add a step: ${title}`} value="" onChange={(e) => { if (e.target.value) intoSide(when, side, e.target.value); }}><option value="">Add a step to this side…</option>{can.map((k) => <option key={k} value={k}>{L(k)}{flow.steps.some((x) => x.k === k) ? " (moves here from the main line)" : ""}</option>)}</select>}
      </div>; };
    return <div className="flex flex-col gap-2 rounded-xl border border-amber-400/50 bg-amber-500/5 p-3" data-split={when}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink-800 text-[11.5px] font-bold text-ink-200">{i + 1}</span>
        <b className="text-[14px] text-amber-100">Split</b>
        <select className="input w-auto py-1 text-[12.5px]" aria-label="What the split asks" value={when} onChange={(e) => setSplit(when, (y) => ({ ...y, when: e.target.value }))}>{[when, ...freeConds].map((c) => <option key={c} value={c}>when {CONDS[c][0]}</option>)}</select>
        <span className="ml-auto flex gap-1">
          <button type="button" className="btn btn-sm px-2" aria-label="Move the split up" disabled={i === 0} onClick={() => move(stepId(sp), i - 1)}>↑</button>
          <button type="button" className="btn btn-sm px-2" aria-label="Move the split down" disabled={i === flow.steps.length - 1} onClick={() => move(stepId(sp), i + 1)}>↓</button>
          <button type="button" className="btn btn-sm" onClick={() => dissolve(when)}>Remove split</button></span>
      </div>
      <div className="flex flex-wrap gap-2"><Side side="yes" title={`When ${CONDS[when][0]}`} /><Side side="no" title={`Otherwise (${CONDS[other][0]})`} /></div>
      <span className="hint">Both sides rejoin at the next step. A step on both sides is met by everyone.{link ? " Sites switch a step on or off for everyone: they can't yet send visitors down two sides, so a step on either side is switched on." : ""}</span>
    </div>;
  };
  return (
    <div className="flex min-w-0 max-w-full flex-col gap-4" data-settings-flows>
      <p className="text-sm text-ink-300">{project ? `The journey a visitor takes on ${project.name}: ` : "The journey a visitor takes on each type of website: "}buying, an account, an enquiry, a booking. Choose a ready-made flow, or drag the steps into the order you want (or use a step's arrows) and say when a step applies.</p>
      <div className="flex flex-wrap items-center gap-2">
        {!project && <div className="flex flex-wrap rounded-xl border border-ink-600 p-0.5" role="radiogroup" aria-label="Website type">{FLOW_KINDS.map((k) => <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold ${kind === k ? "bg-brand-500 text-white" : "text-ink-300 hover:text-ink-100"}`}>{FLOW_KIND_LABEL[k]}</button>)}</div>}
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Journey">{KIND_JOURNEYS[kind].map((x) => <button key={x} type="button" role="radio" aria-checked={j === x} onClick={() => setJ(x)} className={`rounded-lg border px-3 py-1.5 text-[13px] font-semibold ${j === x ? "border-brand-400 bg-brand-500/15 text-ink-100" : "border-ink-600 text-ink-300 hover:bg-ink-800"}`}>{JOURNEY_LABEL[x]}{work[kind]?.[x] && !same(work[kind]![x], recipes(kind, x)[0].flow) ? " ·" : ""}</button>)}</div>
        <div className="ml-auto flex rounded-xl border border-ink-600 p-0.5" role="radiogroup" aria-label="View">{([["list", "List"], ["canvas", "Canvas"]] as const).map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={view === v} onClick={() => setView(v)} className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold ${view === v ? "bg-ink-700 text-ink-100" : "text-ink-300 hover:text-ink-100"}`}>{l}</button>)}</div>
      </div>
      {featuresOf(kind).length > 0 && <div className="grid min-w-0 gap-3 sm:grid-cols-2" data-flow-features>{featuresOf(kind).map((f) => { const on = featOn(f), followed = featFollowed(f); return (
        <section key={f.id} className="card flex min-w-0 flex-col gap-2 p-4" aria-label={f.label}>
          <div className="flex items-center gap-3"><h2 className="min-w-0 flex-1 text-[15px] font-extrabold text-ink-100">{f.label}</h2>
            <button type="button" role="switch" aria-checked={on} aria-label={`${f.label}: ${on ? "on" : "off"}`} disabled={busy || dirty} title={dirty ? "Save or discard your changes to the flow first" : undefined} onClick={() => void setFeat(f, !on)} className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50 ${on ? "bg-emerald-500" : "bg-ink-600"}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${on ? "left-[1.375rem]" : "left-0.5"}`} /></button>
            <span className={`w-7 text-[12.5px] font-bold ${on ? "text-emerald-300" : "text-ink-400"}`}>{on ? "On" : "Off"}</span></div>
          <p className="text-[13px] text-ink-300">{on ? f.about : f.whenOff}{!followed ? ` Not switched on in Project defaults yet for ${FLOW_KIND_LABEL[kind]} websites, so each keeps its own choice.` : ""}</p>
          <details className="text-[12.5px] text-ink-300"><summary className="cursor-pointer font-semibold text-ink-200">What it needs</summary><ul className="mt-1.5 flex list-disc flex-col gap-1 pl-5">{f.needs.map((n) => <li key={n}>{n}</li>)}</ul></details>
        </section>); })}</div>}
      {project ? <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-ink-700 bg-ink-900/60 px-3.5 py-2.5 text-[13px] text-ink-200" role="note">
          <p className="min-w-0 flex-1 basis-72 break-words">{ownFlow(project.kind, project.draft) ? <><b className="text-ink-100">This website has its own flow.</b> Other websites keep the Studio's flow (Settings → Website flows).</> : <><b className="text-ink-100">This website follows the Studio's flow</b> (Settings → Website flows). Change it here to give this website its own; the others stay as they are.</>}{link ? "" : " This journey is kept as a plan: the website keeps working as it does today until it is connected."}</p>
          <button type="button" className="btn btn-sm" disabled={busy || !ownFlow(project.kind, project.draft)} onClick={useStudioFlow}>Use the Studio's flow</button>
        </div>
      : link
        ? (valsOf(kind, j) ? <div className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-3.5 py-2.5 text-[13px] text-emerald-100" role="note">
            <p className="break-words"><b>Connected to {FLOW_KIND_LABEL[kind]} sites.</b> {link.says}</p>
            <p className="break-words"><b>A site changes at its next publish or Push update</b>, not the moment you save here.{link.notYet ? <> <b>Not connected yet:</b> {link.notYet} (it can be placed in the flow, but changes nothing on sites).</> : ""}{off.includes("accounts") ? <> <b>Sign in</b> follows this flow once Project defaults → Customer accounts is switched on; until then each shop keeps its own.</> : ""}</p>
            <details className="text-[12.5px] text-emerald-100/90"><summary className="cursor-pointer font-semibold">More about how this reaches sites</summary><p className="mt-1 break-words">These steps are the same switches as Project defaults → {link.where}, so a change in either place shows in both. A site whose own admin switched that section to “its own” keeps its own.{kind === "store" && j === "purchase" ? " The order of the checkout page's parts needs shops to be on a build that has it (Push update)." : ""}</p></details>
          </div>
          : defs ? <p className="break-words rounded-xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-2.5 text-[13px] text-amber-100" role="note"><b>Not reaching sites.</b> Project defaults → {link.where} is switched off for {FLOW_KIND_LABEL[kind]}{link.sections.some((x) => x === "booking" || x === "accounts" || x === "selling") ? " (Booking form, Customer accounts and Selling online are off until you switch them on)" : ""}, so each site keeps its own. Switch it on there to have sites follow this flow; until then this flow is only saved.</p>
          : <p className="hint" role="status">Reading the Studio's defaults…</p>)
        : <p className="break-words rounded-xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-2.5 text-[13px] text-amber-100" role="note"><b>Not connected to sites yet.</b> This journey is saved here, and {FLOW_KIND_LABEL[kind]} sites keep working as they do today until it is connected.</p>}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_21rem] xl:items-start">
        <section className="card flex min-w-0 flex-col gap-3 p-5" aria-label="The steps">
          <h2 className="text-lg font-extrabold text-ink-100">{FLOW_KIND_LABEL[kind]} · {JOURNEY_LABEL[j]}</h2>
          {view === "canvas" && <FlowCanvas j={j} flow={flow} spare={spare} conds={conds} fixedLabel={link?.fixedLabel || ""} state={(k) => (link ? stepLink(kind, j, k, off) : "")} words={stateWords} met={Object.fromEntries(path.map((p) => [p.k, p.met]))}
            onMove={move} onAdd={(k, at) => { const rest = flow.steps.filter((x) => stepId(x) !== k); rest.splice(Math.max(0, Math.min(rest.length, at)), 0, { k }); set({ steps: rest }); }} onRemove={(k) => (k.startsWith(SPLIT + ":") ? dissolve(k.slice(SPLIT.length + 1)) : set({ steps: flow.steps.filter((x) => x.k !== k) }))} onWhen={(k, when) => set({ steps: flow.steps.map((x) => (x.k === k ? (when ? { k, when } : { k }) : x)) })} />}
          {view === "list" && <>
          <ol className="flex flex-col" aria-label="Steps, in order" onDragOver={(e) => { if (drag && e.target === e.currentTarget) { e.preventDefault(); setOver(flow.steps.length); } }} onDrop={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); drop(flow.steps.length); } }}>
            <Slot i={0} />
            {flow.steps.map((s, i) => isSplit(s) ? <li key={stepId(s)} className="contents"><SplitBlock s={s} i={i} /><ol className="contents"><Slot i={i + 1} /></ol></li> : <li key={s.k} className="contents"><div draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", s.k); setDrag({ k: s.k, from: "list" }); }} onDragEnd={() => { setDrag(null); setOver(-1); }} {...onRow(i)}
              className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border bg-ink-900 px-3 py-2.5 ${drag?.k === s.k ? "border-brand-400 opacity-50" : s.when ? "border-amber-400/50" : "border-ink-700"}`}>
              <span aria-hidden title="Drag to move" className="cursor-grab select-none px-0.5 text-ink-500">⋮⋮</span>
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink-800 text-[11.5px] font-bold text-ink-200">{i + 1}</span>
              <StepMark j={j} k={s.k} />
              <span className="min-w-0 flex-1 basis-40"><b className="flex flex-wrap items-center gap-x-2 text-[14px] text-ink-100">{L(s.k)}{isLinked(kind, j) && (() => { const l = stepLink(kind, j, s.k, off); return <span className={`rounded-full px-1.5 text-[10.5px] font-semibold ${l === "live" ? "bg-emerald-500/15 text-emerald-300" : l === "fixed" || l === "auto" ? "bg-ink-800 text-ink-300" : "bg-amber-500/15 text-amber-200"}`}>{stateWords(l)}</span>; })()}</b><span className="block text-[12px] text-ink-400">{STEPS[j][s.k][1]}{kind === "store" && j === "purchase" && s.k === "pay" ? (s.when === "online" ? " Pay on delivery is offered." : " Pay on delivery is not offered.") : ""}</span></span>
              {conds.length > 0 && <select aria-label={`When “${L(s.k)}” applies`} className="input w-auto py-1.5 text-[12.5px]" value={s.when || ""} onChange={(e) => set({ steps: flow.steps.map((x) => (x.k === s.k ? (e.target.value ? { k: x.k, when: e.target.value } : { k: x.k }) : x)) })}><option value="">Always</option>{conds.map((c) => <option key={c} value={c}>Only when {CONDS[c][0]}</option>)}</select>}
              <span className="flex shrink-0 gap-1">
                <button type="button" className="btn btn-sm px-2" aria-label={`Move “${L(s.k)}” up`} disabled={i === 0} onClick={() => move(s.k, i - 1)}>↑</button>
                <button type="button" className="btn btn-sm px-2" aria-label={`Move “${L(s.k)}” down`} disabled={i === flow.steps.length - 1} onClick={() => move(s.k, i + 1)}>↓</button>
                <button type="button" className="btn btn-sm px-2" aria-label={`Take “${L(s.k)}” out`} disabled={stepLink(kind, j, s.k) === "fixed"} title={stepLink(kind, j, s.k) === "fixed" ? link?.fixedLabel : undefined} onClick={() => set({ steps: flow.steps.filter((x) => x.k !== s.k) })}>×</button>
              </span>
            </div><ol className="contents"><Slot i={i + 1} /></ol></li>)}
          </ol>
          {freeConds.length > 0 && <button type="button" className="btn btn-sm self-start" onClick={() => set({ steps: [...flow.steps, { k: SPLIT, when: freeConds[0], yes: [], no: [] }] })}>+ Add a split</button>}
          {spare.length > 0 && <div className="flex flex-col gap-2 border-t border-ink-700 pt-3"><h3 className="text-[13px] font-extrabold text-ink-100">Steps not in this flow <span className="font-normal text-ink-400">drag one in, or press it to add it at the end</span></h3>
            <div className="flex flex-wrap gap-2">{spare.map((k) => <div key={k} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); set({ steps: [...flow.steps, { k }] }); } }} draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", k); setDrag({ k, from: "box" }); }} onDragEnd={() => { setDrag(null); setOver(-1); }} onClick={() => set({ steps: [...flow.steps, { k }] })}
              className="flex cursor-grab select-none items-center gap-2 rounded-xl border border-dashed border-ink-600 px-2.5 py-1.5 text-[13px] font-semibold text-ink-200 hover:border-brand-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-400" title={STEPS[j][k][1]}><StepMark j={j} k={k} size={22} />{L(k)}</div>)}</div></div>}
          </>}
        </section>
        <div className="flex min-w-0 flex-col gap-4">
          <section className="card flex flex-col gap-2 p-5" aria-label="Ready-made flows"><h2 className="text-[15px] font-extrabold text-ink-100">Ready-made flows</h2>
            {recipes(kind, j).map((r0) => {
              // on a connected journey a ready-made flow keeps whether pay on delivery is offered: that is its own decision
              const payNow = flow.steps.find((x) => x.k === "pay")?.when, r = isLinked(kind, j) ? { ...r0, flow: { steps: r0.flow.steps.map((x) => (x.k === "pay" ? (payNow ? { k: "pay", when: payNow } : { k: "pay" }) : x)) } } : r0;
              const on = same(r.flow, flow); return <button key={r.name} type="button" aria-pressed={on} onClick={() => set(r.flow)} className={`flex flex-col gap-0.5 rounded-xl border px-3 py-2.5 text-left ${on ? "border-brand-400 bg-brand-500/15" : "border-ink-700 hover:bg-ink-800"}`}><b className="text-[13.5px] text-ink-100">{r.name}{on && <span className="ml-2 text-[11px] font-semibold text-brand-300">In use</span>}</b><span className="text-[12px] text-ink-300">{r.about}</span></button>; })}
          </section>
          <section className={`card flex flex-col gap-2 p-5 ${good ? "" : "border-amber-400/60"}`} aria-label="Checks" aria-live="polite"><h2 className="text-[15px] font-extrabold text-ink-100">{good ? "This flow keeps every rule" : "This flow breaks a rule"}</h2>
            <ul className="flex flex-col gap-1.5 text-[12.5px]">{list.map((c) => <li key={c.text} className={`flex gap-2 ${c.ok ? "text-ink-300" : "font-semibold text-amber-200"}`}><span aria-hidden className={c.ok ? "text-emerald-400" : "text-amber-300"}>{c.ok ? "✓" : "!"}</span><span>{c.text}{c.ok ? "" : ". Not as it stands."}</span></li>)}</ul>
          </section>
          <section className="card flex flex-col gap-2.5 p-5" aria-label="Test run"><h2 className="text-[15px] font-extrabold text-ink-100">Test run</h2>
            {pairs.length > 0 ? <div className="flex flex-col gap-1.5"><span className="text-[12px] text-ink-400">A pretend visitor. Nothing is ordered, charged or sent.</span>{pairs.map(([a, b]) => <div key={a} className="flex rounded-lg border border-ink-600 p-0.5 text-[12px]" role="radiogroup" aria-label="About the visitor">{[a, b].map((c) => <button key={c} type="button" role="radio" aria-checked={fact(a, b) === c} onClick={() => setFacts((f) => [...f.filter((x) => x !== a && x !== b), c])} className={`flex-1 rounded-md px-2 py-1 font-semibold ${fact(a, b) === c ? "bg-ink-700 text-ink-100" : "text-ink-400"}`}>{CONDS[c][0].replace(/^the visitor |^they |^the ticket /, "")}</button>)}</div>)}</div>
              : <span className="text-[12px] text-ink-400">Every visitor meets the same steps in this journey.</span>}
            <ol className="ml-1.5 flex flex-col border-l-2 border-ink-700">{path.map((p, i) => <li key={p.k + i} className={`relative py-1 pl-4 text-[13px] ${p.met ? "text-ink-100" : "text-ink-500 line-through"}`}><span aria-hidden className={`absolute -left-[7px] top-2 h-3 w-3 rounded-full border-2 ${p.met ? "border-emerald-400 bg-emerald-400" : "border-dashed border-ink-500 bg-ink-900"}`} />{L(p.k)}{!p.met && <span className="ml-2 text-[11px] no-underline">skipped</span>}<span className="sr-only">{`, step ${i + 1}`}</span></li>)}</ol>
          </section>
        </div>
      </div>
      <div className="card sticky bottom-3 z-10 flex flex-wrap items-center gap-2 px-4 py-3">
        <span className="min-w-0 flex-1 basis-56 text-[13px] text-ink-300" role="status">{broken.length ? `Can't be saved yet: ${broken.join(", ")} ${broken.length === 1 ? "breaks" : "break"} a rule.` : dirty ? (project ? "Changed, not applied yet." : "Changed, not saved yet.") : project ? "Nothing to apply." : "Saved."}</span>
        <button type="button" className="btn btn-sm" disabled={busy || same(flow, standard)} onClick={() => set(standard)}>Back to standard</button>
        <button type="button" className="btn btn-sm" disabled={busy || !dirty} onClick={() => setWork(saved)}>Discard changes</button>
        <button type="button" className="btn btn-pri btn-sm" disabled={busy || !dirty || broken.length > 0} onClick={save}>{busy ? "Saving…" : project ? "Apply to this website" : "Save flows"}</button>
      </div>
    </div>
  );
}
