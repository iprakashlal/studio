import { setLayoutOverride, setPageLook } from "../lib/brand";
import { studioMenu } from "../lib/menus";
import { BusyOverlay, ProjectMark } from "../ui/BusyOverlay";
import { accentFromImage, isHex } from "../lib/tint";
import { cfCall as cfCallDb, cfDeployInfo as cfInfoDb, cfSession as cfSess } from "../lib/cfdb";
import { catRoots } from "../editor/locate";
import { loadHostConfig as loadStudioHost } from "../lib/studiohost";
import type { SiteSignin } from "../lib/exporter";
import { useMyRole } from "../lib/myrole";
import { studioDirty } from "../lib/studioupdate";
import { siteTabs } from "../lib/sitetabs";
import { changedPaths, nameChanges } from "../editor/changes";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useEqualButtons } from "../lib/equalButtons";
import { currentBadge } from "../lib/badge";
import { EnquiryInboxDialog } from "./EnquiryInboxDialog";
import { EnquiriesPanel, enquiriesCfg } from "../site-admin/EnquiriesPanel";
import { CustomerPanel } from "../site-admin/CustomerPanel";
import { ClientDocsPanel } from "../site-admin/ClientDocsPanel";
import { SiteConnections } from "./Connections";
import { diyPkgInto, applyDefaults, partOff, pdReady } from "../lib/projdefaults";
import { InventoryPanel } from "../site-admin/InventoryPanel";
import { RecoveryPanel } from "../site-admin/RecoveryPanel";
import { ReviewsPanel } from "../site-admin/ReviewsPanel";
import { WarrantyPanel } from "../site-admin/WarrantyPanel";
import { GOTO_EVENT } from "../editor/Editor";
import { TEMPLATES } from "../schema";
import type { Session } from "../lib/auth";
import { GitHubRepo, explain } from "../lib/repo";
import type { ProjectMeta, PublishTarget, Studio, StudioIndex, ExportRec } from "../lib/studio";
import { buildSite, downloadBlob, loadDefaults, loadMergeBase, publishSite, readSiteZip, zipName, zipSite, type SiteZip } from "../lib/exporter";
import { adminFile } from "../schema/common";
import { clone, fmtDate, merge, slugify, timeAgo } from "../lib/util";
import { siteAddress, siteRepoFor } from "../lib/hosting";
import { HostDialog } from "./HostDialog";
import { Leftovers } from "../ui/Leftovers";
import { PreviewLinkDialog } from "./PreviewLinkDialog";
import { pvGet, pvSave, type PreviewState } from "../lib/previewlink";
import { WriteFromSiteDialog } from "./WriteFromSite";
import { PamphletDialog } from "./PamphletDialog";
import { GOOGLE_EVENT, PAMPHLET_EVENT } from "../editor/fields";
import { GoogleReviewsDialog } from "./GoogleReviewsDialog";
import { GitHubPublishAccount } from "./GitHubAccount";
import { ensurePages, ensureRepo, ghPublish } from "../lib/ghpublish";
import { LiveSitesDialog } from "./LiveSites";
import { AT_HOME, Editor, HOME_EVENT } from "../editor/Editor";
import { PALETTE_KEYS, openPalette, type Command } from "../editor/CommandPalette";
import { AdminHome } from "../site-admin/AdminHome";
import { SettingsFlows } from "./SettingsFlows";
import { FLOW_KINDS, type FlowKind } from "../lib/flows";
import { Preview } from "../editor/Preview";
import { BackupPanel } from "../editor/BackupPanel";
import { useAssetMap } from "../editor/useAssets";
import { BrandKitDialog } from "./BrandKitDialog";
import { ApprovalDialog } from "./ApprovalDialog";
import { DiyPill, Field, Modal, ModalScope, SkelEditor, Toggle, useConfirm, useToast } from "../ui/kit";
import { diyCode } from "../lib/designapi";
import { DiySettingsDialog } from "./DiySettingsDialog";
import { ClientDetailsDialog } from "./DiyClientDetails";

type Modal = "" | "export" | "publish" | "host" | "live" | "history" | "details" | "inbox" | "write" | "pamphlet" | "reviews" | "kit" | "approve" | "preview" | "diy" | "client";

/** A project's name for the Studio's database when it counts a wall's lookups: lower-case letters, digits and dashes. */
const wallSid = (id: string) => (String(id || "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+/, "").slice(0, 60) || "site");
export function ProjectView({ studio, index, project, session, onIndex, active = true }: { studio: Studio; index: StudioIndex; project: ProjectMeta; session: Session; onIndex: (i: StudioIndex) => void; /** false: another tab is open while this project keeps publishing (Site admin tabs): its editor is put away, its dialogs keep working out of sight. */ active?: boolean }) {
  const activeRef = useRef(active); activeRef.current = active;
  const barRef = useEqualButtons<HTMLDivElement>();
  const toast = useToast();
  const confirm = useConfirm();
  const tpl = TEMPLATES[project.template];
  const [draft, setDraft] = useState<any>(null);
  const [err, setErr] = useState("");
  // Site admin tabs: this project's tab as it was left (unsaved edits, section, scroll), read once as it opens.
  const [snap] = useState(() => siteTabs.snap(project.id));
  const restored = useRef(false);
  const [v, setV] = useState(0);
  const [savedV, setSavedV] = useState(0);
  const [saving, setSaving] = useState(false);
  const [pane, setPane] = useState<"edit" | "preview">("edit");
  // The live preview is each project's own choice, off until switched on; without it the look settings are left out too.
  // A site's editor is always flat (Material-style), whatever layout the Studio wears; it goes back on leaving.
  useLayoutEffect(() => { if (!active) return; setLayoutOverride("material"); return () => setLayoutOverride(null); }, [active]);
  // The live preview is always part of the editor (the site sits beside the form; Home and settings pages put it aside by themselves).
  const pvOn = true;
  // Click-to-edit from the preview: on small screens, switch to the editor to show the field.
  useEffect(() => { const on = () => setPane("edit"); addEventListener(GOTO_EVENT, on); return () => removeEventListener(GOTO_EVENT, on); }, []);
  useEffect(() => { const on = () => { if (activeRef.current) setModal("pamphlet"); }; addEventListener(PAMPHLET_EVENT, on); return () => removeEventListener(PAMPHLET_EVENT, on); }, []);
  useEffect(() => { const on = () => { if (activeRef.current) setModal("reviews"); }; addEventListener(GOOGLE_EVENT, on); return () => removeEventListener(GOOGLE_EVENT, on); }, []);
  const [modal, setModal] = useState<Modal>(() => {
    // Quick Setup on a project tile opens the project with its publish window ready.
    try { const v = sessionStorage.getItem("studio-open-modal") || ""; if (v.startsWith(project.id + ":")) { sessionStorage.removeItem("studio-open-modal"); const m = v.slice(project.id.length + 1); if (m === "host" || m === "publish") return m; } } catch { /* opens as usual */ }
    return "";
  });
  const defaults = useRef<any>(null);
  const [openAt, setOpenAt] = useState(0);
  const [conflict, setConflict] = useState<{ siteAt: string | null } | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const site = useMemo(() => (studio.repo.demo ? null : siteRepoFor(project, session.token)), [project.publish?.owner, project.publish?.repo, project.publish?.branch, project.host?.siteId, project.host?.sb?.url, project.host?.cf?.api, session.token]);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        setOpenAt(0);
        defaults.current = await loadMergeBase(project.template);
        setOpenAt(1);
        const c = await studio.loadContent(project.id);
        setOpenAt(2);
        await pdReady();
        if (live) {
          const d = merge(defaults.current, c || {}); diyPkgInto(d, project); applyDefaults(d, project.template);
          // Back to its tab with unsaved edits: they come back on top of the saved content. If the content was saved
          // from somewhere else meanwhile, ask which to keep.
          const keepEdits = !!snap?.draft && (snap.contentAt === String(project.contentAt || "") || await confirm(`“${project.name}” was saved somewhere else while its tab was in the background`,
            "Keep your unsaved edits on top (saving replaces the other changes), or open the saved version and drop your edits?", "Keep my unsaved edits"));
          if (!live) return;
          if (keepEdits) { savedCopy.current = JSON.stringify(d); restored.current = true; setDraft(snap!.draft); setV(1); setSavedV(0); }
          else { if (snap?.draft) siteTabs.dropDraft(project.id); setDraft(d); }
        }
        // Came from the card's client-feedback strip: open the review link's comments.
        try { if (live && sessionStorage.getItem("site-studio:open-approve") === project.id) { sessionStorage.removeItem("site-studio:open-approve"); setModal("approve"); } } catch { /* private mode */ }
      } catch (e) {
        if (live) setErr(explain(e));
        return;
      }
      // Central control: if the site's own CMS changed the content, bring it in (or ask when both sides changed).
      if (!site) return;
      try {
        const st = await studio.siteState(project, site);
        if (!live) return;
        // (unsaved edits brought back from the tab are never replaced by themselves: the choice is offered instead)
        if (st.kind === "pull" && restored.current) setConflict({ siteAt: st.siteAt });
        else if (st.kind === "pull") {
          const r = await studio.importFromSite(project.id, site);
          if (!live) return;
          onIndex(r.index);
          { const d = merge(defaults.current, clone(r.content)); diyPkgInto(d, project); applyDefaults(d, project.template); setDraft(d); }
          setV(0); setSavedV(0);
          toast(`Updated from the live site: edits made in its own Picaffectz Web Studio${st.siteAt ? " " + timeAgo(st.siteAt) : ""}.${r.missing.length ? ` ${r.missing.length} image(s) weren't found.` : ""}`);
        } else if (st.kind === "conflict") setConflict({ siteAt: st.siteAt });
      } catch { /* offline or no access: keep working on the Studio copy */ }
    })();
    return () => { live = false; };
  }, [project.id]);

  const useSiteVersion = async () => {
    if (!site) return;
    if (dirty && !(await confirm("Replace your unsaved edits?", "The editor switches to the live site's content.", "Use the site's version", true))) return;
    setSyncBusy(true);
    try {
      const r = await studio.importFromSite(project.id, site);
      onIndex(r.index);
      setDraft(merge(defaults.current || {}, clone(r.content)));
      setV(0); setSavedV(0); setConflict(null);
      toast("Now editing the live site's content.");
    } catch (e) { toast(explain(e), "bad"); }
    setSyncBusy(false);
  };
  const keepStudioVersion = async () => {
    if (!site) return;
    setSyncBusy(true);
    try {
      const f = await site.getText("content.json");
      if (f) onIndex(await studio.markSynced(project.id, f.sha));
      setConflict(null);
      toast("Keeping the Studio's version. Publish with content to replace the live site's.");
    } catch (e) { toast(explain(e), "bad"); }
    setSyncBusy(false);
  };

  // The Studio's own database (a Studio hosted on Cloudflare), for walls that fill themselves.
  const [studioApi, setStudioApi] = useState("");
  useEffect(() => { let on = true; import("../lib/studiohost").then((m) => m.loadHostConfig()).then((hc: any) => { if (on && hc?.kind === "cloudflare" && /^https:\/\//.test(hc.api || "")) setStudioApi(String(hc.api).replace(/\/+$/, "")); }).catch(() => {}); return () => { on = false; }; }, []);
  // A wall already set to fill itself, saved before the Studio's address was written into it: it is written now (an unsaved change, so Save and publish carry it to the site).
  useEffect(() => { if (studioApi && draft?.wall?.auto && (draft.wall.api !== studioApi || draft.wall.sid !== wallSid(project.id))) { draft.wall.api = studioApi; draft.wall.sid = wallSid(project.id); setV((n) => n + 1); } }, [studioApi, draft?.wall?.auto]);
  const dirty = v !== savedV;
  // The content as last saved (or opened), so unsaved edits can be thrown away: taken whenever the editor is in step with it.
  const savedCopy = useRef("");
  useEffect(() => { if (!dirty && draft) savedCopy.current = JSON.stringify(draft); }, [dirty, draft]);
  const discard = async () => {
    if (!dirty || !savedCopy.current || !(await confirm("Discard your changes?", "Everything you changed since the last save goes back to how it was saved.", "Discard changes", true))) return;
    const n = Math.max(v, savedV) + 1; setDraft(JSON.parse(savedCopy.current)); setV(n); setSavedV(n);
    toast("Changes discarded");
  };
  // The Studio's own update never reloads over unsaved changes.
  useEffect(() => { if (!active) return; studioDirty.on = dirty; return () => { studioDirty.on = false; }; }, [dirty, active]);
  // Site admin tabs: the tab shows the amber dot while there are unsaved edits, and keeps a snapshot of them (now and
  // then while editing, and on leaving), with the section and scroll, so the tab comes back as it was.
  useEffect(() => { siteTabs.setDirty(project.id, dirty); }, [dirty]);
  const tabScroll = useRef(snap?.scroll || 0);
  useEffect(() => { const on = (e: Event) => { const t = e.target as HTMLElement | null; if (t?.dataset?.tour === "form") tabScroll.current = t.scrollTop; }; document.addEventListener("scroll", on, true); return () => document.removeEventListener("scroll", on, true); }, []);
  // (what the content was while there was nothing unsaved, after the editor filled in what it fills: the base the tab names changes against)
  const tabBase = useRef("");
  useEffect(() => { if (!dirty && draft) tabBase.current = JSON.stringify(draft); });
  const tabNow = useRef<() => void>(() => {});
  tabNow.current = () => {
    if (!draft) return;
    let names: string[] = [], more = 0;
    if (dirty) try { const n = nameChanges(tpl, draft, changedPaths(draft, JSON.parse(tabBase.current || savedCopy.current || "{}"))); names = n.named.map((x) => x.label).slice(0, 4); more = Math.max(0, n.named.length - 4) + n.other; } catch { /* names are a nicety */ }
    siteTabs.keep(project.id, { draft: dirty ? draft : null, contentAt: String(project.contentAt || ""), cat: openCat, scroll: tabScroll.current, settsPv, names, more, at: Date.now() });
  };
  useEffect(() => { if (!draft) return; const t = setTimeout(() => tabNow.current(), dirty ? 1500 : 0); return () => clearTimeout(t); }, [v, dirty, !!draft]);
  useEffect(() => () => tabNow.current(), []);
  // Publishing (or saving) keeps the project open in the background when another tab is opened; its tab shows a spinner.
  const [lockedN, setLockedN] = useState(0);
  const onBusy = useCallback((d: number) => setLockedN((n) => Math.max(0, n + d)), []);
  const scope = useMemo(() => ({ project: true, hidden: !active, busy: onBusy }), [active, onBusy]);
  useEffect(() => { siteTabs.setBusy(project.id, lockedN > 0 || saving); }, [lockedN, saving]);
  useEffect(() => () => siteTabs.setBusy(project.id, false), []);
  // Back from the background: the editor opens where it was, scrolled where it was.
  useEffect(() => { if (!active || !draft) return; const t = setTimeout(() => { const el = document.querySelector<HTMLElement>('[data-tour="form"]'); if (el && tabScroll.current) el.scrollTop = tabScroll.current; }, 80); return () => clearTimeout(t); }, [active]);
  // …and opens at the scroll it was left at.
  useEffect(() => { if (!draft || !snap?.scroll) return; const t = setTimeout(() => { const el = document.querySelector<HTMLElement>('[data-tour="form"]'); if (el) el.scrollTop = snap.scroll; }, 80); return () => clearTimeout(t); }, [!!draft]);
  useEffect(() => {
    const on = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    addEventListener("beforeunload", on);
    return () => removeEventListener("beforeunload", on);
  }, [dirty]);

  const bump = useCallback(() => setV((n) => n + 1), []);
  const getBlob = useCallback((p: string) => studio.assetBlob(project.id, p), [studio, project.id]);
  const assets = useAssetMap(getBlob, draft, v);
  const upload = useCallback(async (file: File) => {
    const r = await studio.uploadAsset(project.id, file);
    assets.add(r.path, file);
    return r;
  }, [studio, project.id, assets.add]);
  const img = useCallback((val: any) => (val?.path ? assets.map[val.path] || "" : ""), [assets.map]);
  // Admin page → Editor colours, as set here in the Studio (cms.studio): this site's editor in its own colour and
  // light / dark. The site's own admin page keeps its own (cms.tint…). Leaving the site gives the Studio its look back.
  const sl = draft?.cms?.studio || {}, slOn = !!sl.tint, slMode = sl.tintMode === "light" || sl.tintMode === "dark" ? sl.tintMode : undefined;
  const slColor = isHex(sl.tintColor) ? String(sl.tintColor) : "", slLogo = slOn && !slColor ? draft?.brand?.icon || draft?.brand?.logo : null;
  const slSrc = slLogo?.path ? img(slLogo) : /^(https:|data:image\/)/i.test(String(slLogo?.url || "")) ? String(slLogo.url) : "";
  const slFall = String([draft?.theme?.c1, draft?.theme?.accent].find(isHex) || "");
  useEffect(() => {
    if (!active) return;
    if (!slOn) { setPageLook(null); return; }
    let live = true;
    setPageLook({ studio: true, mode: slMode, tint: slColor || slFall || null });
    if (!slColor && slSrc) accentFromImage(slSrc).then((a) => { if (live && a) setPageLook({ studio: true, mode: slMode, tint: a }); });
    return () => { live = false; };
  }, [slOn, slMode, slColor, slSrc, slFall, active]);
  useEffect(() => { if (!active) return; return () => setPageLook(null); }, [active]);
  useEffect(() => () => setPageLook(null), []);

  // This project's preview link (Settings → Publish & tools → Preview link), when the Studio is kept in Cloudflare.
  const [openCat, setOpenCat] = useState(snap?.cat || AT_HOME); // the editor opens on Home (see AdminHome), or where its tab was left
  // The same layout as a site's own admin: the menu, the site, then a flat form; site-wide settings as one open page (the
  // preview steps aside there until "Settings: with preview" is pressed, for this visit).
  const [setts, setSetts] = useState(false), [settsPv, setSettsPv] = useState(!!snap?.settsPv), [panel, setPanel] = useState(false);
  const onCat = useCallback((id: string, settings?: boolean, pan?: boolean) => { setOpenCat(id); if (settings !== undefined) setSetts(settings); if (pan !== undefined) setPanel(pan); }, []);
  const [pv, setPv] = useState<PreviewState>(null), pvDb = useRef<{ api: string; studio: string } | null>(null);
  useEffect(() => { if (studio.repo.demo) return; loadStudioHost().then(async (h) => { if (!h || h.kind !== "cloudflare") return; pvDb.current = { api: h.api, studio: h.studio }; setPv(await pvGet(h.api, h.studio, project.id).catch(() => null)); }).catch(() => {}); }, [project.id]);
  // Ctrl+S (⌘S on a Mac) saves, as in any editor, instead of the browser saving the page as a file.
  const saveRef = useRef<() => void>(() => {});
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "s") { if (!activeRef.current) return; e.preventDefault(); saveRef.current(); } };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, []);
  const save = async (quiet = false): Promise<boolean> => {
    if (!draft) return false;
    // A wall that fills itself asks the Studio's database (it holds the Instagram token): the published site is told where that is.
    if (studioApi && draft.wall && typeof draft.wall === "object" && (draft.wall.api !== studioApi || draft.wall.sid !== wallSid(project.id))) { draft.wall.api = studioApi; draft.wall.sid = wallSid(project.id); }
    setSaving(true);
    const at = v, snap = JSON.stringify(draft);
    try {
      onIndex(await studio.saveContent(project.id, draft, tpl.summary(draft)));
      setSavedV(at); savedCopy.current = snap;
      // The preview link (when this project has one) shows what was just saved; it stays on or off as it was.
      if (pv && pvDb.current) pvSave(pvDb.current.api, pvDb.current.studio, { project: project.id, name: project.name, template: project.template, content: draft }).then(setPv).catch(() => toast("Saved, but the preview link wasn't updated. It will be with the next save.", "bad"));
      if (!quiet) toast("Saved to the Studio repository");
      setSaving(false);
      return true;
    } catch (e) {
      toast("Couldn't save: " + explain(e), "bad");
      setSaving(false);
      return false;
    }
  };

  const replaceDraft = (c: any) => { setDraft(merge(defaults.current || {}, clone(c))); setV((n) => n + 1); };

  // Project tools: in Settings → Publish & tools, and in the top bar when pinned (each project's own choice).
  const demo = studio.repo.demo;
  // Role Management: a role that may not publish (or export, or share for approval) isn't offered it.
  const myR = useMyRole();
  const mayTool = (id: Modal) => !myR.managed || myR.admin || !({ host: "publishCf", publish: "publishGh", export: "export", approve: "approve" } as Record<string, string>)[id as string] || !!myR.privs[({ host: "publishCf", publish: "publishGh", export: "export", approve: "approve" } as Record<string, string>)[id as string]];
  const tools: { id: Modal; label: string; hint: string }[] = ([
    ...(project.host
      ? [{ id: "host" as Modal, label: `Publish to ${project.host.kind === "cloudflare" ? "Cloudflare" : "Netlify"}`, hint: "Publish this site to its hosting, with content and photos in your own database." }]
      : [{ id: "host" as Modal, label: "Host to External Services", hint: "Move the site to Cloudflare or Netlify hosting, with content and photos in your own database, and your own domain." }]),
    { id: "publish", label: "Publish to GitHub", hint: "Publish (or update) a copy of the site on GitHub Pages." },
    ...(demo ? [] : [{ id: "preview" as Modal, label: "Preview link", hint: "A private link to the site as last saved, for clients and teammates: updated each time you save, never listed by search engines. Turn it on or off here." }]),
    // Made from a DIY submission and online on Cloudflare: Approved, and what the customer chose and paid.
    ...(!demo && project.diy ? [{ id: "client" as Modal, label: "Client details", hint: "What the customer sent for the website from their tracking page: their documents and notes." }] : []),
    ...(!demo && project.diy ? [{ id: "diy" as Modal, label: "DIY settings", hint: "For this DIY submission: switch Approved when the website is ready. The customer is then asked to choose who edits it and pay; see what they chose here." }] : []),
    ...(demo ? [] : [{ id: "approve" as Modal, label: "Share for approval", hint: "Send your client a private preview link. They comment, ask for changes or approve before you publish." }]),
    { id: "kit", label: "Brand kit", hint: "A visiting card, QR standee, pamphlet and festival posts drawn from this site's theme and logo, ready to print or post." },
    ...((project.publish || project.host) && !demo ? [{ id: "live" as Modal, label: "Live sites", hint: "When each live site last changed, and pull its content." }] : []),
    { id: "history", label: `History${project.exports.length ? ` (${project.exports.length})` : ""}`, hint: "Earlier versions you published or exported: download them or load one into the editor." },
    { id: "export", label: "Export / Import ZIP", hint: "Download the whole site as a ZIP file, or load one back into this project." },
    ...(!demo ? [{ id: "write" as Modal, label: "Write text from a site", hint: "Write new, original text for your brand from a site in the same line of business. Or fill the site from your own document: details, hours, and items with descriptions, prices and pictures." }] : []),
  ] as { id: Modal; label: string; hint: string }[]).filter((t) => mayTool(t.id))
    // a tool the site's package leaves out (Project defaults → Site admin Features → Studio services) says so; the Studio can still run it
    .map((t) => { const f = ({ publish: "x-github", kit: "x-brandkit", export: "x-zip" } as Record<string, string>)[t.id as string]; return f && partOff(draft, f) ? { ...t, hint: t.hint + " Not part of this site's package." } : t; });
  saveRef.current = () => { if (dirty && !saving && !demo) save(); };
  // Pinning switches at once and is saved behind the scenes (one save at a time, always the latest choice); a save that
  // fails puts the switches back and says so.
  const [pinLocal, setPinLocal] = useState<string[] | null>(null), pinJob = useRef<{ busy: boolean; next: string[] | null }>({ busy: false, next: null });
  const pinned = pinLocal ?? project.pinned ?? index.pinned ?? ["host"];
  const pinBusy = false;
  const pin = (id: string, on: boolean) => {
    const list = on ? [...pinned.filter((x) => x !== id), id] : pinned.filter((x) => x !== id);
    setPinLocal(list); pinJob.current.next = list;
    if (pinJob.current.busy) return;
    pinJob.current.busy = true;
    (async () => {
      try { while (pinJob.current.next) { const l = pinJob.current.next; pinJob.current.next = null; onIndex(await studio.savePinned(project.id, l)); } setPinLocal(null); }
      catch (e: any) { pinJob.current.next = null; setPinLocal(null); toast(e?.message || "Couldn't save that. The pins are back as they were.", "bad"); }
      pinJob.current.busy = false;
    })();
  };

  const extras = useMemo(() => [
    ...(project.template === "business" || project.template === "restaurant" || project.template === "events" ? [{
      id: "enquiries", label: project.template === "events" ? "Registrations & messages" : "Enquiries", group: "Forms & records", desc: project.template === "events" ? "Every registration for the event (with its number, what was chosen and the total), and the messages sent through the contact form." : project.template === "restaurant" ? "Table-booking and event requests sent through the website's form." : "Messages sent through the website's enquiry form.",
      render: () => <EnquiriesPanel cfg={project.host?.cf ? null : enquiriesCfg(draft, project.host?.sb)} cf={project.host?.cf} account={project.host?.account} hosted={!!project.host} email={draft?.contact?.email} form={draft?.contact?.form} ghToken={ghPublish.token(session.token)} inStudio only="enquiries" />,
    }] : []),
    ...(project.template === "store" || project.template === "restaurant" ? [{
      id: "purchased", label: "Purchased orders", group: "Selling", desc: "Every order placed on the website: what was bought, by whom, how it is paid, and where it has got to.",
      render: () => <EnquiriesPanel only="orders" cfg={project.host?.cf ? null : enquiriesCfg(draft, project.host?.sb)} cf={project.host?.cf} account={project.host?.account} hosted={!!project.host} email={draft?.contact?.email} form={draft?.contact?.form} ghToken={ghPublish.token(session.token)} inStudio />,
    }] : []),
    ...(project.template === "store" || project.template === "restaurant" ? [{
      id: "inventory", label: "Inventory", group: "Forms & records", desc: project.template === "restaurant" ? "How many of each dish are left: orders take from it, and a dish sells out by itself." : "How many of each product are left: orders take from it, and a product sells out by itself.",
      render: () => <InventoryPanel cf={project.host?.cf} kind={project.template === "restaurant" ? "restaurant" : "store"} on={!!draft?.inventory?.on} />,
    }] : []),
    ...(project.template === "store" || project.template === "restaurant" ? [{
      id: "recovery", label: "Abandoned carts", group: "Selling", desc: "Shoppers who typed their email at checkout and left: remind them, and see who came back.",
      render: () => <RecoveryPanel cf={project.host?.cf} kind={project.template === "restaurant" ? "restaurant" : "store"} on={!!draft?.recovery?.on} />,
    }] : []),
    ...(project.template === "store" || project.template === "restaurant" ? [{
      id: "reviews", label: "Reviews", group: "Forms & records", desc: "What customers wrote about your " + (project.template === "restaurant" ? "dishes" : "products") + ": approve, hide, reply.",
      render: () => <ReviewsPanel cf={project.host?.cf} kind={project.template === "restaurant" ? "restaurant" : "store"} on={!!draft?.reviews?.on} />,
    }] : []),
    ...(project.template === "store" || project.template === "restaurant" ? [{
      id: "customer-data", label: "Customer Data", group: "Forms & records", desc: "Everyone who has ordered: their details, orders, what they spent and their points.",
      render: () => <CustomerPanel cf={project.host?.cf} currency={draft?.food?.currency || draft?.settings?.currency || "₹"} points={!!draft?.loyalty?.on} />,
    }] : []),
    ...((FLOW_KINDS as readonly string[]).includes(project.template) ? [{
      id: "flow", label: "Website flow", group: "Project", desc: "The journey a visitor takes on this website (buying, an account, an enquiry, a booking). It follows the Studio's flow until you change it here for this website only.",
      render: () => <SettingsFlows studio={studio} index={index} onIndex={onIndex} project={{ kind: project.template as FlowKind, name: project.name, draft, onChange: bump }} />,
    }] : []),
    ...(project.template !== "portfolio" ? [{
      id: "connections", label: project.template === "restaurant" ? "Restaurant backend" : project.template === "store" ? "Couriers, WhatsApp & SMS" : "WhatsApp & SMS", group: project.template === "restaurant" ? "Selling" : "Forms & records", desc: project.template === "restaurant" ? "What runs the Order now page behind the scenes, on your own Cloudflare database: Petpooja, and WhatsApp for alerts and codes. Payment gateway keys are under Payments." : "Optional: WhatsApp alerts when an enquiry or order arrives, and sign-in codes on WhatsApp. The keys stay on your own Cloudflare database.",
      render: () => <SiteConnections cf={project.host?.cf} account={project.host?.kind === "cloudflare" ? project.host.account : undefined} template={project.template} cms={draft?.cms} root={draft} onChange={bump} />,
    }] : []),
    ...(project.template === "portfolio" ? [{
      id: "connections", label: "Email (Resend)", group: "Forms & records", desc: "Which Resend sends this site's sign-in codes and enquiry emails: the Studio's, or this site's own.",
      render: () => <SiteConnections cf={project.host?.cf} account={project.host?.kind === "cloudflare" ? project.host.account : undefined} template={project.template} cms={draft?.cms} root={draft} onChange={bump} only="mail" />,
    }] : []),
    ...(project.template === "business" ? [{
      id: "client-docs", label: "Client area", group: "Forms & records", desc: "What each signed-in customer and you have shared: files, links and the comments on them.",
      render: () => <ClientDocsPanel cf={project.host?.cf} on={!!draft?.account?.on && draft?.account?.docs?.on !== false} />,
    }] : []),
    ...(project.template === "store" || project.template === "business" ? [{
      id: "warranty-records", label: "Warranty records", group: "Forms & records", desc: "Products' numbers, warranty and service status, for the site's warranty & status check. Saved straight to the live site.",
      render: () => <WarrantyPanel repo={site} cfg={draft?.warranty} why={studio.repo.demo ? "Sign in with your repository to keep records." : "Publish the site first (to GitHub or Host to External Services): records are saved straight to the live site."} />,
    }] : []),
    {
      id: "tools", label: "Publish & tools", group: "Publish & tools", desc: "Publish, live sites, history, ZIP export and writing text. Pin the ones you use most to this project's top bar; other projects keep their own.",
      render: () => (
        <div className="flex flex-col gap-2.5" aria-label="Project tools">
          {tools.map((t) => (
            <div key={t.id} className="card flex flex-wrap items-center gap-3 p-3.5">
              <div className="min-w-[16rem] flex-1"><b className="text-ink-100">{t.label}</b><p className="text-[12.5px] text-ink-400">{t.hint}</p></div>
              <Toggle id={`pin-${t.id}`} checked={pinned.includes(t.id)} onChange={(on) => { if (!pinBusy && !demo) pin(t.id, on); }} label="Pin to top bar" />
              <button type="button" className="btn btn-sm btn-pri" onClick={() => setModal(t.id)}>Open</button>
            </div>
          ))}
          <p className="text-[12.5px] text-ink-400">Pinned tools show next to Save at the top of every project{demo ? "" : " in this Studio, on every device"}.</p>
        </div>
      ),
    },
    {
      id: "backup", label: "Backup & reset", group: "Project", desc: "Copy, restore or reset this project's content.",
      render: () => <BackupPanel draft={draft} onReplace={replaceDraft} loadDefaults={() => loadDefaults(project.template)} />,
    }], [draft, v, index.flows, project.template, project.host, session.token, site, pinned.join(), pinBusy, project.exports.length, project.publish]);

  // The confirm is async, so stop the link first and navigate ourselves.
  const onBack = async (e: React.MouseEvent) => {
    e.preventDefault();
    // The project stays open in its tab (Site admin tabs), unsaved edits and all.
    if (dirty && !siteTabs.isOpen(project.id) && !(await confirm("Leave without saving?", "You have unsaved changes in this project.", "Leave", true))) return;
    location.hash = "#/projects";
  };

  if (!tpl) return <main className="p-10 text-center text-ink-300">This project uses a template this Studio doesn't have ({project.template}).</main>;
  if (err) return <main className="mx-auto max-w-xl px-4 py-16"><div className="card p-6"><h1 className="text-xl font-extrabold">Couldn't open the project</h1><p className="mt-2 text-sm text-ink-300">{err}</p></div></main>;
  // The preview shows the badge with the Studio's look (sites get it from assets/badge.js when published).
  // _wallHost: where the social wall's own feed is (this project's database), so the preview can fill the wall as the live site will. It is not saved.
  const wallHost = studioApi ? { api: studioApi, site: wallSid(project.id) } : project.host?.cf ? { api: project.host.cf.api, site: project.host.cf.site } : null;
  const previewContent = useMemo(() => (draft ? { ...draft, poweredBy: { ...(draft.poweredBy || {}), design: currentBadge() }, ...(wallHost ? { _wallHost: wallHost } : {}) } : draft), [draft, v, index.badge, wallHost?.api, wallHost?.site]);
  // (panels of records and setup, such as orders or enquiries, always use the whole width: nothing on the site to look at beside them)
  const wide = pvOn && (openCat === AT_HOME || panel || (setts && !settsPv));
  // Search first (Ctrl+K): the editor's actions and the project's tools, beside every section and setting.
  const cmdRef = useRef<Record<string, () => void>>({});
  cmdRef.current = { home: () => dispatchEvent(new CustomEvent(HOME_EVENT)), save: () => { if (dirty && !saving) save(); else toast("Nothing new to save."); }, ...Object.fromEntries(tools.map((t) => ["tool:" + t.id, () => setModal(t.id)])) };
  const cmdKey = tools.map((t) => t.id + ":" + t.label).join("|");
  const commands = useMemo<Command[]>(() => { const c = (id: string) => () => cmdRef.current[id]?.(); return [
    { id: "home", label: "Go to Home", hint: "The first screen's words, your most-used sections and what's left to finish", run: c("home") },
    { id: "save", label: "Save", hint: "Saves the project in the Studio", keys: /Mac|iPhone|iPad/.test(navigator.platform || "") ? "⌘S" : "Ctrl S", run: c("save") },
    ...tools.map((t) => ({ id: "tool:" + t.id, label: t.label, hint: t.hint, run: c("tool:" + t.id) })),
  ]; }, [cmdKey]);
  if (!draft) return <SkelEditor note={[`Loading the ${tpl.name} template`, "Reading the project's content", "Opening the editor and preview"][Math.min(2, openAt)]} />;

  const cat = index.categories.find((c) => c.id === project.category);

  // While a button is still working (Save, Publish, an export…), the project's own logo turns on a dark, blurred page.
  const pm = draft?.brand?.icon || draft?.brand?.logo, pmSrc = pm?.path ? img(pm) : /^(https:|data:image\/)/i.test(String(pm?.url || "")) ? String(pm.url) : "";
  return (<ModalScope.Provider value={scope}>
    <div className={`flex h-[calc(100dvh-var(--tabs-h,0px))] flex-col ${active ? "" : "hidden"}`}>
      {active && <BusyOverlay project logo={<ProjectMark src={pmSrc} name={project.name} />} />}
      <header className="flex flex-wrap items-center gap-2 border-b border-ink-700 bg-ink-900 px-3 py-2.5 pt-[max(10px,env(safe-area-inset-top))] sm:px-4">
        <a href="#/projects" onClick={onBack} className="btn btn-ghost btn-sm" aria-label="Back to projects">← Projects</a>
        <div className="flex min-w-0 flex-col gap-0.5 pl-1">
          <span className="flex min-w-0 items-center gap-2"><button type="button" className="truncate text-left font-extrabold hover:underline" onClick={() => setModal("details")} title="Edit project details">{project.name}</button>{project.diy && <DiyPill code={diyCode(project.diy.num)} />}<span className={`flex flex-none items-center gap-1.5 rounded-full border border-ink-700 px-2 text-[11.5px] font-semibold leading-5 ${dirty ? "text-amber-300" : "text-ink-400"}`}><span className={`h-2 w-2 rounded-full ${dirty ? "bg-amber-400" : "bg-emerald-400"}`} />{saving ? "Saving…" : dirty ? "Unsaved changes" : "Saved"}</span></span>
          {/* The project at a glance, evenly spaced: type, kind, category, client, version. */}
          <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs leading-5 text-ink-400">
            {[tpl.name, tpl.kind, ...(project.client ? [project.client] : [])].map((x, i) => <span key={i} className="flex items-center gap-1.5">{i > 0 && <span aria-hidden className="h-1 w-1 rounded-full bg-ink-500" />}<span className="truncate">{x}</span></span>)}
            {cat && <span className="flex items-center gap-1.5"><span aria-hidden className="h-1 w-1 rounded-full bg-ink-500" /><span className="inline-flex items-center gap-1 rounded-full border border-ink-700 px-1.5 leading-4"><span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ background: cat.color }} />{cat.name}</span></span>}
            <span className="flex items-center gap-1.5"><span aria-hidden className="h-1 w-1 rounded-full bg-ink-500" /><span className="rounded-full bg-ink-800 px-1.5 font-mono font-bold leading-4 text-ink-300">v{project.version}</span></span>
          </span>
        </div>
        {/* The top bar's buttons are all the same width (the widest one's) on a laptop or bigger screen. */}
        <div ref={barRef} className="ml-auto flex flex-wrap justify-end gap-1.5">
          {pvOn && setts && !panel && openCat !== AT_HOME && <button type="button" className="btn btn-sm hidden lg:inline-flex" aria-pressed={settsPv} onClick={() => setSettsPv((x) => !x)} title={settsPv ? "Settings pages use the whole width again" : "Show the live preview beside these settings"}>{settsPv ? "Settings: whole width" : "Settings: with preview"}</button>}
          <button type="button" className="btn btn-sm" onClick={openPalette} title={`Find any setting, section or tool (${PALETTE_KEYS})`} aria-keyshortcuts="Control+K Meta+K">Find <kbd className="ml-1 rounded border border-ink-600 px-1 text-[10.5px] font-semibold text-ink-400">{PALETTE_KEYS}</kbd></button>
          {/* (beside the preview, Discard is in the preview's own bar) */}
          {wide && dirty && !saving && <button type="button" className="btn btn-ghost btn-sm" onClick={discard} title="Throw away the changes made since the last save">Discard changes</button>}
          {pvOn && !wide && <div className="flex rounded-lg border border-ink-600 lg:hidden" role="group" aria-label="Show">
            <button type="button" aria-pressed={pane === "edit"} className={`btn btn-sm border-0 ${pane === "edit" ? "bg-ink-700" : "bg-transparent"}`} onClick={() => setPane("edit")}>Edit</button>
            <button type="button" aria-pressed={pane === "preview"} className={`btn btn-sm border-0 ${pane === "preview" ? "bg-ink-700" : "bg-transparent"}`} onClick={() => setPane("preview")}>Preview</button>
          </div>}
          {/* Only where it is needed: a site with its own database saves enquiries there. It stays for a site already using the inbox, so it can still be changed. */}
          {project.template === "business" && !studio.repo.demo && (!project.host?.cf?.api || !!project.inbox || draft?.form?.saveTo === "file") && <button type="button" className="btn btn-sm" onClick={() => setModal("inbox")} title="Save the enquiry form's enquiries as JSON files in a private GitHub repository (no email)">{project.inbox ? "Enquiry inbox ✓" : "Enquiry inbox"}</button>}
          <div data-tour="tools" className="flex flex-wrap gap-1.5">{tools.filter((t) => pinned.includes(t.id)).map((t) => <button key={t.id} type="button" className="btn btn-sm" onClick={() => setModal(t.id)} title={t.hint}>{t.label}</button>)}</div>
          <button type="button" className="btn btn-pri btn-sm" data-tour="save" disabled={!dirty || saving} aria-busy={saving} data-busy-label="Saving…" onClick={() => save()}>Save</button>
        </div>
      </header>
      {conflict && (
        <div className="flex flex-wrap items-center gap-2 border-b border-amber-400/40 bg-amber-400/10 px-4 py-2.5 text-[13px] text-amber-100" role="status">
          <span><b>The live site was edited in its own Picaffectz Web Studio{conflict.siteAt ? ` ${timeAgo(conflict.siteAt)}` : ""}</b>, and this project also changed since they were last in step.</span>
          <span className="ml-auto flex gap-2">
            <button type="button" className="btn btn-sm" disabled={syncBusy} onClick={useSiteVersion}>Use the site's version</button>
            <button type="button" className="btn btn-sm" disabled={syncBusy} onClick={keepStudioVersion}>Keep the Studio's version</button>
          </span>
        </div>
      )}
      <div className="flex min-h-0 flex-1">
        <div data-tour="edit" className={`min-h-0 min-w-0 flex-1 flex-col lg:contents ${pane === "edit" || !pvOn || wide ? "flex" : "hidden"}`}>
          {active && <Editor start={openCat} tpl={tpl} draft={draft} version={v} onChange={bump} upload={upload} img={img} cf={project.host?.cf} extras={extras} menu={studioMenu(index.menus?.[tpl.id])} onCategory={onCat} noLook={!pvOn} full={!pvOn} flow={!pvOn || wide ? "whole" : "side"} commands={commands}
            home={(api) => <AdminHome tpl={tpl} draft={draft} api={api} name={project.name} state={dirty ? "dirty" : "saved"} viewUrl={project.host?.url || null} tour={false} cf={project.host?.cf || null} account={project.host?.account} />} />}
        </div>
        {pvOn && <div data-tour="preview" className={`min-h-0 min-w-0 flex-col border-l border-ink-700 lg:order-2 lg:flex-1 lg:border-l-0 lg:border-r ${wide ? "lg:hidden" : "lg:flex"} ${pane === "preview" && !wide ? "flex flex-1" : "hidden"}`}>
          {active && <Preview overlay follow={catRoots(tpl, openCat)} tpl={tpl} base={`templates/${tpl.id}/`} content={previewContent} version={v} assets={assets.map}
            actions={dirty && !saving ? <button type="button" className="btn btn-ghost btn-sm" onClick={discard} title="Throw away the changes made since the last save">Discard changes</button> : null} />}
        </div>}
      </div>

      {modal === "export" && <ExportDialog {...{ studio, project, tpl, draft, dirty, save, onIndex, getBlob }} onImported={(c, n) => { replaceDraft(c); setModal(""); toast(`Loaded into the editor${n ? ` with ${n} picture${n === 1 ? "" : "s"}` : ""}. Check it, then Save to keep it.`); }} onClose={() => setModal("")} />}
      {modal === "inbox" && <EnquiryInboxDialog {...{ session, studio, project, onIndex }} onClose={() => setModal("")} onConnect={async (url) => {
        draft.contact = draft.contact || {}; draft.contact.form = { ...(draft.contact.form || {}), enabled: true, saveTo: "file", fileUrl: url };
        if (await save(true)) { setV((n) => n + 1); setSavedV((n) => n + 1); } else bump();
      }} />}
      {modal === "publish" && mayTool("publish") && <PublishDialog {...{ studio, project, tpl, draft, dirty, save, onIndex, getBlob, session }} onClose={() => setModal("")} />}
      {modal === "client" && project.diy && <ClientDetailsDialog num={project.diy.num} name={project.name} onClose={() => setModal("")} />}
      {modal === "diy" && <DiySettingsDialog project={project} draft={draft} onClose={() => setModal("")} />}
      {modal === "preview" && <PreviewLinkDialog project={project} draft={draft} dirty={dirty} onState={setPv} onClose={() => setModal("")} />}
      {modal === "host" && mayTool("host") && <HostDialog {...{ studio, project, tpl, draft, dirty, save, onIndex, getBlob, session }} onClose={() => setModal("")} />}
      {modal === "live" && <LiveSitesDialog {...{ studio, project, session, dirty, onIndex }} current={draft} defaults={defaults.current} onImported={(c) => { replaceDraft(c); setSavedV(v + 1); setConflict(null); }} onClose={() => setModal("")} />}
      {modal === "reviews" && <GoogleReviewsDialog {...{ session, project, draft }} onApply={(c, n) => { replaceDraft(c); toast(`${n} Google review${n === 1 ? "" : "s"} added. Check them, then Save.`); }} onClose={() => setModal("")} />}
      {modal === "approve" && draft && <ApprovalDialog project={project} draft={draft} dirty={dirty} me={session.username || ""} onClose={() => setModal("")} />}
      {modal === "kit" && draft && <BrandKitDialog project={project} draft={draft} img={img} onClose={() => setModal("")} />}
      {modal === "pamphlet" && <PamphletDialog {...{ session, project, draft, upload }} onApply={(c, n) => { replaceDraft(c); toast(project.template === "restaurant" ? `${n} dish${n === 1 ? "" : "es"} filled in. Check them, then Save.` : `${n} product${n === 1 ? "" : "s"} filled in. Check them, then Save.`); }} onClose={() => setModal("")} />}
      {modal === "write" && <WriteFromSiteDialog {...{ session, project, draft, upload }} onApply={(c) => { replaceDraft(c); toast("New text is in the editor. Check it, then Save."); }} onClose={() => setModal("")} />}
      {modal === "history" && <HistoryDialog {...{ studio, project, tpl, getBlob }} onLoad={(c) => { replaceDraft(c); setModal(""); toast("Loaded into the editor. Save to keep it."); }} onClose={() => setModal("")} />}
      {modal === "details" && <DetailsDialog {...{ studio, index, project, session, onIndex }} onImported={(c) => { replaceDraft(c); setSavedV(v + 1); }} onClose={() => setModal("")} />}
    </div>
  </ModalScope.Provider>);

}

type Common = { studio: Studio; project: ProjectMeta; tpl: (typeof TEMPLATES)[string]; draft: any; dirty: boolean; save: (quiet?: boolean) => Promise<boolean>; onIndex: (i: StudioIndex) => void; getBlob: (p: string) => Promise<Blob | null>; onClose: () => void };

function Checks({ list }: { list: string[] }) {
  if (!list.length) return <p className="rounded-lg border border-emerald-400/30 bg-emerald-400/5 px-3 py-2.5 text-[13px] text-emerald-100">Everything needed for this template is filled in.</p>;
  return (
    <div className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2.5 text-[13px] text-amber-100">
      <b>Check before you send this to anyone:</b>
      <ul className="mt-1 list-disc pl-5">{list.map((w) => <li key={w}>{w}</li>)}</ul>
    </div>
  );
}

function ExportDialog({ studio, project, tpl, draft, dirty, save, onIndex, getBlob, onImported, onClose }: Common & { onImported: (content: any, pictures: number) => void }) {
  const toast = useToast();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  // Import: a ZIP made by Export, read on this device; its content and pictures go into this project.
  const [mode, setMode] = useState<"export" | "import">("export");
  const [zipIn, setZipIn] = useState<SiteZip | null>(null), [zipName0, setZipName0] = useState(""), [zipErr, setZipErr] = useState(""), [step, setStep] = useState("");
  const pick = async (f: File | undefined) => {
    setZipIn(null); setZipErr(""); setZipName0(f?.name || ""); if (!f) return;
    setStep("Reading the ZIP");
    try {
      const z = await readSiteZip(f);
      if (z.template !== project.template) throw new Error(`This ZIP is a ${TEMPLATES[z.template]?.name || z.template} site, and this project is a ${tpl.name} one. Open (or create) a ${TEMPLATES[z.template]?.name || z.template} project and import it there.`);
      setZipIn(z);
    } catch (e: any) { setZipErr(e?.message || "Couldn't read that file."); }
    setStep("");
  };
  const load = async () => {
    if (!zipIn) return;
    setBusy(true);
    try {
      // Pictures the project already has (the same file name) are left as they are.
      const need: typeof zipIn.assets = [];
      for (const a of zipIn.assets) { setStep("Checking pictures"); if (!(await getBlob(a.path).catch(() => null))) need.push(a); }
      await studio.importAssets(project.id, need, (i, n) => setStep(`Adding picture ${i + 1} of ${n}`));
      onImported(zipIn.content, zipIn.assets.length);
    } catch (e) { toast(explain(e), "bad"); setBusy(false); setStep(""); }
  };
  const checks = tpl.checks?.(draft) || [];
  const go = async () => {
    setBusy(true);
    try {
      if (dirty && !(await save(true))) { setBusy(false); return; }
      const next = project.version + 1;
      const { files, warnings } = await buildSite({ ...(project.diy ? { diy: diyCode(project.diy.num) } : {}), template: tpl, content: draft, name: project.name, version: next, includeContent: true, getAsset: getBlob });
      const blob = await zipSite(files);
      downloadBlob(blob, zipName(project.name, next));
      const { index } = await studio.recordExport(project.id, { kind: "zip", note: note.trim() }, draft, "exported");
      onIndex(index);
      toast(warnings.length ? `ZIP downloaded with ${warnings.length} missing image(s).` : `v${next} downloaded`, warnings.length ? "bad" : "ok");
      onClose();
    } catch (e) {
      toast(explain(e), "bad");
      setBusy(false);
    }
  };
  const tabs = (
    <div role="tablist" aria-label="Export or import" className="inline-flex self-start rounded-lg border border-ink-700 p-0.5 text-[13px]">
      {(["export", "import"] as const).map((m) => <button key={m} type="button" role="tab" aria-selected={mode === m} disabled={busy} className={`rounded-md px-3 py-1.5 font-semibold ${mode === m ? "bg-ink-700 text-ink-50" : "text-ink-300 hover:text-ink-100"}`} onClick={() => setMode(m)}>{m === "export" ? "Export" : "Import"}</button>)}
    </div>
  );
  if (mode === "import") return (
    <Modal title="Export / Import ZIP" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-pri" disabled={busy || !zipIn} onClick={load}>{busy ? (step || "Loading") + "…" : "Load into this project"}</button></>}>
      {tabs}
      <p className="text-sm text-ink-300">Choose a ZIP that was made with Export. Its content and pictures are loaded into this project's editor. The pages and scripts inside the ZIP are not used: the Studio builds those itself.</p>
      <Field label="Site ZIP" htmlFor="im-zip"><input id="im-zip" type="file" accept=".zip,application/zip" className="input" disabled={busy} onChange={(e) => pick(e.target.files?.[0])} /></Field>
      {step && !busy && <p role="status" className="hint">{step}…</p>}
      {zipErr && <p role="alert" className="rounded-lg border border-red-400/40 bg-red-400/5 px-3 py-2.5 text-[13px] text-red-200">{zipErr}</p>}
      {zipIn && <div aria-label="ZIP contents" className="rounded-lg border border-ink-700 px-3 py-2.5 text-[13px] text-ink-200">
        <b className="text-ink-50">{zipIn.name || zipName0}</b>{zipIn.version ? ` · v${zipIn.version}` : ""}{zipIn.exportedAt && !isNaN(+new Date(zipIn.exportedAt)) ? ` · exported ${new Date(zipIn.exportedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}` : ""}
        <div className="mt-0.5 text-ink-400">{tpl.name} site · {zipIn.assets.length} picture{zipIn.assets.length === 1 ? "" : "s"}{zipIn.missing.length ? ` · ${zipIn.missing.length} picture${zipIn.missing.length === 1 ? "" : "s"} named in the content but not in the ZIP` : ""}</div>
      </div>}
      {zipIn && <p className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2.5 text-[13px] text-amber-100">This replaces what is in the editor now. Nothing is saved until you press <b>Save</b>, so your saved version stays if you leave without saving{dirty ? "; your unsaved changes would be lost" : ""}. Earlier versions also stay in History.</p>}
    </Modal>
  );
  return (
    <Modal title="Export / Import ZIP" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-pri" disabled={busy} onClick={go}>{busy ? "Building…" : `Download v${project.version + 1}`}</button></>}>
      {tabs}
      <p className="text-sm text-ink-300">The ZIP is a complete website: every page, your content and images, and the site's own Picaffectz Web Studio at <code className="font-mono text-xs">{adminFile(draft)}</code>. Upload it to any GitHub repository to put it online.</p>
      <Checks list={checks} />
      <Leftovers templateId={tpl.id} content={draft} onFix={onClose} />
      <Field label="Version note (optional)" htmlFor="ex-note"><input id="ex-note" className="input" placeholder="e.g. Sent to client for review" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      {dirty && <p className="hint">Your unsaved changes are saved first.</p>}
    </Modal>
  );
}

function PublishDialog({ studio, project, tpl, draft, dirty, save, onIndex, getBlob, session, onClose }: Common & { session: Session }) {
  const toast = useToast();
  const [t, setT] = useState<PublishTarget>(project.publish || { owner: session.cfg.owner, repo: slugify(project.name), branch: "main" });
  const [withContent, setWithContent] = useState(!project.publish);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<PublishTarget | null>(null);
  const [admin, setAdmin] = useState("studio.html");
  const [login, setLogin] = useState<string | null>(ghPublish.login() || null);
  const [step, setStep] = useState("");
  const [result, setResult] = useState<{ created: boolean; pages: { url: string | null; turnedOn: boolean; error?: string } } | null>(null);
  const demo = studio.repo.demo;
  // Email sign-in for the site's admin page: possible when the Studio's database keeps a GitHub token (Publish from any device). On unless switched off.
  const [way, setWay] = useState<{ api: string; scope: string } | null>(null), [mailIn, setMailIn] = useState(true), [people, setPeople] = useState(""), [linked, setLinked] = useState<string[] | null>(null);
  useEffect(() => { if (demo || project.host) return; (async () => { const hc = await loadStudioHost().catch(() => null); if (!hc || hc.kind !== "cloudflare" || !cfSess.load(hc.api)) return; const i = await cfInfoDb(hc.api); if (i.gh && (i.v || 0) >= 108) setWay({ api: hc.api, scope: "studio:" + hc.studio }); })(); }, []);
  // Who already signs in to this site's admin page (a site published before): shown as names, not asked again.
  const [known, setKnown] = useState<{ email: string; role: string }[] | null>(null);
  useEffect(() => { if (!way) return; cfCallDb<any>(way.api, "/site/people?scope=" + encodeURIComponent(way.scope) + "&site=" + encodeURIComponent(project.id)).then((r) => setKnown(r?.linked ? r.people || [] : null)).catch(() => setKnown(null)); }, [way]);
  // A new project publishes under the publishing account once it's connected.
  useEffect(() => { if (login && !project.publish && t.owner === session.cfg.owner) setT((x) => ({ ...x, owner: login })); }, [login]);
  const checks = tpl.checks?.(draft) || [];
  const go = async () => {
    if (!t.owner.trim() || !t.repo.trim()) return toast("Fill in the GitHub owner and repository.", "bad");
    setBusy(true);
    try {
      if (dirty && !(await save(true))) { setBusy(false); return; }
      const target = { owner: t.owner.trim(), repo: t.repo.trim().replace(/\s+/g, "-"), branch: t.branch.trim() || "main" };
      const token = ghPublish.token(session.token);
      setStep("Checking the repository…");
      const created = await ensureRepo(token, target.owner, target.repo, `${project.name}: website made with Picaffectz Studio`);
      const repo = new GitHubRepo(target, token);
      await repo.check();
      setStep("Uploading the site…");
      const next = project.version + 1;
      // Keeping the site's own content keeps its own admin page name too.
      const live = withContent ? null : await repo.getJSON("content.json").catch(() => null);
      // Photos already in the repository stay put: only new ones are uploaded, so publishing a shop full of photos is quick.
      const keep = withContent ? new Set(await repo.list("assets/").catch(() => [] as string[])) : undefined;
      // Email sign-in: the database is told which repository this site is and who may sign in; the admin page then asks for an email, not a token.
      let signin: SiteSignin | undefined;
      if (way && mailIn) {
        setStep("Setting up email sign-in for the admin page…");
        try {
          const r = await cfCallDb<any>(way.api, "/site/link?scope=" + encodeURIComponent(way.scope), { method: "POST", body: JSON.stringify({ site: project.id, repo: `${target.owner}/${target.repo}`, emails: known?.length ? [] : people.split(/[,;\s]+/).filter(Boolean) }) });
          signin = { api: way.api, site: project.id, ...target }; setLinked(r.people || []);
        } catch (e: any) { toast(`Email sign-in wasn't set up (${e?.message || e}). The admin page will ask for a GitHub token on each device.`, "bad"); }
        setStep("Uploading the site…");
      }
      const { files, warnings, admin } = await buildSite({ ...(project.diy ? { diy: diyCode(project.diy.num) } : {}), signin, template: tpl, content: draft, name: project.name, version: next, includeContent: withContent, getAsset: getBlob, admin: live ? adminFile(live.data) : undefined, headContent: live?.data, base: `https://${target.owner}.github.io/${target.repo === `${target.owner}.github.io` ? "" : target.repo + "/"}`, keep });
      await publishSite(repo, files, `Publish v${next} from Site Studio${note.trim() ? `: ${note.trim()}` : ""}`, admin);
      setAdmin(admin);
      // The repository joins the list the database may publish to with its kept GitHub token (Hostings → Publish from any
      // device → Update GitHub sites), checked with GitHub there and then.
      if (way) {
        setStep("Adding the repository for publishing from any device…");
        try {
          const r = await cfCallDb<any>(way.api, "/gh/register?scope=" + encodeURIComponent(way.scope), { method: "POST", body: JSON.stringify({ repo: `${target.owner}/${target.repo}` }) });
          if (r?.github && r.github !== 200) toast(`The GitHub token the database keeps ${r.github === 401 ? "is rejected by GitHub (expired?)" : "can't see " + target.owner + "/" + target.repo}. Give it access, then Settings → Hostings → Publish from any device → Update GitHub sites.`, "bad");
        } catch { /* not an Administrator, or an older database: Update GitHub sites does it */ }
      }
      setStep("Turning on GitHub Pages…");
      const pages = await ensurePages(token, target.owner, target.repo, target.branch);
      setResult({ created, pages });
      // Remember what the site holds now, so later edits in the site's own CMS are recognised and pulled back in.
      // A Netlify-hosted project stays in step with Supabase, so a GitHub copy doesn't touch its sync record.
      const siteSha = withContent && !project.host ? (await repo.getText("content.json").catch(() => null))?.sha : undefined;
      const { index } = await studio.recordExport(project.id, { kind: "github", note: note.trim(), target: `${target.owner}/${target.repo}` }, draft, "published", target, siteSha);
      onIndex(index);
      if (warnings.length) toast(`Published with ${warnings.length} missing image(s).`, "bad");
      setDone(target);
    } catch (e) {
      toast(explain(e), "bad");
    }
    setStep("");
    setBusy(false);
  };
  if (done) {
    const url = `https://${done.owner}.github.io/${done.repo === `${done.owner}.github.io` ? "" : done.repo + "/"}`;
    return (
      <Modal title="Published" onClose={onClose} footer={<button className="btn btn-pri" onClick={onClose}>Done</button>}>
        <p className="text-sm text-ink-300">v{project.version} is committed to <b className="text-ink-100">{done.owner}/{done.repo}</b>{result?.created ? " (a new repository the Studio just created)" : ""}.</p>
        {linked && <p className="rounded-lg border border-emerald-400/30 bg-emerald-400/5 px-3 py-2.5 text-[13px] text-emerald-100">The admin page signs in with an email code on any device. Who can sign in: {linked.join(", ")}.</p>}
        <ol className="list-decimal space-y-2 pl-5 text-sm text-ink-200">
          {result?.pages.error || (!result?.pages.url && !result?.pages.turnedOn)
            ? <li>Turn on GitHub Pages once{result?.pages.error ? ` (the Studio couldn't: ${result.pages.error})` : ""}: in <a className="text-brand-300 underline" href={`https://github.com/${done.owner}/${done.repo}/settings/pages`} target="_blank" rel="noopener">{done.owner}/{done.repo} → Settings → Pages ↗</a>, choose <b>Deploy from a branch → {done.branch} / (root)</b> and save.</li>
            : <li>GitHub Pages is {result?.pages.turnedOn ? "now switched on" : "on"} for this repository. Nothing to set up.</li>}
          <li>The site goes live about a minute after each publish at <a className="font-semibold text-brand-300 underline" href={url} target="_blank" rel="noopener">{url}</a>.</li>
          <li>The site's own Picaffectz Web Studio is at <a className="font-semibold text-brand-300 underline" href={url + admin} target="_blank" rel="noopener">{url}{admin}</a>. Give the owner a token for that repository only.</li>
        </ol>
      </Modal>
    );
  }
  return (
    <Modal title="Publish to GitHub" desk onClose={onClose} locked={busy} footer={<><button className="btn" disabled={busy} onClick={onClose}>Cancel</button><button className="btn btn-pri" disabled={busy || demo} onClick={go}>{busy ? "Publishing…" : `Publish v${project.version + 1}`}</button></>}>
      {demo ? <p className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2.5 text-[13px] text-amber-100">Publishing needs a real GitHub login. Exit the demo and connect your repository to use it.</p>
        : <p className="max-w-[80ch] text-sm text-ink-300">Publishes the whole site to a GitHub repository in one go. If the repository doesn't exist yet, the Studio creates it, and it switches on GitHub Pages for you.</p>}
      {/* On a desktop: where it goes and what it sends on the left; who signs in to its admin page, and what to check, on the right. */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,.9fr)]">
      <div className="flex min-w-0 flex-col gap-4">
      {!demo && <section className="flex flex-col gap-3 rounded-xl border border-ink-700 bg-ink-950 p-4" aria-label="GitHub account"><GitHubPublishAccount session={session} onLogin={setLogin} />
        {!login && <p className="text-[13px] text-ink-400">Without a publishing token the Studio uses its own login, which can only publish to repositories that already exist and that its token includes.</p>}</section>}
      {project.host && !demo && <p className="rounded-lg border border-sky-400/30 bg-sky-400/5 px-3 py-2.5 text-[13px] text-sky-100">This site is live on {project.host.kind === "cloudflare" ? "Cloudflare" : "Netlify"}. Publishing here makes or updates a separate GitHub copy (for example a backup, or a GitHub Pages version). The hosted site, its content in the database and the Studio's live-site sync aren't changed.</p>}
      <section className="flex flex-col gap-3 rounded-xl border border-ink-700 bg-ink-950 p-4" aria-label="Repository">
      <b className="text-sm">Repository</b>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Owner" htmlFor="pb-o"><input id="pb-o" className="input" value={t.owner} onChange={(e) => setT({ ...t, owner: e.target.value })} /></Field>
        <Field label="Repository" htmlFor="pb-r"><input id="pb-r" className="input" value={t.repo} onChange={(e) => setT({ ...t, repo: e.target.value })} /></Field>
        <Field label="Branch" htmlFor="pb-b"><input id="pb-b" className="input" value={t.branch} onChange={(e) => setT({ ...t, branch: e.target.value })} /></Field>
      </div>
      {t.owner.trim() && t.repo.trim() && <p className="hint">The site's address: <span className="font-mono text-ink-200">https://{t.owner.trim()}.github.io/{t.repo.trim().replace(/\s+/g, "-")}/</span></p>}
      </section>
      <section className="flex flex-col gap-2 rounded-xl border border-ink-700 bg-ink-950 p-4" aria-label="What is sent">
      <Toggle id="pb-content" label="Replace the site's content with this version" checked={withContent} onChange={setWithContent} />
      <p className="hint">{withContent ? "Overwrites content.json and images on the site, including any edits made in the site's own Picaffectz Web Studio." : "Updates pages, design code and the Picaffectz Web Studio only. Content edited in the site's own Picaffectz Web Studio is kept. Use Details → Import from site to bring those edits here."}</p>
      <Field label="Version note (optional)" htmlFor="pb-note"><input id="pb-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </section>
      </div>
      <div className="flex min-w-0 flex-col gap-4">
      {step && <p className="rounded-xl border border-brand-500/40 bg-brand-500/10 px-3 py-2.5 text-[13px] text-brand-200" aria-live="polite">{step}</p>}
      <Checks list={checks} />
      <Leftovers templateId={tpl.id} content={draft} onFix={onClose} />
      {way ? <section className="flex flex-col gap-2 rounded-xl border border-ink-700 bg-ink-950 p-4" aria-label="Admin page sign-in">
        <Toggle id="pb-mailin" label="Sign in to the admin page with an email code" checked={mailIn} onChange={setMailIn} />
        <p className="hint">{mailIn ? "The site's admin page asks for an email and a 6-digit code, on any device. No GitHub token or password to set up there: this Studio's database saves the changes to the repository." : "The admin page asks each device for a GitHub token, a username and a password."}</p>
        {mailIn && (known && known.length > 0 ? <div className="flex flex-col gap-1.5">
          <span className="label">Who signs in</span>
          <div className="flex flex-wrap gap-1.5">{known.map((x) => <span key={x.email} className="inline-flex items-center gap-1.5 rounded-full border border-ink-600 bg-ink-900 px-3 py-1 text-[13px] text-ink-100"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-emerald-400" />{x.email}{x.role === "owner" && <span className="text-[11px] text-ink-400">Administrator</span>}</span>)}</div>
          <p className="hint">To add or remove people, open the site's admin page → Settings → Role Management.</p>
        </div> : <Field label="Who else can sign in (emails, optional)" htmlFor="pb-people" hint="You are added by yourself. More people can be added later in the admin page: Settings → Role Management."><input id="pb-people" className="input" placeholder="client@example.com, editor@example.com" value={people} onChange={(e) => setPeople(e.target.value)} /></Field>)}
      </section> : !demo && <section className="flex flex-col gap-2 rounded-xl border border-ink-700 bg-ink-950 p-4 text-[13px]" aria-label="Admin page sign-in">
        <b className="text-sm">Admin page sign-in</b>
        <p className="text-ink-400">{project.host ? "This site is hosted elsewhere: its admin page signs in through its own host." : "The admin page will ask each device for a GitHub token. For email-code sign-in on any device, put your Studio's database on Cloudflare, sign in to it on this device and turn on Publish from any device (Settings → Hostings)."}</p>
      </section>}
      </div>
      </div>
    </Modal>
  );
}

function HistoryDialog({ studio, project, tpl, getBlob, onLoad, onClose }: Omit<Common, "draft" | "dirty" | "save" | "onIndex"> & { onLoad: (c: any) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(0);
  const act = async (e: ExportRec, kind: "load" | "zip") => {
    setBusy(e.version);
    try {
      const c = await studio.loadSnapshot(project.id, e.version);
      if (!c) throw new Error("That version's snapshot is missing.");
      if (kind === "load") onLoad(c);
      else {
        const { files } = await buildSite({ ...(project.diy ? { diy: diyCode(project.diy.num) } : {}), template: tpl, content: c, name: project.name, version: e.version, includeContent: true, getAsset: getBlob });
        downloadBlob(await zipSite(files), zipName(project.name, e.version));
      }
    } catch (x) {
      toast(explain(x), "bad");
    }
    setBusy(0);
  };
  return (
    <Modal title="Export history" wide onClose={onClose}>
      {!project.exports.length ? <p className="text-sm text-ink-300">Nothing exported yet. Each export saves a snapshot of the content, so you can download or re-edit any version later.</p> : (
        <ol className="flex flex-col gap-2">
          {project.exports.map((e) => (
            <li key={e.version + e.at} className="flex flex-wrap items-center gap-3 rounded-xl border border-ink-700 bg-ink-950 px-4 py-3">
              <span className="font-display text-lg font-extrabold tabular-nums">v{e.version}</span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">{e.kind === "github" ? `Published to ${e.target}` : e.kind === "netlify" || e.kind === "cloudflare" ? `Published to ${e.kind === "cloudflare" ? "Cloudflare" : "Netlify"} (${e.target})` : "ZIP download"}{e.note ? ` · ${e.note}` : ""}</div>
                <div className="text-xs text-ink-400" title={fmtDate(e.at)}>{fmtDate(e.at)} · {timeAgo(e.at)}</div>
              </div>
              <button className="btn btn-sm" disabled={!!busy} onClick={() => act(e, "zip")}>{busy === e.version ? "Working…" : "Download"}</button>
              <button className="btn btn-sm" disabled={!!busy} onClick={() => act(e, "load")}>Load into editor</button>
            </li>
          ))}
        </ol>
      )}
    </Modal>
  );
}

function DetailsDialog({ studio, index, project, session, onIndex, onImported, onClose }: { studio: Studio; index: StudioIndex; project: ProjectMeta; session: Session; onIndex: (i: StudioIndex) => void; onImported: (c: any) => void; onClose: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [f, setF] = useState({ name: project.name, client: project.client, category: project.category, notes: project.notes, status: project.status });
  const [busy, setBusy] = useState("");
  const saveMeta = async () => {
    if (!f.name.trim()) return toast("The project needs a name.", "bad");
    setBusy("save");
    try { onIndex(await studio.updateMeta(project.id, { ...f, name: f.name.trim() })); toast("Details saved"); onClose(); } catch (e) { toast(explain(e), "bad"); setBusy(""); }
  };
  const [link, setLink] = useState<PublishTarget>({ owner: session.cfg.owner, repo: "", branch: "main" });
  const linkSite = async () => {
    const t = { owner: link.owner.trim(), repo: link.repo.trim().replace(/^.*github\.com\/[^/]+\//, "").replace(/\.git$|\/$/g, ""), branch: link.branch.trim() || "main" };
    if (!t.owner || !t.repo) return toast("Fill in the owner and repository.", "bad");
    setBusy("link");
    try {
      const site = new GitHubRepo(t, ghPublish.token(session.token));
      const f = await site.getJSON("content.json");
      if (!f) throw new Error(`${t.owner}/${t.repo} has no content.json. Is it a site exported from Site Studio?`);
      const info = await site.getJSON<{ template?: string }>("cms/site.json").catch(() => null);
      if (info?.data?.template && info.data.template !== project.template) throw new Error(`That site uses the ${info.data.template} template, and this project is a ${project.template}.`);
      onIndex(await studio.updateMeta(project.id, { publish: t, status: "published" }, `Link ${t.owner}/${t.repo}`));
      const r = await studio.importFromSite(project.id, site);
      onIndex(r.index);
      onImported(r.content);
      toast(`Linked to ${t.owner}/${t.repo} and loaded its live content.`);
      onClose();
    } catch (e) { toast(explain(e), "bad"); setBusy(""); }
  };
  const importSite = async () => {
    if (!project.publish && !project.host) return;
    if (!(await confirm("Pull content from the live site?", "This replaces the Studio's copy of the content with what's live on the site now, including edits made in the site's own Picaffectz Web Studio.", "Pull"))) return;
    setBusy("import");
    try {
      const r = await studio.importFromSite(project.id, siteRepoFor(project, session.token)!);
      onIndex(r.index);
      onImported(r.content);
      toast(r.missing.length ? `Imported. ${r.missing.length} image(s) weren't found on the site.` : "Imported from the site");
      onClose();
    } catch (e) { toast(explain(e), "bad"); setBusy(""); }
  };
  return (
    <Modal title="Project details" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-pri" disabled={!!busy} onClick={saveMeta}>{busy === "save" ? "Saving…" : "Save details"}</button></>}>
      <Field label="Name" htmlFor="d-name"><input id="d-name" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Client" htmlFor="d-client"><input id="d-client" className="input" value={f.client} onChange={(e) => setF({ ...f, client: e.target.value })} /></Field>
        <Field label="Category" htmlFor="d-cat"><select id="d-cat" className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}><option value="">No category</option>{index.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
      </div>
      <Field label="Status" htmlFor="d-status"><select id="d-status" className="input" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as ProjectMeta["status"] })}><option value="draft">Draft</option><option value="exported">Exported</option><option value="published">Published</option></select></Field>
      <Field label="Notes" htmlFor="d-notes"><textarea id="d-notes" className="input min-h-[80px]" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      <div className="rounded-xl border border-ink-700 bg-ink-950 p-4 text-sm">
        <div className="font-bold">Published site</div>
        {project.publish || project.host ? (
          <>
            <p className="mt-1 text-ink-300">{project.host ? <>{project.host.kind === "cloudflare" ? "Cloudflare" : "Netlify"}: <a className="underline" href={siteAddress(project.host)} target="_blank" rel="noopener">{siteAddress(project.host)}</a> · content in {project.host.cf ? "Cloudflare" : "Supabase"}</> : <>{project.publish!.owner}/{project.publish!.repo} on {project.publish!.branch}</>}</p>
            <p className="hint mt-2">Kept in step automatically: edits published from the site's own Picaffectz Web Studio come into this project when you open the Studio or this project{project.syncedAt ? ` (last in step ${timeAgo(project.syncedAt)})` : ""}. If both sides changed, you choose which to keep.</p>
            <button type="button" className="btn btn-sm mt-3" disabled={!!busy || studio.repo.demo} onClick={importSite}>{busy === "import" ? "Importing…" : "Pull from the live site now"}</button>
          </>
        ) : (
          <>
            <p className="mt-1 text-ink-400">Not linked yet. Publish to GitHub links it, or link a site that's already live (for example one you uploaded from a ZIP) to keep it in step from here on.</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <Field label="Owner" htmlFor="ln-o"><input id="ln-o" className="input" value={link.owner} onChange={(e) => setLink({ ...link, owner: e.target.value })} /></Field>
              <Field label="Repository" htmlFor="ln-r"><input id="ln-r" className="input" placeholder="kasa-katha" value={link.repo} onChange={(e) => setLink({ ...link, repo: e.target.value })} /></Field>
              <Field label="Branch" htmlFor="ln-b"><input id="ln-b" className="input" value={link.branch} onChange={(e) => setLink({ ...link, branch: e.target.value })} /></Field>
            </div>
            <button type="button" className="btn btn-sm mt-3" disabled={!!busy || studio.repo.demo} onClick={linkSite}>{busy === "link" ? "Linking…" : "Link and load its live content"}</button>
          </>
        )}
      </div>
      <p className="hint">Created {fmtDate(project.createdAt)} · last edited {timeAgo(project.updatedAt)}</p>
    </Modal>
  );
}
