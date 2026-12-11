import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { partOff } from "../lib/projdefaults";
import { useEqualButtons } from "../lib/equalButtons";
import { BusyOverlay, ProjectMark } from "../ui/BusyOverlay";
import { setSiteDrawDb } from "../lib/designapi";
import { catRoots } from "../editor/locate";
import { HelpPanel } from "../editor/HelpPanel";
import { TourHost, tourPref, tourSections, type TourStep } from "../ui/Tour";
import { brand } from "../lib/brand";
import { accentFromImage, applyTint, isHex } from "../lib/tint";
import { CfAccount, CfGate } from "./CfGate";
import { CfRepo, cfCall, cfSession, dbGitHub } from "../lib/cfdb";
import { applyPrefs, cleanPrefs, mergePrefs, prefSync, type SyncedPrefs } from "../lib/prefs";
import { cleanMenu, siteMenu } from "../lib/menus";
import { EnquiriesPanel, enquiriesCfg } from "./EnquiriesPanel";
import { CustomerPanel } from "./CustomerPanel";
import { ClientDocsPanel } from "./ClientDocsPanel";
import { SiteConnections } from "../pages/Connections";
import { InventoryPanel } from "./InventoryPanel";
import { RecoveryPanel } from "./RecoveryPanel";
import { ReviewsPanel } from "./ReviewsPanel";
import { PeoplePanel } from "./PeoplePanel";
import { WarrantyPanel } from "./WarrantyPanel";
import { SiteAnalytics } from "../pages/AnalyticsPage";
import { GOTO_EVENT } from "../editor/Editor";
import { TEMPLATES } from "../schema";
import { device, session as sess, watchIdle, type Session } from "../lib/auth";
import { GitHubRepo, explain, ghRoute, jsonB64, bytesB64, type Repo } from "../lib/repo";
import { SupabaseRepo, assetBase, cfAssetBase, type CfSiteCfg, type SbCfg } from "../lib/supa";
import { SbGate, SbAccount, sbSignOut } from "./SbGate";
import { blobToBytes, clone, safeFileName, textToB64 } from "../lib/util";
import { adminFile, adminHeaders } from "../schema/common";
import { feedFiles } from "../lib/feeds";
import { pagesViaDb } from "../lib/pages";
import { bakeHead, headChanged, pageLabel, siteBase } from "../lib/head";
import { AT_HOME, Editor, HOME_EVENT, SECTIONS_EVENT } from "../editor/Editor";
import { AdminHome } from "./AdminHome";
import { changedPaths, nameChanges } from "../editor/changes";
import { PALETTE_KEYS, openPalette, type Command } from "../editor/CommandPalette";
import { Preview } from "../editor/Preview";
import { BackupPanel } from "../editor/BackupPanel";
import { AccountPanel, Gate } from "../ui/gate";
import { DiyPill, Logo, PreLoader, SkelEditor, useConfirm, useToast } from "../ui/kit";

/** Where this admin page keeps its sign-in on this device: one per site, as several sites can share an address
 *  (github.io/<site-a>/ and github.io/<site-b>/), and one site's saved GitHub token must not open another's. */
const NS = (() => { try { const dir = location.pathname.replace(/[^/]*$/, ""); return dir === "/" ? "site-cms" : "site-cms:" + dir; } catch { return "site-cms"; } })();
/** host: set when the site is hosted outside GitHub, with its content in Supabase. */
type SiteInfo = { menu?: unknown; template: string; name: string; /** Made from a DIY Studio submission (DIY_0001): shows the "DIY" pill. */ diy?: string; version?: number; admin?: string; worker?: string; files?: string[]; exportedAt?: string; generator?: string; host?: { kind: "supabase"; url: string; key: string; site: string } | { kind: "cloudflare"; api: string; site: string }; /** A GitHub Pages site whose admin page signs in by email through the Studio's database, which saves to the repository. */ signin?: { api: string; site: string; owner: string; repo: string; branch: string } };
/** Saved-but-not-published edits live here. The live site never reads this file. */
const DRAFT = "cms/draft.json";
/** This CMS page's own file name: from cms/site.json, else the address it was opened at. */
/** A site on Cloudflare moves its own admin page: the files it was published with are read back from the live site
 *  and deployed again under the new name, through the database's kept Cloudflare token (Publish from any device).
 *  Returns the new address. */
async function moveHostedAdmin(cf: CfSiteCfg, info: SiteInfo, oldAdmin: string, newAdmin: string, content: any, step: (s: string) => void): Promise<string> {
  if (!info.worker || !info.files?.length) throw new Error("The new admin page address is saved. It takes effect after the site is next published from Site Studio (sites published before this update don't list their files yet).");
  const pages = await pagesViaDb(cf.api, "site:" + cf.site);
  if (!pages) throw new Error("The new admin page address is saved. To move the page from here, turn on Publish from any device in Site Studio (Settings → Accounts). Or publish the site from Site Studio.");
  const base = new URL("./", location.href);
  const files: { path: string; data: Uint8Array }[] = [];
  let n = 0;
  for (const p of info.files) {
    if (p === "cms/site.json" || (p === "admin.html" && oldAdmin !== p)) continue;   // the page that once forwarded from /admin is not kept
    if (++n % 10 === 0) step(`Moving the admin page: reading the site (${n} of ${info.files.length})`);
    if (p === "content.json") { files.push({ path: p, data: new TextEncoder().encode(JSON.stringify(content, null, 2)) }); continue; }
    if (p === "_headers") { files.push({ path: p, data: new TextEncoder().encode(adminHeaders(newAdmin)) }); continue; }   // not served, so made again
    const r = await fetch(new URL(p, base).href, { cache: "no-store" });
    if (!r.ok) throw new Error(`Couldn't read ${p} from the live site (${r.status}). The new address is saved; publish the site from Site Studio to apply it.`);
    files.push({ path: p === oldAdmin ? newAdmin : p, data: new Uint8Array(await r.arrayBuffer()) });
  }
  if (!files.some((f) => f.path === newAdmin)) throw new Error(`Couldn't find ${oldAdmin} on the live site. Publish the site from Site Studio to apply the new address.`);
  const list = info.files.filter((p) => p !== "admin.html" || oldAdmin === p).map((p) => (p === oldAdmin ? newAdmin : p));
  files.push({ path: "cms/site.json", data: new TextEncoder().encode(JSON.stringify({ ...info, admin: newAdmin, files: list }, null, 2)) });
  step("Moving the admin page: publishing");
  await pages.deploy(info.worker, files, `Move the admin page to ${newAdmin}`);
  await new CfRepo(cf.api, "site:" + cf.site).putFile("cms/site.json", bytesB64(files[files.length - 1].data), "Site info").catch(() => {});
  return new URL(newAdmin, base).href;
}

/** The browser tab of the admin page: "<Company> | Control Panel" and the site's own logo as its icon (else its
 *  initials on the theme colour), read from the site's published content. */
function useAdminTab(info: SiteInfo | null) {
  useEffect(() => {
    if (!info) return;
    let on = true;
    const h = info.host, cfBase = h?.kind === "cloudflare" ? h.api.replace(/\/+$/, "") + "/p/" + encodeURIComponent(h.site) + "/" : "";
    const title = (name: string) => { document.title = `${name.replace(/\s+/g, " ").trim() || "Site"} | Control Panel`; };
    const icon = (href: string, type?: string) => {
      let l = document.querySelector<HTMLLinkElement>("link[rel=icon]"); if (!l) { l = document.createElement("link"); l.rel = "icon"; document.head.appendChild(l); }
      if (type) l.type = type; else l.removeAttribute("type"); l.href = href;
    };
    title(info.name || "");
    (cfBase ? fetch(cfBase + "content.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : Promise.reject())).catch(() => fetch("content.json", { cache: "no-store" }).then((r) => r.json())) : fetch("content.json", { cache: "no-store" }).then((r) => r.json()))
      .then((c: any) => {
        if (!on || !c || typeof c !== "object") return;
        const B = c.brand || {}, name = String(B.name || B.logoText || c.profile?.name || info.name || "");
        title(name);
        const img = B.icon || B.logo, path = String(img?.path || ""), url = String(img?.url || "");
        const src = path ? (cfBase && /^assets\/uploads\//.test(path) ? cfBase + path.split("/").map(encodeURIComponent).join("/") : path) : /^(https?:|data:image\/)/i.test(url) ? url : "";
        if (src) return icon(src);
        const col = /^#[0-9a-f]{3,8}$/i.test(String(c.theme?.c1 || c.theme?.accent || "")) ? String(c.theme.c1 || c.theme.accent) : "#3b5bdb";
        const ini = name.split(/\s+/).map((w) => w[0] || "").join("").slice(0, 2).toUpperCase() || "•";
        icon("data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${col}"/><text x="32" y="34" dominant-baseline="middle" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="${ini.length > 1 ? 26 : 34}" fill="#fff">${ini.replace(/[<&>]/g, "")}</text></svg>`), "image/svg+xml");
      }).catch(() => {});
    return () => { on = false; };
  }, [info]);
}

function currentAdmin(info: SiteInfo): string {
  if (info.admin) return info.admin;
  const here = decodeURIComponent(location.pathname.split("/").pop() || "");
  return /^[a-z0-9-]+(\.html)?$/i.test(here) && here ? (here.endsWith(".html") ? here : here + ".html") : "studio.html";
}

import { markSiteAdmin } from "../lib/ai";
// This bundle is a site's own admin page: engines kept for the Studio are offered here only where the Studio allowed them.
markSiteAdmin();

/** The quick tour shown after signing in (it can be turned off, and played again, in Settings → Help). */
const TOUR_INTRO: TourStep[] = [
  { title: "Welcome to your site's admin", text: "A look around: where things are, how to change them, then every section of the menu in a line or two, and how to put your changes on the site. Skip any time." },
  { sel: '[data-tour="home-page"]', home: true, later: true, title: "Home", text: "You start here: the lines visitors read first (change them right here), the sections you use most, and a short list of what your site still lacks." },
  { sel: 'nav[aria-label="Go to"]', title: "Getting around", text: "Home brings you back here. Site shows your website: tap anything on it to change it. Sections lists every part of the admin. Find searches all of it." },
  { sel: '[data-tour="home"]', title: "Back to Home", text: "This button brings you back here from anywhere." },
  { sel: 'nav[aria-label="Content categories"]', title: "The menu", text: "Every part of your site is a section in this list. Pick one and its settings open in the middle." },
  { sel: "#menu-search", title: "Looking for something?", text: "Type a word, like “phone”, “logo” or “hours”, and the menu shows where that setting is." },
  { sel: '[data-tour="find"]', title: "Find anything, from anywhere", text: `Press ${PALETTE_KEYS} (or this button) and type: it finds any setting, any section, and actions like Save or View site.` },
  { sel: '[data-tour="form"]', first: true, later: true, title: "Change things here", text: "Edit the words, photos and choices of the section you picked. Everything is open: nothing to unfold. Nothing goes live yet: you only change a draft of the site." },
  { sel: '[data-tour="preview"]', later: true, title: "Your site, as you type", text: "Your site shows your changes straight away. Click (or tap) anything on it to open its setting. On a phone, the settings rise from the bottom: pull them up for more room, press Done to put them away." },
  { sel: '[data-tour="editmode"]', later: true, title: "Edit or Browse", text: "Edit: a click on the site opens that setting. Browse: the site works as it does for visitors, so you can follow its links and menus." },
];
const TOUR_OUTRO: TourStep[] = [
  { sel: '[data-tour="save"]', title: "Save a draft", text: "Keeps your work safely without changing the live site, so you can carry on later or on another device." },
  { sel: '[data-tour="publish"]', title: "Save & publish", text: "Makes your changes live. Visitors see them in about a minute." },
  { sel: '[data-tour="view"]', title: "View your site", text: "Opens the live site in a new tab, so you can check what visitors see." },
  { title: "That's it", text: "You can play this tour again, or turn it off, in Settings → Help." },
];
export function SiteAdmin() {
  const toast = useToast();
  const [info, setInfo] = useState<SiteInfo | null>(null);
  const [infoErr, setInfoErr] = useState("");
  const [session, setSession] = useState<Session | null>(() => sess.load(NS));
  const [sbIn, setSbIn] = useState(false);

  useEffect(() => {
    fetch("cms/site.json", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j: SiteInfo) => (TEMPLATES[j.template] ? setInfo(j) : setInfoErr(`This Picaffectz Web Studio doesn't know the "${j.template}" template.`)))
      .catch(() => setInfoErr("cms/site.json is missing, so the Picaffectz Web Studio can't tell which template this site uses. Re-export the site from Site Studio."));
  }, []);

  useAdminTab(info);
  useEffect(() => {
    if (!sbIn || !info?.host) return;
    const h = info.host;
    return watchIdle(NS, () => { (h.kind === "cloudflare" ? Promise.resolve(cfSession.clear(h.api)) : sbSignOut(h)).finally(() => setSbIn(false)); toast("Signed out after 30 minutes without activity"); });
  }, [sbIn]);
  const [tokenWay, setTokenWay] = useState(false);
  useEffect(() => {
    if (!sbIn || !info?.signin || info.host) return;
    const api = info.signin.api;
    return watchIdle(NS, () => { cfSession.clear(api); setSbIn(false); toast("Signed out after 30 minutes without activity"); });
  }, [sbIn]);
  useEffect(() => {
    if (!session) return;
    return watchIdle(NS, () => { sess.clear(NS); setSession(null); toast("Signed out after 30 minutes without activity"); });
  }, [session]);

  if (infoErr) return <div className="grid min-h-screen place-items-center px-4"><div className="card max-w-md p-6"><h1 className="text-lg font-extrabold">Picaffectz Web Studio can't start</h1><p className="mt-2 text-sm text-ink-300">{infoErr}</p></div></div>;
  // (before sign-in: a plain loader, not the editor's outlines)
  if (!info) return <PreLoader label="Opening your site's studio" />;
  if (info.host?.kind === "cloudflare") {
    const cf: CfSiteCfg = { api: info.host.api, site: info.host.site };
    if (!sbIn) return <CfGate cf={cf} brand={`${info.name} · Picaffectz Web Studio`} onIn={() => setSbIn(true)} />;
    return <CfWorkspace info={info} onInfo={setInfo} cf={cf} onSignOut={() => setSbIn(false)} />;
  }
  if (info.host?.kind === "supabase") {
    const sb: SbCfg = { url: info.host.url, key: info.host.key, site: info.host.site };
    if (!sbIn) return <SbGate sb={sb} brand={`${info.name} · Picaffectz Web Studio`} onIn={() => setSbIn(true)} />;
    return <HostedWorkspace info={info} onInfo={setInfo} sb={sb} onSignOut={() => setSbIn(false)} />;
  }
  // A GitHub Pages site set up for email sign-in: an email and a code on any device, and the Studio's database saves to the repository.
  // A device that already has its own GitHub login keeps using it; "Use a GitHub token instead" is always there.
  const si = info.signin && typeof info.signin.api === "string" && !info.host ? info.signin : null;
  if (si && !session && !tokenWay && !device.load(NS)) {
    const cf: CfSiteCfg = { api: si.api, site: si.site };
    if (!sbIn) return <CfGate cf={cf} brand={`${info.name} · Picaffectz Web Studio`} onIn={() => setSbIn(true)} footer={<button type="button" className="self-start text-[12.5px] text-ink-400 underline hover:text-ink-100" onClick={() => setTokenWay(true)}>Use a GitHub token instead</button>} />;
    return <MailGitHubWorkspace info={info} onInfo={setInfo} si={si} onSignOut={() => setSbIn(false)} />;
  }
  if (!session) {
    return <Gate ns={NS} brand={`${info.name} · Picaffectz Web Studio`} repoNoun="website's repository"
      tokenHint="A fine-grained token for this website's repository only, with Contents: Read and write."
      onAuthed={setSession}
      footer={<a href="./" className="text-sm text-ink-400 hover:text-ink-100">← Back to the website</a>} />;
  }
  // With email sign-in set up, signing out of a GitHub token goes back to the email sign-in (the token stays only if remembered again).
  const signOut = () => { sess.clear(NS); if (si) device.clear(NS); setSession(null); setTokenWay(false); };
  return <GitHubWorkspace info={info} onInfo={setInfo} session={session} onSession={setSession} onSignOut={signOut} onForget={() => { device.clear(NS); sess.clear(NS); setSession(null); }} />;
}

function GitHubWorkspace({ info, onInfo, session, onSession, onSignOut, onForget }: { info: SiteInfo; onInfo: (i: SiteInfo) => void; session: Session; onSession: (s: Session) => void; onSignOut: () => void; onForget: () => void }) {
  const repo = useMemo(() => new GitHubRepo(session.cfg, session.token), [session]);
  return <Workspace info={info} onInfo={onInfo} repo={repo} onSignOut={onSignOut} ghToken={session.token}
    account={<AccountPanel ns={NS} session={session} onUpdated={onSession} onSignOut={onSignOut} onForget={onForget} />} />;
}

/** A GitHub Pages site, signed in by email: the content is in the repository as always; every change goes through the Studio's database, which holds the GitHub token. */
function MailGitHubWorkspace({ info, onInfo, si, onSignOut }: { info: SiteInfo; onInfo: (i: SiteInfo) => void; si: NonNullable<SiteInfo["signin"]>; onSignOut: () => void }) {
  const cf: CfSiteCfg = { api: si.api, site: si.site };
  useEffect(() => { setSiteDrawDb(cf); return () => setSiteDrawDb(null); }, [si.api, si.site]);
  const repo = useMemo(() => { ghRoute.via = dbGitHub(si.api, "site:" + si.site); return new GitHubRepo({ owner: si.owner, repo: si.repo, branch: si.branch }, ""); }, [si.api, si.site, si.owner, si.repo, si.branch]);
  return <Workspace info={info} onInfo={onInfo} repo={repo} people={cf} onSignOut={() => { cfSession.clear(si.api); onSignOut(); }}
    account={<CfAccount cf={cf} onSignOut={onSignOut} />} />;
}

function HostedWorkspace({ info, onInfo, sb, onSignOut }: { info: SiteInfo; onInfo: (i: SiteInfo) => void; sb: SbCfg; onSignOut: () => void }) {
  const repo = useMemo(() => new SupabaseRepo(sb), [sb.url, sb.key, sb.site]);
  return <Workspace info={info} onInfo={onInfo} repo={repo} hosted={sb} onSignOut={() => { sbSignOut(sb).finally(onSignOut); }}
    account={<SbAccount sb={sb} onSignOut={onSignOut} />} />;
}

function CfWorkspace({ info, onInfo, cf, onSignOut }: { info: SiteInfo; onInfo: (i: SiteInfo) => void; cf: CfSiteCfg; onSignOut: () => void }) {
  // Pictures from a few words are drawn through this database, with the settings of the Studio that keeps the site.
  useEffect(() => { setSiteDrawDb(cf); return () => setSiteDrawDb(null); }, [cf.api, cf.site]);
  const repo = useMemo(() => new CfRepo(cf.api, "site:" + cf.site), [cf.api, cf.site]);
  // This site's own choices (tour, click-to-edit, menu layout...) are kept in its database (owners), so they follow its people to any device.
  useEffect(() => {
    let on = true, known: SyncedPrefs = {}; const q = `/set?scope=${encodeURIComponent("site:" + cf.site)}`;
    cfCall<any>(cf.api, q).then((s) => { try { known = cleanPrefs(JSON.parse(s?.prefs?.json || "{}")); } catch { /* none yet */ } if (on) applyPrefs(known); }).catch(() => { /* only an owner can read it */ });
    prefSync.attach(async (patch) => { known = cleanPrefs(mergePrefs(known, patch)); await cfCall(cf.api, q, { method: "POST", body: JSON.stringify({ name: "prefs", value: { json: JSON.stringify(known) } }) }); });
    return () => { on = false; prefSync.attach(null); };
  }, [cf.api, cf.site]);
  return <Workspace info={info} onInfo={onInfo} repo={repo} hosted={cf} onSignOut={() => { cfSession.clear(cf.api); onSignOut(); }}
    account={<CfAccount cf={cf} onSignOut={onSignOut} />} />;
}

/** hosted: the site is on Cloudflare or Netlify with content and photos in Supabase or the Cloudflare database (pages change only when the Studio publishes). */
export function Workspace({ info, onInfo, repo, account, onSignOut, hosted, ghToken, people }: { info: SiteInfo; onInfo: (i: SiteInfo) => void; repo: Repo; account: React.ReactNode; onSignOut: () => void; hosted?: SbCfg | CfSiteCfg; ghToken?: string; /** A GitHub Pages site signed in by email: where its people and roles are kept. */ people?: CfSiteCfg }) {
  const barRef = useEqualButtons<HTMLDivElement>();
  const toast = useToast();
  const confirm = useConfirm();
  const tpl = TEMPLATES[info.template];
  /** saved: what's live (content.json). base: the last saved state, a draft or the live content. */
  const [saved, setSaved] = useState<any>(null);
  const [base, setBase] = useState<any>(null);
  const [draft, setDraft] = useState<any>(null);
  const [sha, setSha] = useState<string | null>(null);
  const [draftSha, setDraftSha] = useState<string | null>(null);
  const [draftAt, setDraftAt] = useState("");
  const [moved, setMoved] = useState("");
  const [err, setErr] = useState("");
  const [v, setV] = useState(0);
  const [savedV, setSavedV] = useState(0);
  const [saving, setSaving] = useState(false);
  const [pane, setPane] = useState<"edit" | "preview">("edit");
  // Click-to-edit from the preview: on small screens, switch to the editor to show the field.
  useEffect(() => { const on = () => setPane("edit"); addEventListener(GOTO_EVENT, on); return () => removeEventListener(GOTO_EVENT, on); }, []);
  // On a phone the site fills the screen and the form is a sheet that rises from the bottom (half the height first, the
  // whole height when pulled up): tap the site, or pick a section, and it opens. Home and Analytics use the whole screen.
  const [phone, setPhone] = useState(() => matchMedia("(max-width:767px)").matches);
  useEffect(() => { const m = matchMedia("(max-width:767px)"), on = () => setPhone(m.matches); m.addEventListener("change", on); return () => m.removeEventListener("change", on); }, []);
  const [sheet, setSheet] = useState<"closed" | "half" | "full">("closed"), quiet = useRef(0), pull = useRef<number | null>(null), [more, setMore] = useState(false);
  // (a tap on the site opens the sheet even when its section is already the open one)
  useEffect(() => { const on = () => { if (Date.now() > quiet.current) setSheet((s) => (s === "closed" ? "half" : s)); }; addEventListener(GOTO_EVENT, on); return () => removeEventListener(GOTO_EVENT, on); }, []);
  const onCat = useCallback((id: string, settings?: boolean, pan?: boolean) => { setCat(id); if (settings !== undefined) setSetts(settings); if (pan !== undefined) setPanel(pan); if (id !== AT_HOME && id !== "analytics" && Date.now() > quiet.current) setSheet((s) => (s === "closed" ? "half" : s)); }, []);
  const [assets, setAssets] = useState<Record<string, string>>({});
  const [cat, setCat] = useState(AT_HOME); // the admin opens on Home (see AdminHome)
  // Analytics needs the whole width: the preview steps aside while it is open.
  // Site-wide settings (Settings, Legal, Advanced configuration, Title & metadata) open as one page, the preview put away
  // until it is asked for (Show preview, for this visit).
  // Panels of records and setup (orders, enquiries, customers, reviews, connections…) always use the whole width: there
  // is nothing on the site to look at beside them.
  const [setts, setSetts] = useState(false), [settsPv, setSettsPv] = useState(false), [panel, setPanel] = useState(false);
  const wide = cat === "analytics" || cat === AT_HOME || panel || (setts && !settsPv);
  // The preview can be put away on large screens (remembered on this device); the editor then uses the whole width.
  const [pvOff, setPvOff] = useState(() => { try { return localStorage.getItem("site-admin-pv-off") === "1"; } catch { return false; } });
  const togglePv = () => setPvOff((o) => { try { localStorage.setItem("site-admin-pv-off", o ? "0" : "1"); } catch { /* private mode */ } return !o; });

  const load = useCallback(async () => {
    setErr("");
    try {
      const f = await repo.getJSON("content.json");
      if (!f) throw new Error("content.json wasn't found in the repository.");
      const d = await repo.getJSON<{ savedAt?: string; content?: any }>(DRAFT).catch(() => null);
      const dc = d?.data?.content && typeof d.data.content === "object" ? d.data.content : null;
      setSaved(f.data);
      setBase(clone(dc || f.data));
      setDraft(clone(dc || f.data));
      setSha(f.sha);
      setDraftSha(dc ? d!.sha : null);
      setDraftAt(dc ? d!.data.savedAt || "" : "");
      setV(0);
      setSavedV(0);
    } catch (e) {
      setErr(explain(e));
    }
  }, [repo]);
  useEffect(() => { load(); }, [load]);

  const dirty = v !== savedV;
  useEffect(() => {
    const on = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    addEventListener("beforeunload", on);
    return () => removeEventListener("beforeunload", on);
  }, [dirty]);

  const bump = useCallback(() => setV((n) => n + 1), []);
  const upload = useCallback(async (file: File) => {
    const path = `assets/uploads/${Date.now()}-${safeFileName(file.name)}`;
    await repo.putFile(path, bytesB64(await blobToBytes(file)), `Upload ${file.name}`);
    setAssets((m) => ({ ...m, [path]: URL.createObjectURL(file) }));
    return { path };
  }, [repo]);
  const photoBase = hosted ? ("api" in hosted ? cfAssetBase(hosted) : assetBase(hosted)) : "";
  // "Colour this site's admin page from its logo" (Admin page → Admin page colours): follows the draft, so it shows at once.
  const tintOn = !!draft?.cms?.tint, tintLogo = tintOn ? draft?.brand?.icon || draft?.brand?.logo : null;
  const tintSrc = tintLogo?.path ? assets[tintLogo.path] || (photoBase && String(tintLogo.path).startsWith("assets/uploads/") ? photoBase + String(tintLogo.path).split("/").map(encodeURIComponent).join("/") : tintLogo.path) : /^(https:|data:image\/)/i.test(String(tintLogo?.url || "")) ? String(tintLogo.url) : "";
  const tintFallback = String([draft?.theme?.c1, draft?.theme?.accent].find(isHex) || "");
  const tintColor = isHex(draft?.cms?.tintColor) ? String(draft.cms.tintColor) : "", tintMode = draft?.cms?.tintMode === "light" || draft?.cms?.tintMode === "dark" ? (draft.cms.tintMode as "light" | "dark") : "";
  useEffect(() => {
    // Off: the Studio's own look (its colour and dark or light), not the bare standard one.
    const base = brand();
    if (!tintOn) { applyTint(base.tint || null, base.mode); return; }
    const mode = tintMode || (base.mode === "light" ? "light" : "dark");
    if (tintColor) { applyTint(tintColor, mode); return; }
    let on = true;
    // Until the logo is read, the site's accent (or the Studio's colour) in the chosen look: no flash of another look.
    applyTint(tintFallback || base.tint || null, mode);
    (tintSrc ? accentFromImage(tintSrc) : Promise.resolve(null)).then((a) => { if (on) applyTint(a || tintFallback || base.tint || null, mode); });
    return () => { on = false; };
  }, [tintOn, tintSrc, tintFallback, tintColor, tintMode]);
  useEffect(() => () => { const base = brand(); applyTint(base.tint || null, base.mode); }, []);
  const img = useCallback((val: any) => (val?.path ? assets[val.path] || (photoBase && val.path.startsWith("assets/uploads/") ? photoBase + val.path.split("/").map(encodeURIComponent).join("/") : val.path) : ""), [assets, photoBase]);

  const conflict = async (e: any, path: string, setter: (x: string | null) => void) => {
    if (e?.status === 409 || e?.status === 422) {
      const f = await repo.getJSON(path).catch(() => null);
      setter(f ? f.sha : null);
      toast(`This changed ${hosted ? "on the site" : "on GitHub"} since you opened it (maybe from another device). Press the button again to replace it with your version.`, "bad");
    } else toast("Couldn't save: " + explain(e), "bad");
  };

  /** Save: keeps the edits in the repository as a draft. The live site doesn't change. */
  // Ctrl+S (⌘S on a Mac) saves a draft, as in any editor, instead of the browser saving the page as a file.
  const draftRef = useRef<() => void>(() => {});
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "s") { e.preventDefault(); draftRef.current(); } };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, []);
  const saveDraft = async () => {
    setSaving(true);
    const at = v;
    try {
      const when = new Date().toISOString();
      const next = await repo.putFile(DRAFT, jsonB64({ savedAt: when, note: "Draft from the Picaffectz Web Studio. Not live until you press Save & publish.", content: draft }), "Save draft (not published)", draftSha);
      setDraftSha(next);
      setDraftAt(when);
      setBase(clone(draft));
      setSavedV(at);
      toast("Draft saved. The live site hasn't changed. Press Save & publish when it's ready.");
    } catch (e) {
      await conflict(e, DRAFT, setDraftSha);
    }
    setSaving(false);
  };

  draftRef.current = () => { if (dirty && !saving) saveDraft(); };
  /** Save & publish: writes content.json (the live site), clears the draft, and moves the CMS page if its name changed. */
  const save = async () => {
    setSaving(true);
    const at = v;
    const oldAdmin = currentAdmin(info);
    const newAdmin = adminFile(draft);
    // Titles, metadata and the background live in each page's <head> too (for search engines and link previews).
    const bake = headChanged(saved, draft);
    try {
      if (hosted) {
        // The pages are on Cloudflare or Netlify: content goes live from the database at once. Titles in the pages' <head> and the
        // CMS address change the next time the site is published from the Studio.
        const next = await repo.putFile("content.json", jsonB64(draft), "Update site content", sha);
        setSha(next);
        if (draftSha) await repo.pushFiles([], "Delete the Picaffectz Web Studio draft", [DRAFT]).catch(() => {});
        setSaved(clone(draft)); setBase(clone(draft)); setDraftSha(null); setDraftAt(""); setSavedV(at);
        let movedTo = "";
        if (oldAdmin !== newAdmin && "api" in hosted) {
          try { movedTo = await moveHostedAdmin(hosted, info, oldAdmin, newAdmin, draft, (s) => toast(s)); onInfo({ ...info, admin: newAdmin }); setMoved(new URL(newAdmin, location.href).href); }
          catch (e: any) { toast("Published. " + (e?.message || "Couldn't move the admin page."), "bad"); setSaving(false); return; }
        }
        toast(movedTo ? "Published, and the admin page moved: see the note at the top."
          : bake || oldAdmin !== newAdmin ? "Published. The new title, metadata or admin page address take effect after the site is next published from Site Studio."
          : "Published. Refresh the site to see it.");
        setSaving(false);
        return;
      }
      // A shop's or restaurant's product feeds (Google, Facebook, Instagram) are files beside the pages here: kept up to date with every save.
      const here = new URL("./", location.href).href, feedOut = feedFiles(tpl.id, draft, siteBase(draft, here) || here, siteBase(draft, here) || here);
      if (!draftSha && oldAdmin === newAdmin && !bake && !feedOut.length) {
        const next = await repo.putFile("content.json", jsonB64(draft), "Update site content", sha);
        setSha(next);
      } else {
        // One commit for everything. Check first that nobody published from elsewhere since this page loaded.
        const cur = await repo.getJSON("content.json");
        if (cur && sha && cur.sha !== sha) throw Object.assign(new Error("changed"), { status: 409 });
        const files = [{ path: "content.json", base64: jsonB64(draft) }, ...feedOut.map((f) => ({ path: f.path, base64: textToB64(f.text) }))];
        const remove = draftSha ? [DRAFT] : [];
        if (bake) {
          const base = new URL("./", location.href).href;
          const pages = (await repo.list("")).filter((f) => /^[a-z0-9-]+\.html$/.test(f) && f !== oldAdmin && f !== newAdmin && f !== "404.html");
          for (const f of pages) {
            const page = await repo.getText(f);
            if (page) files.push({ path: f, base64: textToB64(bakeHead(page.text, draft, { file: f, label: pageLabel(tpl.id, f, draft), base, bg: draft?.theme?.bg })) });
          }
        }
        if (oldAdmin !== newAdmin) {
          const page = await repo.getText(oldAdmin);
          if (!page) throw new Error(`Couldn't find ${oldAdmin} in the repository to move it. Change the admin page name back, or publish again from Site Studio.`);
          files.push({ path: newAdmin, base64: textToB64(page.text) });
          files.push({ path: "cms/site.json", base64: jsonB64({ ...info, admin: newAdmin }) });
          // The old page is removed: the admin page has one address only (nothing forwards from the old one).
          remove.push(oldAdmin);
        }
        await repo.pushFiles(files, oldAdmin !== newAdmin ? `Update site content; move the Picaffectz Web Studio to ${newAdmin}` : bake ? "Update site content, titles and metadata" : "Update site content", remove);
        const f = await repo.getJSON("content.json").catch(() => null);
        setSha(f ? f.sha : null);
        if (oldAdmin !== newAdmin) { onInfo({ ...info, admin: newAdmin }); setMoved(new URL(newAdmin, location.href).href); }
      }
      setSaved(clone(draft));
      setBase(clone(draft));
      setDraftSha(null);
      setDraftAt("");
      setSavedV(at);
      toast(oldAdmin !== newAdmin ? "Published. The editor's address has changed: see the note at the top." : "Published. The live site updates in about a minute.");
    } catch (e: any) {
      await conflict(e, "content.json", setSha);
    }
    setSaving(false);
  };

  /** Throws the saved draft away and goes back to what's live. */
  const dropDraft = async () => {
    if (!(await confirm("Delete the saved draft?", "The editor goes back to what's live on the site. The draft's changes are lost.", "Delete draft", true))) return;
    setSaving(true);
    try {
      await repo.pushFiles([], "Delete the Picaffectz Web Studio draft", [DRAFT]);
      setDraftSha(null);
      setDraftAt("");
      setBase(clone(saved));
      setDraft(clone(saved));
      setV(0);
      setSavedV(0);
      toast("Draft deleted. You're editing what's live.");
    } catch (e) {
      toast("Couldn't delete the draft: " + explain(e), "bad");
    }
    setSaving(false);
  };

  const extrasAll = useMemo(() => [
    // Analytics: this site's visits, what visitors did and what it led to, with reports to download (built-in, no cookies).
    { id: "analytics", label: "Analytics", group: "Insights", desc: tpl.id === "store" ? "Visits, time on the site, products seen and added to the cart, orders, revenue and conversion; with reports to download." : tpl.id === "restaurant" ? "Visits, dishes seen, orders, revenue, calls and WhatsApp; with reports to download." : tpl.id === "events" ? "Visits, registrations and where visitors come from; with reports to download." : tpl.id === "portfolio" ? "Who looks at your work, for how long, and who gets in touch; with reports to download." : "Visits, leads (enquiries, calls, WhatsApp), products viewed and where visitors come from; with reports to download.",
      render: () => <SiteAnalytics cf={(hosted && "api" in hosted ? hosted : people) || null} account={undefined} name={info.name} url={location.href.replace(/[?#].*$/, "").replace(/[^/]*$/, "")} kind={tpl.id} reports={!partOff(draft, "x-reports")} /> },
    ...(tpl.id === "business" || tpl.id === "restaurant" || tpl.id === "events" ? [
      { id: "enquiries", label: tpl.id === "events" ? "Registrations & messages" : "Enquiries", group: "Forms & records", desc: tpl.id === "events" ? "Every registration for the event (with its number, what was chosen and the total), and the messages sent through the contact form." : tpl.id === "restaurant" ? "Table-booking and event requests sent through your website's form." : "Messages sent through your website's enquiry form.", render: () => <EnquiriesPanel cfg={hosted && "api" in hosted ? null : enquiriesCfg(saved, hosted)} cf={hosted && "api" in hosted ? hosted : undefined} hosted={!!hosted} email={saved?.contact?.email} form={saved?.contact?.form} ghToken={ghToken} only="enquiries" /> },
    ] : []),
    ...(tpl.id !== "portfolio" ? [
      { id: "connections", label: tpl.id === "restaurant" ? "Restaurant backend" : tpl.id === "store" ? "Couriers, WhatsApp & SMS" : "WhatsApp & SMS", group: "Advanced configuration", desc: tpl.id === "restaurant" ? "What runs the Order now page behind the scenes, on your own Cloudflare database: Petpooja, and WhatsApp for alerts and codes. Payment gateway keys are under Payments." : "Optional: WhatsApp alerts when an enquiry or order arrives, and codes on WhatsApp or by SMS.", render: () => <SiteConnections cf={hosted && "api" in hosted ? hosted : null} template={tpl.id} cms={saved?.cms} root={draft} onChange={bump} site /> },
    ] : []),
    ...(tpl.id === "portfolio" ? [
      { id: "connections", label: "Email (Resend)", group: "Advanced configuration", desc: "Which Resend sends this site's sign-in codes and enquiry emails: the Studio's, or this site's own.", render: () => <SiteConnections cf={hosted && "api" in hosted ? hosted : null} template={tpl.id} cms={saved?.cms} root={draft} onChange={bump} site only="mail" /> },
    ] : []),
    ...((tpl.id === "restaurant" || tpl.id === "store") ? [
      { id: "purchased", label: "Purchased orders", group: "Selling", desc: "Every order placed on your website: what was bought, by whom, how it is paid, and where it has got to.", render: () => <EnquiriesPanel only="orders" cfg={hosted && "api" in hosted ? null : enquiriesCfg(saved, hosted)} cf={hosted && "api" in hosted ? hosted : undefined} hosted={!!hosted} email={saved?.contact?.email} form={saved?.contact?.form} ghToken={ghToken} /> },
    ] : []),
    ...((tpl.id === "restaurant" || tpl.id === "store") ? [
      { id: "inventory", label: "Inventory", group: "Forms & records", desc: tpl.id === "restaurant" ? "How many of each dish are left: orders take from it, and a dish sells out by itself." : "How many of each product are left: orders take from it, and a product sells out by itself.", render: () => <InventoryPanel cf={hosted && "api" in hosted ? hosted : undefined} kind={tpl.id === "restaurant" ? "restaurant" : "store"} on={!!saved?.inventory?.on} /> },
      { id: "recovery", label: "Abandoned carts", group: "Selling", desc: "Shoppers who typed their email at checkout and left: remind them, and see who came back.", render: () => <RecoveryPanel cf={hosted && "api" in hosted ? hosted : undefined} kind={tpl.id === "restaurant" ? "restaurant" : "store"} on={!!saved?.recovery?.on} /> },
      { id: "reviews", label: "Reviews", group: "Forms & records", desc: "What customers wrote about your " + (tpl.id === "restaurant" ? "dishes" : "products") + ": approve, hide, reply.", render: () => <ReviewsPanel cf={hosted && "api" in hosted ? hosted : undefined} kind={tpl.id === "restaurant" ? "restaurant" : "store"} on={!!saved?.reviews?.on} /> },
      { id: "customer-data", label: "Customer Data", group: "Forms & records", desc: "Everyone who has ordered: their details, orders, what they spent and their points.", render: () => <CustomerPanel cf={hosted && "api" in hosted ? hosted : undefined} currency={saved?.food?.currency || saved?.settings?.currency || "₹"} points={!!saved?.loyalty?.on} /> },
    ] : []),
    ...(tpl.id === "business" ? [
      { id: "client-docs", label: "Client area", group: "Forms & records", desc: "What each signed-in customer and you have shared: files, links and the comments on them.", render: () => <ClientDocsPanel cf={hosted && "api" in hosted ? hosted : undefined} on={!!draft?.account?.on && draft?.account?.docs?.on !== false} /> },
    ] : []),
    ...(tpl.id === "store" || tpl.id === "business" ? [
      { id: "warranty-records", label: "Warranty records", group: "Forms & records", desc: "Products' numbers, warranty and service status, for the site's warranty & status check.", render: () => <WarrantyPanel repo={repo} cfg={draft?.warranty} /> },
    ] : []),
    // A DIY "Self edit" website: its customer connects their own domain here.
    // (Your domain for a DIY customer is on their Track my web page.)
    ...((hosted && "api" in hosted) || people ? [{ id: "people", label: "Role Management", group: "Settings", desc: "Who can sign in to this admin page, each person's role, and what each role may do.", render: () => <PeoplePanel cf={(hosted && "api" in hosted ? hosted : people)!} /> }] : []),
    // A personal portfolio's backup and reset stay with the Studio.
    ...(tpl.id === "portfolio" ? [] : [{ id: "backup", label: "Backup & reset", group: "Settings", desc: "Copy, restore or reset the site's content.", render: () => <BackupPanel draft={draft} onReplace={(c) => { setDraft(clone(c)); bump(); }} loadDefaults={async () => clone(saved)} hosted={!!hosted} /> }]),
    { id: "help", label: "Help", group: "Settings", desc: "A quick tour of the admin, and how to turn it on or off.", render: () => <HelpPanel /> },
    { id: "account", label: "Account", group: "Settings", desc: "Your login on this device.", render: () => account },
  ], [draft, saved, account, tpl.id, hosted, ghToken, repo, people, info.name]);

  // Role Management: what this person's role may do on this site (a site on the Cloudflare database; otherwise everything, as before).
  const [sitePrivs, setSitePrivs] = useState<Record<string, boolean> | null>(null);
  const cfApi = hosted && "api" in hosted ? hosted.api : people?.api || "", cfSite = hosted && "api" in hosted ? hosted.site : people?.site || "";
  useEffect(() => { if (!cfApi) return; cfCall<any>(cfApi, "/roles?scope=" + encodeURIComponent("site:" + cfSite)).then((r) => { if (r?.ready && r.me?.role !== "owner" && r.me?.role !== "partner") setSitePrivs(r.me.privs); }).catch(() => { /* an older database: no roles */ }); }, [cfApi, cfSite]);
  const RECORDS = ["analytics", "enquiries", "purchased", "inventory", "recovery", "reviews", "customer-data", "warranty-records"];
  const extras = useMemo(() => !sitePrivs ? extrasAll : extrasAll.filter((x: any) => (sitePrivs.orders || !RECORDS.includes(x.id)) && (sitePrivs.settings || !["Settings", "Advanced configuration", "Advanced setup"].includes(x.group) || ["help", "account", "people"].includes(x.id))), [extrasAll, sitePrivs]);
  const mayEdit = !sitePrivs || !!sitePrivs.edit;

  // Search first (Ctrl+K): the admin's own actions, offered beside every section and setting.
  const cmdRef = useRef<Record<string, () => void>>({});
  const commands = useMemo<Command[]>(() => { const c = (id: string) => () => cmdRef.current[id]?.(); return [
    { id: "home", label: "Go to Home", hint: "Your words, your most-used sections and what's left to finish", run: c("home") },
    { id: "save", label: "Save a draft", hint: "Keeps your changes without changing the live site", keys: /Mac|iPhone|iPad/.test(navigator.platform || "") ? "⌘S" : "Ctrl S", run: c("save") },
    { id: "publish", label: "Save & publish", hint: "Makes your changes live", run: c("publish") },
    { id: "view", label: "View site", hint: "Opens the live site in a new tab", run: c("view") },
    { id: "preview", label: "Show or hide the preview", hint: "The live preview beside the editor", run: c("preview") },
    ...(partOff(draft, "x-maintenance") ? [] : [{ id: "maintenance", label: "Maintenance mode: switch on or off", hint: "Visitors see a maintenance page instead of the site, once published", run: c("maintenance") }]),
    { id: "tour", label: "Play the quick tour", hint: "A look around the admin", run: c("tour") },
  ]; },[draft ? partOff(draft, "x-maintenance") : false]);
  // The unsaved-changes bar names what changed: the content as it was when last clean (after the editor has filled in any
  // newer keys), compared with now.
  const clean = useRef<any>(null);
  useEffect(() => { if (!dirty && draft) clean.current = clone(draft); }, [dirty, savedV, draft]);
  const barOn = setts && wide && dirty && !phone;
  const changes = useMemo(() => { if (!barOn || !clean.current || !draft) return null; const c = nameChanges(tpl, draft, changedPaths(draft, clean.current)); return c.named.length + c.other ? c : null; }, [barOn, v]);
  if (err) return <div className="grid min-h-screen place-items-center px-4"><div className="card flex max-w-md flex-col gap-3 p-6"><h1 className="text-lg font-extrabold">Couldn't load the site's content</h1><p className="text-sm text-ink-300">{err}</p><div className="flex gap-2"><button className="btn btn-pri" onClick={load}>Try again</button><button className="btn" onClick={onSignOut}>Sign out</button></div></div></div>;
  if (!draft) return <SkelEditor note="Loading the content" />;

  cmdRef.current = {
    save: () => { if (dirty && !saving) saveDraft(); else toast(dirty ? "Still saving…" : "Nothing new to save."); },
    publish: () => { if (!mayEdit) toast("Your role can't save changes to this site.", "bad"); else if ((dirty || draftSha) && !saving) save(); else toast("Nothing new to publish."); },
    view: () => { window.open("./", "_blank", "noopener"); },
    preview: () => { if (matchMedia("(min-width:1024px)").matches) togglePv(); else setPane((p) => (p === "edit" ? "preview" : "edit")); },
    maintenance: () => { draft.maintenance = { ...(draft.maintenance || {}), on: !draft.maintenance?.on }; bump(); toast(draft.maintenance.on ? "Maintenance mode is on in this draft. Publish to show it to visitors." : "Maintenance mode is off in this draft."); },
    tour: () => tourPref.replay(),
    home: () => dispatchEvent(new CustomEvent(HOME_EVENT)),
  };
  return (
    <div className="flex h-[100dvh] flex-col">
      <BusyOverlay logo={(() => { const m = draft?.brand?.icon || draft?.brand?.logo, src = m?.path ? img(m) : /^(https:|data:image\/)/i.test(String(m?.url || "")) ? String(m.url) : ""; return src || info.name ? <ProjectMark src={src} name={info.name || ""} /> : <Logo size={20} />; })()} />
      <header className="flex flex-wrap items-center gap-2 border-b border-ink-700 bg-ink-900 px-3 py-2.5 pt-[max(10px,env(safe-area-inset-top))] sm:px-4">
        <span className="flex items-center gap-2.5 font-extrabold"><Logo />{info.name}{info.diy && <DiyPill code={info.diy} />}</span>
        <span className="text-xs text-ink-400 max-md:hidden">{tpl.name} · Picaffectz Web Studio</span>
        <span className={`ml-1 flex items-center gap-1.5 text-xs ${dirty ? "text-amber-300" : draftSha ? "text-sky-300" : "text-ink-400"}`}><span className={`h-2 w-2 rounded-full ${dirty ? "bg-amber-400" : draftSha ? "bg-sky-400" : "bg-emerald-400"}`} />{saving ? "Saving…" : dirty ? "Unsaved changes" : draftSha ? "Draft saved, not published" : "Published, all saved"}</span>
        {/* The top bar's buttons are all the same width (the widest one's) on a laptop or bigger screen. */}
        <div ref={barRef} className="ml-auto flex flex-wrap justify-end gap-1.5">
          <div className={`flex rounded-lg border border-ink-600 max-md:hidden lg:hidden ${wide ? "hidden" : ""}`} role="group" aria-label="Show">
            <button type="button" aria-pressed={pane === "edit"} className={`btn btn-sm border-0 ${pane === "edit" ? "bg-ink-700" : "bg-transparent"}`} onClick={() => setPane("edit")}>Edit</button>
            <button type="button" aria-pressed={pane === "preview"} className={`btn btn-sm border-0 ${pane === "preview" ? "bg-ink-700" : "bg-transparent"}`} onClick={() => setPane("preview")}>Preview</button>
          </div>
          {setts && !panel && cat !== AT_HOME && cat !== "analytics"
            ? <button type="button" className="btn btn-sm hidden lg:inline-flex" aria-pressed={settsPv} onClick={() => setSettsPv((x) => !x)} title={settsPv ? "Put the preview away: settings use the whole width" : "Show the live preview beside these settings"}>{settsPv ? "Hide preview" : "Show preview"}</button>
            : !wide && <button type="button" className="btn btn-sm hidden lg:inline-flex" aria-pressed={!pvOff} onClick={togglePv} title={pvOff ? "Show the live preview beside the editor" : "Put the preview away and use the whole width for editing"}>{pvOff ? "Show preview" : "Hide preview"}</button>}
          <button type="button" className="btn btn-sm max-md:hidden" data-tour="find" onClick={openPalette} title={`Find any setting, section or action (${PALETTE_KEYS})`} aria-keyshortcuts="Control+K Meta+K">Find <kbd className="ml-1 rounded border border-ink-600 px-1 text-[10.5px] font-semibold text-ink-400">{PALETTE_KEYS}</kbd></button>
          <a className="btn btn-sm" data-tour="view" href="./" target="_blank" rel="noopener">View site ↗</a>
          <button type="button" role="switch" aria-checked={!!draft.maintenance?.on} className={`btn btn-sm ${phone && !more ? "hidden" : ""} ${draft.maintenance?.on ? "border-amber-400/60 text-amber-200" : ""}`} title="Shows a maintenance page to visitors instead of the site. Takes effect when you publish. Its text is under Publish & admin." onClick={() => { draft.maintenance = { ...(draft.maintenance || {}), on: !draft.maintenance?.on }; bump(); }}>Maintenance: {draft.maintenance?.on ? "On" : "Off"}</button>
          {dirty || !draftSha
            ? <button type="button" className={`btn btn-sm ${phone && !more ? "hidden" : ""}`} disabled={!dirty} onClick={async () => { if (await confirm("Discard unsaved changes?", draftSha ? "The editor goes back to your last saved draft." : "Your edits since the last save will be lost.", "Discard", true)) { setDraft(clone(base)); setV(0); setSavedV(0); } }}>Discard</button>
            : <button type="button" className={`btn btn-sm ${phone && !more ? "hidden" : ""}`} disabled={saving} aria-busy={saving} data-busy-label="Deleting the draft…" onClick={dropDraft}>Delete draft</button>}
          <button type="button" className="btn btn-sm" data-tour="save" disabled={!dirty || saving} aria-busy={saving} data-busy-label="Saving the draft…" onClick={saveDraft} title="Saves a draft in the site's repository. The live site doesn't change.">Save</button>
          <button type="button" className="btn btn-pri btn-sm" data-tour="publish" disabled={(!dirty && !draftSha) || saving || !mayEdit} aria-busy={saving} data-busy-label="Saving and publishing…" onClick={save} title={mayEdit ? "Makes your changes live." : "Your role can't save changes to this site. Ask its Administrator (Role Management)."}>Save &amp; publish</button>
          {phone && <button type="button" className="btn btn-sm" aria-expanded={more} aria-label={more ? "Fewer buttons" : "More: maintenance, discard, sign out"} onClick={() => setMore(!more)}>{more ? "Less" : "More"}</button>}
          <button type="button" className={`btn btn-sm btn-ghost ${phone && !more ? "hidden" : ""}`} onClick={async () => { if (dirty && !(await confirm("Sign out with unsaved changes?", "Your edits since the last save will be lost.", "Sign out", true))) return; toast("Signed out"); onSignOut(); }} title="Sign out of this site's admin on this device">Sign out</button>
        </div>
      </header>
      {moved && (
        <div className="flex flex-wrap items-center gap-2 border-b border-amber-400/40 bg-amber-400/10 px-4 py-2.5 text-[13px] text-amber-100" role="status">
          <b>The editor has a new address:</b>
          <a className="font-mono font-semibold underline" href={moved}>{moved}</a>
          <span>It works in about a minute. Bookmark it: this address stops working.</span>
          <button type="button" className="btn btn-sm ml-auto" onClick={() => { try { navigator.clipboard.writeText(moved); toast("Copied"); } catch { toast(moved); } }}>Copy</button>
        </div>
      )}
      {draft.maintenance?.on && (
        <div className="border-b border-amber-400/40 bg-amber-400/10 px-4 py-2 text-[13px] text-amber-100" role="status">
          <b>Maintenance mode is on{dirty || draftSha ? " in this draft" : ""}.</b> {dirty || draftSha ? "After you publish, visitors" : "Visitors"} see the maintenance page instead of the site. Switch it off and publish to bring the site back. “View site” shows what visitors see; <a className="underline" href="./?peek" target="_blank" rel="noopener">peek at the real site ↗</a>.
        </div>
      )}
      {!moved && draftSha && !dirty && (
        <div className="border-b border-sky-400/30 bg-sky-400/5 px-4 py-2 text-[13px] text-sky-100" role="status">
          You're editing a saved draft{draftAt ? ` from ${new Date(draftAt).toLocaleString()}` : ""}. Visitors still see the published version until you press <b>Save &amp; publish</b>.
        </div>
      )}
      <div className="flex min-h-0 flex-1">
        {/* On a laptop or bigger: the menu, then the site, then the form (the editor's own two parts are laid out here, around the site). */}
        <div data-tour="edit" className={phone && !wide ? (sheet === "closed" ? "hidden" : `fixed inset-x-0 bottom-0 z-[60] flex min-h-0 flex-col overflow-hidden rounded-t-2xl border-t border-ink-600 bg-ink-900 shadow-[0_-12px_40px_rgba(0,0,0,.45)] transition-[height] duration-200 ${sheet === "full" ? "h-[92dvh]" : "h-[56dvh]"}`) : `min-h-0 min-w-0 flex-1 flex-col lg:contents ${pane === "edit" || wide ? "flex" : "hidden"} ${phone ? "pb-14" : ""}`}>
          {phone && !wide && <div className="flex flex-none items-center gap-2 border-b border-ink-700 px-3 py-1.5">
            <span className="w-14" />
            <button type="button" className="mx-auto flex h-7 flex-1 touch-none items-center justify-center" aria-label={sheet === "full" ? "Make the form smaller" : "Make the form bigger"} aria-expanded={sheet === "full"}
              onPointerDown={(e) => { pull.current = e.clientY; }} onPointerUp={(e) => { const d = pull.current == null ? 0 : e.clientY - pull.current; pull.current = null; setSheet((s) => (d < -30 ? "full" : d > 30 ? (s === "full" ? "half" : "closed") : s === "full" ? "half" : "full")); }}>
              <span aria-hidden className="h-1.5 w-11 rounded-full bg-ink-500" /></button>
            <button type="button" className="w-14 text-right text-[14px] font-bold text-brand-300" onClick={() => setSheet("closed")}>Done</button>
          </div>}
          <Editor site menu={siteMenu(cleanMenu(info.menu))} tpl={tpl} draft={draft} version={v} onChange={bump} upload={upload} img={img} cf={hosted && "api" in hosted ? hosted : null} extras={extras} onCategory={onCat} full={pvOff && !wide} commands={commands} flow={wide || pvOff ? "whole" : "side"}
            home={(api) => <AdminHome tpl={tpl} draft={draft} api={api} name={info.name} state={dirty ? "dirty" : draftSha ? "draft" : "live"} cf={!sitePrivs || sitePrivs.orders ? (hosted && "api" in hosted ? hosted : people) || null : null} />} />
        </div>
        <div data-tour="preview" className={phone ? (wide ? "hidden" : `flex min-h-0 min-w-0 flex-1 flex-col ${sheet === "closed" ? "pb-14" : sheet === "half" ? "pb-[56dvh]" : "pb-14"}`) : `min-h-0 min-w-0 flex-col border-l border-ink-700 lg:order-2 lg:flex-1 lg:border-l-0 lg:border-r ${wide || pvOff ? "lg:hidden" : "lg:flex"} ${pane === "preview" && !wide ? "flex flex-1" : "hidden"}`}>
          <Preview overlay startDevice={phone ? "phone" : "desktop"} follow={catRoots(tpl, cat)} tpl={tpl} base="" content={draft} version={v} assets={assets} />
        </div>
      </div>
      {/* Settings pages: a bar that says there are unsaved changes, with the same Discard and Save as the top bar. */}
      {barOn && <div role="status" className="flex flex-none flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-ink-700 bg-ink-900 px-4 py-2.5">
        {(() => { const n = changes ? changes.named.length + changes.other : 0, show = changes ? changes.named.slice(0, 3) : [], rest = n - show.length; return <>
          <span className="flex items-center gap-2 text-[13.5px] font-semibold text-ink-100"><span aria-hidden className="h-2 w-2 rounded-full bg-amber-400" />{n ? `${n} unsaved change${n === 1 ? "" : "s"}${show.length ? ":" : ""}` : "You have unsaved changes"}</span>
          {show.length > 0 && <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-ink-300">
            {show.map((c, i) => <span key={c.path + c.label} className="flex items-center"><button type="button" className="max-w-[260px] truncate font-semibold text-brand-300 hover:underline" title="Show this setting" onClick={() => dispatchEvent(new CustomEvent(GOTO_EVENT, { detail: { path: c.path } }))}>{c.label}</button>{i < show.length - 1 && <span className="text-ink-400">{i === show.length - 2 && rest <= 0 ? "\u00a0and" : ","}</span>}</span>)}
            {rest > 0 && <span className="text-ink-400">and {rest} more</span>}
          </span>}
          {!show.length && <span className="text-[12.5px] text-ink-400">Save keeps a draft. Save &amp; publish, at the top, makes it live.</span>}
        </>; })()}
        <span className="flex-1" />
        <button type="button" className="btn btn-sm" onClick={async () => { if (await confirm("Discard unsaved changes?", draftSha ? "The editor goes back to your last saved draft." : "Your edits since the last save will be lost.", "Discard", true)) { setDraft(clone(base)); setV(0); setSavedV(0); } }}>Discard</button>
        <button type="button" className="btn btn-pri btn-sm" disabled={saving} aria-busy={saving} data-busy-label="Saving the draft…" onClick={saveDraft}>Save</button>
      </div>}
      {phone && (wide || sheet === "closed") && <nav aria-label="Go to" className="fixed inset-x-0 bottom-0 z-[55] grid h-14 grid-cols-4 border-t border-ink-700 bg-ink-900 pb-[env(safe-area-inset-bottom)]">
        {([
          ["Home", cat === AT_HOME, () => dispatchEvent(new CustomEvent(HOME_EVENT)), <><path d="M4 11 12 4l8 7" /><path d="M6 10v9.5h4.5V15h3v4.5H18V10" /></>],
          ["Site", !wide, () => { if (wide) { const first = tourSections.list.find((x) => x.id !== "help" && x.id !== "analytics")?.id; if (first) { quiet.current = Date.now() + 900; dispatchEvent(new CustomEvent(GOTO_EVENT, { detail: { cat: first } })); } } setSheet("closed"); }, <><rect x="4" y="5" width="16" height="14" rx="2" /><path d="M4 9.5h16" /></>],
          ["Sections", false, () => { if (!wide) setSheet("full"); setTimeout(() => dispatchEvent(new CustomEvent(SECTIONS_EVENT)), wide ? 0 : 60); }, <path d="M9 7h10M9 12h10M9 17h10M5 7h.01M5 12h.01M5 17h.01" />],
          ["Find", false, openPalette, <><circle cx="11" cy="11" r="6" /><path d="m15.5 15.5 4.5 4.5" /></>],
        ] as const).map(([label, on, run, icon]) => (
          <button key={label} type="button" aria-current={on ? "page" : undefined} onClick={run} className={`flex flex-col items-center justify-center gap-0.5 text-[11.5px] font-semibold ${on ? "text-brand-300" : "text-ink-300"}`}>
            <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>{label}
          </button>
        ))}
      </nav>}
      <TourHost intro={TOUR_INTRO} outro={TOUR_OUTRO} />
    </div>
  );
}
