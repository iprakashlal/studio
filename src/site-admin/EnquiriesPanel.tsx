// Enquiries from the business template's contact form, kept in Supabase (site_enquiries). Shown in the site's
// own admin page and in the Studio. Only emails listed in site_admins for the site can read them.
import { Fragment, createContext, useContext, useEffect, useMemo, useState } from "react";
import { enquiriesSql, isAdmin, sbClient, sendCode, setupSql, signedInEmail, verifyCode, type SbCfg } from "../lib/supa";
import { Field, useConfirm, useToast, SkelRows, SkelPanel } from "../ui/kit";
import { inboxCall, type InboxEnquiry } from "../lib/inbox";
import { cfSignedIn, siteEnquiries, resendTestOnly } from "../lib/cfdb";
import { COURIERS, TRACKERS, TRACK_STATES, courierLink, courierName } from "../lib/tracking";
import type { CfSiteCfg } from "../lib/supa";

type Enquiry = { id: number; site: string; data: Record<string, string>; page: string; status: string; created_at: string };
const STATUS: [string, string][] = [["new", "New"], ["read", "Read"], ["replied", "Replied"], ["archived", "Archived"]];
/** An order from the Order now page moves through its own steps; the guest's order page follows them. */
const ORDER_STATUS: [string, string][] = [["new", "New"], ["read", "Seen"], ["accepted", "Confirmed"], ["preparing", "Being prepared"], ["ready", "Ready for pickup"], ["out", "Out for delivery"], ["done", "Completed"], ["cancelled", "Cancelled"], ["archived", "Archived"]];
const isOrder = (d: any) => !!(d && d.order_no);
/** A registration from an event site's registration page. */
const isReg = (d: any) => !!(d && d.reg_no);
const REG_CSV = ["created_at", "status", "reg_no", "type", "name", "email", "phone", "company", "role", "city", "attending", "guests", "meal", "team", "size", "age", "emergency", "tickets", "count", "total", "payment", "_paid", "_paid_by", "notes"];
/** The next step of an order, for the one-tap button. */
export const orderNext = (d: any, status: string): [string, string] | null => {
  const m = String(d?.mode || "").toLowerCase(), last = /pick/.test(m) ? "ready" : /deliver/.test(m) ? "out" : "";
  const flow = ["accepted", "preparing", ...(last ? [last] : []), "done"], i = flow.indexOf(status);
  if (status === "cancelled" || status === "archived" || status === "done") return null;
  const nx = flow[i + 1] || flow[0], l = ORDER_STATUS.find(([k]) => k === nx)![1];
  return [nx, i < 0 ? "Confirm the order" : "Mark: " + l];
};
const pill = (s: string) => ({ new: "border-brand-400/60 text-brand-200", read: "border-ink-500 text-ink-300", replied: "border-emerald-400/50 text-emerald-200", archived: "border-ink-600 text-ink-500", accepted: "border-emerald-400/50 text-emerald-200", preparing: "border-amber-400/50 text-amber-200", ready: "border-sky-400/50 text-sky-200", out: "border-sky-400/50 text-sky-200", done: "border-ink-500 text-ink-300", cancelled: "border-rose-400/50 text-rose-200" } as Record<string, string>)[s] || "border-ink-500 text-ink-300";
const LABELS: Record<string, string> = { name: "Name", email: "Email", phone: "Phone", company: "Company", service: "Interested in", budget: "Budget", message: "Message", consent: "Agreed to be contacted", type: "Request", date: "Date", time: "Time", guests: "Guests", occasion: "Occasion", order_no: "Order number", mode: "Order type", when: "For", address: "Address", table: "Table", items: "Items", total: "To pay", payment: "Payment", reg_no: "Registration number", event: "Event", tickets: "Chosen", count: "How many", attending: "Attending", role: "Job title", city: "City", meal: "Meal preference", team: "Team name", size: "T-shirt size", age: "Age", emergency: "Emergency contact", notes: "Notes" };
const HIDE = new Set(["okey", "pay_state", "rz_order", "rz_payment"]);
/** A booking request in one line: "Fri 20 Nov · 20:00 · 6 guests · Anniversary" (empty for an ordinary enquiry). */
export const bookingLine = (d: any): string => {
  if (!d || !(d.date || d.time || d.guests)) return "";
  let day = String(d.date || "");
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day); if (m) { const x = new Date(+m[1], +m[2] - 1, +m[3]); if (!isNaN(+x)) day = x.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }); }
  return [day, d.time, d.guests && (/^\d+$/.test(String(d.guests)) ? `${d.guests} guest${String(d.guests) === "1" ? "" : "s"}` : String(d.guests)), d.occasion].filter(Boolean).join(" · ");
};
const when = (iso: string) => { try { return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }); } catch { return iso; } };

/** Where a business site's enquiries are: its hosted Supabase, else the form's own Supabase settings. */
export function enquiriesCfg(content: any, hosted?: SbCfg | null): SbCfg | null {
  if (hosted) return hosted;
  const F = content?.contact?.form || {};
  return /^https:\/\//.test(F.sbUrl || "") && F.sbKey && F.site ? { url: String(F.sbUrl).replace(/\/+$/, ""), key: F.sbKey, site: F.site } : null;
}

/** What the database noted about an enquiry's email, with the fix for Resend's two usual refusals. */
function mailSaid(m: string): string {
  const own = resendTestOnly(m);
  if (own) return `Not emailed: your Resend account is still in test mode, which only delivers to ${own}. Verify your domain at resend.com/domains and use a sender address on it (Email (Resend) → Custom, or ask the Studio that built this site), or set “Send to” to ${own}.`;
  if (/domain is not verified|not verified/i.test(m)) return "Not emailed: the sender address's domain isn't verified in Resend yet. Finish the DNS records at resend.com/domains, or use the sender address Resend gave you.";
  return m;
}

/** `only`: "orders" lists what was bought (Purchased orders); "enquiries" leaves orders out of the inbox. */
type Only = "orders" | "enquiries" | undefined;
const OnlyCtx = createContext<Only>(undefined);
export function EnquiriesPanel(props: { cfg: SbCfg | null; cf?: CfSiteCfg; account?: string; hosted?: boolean; email?: string; form?: any; ghToken?: string; inStudio?: boolean; only?: Only }) {
  return <OnlyCtx.Provider value={props.only}><EnquiriesPanelIn {...props} /></OnlyCtx.Provider>;
}
function EnquiriesPanelIn({ cfg, cf, account, hosted, email: contactEmail, form, ghToken, inStudio }: { cfg: SbCfg | null; cf?: CfSiteCfg; account?: string; hosted?: boolean; email?: string; form?: any; ghToken?: string; inStudio?: boolean }) {
  if (cf && form?.saveTo !== "file") return <CfInbox key={cf.api + cf.site} cf={cf} account={account} />;
  if (form?.saveTo === "file") {
    if (!/^https:\/\//.test(form.fileUrl || "")) return (
      <section className="card flex max-w-2xl flex-col gap-3 p-5 text-sm text-ink-300">
        <h3 className="text-[15px] font-extrabold text-ink-100">The enquiry inbox isn't set up yet</h3>
        <p>{inStudio ? <>Press <b className="text-ink-100">Enquiry inbox</b> at the top of the project to set it up, then publish.</> : "Ask the site's designer to set up the enquiry inbox in Site Studio."} Until then, enquiries can't be saved.</p>
      </section>
    );
    if (!ghToken) return (
      <section className="card flex max-w-2xl flex-col gap-3 p-5 text-sm text-ink-300">
        <h3 className="text-[15px] font-extrabold text-ink-100">Enquiries are saved as JSON files in a private GitHub repository</h3>
        <p>Reading them needs a GitHub sign-in that can edit this site. Open <b className="text-ink-100">Enquiries</b> in Site Studio to read them.</p>
      </section>
    );
    return <FileInbox key={form.fileUrl} url={form.fileUrl} token={ghToken} />;
  }
  if (!cfg) return (
    <section className="card flex max-w-2xl flex-col gap-3 p-5 text-sm text-ink-300">
      <h3 className="text-[15px] font-extrabold text-ink-100">Enquiries aren't being saved yet</h3>
      <p>Right now the form opens the visitor's email app, addressed to <b className="text-ink-100">{contactEmail || "your contact email"}</b>, so enquiries arrive in your inbox.</p>
      <p>To collect them here instead:</p>
      <ul className="list-disc space-y-1 pl-5">
        <li><b className="text-ink-100">Hosted on external services</b> (Cloudflare or Netlify, from the Studio): nothing else to add. With Supabase, re-run the setup SQL once so the enquiries table exists.</li>
        <li><b className="text-ink-100">On GitHub Pages</b>: create a free Supabase project, run <code className="font-mono text-xs">supabase/enquiries.sql</code> from your site's files (or the SQL shown here once connected), then add the Project URL, public key and a Site ID under <b className="text-ink-100">Contact &amp; form → Enquiry form</b> and publish.</li>
      </ul>
    </section>
  );
  return <Connected key={cfg.url + cfg.site} cfg={cfg} hosted={!!hosted} />;
}

function Connected({ cfg, hosted }: { cfg: SbCfg; hosted: boolean }) {
  const only = useContext(OnlyCtx);
  const toast = useToast();
  const confirm = useConfirm();
  const [me, setMe] = useState<string | null | undefined>(undefined);
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [rows, setRows] = useState<Enquiry[] | null>(null);
  const [err, setErr] = useState("");
  const [missing, setMissing] = useState(false);
  const db = sbClient(cfg);

  useEffect(() => { signedInEmail(cfg).then(setMe).catch(() => setMe(null)); }, [cfg.url, cfg.key]);
  const load = async () => {
    setErr("");
    try {
      const ok = await isAdmin(cfg); setAdmin(ok);
      if (!ok) return;
      const { data, error } = await db.from("site_enquiries").select("*").eq("site", cfg.site).order("created_at", { ascending: false }).limit(500);
      if (error) { if (/site_enquiries|does not exist|schema cache/i.test(error.message)) { setMissing(true); setRows([]); return; } throw error; }
      setMissing(false); setRows(data as Enquiry[]);
    } catch (e: any) { setErr(e?.message || "Couldn't load enquiries."); }
  };
  useEffect(() => { if (me) load(); }, [me]);


  const setStatus = async (r: Enquiry, status: string) => {
    const { error } = await db.from("site_enquiries").update({ status }).eq("id", r.id);
    if (error) return toast(error.message, "bad");
    setRows((x) => (x || []).map((y) => (y.id === r.id ? { ...y, status } : y)));
  };
  const remove = async (r: Enquiry) => {
    if (!(await confirm("Delete this enquiry?", `From ${r.data.name || r.data.email || "a visitor"}. This can't be undone.`, "Delete", true))) return;
    const { error } = await db.from("site_enquiries").delete().eq("id", r.id);
    if (error) return toast(error.message, "bad");
    setRows((x) => (x || []).filter((y) => y.id !== r.id)); toast("Deleted");
  };
  if (me === undefined) return <SkelPanel label="Connecting" chips={false} />;
  if (!me) return <SignIn cfg={cfg} onIn={setMe} />;
  if (admin === null && !err) return <SkelPanel label="Checking your access" chips={false} />;
  if (err) return <section className="card flex max-w-xl flex-col gap-3 p-5"><p className="text-sm text-red-300">{err}</p><button className="btn self-start" onClick={load}>Try again</button></section>;
  if (!admin) return (
    <section className="card flex max-w-xl flex-col gap-3 p-5 text-sm text-ink-300">
      <h3 className="text-[15px] font-extrabold text-ink-100">{me} can't read this site's enquiries</h3>
      <p>In Supabase → SQL Editor, run this line, then press Check again:</p>
      <code className="block overflow-x-auto rounded-lg bg-ink-950 p-3 font-mono text-xs">insert into public.site_admins (site, email) values ('{cfg.site}', '{me}') on conflict do nothing;</code>
      <div className="flex gap-2"><button className="btn" onClick={load}>Check again</button><button className="btn btn-ghost" onClick={async () => { await db.auth.signOut(); setMe(null); }}>Use another email</button></div>
    </section>
  );
  if (missing) return (
    <section className="card flex max-w-3xl flex-col gap-3 p-5 text-sm text-ink-300">
      <h3 className="text-[15px] font-extrabold text-ink-100">One more step: create the enquiries table</h3>
      <p>Copy this into Supabase → SQL Editor and press Run (it's safe to run again), then press Check again.</p>
      <textarea readOnly className="input h-56 font-mono text-[11.5px]" value={hosted ? setupSql(cfg.site, me) : enquiriesSql(cfg.site, me)} onFocus={(e) => e.currentTarget.select()} />
      <div className="flex gap-2"><button className="btn" onClick={() => { navigator.clipboard?.writeText(hosted ? setupSql(cfg.site, me) : enquiriesSql(cfg.site, me)); toast("SQL copied"); }}>Copy SQL</button><button className="btn btn-pri" onClick={load}>Check again</button></div>
    </section>
  );
  return <EnquiryList rows={rows || []} setStatus={setStatus} remove={remove} load={load} name={cfg.site} who={<>Signed in as {me} · {countOf(rows || [], only)} for <b className="text-ink-200">{cfg.site}</b></>} />;
}

function SignIn({ cfg, onIn }: { cfg: SbCfg; onIn: (email: string) => void }) {
  const [email, setEmail] = useState(""), [code, setCode] = useState(""), [step, setStep] = useState<"email" | "code">("email"), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  return (
    <section className="card flex max-w-lg flex-col gap-4 p-5">
      <h3 className="text-[15px] font-extrabold">Sign in to read enquiries</h3>
      <p className="text-sm text-ink-300">{step === "email" ? "Use an email listed for this site in Supabase (site_admins). We'll send a 6-digit code." : <>Enter the code sent to <b className="text-ink-100">{email}</b>.</>}</p>
      <form className="flex flex-col gap-3" onSubmit={async (e) => {
        e.preventDefault(); setErr(""); setBusy(true);
        try { if (step === "email") { await sendCode(cfg, email); setStep("code"); } else { await verifyCode(cfg, email, code); onIn(email.trim().toLowerCase()); } } catch (x: any) { setErr(x.message); }
        setBusy(false);
      }}>
        {step === "email"
          ? <Field label="Email" htmlFor="enq-email"><input id="enq-email" className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          : <Field label="6-digit code" htmlFor="enq-code"><input id="enq-code" className="input font-mono tracking-[.3em]" inputMode="numeric" maxLength={6} required autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></Field>}
        <p role="alert" className="text-sm text-red-300">{err}</p>
        <div className="flex gap-2"><button className="btn btn-pri" disabled={busy}>{busy ? "Working…" : step === "email" ? "Send code" : "Sign in"}</button>{step === "code" && <button type="button" className="btn btn-ghost" onClick={() => { setStep("email"); setCode(""); }}>Use a different email</button>}</div>
      </form>
    </section>
  );
}

type Ship = { save: (r: Row, b: { courier: string; awb: string; url?: string; name?: string; ship?: boolean }) => Promise<{ mail: string } | null>; live: (r: Row) => Promise<{ live: any | null; why: string } | null> };
const shipOf = (d: any): { c: string; awb: string; url: string; name: string } | null => { try { const t = JSON.parse(String(d?._track || "")); return t && (t.awb || t.url) ? t : null; } catch { return null; } };
const liveOf = (d: any): any | null => { try { return JSON.parse(String(d?._trk || "")); } catch { return null; } };
const shipWhen = (v: string) => { const dt = new Date(v); return !v ? "" : isNaN(+dt) ? v : dt.toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }); };
/** A shop order's shipment: the courier and tracking number, and where the parcel is now. */
function ShipBox({ r, ship }: { r: Row; ship: Ship }) {
  const d = r.data || {}, tk = shipOf(d);
  const [courier, setCourier] = useState(tk?.c || "bluedart"), [awb, setAwb] = useState(tk?.awb || ""), [url, setUrl] = useState(tk?.url || ""), [name, setName] = useState(tk?.name || ""), [busy, setBusy] = useState(""), [why, setWhy] = useState("");
  const L = liveOf(d), sent = !["new", "read", "accepted", "preparing", "ready"].includes(r.status);
  const save = async (shipIt: boolean) => { setBusy(shipIt ? "ship" : "save"); setWhy(""); await ship.save(r, { courier, awb: awb.trim(), url: url.trim(), name: name.trim(), ship: shipIt }); setBusy(""); };
  const check = async () => { setBusy("live"); setWhy(""); const g = await ship.live(r); setBusy(""); if (g && !g.live) setWhy(g.why || "No tracking connection is set up for this courier yet (Courier tracking, under WhatsApp & SMS). The customer still gets the courier's own tracking link."); else if (g?.why) setWhy(g.why); };
  const link = url.trim() || courierLink(courier, awb.trim());
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-ink-600 p-3" aria-label="Shipment">
      <b className="flex flex-wrap items-center gap-2 text-sm text-ink-100">Shipment{tk && <span className="chip border-emerald-400/50 text-emerald-200">{tk.c === "other" ? tk.name || "Courier" : courierName(tk.c)}{tk.awb ? " · " + tk.awb : ""}</span>}{L && <span className="chip border-sky-400/50 text-sky-200" data-live={L.st}>{TRACK_STATES[L.st] || L.say}</span>}</b>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">
        <Field label="Courier" htmlFor={`sh-c-${r.id}`}><select id={`sh-c-${r.id}`} className="input py-2" value={courier} onChange={(e) => setCourier(e.target.value)}>{Object.entries(COURIERS).map(([k, [n]]) => <option key={k} value={k}>{n}</option>)}</select></Field>
        <Field label="Tracking number (AWB)" htmlFor={`sh-a-${r.id}`}><input id={`sh-a-${r.id}`} className="input py-2 font-mono" autoComplete="off" value={awb} onChange={(e) => setAwb(e.target.value)} /></Field>
        {courier === "other" && <Field label="Courier's name" htmlFor={`sh-n-${r.id}`}><input id={`sh-n-${r.id}`} className="input py-2" value={name} onChange={(e) => setName(e.target.value)} /></Field>}
        <div className={courier === "other" ? "" : "sm:col-span-2"}><Field label="Tracking link (optional)" htmlFor={`sh-u-${r.id}`} hint={courier === "other" ? "Where the customer can follow the parcel." : "Empty uses the courier's own tracking page."}><input id={`sh-u-${r.id}`} className="input py-2" placeholder={courierLink(courier, awb.trim() || "…") || "https://"} value={url} onChange={(e) => setUrl(e.target.value)} /></Field></div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!sent && <button type="button" className="btn btn-sm btn-pri" disabled={!!busy || (!awb.trim() && !url.trim())} onClick={() => save(true)}>{busy === "ship" ? "Saving…" : "Save and mark as shipped"}</button>}
        <button type="button" className={`btn btn-sm ${sent ? "btn-pri" : ""}`} disabled={!!busy || (!awb.trim() && !url.trim() && !tk)} onClick={() => save(false)}>{busy === "save" ? "Saving…" : !awb.trim() && !url.trim() && tk ? "Remove tracking" : "Save tracking"}</button>
        {tk?.awb && <button type="button" className="btn btn-sm" disabled={!!busy} onClick={check}>{busy === "live" ? "Asking the courier…" : "Check where it is"}</button>}
        {link && /^https:\/\//.test(link) && <a className="btn btn-sm" href={link} target="_blank" rel="noopener noreferrer">Courier's page ↗</a>}
      </div>
      {d._ship_mail && <p className={`text-[12.5px] ${/^Not emailed/.test(d._ship_mail) ? "text-amber-200" : "text-ink-400"}`}>{d._ship_mail}</p>}
      {why && <p role="status" className="rounded-lg border border-amber-400/40 px-3 py-2 text-[13px] text-amber-100">{why}</p>}
      {L && <div className="flex flex-col gap-1.5 text-[13px]" data-shiplive>
        <p className="text-ink-200"><b>{TRACK_STATES[L.st] || L.say}</b>{L.say && L.say !== TRACK_STATES[L.st] ? " · " + L.say : ""}{L.eta ? ` · expected ${L.eta}` : ""} <span className="text-ink-500">(checked {shipWhen(new Date(+L.t || Date.now()).toISOString())}{TRACKERS[L.via] ? " with " + TRACKERS[L.via].name : ""})</span></p>
        {(L.ev || []).length > 0 && <ol className="flex flex-col gap-1 border-l border-ink-600 pl-3">{(L.ev as any[]).slice(0, 8).map((e, i) => <li key={i} className={i === 0 ? "text-ink-100" : "text-ink-400"}>{e.text}<span className="text-ink-500">{[e.place, shipWhen(e.at)].filter(Boolean).length ? " · " + [e.place, shipWhen(e.at)].filter(Boolean).join(" · ") : ""}</span></li>)}</ol>}
      </div>}
      <p className="text-[12.5px] text-ink-500">“Save and mark as shipped” sets the order to Out for delivery and emails the customer the courier and tracking link. They also see it on their order page and under My account.</p>
    </section>
  );
}
type Row = { id: string | number; data: Record<string, string>; page?: string; status: string; created_at: string };

/** The list of enquiries with filters, search, status, reply, delete and CSV, for either store. */
/** "3 orders", "1 enquiry": what this inbox shows (Purchased orders, or the enquiries without the orders). */
function countOf(rows: Row[], only: Only | undefined): string {
  const n = only === "orders" ? rows.filter((r) => isOrder(r.data)).length : only === "enquiries" ? rows.filter((r) => !isOrder(r.data)).length : rows.length;
  return only === "orders" ? `${n} ${n === 1 ? "order" : "orders"}` : `${n} ${n === 1 ? "enquiry" : "enquiries"}`;
}
function EnquiryList<R extends Row>({ rows: every, setStatus, remove, load, name, who, orders, setPaid, ship }: { /** Shop orders can carry a shipment (the site's database keeps it). */ ship?: Ship; rows: R[]; setStatus: (r: R, s: string) => void; remove: (r: R) => void; load: () => void; name: string; who: React.ReactNode; /** This inbox keeps an order's steps (the Cloudflare database does). */ orders?: boolean; setPaid?: (r: R, paid: boolean) => void }) {
  const only = useContext(OnlyCtx), toast = useToast();
  const rows = useMemo(() => (only === "orders" ? every.filter((r) => isOrder(r.data)) : only === "enquiries" ? every.filter((r) => !isOrder(r.data)) : every), [every, only]);
  const [filter, setFilter] = useState("open");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | number | null>(null);
  const list = useMemo(() => rows.filter((r) => (filter === "open" ? r.status !== "archived" : filter === "orders" ? isOrder(r.data) && !["done", "cancelled", "archived"].includes(r.status) : filter === "regs" ? isReg(r.data) && r.status !== "archived" : filter === "all" ? true : r.status === filter) && (!q || JSON.stringify(r.data).toLowerCase().includes(q.toLowerCase()))), [rows, filter, q]);
  const counts = useMemo(() => ({ new: rows.filter((r) => r.status === "new").length, orders: rows.filter((r) => isOrder(r.data) && !["done", "cancelled", "archived"].includes(r.status)).length, anyOrder: rows.some((r) => isOrder(r.data)), regs: rows.filter((r) => isReg(r.data) && r.status !== "archived" && r.status !== "cancelled") }), [rows]);
  const regSum = useMemo(() => { const L = counts.regs, people = L.reduce((n, r) => n + Math.max(1, parseInt(r.data.count || r.data.guests || "1", 10) || 1), 0), paid = L.filter((r) => r.data._paid).length, due = L.filter((r) => r.data.total && !r.data._paid).length; return `${L.length} registration${L.length === 1 ? "" : "s"} · ${people} ${people === 1 ? "person" : "people"}${paid ? ` · ${paid} paid online` : ""}${due ? ` · ${due} still to pay` : ""}`; }, [counts.regs]);
  const csv = () => {
    const keys = filter === "regs" ? REG_CSV : only === "orders" ? ["created_at", "status", "order_no", "name", "phone", "email", "mode", "when", "address", "items", "total", "payment", "utr", "_paid"] : ["created_at", "status", "name", "email", "phone", "company", "service", "budget", "message"];
    const cell = (v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const text = [keys.join(","), ...list.map((r) => keys.map((k) => cell(k === "created_at" || k === "status" ? (r as any)[k] : r.data[k])).join(","))].join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" })); a.download = `${filter === "regs" ? "registrations" : only === "orders" ? "orders" : "enquiries"}-${name}.csv`; a.click();
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg border border-ink-600" role="group" aria-label="Show">
          {[["open", "Inbox"], ["new", `New${counts.new ? ` (${counts.new})` : ""}`], ...(counts.anyOrder ? [["orders", `Orders to do${counts.orders ? ` (${counts.orders})` : ""}`]] : []), ...(counts.regs.length ? [["regs", `Registrations (${counts.regs.length})`]] : []), ["replied", "Replied"], ["archived", "Archived"], ["all", "All"]].map(([k, l]) => (
            <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className={`btn btn-sm border-0 ${filter === k ? "bg-ink-700" : "bg-transparent"}`}>{l}</button>
          ))}
        </div>
        <input className="input w-48 py-1.5 text-sm" placeholder="Search" aria-label="Search enquiries" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="ml-auto flex gap-2"><button className="btn btn-sm" onClick={load}>↻ Refresh</button><button className="btn btn-sm" disabled={!list.length} onClick={csv}>Download CSV</button></span>
      </div>
      <p className="text-[13px] text-ink-400">{who}</p>
      {filter === "regs" && <p className="rounded-lg border border-ink-700 px-3 py-2 text-[13px] text-ink-200" data-regsum>{regSum}. Download CSV gives one row per registration, with every answer.</p>}
      {!list.length && <p className="card p-5 text-sm text-ink-400">{rows.length ? "Nothing here with this filter." : only === "orders" ? "No orders yet. When a customer places an order on your site, it appears here." : "No enquiries yet. When someone sends the form on your site, it appears here."}</p>}
      {/^Not emailed/.test(String(rows[0]?.data?._mail || "")) && <p role="status" className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2 text-[13px] text-amber-100"><b>The latest enquiry wasn't emailed to you.</b> {mailSaid(rows[0].data._mail)} It is saved here all the same.</p>}
      <ul className="flex flex-col gap-2" aria-label="Enquiries">
        {list.map((r) => {
          const d = r.data || {}, isOpen = open === r.id, ord = isOrder(d), SL = ord && orders ? ORDER_STATUS : STATUS, nx = ord && orders ? orderNext(d, r.status) : null;
          return (
            <li key={r.id} className={`overflow-hidden rounded-xl border bg-ink-950 ${r.status === "new" ? "border-brand-500/50" : "border-ink-600"}`}>
              <button type="button" aria-expanded={isOpen} onClick={() => { setOpen(isOpen ? null : r.id); if (!isOpen && r.status === "new") setStatus(r, "read"); }} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-left">
                {r.status === "new" && <span className="h-2 w-2 rounded-full bg-brand-400" aria-label="New" />}
                <b className="text-sm">{d.name || "No name"}</b>
                <span className="text-[13px] text-ink-400">{[d.company, d.service, d.type && bookingLine(d) ? d.type : ""].filter(Boolean).join(" · ")}</span>
                {bookingLine(d) && <span className="chip border-brand-400/50 text-brand-200" data-booking>{bookingLine(d)}</span>}
                {ord && (d.utr || d._paid) && <span className={`chip ${d._paid ? "border-emerald-400/50 text-emerald-200" : "border-amber-400/60 text-amber-200"}`} data-pay>{d._paid ? "Paid" : "Payment to check"}</span>}
                {isReg(d) && (d._paid || d.total) && <span className={`chip ${d._paid ? "border-emerald-400/50 text-emerald-200" : "border-amber-400/60 text-amber-200"}`} data-pay>{d._paid ? "Paid" : "To pay"}</span>}
                {isReg(d) && <span className="chip border-brand-400/50 text-brand-200" data-reg>{[d.reg_no, d.attending, d.tickets, d.total].filter(Boolean).join(" · ")}</span>}
                {ord && <span className="chip border-brand-400/50 text-brand-200" data-order>{[`Order ${d.order_no}`, d.mode, d.when, d.total].filter(Boolean).join(" · ")}</span>}
                <span className="ml-auto text-xs text-ink-500">{when(r.created_at)}</span>
                <span className={`chip ${pill(r.status)}`}>{(ord ? ORDER_STATUS : STATUS).find(([k]) => k === r.status)?.[1] || r.status}</span>
                <span className="w-full truncate text-[13px] text-ink-300">{ord ? String(d.items || "").replace(/\n/g, " · ") : isReg(d) ? [d.type, d.company, d.team, d.notes].filter(Boolean).join(" · ") : d.message}</span>
              </button>
              {isOpen && (
                <div className="flex flex-col gap-3 border-t border-ink-700 px-4 py-3">
                  <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
                    {Object.keys(LABELS).filter((k) => d[k] && !(ord && k === "message")).map((k) => (<Fragment key={k}><dt className="text-ink-400">{LABELS[k]}</dt><dd className="whitespace-pre-wrap text-ink-100">{k === "email" ? <a className="text-brand-300 underline" href={`mailto:${d.email}`}>{d.email}</a> : k === "phone" ? <a className="text-brand-300 underline" href={`tel:${d.phone}`}>{d.phone}</a> : k === "consent" ? "Yes" : d[k]}</dd></Fragment>))}
                    {Object.keys(d).filter((k) => !LABELS[k] && d[k] && !k.startsWith("_") && !HIDE.has(k)).map((k) => (<Fragment key={k}><dt className="text-ink-400">{k}</dt><dd className="whitespace-pre-wrap">{d[k]}</dd></Fragment>))}
                    {r.page && <><dt className="text-ink-400">Sent from</dt><dd className="font-mono text-xs text-ink-400">{r.page}</dd></>}
                    {d._phone && <><dt className="text-ink-400">Mobile number</dt><dd className="text-emerald-200">{d._phone}</dd></>}
                    {d._email && <><dt className="text-ink-400">Email address</dt><dd className={/^Verified/.test(d._email) ? "text-emerald-200" : "text-amber-200"}>{d._email}</dd></>}
                    {d._wa && <><dt className="text-ink-400">WhatsApp to you</dt><dd className={/^Not sent/.test(d._wa) ? "text-amber-200" : "text-ink-300"}>{d._wa}</dd></>}
                    {d._mail && <><dt className="text-ink-400">Email to you</dt><dd className={/^Not emailed/.test(d._mail) ? "text-amber-200" : "text-ink-300"}>{mailSaid(d._mail)}</dd></>}
                  </dl>
                  {(ord || isReg(d)) && d._paid && !d.utr && <p className="rounded-lg border border-emerald-400/40 px-3 py-2 text-[13px] text-emerald-100" data-payline><b>Paid online.</b> {d._paid_by || ""} Confirmed by the payment gateway; nothing to check.</p>}
                  {ord && d._stock_short && <p className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2 text-[13px] text-amber-100" data-stockline><b>Check your stock before sending this order.</b> {d._stock_short}</p>}
                  {ord && d._points && <p className="rounded-lg border border-ink-600 px-3 py-2 text-[13px] text-ink-200" data-pointsline>Points: {d._points}.</p>}
                  {ord && d._pos && <p className={`rounded-lg border px-3 py-2 text-[13px] ${/^Not sent/.test(d._pos) ? "border-amber-400/40 text-amber-100" : "border-ink-600 text-ink-200"}`} data-posline>{d._pos}{d._pos_prep ? ` Ready in about ${d._pos_prep} min.` : ""}</p>}
                  {ord && d.utr && <p className={`rounded-lg border px-3 py-2 text-[13px] ${d._paid ? "border-emerald-400/40 text-emerald-100" : "border-amber-400/40 bg-amber-400/5 text-amber-100"}`} data-payline>
                    {d._paid ? <><b>Payment received.</b> UPI reference {d.utr}.</> : <><b>The guest says they paid {d.total} by UPI, reference {d.utr}.</b> Find that reference and amount in your UPI app or bank statement before you send the order out.</>}
                    {setPaid && <button type="button" className={`btn btn-sm ml-2 ${d._paid ? "" : "btn-pri"}`} onClick={() => setPaid(r, !d._paid)}>{d._paid ? "Not received after all" : "Payment received"}</button>}
                  </p>}
                  {ord && ship && /shop/i.test(String(d.mode || "")) && r.status !== "cancelled" && <ShipBox r={r} ship={ship} />}
                  <div className="flex flex-wrap items-center gap-2">
                    {nx && <button type="button" className="btn btn-sm btn-pri" onClick={() => setStatus(r, nx[0])}>{nx[1]}</button>}
                    {d.email && !ord && <a className="btn btn-sm btn-pri" href={`mailto:${encodeURI(String(d.email).trim())}?subject=${encodeURIComponent("Re: your enquiry")}`} onClick={() => {
                      // The email app opens from the link itself. The card is marked Replied a moment later: changing it during
                      // the click (it can leave the list, under a "New" filter) stopped some phones from opening the email app.
                      // The address is copied too, for a device with no email app set up.
                      const to = String(d.email).trim(); try { void navigator.clipboard?.writeText(to).catch(() => {}); } catch { /* not allowed here */ }
                      setTimeout(() => { if (r.status !== "replied") void setStatus(r, "replied"); toast(`Opening your email app. If nothing opened, the address ${to} is copied: paste it into your email.`); }, 800);
                    }}>Reply by email</a>}
                    {d.phone && <a className={`btn btn-sm ${d.email || nx ? "" : "btn-pri"}`} href={`tel:${String(d.phone).replace(/[^\d+]/g, "")}`}>Call</a>}
                    {d.phone && <a className="btn btn-sm" href={`https://wa.me/${d.phone.replace(/\D/g, "")}`} target="_blank" rel="noopener">WhatsApp</a>}
                    <select aria-label="Status" className="input w-auto py-1.5 text-sm" value={r.status} onChange={(e) => setStatus(r, e.target.value)}>{SL.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                    {nx && r.status !== "cancelled" && <button type="button" className="btn btn-sm" onClick={() => setStatus(r, "cancelled")}>Cancel the order</button>}
                    <button className="btn btn-sm btn-danger ml-auto" onClick={() => remove(r)}>Delete</button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}


function FileInbox({ url, token }: { url: string; token: string }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [rows, setRows] = useState<(InboxEnquiry & { id: string })[] | null>(null);
  const [err, setErr] = useState(""), [more, setMore] = useState(false);
  const load = async () => {
    setErr("");
    try { const j = await inboxCall<{ items: InboxEnquiry[]; more?: boolean }>(url, token, { action: "list" }); setRows(j.items.map((x) => ({ ...x, id: x.path }))); setMore(!!j.more); }
    catch (e: any) { setErr(e?.message || "Couldn't load enquiries."); }
  };
  useEffect(() => { load(); }, [url, token]);
  const setStatus = async (r: InboxEnquiry, status: string) => {
    setRows((x) => (x || []).map((y) => (y.path === r.path ? { ...y, status } : y)));
    try { await inboxCall(url, token, { action: "status", path: r.path, status }); } catch (e: any) { toast(e?.message || "Couldn't update it.", "bad"); load(); }
  };
  const remove = async (r: InboxEnquiry) => {
    if (!(await confirm("Delete this enquiry?", `From ${r.data.name || r.data.email || "a visitor"}. Its file is deleted from the repository.`, "Delete", true))) return;
    try { await inboxCall(url, token, { action: "delete", path: r.path }); setRows((x) => (x || []).filter((y) => y.path !== r.path)); toast("Deleted"); }
    catch (e: any) { toast(e?.message || "Couldn't delete it.", "bad"); }
  };
  if (err) return <section className="card flex max-w-xl flex-col gap-3 p-5"><p className="text-sm text-red-300">{err}</p><button className="btn self-start" onClick={load}>Try again</button></section>;
  if (!rows) return <SkelRows n={5} label="Loading enquiries" />;
  return <EnquiryList rows={rows} setStatus={setStatus} remove={remove} load={load} name="site" who={<>{rows.length} enquir{rows.length === 1 ? "y" : "ies"}, saved as JSON files in a private GitHub repository{more ? " (showing the newest 300)" : ""}.</>} />;
}

/** Enquiries kept in the Studio's Cloudflare database (sites hosted there). */
function CfInbox({ cf, account }: { cf: CfSiteCfg; account?: string }) {
  const only = useContext(OnlyCtx);
  const toast = useToast();
  const confirm = useConfirm();
  const [rows, setRows] = useState<Row[] | null>(null), [err, setErr] = useState(""), [who, setWho] = useState("");
  const load = async () => {
    setErr("");
    try { const e = await siteEnquiries(cf, account); setWho((await cfSignedIn(cf.api)) || (e.bridged ? "your Studio (its database reaches this site)" : "")); setRows((await e.list()).map((r) => ({ ...r, id: r.id }))); }
    catch (e: any) { setErr(e?.status === 401 ? "Sign in to this site's admin page (or the Studio's hosting dialog) on this device to read enquiries." : e?.message || "Couldn't load enquiries."); }
  };
  useEffect(() => { load(); }, [cf.api, cf.site]);
  const setStatus = async (r: Row, status: string) => {
    setRows((x) => (x || []).map((y) => (y.id === r.id ? { ...y, status } : y)));
    try { await (await siteEnquiries(cf, account)).status(Number(r.id), status); } catch (e: any) { toast(e?.message || "Couldn't update it.", "bad"); load(); }
  };
  const remove = async (r: Row) => {
    if (!(await confirm("Delete this enquiry?", `From ${r.data.name || r.data.email || "a visitor"}. This can't be undone.`, "Delete", true))) return;
    try { await (await siteEnquiries(cf, account)).remove(Number(r.id)); setRows((x) => (x || []).filter((y) => y.id !== r.id)); toast("Deleted"); }
    catch (e: any) { toast(e?.message || "Couldn't delete it.", "bad"); }
  };
  if (err) return <section className="card flex max-w-xl flex-col gap-3 p-5"><p className="text-sm text-red-300">{err}</p><button className="btn self-start" onClick={load}>Try again</button></section>;
  if (!rows) return <SkelRows n={5} label="Loading enquiries" />;
  const setPaid = async (r: Row, paid: boolean) => {
    setRows((x) => (x || []).map((y) => (y.id === r.id ? { ...y, data: { ...y.data, _paid: paid ? "yes" : "" } } : y)));
    try { await (await siteEnquiries(cf, account)).paid(Number(r.id), paid); toast(paid ? "Marked as paid. The guest's order page shows it." : "Marked as not received."); } catch (e: any) { toast(e?.message || "Couldn't update it.", "bad"); load(); }
  };
  const ship: Ship = {
    save: async (r, b) => { try { const g = await (await siteEnquiries(cf, account)).track(Number(r.id), b); setRows((x) => (x || []).map((y) => (y.id === r.id ? { ...y, status: g.status, data: g.data } : y))); toast(b.ship ? (g.mail && !/^Not emailed/.test(g.mail) ? "Marked as shipped. The customer has been emailed." : "Marked as shipped.") : b.awb || b.url ? "Tracking saved." : "Tracking removed."); return g; } catch (e: any) { toast(e?.message || "Couldn't save the tracking.", "bad"); return null; } },
    live: async (r) => { try { const g = await (await siteEnquiries(cf, account)).live(Number(r.id)); if (g.live) setRows((x) => (x || []).map((y) => (y.id === r.id ? { ...y, status: g.status, data: { ...y.data, _trk: JSON.stringify(g.live) } } : y))); return g; } catch (e: any) { toast(e?.message || "Couldn't check the tracking.", "bad"); return null; } },
  };
  return <EnquiryList rows={rows} ship={ship} setStatus={setStatus} setPaid={setPaid} remove={remove} load={load} orders name={cf.site} who={<>Signed in as {who} · {countOf(rows, only)} for <b className="text-ink-200">{cf.site}</b></>} />;
}
