// Settings → Database Management: the records in the Studio's database, by kind, in three tabs: the Studio itself, DIY, and
// each client project's site. Search, select several to delete, edit the main fields, add (for some kinds) and set or clear an
// expiry date (the record is deleted once it passes). Rows only: whole databases are never removed here. Administrators only.
import { useEffect, useMemo, useState } from "react";
import { cfCall } from "../lib/cfdb";
import type { ProjectMeta } from "../lib/studio";
import { useConfirm, useToast } from "../ui/kit";

type Grp = "studio" | "diy" | "site";
type ColInfo = { id: string; label: string; cols: string[]; edit: string[]; add: string[]; long: string[] };
type Row = Record<string, any> & { _rid: number; _exp: string | null };

const LABEL: Record<string, string> = { added_at: "Added", updated_at: "Updated", created_at: "Created", updated_by: "By", last_at: "Last seen", order_no: "Order", ckey: "Customer", theme_name: "Theme", num: "DIY", qid: "Submission", cc: "Country", dev: "Device", src: "Source", ref: "Came from" };
const nice = (k: string) => LABEL[k] || k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const show = (k: string, v: any) => {
  if (v == null || v === "") return "—";
  if (k === "size" && typeof v === "number") return v >= 1e6 ? (v / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(v / 1e3)) + " KB";
  if (k === "amount" && typeof v === "number") return "₹" + (v / 100).toLocaleString("en-IN");
  if (/(_at|^at)$/.test(k) && typeof v === "string") { try { return new Date(v).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }); } catch { return v; } }
  return String(v);
};
const day = (iso: string) => { try { return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); } catch { return iso; } };

export function DbManagement({ api, scope, projects }: { api: string; scope: string; projects: ProjectMeta[] }) {
  const [grp, setGrp] = useState<Grp>("studio"), [site, setSite] = useState(""), [find, setFind] = useState("");
  // Client projects: the ones published on Cloudflare with their data in this database (a site on another Cloudflare account
  // has its own database there, so it's listed but opened from that account).
  const sites = useMemo(() => projects.filter((p) => p.host?.kind === "cloudflare" && p.host.cf?.site).map((p) => ({ id: p.host!.cf!.site, name: p.name, here: (p.host!.cf!.api || "").replace(/\/+$/, "") === api.replace(/\/+$/, ""), diy: !!p.diy })), [projects, api]);
  const shown = sites.filter((s) => !find.trim() || (s.name + " " + s.id).toLowerCase().includes(find.trim().toLowerCase()));
  const tabs: [Grp, string][] = [["studio", "Picaffectz Studio"], ["diy", "DIY"], ["site", "Client Projects"]];
  return (
    <div className="flex max-w-6xl flex-col gap-4">
      <p className="text-sm text-ink-300">Everything kept in the Studio's database on Cloudflare, by kind. Search, select several to delete, edit, add, and set an expiry date (the record is deleted by itself once it passes). Changes go straight to the database. Rows only: whole databases are never removed here.</p>
      <div className="flex flex-wrap gap-1 border-b border-ink-700" role="tablist" aria-label="Database part">
        {tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={grp === k} onClick={() => setGrp(k)} className={`-mb-px border-b-2 px-3.5 py-2 text-sm font-semibold transition ${grp === k ? "border-brand-400 text-ink-100" : "border-transparent text-ink-400 hover:text-ink-200"}`}>{l}</button>)}
      </div>
      {grp === "site" ? (
        <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
          <aside className="flex flex-col gap-2">
            <input className="input" type="search" aria-label="Search client projects" placeholder="Search client projects" value={find} onChange={(e) => setFind(e.target.value)} />
            <ul className="flex max-h-[32rem] flex-col gap-1 overflow-y-auto" aria-label="Client projects">
              {shown.map((s) => <li key={s.id}><button type="button" onClick={() => s.here && setSite(s.id)} disabled={!s.here} title={s.here ? "" : "Its data is in the database on its own Cloudflare account"} className={`w-full rounded-lg px-3 py-2 text-left text-[13.5px] transition ${site === s.id ? "bg-brand-500/15 text-ink-100" : "text-ink-300 hover:bg-ink-800"} disabled:opacity-50`}>
                <b className="block truncate font-semibold">{s.name}</b><span className="text-[11.5px] text-ink-400">{s.id}{s.diy ? " · DIY" : ""}{s.here ? "" : " · on its own account"}</span>
              </button></li>)}
              {!shown.length && <li className="px-3 py-2 text-[13px] text-ink-400">{sites.length ? "No project matches." : "No client project is published on Cloudflare yet."}</li>}
            </ul>
          </aside>
          {site ? <Browser key={site} api={api} scope={scope} grp="site" site={site} /> : <p className="rounded-xl border border-ink-700 p-6 text-sm text-ink-400">Choose a client project to open its records.</p>}
        </div>
      ) : <Browser key={grp} api={api} scope={scope} grp={grp} site="" />}
    </div>
  );
}

function Browser({ api, scope, grp, site }: { api: string; scope: string; grp: Grp; site: string }) {
  const toast = useToast(), confirm = useConfirm();
  const call = <T,>(b: any) => cfCall<T>(api, `/dbm?scope=${encodeURIComponent(scope)}`, { method: "POST", body: JSON.stringify({ grp, site, ...b }) });
  const [cols, setCols] = useState<ColInfo[]>([]), [counts, setCounts] = useState<Record<string, number>>({}), [col, setCol] = useState("");
  const [rows, setRows] = useState<Row[]>([]), [total, setTotal] = useState(0), [q, setQ] = useState(""), [sel, setSel] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [edit, setEdit] = useState<Row | null>(null), [adding, setAdding] = useState(false), [exp, setExp] = useState("");
  const info = cols.find((c) => c.id === col);
  const loadCounts = async () => { try { const r = await call<{ counts: Record<string, number>; cols: ColInfo[]; swept: number }>({ op: "counts" }); setCols(r.cols); setCounts(r.counts); if (r.swept) toast(`${r.swept} expired record${r.swept === 1 ? "" : "s"} deleted.`); setCol((c) => c || r.cols[0]?.id || ""); } catch (e: any) { setErr(e?.message || "Couldn't read the database."); } };
  const load = async (more = false) => {
    if (!col) return; setBusy(true); setErr("");
    try { const r = await call<{ total: number; rows: Row[] }>({ op: "list", col, q, offset: more ? rows.length : 0 }); setTotal(r.total); setRows(more ? [...rows, ...r.rows] : r.rows); if (!more) setSel(new Set()); }
    catch (e: any) { setErr(e?.message || "Couldn't read the records."); }
    setBusy(false);
  };
  useEffect(() => { void loadCounts(); }, []);
  useEffect(() => { const i = setTimeout(() => void load(), q ? 300 : 0); return () => clearTimeout(i); }, [col, q]);
  // Kept in step: read again every minute while the page is open, and on coming back to it.
  useEffect(() => { const f = () => { if (document.visibilityState === "visible") { void loadCounts(); void load(); } }; const i = setInterval(f, 60_000); document.addEventListener("visibilitychange", f); return () => { clearInterval(i); document.removeEventListener("visibilitychange", f); }; }, [col, q]);
  const act = async (what: string, b: any, done: string) => { setBusy(true); setErr(""); try { await call({ ...b, col }); toast(done); await loadCounts(); await load(); } catch (e: any) { setErr(e?.message || `Couldn't ${what}.`); } setBusy(false); };
  const ids = [...sel];
  const del = async () => { if (!ids.length || !(await confirm(`Delete ${ids.length} record${ids.length === 1 ? "" : "s"}?`, `${info?.label}: deleted from the database on Cloudflare. This can't be undone.`, "Delete", true))) return; await act("delete", { op: "delete", rids: ids }, `${ids.length} deleted.`); };
  const all = rows.length > 0 && rows.every((r) => sel.has(r._rid));
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[14rem_1fr]">
      <nav className="flex flex-row flex-wrap gap-1 lg:flex-col" aria-label="Kinds of record">
        {cols.map((c) => <button key={c.id} type="button" onClick={() => { setCol(c.id); setQ(""); }} aria-current={col === c.id} className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[13.5px] transition ${col === c.id ? "bg-brand-500/15 font-semibold text-ink-100" : "text-ink-300 hover:bg-ink-800"}`}><span>{c.label}</span><span className="text-[12px] text-ink-400">{counts[c.id] >= 0 ? counts[c.id].toLocaleString() : "—"}</span></button>)}
        {!cols.length && !err && <span className="px-3 py-2 text-[13px] text-ink-400">Reading…</span>}
      </nav>
      <section className="flex min-w-0 flex-col gap-3" aria-label={info?.label || "Records"}>
        <div className="flex flex-wrap items-center gap-2">
          <input className="input min-w-0 flex-1" type="search" aria-label={`Search ${info?.label || "records"}`} placeholder={`Search ${info?.label?.toLowerCase() || "records"}`} value={q} onChange={(e) => setQ(e.target.value)} />
          <button type="button" className="btn btn-sm" disabled={busy} onClick={() => { void loadCounts(); void load(); }}>↻ Refresh</button>
          {!!info?.add.length && <button type="button" className="btn btn-sm btn-pri" onClick={() => setAdding(true)}>+ Add</button>}
        </div>
        {ids.length > 0 && <div className="flex flex-wrap items-center gap-2 rounded-xl border border-brand-400/40 bg-brand-500/5 px-3 py-2 text-[13px]" aria-label="With the selected">
          <b className="text-ink-100">{ids.length} selected</b>
          <button type="button" className="btn btn-sm border-rose-400/40 bg-rose-500/15 text-rose-200" disabled={busy} onClick={del}>Delete</button>
          <span className="mx-1 h-5 w-px bg-ink-700" aria-hidden />
          <label className="flex items-center gap-1.5 text-ink-300">Expires <input type="date" className="input h-8 w-auto py-0 text-[13px]" value={exp} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setExp(e.target.value)} /></label>
          <button type="button" className="btn btn-sm" disabled={busy || !exp} onClick={() => act("set the expiry", { op: "expire", rids: ids, exp: exp + "T23:59:59Z" }, `Expiry set: deleted after ${day(exp)}.`)}>Set expiry</button>
          <button type="button" className="btn btn-sm" disabled={busy} onClick={() => act("clear the expiry", { op: "expire", rids: ids, exp: null }, "Expiry cleared.")}>Clear expiry</button>
          <button type="button" className="ml-auto text-ink-400 underline" onClick={() => setSel(new Set())}>Clear selection</button>
        </div>}
        {err && <p role="alert" className="text-[13px] text-red-300">{err}</p>}
        <div className="overflow-x-auto rounded-xl border border-ink-700">
          <table className="w-full min-w-[36rem] text-left text-[13px]">
            <thead className="bg-ink-900/70 text-[11.5px] uppercase tracking-wide text-ink-400"><tr>
              <th className="w-9 px-3 py-2"><input type="checkbox" aria-label="Select all shown" checked={all} onChange={() => setSel(all ? new Set() : new Set(rows.map((r) => r._rid)))} /></th>
              {info?.cols.map((k) => <th key={k} className="px-3 py-2 font-bold">{nice(k)}</th>)}
              <th className="px-3 py-2 font-bold">Expires</th>
              {!!info?.edit.length && <th className="px-3 py-2" />}
            </tr></thead>
            <tbody>
              {rows.map((r) => <tr key={r._rid} className={`border-t border-ink-800 ${sel.has(r._rid) ? "bg-brand-500/10" : ""}`}>
                <td className="px-3 py-2"><input type="checkbox" aria-label="Select" checked={sel.has(r._rid)} onChange={() => { const n = new Set(sel); if (n.has(r._rid)) n.delete(r._rid); else n.add(r._rid); setSel(n); }} /></td>
                {info?.cols.map((k) => <td key={k} className={`px-3 py-2 align-top text-ink-200 ${info.long.includes(k) ? "max-w-[22rem] font-mono text-[11.5px] text-ink-400" : "max-w-[16rem]"}`}><span className="line-clamp-2 break-all">{show(k, r[k])}</span></td>)}
                <td className="whitespace-nowrap px-3 py-2 text-[12px] text-amber-200">{r._exp ? day(r._exp) : <span className="text-ink-500">—</span>}</td>
                {!!info?.edit.length && <td className="px-3 py-2 text-right"><button type="button" className="text-[12.5px] text-brand-300 underline" onClick={() => setEdit(r)}>Edit</button></td>}
              </tr>)}
              {!rows.length && <tr><td colSpan={(info?.cols.length || 1) + 3} className="px-3 py-6 text-center text-ink-400">{busy ? "Reading…" : q ? "Nothing matches." : "Nothing here."}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="flex items-center gap-3 text-[12.5px] text-ink-400"><span>{rows.length} of {total.toLocaleString()}</span>{rows.length < total && <button type="button" className="btn btn-sm" disabled={busy} onClick={() => load(true)}>Show more</button>}</div>
      </section>
      {edit && info && <FieldsDialog title={`Edit · ${info.label}`} fields={info.edit} long={info.long} start={edit} full={() => call<{ row: Record<string, any> }>({ op: "get", col, rids: [edit._rid] }).then((r) => r.row)} onClose={() => setEdit(null)} onSave={async (v) => { await call({ op: "update", col, rids: [edit._rid], set: v }); toast("Saved."); setEdit(null); await load(); }} />}
      {adding && info && <FieldsDialog title={`Add · ${info.label}`} fields={info.add} long={info.long} start={{}} onClose={() => setAdding(false)} onSave={async (v) => { await call({ op: "add", col, values: v }); toast("Added."); setAdding(false); await loadCounts(); await load(); }} />}
    </div>
  );
}

function FieldsDialog({ title, fields, long, start, full, onClose, onSave }: { title: string; fields: string[]; long: string[]; start: Record<string, any>; /** The record's fields in full (the list shortens long ones). */ full?: () => Promise<Record<string, any>>; onClose: () => void; onSave: (v: Record<string, any>) => Promise<void> }) {
  const [v, setV] = useState<Record<string, any>>(() => Object.fromEntries(fields.map((k) => [k, start[k] ?? ""]))), [busy, setBusy] = useState(!!full), [err, setErr] = useState("");
  useEffect(() => { if (!full) return; full().then((r) => setV(Object.fromEntries(fields.map((k) => [k, r[k] ?? ""])))).catch((e) => setErr(e?.message || "Couldn't read it.")).finally(() => setBusy(false)); }, []);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form className="card flex w-full max-w-lg flex-col gap-3 p-5" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(""); try { await onSave(v); } catch (x: any) { setErr(x?.message || "Couldn't save it."); } setBusy(false); }}>
        <h2 className="text-lg font-extrabold">{title}</h2>
        {fields.map((k) => <label key={k} className="flex flex-col gap-1"><span className="label">{nice(k)}</span>
          {long.includes(k) || String(v[k]).length > 80 ? <textarea className="input min-h-[8rem] font-mono text-[12.5px]" value={String(v[k] ?? "")} onChange={(e) => setV({ ...v, [k]: e.target.value })} /> : <input className="input" value={String(v[k] ?? "")} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}
        </label>)}
        {err && <p role="alert" className="text-[13px] text-red-300">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="submit" className="btn btn-pri" disabled={busy}>{busy ? "Saving…" : "Save"}</button></div>
      </form>
    </div>
  );
}
