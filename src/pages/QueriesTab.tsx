import { createPortal } from "react-dom";
import { themeCode } from "../themes/codes";
import { DIY_PKG_NAME } from "../lib/diyplans";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { TEMPLATES } from "../schema";
import { buildDesign, type Design } from "../lib/designer";
import { deleteQuery, designHost, diyCode, diyWaive, linkQuery, listQueries, queryFiles, setQueryStatus, type DesignHost, type Query } from "../lib/designapi";
import type { Studio, StudioIndex } from "../lib/studio";
import { explain } from "../lib/repo";
import { cfCall } from "../lib/cfdb";
import { Empty, SkelRows, useConfirm, useToast } from "../ui/kit";
import { Pager, usePage } from "../ui/Pager";
import { PreviewPopup } from "./DesignPage";
import { DIY_EDGE, PENDING_EDGE, ProList } from "./ProjectViews";

const ACC: Record<string, string> = { portfolio: "#8b5cf6", store: "#f08a24", business: "#3b82f6", restaurant: "#e5484d", events: "#22a06b" };
const ago = (iso: string) => { const m = Math.max(0, Math.round((Date.now() - +new Date(iso)) / 60000)); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
const STATUS: Record<string, { label: string; cls: string }> = { new: { label: "New", cls: "border-emerald-400/60 text-emerald-200" }, read: { label: "Seen", cls: "border-ink-500 text-ink-300" }, done: { label: "Done", cls: "border-brand-400/50 text-brand-200" } };

/** How many requests are new (shown on the tab). It loads by itself and never blocks the page. */
/** DIY numbers of Self edit orders that are already projects: looked after from Projects, so left out of DIY Studio. */
const selfProjects = (index?: StudioIndex) => new Set((index?.projects || []).filter((p) => p.diy?.plan === "self").map((p) => p.diy!.num));
/** A submission's website, rebuilt from its answers and files. */
async function designOf(h: DesignHost, q: Query): Promise<Design> {
  let logo = ""; let menu: { name: string; b64: string } | undefined; let pics: Record<string, string[]> | undefined;
  if (q.has_logo || q.pdf_name || q.has_pics) { const f = await queryFiles(h, q.id); logo = f.logo || ""; if (f.pdf) menu = { name: f.pdf_name, b64: f.pdf }; if (f.pics && Object.keys(f.pics).length) pics = f.pics; }
  const d = await buildDesign(q.answers, q.copy, { ...(logo ? { logo } : {}), ...(menu ? { menu } : {}), ...(pics ? { pics } : {}) });
  if (!d) throw new Error("This request can't be rebuilt.");
  return d;
}
/** "Make it a project": the project is created and linked, so the submission leaves DIY Studio (and shows as confirmed on
 *  the customer's tracking page). `linked` is false when the project was made but the link couldn't be saved. */
async function projectFrom(h: DesignHost, q: Query, studio: Studio, index: StudioIndex): Promise<{ index: StudioIndex; id: string; linked: boolean }> {
  const d = await designOf(h, q);
  const { index: i, id } = await studio.createProject({ name: q.name, template: d.kind, category: index.categories[0]?.id || "", client: q.person, content: d.content, summary: d.summary, ...(q.num ? { diy: { num: q.num } } : {}) });
  try { await linkQuery(h, q.id, id); return { index: i, id, linked: true }; } catch { await setQueryStatus(h, q.id, "done").catch(() => {}); return { index: i, id, linked: false }; }
}
/** An Assist order ("we build it") moves to Projects by itself once it's paid: online, marked paid, or Payment received and
 *  the customer pressed Proceed. (A Self edit order moves when its website is online: the database makes that project.) */
const paidAssist = (q: Query) => !!q.num && !!(q as any).paid && (q as any).plan === "studio";
const adopting = new Set<number>();
export async function adoptPaidOrders(studio: Studio, index: StudioIndex, onIndex: (i: StudioIndex) => void, list?: Query[]): Promise<number[]> {
  const h = await designHost(); if (!h) return [];
  const l = list || (await listQueries(h).catch(() => [] as Query[]));
  const have = new Set((index.projects || []).filter((p) => p.diy?.num).map((p) => p.diy!.num));
  let idx = index; const moved: number[] = [];
  for (const q of l) {
    if (!paidAssist(q) || adopting.has(q.id)) continue;
    adopting.add(q.id);
    try {
      // Already a project (made by hand earlier): only the link is saved, so it leaves the list.
      const own = (idx.projects || []).find((p) => p.diy?.num === q.num);
      if (own && have.has(q.num!)) { await linkQuery(h, q.id, own.id).catch(() => setQueryStatus(h, q.id, "done")); moved.push(q.id); continue; }
      const r = await projectFrom(h, q, studio, idx); idx = r.index; onIndex(idx); moved.push(q.id);
    } catch { adopting.delete(q.id); }
  }
  // The new projects are marked Paid, with their plan, as the database has them (the same sync the Studio runs as it opens).
  if (moved.length) { try { await cfCall(h.api, `/dq/paysync?scope=${encodeURIComponent("studio:" + h.studio)}`, { method: "POST", body: "{}" }); onIndex(await studio.loadIndex()); } catch { /* marked on the next opening */ } }
  return moved;
}
export function useNewQueries(index?: StudioIndex): number | null {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    let live = true, t: ReturnType<typeof setTimeout>;
    const run = async () => { const h = await designHost(); if (h) { try { const l = await listQueries(h); if (live) { const skip = selfProjects(index); setN(l.filter((q) => q.status === "new" && !(q.num && skip.has(q.num)) && !paidAssist(q)).length); } } catch { /* not signed in, or an older database */ } } if (live) t = setTimeout(run, 90_000); };
    run(); addEventListener("studio:diy-sent", run); return () => { live = false; clearTimeout(t); removeEventListener("studio:diy-sent", run); };
  }, []);
  return n;
}

/** Projects → DIY Studio (formerly DIY Submissions): the requests people sent from the DIY Studio page, read from the Studio's database as it loads. */
export function QueriesTab({ studio, index, onIndex }: { studio: Studio; index: StudioIndex; onIndex: (i: StudioIndex) => void }) {
  const toast = useToast(), confirm = useConfirm();
  const [host, setHost] = useState<DesignHost | null | undefined>(undefined);
  const [rows, setRows] = useState<Query[] | null>(null);
  const [pg, setPg] = useState(0), pageOf = usePage(rows || [], 6, pg, setPg);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState<{ q: Query; design: Design; ver: number } | null>(null);
  const [busy, setBusy] = useState("");
  const mine = useRef(true);
  const idxRef = useRef(index); idxRef.current = index;

  const load = useCallback(async (h: DesignHost, quiet = false) => {
    if (!quiet) setLoading(true);
    // A Self edit order that's already a project (built and online) is looked after from Projects, not from here.
    try {
      const l = await listQueries(h), selfDone = selfProjects(idxRef.current);
      if (mine.current) { setRows(l.filter((q) => !(q.num && selfDone.has(q.num)) && !paidAssist(q))); setErr(""); }
      // Paid Assist orders become projects (and leave this list) by themselves.
      if (l.some(paidAssist)) adoptPaidOrders(studio, idxRef.current, onIndex, l).then((moved) => { if (moved.length && mine.current) toast(moved.length === 1 ? "A paid DIY order moved to Projects." : `${moved.length} paid DIY orders moved to Projects.`); }).catch(() => {});
    }
    catch (e: any) { if (mine.current) setErr(e?.status === 404 || e?.status === 403 || e?.status === 401 ? (e?.status === 401 ? "Sign in to the Studio again to see the requests." : "The database doesn't have this yet. Update it once from Settings → Hosting accounts, then come back.") : explain(e)); }
    if (mine.current) setLoading(false);
  }, []);
  useEffect(() => { mine.current = true; designHost().then(setHost); return () => { mine.current = false; }; }, []);
  // It loads as the tab opens, then keeps itself fresh.
  useEffect(() => { if (!host) return; load(host); const t = setInterval(() => load(host, true), 45_000); const f = () => load(host, true); addEventListener("studio:diy-sent", f); return () => { clearInterval(t); removeEventListener("studio:diy-sent", f); }; }, [host]);

  const act = async (id: string, fn: () => Promise<void>) => { setBusy(id); try { await fn(); } catch (e) { toast(explain(e), "bad"); } setBusy(""); };
  const design = (q: Query) => designOf(host!, q);
  const mark = async (q: Query, status: string) => { await setQueryStatus(host!, q.id, status); setRows((r) => (r || []).map((x) => (x.id === q.id ? { ...x, status: status as Query["status"] } : x))); };

  if (host === undefined) return <SkelRows n={2} label="Loading requests" />;
  if (!host) return <Empty title="Submissions need the Cloudflare database" body="DIY Studio saves each request in your Studio's own Cloudflare database. This Studio isn't on one, so requests can't be received here." />;
  // The buttons of a submission: the same on its card and on its Pro table row. In the table each sits in a slot of
  // its own width (an empty slot where a row has no such button), so every row's buttons line up in columns.
  const buttons = (q: Query, slot = false) => { const S = (w: string, n: ReactNode) => (slot ? <span className={`inline-flex shrink-0 justify-center [&>button]:w-full ${w}`}>{n}</span> : n); return <>
    {S("w-[5.5rem]", <button type="button" className="btn btn-pri btn-sm" disabled={!!busy} onClick={() => act("pv" + q.id, async () => { const d = await design(q); setOpen({ q, design: d, ver: 1 }); if (q.status === "new") mark(q, "read").catch(() => {}); })}>{busy === "pv" + q.id ? "Opening…" : "Preview"}</button>)}
    {S("w-[8.75rem]", <button type="button" className="btn btn-sm" disabled={!!busy} onClick={() => act("mk" + q.id, async () => {
      const { index: i, id, linked } = await projectFrom(host!, q, studio, index);
      onIndex(i); setRows((r) => (r || []).filter((x) => x.id !== q.id));
      if (!linked) { toast("Project created, but the customer's tracking page couldn't be updated. Update the database (Settings → Hosting accounts).", "bad"); location.hash = `#/p/${id}`; return; }
      toast(q.num ? `Project created. ${diyCode(q.num)} shows as confirmed on the customer's tracking page.` : "Project created"); location.hash = `#/p/${id}`;
    })}>{busy === "mk" + q.id ? "Creating…" : "Make it a project"}</button>)}
    {S("w-[9rem]", !!q.num && !(q as any).paid && ((q as any).waived
      ? <button type="button" className="btn btn-sm border-emerald-400/50 bg-emerald-500/10 text-emerald-200" disabled={!!busy} title="Their tracking page shows Proceed instead of the ways to pay. Press to undo." onClick={() => act("pr" + q.id, async () => { await diyWaive(host, q.num!, false); setRows((rs) => (rs || []).map((x) => (x.id === q.id ? { ...x, waived: false } as any : x))); toast("Undone: their page shows the ways to pay again."); })}>✓ Payment received</button>
      : <PayReceived busy={!!busy} label={busy === "pr" + q.id ? "Saving…" : "Payment received"} onPick={(pkg) => act("pr" + q.id, async () => { await diyWaive(host, q.num!, true, pkg); setRows((rs) => (rs || []).map((x) => (x.id === q.id ? { ...x, waived: true } as any : x))); toast(`Payment received: ${diyCode(q.num!)}'s tracking page shows Proceed instead of the ways to pay.`); })} />))}
    {slot
      // In the table, the less-used actions sit behind ⋯ so the row fits without scrolling sideways.
      ? S("w-[2.75rem]", <FloatMenu label="More actions" width="w-44" button={({ open, toggle }) => <button type="button" className="btn btn-ghost btn-sm w-full px-0 text-lg leading-none" disabled={!!busy} aria-haspopup="menu" aria-expanded={open} aria-label="More actions" title="More actions" onClick={toggle}>⋯</button>}>
          {(close) => <>
            <button type="button" role="menuitem" className="rounded-lg px-3 py-2 text-left text-[13.5px] font-semibold hover:bg-ink-800" onClick={() => { close(); (() => act("st" + q.id, () => mark(q, q.status !== "done" ? "done" : "new")))(); }}>{q.status !== "done" ? "Mark done" : "Reopen"}</button>
            <button type="button" role="menuitem" className="rounded-lg px-3 py-2 text-left text-[13.5px] font-semibold text-red-300 hover:bg-ink-800 hover:text-red-200" onClick={() => { close(); (async () => { if (await confirm(`Delete the request from ${q.person}?`, "This removes it from the database for good.", "Delete", true)) act("rm" + q.id, async () => { await deleteQuery(host, q.id); setRows((r) => (r || []).filter((x) => x.id !== q.id)); toast("Request deleted"); }); })(); }}>Delete</button>
          </>}
        </FloatMenu>)
      : <>
      {S("w-[5.75rem]", q.status !== "done" ? <button type="button" className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => act("st" + q.id, () => mark(q, "done"))}>Mark done</button> : <button type="button" className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => act("st" + q.id, () => mark(q, "new"))}>Reopen</button>)}
      {S("w-[4.25rem]", <button type="button" className="btn btn-ghost btn-sm text-red-300 hover:text-red-200" disabled={!!busy} onClick={async () => { if (await confirm(`Delete the request from ${q.person}?`, "This removes it from the database for good.", "Delete", true)) act("rm" + q.id, async () => { await deleteQuery(host, q.id); setRows((r) => (r || []).filter((x) => x.id !== q.id)); toast("Request deleted"); }); }}>Delete</button>)}
      </>}
  </>; };
  const table = index.dash?.view === "table";
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-0 flex-1 text-sm text-ink-400">Submissions sent from DIY Studio. Each was saved in your Studio's database and emailed to the owners.</p>
        <button type="button" className="btn btn-sm" disabled={loading} onClick={() => load(host)}>{loading ? "Loading…" : "Refresh"}</button>
      </div>
      {err && <p className="rounded-lg border border-red-400/40 bg-red-400/5 px-3 py-2 text-[13px] text-red-200" role="alert">{err}</p>}
      {rows === null ? (err ? null : <SkelRows n={3} label="Loading requests" />) : !rows.length ? (
        <Empty title="No submissions yet" body="When someone finishes a design and presses Connect with Picaffectz, their request appears here." action={<a className="btn btn-pri" href="#/design">Open DIY Studio</a>} />
      ) : (
        table ? <ProList label="DIY Studio" rows={rows} rowKey={(q) => String(q.id)} sortBy="at"
          legend={[{ color: PENDING_EDGE, label: "New, not opened yet", pulse: true }, { color: DIY_EDGE, label: "DIY submission" }]}
          edge={(q) => q.status === "new" ? { color: PENDING_EDGE, pulse: true, title: "New, not opened yet" } : { color: DIY_EDGE, title: "DIY submission" }}
          cols={[
            { key: "name", label: "Website", w: "w-[13rem] max-w-[13rem]", sort: (q) => q.name.toLowerCase(), cell: (q) => <div className="min-w-0 max-w-[13rem]"><span className="block truncate font-bold text-ink-100" title={q.name}>{q.name}</span><span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[12px] text-ink-400">{q.num ? <span className="chip shrink-0 px-1.5 py-0 font-mono text-[10.5px]">{diyCode(q.num)}</span> : null}{(q.answers.themeid || q.answers.theme) ? <b className="shrink-0 rounded bg-ink-800 px-1.5 font-mono text-[10.5px] text-brand-200" title="Theme ID">{themeCode({ id: q.answers.themeid || q.answers.theme })}</b> : null}<span className="truncate">{TEMPLATES[q.kind]?.name || q.kind}{q.answers.city ? ` · ${q.answers.city}` : ""}</span></span></div> },
            { key: "status", label: "Status", w: "w-[5rem]", sort: (q) => q.status, cell: (q) => { const st = STATUS[q.status] || STATUS.new; return <span className={`chip whitespace-nowrap ${st.cls}`}>{st.label}</span>; } },
            { key: "person", label: "Customer", w: "w-[10rem] max-w-[10rem]", sort: (q) => q.person.toLowerCase(), cell: (q) => <div className="min-w-0 max-w-[10rem]"><b className="block truncate text-ink-100">{q.person}</b><span className="block truncate text-[12px]">{q.email ? <a className="text-brand-200 hover:underline" href={`mailto:${q.email}`}>{q.email}</a> : q.phone ? <a className="text-brand-200 hover:underline" href={`tel:${q.phone.replace(/[^\d+]/g, "")}`}>{q.phone}</a> : <span className="text-ink-500">—</span>}{q.email && q.answers.emailverified === "yes" ? <span className="ml-1 text-emerald-300" title="Email verified">✓</span> : null}</span></div> },
            { key: "at", label: "Received", w: "w-[5.25rem]", sort: (q) => q.created_at, cell: (q) => <span className="whitespace-nowrap tabular-nums text-ink-300">{ago(q.created_at)}</span> },
          ]}
          details={(q) => { const bits = [q.phone && q.email ? <span key="ph">Phone: <a className="text-brand-200 hover:underline" href={`tel:${q.phone.replace(/[^\d+]/g, "")}`}>{q.phone}</a></span> : null, q.note ? <span key="n" className="whitespace-pre-line">Note: {q.note}</span> : null, q.answers.about ? <span key="a">{q.answers.about}</span> : null, q.answers.doc ? <span key="d">Document: {q.answers.doc}{q.answers.doctext ? " (text read)" : ""}</span> : null, q.answers.doclink ? <span key="l">Link: <a className="underline" href={q.answers.doclink} target="_blank" rel="noopener noreferrer">{q.answers.doclink}</a></span> : null, (q.answers.theme || q.answers.accent || q.answers.mode) ? <span key="c">Chosen look: {[q.answers.theme, q.answers.accent, q.answers.mode].filter(Boolean).join(" · ")}</span> : null, (q.pdf_name || q.has_logo || q.has_pics) ? <span key="f">{[q.has_logo ? "Logo added" : "", q.has_pics ? "Pictures added" : "", q.pdf_name ? `Menu PDF: ${q.pdf_name}` : ""].filter(Boolean).join(" · ")}</span> : null, q.mail ? <span key="m" className="text-amber-200">{q.mail}</span> : null].filter(Boolean); return bits.length ? <div className="flex flex-col gap-1">{bits}</div> : null; }}
          actions={(q) => buttons(q, true)} />
        : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {pageOf.slice.map((q) => {
            const acc = ACC[q.kind] || "#5B7CFF", st = STATUS[q.status] || STATUS.new, t = TEMPLATES[q.kind];
            return (
              <article key={q.id} style={{ "--acc": acc } as React.CSSProperties} className="card group relative flex flex-col overflow-hidden rounded-3xl transition duration-200 hover:-translate-y-1 hover:border-ink-500 hover:shadow-[0_22px_44px_-22px_var(--acc)]">
                <div className="h-1.5" style={{ background: `linear-gradient(90deg, ${acc}, ${acc}55)` }} />
                <div className="flex flex-1 flex-col gap-3 p-5">
                  <div className="flex items-center gap-2 text-xs"><span className={`chip ${st.cls}`}>{st.label}</span>{q.num ? <span className="chip font-mono" title="The customer's tracking number">{diyCode(q.num)}</span> : null}<span className="ml-auto text-ink-400">{ago(q.created_at)}</span></div>
                  <h2 className="truncate font-display text-xl font-extrabold leading-tight">{q.name}</h2>
                  <p className="text-[13px] text-ink-400">{t?.name || q.kind}{q.answers.city ? ` · ${q.answers.city}` : ""}</p>
                  {(q.answers.themeid || q.answers.theme) && <p className="text-xs text-ink-300">Theme ID: <b className="rounded bg-ink-800 px-1.5 py-0.5 font-mono text-brand-200">{themeCode({ id: q.answers.themeid || q.answers.theme })}</b></p>}
                  <div className="rounded-xl border border-ink-700 bg-ink-950/40 p-3 text-[13px]">
                    <b className="block text-ink-100">{q.person}</b>
                    {q.phone && <a className="block text-brand-200 hover:underline" href={`tel:${q.phone.replace(/[^\d+]/g, "")}`}>{q.phone}</a>}
                    {q.email && <a className="block break-all text-brand-200 hover:underline" href={`mailto:${q.email}`}>{q.email}</a>}
                    {q.email && q.answers.emailverified && <span className={`text-xs ${q.answers.emailverified === "yes" || q.answers.emailverified === "studio" ? "text-emerald-300" : "text-amber-300"}`}>{q.answers.emailverified === "yes" ? "Email verified" : q.answers.emailverified === "studio" ? "Sent from the Studio" : "Email not verified"}</span>}
                    {q.note && <p className="mt-1.5 whitespace-pre-line text-ink-300">{q.note}</p>}
                  </div>
                  {q.answers.about && <p className="line-clamp-2 text-[13px] text-ink-300">{q.answers.about}</p>}
                  {(q.answers.doc || q.answers.doclink) && <p className="text-xs text-ink-400">{q.answers.doc ? `Document: ${q.answers.doc}${q.answers.doctext ? " (text read)" : ""}` : ""}{q.answers.doc && q.answers.doclink ? " · " : ""}{q.answers.doclink ? <>Link: <a className="underline" href={q.answers.doclink} target="_blank" rel="noopener noreferrer">{q.answers.doclink}</a></> : null}</p>}
                  {(q.answers.theme || q.answers.accent || q.answers.mode) && <p className="text-xs text-ink-400">Chosen look: {[q.answers.theme, q.answers.accent, q.answers.mode].filter(Boolean).join(" · ")}</p>}
                  {(q.pdf_name || q.has_logo || q.has_pics) && <p className="text-xs text-ink-400">{[q.has_logo ? "Logo added" : "", q.has_pics ? "Pictures added" : "", q.pdf_name ? `Menu PDF: ${q.pdf_name}` : ""].filter(Boolean).join(" · ")}</p>}
                  {q.mail && <p className="text-xs text-amber-200">{q.mail}</p>}
                  <div className="mt-auto flex flex-wrap gap-2 border-t border-ink-700/70 pt-4">
                    {buttons(q)}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {rows && rows.length > 0 && !table && <Pager page={pageOf.at} pages={pageOf.pages} total={rows.length} per={6} onPage={setPg} noun="submissions" />}
      {open && <PreviewPopup design={open.design} ver={open.ver} a={open.q.answers} done onClose={() => setOpen(null)} />}
    </>
  );
}

/** Payment received, with the package it's for: Basic, Pro or Ultimate (Proceed on the customer's page uses it). */
/** A small menu that floats above the page, anchored to its button: it never stretches or scrolls the table row it sits in. */
function FloatMenu({ button, label, children, width = "w-56" }: { button: (p: { open: boolean; toggle: () => void }) => ReactNode; label: string; width?: string; children: (close: () => void) => ReactNode }) {
  const [at, setAt] = useState<{ top: number; right: number; up: boolean } | null>(null);
  const ref = useRef<HTMLDivElement>(null), menu = useRef<HTMLDivElement>(null);
  const toggle = () => { if (at) return setAt(null); const r = ref.current?.getBoundingClientRect(); if (!r) return; const up = innerHeight - r.bottom < 200; setAt({ top: up ? r.top - 4 : r.bottom + 4, right: Math.max(8, innerWidth - r.right), up }); };
  useEffect(() => {
    if (!at) return;
    const off = (e: MouseEvent) => { const t = e.target as Node; if (!ref.current?.contains(t) && !menu.current?.contains(t)) setAt(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAt(null); };
    const shut = (e: Event) => { if (!menu.current?.contains(e.target as Node)) setAt(null); };
    document.addEventListener("mousedown", off); document.addEventListener("keydown", esc); addEventListener("scroll", shut, true); addEventListener("resize", shut);
    return () => { document.removeEventListener("mousedown", off); document.removeEventListener("keydown", esc); removeEventListener("scroll", shut, true); removeEventListener("resize", shut); };
  }, [!!at]);
  return (
    <div ref={ref} className="relative">
      {button({ open: !!at, toggle })}
      {at && createPortal(<div ref={menu} role="menu" aria-label={label} className={`card fixed z-[90] flex ${width} flex-col gap-1 p-2 shadow-xl`} style={{ right: at.right, ...(at.up ? { bottom: innerHeight - at.top } : { top: at.top }) }}>{children(() => setAt(null))}</div>, document.body)}
    </div>
  );
}
function PayReceived({ busy, label, onPick }: { busy: boolean; label: string; onPick: (pkg: "basic" | "pro" | "ultimate") => void }) {
  return <FloatMenu label="Package" button={({ open, toggle }) => <button type="button" className="btn btn-sm w-full" disabled={busy} aria-haspopup="menu" aria-expanded={open} title="A special customer: their tracking page shows Proceed instead of the ways to pay, with the package you pick" onClick={toggle}>{label} ▾</button>}>
    {(close) => <>
      <span className="px-2 pb-1 text-[11.5px] font-semibold text-ink-400">Which package is it for?</span>
      {(["basic", "pro", "ultimate"] as const).map((k) => <button key={k} type="button" role="menuitem" className="rounded-lg px-3 py-2 text-left text-[13.5px] font-semibold hover:bg-ink-800" onClick={() => { close(); onPick(k); }}>{DIY_PKG_NAME[k]}</button>)}
    </>}
  </FloatMenu>;
}
