// Project → Publish & tools → DIY settings: for a project made from a DIY submission, once its website is on Cloudflare.
// Shows where the customer's submission has got to (their tracking page says the same), and switches Approved: the
// customer is then emailed to choose who edits the site from now on and pay for it (DIY_PRICES). What they chose and paid
// shows here.
import { DIY_PKGS, DIY_PKG_NAME, type DiyPkg } from "../lib/diyplans";
import { useEffect, useState } from "react";
import type { HostCfg } from "../lib/supa";
import type { ProjectMeta } from "../lib/studio";
import { designHost, diyApprove, diyCode, diyGet, diyMarkPaid, diyReply, diyWaive, diySync, type DesignHost, type DiySite, type DiyState } from "../lib/designapi";
import { siteAddress } from "../lib/hosting";
import { adminFile } from "../schema/common";
import { DiyPill, Modal, SkelLines, Toggle, useToast } from "../ui/kit";

const day = (iso?: string | null) => { if (!iso) return ""; try { return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }); } catch { return ""; } };
const GW_NAME: Record<string, string> = { rz: "Razorpay", cf: "Cashfree", pe: "PhonePe", st: "Stripe", pp: "PayPal" };

/** Where a project's website is, for the customer's tracking page and their admin access. */
export function diySite(host: HostCfg | undefined, draft: any): DiySite {
  if (!host || host.kind !== "cloudflare") return {};
  const url = siteAddress(host);
  return { ...(host.cf?.site ? { site: host.cf.site } : {}), service: host.siteId, ...(host.account ? { account: host.account } : {}), url, admin: url + adminFile(draft) };
}

export function DiySettingsDialog({ project, draft, onClose }: { project: ProjectMeta; draft: any; onClose: () => void }) {
  const toast = useToast();
  const [h, setH] = useState<DesignHost | null | undefined>(undefined);
  const [st, setSt] = useState<DiyState | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const num = project.diy?.num || 0, where = { ...diySite(project.host, draft), ...(project.host && project.host.kind !== "cloudflare" ? { url: siteAddress(project.host) } : !project.host && project.publish ? { url: `https://${project.publish.owner.toLowerCase()}.github.io/${project.publish.repo}/` } : {}) };
  useEffect(() => {
    designHost().then(async (x) => {
      setH(x); if (!x || !num) return;
      // Opening it also tells the customer's page the website is online (and where), if publishing hadn't already.
      try { setSt(where.site ? await diySync(x, num, where) : await diyGet(x, num)); }
      catch (e: any) { setErr(e?.status === 404 && /isn't in the database/.test(e?.message || "") ? e.message : e?.status === 404 || e?.status === 400 ? "The database doesn't have this yet. Update it once (Settings → Hosting accounts → Update the database)." : e?.message || "Couldn't load it."); }
    });
  }, []);
  const approve = async (on: boolean) => {
    if (!h) return; setBusy(true); setErr("");
    try { const s = await diyApprove(h, num, on, where); setSt(s); toast(on ? "Approved and saved. Their tracking page now opens View my website, with every step done." : "Not approved any more: View my website is closed again on their tracking page."); }
    catch (e: any) { setErr(e?.message || "That didn't work. Try again."); }
    setBusy(false);
  };
  const d = st?.data || {}, approved = !!d.approvedAt && !((d as any).upgradedAt && String(d.approvedAt) <= String((d as any).upgradedAt)), paid = !!d.paidAt;
  // Approved can be switched on once the website is published somewhere (Cloudflare, Netlify or GitHub Pages).
  const live = !!d.deployedAt || !!project.host || !!project.publish;
  const Row = ({ ok, title, sub }: { ok: boolean; title: string; sub: string }) => (
    <li className="flex items-start gap-2.5"><span aria-hidden className={`mt-0.5 grid h-5 w-5 flex-none place-items-center rounded-full text-[11px] font-extrabold ${ok ? "bg-emerald-500 text-white" : "border border-ink-600 text-ink-500"}`}>{ok ? "✓" : ""}</span><div className="min-w-0"><b className={ok ? "text-ink-100" : "text-ink-400"}>{title}</b><p className="break-words text-[12.5px] text-ink-400">{sub}</p></div></li>
  );
  return (
    <Modal title="DIY settings" onClose={onClose} footer={<button type="button" className="btn" onClick={onClose}>Close</button>}>
      <div className="flex flex-wrap items-center gap-2 text-sm"><DiyPill code={diyCode(num)} />{st && <span className="text-ink-400">· {st.email}</span>}</div>
      {h === undefined || (h && !st && !err) ? <SkelLines n={4} /> : !h ? <p className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2.5 text-[13px] text-amber-100">DIY tracking lives in the Studio's Cloudflare database, and this Studio isn't on one.</p> : err ? <p role="alert" className="rounded-lg border border-red-400/40 bg-red-400/5 px-3 py-2.5 text-[13px] text-red-200">{err}</p> : st && <>
        <ul className="flex flex-col gap-3" aria-label="Where it has got to">
          <Row ok title="Submission sent" sub={day(st.at)} />
          <Row ok={!!d.confirmedAt} title="Confirmed (made into this project)" sub={day(d.confirmedAt)} />
          <Row ok={!!d.deployedAt} title="Website online" sub={d.url ? d.url : "Publish it to Cloudflare first."} />
        </ul>
        <div className="card flex items-center gap-3 p-3.5">
          <div className="min-w-0 flex-1"><b className="text-ink-100">Approved</b><p className="text-[12.5px] text-ink-400">{approved ? `Since ${day(d.approvedAt)}. Their tracking page opens View my website, with every step done.` : "Switch on when the website is ready: their tracking page then opens View my website and ticks every step."}</p></div>
          <span className={live ? "" : "pointer-events-none opacity-40"} title={live ? "" : "Publish the website first (Cloudflare, Netlify or GitHub Pages)"}><Toggle id="diy-approved" checked={approved} onChange={(v) => { if (!busy && live && !(paid && !v && d.plan === "self")) approve(v); }} label="Approved" /></span>
        </div>
        {!live ? <p className="hint">Off until the website is published (Cloudflare or another hosting service).</p> : paid && d.plan === "self" ? <p className="hint">Paid, so Approved stays on.</p> : null}
        {/* Whether the customer's own admin page can connect a domain (Your domain), checked by the database just now. */}
        {st?.domainCheck && <p className={`rounded-lg border px-3 py-2 text-[12.5px] ${st.domainCheck.ok ? "border-emerald-400/40 text-emerald-300" : "border-amber-400/40 text-amber-200"}`} role="status">
          <b className="text-ink-100">Customer's Your domain:</b> {st.domainCheck.msg}</p>}
        {!paid && <MarkPaid waived={!!(d as any).payWaived} onWaive={async (on, pkg) => { if (!h) return; await diyWaive(h, num, on, pkg); setSt(await diyGet(h, num)); toast(on ? `Payment received (${DIY_PKG_NAME[pkg || "basic"]}): their page shows Proceed instead of the ways to pay.` : "Undone: their page shows the ways to pay again."); }} onMark={async (plan, pkg) => { if (!h) return; await diyMarkPaid(h, num, plan, pkg); setSt(await diyGet(h, num)); toast(`Marked paid (${plan === "self" ? "Self edit" : "Assist"}, ${DIY_PKG_NAME[pkg]}), with no online payment.`); }} def={(d as any).choice === "self" ? "self" : "studio"} />}
        {paid && <section className="rounded-lg border border-ink-700 p-3.5" aria-label="Plan and payment">
          <b className="text-ink-100">Plan and payment</b>
          {paid ? <p className="mt-1 text-[13px] text-ink-300"><b className="text-ink-100">{d.plan === "self" ? "Self edit" : "Assist"}</b> · {d.paid?.gw === "coupon" ? <>nothing to pay: coupon <b className="font-mono text-ink-100">{d.paid?.coupon?.code}</b> took 100% off ₹{(d.paid?.coupon?.full || 0).toLocaleString("en-IN")}</> : d.paid?.gw === "studio" && !d.paid?.amount ? "marked paid by the Studio (no online payment)" : <>₹{(d.paid?.amount || 0).toLocaleString("en-IN")} through {GW_NAME[d.paid?.gw || ""] || (d.paid?.gw === "studio" ? "the Studio" : d.paid?.gw)}</>} {d.paid?.coupon?.code && d.paid?.gw !== "coupon" ? <> · coupon <b className="font-mono text-ink-100">{d.paid.coupon.code}</b>: {d.paid.coupon.pct}% off ₹{(d.paid.coupon.full || 0).toLocaleString("en-IN")} (saved ₹{(d.paid.coupon.off || 0).toLocaleString("en-IN")})</> : null} · {day(d.paidAt)}{d.paid?.pid ? <> · <span className="font-mono text-[12px]">{d.paid.pid}</span></> : null}<br />{d.plan === "self" ? <>The customer is an Administrator of the site's admin page{d.admin ? <> (<a className="text-brand-300 underline" href={d.admin} target="_blank" rel="noopener">{d.admin}</a>)</> : null}, signed in with {st.email}.</> : <>You make the changes. The customer can send up to 3 change requests from their tracking page.</>}</p>
            : <p className="mt-1 text-[13px] text-ink-400">{approved ? "Waiting for the customer to choose and pay." : "Not yet: the customer chooses after you approve."} Self edit ₹{st.prices.self.toLocaleString("en-IN")} · We edit ₹{st.prices.studio.toLocaleString("en-IN")}. The ways to pay are set in Settings → DIY Studio → Payments.</p>}
        </section>}
        {paid && d.plan === "self" && <section className="rounded-lg border border-ink-700 p-3.5 text-[13px]" aria-label="Customer's domain"><b className="text-ink-100">Customer's domain</b>
          <p className="mt-1 text-ink-300">{d.domain?.status === "connected" ? <>Connected: <a className="text-brand-300 underline" href={`https://www.${d.domain.name}/`} target="_blank" rel="noopener">{d.domain.name}</a> (and www). To keep the Studio in step, set the same domain in Publish to Cloudflare → Domain.</> : d.domain?.status === "pending" ? <>{d.domain.name}: waiting for the customer to switch its nameservers.</> : "None yet. The customer connects it from their admin page (Settings → Your domain)."}</p></section>}
        {paid && <Notes st={st} h={h!} onNotes={(notes) => setSt({ ...st, notes })} />}
        {!where.site && <p className="hint">This website's content isn't in the Cloudflare database, so a Self edit customer can't be given its admin page from here.</p>}
      </>}
    </Modal>
  );
}

/** Bypasses the payment: marked paid from the Studio, and the plan starts as if the customer had paid online. */
function MarkPaid({ onMark, def, waived, onWaive }: { onMark: (plan: "self" | "studio", pkg: DiyPkg) => Promise<void>; def: "self" | "studio"; waived: boolean; onWaive: (on: boolean, pkg?: DiyPkg) => Promise<void> }) {
  // The add-on package it's for (Basic, Pro or Ultimate): kept with Payment received, and with Mark paid.
  const [plan, setPlan] = useState<"self" | "studio">(def), [pkg, setPkg] = useState<DiyPkg>("basic"), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-ink-700 p-3.5 text-[13px]" aria-label="Mark as paid">
      <b className="text-ink-100">Payment</b>
      <p className="text-ink-400">Not paid online yet.</p>
      <label className="flex flex-wrap items-center gap-2 text-ink-300">Package<select className="input h-9 w-auto py-1 text-[13px]" aria-label="Package" value={pkg} onChange={(e) => setPkg(e.target.value as DiyPkg)}>{DIY_PKGS.map((k) => <option key={k} value={k}>{DIY_PKG_NAME[k]}</option>)}</select></label>
      {waived
        ? <p className="text-emerald-300">✓ Payment received: their page shows <b>Proceed</b> for either plan. <button type="button" className="text-ink-300 underline" disabled={busy} onClick={async () => { setBusy(true); try { await onWaive(false); } catch (e: any) { setErr(e?.message || "Couldn't undo it."); } setBusy(false); }}>Undo</button></p>
        : <div className="flex flex-wrap items-center gap-2"><button type="button" className="btn btn-sm btn-pri" disabled={busy} onClick={async () => { setBusy(true); setErr(""); try { await onWaive(true, pkg); } catch (e: any) { setErr(e?.message || "Couldn't save it."); } setBusy(false); }}>Payment received</button><span className="text-[12px] text-ink-400">A special customer: they pick the plan and press Proceed.</span></div>}
      <p className="text-ink-400">Or mark it paid with a plan you pick: it starts at once.</p>
      <div className="flex flex-wrap items-center gap-2">
        <select className="input h-9 w-auto py-1 text-[13px]" aria-label="Plan" value={plan} onChange={(e) => setPlan(e.target.value === "self" ? "self" : "studio")}><option value="studio">Assist</option><option value="self">Self edit</option></select>
        <button type="button" className="btn btn-sm" disabled={busy} onClick={async () => { setBusy(true); setErr(""); try { await onMark(plan, pkg); } catch (e: any) { setErr(e?.message || "Couldn't mark it paid."); } setBusy(false); }}>{busy ? "Saving…" : "Mark as paid (no payment)"}</button>
      </div>
      {err && <p role="alert" className="text-red-300">{err}</p>}
    </section>
  );
}

/** "We edit it": the customer's change requests (at most 3) and your replies, which are emailed to them. */
function Notes({ st, h, onNotes }: { st: DiyState; h: DesignHost; onNotes: (n: DiyState["notes"]) => void }) {
  const toast = useToast();
  const [text, setText] = useState(""), [busy, setBusy] = useState(false);
  const used = st.notes.filter((n) => n.who === "customer").length;
  const send = async () => { setBusy(true); try { const r = await diyReply(h, st.num, text.trim()); onNotes(r.notes); setText(""); toast(`Reply sent to ${st.email}.`); } catch (e: any) { toast(e?.message || "Couldn't send it.", "bad"); } setBusy(false); };
  return (
    <section className="flex flex-col gap-2.5 rounded-lg border border-ink-700 p-3.5" aria-label="Change requests">
      <b className="text-ink-100">Change requests <span className="font-normal text-ink-400">({used} of 3 used)</span></b>
      {!st.notes.length ? <p className="text-[13px] text-ink-400">None yet. The customer sees your preview link on their tracking page and can ask for changes three times.</p>
        : <ol className="flex flex-col gap-2">{st.notes.map((n) => <li key={n.id} className={`rounded-lg px-3 py-2 text-[13px] ${n.who === "customer" ? "bg-brand-500/10" : "border border-ink-700"}`}><span className="block text-[11px] font-bold uppercase tracking-wide text-ink-400">{n.who === "customer" ? "Customer" : "You"} · {day(n.at)}</span><span className="whitespace-pre-line text-ink-200">{n.body}</span></li>)}</ol>}
      <div className="flex items-end gap-2"><textarea aria-label="Reply to the customer" className="input min-h-[3rem] flex-1 text-[13px]" placeholder="Reply (emailed to the customer)" value={text} onChange={(e) => setText(e.target.value)} /><button type="button" className="btn btn-sm btn-pri" disabled={busy || !text.trim()} onClick={send}>{busy ? "Sending…" : "Reply"}</button></div>
      <p className="hint">Keep Preview link on (Publish & tools) so they can see your changes.</p>
    </section>
  );
}
