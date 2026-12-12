import { StudioRail } from "../ui/StudioRail";
import { AnalyticsPage } from "./AnalyticsPage";
import { BusyOverlay, LoaderCard } from "../ui/BusyOverlay";
import { DbManagement } from "./DbManagement";
import { CustomerPayments } from "./CustomerPayments";
import { GUIDES, guide } from "../lib/guides";
import { Explorer, ExplorerCard } from "../ui/Explorer";
import { prefSync, applyPrefs } from "../lib/prefs";
import { StudioGoogleCard } from "./StudioGoogle";
import { StudioPeopleCard } from "./StudioPeople";
import { SitesHostingCard } from "./SitesHostingCard";
import { AiEngineCard, StudioInstagramCard, StudioWhatsAppCard } from "./AiEngine";
import { setAiEngine } from "../lib/ai";
import { hides, limitsOf, setStudioHidden, useClientStudio } from "../lib/features";
import { loadMyRole, myRole, roleHides, useMyRole } from "../lib/myrole";
import { roleLabel, userRoot } from "../lib/roles";
import { RoleManagement } from "../ui/RoleManagement";
import { SiteRolesCard } from "../ui/SiteRolesCard";
import { PinCard } from "../ui/PinSignIn";
import { cfCall } from "../lib/cfdb";
import { designHost } from "../lib/designapi";
import { setThemeAllow, setThemeLimit } from "../themes/limit";
import { DASH_DEFAULT, DASH_STATS } from "../lib/dashstats";
import { TEMPLATES } from "../schema";
import { StudioEmailCard, StudioPageLinks, StudioPagesCard } from "./StudioPage";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { isHosted } from "../lib/backend";
import type { Session } from "../lib/auth";
import { explain, type Repo } from "../lib/repo";
import { StudioHome } from "./StudioHome";
import { SettingsFlows } from "./SettingsFlows";
import { SetChip, SettingsAll, SettingsMap, SettingsHistory, SettingsHome, SettingsMenu, setHref } from "./SettingsShell";
import { UnsplashForm, useStudioWhere } from "./Connections";
import { Studio, type ProjectView as ViewStyle, type StudioIndex } from "../lib/studio";
import { setDiyAddresses, siteRepoFor } from "../lib/hosting";
import { AccountPanel } from "../ui/gate";
import { NetlifyAccount } from "./HostDialog";
import { GitHubPublishAccount } from "./GitHubAccount";
import { HostFold, SetupAccounts } from "./SetupAccounts";
import { ghPublish } from "../lib/ghpublish";
import { Field, Logo, Toggle, Skel, SkelDashboard, SkelEditor, SkelHome, SkelRows, SkelSettings, SkelSettingsBody, lastView, useToast, Dock } from "../ui/kit";
import { accentFromImage, applyTint, SCHEMES, tintPalette } from "../lib/tint";
import { setCurrentMenus } from "../lib/menus";
import { setCurrentPdefs } from "../lib/projdefaults";
import { ProjectDefaultsTab } from "./ProjectDefaults";
import { MigrationTab } from "./MigrationTab";
import { PartnersTab } from "./PartnersTab";
import { BADGE_DEFAULT, cleanBadge, resolveBadge, setCurrentBadge, studioLook, type BadgeCfg } from "../lib/badge";
import { MARK_URI } from "../ui/logo";
import { FoldAll, FoldCards } from "../ui/fold";
import { LOGO_ANIMS, UI_LAYOUTS, LAYOUT_MODE, BrandMark, DEFAULT_NAME, brand as currentBrand, setBrand, shrinkImage, useBrand, bgCss, type StudioBg } from "../lib/brand";
import { PushUpdatesCard, PushUpdatesHost, UpdateAllCard, openPushUpdates } from "./PushUpdates";
import { Dashboard } from "./Dashboard";
import { DesignPage } from "./DesignPage";
import { UpdateDots } from "../ui/UpdateDots";
import { allOn, allSet, chainSet, refreshStatus, syncDatabases, updateStatusNow } from "../lib/autodb";
import { DesignLookTab, DesignPageCard, DiyPaymentsCard, ThemesSettingsTab } from "./DesignSettings";
import { NavLinksCard } from "./NavLinksCard";
import { useDesignSettings } from "../lib/designs";
import { ProjectView } from "./ProjectView";
import { SiteTabs } from "../ui/SiteTabs";
import { siteTabs, useSiteTabs } from "../lib/sitetabs";
import { NS } from "./App";
import { autoUpdateStudio } from "../lib/autoupdate";
import { reloadToProjects, studioUpdate, useStudioUpdate } from "../lib/studioupdate";

function useHash() {
  const [h, setH] = useState(location.hash);
  useEffect(() => {
    const on = () => setH(location.hash);
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return h;
}

const olderData = () => { try { return sessionStorage.getItem("site-studio:data") === "github"; } catch { return false; } };

// Site admin tabs: the projects' editors are drawn by one layer beside the Studio's screens (ProjectLayer below), so a
// project that is still publishing stays open in the background while another tab (or the Studio) is used.
type LayerArgs = { studio: Studio; index: StudioIndex; session: Session; onIndex: (i: StudioIndex) => void; active: string | null };
let layerArgs: LayerArgs | null = null;
const layerSubs = new Set<() => void>();
const setLayer = (a: LayerArgs | null) => { const o = layerArgs; if (o && a && o.studio === a.studio && o.index === a.index && o.session === a.session && o.onIndex === a.onIndex && o.active === a.active) return; layerArgs = a; layerSubs.forEach((f) => f()); };
const useLayer = () => useSyncExternalStore((f) => { layerSubs.add(f); return () => { layerSubs.delete(f); }; }, () => layerArgs);

/** The open project's editor, and any project still publishing in the background (put away, its dialogs working out of sight). */
function ProjectLayer() {
  const a = useLayer(), tabs = useSiteTabs(), toast = useToast();
  const [st, setSt] = useState<{ active: string | null; kept: string[] }>({ active: null, kept: [] });
  const active = a?.active ?? null;
  // (worked out while drawing, so the project being left is never taken down before it is kept)
  if (active !== st.active) {
    const was = st.active, kept = st.kept.filter((x) => x !== active);
    if (was && siteTabs.get().busy[was] && !kept.includes(was)) kept.push(was);
    setSt({ active, kept });
  }
  // A project kept in the background leaves when its tab is closed or the project is gone.
  const kept = st.kept.filter((id) => tabs.tabs.includes(id) && a?.index.projects.some((p) => p.id === id));
  // Finished in the background: said once, and its tab shows it until it is opened.
  const wasBusy = useRef<Record<string, boolean>>({});
  useEffect(() => {
    for (const id of kept) { const b = !!tabs.busy[id]; if (wasBusy.current[id] && !b) { siteTabs.setDone(id, true); toast(`“${a?.index.projects.find((p) => p.id === id)?.name || "A project"}” has finished. Open its tab to see how it went.`); } wasBusy.current[id] = b; }
  }, [tabs.busy, kept.join()]);
  useEffect(() => { if (active) siteTabs.setDone(active, false); }, [active]);
  // Closing the Studio while a project publishes stops it: the browser asks first.
  useEffect(() => { const on = (e: BeforeUnloadEvent) => { if (siteTabs.anyBusy()) { e.preventDefault(); e.returnValue = ""; } }; addEventListener("beforeunload", on); return () => removeEventListener("beforeunload", on); }, []);
  if (!a) return null;
  const ids = [...kept, ...(active && !kept.includes(active) ? [active] : [])];
  return <>{ids.map((id) => { const p = a.index.projects.find((x) => x.id === id); return p ? <ProjectView key={id} studio={a.studio} index={a.index} project={p} session={a.session} onIndex={a.onIndex} active={id === active} /> : null; })}</>;
}

export function Workspace(props: { repo: Repo; session: Session; onSession: (s: Session) => void; onSignOut: () => void; onForget: () => void }) {
  useEffect(() => () => setLayer(null), []);
  return <><ProjectLayer /><WorkspaceView {...props} /></>;
}

function WorkspaceView({ repo, session, onSession, onSignOut, onForget }: { repo: Repo; session: Session; onSession: (s: Session) => void; onSignOut: () => void; onForget: () => void }) {
  const toast = useToast();
  const studio = useMemo(() => {
    const st = new Studio(repo);
    if (!repo.demo) st.siteRepo = (p) => siteRepoFor(p, session.token);
    st.me = session.username || "";
    return st;
  }, [repo, session.token]);
  const [index, setIndex] = useState<StudioIndex | null>(null);
  // DIY websites' addresses now (their own domain, else name.picaffectz.com, else workers.dev): every link to a DIY website
  // in the Studio uses it (siteAddress). Read as the Studio opens and again on coming back to the tab (at most once a minute).
  const [, setAddrVer] = useState(0), addrAt = useRef(0);
  const loadDiyAddr = useCallback(async (force = false) => {
    if (repo.demo || (!force && Date.now() - addrAt.current < 60_000)) return; addrAt.current = Date.now();
    try { const h = await designHost(); if (!h) return; setDiyAddresses(await cfCall<{ site: string; service?: string; url: string }[]>(h.api, `/dq/addresses?scope=${encodeURIComponent("studio:" + h.studio)}`)); setAddrVer((v) => v + 1); } catch { /* links stay as they were */ }
  }, [repo.demo]);
  useEffect(() => { const f = () => { if (document.visibilityState === "visible") void loadDiyAddr(); }; addEventListener("focus", f); document.addEventListener("visibilitychange", f); return () => { removeEventListener("focus", f); document.removeEventListener("visibilitychange", f); }; }, [loadDiyAddr]);
  // A DIY website that has just gone online (its project made by the database while the Studio is open) has its address
  // from that moment: the list is read again as soon as a DIY project the Studio hasn't seen yet turns up.
  const diySeen = useRef<string | null>(null);
  const diyIds = (index?.projects || []).filter((p) => p.diy?.num).map((p) => p.id).sort().join(",");
  useEffect(() => { if (!index) return; const was = diySeen.current; diySeen.current = diyIds; if (was !== null && diyIds !== was && diyIds.split(",").some((x) => x && !was.split(",").includes(x))) void loadDiyAddr(true); }, [diyIds]);
  // A client Studio (set up by a Studio Partner) hides what the partner chose, and never offers Migration or Studio Partners.
  const client = useClientStudio();
  // Role Management: what this person's role hides, on top of what a client Studio hides. An Administrator can look at someone else's projects.
  const role = useMyRole();
  const [viewAs, setViewAs] = useState("");
  const hid = useMemo(() => { const a = hides(client, index), b = roleHides(role, !!viewAs); return (k: string) => a(k) || b(k); }, [client, index, role, viewAs]);
  // A client Studio's limits: how many themes it offers and how many sites of each type it may have.
  const limits = useMemo(() => limitsOf(client, index), [client, index]);
  useEffect(() => { if (index) setAiEngine(index.ai?.engine); }, [index?.ai?.engine]);
  useEffect(() => { if (client !== undefined && index) { setThemeLimit(limits.themes); setThemeAllow(limits.themeList); } }, [client, index, limits.themes, JSON.stringify(limits.themeList)]);
  useEffect(() => { setStudioHidden(["festival", "dna"].filter((k) => hid(k))); }, [hid]);
  const [err, setErr] = useState("");
  const [bootAt, setBootAt] = useState(0);
  // The loading shapes stay until everything the first screen needs is in: the projects, what this person's role and a
  // client Studio show, and the websites' addresses (so nothing jumps or changes links just after it opens). Never more
  // than 6 seconds after the projects arrive, so a slow part can't hold the Studio up.
  const [addrReady, setAddrReady] = useState(false), [waitedOut, setWaitedOut] = useState(false);
  useEffect(() => { if (!index || waitedOut) return; const t = setTimeout(() => setWaitedOut(true), 6000); return () => clearTimeout(t); }, [!!index]);
  const hash = useHash();
  // Site admin tabs (the projects open in tabs, with their unsaved edits): read once for this person.
  const tabsNow = useSiteTabs();
  useEffect(() => { void siteTabs.load(session.username || "", { persist: !repo.demo }); }, [session.username, repo.demo]);

  const load = () => {
    setErr(""); setBootAt(1);
    loadMyRole(repo.demo).then((r) => {
      // Someone who isn't an Administrator works in their own space; an Administrator in the Studio's list, or in the space of the person they chose to look at.
      const other = r.managed && r.admin ? viewAs : "";
      studio.space = r.managed && !r.admin ? userRoot(r.email) : other ? userRoot(other) : ""; studio.viewing = !!other;
      return studio.loadIndex();
    }).then((i) => {
      setBootAt(2); setIndex(i);
      // Paid Assist DIY orders move from DIY Studio to Projects by themselves (the DIY Studio list does the same as it refreshes).
      loadDiyAddr(true).finally(() => setAddrReady(true));
      if (!repo.demo && !studio.space) import("../pages/QueriesTab").then(({ adoptPaidOrders }) => adoptPaidOrders(studio, i, setIndex)).catch(() => {});
      // DIY projects already paid online but not yet marked: the database marks them Paid (once per session), then the list is read again.
      if (!repo.demo && i.projects.some((p) => p.diy && (!p.pay?.diy || !p.diy.plan))) {
        try { if (sessionStorage.getItem("site-studio:diy-paysync")) return; sessionStorage.setItem("site-studio:diy-paysync", "1"); } catch { /* private mode */ }
        designHost().then((h) => h && cfCall<{ n: number }>(h.api, `/dq/paysync?scope=${encodeURIComponent("studio:" + h.studio)}`, { method: "POST", body: "{}" }))
          .then((r) => { if (r && r.n) return studio.loadIndex().then(setIndex); }).catch(() => {});
      }
    }).catch((e) => setErr(explain(e)));
  };
  const lookAt = (email: string) => { setViewAs(email); setIndex(null); };
  // The sign-in is shared by every tab of this browser. If another tab signed in as someone else (or an Administrator changed this
  // person's role), this tab would still show the earlier person's screen: on coming back to the tab the role is asked again, and the
  // page starts afresh when it is no longer the same person or role.
  useEffect(() => {
    if (repo.demo) return;
    const check = () => { if (document.visibilityState !== "visible") return; const was = myRole(); if (!was.managed) return; loadMyRole().then((now) => { if (now.email !== was.email || now.role !== was.role) location.reload(); }).catch(() => {}); };
    document.addEventListener("visibilitychange", check); addEventListener("focus", check);
    return () => { document.removeEventListener("visibilitychange", check); removeEventListener("focus", check); };
  }, [repo.demo]);
  useEffect(() => { if (!index && bootAt) load(); }, [viewAs]);
  // The publishing token (if any) is unlocked first, so live-site checks can read the sites' repositories.
  useEffect(() => { let on = true; (repo.demo ? Promise.resolve(null) : ghPublish.load(session.token)).finally(() => { if (on) load(); }); return () => { on = false; }; }, [studio]);
  const b = useBrand();
  useEffect(() => { document.title = b.name; }, [b.name]);
  // The "Powered by" badge's look, used when building sites and in previews.
  useEffect(() => { setCurrentBadge(index?.badge); }, [index?.badge]);
  useEffect(() => { setCurrentMenus(index?.menus); }, [index?.menus]);
  useEffect(() => { setCurrentPdefs(index?.pdefs); }, [index?.pdefs]);
  // A moved Studio updates itself to the latest build when it opens (projects aren't touched).
  const upd = useStudioUpdate();
  const hostedId = index?.hosted?.siteId;
  useEffect(() => {
    if (!index || repo.demo || !isHosted(session)) return;
    studioUpdate.start(async (step) => (await autoUpdateStudio(session, index, step)) === "updated", { quietErrors: true });
  }, [hostedId]);
  // The two status icons, and the database update that follows a Studio update: once this build is running, any database still on an older build is updated by itself.
  const hostedOn = !!index?.hosted?.siteId || !!index?.projects.some((p) => p.host?.cf?.api);
  useEffect(() => {
    if (!index || repo.demo || !isHosted(session)) { chainSet(false); return; }
    const stuck = setTimeout(() => chainSet(false), 120_000); // never leaves the bar up if the check can't run
    syncDatabases(session, index, toast).catch(() => {}).finally(() => {
      clearTimeout(stuck);
      // "Update everything" was pressed before the Studio updated itself and reloaded: with the Studio and its databases done, the live sites follow.
      if (allOn() && !updateStatusNow().dbBusy && updateStatusNow().studio !== "pending" && !studioUpdate.get().running) { allSet(false); openPushUpdates(true); }
    });
    // While the Studio stays open: a newer build is looked for every 3 minutes (and on coming back to the tab), and taken by itself
    // when one is out, the same as on opening (with "Update automatically" on), instead of waiting for the next time it is opened.
    const again = () => refreshStatus(index).then(() => {
      if (isHosted(session) && updateStatusNow().studio === "pending" && !studioUpdate.get().running && !studioUpdate.get().ready) studioUpdate.start(async (step) => (await autoUpdateStudio(session, index, step)) === "updated", { quietErrors: true });
    }).catch(() => {});
    addEventListener("focus", again); const t = setInterval(again, 3 * 60_000);
    return () => { removeEventListener("focus", again); clearInterval(t); };
  }, [hostedId, hostedOn, upd.running]);
  // Choices kept in the Studio (lib/prefs.ts): saved there when changed, applied here when the Studio loads.
  useEffect(() => {
    if (repo.demo) return;
    prefSync.attach((patch) => studio.updateIndex((i) => { const o = i.prefs || {}; i.prefs = { ...o, ...patch, ...(patch.explorer ? { explorer: { ...o.explorer, ...patch.explorer } } : {}), ...(patch.nav ? { nav: { ...o.nav, ...patch.nav } } : {}) }; }, "Save the Studio's preferences").then((i) => { setIndex(i); }));
    return () => prefSync.attach(null);
  }, [studio]);
  const prefsKey = JSON.stringify(index?.prefs || null);
  useEffect(() => { if (index?.prefs && !repo.demo) applyPrefs(index.prefs); }, [prefsKey]);
  // Name and logo come from studio.json, so every signed-in device shows the same.
  useEffect(() => {
    const sb = index?.brand;
    if (!sb || repo.demo) return;
    const cur = currentBrand();
    // Same version and nothing missing here: done. (A big background picture may not have fitted in this browser's own
    // storage, a phone's is small: then it is read again each time, or this device would never show it.)
    if (sb.v && sb.v === cur.v && !!sb.bg === !!cur.bg) return;
    (async () => {
      let logo = "";
      if (sb.logo) { const blob = await repo.getRaw(sb.logo).catch(() => null); if (blob) logo = await new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result || "")); r.onerror = () => ok(""); r.readAsDataURL(new Blob([blob], { type: "image/png" })); }); }
      // The background picture is a file in the Studio's data: read here like the logo.
      let bg = sb.bg;
      if (bg?.t === "image" && bg.img && !bg.img.startsWith("data:")) { const blob = await repo.getRaw(bg.img).catch(() => null); bg = blob ? { ...bg, img: await new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result || "")); r.onerror = () => ok(""); r.readAsDataURL(new Blob([blob], { type: "image/jpeg" })); }) } : undefined; }
      setBrand({ name: sb.name, logo, v: sb.v, tint: sb.tint || "", mode: sb.mode === "light" ? "light" : "dark", anim: sb.anim || "", layout: sb.layout || "", bg });
    })();
  }, [index?.brand?.v]);

  const route = hash.replace(/^#\/?/, "");
  const projectId = route.startsWith("p/") ? route.slice(2) : null;
  /** Home is the Studio's first screen (#/); the Projects page is #/projects. */
  const isHome = !route || route === "/" || route === "home";
  const project = projectId && index ? index.projects.find((p) => p.id === projectId) : null;

  // Shown on every Studio screen while the Studio updates itself (it carries on whichever screen or browser tab is open).
  const updNote = upd.ready ? <div role="status" aria-label="Studio update" className="flex w-full flex-col gap-2 rounded-lg border border-brand-500/40 bg-ink-900 px-4 py-3 text-[13px] text-ink-100 shadow-xl"><span><b>The Studio is updated.</b> You have unsaved changes open, so it hasn't reloaded. Save them, then reload to use the new version.</span><button type="button" className="btn btn-pri btn-sm self-start" onClick={reloadToProjects}>Reload to Projects</button></div>
    : null;   // while an update runs, its progress is on the S and D icons (a ring with the percentage; hover for the details)
  // The live-sites update is mounted once here, so it carries on (minimised) on every Studio screen.
  const updBanner = <><SiteTabs index={index} /><Dock>{updNote}</Dock><PushUpdatesHost studio={studio} index={index} token={session.token} />{!repo.demo && <Explorer studio={studio} index={index} route={route} hosted={isHosted(session)} />}</>;
  const gal = useDesignSettings().gallery || {};
  // A custom link (Settings → General → links) named like a built-in one (Analytics, Themes, Partners) takes its place.
  const customLabel = (label: string) => (index?.prefs?.links || []).some((l) => l.label.trim().toLowerCase() === label.trim().toLowerCase());
  const header = (<>{updBanner}{!repo.demo && <UpdateDots />}<BusyOverlay studio logo={<BrandMark fallback={<Logo size={20} />} size={40} />} />
    <StudioRail
      mark={<BrandMark fallback={<Logo />} />} name={b.name}
      badge={repo.demo ? <span className="chip border-amber-400/50 text-amber-200">Demo · nothing is saved</span>
        : !isHosted(session) && olderData() ? <a href="?data=shared" className="chip border-amber-400/50 text-amber-200" title="This tab shows the GitHub data from before the Studio moved. Press to go back to the shared projects.">Older GitHub data · switch back</a> : undefined}
      items={[
        { href: "#/", label: "Home", icon: "home", on: isHome },
        { href: "#/projects", label: "Projects", icon: "projects", on: route === "projects" || route.startsWith("type/") },
        ...(!repo.demo && role.api && (!role.managed || role.admin || !!role.privs.payments) ? [{ href: "#/insights", label: "Customer Insights", icon: "insights", on: route.startsWith("insights") }] : []),
        ...(!hid("analytics") && !customLabel("analytics") ? [{ href: "#/analytics", label: "Analytics", icon: "analytics", on: route.startsWith("analytics") }] : []),
        ...(!hid("themes") && !customLabel(gal.link || "Themes") ? [{ href: gal.domain ? `https://${gal.domain}/` : "#/themes", label: gal.link || "Themes", icon: "themes", external: !!gal.domain }] : []),
        ...(index?.prefs?.links || []).filter((l, i, all) => { const k = l.label.trim().toLowerCase(); return !["projects", "settings"].includes(k) && all.findIndex((x) => x.label.trim().toLowerCase() === k) === i; })
          .map((l) => ({ href: l.url, label: l.label, icon: /analytics/i.test(l.label) ? "analytics" : /theme/i.test(l.label) ? "themes" : /partner/i.test(l.label) ? "partners" : "link", external: l.url.startsWith("https://") })),
        ...(!repo.demo && client === false && !customLabel("partners") ? [{ href: "#/partners", label: "Partners", icon: "partners", on: route.startsWith("partners") }] : []),
        ...(!repo.demo ? [{ href: "#/settings", label: "Settings", icon: "settings", on: route.startsWith("settings") }] : []),
      ]}
      who={role.name || session.username} signOut={repo.demo ? "Exit demo" : "Sign out"} onSignOut={onSignOut} /></>
  );

  // The open project's editor is drawn by ProjectLayer (Site admin tabs): it is told which project that is.
  const layerReady = !!index && (waitedOut || ((addrReady || !!repo.demo) && client !== undefined));
  useLayoutEffect(() => { setLayer(index ? { studio, index, session, onIndex: setIndex, active: !err && layerReady && project && tabsNow.ready ? project.id : null } : null); });
  if (err) return <>{header}<main className="mx-auto max-w-xl px-4 py-16"><div className="card flex flex-col gap-4 p-6"><h1 className="text-xl font-extrabold">Couldn't load your projects</h1><p className="text-sm text-ink-300">{err}</p><button className="btn btn-pri self-start" onClick={load}>Try again</button></div></main></>;
  const ready = !!index && (waitedOut || ((addrReady || !!repo.demo) && client !== undefined));
  if (!ready) { const note = index ? (client === undefined ? "Checking what your role shows" : "Getting your websites' addresses") : [repo.demo ? "Starting the demo" : "Unlocking your publishing token on this device", repo.demo ? "Loading the sample projects" : "Reading your projects", "Preparing the dashboard"][Math.min(2, bootAt)];
    // The loading shape follows the screen that is opening.
    if (projectId) return <SkelEditor note={note} />;
    return <>{header}{isHome ? <SkelHome note={note} /> : route.startsWith("settings") ? <SkelSettings note={note} tab={route.split("/")[1] || "overview"} /> : <SkelDashboard note={note} />}</>;
  }
  // The Projects page's layout, remembered for the next loading shape.
  if (index.dash?.view !== lastView.get() && (index.dash?.view || "cards") !== lastView.get()) lastView.set(index.dash?.view || "cards");

  if (projectId) {
    if (!project) return <>{header}<main className="mx-auto max-w-xl px-4 py-16"><div className="card flex flex-col gap-4 p-6"><h1 className="text-xl font-extrabold">Project not found</h1><p className="text-sm text-ink-300">It may have been deleted on another device.</p><a className="btn btn-pri self-start" href="#/projects">Back to projects</a></div></main></>;
    // (a tab coming back needs its kept edits first)
    if (!tabsNow.ready) return <SkelEditor note="Opening the editor" />;
    // (the editor itself is drawn by ProjectLayer)
    return <>{updBanner}</>;
  }

  // DIY Studio: the chat that builds a preview (signed in, its previews are kept in the Studio).
  if (/^design(\?|$)/.test(route) && !hid("design")) return <DesignPage studio={studio} index={index} onIndex={setIndex} />;

  // Analytics: visits to the live sites (built-in analytics, counted by each site's database).
  if (route.startsWith("analytics") && !hid("analytics") && index) return <>{header}<AnalyticsPage index={index} demo={!!repo.demo} /></>;

  // Studio Partners: its own page (it used to be a tab of Settings; the old address still lands here).
  // Customer Insights: every customer who paid (it used to be Settings → Customer Payment Record; the old address lands here).
  if ((route.startsWith("insights") || route === "settings/payments") && !repo.demo) {
    if (!role.api || (role.managed && !role.admin && !role.privs.payments)) return <>{header}<main className="mx-auto max-w-xl px-4 py-16"><div className="card flex flex-col gap-3 p-6"><h1 className="text-xl font-extrabold">Customer Insights</h1><p className="text-sm text-ink-300">Your role doesn't include Customer Insights. An Administrator can add it in Settings → Role Management.</p><a className="btn btn-pri self-start" href="#/">Back to projects</a></div></main></>;
    return <>{header}<main className="mx-auto w-full max-w-[1400px] px-4 pb-20 pt-8 sm:px-6"><h1 className="mb-4 font-display text-3xl font-extrabold">Customer Insights</h1><CustomerPayments api={role.api} scope={role.scope} /></main></>;
  }
  if ((route.startsWith("partners") || route === "settings/partners") && !repo.demo) {
    if (client === undefined) return <>{header}<main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-8 sm:px-6"><Skel className="h-9 w-56" /><SkelRows n={3} label="Loading Studio Partners" /></main></>;
    if (!client) return <>{header}<main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-8 sm:px-6"><h1 className="font-display text-3xl font-extrabold">Studio Partners</h1><p className="text-sm text-ink-300">Client Studios you set up and look after: what each one shows, its limits, sharing sites with it, and updating or moving it.</p><FoldAll /><FoldCards scope="partners"><PartnersTab studio={studio} index={index} session={session} onIndex={setIndex} /></FoldCards></main></>;
  }
  if (route.startsWith("settings") && !repo.demo) {
    // Customize: the Studio's name, badge and pages (admin menus: Project defaults → Site Studio Menu). Hostings: accounts and where each site is hosted.
    const showCustomize = ["brand", "badge", "pages"].some((k) => !hid(k)), showHostings = !hid("hosting");
    // Settings opens on its Overview; General has its own address (#/settings/general).
    const want = route.split("/")[1] || "overview";
    const sharedOk = !role.managed || role.admin || !!role.privs.shared;
    const showDesign = !hid("design") && (sharedOk || !!role.privs.diyset), showThemes = !hid("themes") && sharedOk;
    const tab = (want === "customize" && !showCustomize) || (want === "hostings" && !showHostings) || (want === "design" && !showDesign) || (want === "themes" && !showThemes) ? "general" : want;
    // "social" and "login" are parts of General: they are listed under it, set in a little
    // Tabs a role may be given in Role Management (Settings group); the rest stay with Administrators.
    const PRIV_TAB: Record<string, string> = { hostings: "hostings", migration: "migration", roles: "roles", dbm: "dbm" };
    const adminTab = (k: string) => !role.managed || role.admin || (PRIV_TAB[k] ? !!role.privs[PRIV_TAB[k]] : !["social", "login", "update", "pdefs", "history", "flows"].includes(k));
    const tabList = ([["overview", "Overview"], ["all", "All settings"], ["map", "Studio map"], ["general", "General"], ["social", "Social setup"], ["login", "Studio login setup"], ...(role.api ? [["roles", "Role Management"]] : []), ["ai", "AI"], ...(showCustomize ? [["customize", "Customize"]] : []), ...(showHostings ? [["hostings", "Hostings"]] : []), ...(role.api && (role.admin || !role.managed || role.privs.dbm) ? [["dbm", "Database Management"]] : []), ...(showDesign ? [["design", "DIY Studio"]] : []), ...(showThemes ? [["themes", "Themes"]] : []), ["pdefs", "Project defaults"], ["flows", "Website flows"], ["update", "Updates"], ["history", "History"], ...(client ? [] : [["migration", "Migration"]]), ["help", "Help"]] as [string, string][]).filter(([k]) => adminTab(k));
    const here = tabList.some(([k]) => k === tab) ? tab : "general";
    /** The settings screen: its sections down the left on a wide screen (a row of tabs on a narrower one, a menu on a phone),
     *  and the chosen section using the rest of the width. */
    const shell = (body: ReactNode) => <>{header}
      <main className="mx-auto w-full max-w-[1680px] px-4 pb-20 pt-8 sm:px-6 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start lg:gap-8">
        <aside className="flex flex-col gap-4 lg:card lg:sticky lg:top-6 lg:p-4">
          <h1 className="font-display text-3xl font-extrabold lg:px-1 lg:text-2xl"><span className="hidden sm:inline">Settings</span><span className="sm:hidden">{tab === "overview" ? "Settings" : tabList.find(([k]) => k === here)?.[1] || "Settings"}</span></h1>
          <SettingsFind tab={tab} tabs={tabList} />
          {/* Phones: Overview lists the sections (and the find box reaches any of them); a section has a way back. */}
          {tab !== "overview" && <a href="#/settings" className="-mt-2 flex items-center gap-1 self-start text-[13.5px] font-semibold text-brand-300 sm:hidden" data-settings-back><svg aria-hidden width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m15 6-6 6 6 6" /></svg>All settings</a>}
          <SettingsMenu tabs={tabList} tab={tab} />
        </aside>
        <div className="mt-4 flex min-w-0 flex-col gap-4 lg:mt-0" data-settings-body>{body}</div>
      </main></>;
    // History: what changed in the Studio-wide settings, with undo (Administrators; not while looking at someone else's list).
    if (here === "history") return shell(<SettingsHistory studio={studio} onIndex={setIndex} />);
    if (tab === "all") return shell(<SettingsAll tabs={tabList} rows={SET_INDEX} index={index} studio={adminTab("history") ? studio : undefined} />);
    if (tab === "map") return shell(<SettingsMap tabs={tabList} index={index} hosted={!!index.hosted?.siteId} />);
    // Website flows: the journeys of each website type (Administrators).
    if (here === "flows") return shell(<SettingsFlows studio={studio} index={index} onIndex={setIndex} />);
    if (tab === "overview") return shell(<SettingsHome tabs={tabList} index={index} hosted={!!index.hosted?.siteId} api={role.api} scope={role.scope} />);
    if (client === undefined && tab !== "general") return shell(<SkelSettingsBody tab={tab} />);
    // AI: the Studio's engine and (when DIY Studio is offered) the AI choices of DIY Studio, kept in this one place.
    if (tab === "ai") return shell(<><FoldAll /><FoldCards scope="ai">{showDesign
      ? <DesignLookTab session={session} studio={studio} index={index} onIndex={setIndex} part="ai" lead={<AiEngineCard studio={studio} index={index} onIndex={setIndex} />} />
      : <AiEngineCard studio={studio} index={index} onIndex={setIndex} />}<ThemePhotosCard /></FoldCards></>);
    // General → Social setup: what connects the Studio to social networks (Instagram for the photo walls, Google for signing in).
    if (tab === "social") return shell(<><FoldAll /><FoldCards scope="social" className="set-cols">
      <p className="text-sm text-ink-300">How your Studio connects to social networks: Instagram for every site's photo wall, and Google for signing in.</p>
      <StudioInstagramCard />
      {session.cfg.owner === "cloudflare" ? <StudioGoogleCard /> : <section className="card flex flex-col gap-2 p-5" aria-label="Sign in with Google"><h3 className="text-[15px] font-extrabold">Sign in with Google</h3><p className="text-sm text-ink-300">Signing in with Google is for a Studio hosted on Cloudflare (Settings → Hostings).</p></section>}
    </FoldCards></>);
    // General → Studio login setup: how people sign in to this Studio, and who may.
    if (tab === "login") return shell(<><FoldAll /><FoldCards scope="login" className="set-cols">
      <p className="text-sm text-ink-300">How people sign in to this Studio, and who may: the email that carries the sign-in code, signing in with a PIN, and the list of people.</p>
      <StudioEmailCard repo={repo} />
      {session.cfg.owner === "cloudflare" ? <StudioPeopleCard /> : <section className="card flex flex-col gap-2 p-5" aria-label="People and PIN"><h3 className="text-[15px] font-extrabold">Sign in with a PIN, and who can sign in</h3><p className="text-sm text-ink-300">These are for a Studio hosted on Cloudflare (Settings → Hostings). This Studio signs in with its GitHub account.</p></section>}
    </FoldCards></>);
    // Role Management: people, their roles, and what each role can do (kept in the Studio's database).
    // Database Management: every record in the Studio's database, by kind (Studio, DIY, client projects).
    if (here === "dbm" && role.api) return shell(<DbManagement api={role.api} scope={role.scope} projects={index?.projects || []} />);
    // Customer Insights: every customer's payment, with notes, taking finished ones off the list, and refunds.
    if (here === "roles") return shell(<div className="flex max-w-5xl flex-col gap-4"><p className="text-sm text-ink-300">Who can sign in to this Studio, the role each person has, and what each role is allowed to do. Each person has their own projects and their own choices; Administrators see everyone's.</p><RoleManagement api={role.api} scopeName={role.scope} where="studio" onView={(email) => { lookAt(email); location.hash = "#/projects"; }} />{role.admin && <SiteRolesCard projects={index?.projects || []} />}<PinCard api={role.api} /></div>);
    if (tab === "design") return shell(<DesignLookTab session={session} studio={studio} index={index} onIndex={setIndex} lead={<><DesignPageCard /><DiyPaymentsCard /></>} />);
    if (tab === "pdefs") return shell(<ProjectDefaultsTab studio={studio} index={index} onIndex={setIndex} demo={repo.demo} menuEdit={!hid("menus")} repo={repo} badge={hid("badge") ? undefined : <BadgeCard studio={studio} saved={index.badge} onIndex={setIndex} />} pages={hid("pages") ? undefined : <StudioPagesCard repo={repo} />} />);
    if (tab === "themes") return shell(<ThemesSettingsTab session={session} studio={studio} index={index} onIndex={setIndex} />);
    if (tab === "help") return shell(<div className="max-w-3xl"><StudioHelp /></div>);
    // Updates: this Studio build onto live sites, and (a hosted Studio) the Studio's own update.
    if (tab === "update" && !(isHosted(session) && !client)) return shell(<div className="flex max-w-4xl flex-col gap-4"><UpdateAllCard session={session} index={index} demo={repo.demo} /><PushUpdatesCard index={index} demo={repo.demo} /></div>);
    if ((tab === "migration" && !client) || tab === "update") return shell(<>{tab === "update" && <UpdateAllCard session={session} index={index} demo={repo.demo} />}{tab === "update" && <PushUpdatesCard index={index} demo={repo.demo} />}<FoldAll /><FoldCards scope={tab} className="set-cols"><MigrationTab key={tab} studio={studio} index={index} session={session} onIndex={setIndex} mode={tab === "update" ? "update" : "move"} /></FoldCards></>);
    return shell(<>
          <FoldAll />
          <FoldCards scope={tab === "customize" || tab === "hostings" ? tab : "general"} className="set-cols">
          {tab === "customize" ? <>
            <p className="text-sm text-ink-300">How your Studio looks: its name and logo, and the Explorer helper. The “Powered by” badge and the Studio's own pages are in Project defaults → Studio, and the admin menus in Project defaults → Site Studio Menu.</p>
            {!hid("brand") && <BrandCard studio={studio} onIndex={setIndex} />}
            <ExplorerCard />
            <LoaderCard />
            <ProjectViewCard studio={studio} index={index} onIndex={setIndex} />
          </> : tab === "hostings" ? <>
            <section className="card flex flex-col gap-3 p-5" aria-label="Hosting accounts">
            <h3 className="text-[15px] font-extrabold">Hosting accounts</h3>
            <p className="text-sm text-ink-300">GitHub publishing creates each site's repository and turns on GitHub Pages; Cloudflare (free, no traffic limit) or Netlify hosts sites outside GitHub. Tokens stay on this device, encrypted. Each site's database details are kept with its project.</p>
            <HostFold id="github" title="GitHub (publishing)"><GitHubPublishAccount session={session} /></HostFold>
            <HostFold id="netlify" title="Netlify"><NetlifyAccount session={session} /></HostFold>
            <SetupAccounts session={session} index={index} />
          </section>
          <SitesHostingCard session={session} studio={studio} index={index} onIndex={setIndex} />
          </> : <>
          <p className="text-sm text-ink-300">Your Studio keeps everything as files in <b className="text-ink-100">{isHosted(session) ? `${session.cfg.owner === "cloudflare" ? "Cloudflare" : "Supabase"} (Studio “${session.cfg.repo}”)` : `${session.cfg.owner}/${session.cfg.repo}`}</b>: <code className="font-mono text-xs">studio.json</code> for the project list and <code className="font-mono text-xs">projects/</code> for each site's content, images and export snapshots.</p>
          <StudioWhatsAppCard />
          <NavLinksCard studio={studio} index={index} onIndex={setIndex} />
          {/* DIY Studio's own settings live under Settings → DIY Studio; here only when that tab isn't offered. */}
          {!hid("design") && !showDesign && <DesignPageCard />}
          {!hid("design") && !showDesign && <DiyPaymentsCard />}
          <DashNumbersCard studio={studio} index={index} onIndex={setIndex} />
          {isHosted(session)
            ? <section className="card flex flex-col gap-3 p-5" aria-label="Account"><h3 className="text-[15px] font-extrabold">Account</h3><p className="text-sm text-ink-300">Signed in as <b className="text-ink-100">{session.username}</b> with an email code.</p><button type="button" className="btn self-start" onClick={onSignOut}>Sign out</button></section>
            : <AccountPanel ns={NS} session={session} onUpdated={onSession} onSignOut={onSignOut} onForget={onForget} />}
          </>}
          </FoldCards>
    </>);
  }

  // Home: the Studio's overview.
  if (isHome) return <>{header}<StudioHome studio={studio} index={index} user={role.name ? role.name.split(" ")[0] : session.username} canNew={!hid("new")} /></>;
  const only = /^type\/([a-z]+)$/.exec(route)?.[1];
  return <>{header}<Dashboard under={role.managed ? <WhoseProjects role={role} viewAs={viewAs} onPick={lookAt} /> : undefined} key={(only || "all") + (route === "designs" ? "-d" : route === "design-queries" ? "-q" : "")} designsTab={hid("design") ? "" : route === "designs" ? "previews" : route === "design-queries" ? "queries" : ""} studio={studio} index={index} onIndex={setIndex} token={session.token} hid={hid} max={limits.max} only={only && TEMPLATES[only] ? only : undefined} /><footer className="py-6"><StudioPageLinks host={null} repo={repo} where="footer" /></footer></>;
}

/** Under "New project": whose projects are shown. An Administrator can view as anyone; everyone else sees their role. */
function WhoseProjects({ role, viewAs, onPick }: { role: ReturnType<typeof useMyRole>; viewAs: string; onPick: (email: string) => void }) {
  const [people, setPeople] = useState<{ email: string; role: string; name?: string }[]>([]), [open, setOpen] = useState(false), [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (role.admin && role.api) cfCall<any>(role.api, "/roles?scope=" + encodeURIComponent(role.scope)).then((r) => setPeople((r.members || []).filter((m: any) => m.role !== "owner" && m.role !== "partner").map((m: any) => ({ ...m, label: roleLabel(m.role, r.custom) })))).catch(() => {}); }, [role.admin, role.api, role.scope]);
  useEffect(() => { if (!open) return; const out = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }; addEventListener("mousedown", out); return () => removeEventListener("mousedown", out); }, [open]);
  if (!role.admin) return <p className="rounded-full border border-ink-700 bg-ink-900 px-3 py-1.5 text-[12.5px] text-ink-300" title="These are your own projects; only you and the Administrators see them.">Signed in as <b className="text-ink-100">{role.label || roleLabel(role.role)}</b></p>;
  if (!people.length) return null;
  // Each person by their name (from Role Management) with their email, then their role.
  const opts = [{ email: "", name: "Me and the Administrators", mail: "", sub: "The Studio's main projects" }, ...people.map((m) => { const nm = String(m.name || "").trim(); return { email: m.email, name: nm || m.email, mail: nm ? m.email : "", sub: (m as any).label || roleLabel(m.role) }; })];
  const cur = opts.find((o) => o.email === viewAs) || opts[0];
  const pick = (email: string) => { setOpen(false); if (email !== viewAs) onPick(email); };
  const Face = ({ o }: { o: (typeof opts)[number] }) => <span aria-hidden className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12px] font-extrabold ${o.email ? "bg-brand-500/20 text-brand-200" : "bg-emerald-500/20 text-emerald-200"}`}>{o.email ? o.name[0].toUpperCase() : "★"}</span>;
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { setOpen(false); return; }
    if (!open && (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")) { e.preventDefault(); setAt(Math.max(0, opts.indexOf(cur))); setOpen(true); return; }
    if (!open) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setAt((n) => (n + 1) % opts.length); } else if (e.key === "ArrowUp") { e.preventDefault(); setAt((n) => (n - 1 + opts.length) % opts.length); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(opts[at].email); }
  };
  return (
    <div ref={box} className="relative flex items-center gap-2.5" onKeyDown={onKey}>
      <span id="viewas-l" className="text-[12.5px] font-semibold text-ink-300">View as</span>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-labelledby="viewas-l" onClick={() => { setAt(Math.max(0, opts.indexOf(cur))); setOpen((v) => !v); }}
        className={`flex min-w-[15rem] max-w-[20rem] items-center gap-2.5 rounded-full border bg-ink-900 py-1 pl-1 pr-3 text-left text-[13px] shadow-sm transition hover:border-ink-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-400 ${open ? "border-brand-400" : viewAs ? "border-brand-500/60" : "border-ink-700"}`}>
        <Face o={cur} /><span className="min-w-0 flex-1 truncate font-semibold text-ink-100" title={cur.mail || undefined}>{cur.name}{cur.mail && <span className="font-normal text-ink-400"> · {cur.mail}</span>}</span>
        <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 text-ink-400 transition ${open ? "rotate-180" : ""}`}><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && <ul role="listbox" aria-labelledby="viewas-l" className="absolute right-0 top-full z-30 mt-2 max-h-80 w-[20rem] overflow-y-auto rounded-2xl border border-ink-700 bg-ink-900/95 p-1.5 shadow-2xl backdrop-blur">
        {opts.map((o, i) => (
          <li key={o.email || "me"} role="option" aria-selected={o.email === viewAs} onMouseEnter={() => setAt(i)} onClick={() => pick(o.email)}
            className={`flex cursor-pointer items-center gap-2.5 rounded-xl px-2 py-2 text-[13px] ${i === at ? "bg-ink-800" : ""}`}>
            <Face o={o} /><span className="min-w-0 flex-1"><span className="block truncate font-semibold text-ink-100">{o.name}</span>{o.mail && <span className="block truncate text-[12px] text-ink-300">{o.mail}</span>}<span className="block truncate text-[11.5px] text-ink-400">{o.sub}</span></span>
            {o.email === viewAs && <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-brand-300"><path d="M20 6 9 17l-5-5" /></svg>}
          </li>
        ))}
        {viewAs && <li className="mt-1 border-t border-ink-800 px-2.5 pb-1 pt-2 text-[11.5px] text-ink-400">You can open, edit and delete these. New projects are made in your own list.</li>}
      </ul>}
    </div>
  );
}
/** Settings → Help: guided tours of the Studio, end to end. */
/** Every settings section, for the find box: its tab, its title, other words people look for it by, and (when the title alone
 *  is not what the card says) the word that picks its card out on that tab. */
export const SET_INDEX: [tab: string, title: string, words: string, find?: string][] = [
  ["dbm", "Database Management", "database records rows tables search delete update add remove expiry expire cloudflare d1 diy submissions tracking requests client projects sites members files settings enquiries customers orders payments reviews stock analytics"],
  ["pdefs", "Project defaults", "defaults every project email templates resend whatsapp sms privacy policy terms of use cookie consent wording india international payment upi razorpay gateway shipping returns refunds cancellation shop policies form consent spam footer credit powered by gst invoice tax checkout abandoned cart"],
  ["ai", "AI engine", "ai openai gemini groq openrouter cloudflare api key model translate write provider chatgpt"],
  ["ai", "AI for DIY Studio", "diy ai writes text reads pdf engine"],
  ["ai", "Pictures drawn by AI", "diy draw logo banner images picture style unsplash photos"],
  ["general", "WhatsApp", "meta messages otp business phone"],
  ["social", "Instagram photos", "instagram token social wall handle meta feed posts"],
  ["social", "Sign in with Google", "google login client id oauth", "Google"],
  ["general", "SMS", "text messages codes otp"],
  ["general", "Header links", "menu navigation top links"],
  ["design", "DIY Studio page", "diy design yourself show hide themes page submissions", "DIY Studio"],
  ["general", "Dashboard numbers", "stats counts projects published"],
  ["general", "Account and sign-in", "login password username sign out session device token", "Sign"],
  ["customize", "Studio name & logo", "brand colours colors layout glass classic soft sharp neumorphism spatial dark light icon animation", "Studio name"],
  ["pdefs", "“Powered by” badge", "badge footer credit studio"],
  ["pdefs", "Additional pages", "studio pages public about terms privacy"],
  ["login", "Sign-in email", "email template code mail"],
  ["login", "Sign in with a PIN", "pin code digits login"],
  ["login", "Who can sign in to this Studio", "owners members team people access"],
  ["customize", "Picaffectz Explorer", "helper assistant search ctrl k", "Explorer"],
  ["pdefs", "Site Studio Menu", "admin menu site admin menu sections rename order headings"],
  ["hostings", "Hosting accounts", "github netlify cloudflare token publishing pages"],
  ["hostings", "Sites and hosting accounts", "database domain worker sites d1 update"],
  ["design", "DIY Studio: its own web address", "diy domain address", "web address"],
  ["design", "DIY Studio: questions", "diy questions wording hide ask", "Questions"],
  ["design", "DIY Studio: page look", "diy chat colours colors bubbles shape header top bar buttons accent fonts logo name light dark theme preset claymorphism spatial glassmorphism neumorphism notebook stationery montessori tactile blocks flat crayon formal", "Page look"],
  ["design", "DIY Studio: background and text", "diy background picture video slideshow animated pattern text colour", "Background and text"],
  ["design", "DIY Studio: notice bar", "diy notice strip message preview", "Notice bar"],
  ["design", "DIY Studio: themes", "diy themes shown preview tick", "Themes ·"],
  ["design", "DIY Studio: layout, style and interactions", "diy layout style interactions effects", "Layout, style"],
  ["design", "DIY Studio: colours", "diy colours colors palette brand", "Colours"],
  ["themes", "Theme gallery: its own web address", "themes domain address gallery", "web address"],
  ["themes", "Theme gallery: what it says", "themes title heading text words", "What it says"],
  ["themes", "Theme gallery: what it shows", "themes types limit filter how many", "What it shows"],
  ["update", "Update everything", "update all one press studio database sites live code worker latest", "Update everything"],
  ["update", "Studio updates", "update version push live sites database worker latest", "update"],
  ["migration", "Move the Studio", "migration migrate move github cloudflare supabase files where runs", "Studio"],
  ["map", "Studio map", "map diagram depends dependency uses what breaks connections picture", "Studio map"],
  ["flows", "Website flows", "flow journey steps order condition purchase checkout account enquiry booking drag drop store restaurant events", "The steps"],
  ["history", "What changed", "history changes undo revert restore back in time who when log", "What changed"],
  ["history", "Go back in time", "restore settings earlier date undo all", "Go back in time"],
  ["help", "Guided tours", "help tour guide walkthrough how"],
];
/** Finds a setting. While something is typed it lists the matching sections from every tab (press one to go there), and on the
 *  open tab it puts away the cards that don't mention the words. */
export function SettingsFind({ tab, tabs }: { tab: string; tabs: [string, string][] }) {
  const [q, setQ] = useState(""), [note, setNote] = useState(""), jump = useRef(false);
  const label = (k: string) => tabs.find((t) => t[0] === k)?.[1] || "";
  useEffect(() => {
    const cards = () => [...document.querySelectorAll<HTMLElement>("[data-settings-body] .card")].filter((c) => !c.parentElement?.closest(".card") && !c.classList.contains("sticky"));
    const clear = () => cards().forEach((c) => c.removeAttribute("data-find-hide"));
    const w = q.toLowerCase().split(/\s+/).filter(Boolean);
    const apply = () => {
      // (Overview is tiles, not settings: nothing is put away there)
      const all = cards(); if (!w.length || tab === "overview" || tab === "all" || tab === "map" || tab === "flows") { clear(); setNote(""); return; }
      const on = all.filter((c) => w.every((x) => (c.textContent || "").toLowerCase().includes(x)));
      // nothing on this tab mentions it: the tab is left whole (the list above says where it is)
      all.forEach((c) => c.toggleAttribute("data-find-hide", !!on.length && !on.includes(c)));
      setNote(on.length ? `Showing ${on.length} of ${all.length} sections on this tab.` : all.length ? "Not on this tab." : "");
      if (jump.current && on.length) { jump.current = false; on.forEach((c) => { (c as any).__fold?.(false); if (c instanceof HTMLDetailsElement) c.open = true; }); on[0].scrollIntoView({ block: "start", behavior: "smooth" }); }
    };
    // the tab's cards can arrive a moment after the tab opens
    const t = [0, 250, 900].map((ms) => setTimeout(apply, ms));
    // ...and a card that is drawn again later is put away again
    let later = 0; const body = document.querySelector("[data-settings-body]"), mo = new MutationObserver(() => { clearTimeout(later); later = window.setTimeout(apply, 120); });
    if (body && w.length) mo.observe(body, { childList: true, subtree: true });
    return () => { t.forEach(clearTimeout); clearTimeout(later); mo.disconnect(); clear(); };
  }, [q, tab]);
  const go = (t: string, find: string) => { jump.current = true; setQ(find); setOpen(false); if (t !== tab) location.hash = setHref(t); };
  // "All settings" (and anything else) can ask for a setting to be opened the same way.
  useEffect(() => { const on = (e: Event) => { const d = (e as CustomEvent).detail; if (d?.tab) go(d.tab, d.find || ""); }; addEventListener("settings:find", on); return () => removeEventListener("settings:find", on); }); // eslint-disable-line react-hooks/exhaustive-deps
  // The find box itself: a panel over the page, opened by its button or the "/" key. Typed words list the matching settings
  // (from every section) and sections; nothing typed lists every section, so it is also the quickest way around.
  const [open, setOpen] = useState(false), [typed, setTyped] = useState(""), [at, setAt] = useState(0);
  useEffect(() => {
    const on = (e: KeyboardEvent) => { const el = e.target as HTMLElement | null; if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)))) return; e.preventDefault(); setTyped(""); setAt(0); setOpen(true); };
    addEventListener("keydown", on); return () => removeEventListener("keydown", on);
  }, []);
  const tw = typed.toLowerCase().split(/\s+/).filter(Boolean);
  type Hit = { key: string; tab: string; title: string; sub: string; run: () => void };
  const setHits: Hit[] = !tw.length ? [] : SET_INDEX.filter(([t, title, extra]) => label(t) && tw.every((w) => `${title} ${extra} ${label(t)}`.toLowerCase().includes(w)))
    // a setting named by the words comes before one that only mentions them
    .sort((a, b) => +tw.every((w) => b[1].toLowerCase().includes(w)) - +tw.every((w) => a[1].toLowerCase().includes(w))).slice(0, 7).map(([t, title, , find]) => ({ key: "s:" + t + title, tab: t, title, sub: label(t) + (t === tab ? " · this section" : ""), run: () => go(t, find || title) }));
  const secHits: Hit[] = tabs.filter(([k, l]) => !tw.length || tw.every((w) => l.toLowerCase().includes(w))).map(([k, l]) => ({ key: "t:" + k, tab: k, title: l, sub: k === tab ? "You are here" : "Open this section", run: () => { setQ(""); setOpen(false); location.hash = setHref(k); } }));
  const list = [...setHits, ...secHits], cur = Math.min(at, Math.max(0, list.length - 1));
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setAt((cur + 1) % Math.max(1, list.length)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAt((cur - 1 + list.length) % Math.max(1, list.length)); }
    else if (e.key === "Enter" && list[cur]) { e.preventDefault(); list[cur].run(); }
  };
  const Rows = ({ rows, from }: { rows: Hit[]; from: number }) => <>{rows.map((h, i) => <li key={h.key} role="option" aria-selected={from + i === cur} ref={from + i === cur ? (el) => el?.scrollIntoView({ block: "nearest" }) : undefined} onMouseMove={() => { if (cur !== from + i) setAt(from + i); }} onClick={h.run}
    className={`flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 ${from + i === cur ? "bg-brand-500/20 ring-1 ring-inset ring-brand-400/50" : ""}`}>
    <SetChip k={h.tab} size={30} /><span className="min-w-0 flex-1"><b className="block truncate text-[14px] text-ink-100">{h.title}</b><span className="block truncate text-[12px] text-ink-400">{h.sub}</span></span>
    {from + i === cur && <kbd className="hidden rounded border border-ink-600 px-1.5 py-0.5 font-mono text-[10.5px] text-ink-300 sm:block">Enter</kbd>}</li>)}</>;
  return (
    <div className="flex flex-col gap-1.5" data-settings-find>
      <button type="button" className="input flex items-center gap-2 py-2 text-left text-sm text-ink-400 hover:border-ink-500" aria-haspopup="dialog" aria-keyshortcuts="/" onClick={() => { setTyped(""); setAt(0); setOpen(true); }}>
        <svg aria-hidden width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4" /></svg>
        <span className="flex-1">Find a setting</span><kbd className="hidden rounded border border-ink-600 px-1.5 font-mono text-[11px] lg:block">/</kbd></button>
      {q && tab !== "overview" && tab !== "all" && tab !== "map" && tab !== "flows" && <div className="flex flex-col gap-1 rounded-xl border border-brand-400/40 bg-brand-500/10 px-2.5 py-2">
        <span className="flex items-center gap-2 text-[12.5px] text-ink-100"><span className="min-w-0 flex-1 truncate">Showing “{q}”</span><button type="button" className="shrink-0 font-semibold underline" onClick={() => setQ("")}>Show all</button></span>
        <span className="hint" role="status">{note}</span></div>}
      {open && <div className="fixed inset-0 z-[70] flex items-start justify-center bg-ink-950/60 p-3 backdrop-blur-md sm:p-6 sm:pt-[12vh]" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
        <div role="dialog" aria-modal="true" aria-label="Find a setting" className="flex max-h-[80vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-ink-600 bg-ink-900/95 shadow-2xl" onKeyDown={onKey}>
          <div className="flex items-center gap-3 border-b border-ink-700 px-4 py-3.5">
            <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-ink-400"><path d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4" /></svg>
            <input autoFocus type="text" inputMode="search" autoComplete="off" role="combobox" aria-expanded="true" aria-controls="set-find-list" aria-label="Find a setting" className="min-w-0 flex-1 bg-transparent text-lg text-ink-100 outline-none placeholder:text-ink-500" placeholder="A setting, or a section" value={typed} onChange={(e) => { setTyped(e.target.value); setAt(0); }} />
            <button type="button" className="rounded border border-ink-600 px-1.5 py-0.5 font-mono text-[10.5px] text-ink-300" onClick={() => setOpen(false)}>Esc</button>
          </div>
          <ul id="set-find-list" role="listbox" aria-label="Results" className="scroll-thin flex flex-col gap-0.5 overflow-y-auto p-2">
            {setHits.length > 0 && <li role="presentation" className="px-2.5 pb-1 pt-2 text-[11px] font-bold text-ink-400">Settings</li>}
            <Rows rows={setHits} from={0} />
            {secHits.length > 0 && <li role="presentation" className="px-2.5 pb-1 pt-2 text-[11px] font-bold text-ink-400">{tw.length ? "Sections" : "Jump to a section"}</li>}
            <Rows rows={secHits} from={setHits.length} />
            {!list.length && <li role="presentation" className="px-3 py-6 text-center text-sm text-ink-300">Nothing is listed under those words. Try one word, such as “logo” or “PIN”.</li>}
          </ul>
          <div className="hidden items-center gap-4 border-t border-ink-700 px-4 py-2.5 text-[11.5px] text-ink-400 sm:flex"><span>↑ ↓ to move</span><span>Enter to open</span><span className="ml-auto">{tw.length ? `${setHits.length} setting${setHits.length === 1 ? "" : "s"}, ${secHits.length} section${secHits.length === 1 ? "" : "s"}` : `${secHits.length} sections`}</span></div>
        </div>
      </div>}
    </div>
  );
}
function StudioHelp() {
  return (
    <section className="card flex flex-col gap-3 p-5" aria-label="Guided tours">
      <h3 className="text-[15px] font-extrabold">Guided tours</h3>
      <p className="text-sm text-ink-300">Pop-ups that point at the real buttons and move between screens for you. Press Next, or use the arrow keys; Escape stops.</p>
      <div className="flex flex-col gap-2">
        {GUIDES.map((g) => (
          <div key={g.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-ink-700 p-3">
            <div className="min-w-0 flex-1"><b className="block text-ink-100">{g.title}</b><span className="text-[13px] text-ink-400">{g.blurb} · {g.steps.length} steps</span></div>
            <button type="button" className="btn btn-pri btn-sm" onClick={() => guide.play(g.id)}>Start tour</button>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Settings → General → which numbers the dashboard shows at the top. */
function DashNumbersCard({ studio, index, onIndex }: { studio: Studio; index: StudioIndex; onIndex: (i: StudioIndex) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const chosen = index.dash?.stats?.length ? index.dash.stats : DASH_DEFAULT;
  const toggle = async (key: string) => {
    const next = chosen.includes(key) ? chosen.filter((k) => k !== key) : [...chosen, key];
    if (!next.length) return toast("Keep at least one number, or they all hide.", "bad");
    setBusy(true);
    try { onIndex(await studio.updateIndex((i) => { i.dash = { ...i.dash, stats: DASH_STATS.map((d) => d.key).filter((k) => next.includes(k)) }; }, "Choose the dashboard's numbers")); }
    catch (e) { toast(explain(e), "bad"); }
    setBusy(false);
  };
  return (
    <section className="card flex flex-col gap-3 p-5" aria-label="Dashboard numbers">
      <h3 className="text-[15px] font-extrabold">Dashboard numbers</h3>
      <p className="text-sm text-ink-300">Tick the numbers to show at the top of the Projects page. Each shows today's count from your projects.</p>
      <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
        {DASH_STATS.map((d) => <label key={d.key} className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-brand-500" checked={chosen.includes(d.key)} disabled={busy} onChange={() => toggle(d.key)} /><span className="flex-1">{d.label}</span><span className="font-display text-base font-extrabold tabular-nums text-ink-200">{d.count(index.projects)}</span></label>)}
      </div>
    </section>
  );
}

/** Settings → AI → Photos for themes: the free Unsplash or Pexels key that gives every theme real photos for its business type. */
function ThemePhotosCard() {
  const where = useStudioWhere();
  return (
    <section className="card flex flex-col gap-3 p-5" aria-label="Photos for themes">
      <h3 className="text-[15px] font-extrabold">Photos for themes</h3>
      <p className="text-sm text-ink-300">Every theme shows real photos that suit the site's business, instead of drawn shapes. They come from Unsplash or Pexels with your own free key. The key stays in your database, encrypted, and is never sent to a browser. Each site keeps its photos, so the live site doesn't need the key.</p>
      <UnsplashForm where={where} />
    </section>
  );
}

/** Settings → Customize → Project / DIY view style: how the Projects page lists projects (DIY ones included). */
function ProjectViewCard({ studio, index, onIndex }: { studio: Studio; index: StudioIndex; onIndex: (i: StudioIndex) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const cur = index.dash?.view || "cards";
  const pick = async (v: ViewStyle) => {
    if (v === cur) return; setBusy(true);
    try { onIndex(await studio.updateIndex((i) => { i.dash = { ...i.dash, view: v }; }, "Choose the Projects page layout")); toast("Projects page layout saved"); }
    catch (e) { toast(explain(e), "bad"); }
    setBusy(false);
  };
  return (
    <section className="card flex flex-col gap-3 p-5" aria-label="Project and DIY view style">
      <h3 className="text-[15px] font-extrabold">Project / DIY view style</h3>
      <p className="text-sm text-ink-300">How the Projects page lists your projects, DIY websites included. Every device signed in to this Studio uses the same style.</p>
      <label className="flex flex-col gap-1.5"><span className="label">Layout</span>
        <select className="input" value={cur} disabled={busy} onChange={(e) => pick(e.target.value as ViewStyle)}>
          <option value="cards">Current card layout</option>
          <option value="bento">Bento layout</option>
          <option value="table">Pro table layout (dense, sortable)</option>
        </select>
      </label>
      <p className="text-[12.5px] leading-relaxed text-ink-400">{cur === "table" ? "A tab for All and for each website type: up to 20 rows a page on All and 10 on each type, with pages to move through the rest. A coloured edge marks DIY websites (blue) and Studio projects (turquoise)." : cur === "bento" ? "Each website type gets a bento grid: the most recently edited project large, the next ones as smaller tiles." : "The cards as they are today: the three most recent of each type, with View all."}</p>
    </section>
  );
}

/** Settings → the Studio's own name and logo (saved in studio.json, so every device shows them). */
/** A small three-stripe swatch per Studio layout: its background, its card and its accent. */
const LAYOUT_SWATCH: Record<string, string[]> = { classic: ["#0b0f17", "#18202d", "#5b7cff"], glass: ["#1b2340", "#3a4a7a", "#a5b4fc"], soft: ["#131a25", "#222c3b", "#7c8cff"], sharp: ["#0b0f17", "#2e3a4c", "#5b7cff"], neu: ["#1a2230", "#222c3b", "#8b9bff"], spatial: ["#101626", "#2a3554", "#c4b5fd"], obsidian: ["#070a0f", "#1e293b", "#a5d8ff"], midnight: ["#09090b", "#1c1c21", "#fafafa"], aurora: ["#7c3aed", "#3b82f6", "#14b8a6"], paper: ["#f6f3ec", "#fffdf8", "#16140f"], clay: ["#1d2535", "#2a3547", "#9aa8ff"], brutal: ["#111111", "#facc15", "#ffffff"] };
/** Settings → Customize → Studio layout → Background: the layout's own, one colour, a gradient of two at an angle, or a
 *  picture (made smaller and dimmed so text stays readable). */
function BgPicker({ bg, onChange }: { bg?: StudioBg; onChange: (b: StudioBg | undefined) => void }) {
  const toast = useToast();
  const t = bg?.t || "none", c1 = bg?.c1 || "#1e293b", c2 = bg?.c2 || "#6d28d9", a = bg?.a ?? 135, dim = bg?.dim ?? 30;
  const set = (p: Partial<StudioBg>) => onChange({ t: (bg?.t || "solid") as StudioBg["t"], ...(bg || {}), ...p });
  const pickImg = async (f?: File) => {
    if (!f) return; if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) return toast("Please choose a JPG, PNG or WebP picture.", "bad");
    try { onChange({ ...(bg || {}), t: "image", img: await fitImage(f, 1920), dim }); } catch (e: any) { toast(e?.message || "Couldn't read that picture.", "bad"); }
  };
  const TABS: [string, string][] = [["none", "Layout's own"], ["solid", "Solid colour"], ["gradient", "Gradient"], ["image", "Picture"]];
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-ink-700 p-3">
      <span className="label">Background</span>
      <div className="grid grid-cols-2 gap-1 rounded-lg border border-ink-600 p-1 sm:grid-cols-4" role="radiogroup" aria-label="Studio background">
        {TABS.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={t === k} onClick={() => k === "none" ? onChange(undefined) : onChange({ ...(bg || {}), t: k as StudioBg["t"], c1, ...(k === "gradient" ? { c2, a } : {}), ...(k === "image" ? { dim } : {}) })}
          className={`btn btn-sm justify-center border-0 ${t === k ? "bg-ink-700" : "bg-transparent"}`}>{l}</button>)}
      </div>
      {t !== "none" && <div className="flex flex-wrap items-center gap-4">
        <span aria-hidden className="h-16 w-28 flex-none rounded-lg border border-white/15" style={{ background: bgCss(bg) || (t === "image" ? "repeating-linear-gradient(45deg,#1a2030 0 8px,#151a26 8px 16px)" : c1) }} />
        {(t === "solid" || t === "gradient") && <label className="flex items-center gap-2 text-[13px]">{t === "gradient" ? "From" : "Colour"}<input type="color" className="h-9 w-12 cursor-pointer rounded border border-ink-600 bg-transparent" value={c1} onChange={(e) => set({ c1: e.target.value })} /></label>}
        {t === "gradient" && <>
          <label className="flex items-center gap-2 text-[13px]">To<input type="color" className="h-9 w-12 cursor-pointer rounded border border-ink-600 bg-transparent" value={c2} onChange={(e) => set({ c2: e.target.value })} /></label>
          <label className="flex min-w-[12rem] flex-1 items-center gap-2 text-[13px]">Angle<input type="range" min={0} max={360} step={15} className="flex-1" value={a} onChange={(e) => set({ a: +e.target.value })} /><span className="w-10 text-right tabular-nums text-ink-400">{a}°</span></label>
        </>}
        {t === "image" && <>
          <label className="btn btn-sm relative cursor-pointer">{bg?.img ? "Replace picture" : "Upload picture"}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; pickImg(f); }} /></label>
          <label className="flex min-w-[12rem] flex-1 items-center gap-2 text-[13px]">Darken<input type="range" min={0} max={80} step={5} className="flex-1" value={dim} onChange={(e) => set({ dim: +e.target.value })} /><span className="w-10 text-right tabular-nums text-ink-400">{dim}%</span></label>
        </>}
      </div>}
      <span className="hint">{t === "none" ? "The chosen layout paints its own background." : t === "image" ? "A wide picture works best (it's made 1920px wide). Darken it so the Studio's text stays easy to read." : "Shown behind every Studio screen, on every device you sign in on."} Shown live here; Save to keep it.</span>
    </div>
  );
}

/** A picture made at most `px` wide, as a JPEG data URL (for the Studio's background). */
function fitImage(file: Blob, px: number): Promise<string> {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => { const s = Math.min(1, px / im.width), c = document.createElement("canvas"); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.82)); };
    im.onerror = () => { URL.revokeObjectURL(url); no(new Error("That file isn't a picture this browser can read.")); };
    im.src = url;
  });
}

// Ready-made colour schemes for the Studio. Each is one accent colour; the buttons, links and backgrounds follow it.
export function BrandCard({ studio, onIndex }: { studio: Studio; onIndex: (i: StudioIndex) => void }) {
  const toast = useToast();
  const b = useBrand();
  const [name, setName] = useState(b.name);
  const [logo, setLogo] = useState<string | null>(null); // null: unchanged, "": remove
  const [busy, setBusy] = useState(false);
  const shown = logo === null ? b.logo : logo;
  // The Studio's colours: the standard ones, the logo's main colour (read here), a ready-made scheme or any colour.
  // Whichever is chosen is saved as one colour with the name, so every device gets it.
  const [pick, setPick] = useState<string>(() => !b.tint ? "standard" : SCHEMES.find((x) => x.hex.toLowerCase() === b.tint!.toLowerCase())?.id || "logo");
  const [custom, setCustom] = useState(b.tint || "#4A67F0");
  const [accent, setAccent] = useState<string | null | undefined>(undefined); // undefined: reading
  useEffect(() => { let on = true; setAccent(undefined); (shown ? accentFromImage(shown) : Promise.resolve(null)).then((a) => { if (on) setAccent(a); }); return () => { on = false; }; }, [shown]);
  // A saved colour that is neither a scheme nor this logo's colour was picked by hand.
  useEffect(() => { if (pick === "logo" && logo === null && b.tint && accent !== undefined && (accent || "").toLowerCase() !== b.tint.toLowerCase()) setPick("custom"); }, [accent]); // eslint-disable-line react-hooks/exhaustive-deps
  const chosen = pick === "standard" ? "" : pick === "logo" ? (shown && accent) || "" : pick === "custom" ? custom : SCHEMES.find((x) => x.id === pick)?.hex || "";
  const tint = chosen, waiting = pick === "logo" && !!shown && accent === undefined;
  const [mode, setMode] = useState<"dark" | "light">(b.mode === "light" ? "light" : "dark");
  const pal = chosen ? tintPalette(chosen, mode) : null;
  const [anim, setAnim] = useState(b.anim || "");
  const [layout, setLayout] = useState(b.layout || "classic");
  // The Studio's own background: the layout's (none), one colour, a gradient or a picture. Shown live; Save keeps it.
  const [bg, setBgS] = useState<StudioBg | undefined>(b.bg), bgShown = useRef(b.bg);
  const setBg = (n: StudioBg | undefined) => { setBgS(n); setBrand({ bg: n }); };
  useEffect(() => () => { setBrand({ bg: bgShown.current }); }, []); // leaving without saving: the saved one again
  const same = tint.toLowerCase() === (b.tint || "").toLowerCase() && mode === (b.mode || "dark") && anim === (b.anim || "") && (layout === "classic" ? "" : layout) === (b.layout || "") && JSON.stringify(bg || null) === JSON.stringify(bgShown.current || null);
  // The look studio: colours and Dark / Light are shown live too (the layout and background already were), on this whole
  // screen and on the sample beside the controls. Nothing is kept until Save; leaving puts the saved look back (above).
  const live = useRef(false), [saved, setSaved] = useState(false), [narrow, setNarrow] = useState(false);
  const applyLive = () => { setBrand({ bg }); if (layout === "classic") delete document.documentElement.dataset.layout; else document.documentElement.dataset.layout = layout; applyTint(chosen || null, LAYOUT_MODE[layout] || mode); };
  useEffect(() => {
    if (waiting) return;
    if (saved) { setBrand({ bg: bgShown.current }); return; } // "Saved look" is held: the Studio as it was last saved
    if (!same || live.current) { applyLive(); live.current = !same; }
  }, [chosen, mode, layout, bg, waiting, saved]); // eslint-disable-line react-hooks/exhaustive-deps
  // choosing something while the saved look is held goes back to showing the choices
  useEffect(() => { setSaved(false); }, [chosen, mode, layout, bg, anim]);
  const dirty = !(name.trim() === b.name && logo === null && same);
  const discard = () => { setName(b.name); setLogo(null); setMode(b.mode === "light" ? "light" : "dark"); setAnim(b.anim || ""); setLayout(b.layout || "classic"); setPick(!b.tint ? "standard" : SCHEMES.find((x) => x.hex.toLowerCase() === b.tint!.toLowerCase())?.id || "custom"); setCustom(b.tint || "#4A67F0"); setBgS(bgShown.current); setSaved(false); live.current = true; };
  const save = async () => {
    setBusy(true);
    try {
      const i = await studio.saveBrand(name.trim() || DEFAULT_NAME, logo, tint, mode, anim, layout === "classic" ? "" : layout, bg || null);
      bgShown.current = bg;
      onIndex(i);
      setBrand({ name: name.trim() || DEFAULT_NAME, logo: shown, v: i.brand?.v, tint, mode, anim, layout: layout === "classic" ? "" : layout, bg });
      setLogo(null);
      toast(tint ? `Saved. The Studio now wears ${pick === "logo" ? "the logo's colours" : "the new colours"}${mode === "light" ? " in light mode" : ""} on every device you sign in on.` : "Saved. Every device you sign in on shows the new name and logo.");
    } catch (e) { toast(explain(e), "bad"); }
    setBusy(false);
  };
  return (
    <section className="card set-wide flex flex-col gap-4 p-5">
      <h3 className="text-[15px] font-extrabold">Studio name & logo</h3>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] xl:items-start">
      <div className="flex min-w-0 flex-col gap-4">
      <Field label="Studio name" htmlFor="b-name" hint="Shown in the header, the browser tab, the sign-in screen and the shareable theme gallery."><input id="b-name" className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></Field>
      <div className="flex flex-wrap items-center gap-3">
        <div className="grid h-16 w-16 place-items-center rounded-xl border border-ink-600 bg-ink-950"><span data-logo-anim={anim || undefined} className="grid h-full w-full place-items-center overflow-hidden rounded-xl">{shown ? <img src={shown} alt="Studio logo" className="h-full w-full object-cover" /> : <Logo size={10} />}</span></div>
        <label className="btn btn-sm relative cursor-pointer">Upload logo / icon<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { setLogo(await shrinkImage(f)); } catch (x) { toast(explain(x), "bad"); } }} /></label>
        {shown && <button type="button" className="btn btn-sm" onClick={() => setLogo("")}>Remove</button>}
        <span className="hint">A square image works best. It's also the browser-tab icon.</span>
      </div>
      <div className="flex flex-col gap-1.5"><span className="label">Studio look</span>
        <div className="flex self-start rounded-lg border border-ink-600" role="radiogroup" aria-label="Studio look">
          {([["dark", "Dark"], ["light", "Light"]] as const).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={mode === k} onClick={() => setMode(k)} className={`btn btn-sm border-0 ${mode === k ? "bg-ink-700" : "bg-transparent"}`}>{l}</button>)}
        </div>
        <span className="hint">Works with any of the colours below.</span>
      </div>
      <div className="flex flex-col gap-2" role="radiogroup" aria-label="Studio layout">
        <span className="label">Studio layout</span>
        <div className="grid gap-2 sm:grid-cols-2">
          {UI_LAYOUTS.map(([k, l, d]) => <button key={k} type="button" role="radio" aria-checked={layout === k} onClick={() => { setLayout(k); if (k === "classic") delete document.documentElement.dataset.layout; else document.documentElement.dataset.layout = k; applyTint(chosen || null, LAYOUT_MODE[k] || mode); }} className={`flex items-start gap-3 rounded-xl border p-3 text-left ${layout === k ? "border-brand-400 bg-ink-700" : "border-ink-600 hover:bg-ink-800"}`}>
            <span aria-hidden className="mt-0.5 flex h-9 w-9 flex-none overflow-hidden rounded-lg border border-white/15">{(LAYOUT_SWATCH[k] || LAYOUT_SWATCH.classic).map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}</span>
            <span className="min-w-0"><b className="flex items-center gap-2 text-sm">{l}{LAYOUT_MODE[k] && <span className="chip px-1.5 py-0 text-[10.5px]">{LAYOUT_MODE[k] === "dark" ? "Always dark" : "Always light"}</span>}</b><span className="hint">{d}</span></span>
          </button>)}
        </div>
        <span className="hint">Changes how every Studio screen looks, on every device you sign in on. Shown live here; Save to keep it.</span>
      </div>
      <BgPicker bg={bg} onChange={setBg} />
      <div className="flex flex-col gap-3 rounded-xl border border-ink-700 p-3" role="radiogroup" aria-label="Studio colours">
        <span className="label">Studio colours</span>
        <div className="flex flex-wrap gap-2">
          <button type="button" role="radio" aria-checked={pick === "standard"} onClick={() => setPick("standard")} className={`btn btn-sm ${pick === "standard" ? "border-brand-400 bg-ink-700" : ""}`}>Standard</button>
          <button type="button" role="radio" aria-checked={pick === "logo"} disabled={!shown} title={shown ? "" : "Upload a logo first"} onClick={() => setPick("logo")} className={`btn btn-sm ${pick === "logo" ? "border-brand-400 bg-ink-700" : ""}`}>From the logo</button>
          <label className={`btn btn-sm relative cursor-pointer ${pick === "custom" ? "border-brand-400 bg-ink-700" : ""}`}><span aria-hidden className="h-4 w-4 rounded border border-white/20" style={{ background: custom }} />Your own colour<input type="color" className="sr-only" aria-label="Your own colour" value={custom} onChange={(e) => { setCustom(e.target.value); setPick("custom"); }} onClick={() => setPick("custom")} /></label>
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Colour schemes">
          {SCHEMES.map((x) => <button key={x.id} type="button" role="radio" aria-checked={pick === x.id} aria-label={x.name} title={x.name} onClick={() => setPick(x.id)} className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[13px] ${pick === x.id ? "border-brand-400 bg-ink-700 text-ink-100" : "border-ink-600 text-ink-300 hover:bg-ink-800"}`}><i aria-hidden className="h-4 w-4 rounded-full border border-white/20" style={{ background: tintPalette(x.hex, mode)["brand-500"] }} />{x.name}</button>)}
        </div>
        {pick === "logo" && !shown ? <p className="hint">Upload a logo first. Its main colour becomes the Studio's accent, and the background leans toward it.</p>
          : waiting ? <p className="hint">Reading the logo's colours…</p>
          : pick === "logo" && !accent ? <p className="text-[13px] text-amber-200">This logo is black, white or grey, so there's no colour to take from it. Choose a scheme or your own colour instead.</p>
          : pick === "standard" || !pal ? <p className="hint">{same ? "The Studio's standard colours are in use." : "Save to go back to the Studio's standard colours."}</p>
          : <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-300" aria-label="Colour preview">
              <span>{pick === "logo" ? "From this logo:" : "Preview:"}</span>
              {["brand-600", "brand-500", "brand-400", "brand-300", "ink-800", "ink-950"].map((k) => <span key={k} title={pal[k]} className="h-6 w-6 rounded-md border border-white/15" style={{ background: pal[k] }} />)}
              <span className="rounded-lg px-3 py-1.5 text-[13px] font-bold text-white" style={{ background: pal["brand-500"] }}>Button</span>
              <span className="hint">{same ? "In use." : "Save to use it on every device."}</span>
            </div>}
      </div>
      <Field label="Logo animation" htmlFor="b-anim" hint="A quiet movement on the Studio's logo in the header and on the sign-in screen. The little preview above shows it. Still for anyone who asks their device for less motion."><select id="b-anim" className="input" value={anim} onChange={(e) => setAnim(e.target.value)}>{LOGO_ANIMS.map(([k, l]) => <option key={k || "none"} value={k}>{l}</option>)}</select></Field>
      <button type="button" className="btn btn-pri self-start xl:hidden" disabled={busy || waiting || !dirty} onClick={save}>{busy ? "Saving…" : "Save name & look"}</button>
      </div>
      <aside className="flex min-w-0 flex-col gap-3 rounded-2xl border border-ink-700 p-3 xl:sticky xl:top-6" aria-label="Live preview">
        <div className="flex flex-wrap items-center gap-2">
          <b className="text-[13px] text-ink-100">Live preview</b>
          <div className="ml-auto flex rounded-lg border border-ink-600" role="radiogroup" aria-label="Preview width">{([[false, "Laptop"], [true, "Phone"]] as const).map(([k, l]) => <button key={l} type="button" role="radio" aria-checked={narrow === k} onClick={() => setNarrow(k)} className={`btn btn-sm border-0 ${narrow === k ? "bg-ink-700" : "bg-transparent"}`}>{l}</button>)}</div>
          <button type="button" className={`btn btn-sm ${saved ? "border-brand-400 bg-ink-700" : ""}`} aria-pressed={saved} disabled={same} title={same ? "Nothing has been changed yet" : "Switch between the look you are choosing and the one in use"} onClick={() => setSaved((v) => !v)}>{saved ? "Showing the saved look" : "Compare with saved"}</button>
        </div>
        <LookSample name={saved ? b.name : name.trim() || DEFAULT_NAME} logo={saved ? b.logo : shown} anim={saved ? b.anim || "" : anim} narrow={narrow} />
        <p className="hint">These are real Studio parts, drawn with the look {saved ? "in use now" : "you are choosing"}. The rest of this screen wears it too.</p>
        <div className="flex flex-wrap items-center gap-2 border-t border-ink-700 pt-3">
          <span className="min-w-0 flex-1 text-[13px] text-ink-300" role="status">{busy ? "Saving…" : dirty ? "Not saved yet. Leaving this page puts the saved look back." : "This is the look in use."}</span>
          <button type="button" className="btn btn-sm" disabled={busy || !dirty} onClick={discard}>Discard</button>
          <button type="button" className="btn btn-pri btn-sm" disabled={busy || waiting || !dirty} onClick={save}>{busy ? "Saving…" : "Save name & look"}</button>
        </div>
      </aside>
      </div>
    </section>
  );
}

/** A sample of real Studio parts (a header, numbers, a card with a field, buttons, a switch), so a look can be judged
 *  without leaving Customize. It uses the Studio's own classes, so it wears whatever look is applied to the page. */
function LookSample({ name, logo, anim, narrow }: { name: string; logo: string; anim: string; narrow: boolean }) {
  const [on, setOn] = useState(true);
  return (
    <div className={`mx-auto flex w-full flex-col gap-3 overflow-hidden rounded-2xl border border-ink-700 bg-ink-950/40 p-3 transition-[max-width] duration-300 ${narrow ? "max-w-[22rem]" : "max-w-none"}`} data-look-sample>
      <div className="card flex items-center gap-2.5 px-3 py-2">
        <span data-logo-anim={anim || undefined} className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-lg border border-ink-600 bg-ink-950">{logo ? <img src={logo} alt="" className="h-full w-full object-cover" /> : <Logo size={5} />}</span>
        <b className="min-w-0 flex-1 truncate text-[14px] text-ink-100">{name}</b>
        <span className="chip hidden sm:inline-flex">Projects</span><span className="chip border-brand-400/60 text-brand-200">Settings</span>
      </div>
      <div className={`grid gap-2 ${narrow ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4"}`}>
        {[["Projects", "18"], ["Published", "14"], ["Enquiries", "27"], ["Visits, 7 days", "3.2k"]].map(([l, v]) => <div key={l} className="card flex flex-col px-3 py-2.5"><span className="text-[11.5px] text-ink-400">{l}</span><b className="font-display text-2xl font-extrabold text-ink-100">{v}</b></div>)}
      </div>
      <div className={`grid gap-2 ${narrow ? "" : "sm:grid-cols-[1.4fr_1fr]"}`}>
        <div className="card flex flex-col gap-2.5 p-3.5">
          <b className="text-[14px] text-ink-100">A card with a field</b>
          <label className="flex flex-col gap-1.5"><span className="label">Website name</span><input className="input" readOnly value="Website name" aria-label="Sample field" /></label>
          <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-pri btn-sm">Main button</button><button type="button" className="btn btn-sm">Other button</button></div>
        </div>
        <div className="card flex flex-col gap-2.5 p-3.5">
          <b className="text-[14px] text-ink-100">Small parts</b>
          <Toggle id="look-sample-t" label="A switch" checked={on} onChange={setOn} />
          <div className="flex flex-wrap gap-1.5"><span className="chip">A chip</span><span className="chip border-emerald-400/50 text-emerald-200">Published</span></div>
          <a className="text-[13px] font-semibold text-brand-300 underline" href="#/settings/customize" onClick={(e) => e.preventDefault()}>A link</a>
          <span className="hint">Small grey help text.</span>
        </div>
      </div>
    </div>
  );
}

/** Settings → the "Powered by" badge every site shows: one look for all sites. Each project only shows or hides it. */
function BadgeCard({ studio, saved, onIndex }: { studio: Studio; saved?: BadgeCfg; onIndex: (i: StudioIndex) => void }) {
  const toast = useToast();
  const start = cleanBadge(saved || BADGE_DEFAULT);
  const [b, setB] = useState<BadgeCfg>(start);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(cleanBadge(b)) !== JSON.stringify(start);
  const set = (o: Partial<BadgeCfg>) => setB((x) => ({ ...x, ...o }));
  const save = async () => {
    if (b.url && !/^https?:\/\//i.test(b.url)) return toast("The link must start with https://", "bad");
    setBusy(true);
    try { onIndex(await studio.saveBadge(b)); toast("Saved. Publish a site or use Settings → Updates → Push Studio updates to live sites to show it there."); }
    catch (e) { toast(explain(e), "bad"); }
    setBusy(false);
  };
  return (
    <section className="card flex flex-col gap-4 p-5" aria-label="Powered by badge">
      <h3 className="text-[15px] font-extrabold">“Powered by” badge</h3>
      <p className="text-sm text-ink-300">The small link in the bottom-right corner of every site. Set its look once here; show or hide it per site in each project under <b className="text-ink-100">Admin page → “Powered by” badge</b>.</p>
      <div className="grid place-items-end rounded-xl border border-ink-700 bg-[repeating-linear-gradient(45deg,#1a2030_0_10px,#151a26_10px_20px)] p-4" aria-label="Badge preview"><BadgePreview b={resolveBadge(b)} /></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Text" htmlFor="bd-text"><input id="bd-text" className="input" maxLength={60} value={b.text} onChange={(e) => set({ text: e.target.value })} placeholder={BADGE_DEFAULT.text} /></Field>
        <Field label="Link" htmlFor="bd-url" hint="Leave empty to open this Studio's own Themes page. Opens in a new tab."><input id="bd-url" className="input" value={b.url} onChange={(e) => set({ url: e.target.value.trim() })} placeholder={studioLook().url} /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:gap-x-8">
        <div className="flex flex-col gap-1.5"><span className="label">Size</span>
          <div className={SEG} role="radiogroup" aria-label="Badge size">
            {([["s", "Small"], ["m", "Medium"], ["l", "Large"]] as const).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={b.size === k} onClick={() => set({ size: k })} className={seg(b.size === k)}>{l}</button>)}
          </div>
        </div>
        <div className="flex flex-col gap-1.5"><span className="label">Icon</span>
          <div className="flex flex-wrap items-center gap-2">
            <div className={SEG} role="radiogroup" aria-label="Badge icon">
              {([["mark", "Picaffectz mark"], ["custom", "My icon"], ["none", "No icon"]] as const).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={b.icon === k} disabled={k === "custom" && !b.iconData} title={k === "custom" && !b.iconData ? "Upload an icon first" : undefined} onClick={() => set({ icon: k })} className={seg(b.icon === k)}>{l}</button>)}
            </div>
            <label className="btn btn-sm relative h-9 cursor-pointer">{b.iconData ? "Replace icon" : "Upload icon"}<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { set({ iconData: await shrinkImage(f, 64), icon: "custom" }); } catch (x) { toast(explain(x), "bad"); } }} /></label>
          </div>
          <span className="hint">A square image works best; it's shrunk to a small icon.</span>
        </div>
      </div>
      <div className="flex flex-col gap-1.5"><span className="label">Colours</span>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <label className="flex h-9 items-center gap-2 text-sm"><input type="checkbox" checked={!b.bg} onChange={(e) => set(e.target.checked ? { bg: "", fg: "" } : { bg: resolveBadge(b).bg, fg: resolveBadge(b).fg })} />Use the Studio's colour</label>
          <label className={`flex items-center gap-2 ${!b.bg ? "opacity-50" : ""}`}><input type="color" aria-label="Badge background colour" disabled={!b.bg} className="h-9 w-12 cursor-pointer rounded border border-ink-600 bg-transparent disabled:cursor-not-allowed" value={resolveBadge(b).bg} onChange={(e) => set({ bg: e.target.value.toUpperCase(), fg: b.fg || resolveBadge({ ...b, bg: e.target.value }).fg })} /><span className="flex flex-col leading-tight"><span className="text-[12px] font-semibold text-ink-300">Background</span><code className="font-mono text-xs text-ink-400">{resolveBadge(b).bg}</code></span></label>
          <label className={`flex items-center gap-2 ${!b.bg ? "opacity-50" : ""}`}><input type="color" aria-label="Badge text colour" disabled={!b.bg} className="h-9 w-12 cursor-pointer rounded border border-ink-600 bg-transparent disabled:cursor-not-allowed" value={resolveBadge(b).fg} onChange={(e) => set({ fg: e.target.value.toUpperCase() })} /><span className="flex flex-col leading-tight"><span className="text-[12px] font-semibold text-ink-300">Text colour</span><code className="font-mono text-xs text-ink-400">{resolveBadge(b).fg}</code></span></label>
        </div>
        {!b.bg && <span className="hint">Untick to choose your own colours.</span>}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-pri" disabled={busy || !dirty} onClick={save}>{busy ? "Saving…" : "Save badge"}</button>
        <button type="button" className="btn" disabled={busy} onClick={() => setB({ ...BADGE_DEFAULT })}>Reset to default</button>
      </div>
    </section>
  );
}

/** A row of choices where the chosen one stands out clearly, in light and dark (Size, Icon). */
const SEG = "inline-flex h-9 self-start items-center gap-0.5 rounded-lg border border-ink-600 p-0.5";
const seg = (on: boolean) => `h-full rounded-md px-3 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${on ? "bg-brand-500 text-white shadow-sm" : "text-ink-300 hover:bg-ink-800"}`;

/** The badge as sites draw it (fx.js), for the Settings preview. */
function BadgePreview({ b }: { b: BadgeCfg }) {
  const z = ({ s: [10, 4, 9, 11], m: [11, 5, 11, 14], l: [13, 7, 14, 18] } as const)[b.size];
  return (
    <span className="inline-flex items-center rounded-full border border-white/15 font-semibold shadow-lg" style={{ background: b.bg, color: b.fg, fontSize: z[0], padding: `${z[1]}px ${z[2] + 2}px ${z[1]}px ${z[2]}px`, gap: Math.round(z[3] / 2), lineHeight: 1.25, fontFamily: "system-ui,-apple-system,'Segoe UI',Roboto,sans-serif" }}>
      {b.icon === "mark" && <span className="inline-grid flex-none place-items-center rounded-[3px] bg-white" style={{ width: z[3], height: z[3] }} aria-hidden><img src={MARK_URI} alt="" style={{ height: Math.round(z[3] * 0.8), width: "auto" }} /></span>}
      {b.icon === "custom" && b.iconData && <img src={b.iconData} alt="" className="block rounded-[3px] object-cover" style={{ width: z[3], height: z[3] }} />}
      {b.text || BADGE_DEFAULT.text}
    </span>
  );
}
