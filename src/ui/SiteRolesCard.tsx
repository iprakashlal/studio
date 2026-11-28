// Studio → Settings → Role Management → Site admin pages: the people who sign in to one project's own admin page, their
// roles, and the roles that site has (built-in and added), managed from the Studio. Kept in that site's database, so the
// site's admin page (Admin → People) shows the same.
import { useEffect, useMemo, useState } from "react";
import type { ProjectMeta } from "../lib/studio";
import { loadHostConfig } from "../lib/studiohost";
import { SiteDbSignIn, useSiteDbSigned } from "../pages/Connections";
import { TEMPLATES } from "../schema";
import { RoleManagement } from "./RoleManagement";

/** Where a project's admin page keeps its people: its own Cloudflare database, or the Studio's for a GitHub Pages site. */
function siteDb(p: ProjectMeta, studioApi: string): { api: string; site: string } | null {
  if (p.host?.cf) return p.host.cf;
  if (!p.host && p.publish && studioApi) return { api: studioApi, site: p.id };
  return null;
}

export function SiteRolesCard({ projects }: { projects: ProjectMeta[] }) {
  const [studioApi, setStudioApi] = useState(""), [pick, setPick] = useState(() => { try { return sessionStorage.getItem("site-roles-pick") || ""; } catch { return ""; } }), [q, setQ] = useState("");
  useEffect(() => { loadHostConfig().then((c) => setStudioApi(c && c.kind === "cloudflare" ? c.api : "")).catch(() => {}); }, []);
  useEffect(() => { try { sessionStorage.setItem("site-roles-pick", pick); } catch { /* private mode */ } }, [pick]);
  const rows = useMemo(() => projects.map((p) => ({ p, db: siteDb(p, studioApi) })).sort((a, b) => Number(!!b.db) - Number(!!a.db) || a.p.name.localeCompare(b.p.name)), [projects, studioApi]);
  const shown = rows.filter((r) => { const w = q.trim().toLowerCase(); return !w || r.p.name.toLowerCase().includes(w) || String((r.p as any).client || "").toLowerCase().includes(w); });
  const cur = rows.find((r) => r.p.id === pick) || null;
  return (
    <section className="card flex flex-col gap-3 p-5" aria-label="Site admin pages">
      <h3 className="text-[15px] font-extrabold">Site admin pages</h3>
      <p className="text-sm text-ink-300">Each published project has its own admin page, with its own people and roles. Choose a project to add people to its admin page, give them a role, add roles of its own, and tick what each role can do there.</p>
      <div className="flex flex-wrap items-center gap-2">
        {rows.length > 8 && <input className="input max-w-xs py-2" placeholder={`Search ${rows.length} projects or clients`} aria-label="Search projects" value={q} onChange={(e) => setQ(e.target.value)} />}
        <select className="input w-auto min-w-[16rem] py-2" aria-label="Project" value={pick} onChange={(e) => setPick(e.target.value)}>
          <option value="">Choose a project…</option>
          {shown.map(({ p, db }) => <option key={p.id} value={p.id} disabled={!db}>{p.name}{(p as any).client ? ` · ${(p as any).client}` : ""}{db ? "" : " (not published with a database)"}</option>)}
        </select>
        {cur && <span className="text-[12.5px] text-ink-400">{TEMPLATES[cur.p.template]?.name || cur.p.template}</span>}
      </div>
      {cur && (cur.db ? <SiteRoles key={cur.p.id} db={cur.db} /> : <p className="text-[13px] text-ink-400">This project's admin page has no people to manage yet: publish it with its database on Cloudflare (or to GitHub Pages with sign-in through your Studio's database).</p>)}
    </section>
  );
}

function SiteRoles({ db }: { db: { api: string; site: string } }) {
  const signed = useSiteDbSigned(db);
  if (!signed) return <div className="rounded-lg border border-ink-700 p-3 text-sm text-ink-300"><p className="mb-2">This site's people are kept in its own database. Sign in to it once on this device (with an email that is one of the site's people).</p><SiteDbSignIn cf={db} what="manage who can sign in to its admin page" /></div>;
  return <RoleManagement api={db.api} scopeName={"site:" + db.site} where="site" />;
}
