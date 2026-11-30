// Project → Publish & tools → DIY settings: for a project made from a DIY submission, once its website is on Cloudflare.
// Shows where the customer's submission has got to (their tracking page says the same), and switches Approved: the
// customer is then emailed to choose who edits the site from now on and pay for it (DIY_PRICES). What they chose and paid
// shows here.
import { useEffect, useState } from "react";
import type { HostCfg } from "../lib/supa";
import type { ProjectMeta } from "../lib/studio";
import { designHost, diyApprove, diyCode, diyGet, diySync, type DesignHost, type DiySite, type DiyState } from "../lib/designapi";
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
  const num = project.diy?.num || 0, where = diySite(project.host, draft);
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
    try { const s = await diyApprove(h, num, on, where); setSt(s); toast(on ? `Approved. ${s.email} is emailed to choose a plan and pay.` : "Not approved any more. The customer's page goes back to waiting."); }
    catch (e: any) { setErr(e?.message || "That didn't work. Try again."); }
    setBusy(false);
  };
  const d = st?.data || {}, approved = !!d.approvedAt, paid = !!d.paidAt;
  const Row = ({ ok, title, sub }: { ok: boolean; title: string; sub: string }) => (
    <li className="flex items-start gap-2.5"><span aria-hidden className={`mt-0.5 grid h-5 w-5 flex-none place-items-center rounded-full text-[11px] font-extrabold ${ok ? "bg-emerald-500 text-white" : "border border-ink-600 text-ink-500"}`}>{ok ? "✓" : ""}</span><div className="min-w-0"><b className={ok ? "text-ink-100" : "text-ink-400"}>{title}</b><p className="break-words text-[12.5px] text-ink-400">{sub}</p></div></li>
  );
  return (
    <Modal title="DIY settings" onClose={onClose} footer={<button type="button" className="btn" onClick={onClose}>Close</button>}>
      <div className="flex flex-wrap items-center gap-2 text-sm"><DiyPill code={diyCode(num)} /><b className="font-mono">{diyCode(num)}</b>{st && <span className="text-ink-400">· {st.email}</span>}</div>
      {h === undefined || (h && !st && !err) ? <SkelLines n={4} /> : !h ? <p className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2.5 text-[13px] text-amber-100">DIY tracking lives in the Studio's Cloudflare database, and this Studio isn't on one.</p> : err ? <p role="alert" className="rounded-lg border border-red-400/40 bg-red-400/5 px-3 py-2.5 text-[13px] text-red-200">{err}</p> : st && <>
        <ul className="flex flex-col gap-3" aria-label="Where it has got to">
          <Row ok title="Submission sent" sub={day(st.at)} />
          <Row ok={!!d.confirmedAt} title="Confirmed (made into this project)" sub={day(d.confirmedAt)} />
          <Row ok={!!d.deployedAt} title="Website online" sub={d.url ? d.url : "Publish it to Cloudflare first."} />
        </ul>
        <div className="card flex items-center gap-3 p-3.5">
          <div className="min-w-0 flex-1"><b className="text-ink-100">Approved</b><p className="text-[12.5px] text-ink-400">{approved ? `Since ${day(d.approvedAt)}. The customer can now choose a plan and pay.` : "When the website is ready, approve it: the customer is emailed to choose who edits it from now on and pay."}</p></div>
          <Toggle id="diy-approved" checked={approved} onChange={(v) => { if (!busy && !paid) approve(v); }} label="Approved" />
        </div>
        {paid && <p className="hint">Paid, so Approved stays on.</p>}
        <section className="rounded-lg border border-ink-700 p-3.5" aria-label="Plan and payment">
          <b className="text-ink-100">Plan and payment</b>
          {paid ? <p className="mt-1 text-[13px] text-ink-300"><b className="text-ink-100">{d.plan === "self" ? "Self edit" : "We edit"}</b> · ₹{(d.paid?.amount || 0).toLocaleString("en-IN")} through {GW_NAME[d.paid?.gw || ""] || d.paid?.gw} · {day(d.paidAt)}{d.paid?.pid ? <> · <span className="font-mono text-[12px]">{d.paid.pid}</span></> : null}<br />{d.plan === "self" ? <>The customer is an Administrator of the site's admin page{d.admin ? <> (<a className="text-brand-300 underline" href={d.admin} target="_blank" rel="noopener">{d.admin}</a>)</> : null}, signed in with {st.email}.</> : <>You make the changes. The customer can send up to 3 change requests from their tracking page.</>}</p>
            : <p className="mt-1 text-[13px] text-ink-400">{approved ? "Waiting for the customer to choose and pay." : "Not yet: the customer chooses after you approve."} Self edit ₹{st.prices.self.toLocaleString("en-IN")} · We edit ₹{st.prices.studio.toLocaleString("en-IN")}. The ways to pay are set in Settings → DIY Studio → Payments.</p>}
        </section>
        {!where.site && <p className="hint">This website's content isn't in the Cloudflare database, so a Self edit customer can't be given its admin page from here.</p>}
      </>}
    </Modal>
  );
}
