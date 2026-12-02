// Settings → Customer Payment Record: every customer who paid the Studio (DIY: Self edit, Assist, a switch to Assist, more
// change requests), one row per payment, with its project, gateway and payment ids. Each row can have a note, can be taken
// off the list once its project is finished or deleted, and can be refunded back to where the money came from (the same
// gateway, to the payer's own card, UPI or bank). Kept in the Studio's database (pay_records); refunds go through the worker.
import { useEffect, useMemo, useState } from "react";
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

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink-300">Everyone who paid for a DIY website, one row per payment: their project, the gateway and its payment id. Add a note, take a row off the list once its project is finished or deleted, or refund the money to where it came from.</p>
      <section className="card flex flex-col gap-3 p-5" aria-label="Customer Payment Record">
        <div className="flex flex-wrap items-end gap-3">
          <h3 className="mr-auto text-[15px] font-extrabold">Customer Payment Record</h3>
          {rows && <p className="text-[13px] text-ink-300">{rows.length} payment{rows.length === 1 ? "" : "s"} · {inr(total)} received{refunded ? ` · ${inr(refunded)} refunded` : ""}</p>}
          <label className="flex flex-col gap-1"><span className="label">Search</span><input className="input w-64 py-1.5" placeholder="Name, email, DIY number, payment id…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <button type="button" className="btn btn-sm" onClick={load} disabled={!!busy}>Refresh</button>
        </div>
        {err ? <p className="text-sm text-amber-200">{err} <button type="button" className="text-brand-300 underline" onClick={load}>Try again</button></p>
          : !rows ? <SkelRows n={4} label="Loading payments" />
          : !rows.length ? <p className="rounded-lg border border-dashed border-ink-600 p-4 text-sm text-ink-300">No payments yet. When a DIY customer pays, their payment shows here.</p>
          : <div className="overflow-x-auto rounded-lg border border-ink-700/70">
            <table className="w-full min-w-[60rem] text-left text-[13px]">
              <thead className="bg-ink-900 text-[11.5px] uppercase tracking-wider text-ink-400">
                <tr><th className="px-3 py-2">Paid on</th><th className="px-3 py-2">Customer</th><th className="px-3 py-2">Project</th><th className="px-3 py-2">For</th><th className="px-3 py-2">Gateway and ids</th><th className="px-3 py-2 text-right">Amount</th><th className="px-3 py-2">Refund</th><th className="px-3 py-2">Note</th><th className="px-3 py-2 text-right">Actions</th></tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.ref} className="border-t border-ink-700/50 align-top">
                    <td className="whitespace-nowrap px-3 py-2.5 text-ink-200">{when(r.at)}</td>
                    <td className="px-3 py-2.5"><span className="block font-semibold text-ink-100">{r.customer || "—"}</span><span className="block text-ink-400">{r.email}</span></td>
                    <td className="px-3 py-2.5"><span className="block text-ink-100">{r.projectName || "—"}</span><span className="mt-1 flex flex-wrap items-center gap-1.5"><span className="chip text-[11px]">{r.code}</span><span className={`chip text-[11px] ${STATE[r.projectState][1]}`}>{STATE[r.projectState][0]}</span></span></td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-ink-200">{r.what}{r.plan !== r.what && <span className="block text-ink-400">{r.plan}</span>}</td>
                    <td className="max-w-[16rem] px-3 py-2.5"><span className="block text-ink-100">{r.gwName}</span>
                      {r.pid && <span className="block break-all font-mono text-[11.5px] text-ink-300" title="Payment / transaction id">Payment: {r.pid}</span>}
                      {r.ref && !r.ref.startsWith("studio:") && <span className="block break-all font-mono text-[11.5px] text-ink-400" title="Order id at the gateway">Order: {r.ref.replace(/^(cf|pe|st|pp):/, "")}</span>}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold text-ink-100">{inr(r.amount)}</td>
                    <td className="px-3 py-2.5">{!r.refund ? <span className="text-ink-400">—</span>
                      : r.refund.status === "failed" ? <span className="text-red-300" title={r.refund.err}>Failed{r.refund.err ? `: ${r.refund.err}` : ""}</span>
                      : <span className="text-emerald-200">{inr(r.refund.amount || 0)} · {r.refund.status}{r.refund.id && <span className="block break-all font-mono text-[11.5px] text-ink-400">{r.refund.id}</span>}{r.refund.at && <span className="block text-[11.5px] text-ink-400">{when(r.refund.at)}</span>}</span>}</td>
                    <td className="min-w-[12rem] px-3 py-2.5">
                      {noteOf?.ref === r.ref
                        ? <div className="flex flex-col gap-1.5"><textarea className="input min-h-[4rem] py-1.5 text-[13px]" aria-label={`Note for ${r.code}`} value={noteOf.text} maxLength={2000} onChange={(e) => setNoteOf({ ref: r.ref, text: e.target.value })} autoFocus />
                          <span className="flex gap-1.5"><button type="button" className="btn btn-pri btn-sm" disabled={busy === r.ref} onClick={() => saveNote(r, noteOf.text)}>Save</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => setNoteOf(null)}>Cancel</button></span></div>
                        : <span className="whitespace-pre-wrap text-ink-200">{r.note || <span className="text-ink-500">No note</span>}</span>}
                      {refundOf?.ref === r.ref && <div className="mt-2 flex flex-col gap-1.5 rounded-lg border border-red-400/30 bg-red-500/5 p-2">
                        <label className="flex flex-col gap-1"><span className="label">Refund amount (₹)</span><input className="input w-32 py-1" inputMode="decimal" value={refundOf.amount} onChange={(e) => setRefundOf({ ref: r.ref, amount: e.target.value.replace(/[^\d.]/g, "") })} /></label>
                        <span className="text-[11.5px] text-ink-400">Up to {inr(r.amount)}. Goes back through {r.gwName}.</span>
                        <span className="flex gap-1.5"><button type="button" className="btn btn-sm border-red-400/50 text-red-200" disabled={busy === r.ref} onClick={() => refund(r, refundOf.amount)}>Refund…</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => setRefundOf(null)}>Cancel</button></span>
                      </div>}
                    </td>
                    <td className="px-3 py-2.5"><div className="flex flex-col items-end gap-1.5">
                      <button type="button" className="btn btn-sm" disabled={busy === r.ref} onClick={() => setNoteOf({ ref: r.ref, text: r.note })}>{r.note ? "Edit note" : "Add note"}</button>
                      <button type="button" className="btn btn-sm" disabled={busy === r.ref || !r.canRefund} title={r.canRefund ? "Refund to the original payment method" : r.refund ? "Already refunded" : "Not paid online, so nothing to refund through a gateway"} onClick={() => setRefundOf({ ref: r.ref, amount: String(r.amount) })}>Refund</button>
                      <button type="button" className="btn btn-ghost btn-sm" disabled={busy === r.ref || !r.canDelete} title={r.canDelete ? "Take this row off the list" : "Only once the project is completed or deleted"} onClick={() => del(r)}>Delete</button>
                    </div></td>
                  </tr>
                ))}
                {!shown.length && <tr><td colSpan={9} className="px-3 py-4 text-center text-ink-400">Nothing matches “{q}”.</td></tr>}
              </tbody>
            </table>
          </div>}
      </section>
    </div>
  );
}
