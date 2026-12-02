// Settings → Customer Payment Record: every customer who paid the Studio (DIY: Self edit, Assist, a switch to Assist, more
// change requests), one row per payment, with its project, gateway and payment ids. Each row can have a note, can be taken
// off the list once its project is finished or deleted, and can be refunded back to where the money came from (the same
// gateway, to the payer's own card, UPI or bank). Kept in the Studio's database (pay_records); refunds go through the worker.
import { useEffect, useMemo, useRef, useState } from "react";
import { cfCall } from "../lib/cfdb";
import { SkelRows, useConfirm, useToast } from "../ui/kit";

type Row = {
  ref: string; num: number; code: string; customer: string; email: string; kind: string; what: string; plan: string; gw: string; gwName: string; pid: string;
  amount: number; cur: string; at: string; project: string; projectName: string; projectState: "active" | "completed" | "deleted"; note: string;
  refund: { id?: string; status: string; amount?: number; full?: boolean; at?: string; by?: string; err?: string } | null; canDelete: boolean; canRefund: boolean;
};
const inr = (n: number) => "₹" + (+n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const when = (s: string) => { const d = new Date(s); return isNaN(+d) ? s : d.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); };
const STATE: Record<Row["projectState"], [string, string]> = { active: ["In progress", "border-amber-400/40 text-amber-200"], completed: ["Completed", "border-emerald-400/40 text-emerald-200"], deleted: ["Deleted", "border-ink-500 text-ink-300"] };

export function CustomerPayments({ api, scope }: { api: string; scope: string }) {
  const toast = useToast(), confirm = useConfirm();
  const [rows, setRows] = useState<Row[] | null>(null), [err, setErr] = useState(""), [q, setQ] = useState(""), [busy, setBusy] = useState("");
  const [noteOf, setNoteOf] = useState<{ ref: string; text: string } | null>(null), [refundOf, setRefundOf] = useState<{ ref: string; amount: string } | null>(null);
  const call = <T,>(b: any) => cfCall<T>(api, `/payrec?scope=${encodeURIComponent(scope)}`, { method: "POST", body: JSON.stringify(b) });
  const load = async () => { setErr(""); try { setRows((await call<{ rows: Row[] }>({ op: "list" })).rows); } catch (e: any) { setErr(e?.message || "The payments couldn't be loaded."); } };
  useEffect(() => { load(); }, [api, scope]);
  const run = async (ref: string, f: () => Promise<void>) => { setBusy(ref); try { await f(); await load(); } catch (e: any) { toast(e?.message || "That didn't work.", "bad"); await load(); } setBusy(""); };

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase(); if (!rows) return [];
    return t ? rows.filter((r) => [r.code, r.customer, r.email, r.projectName, r.gwName, r.pid, r.ref, r.note, r.what].some((x) => String(x || "").toLowerCase().includes(t))) : rows;
  }, [rows, q]);
  const total = (rows || []).reduce((a, r) => a + r.amount, 0), refunded = (rows || []).reduce((a, r) => a + (r.refund && r.refund.status !== "failed" && r.refund.status !== "requesting" ? +(r.refund.amount || 0) : 0), 0);

  const saveNote = (r: Row, text: string) => run(r.ref, async () => { await call({ op: "note", ref: r.ref, note: text }); setNoteOf(null); toast("Note saved."); });
  const del = async (r: Row) => {
    if (!r.canDelete) return;
    if (!(await confirm(`Take ${r.code}'s payment off the list?`, `${r.customer}, ${inr(r.amount)} through ${r.gwName}. Its project is ${STATE[r.projectState][0].toLowerCase()}. The payment itself (and any refund) stays with the gateway; this only removes the row here.`, "Remove", true))) return;
    run(r.ref, async () => { await call({ op: "delete", ref: r.ref }); toast("Removed from the list."); });
  };
  const refund = async (r: Row, amountText: string) => {
    const amt = Math.round(Number(amountText) * 100) / 100;
    if (!(amt > 0) || amt > r.amount) { toast(`Enter an amount from ₹1 to ${inr(r.amount)}.`, "bad"); return; }
    const full = amt === r.amount;
    if (!(await confirm(`Refund ${inr(amt)} to ${r.customer}?`, `${full ? "The whole payment" : `Part of the ${inr(r.amount)} payment`} goes back through ${r.gwName} to where it came from (their card, UPI or bank), usually within 5–7 working days. This can't be undone.`, `Refund ${inr(amt)}`, true))) return;
    run(r.ref, async () => { const j = await call<{ refund: Row["refund"] }>({ op: "refund", ref: r.ref, amount: amt }); setRefundOf(null); toast(`Refund of ${inr(amt)} sent to ${r.gwName}${j.refund?.status ? ` (${j.refund.status})` : ""}.`); });
  };

  const copy = (t: string) => { navigator.clipboard?.writeText(t).then(() => toast("Copied."), () => {}); };
  const counts = { all: rows?.length || 0, refundable: (rows || []).filter((r) => r.canRefund).length, refunded: (rows || []).filter((r) => r.refund && r.refund.status !== "failed").length };
  const [view, setView] = useState<"all" | "refundable" | "refunded">("all");
  // The page sits beside the Studio sidebar, so the screen width says nothing about the room the list has: measure the list itself.
  // wide = five aligned columns, mid = three columns with the amount and actions on a second line, narrow = one stacked block.
  const box = useRef<HTMLElement | null>(null), [room, setRoom] = useState(1200);
  useEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(([e]) => setRoom(e.contentRect.width)); ro.observe(el); setRoom(el.clientWidth); return () => ro.disconnect(); }, []);
  const mode: "wide" | "mid" | "narrow" = room >= 1140 ? "wide" : room >= 600 ? "mid" : "narrow";
  const W = mode === "wide";
  // one line per payment: the columns that fit, then icon buttons for the actions
  const cols = W ? "grid-cols-[minmax(0,1.3fr)_minmax(0,1.3fr)_10.5rem_5rem_7rem_6.5rem_9.25rem]" : "grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7rem_6.5rem_9.25rem]";
  const ic = (d: string) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
  const IC = { copy: "M9 9h11v11H9zM5 15V5a2 2 0 0 1 2-2h10", note: "M4 5h16v10l-5 5H4zM15 20v-5h5M8 9h8M8 12h4", refund: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5", trash: "M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" };
  const IBtn = ({ label, d, onClick, disabled, tone, dot }: { label: string; d: string; onClick: () => void; disabled?: boolean; tone?: string; dot?: boolean }) => (
    <button type="button" title={label} aria-label={label} disabled={disabled} onClick={onClick} className={`relative grid h-8 w-8 shrink-0 place-items-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-35 ${tone || "border-ink-700 text-ink-300 hover:border-ink-500 hover:text-ink-100"}`}>
      {ic(d)}{dot && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-brand-400" aria-hidden />}
    </button>
  );
  const list = shown.filter((r) => view === "all" || (view === "refundable" ? r.canRefund : !!r.refund && r.refund.status !== "failed"));

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink-300">Everyone who paid for a DIY website, one row per payment. Add a note, refund the money to where it came from, or take a row off the list once its project is completed or deleted.</p>
      {/* the totals */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {([["Payments", String(counts.all)], ["Received", inr(total)], ["Refunded", inr(refunded)]] as const).map(([k, v]) => (
          <div key={k} className="card flex min-w-0 flex-col gap-1 px-3 py-3 sm:px-5 sm:py-4"><span className="text-[10.5px] font-bold uppercase tracking-wider text-ink-400 sm:text-[11.5px]">{k}</span><span className="truncate font-display text-lg font-extrabold tabular-nums text-ink-100 sm:text-2xl">{rows ? v : "…"}</span></div>
        ))}
      </div>
      <section ref={box} className="card flex min-w-0 flex-col gap-4 p-4 sm:p-5" aria-label="Customer Payment Record">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="mr-auto text-[15px] font-extrabold">Customer Payment Record</h3>
          <div className="flex w-full rounded-xl border border-ink-700 p-0.5 text-[13px] sm:w-auto" role="tablist" aria-label="Show">
            {([["all", "All"], ["refundable", "Refundable"], ["refunded", "Refunded"]] as const).map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={view === k} onClick={() => setView(k)} className={`flex-1 rounded-lg px-3 py-1.5 font-semibold transition sm:flex-none ${view === k ? "bg-brand-500/20 text-ink-100" : "text-ink-400 hover:text-ink-100"}`}>{l}<span className="ml-1.5 text-ink-400 tabular-nums">{counts[k]}</span></button>
            ))}
          </div>
          <input className="input min-w-0 flex-[1_1_12rem] py-2 sm:w-72 sm:flex-none" aria-label="Search payments" placeholder="Search payments" value={q} onChange={(e) => setQ(e.target.value)} />
          <button type="button" className="btn btn-sm" onClick={load} disabled={!!busy}>Refresh</button>
        </div>
        {err ? <p className="text-sm text-amber-200">{err} <button type="button" className="text-brand-300 underline" onClick={load}>Try again</button></p>
          : !rows ? <SkelRows n={4} label="Loading payments" />
          : !rows.length ? <p className="rounded-xl border border-dashed border-ink-600 p-6 text-center text-sm text-ink-300">No payments yet. When a DIY customer pays, their payment shows here.</p>
          : <div className="flex flex-col overflow-hidden rounded-xl border border-ink-700/70">
            {!(mode === "narrow") && <div className={`grid items-center gap-3 bg-ink-900 px-4 py-2.5 text-[11.5px] font-bold uppercase tracking-wider text-ink-400 ${cols}`}>
              <span>Customer</span><span>Project</span>{W && <span>Payment</span>}{W && <span>Date</span>}<span>Status</span><span className="text-right">Amount</span><span className="text-right">Actions</span>
            </div>}
            {list.map((r) => {
              const failed = r.refund?.status === "failed", done = !!r.refund && !failed, ini = (r.customer || r.email || "?").trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
              const oid = r.ref.startsWith("studio:") ? "" : r.ref.replace(/^(cf|pe|st|pp):/, "");
              const status = <div className="flex min-w-0 items-center gap-1.5 whitespace-nowrap"><span className={`chip text-[11px] ${STATE[r.projectState][1]}`}>{STATE[r.projectState][0]}</span></div>;
              const acts = <div className="flex items-center justify-end gap-1.5">
                <IBtn label={r.pid ? `Copy payment id ${r.pid}` : "No payment id"} d={IC.copy} disabled={!r.pid} onClick={() => copy(r.pid)} />
                <IBtn label={r.note ? "Edit note" : "Add note"} d={IC.note} dot={!!r.note} disabled={busy === r.ref} onClick={() => setNoteOf({ ref: r.ref, text: r.note })} />
                <IBtn label={r.canRefund ? (failed ? "Retry refund" : "Refund to the original payment method") : done ? "Already refunded" : "Not paid online, so nothing to refund"} d={IC.refund} tone={failed ? "border-red-400/50 text-red-200 hover:bg-red-500/10" : undefined} disabled={busy === r.ref || !r.canRefund} onClick={() => setRefundOf({ ref: r.ref, amount: String(r.amount) })} />
                <IBtn label={r.canDelete ? "Take this row off the list" : "Only once the project is completed or deleted"} d={IC.trash} disabled={busy === r.ref || !r.canDelete} onClick={() => del(r)} />
              </div>;
              const who = <div className="flex min-w-0 items-center gap-2.5" title={`${r.customer} · ${r.email}`}>
                <span className={`${W || mode === "narrow" ? "grid" : "hidden"} h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-500/20 text-[11.5px] font-bold text-brand-200`} aria-hidden>{ini}</span>
                <span className="truncate text-[14px] font-semibold text-ink-100">{r.customer || r.email || "—"}</span>
              </div>;
              const proj = <div className="flex min-w-0 items-center gap-2" title={`${r.projectName} · ${r.what}${r.plan !== r.what ? " · " + r.plan : ""}`}><span className={`chip shrink-0 text-[11px] ${W || mode === "narrow" ? "" : "hidden"}`}>{r.code}</span><span className="truncate text-[14px] text-ink-200">{r.projectName || "—"}</span></div>;
              const amt = <span className="flex items-center justify-end gap-1.5 whitespace-nowrap text-right font-display text-[15px] font-extrabold tabular-nums text-ink-100">{done && <span className="text-emerald-300" title={`Refunded ${inr(r.refund?.amount || 0)}${r.refund?.status ? " · " + r.refund.status : ""}`}>{ic(IC.refund)}</span>}{failed && <span className="text-red-300" title="The last refund didn't go through">{ic(IC.refund)}</span>}{inr(r.amount)}</span>;
              return (
                <div key={r.ref} className="flex flex-col gap-2.5 border-t border-ink-700/50 px-4 py-3 first:border-t-0">
                  {mode === "narrow" ? <>
                    <div className="flex items-center justify-between gap-3">{who}{amt}</div>
                    <div className="flex items-center gap-2" >{proj}</div>
                    <div className="flex flex-wrap items-center justify-between gap-2">{status}{acts}</div>
                  </> : <div className={`grid items-center gap-3 ${cols}`}>
                    {who}{proj}
                    {W && <button type="button" onClick={() => copy(r.pid)} title={`${r.gwName} · ${r.pid}${oid ? " · order " + oid : ""} · click to copy`} className="group flex min-w-0 items-center gap-2 text-left text-[12.5px]"><span className="shrink-0 font-semibold text-ink-200">{r.gwName}</span><span className="truncate font-mono text-ink-400 group-hover:text-ink-100">{r.pid}</span></button>}
                    {W && <span className="whitespace-nowrap text-[12.5px] text-ink-400" title={when(r.at)}>{new Date(r.at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "2-digit" })}</span>}
                    
                    {status}{amt}{acts}
                  </div>}
                  {failed && r.refund?.err && <p className="rounded-lg border border-red-400/25 bg-red-500/5 px-3 py-2 text-[12.5px] text-red-200">{r.refund.err}</p>}
                  {r.note && noteOf?.ref !== r.ref && <p className="whitespace-pre-wrap rounded-lg bg-ink-850 px-3 py-2 text-[13px] text-ink-200"><span className="mr-2 text-[11px] font-bold uppercase tracking-wider text-ink-500">Note</span>{r.note}</p>}
                  {noteOf?.ref === r.ref && <div className="flex flex-col gap-2 rounded-lg border border-ink-700 p-3">
                    <textarea className="input min-h-[4.5rem] py-2 text-[13px]" aria-label={`Note for ${r.code}`} placeholder="Add a note about this payment" value={noteOf.text} maxLength={2000} onChange={(e) => setNoteOf({ ref: r.ref, text: e.target.value })} autoFocus />
                    <div className="flex justify-end gap-2"><button type="button" className="btn btn-ghost btn-sm" onClick={() => setNoteOf(null)}>Cancel</button><button type="button" className="btn btn-pri btn-sm" disabled={busy === r.ref} onClick={() => saveNote(r, noteOf.text)}>Save note</button></div>
                  </div>}
                  {refundOf?.ref === r.ref && <div className="flex flex-wrap items-end gap-3 rounded-lg border border-red-400/30 bg-red-500/5 p-3">
                    <label className="flex flex-col gap-1"><span className="label">Refund amount (₹)</span><input className="input w-36 py-1.5 tabular-nums" inputMode="decimal" value={refundOf.amount} onChange={(e) => setRefundOf({ ref: r.ref, amount: e.target.value.replace(/[^\d.]/g, "") })} /></label>
                    <p className="mr-auto pb-2 text-[12.5px] text-ink-400">Up to {inr(r.amount)}, back through {r.gwName} to where it came from.</p>
                    <div className="flex gap-2 pb-0.5"><button type="button" className="btn btn-ghost btn-sm" onClick={() => setRefundOf(null)}>Cancel</button><button type="button" className="btn btn-sm border-red-400/50 text-red-200" disabled={busy === r.ref} onClick={() => refund(r, refundOf.amount)}>Refund…</button></div>
                  </div>}
                </div>
              );
            })}
          </div>}
      </section>
    </div>
  );
}
