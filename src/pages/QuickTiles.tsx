// The two shortcuts on each project tile: Quick setup (who can sign in to the site's admin page, and publishing) and
// Overview (what needs attention: new and processing orders, abandoned carts, submitted enquiries). Each one turns the
// project's card over into a window (ui/FlipModal).
import { useEffect, useState, type ReactNode } from "react";
import { cleanContact, type ClientContact, type ProjectMeta, type Studio, type StudioIndex } from "../lib/studio";
import { cfCall, cfSession, cfxList, siteEnquiries } from "../lib/cfdb";
import { designHost, diyCode, diyGet } from "../lib/designapi";
import { loadHostConfig } from "../lib/studiohost";
import { siteAddress } from "../lib/hosting";
import { TEMPLATES } from "../schema";
import { LoginEmails } from "./SitesHostingCard";
import { FlipModal } from "../ui/FlipModal";

/** Opens a project with one of its publish dialogs already showing. */
export function openPublish(p: ProjectMeta, modal: "host" | "publish") {
  try { sessionStorage.setItem("studio-open-modal", p.id + ":" + modal); } catch { /* the project opens without it */ }
  location.hash = "#/p/" + p.id;
}

const Sec = ({ title, children, note }: { title: string; note?: string; children: ReactNode }) => (
  <section className="flex flex-col gap-2 rounded-2xl border border-ink-700 bg-ink-950/40 p-4" aria-label={title}>
    <h3 className="text-[12px] font-extrabold uppercase tracking-wider text-ink-400">{title}</h3>
    {note && <p className="text-[13px] text-ink-400">{note}</p>}
    {children}
  </section>
);

/** Where the project is live, in words, and its address. */
function whereLive(p: ProjectMeta): { label: string; url: string } {
  const h = p.host;
  if (h) return { label: h.kind === "cloudflare" ? "Live on Cloudflare" : h.kind === "netlify" ? "Live on Netlify" : "Live", url: siteAddress(h) };
  if (p.publish) return { label: "Live on GitHub Pages", url: `https://${p.publish.owner}.github.io/${p.publish.repo}/` };
  return { label: "Not published yet", url: "" };
}
/** The top of both windows: what it is, the project's name, its kind, where it's live and its address. */
export function Head({ kicker, p }: { kicker: string; p: ProjectMeta }) {
  const w = whereLive(p), t = TEMPLATES[p.template];
  return (
    <div className="flex flex-col gap-1.5 pr-10">
      <span className="text-[11.5px] font-extrabold uppercase tracking-[.18em] text-brand-300">{kicker}</span>
      <h2 className="truncate font-display text-2xl font-extrabold leading-tight tracking-tight">{p.name}</h2>
      <div className="flex flex-wrap items-center gap-1.5 text-[12.5px]">
        <span className="chip">{t?.name || p.template}</span>
        <span className={`chip ${w.url ? "border-emerald-400/50 text-emerald-200" : "border-amber-400/50 text-amber-200"}`}><span aria-hidden className={`h-1.5 w-1.5 rounded-full ${w.url ? "bg-emerald-400" : "bg-amber-400"}`} />{w.label}</span>
        {w.url && <a className="truncate text-brand-300 underline-offset-2 hover:underline" href={w.url} target="_blank" rel="noopener noreferrer">{w.url.replace(/^https:\/\//, "").replace(/\/$/, "")} ↗</a>}
      </div>
    </div>
  );
}

/** Where this site's admin-page logins are kept: its own Cloudflare database, or (a GitHub Pages site with email sign-in)
 *  the Studio's database. null while looking, false when there's none. */
function useLogins(p: ProjectMeta): { cf: { api: string; site: string }; account?: string } | null | false {
  const h = p.host, [gh, setGh] = useState<{ cf: { api: string; site: string } } | null | false>(null);
  useEffect(() => {
    if (h?.cf || h) return; if (!p.publish) { setGh(false); return; }
    let live = true;
    (async () => {
      const hc = await loadHostConfig().catch(() => null);
      if (!hc || hc.kind !== "cloudflare" || !cfSession.load(hc.api)) { if (live) setGh(false); return; }
      const r = await cfCall<any>(hc.api, "/site/people?scope=" + encodeURIComponent("studio:" + hc.studio) + "&site=" + encodeURIComponent(p.id)).catch(() => null);
      if (live) setGh(r?.linked ? { cf: { api: hc.api, site: p.id } } : false);
    })();
    return () => { live = false; };
  }, [p.id, p.publish?.repo, !!h]);
  if (h?.cf) return { cf: h.cf, account: h.kind === "cloudflare" ? h.account : undefined };
  if (h) return false;
  return gh;
}

const when = (iso?: string) => { if (!iso) return "—"; const d = new Date(iso); return isNaN(+d) ? "—" : d.toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }); };
/** One row of facts: a label and its value (a dash when there's none). */
const Fact = ({ k, children }: { k: string; children: ReactNode }) => <div className="grid grid-cols-[8.5rem_1fr] items-baseline gap-3 py-1.5 text-[13.5px]"><dt className="text-ink-400">{k}</dt><dd className="min-w-0 break-words text-ink-100">{children || <span className="text-ink-500">—</span>}</dd></div>;
/** A section that folds away (its open state is remembered per section). */
function Fold({ id, title, children, open: start = true }: { id: string; title: string; children: ReactNode; open?: boolean }) {
  const key = "studio-qs-fold:" + id;
  const [open, setOpen] = useState(() => { try { const v = localStorage.getItem(key); return v === null ? start : v === "1"; } catch { return start; } });
  return (
    <details open={open} onToggle={(e) => { const o = (e.currentTarget as HTMLDetailsElement).open; setOpen(o); try { localStorage.setItem(key, o ? "1" : "0"); } catch { /* private mode */ } }} className="group rounded-2xl border border-ink-700 bg-ink-950/40">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[12px] font-extrabold uppercase tracking-wider text-ink-400 hover:text-ink-100 [&::-webkit-details-marker]:hidden">{title}<span aria-hidden className="text-[11px] transition group-open:rotate-180">▾</span></summary>
      <div className="border-t border-ink-700/70 px-4 pb-3 pt-1.5">{children}</div>
    </details>
  );
}
const telOf = (v: string) => v.replace(/[^\d+]/g, "");

type QsTab = "client" | "who" | "publish" | "notes";
export function QuickSetup({ project, onClose, start, from, studio, onIndex, onClient }: { project: ProjectMeta; onClose: () => void; start?: QsTab; from: HTMLElement | null; studio?: Studio; onIndex?: (i: StudioIndex) => void; /** A DIY project: open what the customer sent. */ onClient?: () => void }) {
  const h = project.host, logins = useLogins(project);
  const [tab, setTab] = useState<QsTab>(start || "client");
  const host = h ? (h.kind === "cloudflare" ? "Cloudflare" : h.kind === "netlify" ? "Netlify" : "its host") : "";
  const tabs: [QsTab, string][] = [["client", "Client"], ["who", "Who can sign in"], ["publish", "Publish"], ...(studio?.me ? [["notes", "My notes"] as [QsTab, string]] : [])];
  // Client: name and how to reach them, saved on the project in the Studio.
  const [c, setC] = useState({ client: project.client || "", ...(project.contact || {}) } as { client: string } & ClientContact), [saving, setSaving] = useState(""), [msg, setMsg] = useState("");
  const dirty = JSON.stringify(cleanContact(c) || {}) !== JSON.stringify(project.contact || {}) || c.client.trim() !== (project.client || "");
  // Filled in already (saved on the project, or what the customer sent with a DIY order): shown, not edited here.
  // Only the empty ones can be typed in.
  const [fromDiy, setFromDiy] = useState<Record<string, string>>({});
  const locked = (k: "client" | keyof ClientContact) => !!(k === "client" ? (project.client || "").trim() : (project.contact as any)?.[k]) || !!fromDiy[k];
  useEffect(() => {
    if (!project.diy) return; let live = true;
    designHost().then(async (h) => { if (!h || !live) return; const st = await diyGet(h, project.diy!.num).catch(() => null); if (!st || !live) return;
      const got: Record<string, string> = {}; if (st.person) got.client = st.person; if (st.email) got.email = st.email; if (st.phone) got.phone = st.phone; if (st.city) got.city = st.city;
      const use: Record<string, string> = {}; for (const [k, v] of Object.entries(got)) if (!(k === "client" ? (project.client || "").trim() : (project.contact as any)?.[k])) use[k] = v;
      setFromDiy(use); setC((x) => ({ ...x, ...use }));
    });
    return () => { live = false; };
  }, [project.id]);
  // The Cloudflare account's name (as kept in the Studio's database), for Publish.
  const [acctName, setAcctName] = useState("");
  useEffect(() => {
    const a = h?.kind === "cloudflare" ? h.account : ""; if (!a) return; let live = true;
    loadHostConfig().then(async (hc) => { if (!hc || hc.kind !== "cloudflare" || !cfSession.load(hc.api)) return; const l = await cfxList(hc.api, hc.studio).catch(() => null); if (!l || !live) return;
      setAcctName(l.main === a ? "the Studio's main account" : l.accounts.find((x) => x.id === a)?.name || ""); }).catch(() => {});
    return () => { live = false; };
  }, [h?.account]);
  const saveClient = async () => {
    if (!studio || !onIndex) return; setSaving("client"); setMsg("");
    try { onIndex(await studio.updateMeta(project.id, { client: c.client.trim().slice(0, 120), contact: cleanContact(c) }, "Update client details")); setMsg("Saved"); }
    catch (e: any) { setMsg(e?.message || "Couldn't save."); }
    setSaving("");
  };
  // My notes: the signed-in person's own, kept under their name.
  const [note, setNote] = useState<{ text: string; at: string } | null>(null), [noteWas, setNoteWas] = useState("");
  useEffect(() => { if (tab !== "notes" || note || !studio) return; studio.loadNotes().then((all) => { const n = all[project.id] || { text: "", at: "" }; setNote(n); setNoteWas(n.text); }).catch(() => setNote({ text: "", at: "" })); }, [tab]);
  const saveNote = async () => { if (!studio || !note) return; setSaving("note"); setMsg(""); try { const at = await studio.saveNote(project.id, note.text); setNote({ ...note, at }); setNoteWas(note.text); setMsg("Note saved"); } catch (e: any) { setMsg(e?.message || "Couldn't save the note."); } setSaving(""); };
  useEffect(() => { setMsg(""); }, [tab]);
  const last = [...(project.exports || [])].sort((a, b) => b.at.localeCompare(a.at))[0];
  const field = (k: keyof ClientContact, label: string, type = "text", ph = "") => (
    <label className="flex flex-col gap-1 text-[12.5px] font-semibold text-ink-300">{label}
      <input className="input disabled:cursor-not-allowed disabled:opacity-80" type={type} value={c[k] || ""} placeholder={locked(k) ? "" : ph} autoComplete="off" disabled={locked(k)} title={locked(k) ? (fromDiy[k] ? "From the customer's DIY order" : "Saved on the project") : undefined} onChange={(e) => setC({ ...c, [k]: e.target.value })} /></label>
  );
  const w = whereLive(project);
  return (
    <FlipModal from={from} title={`Quick setup · ${project.name}`} onClose={onClose} head={<>
      <Head kicker="Quick setup" p={project} />
      <div role="tablist" aria-label="Quick setup" className="scroll-thin mt-4 flex max-w-full gap-1 self-start overflow-x-auto rounded-full border border-ink-700 bg-ink-950/40 p-1">
        {tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`whitespace-nowrap rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${tab === k ? "bg-brand-500 text-white" : "text-ink-300 hover:text-ink-100"}`}>{l}</button>)}
      </div>
    </>} footer={<div className="flex w-full flex-wrap items-center gap-2">
      {msg && <span role="status" className={`text-[13px] ${/saved/i.test(msg) ? "text-emerald-300" : "text-amber-200"}`}>{msg}</span>}
      <a className="btn btn-sm ml-auto" href={`#/p/${project.id}`} onClick={onClose}>Open project</a>
      {tab === "client" && studio && <button type="button" className="btn btn-pri btn-sm" disabled={!dirty || !!saving} onClick={saveClient}>{saving === "client" ? "Saving…" : "Save client details"}</button>}
      {tab === "notes" && studio && <button type="button" className="btn btn-pri btn-sm" disabled={!note || note.text === noteWas || !!saving} onClick={saveNote}>{saving === "note" ? "Saving…" : "Save note"}</button>}
    </div>}>
      {tab === "client" && <>
        <Sec title="Client" note={`Who this website is for and how to reach them. Kept in the Studio only: never shown on the site.${Object.keys(fromDiy).length ? " Filled in from the customer's DIY order: press Save client details to keep it on the project." : ""} What's filled in stays as it is; empty boxes can be filled.`}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-[12.5px] font-semibold text-ink-300 sm:col-span-2">Name
              <input className="input disabled:cursor-not-allowed disabled:opacity-80" value={c.client} placeholder="Client or contact person" disabled={locked("client")} title={locked("client") ? (fromDiy.client ? "From the customer's DIY order" : "Saved on the project") : undefined} onChange={(e) => setC({ ...c, client: e.target.value })} /></label>
            {field("company", "Company / business")}
            {field("city", "City")}
            {field("email", "Email", "email", "name@example.com")}
            {field("phone", "Phone", "tel", "+91 …")}
            {field("whatsapp", "WhatsApp", "tel", "Same as phone if empty")}
            {field("web", "Their website or social", "text", "instagram.com/…")}
          </div>
          {(c.email || c.phone || c.whatsapp) && <div className="flex flex-wrap gap-2 pt-1">
            {c.email && <a className="btn btn-sm" href={`mailto:${c.email}`}>Email</a>}
            {c.phone && <a className="btn btn-sm" href={`tel:${telOf(c.phone)}`}>Call</a>}
            {(c.whatsapp || c.phone) && <a className="btn btn-sm" href={`https://wa.me/${telOf(c.whatsapp || c.phone || "").replace(/^\+/, "")}`} target="_blank" rel="noopener noreferrer">WhatsApp ↗</a>}
          </div>}
        </Sec>
        {project.diy && <Sec title="From the DIY order" note={`${project.diy.plan === "self" ? "Self edit" : "Assist"} plan. What the customer sent (their brief, files and replies) is in Client details.`}>
          {onClient && <button type="button" className="btn btn-sm self-start" onClick={onClient}>Open client details</button>}
        </Sec>}
      </>}
      {tab === "who" && <Sec title="Admin page · who can sign in" note="These emails can open this site's admin page; each gets a 6-digit code.">
        {logins === null ? <p className="text-[13px] text-ink-400" role="status">Looking for this site's logins…</p>
          : logins ? <LoginEmails cf={logins.cf} account={logins.account} name={project.name} startOpen />
          : <p className="text-[13px] text-amber-200">{h ? "This site keeps its logins in Supabase: manage them in the site's admin page."
            : project.publish ? "Email sign-in isn't set up for this GitHub site. Publish it to GitHub again with “Sign in to the admin page with an email code” on (it needs your Studio's database on Cloudflare, signed in on this device)."
            : "Not published yet. Publish this site (GitHub or Cloudflare) with email sign-in to add login emails."}</p>}
      </Sec>}
      {tab === "publish" && <div className="flex flex-col gap-3">
        <Sec title="Publish" note={h ? `Hosted on ${host}. Publishing opens the project with the publish window ready.` : project.publish ? "On GitHub Pages. Publishing opens the project with the publish window ready." : "Not published yet. Pick where to host it."}>
          <div className="flex flex-wrap gap-2">
            {h && <button type="button" className="btn btn-pri btn-sm" onClick={() => openPublish(project, "host")}>Publish to {host}</button>}
            {!h && <button type="button" className="btn btn-pri btn-sm" onClick={() => openPublish(project, "publish")}>Publish to GitHub</button>}
            {!h && !project.publish && <button type="button" className="btn btn-sm" onClick={() => openPublish(project, "host")}>Host to external services</button>}
            {h && project.publish && <button type="button" className="btn btn-sm" onClick={() => openPublish(project, "publish")}>Also update GitHub</button>}
            {w.url && <a className="btn btn-sm" href={w.url} target="_blank" rel="noopener noreferrer">Open live site ↗</a>}
          </div>
        </Sec>
        <Fold id="where" title="Where it's live">
          <dl className="divide-y divide-ink-800">
            <Fact k="Status">{project.status === "published" ? "Published" : project.status === "exported" ? "Exported" : "Draft"}</Fact>
            <Fact k="Host">{h ? host : project.publish ? "GitHub Pages" : ""}</Fact>
            <Fact k="Worker address">{w.url && <a className="text-brand-300 hover:underline" href={w.url} target="_blank" rel="noopener noreferrer">{w.url.replace(/^https:\/\//, "").replace(/\/$/, "")}</a>}</Fact>
            {h && h.url && siteAddress(h) !== h.url.replace(/\/?$/, "/") && <Fact k="Default address">{h.url.replace(/^https:\/\//, "").replace(/\/$/, "")}</Fact>}
            <Fact k="Own domain">{h?.domain ? h.domain : h?.domainSetup ? `${h.domainSetup.name} (waiting for its nameservers)` : ""}</Fact>
            {h && <Fact k="Site name">{h.siteName}</Fact>}
            {h?.kind === "cloudflare" && <Fact k="Account">{h.account ? <span className="flex flex-wrap items-center gap-2"><span className="break-all font-mono text-[12.5px]">{h.account}</span>{acctName && <span className="text-ink-300">{acctName}</span>}{project.diy && <span className="chip px-2 py-0 font-mono text-[11px]">{diyCode(project.diy.num)}</span>}</span> : ""}</Fact>}
            {h?.cf && <Fact k="Its data">{`${project.diy?.plan === "self" ? "Its own database" : "The site's database"} on ${h.kind === "cloudflare" ? "Cloudflare" : h.kind === "netlify" ? "Netlify" : "its host"}${acctName ? ` · ${acctName}` : h.kind === "cloudflare" && h.account ? ` · account ${h.account}` : ""}`}</Fact>}
            {project.publish && <Fact k="GitHub">{`${project.publish.owner}/${project.publish.repo} · ${project.publish.branch}`}</Fact>}
          </dl>
        </Fold>
        <Fold id="history" title="Versions and changes" open={false}>
          <dl className="divide-y divide-ink-800">
            <Fact k="Last published">{last ? `${when(last.at)} · v${last.version} · ${last.kind === "github" ? "GitHub" : last.kind === "zip" ? "ZIP" : last.kind[0].toUpperCase() + last.kind.slice(1)}` : ""}</Fact>
            <Fact k="Version">{project.version ? "v" + project.version : ""}</Fact>
            <Fact k="Content changed">{when(project.contentAt || project.updatedAt)}</Fact>
            <Fact k="In step with live">{project.syncedAt ? when(project.syncedAt) : ""}</Fact>
            <Fact k="Created">{when(project.createdAt)}</Fact>
            <Fact k="Publishes">{(project.exports || []).length || ""}</Fact>
          </dl>
        </Fold>
      </div>}
      {tab === "notes" && <Sec title="My notes" note="Only you see these: they're kept under your sign-in, not on the project or the site.">
        {note === null ? <p className="text-[13px] text-ink-400" role="status">Loading your notes…</p> : <>
          <textarea className="input min-h-[12rem] font-[inherit] leading-relaxed" value={note.text} placeholder="Calls, ideas, what the client asked for, reminders…" onChange={(e) => setNote({ ...note, text: e.target.value })}
            onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); saveNote(); } }} aria-label="My notes on this project" />
          <p className="text-[12px] text-ink-500">{note.at ? `Last saved ${when(note.at)}` : "Not saved yet"}{note.text !== noteWas ? " · unsaved changes" : ""} · Ctrl+S saves</p>
        </>}
      </Sec>}
    </FlipModal>
  );
}

type Row = { id: number; data: Record<string, string>; status: string; created_at: string };
type Cart = { ckey: string; email: string; name: string; total: number; status: string; updated_at?: string };
const isOrder = (d: any) => !!(d && d.order_no);
const CLOSED = ["done", "cancelled", "archived", "delivered", "completed", "rejected"];
const ago = (iso: string) => { const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)); return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " d ago"; };

/** What's waiting on this site: counts first, then the latest few. */
export function QuickOverview({ project, onClose, from }: { project: ProjectMeta; onClose: () => void; from: HTMLElement | null }) {
  const h = project.host, cf = h?.cf || null, shop = project.template === "store" || project.template === "restaurant";
  const [rows, setRows] = useState<Row[] | null>(null), [carts, setCarts] = useState<Cart[] | null | "na">(null), [err, setErr] = useState("");
  useEffect(() => {
    if (!cf) return; let live = true;
    (async () => {
      try { const l = await (await siteEnquiries(cf, h!.kind === "cloudflare" ? h!.account : undefined)).list(); if (live) setRows(l as Row[]); }
      catch (e: any) { if (live) { setRows([]); setErr(e?.message || "Couldn't read this site's database."); } }
      if (shop) { try { const d = await cfCall<{ rows: Cart[] }>(cf.api, `/rc/list?scope=${encodeURIComponent("site:" + cf.site)}`); if (live) setCarts(d.rows || []); } catch { if (live) setCarts("na"); } }
    })();
    return () => { live = false; };
  }, [cf?.api, cf?.site]);
  const money = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
  const orders = (rows || []).filter((r) => isOrder(r.data)), enq = (rows || []).filter((r) => !isOrder(r.data));
  const open = orders.filter((r) => !CLOSED.includes(r.status)), fresh = open.filter((r) => r.status === "new" || r.status === "read"), proc = open.filter((r) => !(r.status === "new" || r.status === "read"));
  const newEnq = enq.filter((r) => r.status === "new"), liveEnq = enq.filter((r) => r.status !== "archived");
  const abandoned = Array.isArray(carts) ? carts.filter((c) => c.status === "open") : [];
  const Stat = ({ n, l, hot }: { n: number | string; l: string; hot?: boolean }) => <div className={`rounded-2xl border px-4 py-3.5 ${hot ? "border-brand-500/60 bg-brand-500/10" : "border-ink-700 bg-ink-950/40"}`}><div className="font-display text-3xl font-extrabold leading-none">{n}</div><div className="mt-1.5 text-[12.5px] text-ink-400">{l}</div></div>;
  const who = (d: Record<string, string>) => d.name || d.email || "Guest";
  return (
    <FlipModal from={from} title={`Overview · ${project.name}`} onClose={onClose} head={<Head kicker="Overview" p={project} />} footer={<a className="btn btn-pri btn-sm" href={`#/p/${project.id}`} onClick={onClose}>Open project</a>}>
      {!cf ? <p className="text-[13px] text-amber-200">{shop ? "Orders, carts and enquiries are kept on the site's Cloudflare database. Publish this site to Cloudflare to see them here." : "Enquiries are kept on the site's Cloudflare database. Publish this site to Cloudflare to see them here."}</p>
        : rows === null ? <p className="text-sm text-ink-400" role="status">Loading…</p> : <>
          {err && <p role="status" className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2 text-[13px] text-amber-100">{err}</p>}
          {shop ? <>
            <div className="grid grid-cols-3 gap-2" aria-label="Orders and carts">
              <Stat n={fresh.length} l="New orders" hot={fresh.length > 0} /><Stat n={proc.length} l="Processing" />
              <Stat n={carts === "na" ? "–" : carts === null ? "…" : abandoned.length} l="Abandoned carts" />
            </div>
            {carts === "na" && <p className="text-[12.5px] text-ink-400">Abandoned carts need you signed in to this site's database on this device (or its database updated once).</p>}
            <Sec title="Latest open orders">{open.length ? <ul className="flex flex-col divide-y divide-ink-700 text-[13px]">{open.slice(0, 6).map((r) => <li key={r.id} className="flex flex-wrap items-center gap-2 py-1.5"><b>{r.data.order_no}</b><span>{who(r.data)}</span><span className="text-ink-400">{r.data.total || ""}</span><span className="chip ml-auto">{r.status === "new" ? "New" : r.status}</span><span className="text-ink-400">{ago(r.created_at)}</span></li>)}</ul> : <p className="text-[13px] text-ink-400">No orders waiting.</p>}</Sec>
            {abandoned.length > 0 && <Sec title="Abandoned carts"><ul className="flex flex-col divide-y divide-ink-700 text-[13px]">{abandoned.slice(0, 5).map((c) => <li key={c.ckey} className="flex flex-wrap items-center gap-2 py-1.5"><span>{c.name || c.email}</span><span className="text-ink-400">{money(+c.total || 0)}</span></li>)}</ul></Sec>}
          </> : <>
            <div className="grid grid-cols-2 gap-2" aria-label="Enquiries"><Stat n={newEnq.length} l="New enquiries" hot={newEnq.length > 0} /><Stat n={liveEnq.length} l="Submitted in total" /></div>
            <Sec title="Latest enquiries">{liveEnq.length ? <ul className="flex flex-col divide-y divide-ink-700 text-[13px]">{liveEnq.slice(0, 6).map((r) => <li key={r.id} className="flex flex-wrap items-center gap-2 py-1.5"><b>{who(r.data)}</b><span className="truncate text-ink-400">{(r.data.message || r.data.subject || "").slice(0, 60)}</span>{r.status === "new" && <span className="chip ml-auto">New</span>}<span className="text-ink-400">{ago(r.created_at)}</span></li>)}</ul> : <p className="text-[13px] text-ink-400">No enquiries yet.</p>}</Sec>
          </>}
        </>}
    </FlipModal>
  );
}

