// Home: the Studio's overview, worked out from the projects already loaded (nothing extra is fetched,
// except the count of new DIY submissions the Projects page also shows).
import { useMemo, type ReactNode } from "react";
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

function Card({ title, action, children, className = "" }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card flex min-w-0 flex-col gap-4 rounded-2xl p-5 ${className}`} aria-label={title}>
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
  const cls = "grid grid-cols-[9.5rem_1fr_2.5rem] items-center gap-3 rounded-lg px-1 py-1";
  return href ? <a href={href} className={`${cls} hover:bg-ink-800/60`}>{body}</a> : <div className={cls}>{body}</div>;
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
        <Card title="Projects by website type" className="lg:col-span-2" action={<a href="#/projects" className="text-[13px] font-semibold text-brand-200 hover:underline">All projects →</a>}>
          <div className="flex flex-col gap-1">
            {TEMPLATE_LIST.map((t) => <Bar key={t.id} label={t.name} n={ps.filter((p) => p.template === t.id).length} of={maxType} color={TYPE_COL[t.id] || "#8b5cf6"} href={`#/type/${t.id}`} />)}
          </div>
          <div className="mt-auto flex flex-wrap gap-x-5 gap-y-1 border-t border-ink-700 pt-3 text-[12.5px] text-ink-400">
            <span className="flex items-center gap-1.5"><span className="h-3 w-1 rounded-full" style={{ background: DIY_EDGE }} />{d.diy.length} DIY websites</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-1 rounded-full" style={{ background: STUDIO_EDGE }} />{n - d.diy.length} Studio projects</span>
          </div>
        </Card>
        <Card title="Status and hosting">
          <div>
            <div className="flex h-3 overflow-hidden rounded-full bg-ink-800" aria-hidden>{status.map(([l, c, col]) => c ? <span key={l} style={{ width: `${(c / Math.max(1, n)) * 100}%`, background: col }} /> : null)}</div>
            <ul className="mt-3 flex flex-col gap-1.5">{status.map(([l, c, col]) => <li key={l} className="grid grid-cols-[1fr_2.5rem] items-center text-[13.5px]"><span className="flex items-center gap-2 text-ink-200"><span className="h-2 w-2 rounded-full" style={{ background: col }} />{l}</span><b className="text-right tabular-nums">{c}</b></li>)}</ul>
          </div>
          <ul className="mt-auto flex flex-col gap-1.5 border-t border-ink-700 pt-3">{hosting.map(([l, c]) => <li key={l} className="grid grid-cols-[1fr_2.5rem] text-[13.5px]"><span className="text-ink-300">{l}</span><b className="text-right tabular-nums">{c}</b></li>)}</ul>
        </Card>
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
        <Card title="Needs your attention">
          {todo.length ? <ul className="flex flex-col gap-2">
            {todo.map((x) => <li key={x.text}><a href={x.href} className="grid grid-cols-[2.5rem_1fr] items-center gap-3 rounded-xl border border-ink-700 p-3 hover:border-ink-500"><b className="font-display text-xl tabular-nums" style={{ color: x.tone }}>{x.n}</b><span className="text-[13.5px] leading-snug text-ink-200">{x.text}</span></a></li>)}
          </ul> : <p className="text-sm text-ink-400">Nothing waiting. Every project is up to date.</p>}
        </Card>
      </div>
    </main>
  );
}
