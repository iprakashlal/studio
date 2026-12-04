// Home: the Studio's overview, worked out from the projects already loaded (nothing extra is fetched,
// except the count of new DIY submissions the Projects page also shows).
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { siteLive } from "../lib/cfdb";
import { TEMPLATES, TEMPLATE_LIST } from "../schema";
import type { ProjectMeta, Studio, StudioIndex } from "../lib/studio";
import { timeAgo } from "../lib/util";
import { DiyPill } from "../ui/kit";
import { diyCode } from "../lib/designapi";
import { useBrand } from "../lib/brand";
import { useNewQueries } from "./QueriesTab";
import { DIY_EDGE, STUDIO_EDGE, liveUrl } from "./ProjectViews";
import { ProjectMark } from "./Dashboard";

const DAY = 86_400_000;
const TYPE_COL: Record<string, string> = { portfolio: "#a78bfa", store: "#60a5fa", business: "#34d399", restaurant: "#fbbf24", events: "#f472b6" };
const hello = () => { const h = new Date().getHours(); return h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };

function Card({ title, action, children, className = "", compact }: { title: string; action?: ReactNode; children: ReactNode; className?: string; /** Tighter, for a card stacked under another. */ compact?: boolean }) {
  return (
    <section className={`card flex min-w-0 flex-col rounded-2xl ${compact ? "gap-3 p-4" : "gap-4 p-5"} ${className}`} aria-label={title}>
      <div className="flex min-h-7 items-center gap-3"><h2 className="text-[15px] font-extrabold">{title}</h2>{action && <div className="ml-auto">{action}</div>}</div>
      {children}
    </section>
  );
}
function Kpi({ label, value, note, href, dot }: { label: string; value: number; note: string; href: string; dot: string }) {
  return (
    <a href={href} className="card flex min-w-0 flex-col gap-1 rounded-2xl p-5 transition hover:border-ink-500">
      <span className="flex items-center gap-2 text-[12.5px] font-semibold text-ink-400"><span className="h-2 w-2 rounded-full" style={{ background: dot }} />{label}</span>
      <span className="font-display text-4xl font-extrabold tabular-nums leading-tight">{value}</span>
      <span className="truncate text-[12.5px] text-ink-400">{note}</span>
    </a>
  );
}
/** A label, a bar and its count, in fixed columns so every row lines up. */
function Bar({ label, n, of, color, href }: { label: string; n: number; of: number; color: string; href?: string }) {
  const body = <>
    <span className="truncate text-[13.5px] text-ink-200">{label}</span>
    <span className="h-2 overflow-hidden rounded-full bg-ink-800"><span className="block h-full rounded-full" style={{ width: `${of ? Math.max(n ? 3 : 0, (n / of) * 100) : 0}%`, background: color }} /></span>
    <span className="text-right text-[13.5px] font-bold tabular-nums text-ink-100">{n}</span>
  </>;
  const cls = "grid grid-cols-[8.5rem_1fr_2rem] items-center gap-3 rounded-lg px-1 py-0.5";
  return href ? <a href={href} className={`${cls} hover:bg-ink-800/60`}>{body}</a> : <div className={cls}>{body}</div>;
}

/* Visits: the last 30 days across the live sites, from what Analytics last read on this device (Home sends no requests).
   Analytics keeps those numbers per period under "studio-analytics:d30"; opening Analytics refreshes them. */
type Day = { day: string; v: number; u: number };
function visits30(ps: ProjectMeta[]): { days: Day[]; views: number; visitors: number; prev: number; sites: number; at: number } | null {
  try {
    const j = JSON.parse(localStorage.getItem("studio-analytics:d30") || "null"); if (!j?.rows) return null;
    const ids = new Set(ps.map((p) => p.id)), by = new Map<string, Day>(); let views = 0, visitors = 0, prev = 0, sites = 0;
    for (const [id, r] of Object.entries<any>(j.rows)) {
      const st = r?.stats; if (!st || (!ids.has(id) && !id.startsWith("diy:"))) continue;
      sites++; views += st.views || 0; visitors += st.visitors || 0; prev += st.prevViews || 0;
      for (const d of st.daily || []) { const o = by.get(d.day) || { day: d.day, v: 0, u: 0 }; o.v += d.v || 0; o.u += d.u || 0; by.set(d.day, o); }
    }
    if (!sites) return null;
    // Every one of the 30 days, so quiet days show as zero rather than vanishing from the line.
    const days: Day[] = []; for (let k = 29; k >= 0; k--) { const day = new Date(Date.now() - k * DAY).toISOString().slice(0, 10); days.push(by.get(day) || { day, v: 0, u: 0 }); }
    return { days, views, visitors, prev, sites, at: +j.at || 0 };
  } catch { return null; }
}
const short = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e4 ? Math.round(n / 1e3) + "k" : n >= 1e3 ? (n / 1e3).toFixed(1) + "k" : String(n));
function VisitsCard({ ps }: { ps: ProjectMeta[] }) {
  const base = useMemo(() => visits30(ps), [ps]);
  // Live: new page views on the sites (pushed by their databases while this page is on screen) move the graph by themselves.
  const [extra, setExtra] = useState<Record<string, number>>({});
  const live = useMemo(() => ps.filter((p) => p.host?.cf).slice(0, 24), [ps.map((p) => p.id + (p.host?.cf?.api || "")).join()]);
  useEffect(() => {
    if (!base || !live.length) return;
    const since = Date.now();
    const stops = live.map((p) => siteLive(p.host!.cf!, p.host!.kind === "cloudflare" ? p.host!.account : undefined, (m) => {
      if (!m.hits?.length) return;
      setExtra((x) => { const o = { ...x }; for (const h of m.hits!) { const k = new Date(+h.ts).toISOString().slice(0, 10); o[k] = (o[k] || 0) + 1; } return o; });
    }, since));
    return () => stops.forEach((f) => f());
  }, [!!base, live]);
  const d = useMemo(() => { if (!base) return null; const add = Object.values(extra).reduce((a, b) => a + b, 0); return add ? { ...base, views: base.views + add, days: base.days.map((x) => (extra[x.day] ? { ...x, v: x.v + extra[x.day] } : x)) } : base; }, [base, extra]);
  const W = 640, H = 170, P = 6;
  const link = <a href="#/analytics" className="text-[13px] font-semibold text-brand-200 hover:underline">Analytics →</a>;
  if (!d) return (
    <Card title="Visits, last 30 days" className="lg:col-span-2" action={link}>
      <div className="grid flex-1 place-items-center rounded-xl border border-dashed border-ink-700 p-8 text-center">
        <div className="flex flex-col items-center gap-3"><p className="max-w-sm text-sm text-ink-400">Open Analytics once on this device and the visits graph for all your live sites shows here.</p><a href="#/analytics" className="btn btn-sm">Open Analytics</a></div>
      </div>
    </Card>
  );
  const max = Math.max(1, ...d.days.map((x) => x.v)), x = (i: number) => P + (i * (W - 2 * P)) / (d.days.length - 1), y = (v: number) => H - P - (v / max) * (H - 2 * P - 10);
  const line = (k: "v" | "u") => d.days.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join("");
  const change = d.prev ? Math.round(((d.views - d.prev) / d.prev) * 100) : null;
  return (
    <Card title="Visits, last 30 days" className="lg:col-span-2" action={link}>
      <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
        <div><div className="font-display text-3xl font-extrabold tabular-nums">{short(d.views)}</div><div className="flex items-center gap-1.5 text-[12.5px] text-ink-400"><span className="h-0.5 w-3 rounded bg-brand-400" />Page views{change != null && <b className={change >= 0 ? "text-emerald-300" : "text-rose-300"}>{change >= 0 ? "+" : ""}{change}%</b>}</div></div>
        <div><div className="font-display text-3xl font-extrabold tabular-nums">{short(d.visitors)}</div><div className="flex items-center gap-1.5 text-[12.5px] text-ink-400"><span className="h-0.5 w-3 rounded bg-emerald-400" />Visitors</div></div>
        <p className="ml-auto text-[12px] text-ink-500">{d.sites} {d.sites === 1 ? "site" : "sites"}{d.at > 0 ? ` · read ${timeAgo(new Date(d.at).toISOString())}` : ""}</p>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-44 w-full" role="img" aria-label={`Page views per day over the last 30 days, ${d.views} in all`}>
        <defs><linearGradient id="hv" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style={{ stopColor: "rgb(var(--brand-400, 128 153 255))", stopOpacity: 0.35 }} /><stop offset="1" style={{ stopColor: "rgb(var(--brand-400, 128 153 255))", stopOpacity: 0 }} /></linearGradient></defs>
        {[0.25, 0.5, 0.75].map((f) => <line key={f} x1={P} x2={W - P} y1={P + f * (H - 2 * P)} y2={P + f * (H - 2 * P)} stroke="currentColor" className="text-ink-800" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
        <path d={`${line("v")}L${x(d.days.length - 1)},${H - P}L${x(0)},${H - P}Z`} fill="url(#hv)" />
        <path d={line("v")} fill="none" className="stroke-brand-400" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        <path d={line("u")} fill="none" className="stroke-emerald-400" strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeDasharray="4 3" />
      </svg>
      <div className="-mt-2 flex justify-between text-[11.5px] tabular-nums text-ink-500"><span>{new Date(d.days[0].day).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span><span>{new Date(d.days[14].day).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span><span>Today</span></div>
    </Card>
  );
}

export function StudioHome({ studio, index, user, canNew = true }: { studio: Studio; index: StudioIndex; user: string; canNew?: boolean }) {
  const brand = useBrand(), newQ = useNewQueries();
  const ps = index.projects;
  const d = useMemo(() => {
    const now = Date.now(), online = ps.filter((p) => p.host || p.publish), diy = ps.filter((p) => p.diy);
    const recent = [...ps].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6);
    const thisMonth = ps.filter((p) => now - Date.parse(p.createdAt) < 30 * DAY).length;
    const stale = ps.filter((p) => p.status === "draft" && now - Date.parse(p.updatedAt) > 30 * DAY);
    const notOnline = ps.filter((p) => !p.host && !p.publish && p.status !== "draft");
    const due = ps.filter((p) => p.pay?.state === "due" || p.pay?.state === "part");
    const edited7 = ps.filter((p) => now - Date.parse(p.updatedAt) < 7 * DAY).length;
    const clients = new Set(ps.map((p) => p.client.trim().toLowerCase()).filter(Boolean)).size;
    return { online, diy, recent, thisMonth, stale, notOnline, due, edited7, clients };
  }, [ps]);
  const n = ps.length;
  const status = [["Published", ps.filter((p) => p.status === "published").length, "#34d399"], ["Exported", ps.filter((p) => p.status === "exported").length, "#38bdf8"], ["Draft", ps.filter((p) => p.status === "draft").length, "#64748b"]] as const;
  const hosting = [["Cloudflare", ps.filter((p) => p.host?.kind === "cloudflare").length], ["Netlify", ps.filter((p) => p.host?.kind === "netlify").length], ["GitHub Pages", ps.filter((p) => !p.host && p.publish).length], ["Own domain", ps.filter((p) => p.host?.domain).length]] as const;
  const todo: { n: number; text: string; href: string; tone: string }[] = [
    { n: newQ || 0, text: "new DIY submissions to look at", href: "#/design-queries", tone: "#34d399" },
    { n: d.due.length, text: "projects with payment due or part paid", href: "#/projects", tone: "#f59e0b" },
    { n: d.notOnline.length, text: "exported but not online yet", href: "#/projects", tone: "#38bdf8" },
    { n: d.stale.length, text: "drafts not edited for 30 days", href: "#/projects", tone: "#94a3b8" },
  ].filter((x) => x.n > 0);
  const maxType = Math.max(1, ...TEMPLATE_LIST.map((t) => ps.filter((p) => p.template === t.id).length));

  return (
    <main className="mx-auto flex max-w-[1400px] flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-ink-400">{brand.name}</p>
          <h1 className="font-display text-3xl font-extrabold sm:text-4xl">{hello()}{user ? `, ${user}` : ""}</h1>
          <p className="mt-1 text-sm text-ink-400">{n ? `${n} ${n === 1 ? "project" : "projects"}, ${d.edited7} edited in the last 7 days.` : "No projects yet. Start your first website."}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="#/design-queries" className="btn rounded-full">DIY Submissions{newQ ? <span className="ml-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs text-emerald-200">{newQ} new</span> : null}</a>
          {canNew && <a href="#/projects" className="btn btn-pri">Go to Projects →</a>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Studio numbers">
        <Kpi label="Projects" value={n} note={`${d.thisMonth} new in the last 30 days`} href="#/projects" dot="#8b5cf6" />
        <Kpi label="Online" value={d.online.length} note={n ? `${Math.round((d.online.length / n) * 100)}% of projects are live` : "None yet"} href="#/projects" dot="#34d399" />
        <Kpi label="DIY websites" value={d.diy.length} note={`${d.diy.filter((p) => p.diy?.plan === "self").length} Self edit · ${d.diy.filter((p) => p.diy?.plan === "studio").length} Assist`} href="#/design-queries" dot={DIY_EDGE} />
        <Kpi label="Studio projects" value={n - d.diy.length} note={`${d.clients} ${d.clients === 1 ? "client" : "clients"}`} href="#/projects" dot={STUDIO_EDGE} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <VisitsCard ps={ps} />
        <div className="flex min-w-0 flex-col gap-4">
        <Card title="Needs your attention" compact>
          {todo.length ? <ul className="flex flex-col gap-1.5">
            {todo.map((x) => <li key={x.text}><a href={x.href} className="grid grid-cols-[2.5rem_1fr] items-center gap-3 rounded-xl border border-ink-700 px-3 py-2 hover:border-ink-500"><b className="font-display text-lg tabular-nums" style={{ color: x.tone }}>{x.n}</b><span className="text-[13.5px] leading-snug text-ink-200">{x.text}</span></a></li>)}
          </ul> : <p className="text-sm text-ink-400">Nothing waiting. Every project is up to date.</p>}
        </Card>
        <Card title="Status and hosting" className="flex-1">
          <div>
            <div className="flex h-3 overflow-hidden rounded-full bg-ink-800" aria-hidden>{status.map(([l, c, col]) => c ? <span key={l} style={{ width: `${(c / Math.max(1, n)) * 100}%`, background: col }} /> : null)}</div>
            <ul className="mt-3 flex flex-col gap-1.5">{status.map(([l, c, col]) => <li key={l} className="grid grid-cols-[1fr_2.5rem] items-center text-[13.5px]"><span className="flex items-center gap-2 text-ink-200"><span className="h-2 w-2 rounded-full" style={{ background: col }} />{l}</span><b className="text-right tabular-nums">{c}</b></li>)}</ul>
          </div>
          <ul className="mt-auto flex flex-col gap-1.5 border-t border-ink-700 pt-3">{hosting.map(([l, c]) => <li key={l} className="grid grid-cols-[1fr_2.5rem] text-[13.5px]"><span className="text-ink-300">{l}</span><b className="text-right tabular-nums">{c}</b></li>)}</ul>
        </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Recently edited" className="lg:col-span-2">
          {d.recent.length ? <ul className="flex flex-col divide-y divide-ink-800">
            {d.recent.map((p: ProjectMeta) => { const u = liveUrl(p); return (
              <li key={p.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-3 py-2.5 first:pt-0 last:pb-0 sm:grid-cols-[auto_1fr_8.5rem_6rem_auto]">
                <span className="h-9 w-1 rounded-full" style={{ background: p.diy ? DIY_EDGE : STUDIO_EDGE }} aria-hidden />
                <a href={`#/p/${p.id}`} className="flex min-w-0 items-center gap-3 hover:underline">
                  <ProjectMark studio={studio} p={p} acc={TYPE_COL[p.template] || "#8b5cf6"} cls="h-9 w-9 rounded-xl text-[13px]" />
                  <span className="min-w-0"><span className="flex min-w-0 items-center gap-1.5 font-bold text-ink-100"><span className="truncate">{p.name}</span>{p.diy && <DiyPill code={diyCode(p.diy.num)} />}</span><span className="block truncate text-[12px] text-ink-400">{u ? u.replace(/^https?:\/\//, "").replace(/\/$/, "") : TEMPLATES[p.template]?.name}</span></span>
                </a>
                <span className="hidden truncate text-[13px] text-ink-300 sm:block">{TEMPLATES[p.template]?.name}</span>
                <span className="hidden text-right text-[13px] tabular-nums text-ink-400 sm:block">{timeAgo(p.updatedAt)}</span>
                <a href={`#/p/${p.id}`} className="btn btn-sm">Open</a>
              </li>
            ); })}
          </ul> : <p className="text-sm text-ink-400">Projects you edit show here.</p>}
        </Card>
        <div className="flex min-w-0 flex-col gap-4">
        <Card title="Projects by website type" action={<a href="#/projects" className="text-[13px] font-semibold text-brand-200 hover:underline">All projects →</a>}>
          <div className="flex flex-col gap-1">
            {TEMPLATE_LIST.map((t) => <Bar key={t.id} label={t.name} n={ps.filter((p) => p.template === t.id).length} of={maxType} color={TYPE_COL[t.id] || "#8b5cf6"} href={`#/type/${t.id}`} />)}
          </div>
          <div className="mt-auto flex flex-wrap gap-x-5 gap-y-1 border-t border-ink-700 pt-3 text-[12.5px] text-ink-400">
            <span className="flex items-center gap-1.5"><span className="h-3 w-1 rounded-full" style={{ background: DIY_EDGE }} />{d.diy.length} DIY websites</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-1 rounded-full" style={{ background: STUDIO_EDGE }} />{n - d.diy.length} Studio projects</span>
          </div>
        </Card>
        </div>
      </div>
    </main>
  );
}
