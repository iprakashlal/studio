import { sampleFor } from "../lib/themesample";
import { siteDnaFor } from "../themes/dnapos";
import { newSeed } from "../themes/dna";
import { fillPhotos, findPhotos, photosUsed, photoWords } from "../lib/photoset";
import { eventSample } from "../lib/eventcopy";
import { DesignsTab, useDrafts } from "./DesignsTab";
import { QueriesTab, useNewQueries } from "./QueriesTab";
import { useEffect, useMemo, useState } from "react";
import { THEMES } from "../themes/catalog";
import { limitThemes } from "../themes/limit";
import { ThemeGallery } from "../themes/ThemeGallery";
import { anyThemeById as themeById } from "../themes/codes";
import { dashStats } from "../lib/dashstats";
import { TEMPLATES, TEMPLATE_LIST } from "../schema";
import { Head, QuickOverview, QuickSetup } from "./QuickTiles";
import { FlipModal } from "../ui/FlipModal";
import { CATEGORY_COLORS, type CategoryRec, type ProjectMeta, type Studio, type StudioIndex } from "../lib/studio";
import { explain } from "../lib/repo";
import { siteAddress, siteRepoFor } from "../lib/hosting";
import { loadManifest, loadStarter, type Manifest } from "../lib/exporter";
import { slugify, timeAgo } from "../lib/util";
import { DiyPill, Empty, Field, Logo, Modal, useConfirm, useToast } from "../ui/kit";
import { designHost, diyBriefs, diyCode, diyDecline } from "../lib/designapi";
import { ClientDetails } from "./DiyClientDetails";
import { projectPlan, teardownProject } from "../lib/teardown";
import { TeardownDialog } from "./TeardownDialog";
import { BrandMark } from "../lib/brand";
import { SandIntro } from "../ui/SandIntro";
import { PAY_STATES, PayNote, usePayHidden } from "./PayNote";
import { BentoGroup, ProTable } from "./ProjectViews";
import { loadHostConfig } from "../lib/studiohost";
import { rvSummary, type RvSummary } from "../lib/approvals";
import { DOC_ACCEPT, DOC_KINDS, DOC_MAX_MB, fileDoc, pairPics } from "../lib/doctext";
import { checkDoc, docText, type ProjectDoc } from "../lib/projectdoc";
import { fillFromDoc } from "../lib/docfill";
import { sheetDocx, sheetTxt, sheetXlsx, SHEET_KIND } from "../lib/detailsheet";
import { readDesignSettings } from "../lib/designs";
import { REF_EXT, REF_NAME, type Kind as LookKind, type RefExt } from "../lib/designlook";

const STATUS: Record<ProjectMeta["status"], { label: string; cls: string }> = {
  draft: { label: "Draft", cls: "border-ink-500 text-ink-300" },
  exported: { label: "Exported", cls: "border-sky-400/60 text-sky-200" },
  published: { label: "Published", cls: "border-emerald-400/60 text-emerald-200" },
};

/** What the client said on the project's review link, in two lines: the decision, then their latest words. Opens the replies. */
/** The project's logo (or icon) in the card's housing, when one was uploaded; otherwise its initials. */
const markCache = new Map<string, string>();
export function ProjectMark({ studio, p, acc, cls = "h-11 w-11 rounded-2xl text-[15px]" }: { studio: Studio; p: ProjectMeta; acc: string; /** Size, corners and letter size. */ cls?: string }) {
  const key = p.id + "|" + (p.contentAt || p.updatedAt), [src, setSrc] = useState<string>(markCache.get(key) ?? "");
  useEffect(() => {
    if (markCache.has(key)) { setSrc(markCache.get(key)!); return; }
    if (studio.repo.demo) return; let on = true, url = "";
    (async () => {
      try {
        const c = await studio.loadContent(p.id), B = c?.brand || {}, raw = p.template === "portfolio" ? B.icon || B.logo : B.logo || B.icon;
        // An uploaded picture is saved as { path: "assets/uploads/…", alt }; a plain address is also accepted.
        const f = typeof raw === "string" ? raw : String(raw?.path || raw?.url || raw?.src || "");
        if (!f) { markCache.set(key, ""); return; }
        if (/^(https?:|data:image\/)/.test(f)) url = f; else { const b = await studio.assetBlob(p.id, f); if (b) {
            // A stored file can come back typed as a generic download: give it the picture type its name says, so the page can draw it.
            const ext = (f.split("?")[0].match(/\.([a-z0-9]+)$/i)?.[1] || "png").toLowerCase(), mime = { svg: "image/svg+xml", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", avif: "image/avif", ico: "image/x-icon" }[ext] || "image/png";
            url = URL.createObjectURL(/^image\//.test(b.type) ? b : new Blob([b], { type: mime }));
          } }
        markCache.set(key, url); if (on) setSrc(url);
      } catch { /* initials stay */ }
    })();
    return () => { on = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const initials = (p.name.trim().match(/\b[\p{L}\p{N}]/gu) || ["•"]).slice(0, 2).join("").toUpperCase();
  return src
    ? <span aria-hidden className={`block flex-none overflow-hidden border border-ink-700 bg-ink-800 ${cls}`}><img src={src} alt="" className="h-full w-full object-cover" onError={() => setSrc("")} /></span>
    : <span aria-hidden className={`grid flex-none place-items-center font-display font-extrabold ${cls}`} style={{ background: `${acc}26`, color: acc }}>{initials}</span>;
}
/** Pro table: the payment marker as a pill (its current state, or dots when hidden on this device); opens the note. */
function PayPill({ p, onOpen }: { p: ProjectMeta; onOpen: () => void }) {
  const hidden = usePayHidden("p:" + p.id), cur = PAY_STATES.find((x) => x.id === (p.pay?.state || "")) || PAY_STATES[0];
  return <button type="button" onClick={onOpen} title={hidden ? "Payment and note (hidden on this device)" : p.pay?.note ? `Note: ${p.pay.note}` : "Payment and note"} className={`chip h-7 w-[6.9rem] justify-center gap-1 whitespace-nowrap px-2 text-[11.5px] hover:bg-ink-800 ${hidden ? "border-ink-600 text-ink-400" : cur.cls}`}>
    {hidden ? "• • •" : <><i aria-hidden className={`h-1.5 w-1.5 rounded-full ${cur.dot}`} />{cur.label}</>}{p.pay?.note && !hidden && <span aria-hidden className="text-[11px] opacity-70">✎</span>}
  </button>;
}
/** A project that isn't published anywhere yet says what to do next. */
function NextStep({ p, onPublish }: { p: ProjectMeta; onPublish: (e?: React.MouseEvent) => void }) {
  if (p.host || p.publish) return null;
  return (
    <div className="relative z-10 flex items-center justify-between gap-2 rounded-xl border border-amber-400/30 bg-amber-400/5 px-3 py-2" aria-label="Next step">
      <span className="text-[13px] text-amber-100">Next: publish this site</span>
      <button type="button" className="btn btn-pri btn-sm" onClick={onPublish}>Publish</button>
    </div>);
}
function Feedback({ s, id }: { s: RvSummary; id: string }) {
  const look = s.status === "approved" ? { cls: "border-emerald-400/40 bg-emerald-400/5", ic: "bg-emerald-400/20 text-emerald-200", head: "Approved", d: "M5 12.5l4.5 4.5L19 7.5" }
    : s.status === "changes" ? { cls: "border-amber-400/40 bg-amber-400/5", ic: "bg-amber-400/20 text-amber-200", head: "Changes requested", d: "M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4" }
    : { cls: "border-ink-700 bg-ink-850/60", ic: "bg-ink-700 text-ink-300", head: s.comments ? "In review" : "Waiting for the client", d: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" };
  const when = s.status === "open" ? (s.last ? timeAgo(s.last.created_at) : "shared " + timeAgo(s.created_at)) : timeAgo(s.decided_at || s.created_at);
  return (
    <a href={`#/p/${id}`} onClick={() => { try { sessionStorage.setItem("site-studio:open-approve", id); } catch { /* private mode */ } }} data-fb={s.status}
      className={`relative z-10 flex items-start gap-2.5 rounded-xl border px-3 py-2 text-[13px] transition hover:border-ink-400 ${look.cls}`} aria-label="Client feedback" title="Open the review link's comments">
      <span className={`mt-0.5 grid h-6 w-6 flex-none place-items-center rounded-full ${look.ic}`}><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={look.d} /></svg></span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <b className="text-ink-100">{look.head}</b>
          {s.status !== "open" && s.decided_by && <span className="truncate text-ink-300">by {s.decided_by}</span>}
          <span className="text-ink-400">· {when}</span>
          {s.waiting && <span className="chip border-brand-400/60 px-1.5 py-0 text-[11px] text-brand-200">Reply due</span>}
          {s.comments > 0 && <span className="ml-auto flex-none text-[12px] text-ink-400" title={`${s.comments} from the client`}>{s.comments} 💬</span>}
        </span>
        {s.last?.body && <span className="mt-0.5 line-clamp-2 block text-ink-300">“{s.last.body}”{s.status === "open" || s.last.who !== s.decided_by ? <span className="text-ink-500"> — {s.last.who}</span> : null}</span>}
      </span>
    </a>
  );
}

/** Last live-site check per project, so going back and forth doesn't re-check every time. */
const checked = new Map<string, number>();

/** A starter still carrying its sample business name. */
const starterBrand = (c: any) => /^Picaffectz\b/.test(String(c?.brand?.name || ""));
/** Every text in content that names `from`, naming `to` instead (a copy). */
const renameAll = (c: any, from: string, to: string): any => {
  const walk = (v: any): any => typeof v === "string" ? v.split(from).join(to) : Array.isArray(v) ? v.map(walk) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : v;
  return walk(c);
};

/** A summary that only repeats the project's name (or its client's), as older portfolio summaries did ("Hisham Sait" under
 *  "Hisham"): not shown, since the card's title already says it. */
function sameAsName(summary: string, ...names: string[]): boolean {
  const n = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(), s = n(summary);
  if (!s || s.split(" ").length > 4) return false;
  return names.some((x) => { const m = n(x || ""); return !!m && (s === m || s.startsWith(m + " ") || m.startsWith(s + " ")); });
}

export function Dashboard({ studio, index, onIndex, token, hid = () => false, max = {}, only, designsTab = "", under }: { /** Shown under the page's buttons, at the right (Role Management's "View as"). */ under?: React.ReactNode; designsTab?: "" | "previews" | "queries"; studio: Studio; index: StudioIndex; onIndex: (i: StudioIndex) => void; token: string; /** Features a partner hid in this client Studio. */ hid?: (key: string) => boolean; /** The most sites of each template this client Studio may have. */ max?: Record<string, number>; /** One template's own page (#/type/<id>): every card of that type. */ only?: string }) {
  // A template is on offer when it isn't hidden and the Studio hasn't reached its limit for that type.
  const countOf = (t: string) => index.projects.filter((p) => p.template === t).length;
  const room = (t: string) => max[t] === undefined || countOf(t) < max[t];
  const offered = TEMPLATE_LIST.filter((t) => !hid("tpl-" + t.id) && room(t.id));
  const full = TEMPLATE_LIST.filter((t) => !hid("tpl-" + t.id) && !room(t.id));
  const canNew = !hid("new") && offered.length > 0;
  const toast = useToast();
  const [live, setLive] = useState<Record<string, "checking" | "pulled" | "conflict">>({});
  // What clients said on their review links (a Studio on Cloudflare keeps those), for the cards.
  const [fb, setFb] = useState<Record<string, RvSummary>>({});
  const ids = index.projects.map((p) => p.id).join(",");
  useEffect(() => {
    if (studio.repo.demo || !ids) return; let on = true;
    loadHostConfig().then(async (h) => { if (h?.kind !== "cloudflare") return; const s = await rvSummary(h.api, h.studio, ids.split(",")); if (on) setFb(s); }).catch(() => {});
    return () => { on = false; };
  }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps

  // Central control: published projects pick up edits made in their sites' own CMS.
  useEffect(() => {
    if (studio.repo.demo) return;
    let on = true;
    (async () => {
      const due = index.projects.filter((p) => (p.publish || p.host) && Date.now() - (checked.get(p.id) || 0) > 60_000);
      const pulled: string[] = [];
      for (const p of due) {
        if (!on) return;
        checked.set(p.id, Date.now());
        setLive((m) => ({ ...m, [p.id]: "checking" }));
        try {
          const site = siteRepoFor(p, token)!;
          // Don't leave "Checking…" up forever on a slow or blocked connection.
          const st = await Promise.race([studio.siteState(p, site), new Promise<never>((_, no) => setTimeout(() => no(new Error("timeout")), 45_000))]);
          if (st.kind === "pull") {
            const r = await studio.importFromSite(p.id, site);
            if (on) onIndex(r.index);
            pulled.push(p.name);
            setLive((m) => ({ ...m, [p.id]: "pulled" }));
          } else setLive((m) => { const n = { ...m }; if (st.kind === "conflict") n[p.id] = "conflict"; else delete n[p.id]; return n; });
        } catch {
          setLive((m) => { const n = { ...m }; delete n[p.id]; return n; });
        }
      }
      if (on && pulled.length) toast(`Updated from the live site${pulled.length > 1 ? "s" : ""}: ${pulled.join(", ")}`);
    })();
    return () => { on = false; };
  }, [index.projects.map((p) => p.id + (p.publish ? p.publish.repo : "") + (p.host ? p.host.siteId : "")).join()]);
  const confirm = useConfirm();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [tpl, setTpl] = useState("");
  const [status, setStatus] = useState("");
  const [client, setClient] = useState("");
  const clients = useMemo(() => [...new Map(index.projects.map((p) => p.client.trim()).filter(Boolean).map((c) => [c.toLowerCase(), c] as const)).values()].sort((a, b) => a.localeCompare(b)), [index]);
  const [sort, setSort] = useState("updated");
  const [creating, setCreating] = useState(false);
  const [managing, setManaging] = useState(false);
  const newQ = useNewQueries(index), draftsN = useDrafts().list.filter((d) => d.kind).length;
  const [busy, setBusy] = useState("");
  /** Deleting a project that has a live site: what it runs on is removed first (see lib/teardown). */
  const [tearDel, setTearDel] = useState<ProjectMeta | null>(null);

  const cats = index.categories;
  const catById = (id: string) => cats.find((c) => c.id === id);
  const list = useMemo(() => {
    let l = index.projects.filter((p) => (!cat || p.category === cat) && (only ? p.template === only : !tpl || p.template === tpl) && (!status || p.status === status) && (!client || p.client.trim().toLowerCase() === client.toLowerCase())
      && (!q || `${p.name} ${p.client} ${p.summary || ""}`.toLowerCase().includes(q.toLowerCase())));
    l = [...l].sort((a, b) => sort === "name" ? a.name.localeCompare(b.name) : sort === "created" ? b.createdAt.localeCompare(a.createdAt) : b.updatedAt.localeCompare(a.updatedAt));
    return l;
  }, [index, q, cat, tpl, status, sort, client, only]);

  const stats = dashStats(index.dash?.stats).map((d) => ({ n: d.count(index.projects), l: d.label }));

  const [quick, setQuick] = useState<{ id: string; kind: "setup" | "overview" | "client"; tab?: "who" | "publish"; from: HTMLElement | null } | null>(null);
  /** The project card a button sits on: the window turns out of it. */
  const cardOf = (e: React.MouseEvent) => (e.currentTarget as HTMLElement).closest("article") as HTMLElement | null;
  const run = async (key: string, fn: () => Promise<StudioIndex>, ok: string) => {
    setBusy(key);
    try { onIndex(await fn()); toast(ok); } catch (e) { toast(explain(e), "bad"); }
    setBusy("");
  };

  // Client details: DIY projects whose customer has sent their content (the card shows the button, and flips to show it).
  const [briefs, setBriefs] = useState<Record<number, { at: string; files: number; requests: number; pending: boolean }>>({}), [briefsAt, setBriefsAt] = useState(0);
  const hasDiy = index.projects.some((p) => p.diy);
  // New requests show while the page is open: looked at again every two minutes, and on coming back to the tab.
  useEffect(() => { if (!hasDiy) return; const f = () => { if (document.visibilityState === "visible") setBriefsAt(Date.now()); }; const i = setInterval(f, 120_000); document.addEventListener("visibilitychange", f); return () => { clearInterval(i); document.removeEventListener("visibilitychange", f); }; }, [hasDiy]);
  useEffect(() => { if (!hasDiy) return; let live = true; designHost().then((h) => h && diyBriefs(h)).then((l) => { if (live && l) setBriefs(Object.fromEntries(l.map((x) => [x.num, { at: x.at, files: x.files, requests: x.requests || 0, pending: !!x.pending }]))); }).catch(() => {}); return () => { live = false; }; }, [hasDiy, briefsAt]);
  /** Client details: a details sheet the customer sent fills the project (its words, prices and pictures), as a new project's file does. */
  const fillFrom = async (p: ProjectMeta, file: File) => {
    if (!(await confirm(`Fill “${p.name}” from ${file.name}?`, "Its words, prices and pictures go into the project, replacing the matching parts (the rest stays as it is). Undo with the project's History if needed.", "Fill the project"))) return;
    const doc = await fileDoc(file), pd: ProjectDoc = { name: file.name, doc, text: docText(doc) }, ck = checkDoc(p.template, pd);
    if (!ck.ok) throw new Error(ck.why);
    const content = await studio.loadContent(p.id); if (!content) throw new Error("The project's content couldn't be read.");
    const rd = ck.rd, { per, rest } = pairPics(rd.items, doc.pics);
    const keep = async (u: string, n: number): Promise<{ path: string } | { url: string } | null> => { if (!u) return null; if (!u.startsWith("data:")) return { url: u }; const bl = await (await fetch(u)).blob(); return studio.uploadAsset(p.id, new File([bl], `client-${n + 1}.jpg`, { type: bl.type || "image/jpeg" })); };
    const pics: ({ path: string } | { url: string } | null)[] = []; for (let k = 0; k < rd.items.length; k++) pics.push(await keep(per[k] || rd.items[k].img || "", k).catch(() => null));
    const top = rest[0] ? await keep(rest[0], 900).catch(() => null) : pics.find(Boolean) || null;
    const out = fillFromDoc(p.template, content, rd, pics, top, ck.sheet ? "" : pd.text);
    onIndex(await studio.saveContent(p.id, out.content, TEMPLATES[p.template]?.summary(out.content) || p.summary || ""));
    toast(out.did.length ? `Filled from ${file.name}: ${out.did.join(", ")}.` : `Nothing in ${file.name} matched a part of this kind of website.`, out.did.length ? undefined : "bad");
  };
  /** A DIY project being deleted: the customer's tracking page shows it as declined. */
  // Projects deleted together (the table's selection): those with no live site go at once after one question; each one
  // with a live site then gets its own teardown, one after another, as when deleted alone.
  const [tearNext, setTearNext] = useState<ProjectMeta[]>([]);
  const deleteMany = async (ps: ProjectMeta[]) => {
    const live = ps.filter((p) => p.host || p.worker || p.inbox || p.publish), plain = ps.filter((p) => !live.includes(p));
    const names = ps.slice(0, 4).map((p) => `“${p.name}”`).join(", ") + (ps.length > 4 ? ` and ${ps.length - 4} more` : "");
    const what = `This removes ${ps.length === 1 ? "the project" : `${ps.length} projects`} (${names}), with their images and export snapshots, from the Studio.` + (live.length ? ` ${live.length} of them ${live.length === 1 ? "has a live site: it is" : "have live sites: each is"} taken down next, one at a time, with its own confirmation.` : "");
    if (!(await confirm(`Delete ${ps.length === 1 ? `“${ps[0].name}”` : `${ps.length} projects`}?`, what, "Delete", true))) return;
    if (plain.length) {
      setBusy("del-many");
      let last: StudioIndex | null = null, failed = 0;
      for (const p of plain) { try { await declineDiy(p); last = await studio.remove(p.id); } catch { failed++; } }
      if (last) onIndex(last);
      setBusy(""); toast(failed ? `${plain.length - failed} deleted; ${failed} couldn't be. Try again.` : `${plain.length === 1 ? "Project" : `${plain.length} projects`} deleted`, failed ? "bad" : undefined);
    }
    if (live.length) { setTearDel(live[0]); setTearNext(live.slice(1)); }
  };
  /** One project's Delete (its card, or the dustbin on its table row). A project with a live site: deleting it takes that site
   *  off everything it runs on (its Worker, its data and its own database on Cloudflare, helper Workers, its GitHub repository),
   *  then removes the project; the typed-name window asks for that. Otherwise a plain confirmation. */
  const deleteOne = async (p: ProjectMeta) => {
    if (p.host || p.worker || p.inbox || p.publish) { setTearDel(p); return; }
    if (await confirm(`Delete “${p.name}”?`, "This removes the project, its images and export snapshots from the Studio.", "Delete", true)) run("del" + p.id, async () => { await declineDiy(p); return studio.remove(p.id); }, "Project deleted");
  };
  /** The teardown dialog closed: the next project with a live site, if several were deleted together. */
  const nextTear = () => { const [n, ...rest] = tearNext; setTearDel(n || null); setTearNext(rest); };
  const declineDiy = async (p: ProjectMeta) => { if (!p.diy) return; const h = await designHost().catch(() => null); if (h) await diyDecline(h, p.diy.num).catch(() => {}); };
  // Pro table: the payment note opens in a small window (the card shows it inline).
  const [payFor, setPayFor] = useState(""); const payP = index.projects.find((x) => x.id === payFor);
  // Settings → Customize → Project / DIY view style.
  const view = index.dash?.view || "cards";
  const accOf = (p: ProjectMeta) => { const c = catById(p.category); return /^#[0-9a-f]{6}$/i.test(c?.color || "") ? c!.color : "#5B7CFF"; };
  const mark = (p: ProjectMeta, cls?: string) => <ProjectMark studio={studio} p={p} acc={accOf(p)} cls={cls} />;
  const quickFrom = (p: ProjectMeta, e: React.MouseEvent) => setQuick({ id: p.id, kind: "setup", from: (e.currentTarget as HTMLElement).closest("article, tr") as HTMLElement | null });
  const card = (p: ProjectMeta) => {
            const c = catById(p.category), t = TEMPLATES[p.template], st = STATUS[p.status], last = p.exports[0], acc = /^#[0-9a-f]{6}$/i.test(c?.color || "") ? c!.color : "#5B7CFF";
            return (
              <article key={p.id} style={{ "--acc": acc } as React.CSSProperties} className="card group relative flex flex-col overflow-hidden rounded-3xl transition duration-200 hover:-translate-y-1 hover:border-ink-500 hover:shadow-[0_22px_44px_-22px_var(--acc)]">
                <div className={`h-1.5 ${p.diy && briefs[p.diy.num]?.pending ? "diy-pulse" : ""}`} style={{ background: p.diy && briefs[p.diy.num]?.pending ? "linear-gradient(90deg, #facc15, #fde047aa)" : `linear-gradient(90deg, ${acc}, ${acc}55)` }} />
                {/* Live site, Duplicate and Delete: always visible at the top, in equal columns, each in its own colour. */}
                <div className="relative z-20 grid auto-cols-fr grid-flow-col justify-center gap-2 px-5 pt-4">
                  {p.host ? <a className="inline-flex h-9 min-w-0 items-center justify-center rounded-xl border px-2 text-[13px] font-semibold transition disabled:opacity-50 border-sky-400/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25" href={siteAddress(p.host)} target="_blank" rel="noopener">Live site ↗</a> : p.publish && <a className="inline-flex h-9 min-w-0 items-center justify-center rounded-xl border px-2 text-[13px] font-semibold transition disabled:opacity-50 border-sky-400/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25" href={`https://${p.publish.owner}.github.io/${p.publish.repo === `${p.publish.owner}.github.io` ? "" : p.publish.repo + "/"}`} target="_blank" rel="noopener">Live site ↗</a>}
                  {!hid("duplicate") && !hid("new") && !hid("tpl-" + p.template) && room(p.template) && <button className="inline-flex h-9 min-w-0 items-center justify-center rounded-xl border px-2 text-[13px] font-semibold transition disabled:opacity-50 border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25" disabled={!!busy} onClick={() => run("dup" + p.id, () => studio.duplicate(p.id, `${p.name} (copy)`), "Project duplicated")}>{busy === "dup" + p.id ? "Copying…" : "Duplicate"}</button>}
                  {!hid("delete") && <button className="inline-flex h-9 min-w-0 items-center justify-center rounded-xl border px-2 text-[13px] font-semibold transition disabled:opacity-50 border-rose-400/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25" disabled={!!busy} onClick={() => deleteOne(p)}>Delete</button>}
                </div>
                <div className="flex flex-1 flex-col gap-4 p-5">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {c && <span className="inline-flex items-center gap-1.5 truncate text-ink-400"><span className="h-2 w-2 rounded-full" style={{ background: c.color }} />{c.name}</span>}
                    <span className={`chip ml-auto gap-1.5 ${st.cls}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{st.label}</span>
                    {(index.partners || []).filter((x) => x.shared.some((y) => y.project === p.id)).map((x) => <span key={x.id} className="chip border-brand-400/50 text-brand-200" title={`Shared with ${x.name}'s Studio; sync it from Settings → Studio Partners.`}>Shared with {x.name}</span>)}
                    {p.partner && <span className="chip border-brand-400/50 text-brand-200" title="Shared with you by your Studio Partner; changes are kept in step with them.">Shared by {p.partner.name}</span>}
                    {live[p.id] === "checking" && <span className="chip border-ink-600 text-ink-400">Checking live site…</span>}
                    {live[p.id] === "pulled" && <span className="chip border-emerald-400/60 text-emerald-200" title="Edits made in the site's own Picaffectz Web Studio were copied into this project.">Updated from live site</span>}
                    {live[p.id] === "conflict" && <span className="chip border-amber-400/60 text-amber-200" title="The site's own Picaffectz Web Studio and the Studio both changed the content. Open the project to choose which to keep.">Live site edited · review</span>}
                  </div>
                  <div className="flex items-start gap-3">
                    <ProjectMark studio={studio} p={p} acc={acc} />
                    <div className="min-w-0 flex-1">
                      <a href={`#/p/${p.id}`} className="after:absolute after:inset-0">
                        <h2 className="flex min-w-0 items-center gap-2 font-display text-xl font-extrabold leading-tight tracking-tight"><span className="truncate">{p.name}</span>{p.diy && <DiyPill code={diyCode(p.diy.num)} />}</h2>
                      </a>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[13px] text-ink-400">
                        <span>{t?.name || p.template} · {t?.kind}</span>
                        <span aria-hidden>·</span>
                        {p.client.trim() ? <button type="button" className="relative z-10 font-semibold text-ink-200 underline-offset-2 hover:underline" title={`Show only ${p.client.trim()}'s sites`} onClick={() => setClient(p.client.trim())}><span className="font-normal text-ink-400">Client </span>{p.client.trim()}</button> : <span>No client set</span>}
                      </p>
                    </div>
                  </div>
                  {p.summary && !sameAsName(p.summary, p.name, p.client) && <p className="-mt-1 line-clamp-2 text-[13px] text-ink-400">{p.summary}</p>}
                  <NextStep p={p} onPublish={(e) => setQuick({ id: p.id, kind: "setup", tab: "publish", from: e ? cardOf(e) : null })} />
                  {fb[p.id] && <Feedback s={fb[p.id]} id={p.id} />}
                  <div className="mt-auto flex flex-col gap-2.5">
                    <PayNote id={"p:" + p.id} pay={p.pay} onSave={async (pay) => onIndex(await studio.savePay(p.id, pay))} />
                    <p className="text-xs text-ink-400">Edited <b className="font-semibold text-ink-200">{timeAgo(p.updatedAt)}</b> · Export <b className="font-semibold text-ink-200">{last ? `${last.version ? `v${last.version} · ` : ""}${timeAgo(last.at)}` : "not yet"}</b></p>
                  </div>
                  <div className="relative z-10 border-t border-ink-700/70 pt-4">
<div data-tour="card-actions" className="relative z-10 flex flex-wrap items-center gap-2 bg-inherit">
                    <a href={`#/p/${p.id}`} className="btn btn-pri btn-sm">Open</a>
                    <button type="button" className="btn btn-sm" onClick={(e) => setQuick({ id: p.id, kind: "setup", from: cardOf(e) })}>Quick Setup</button>
                    <button type="button" className="btn btn-sm" onClick={(e) => setQuick({ id: p.id, kind: "overview", from: cardOf(e) })}>Overview</button>
                    {p.diy && briefs[p.diy.num] && <button type="button" className="btn btn-sm border-emerald-400/50 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20" title={`${briefs[p.diy.num].files ? `${briefs[p.diy.num].files} document(s)` : "No documents"}${briefs[p.diy.num].requests ? ` · ${briefs[p.diy.num].requests} request(s)` : ""} · last ${timeAgo(briefs[p.diy.num].at)}`} onClick={(e) => setQuick({ id: p.id, kind: "client", from: cardOf(e) })}>Client details</button>}
                    </div>
                    </div>
                </div>
              </article>
            );
  };

  return (
    <main className="mx-auto flex max-w-[1400px] flex-col gap-6 px-4 py-8 sm:px-6">
      {!only && <SandIntro />}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 font-display text-3xl font-extrabold sm:text-4xl"><BrandMark size={36} fallback={<Logo size={16} />} />Projects</h1>
          <p className="mt-1 text-sm text-ink-400">Create, preview, export and re-edit websites. Every site ships with its own Picaffectz Web Studio.</p>
        </div>
        <div className="flex flex-col items-end gap-2.5">
        <div className="flex flex-wrap justify-end gap-2">
          {!only && !hid("design") && (
            <a href="#/design-queries" aria-current={designsTab === "queries" ? "page" : undefined} className={`btn rounded-full ${designsTab === "queries" ? "border-brand-400 bg-brand-500/15" : ""}`}>
              DIY Studio{newQ ? <span className="ml-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs text-emerald-200">{newQ} new</span> : null}
            </a>
          )}
          {canNew && <button className="btn btn-pri" data-tour="new-project" onClick={() => setCreating(true)}>+ New project</button>}
        </div>
        {under}
        </div>
      </div>
      {full.length > 0 && !hid("new") && <p className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2 text-[13px] text-amber-100" role="status">This Studio has reached its limit for {full.map((t) => `${t.name.toLowerCase()} sites (${max[t.id]})`).join(" and ")}. Ask your Studio Partner for more.</p>}

      {!only && !hid("design") && (
        <div className="flex flex-wrap gap-1 border-b border-ink-700" role="tablist" aria-label="Projects and design previews">
          {([["", "#/projects", "Projects", String(index.projects.length)], ["previews", "#/designs", "Design previews", String((index.designs || []).length + draftsN)]] as [string, string, string, string][]).map(([k, h, l, n]) => (
            <a key={k} href={h} role="tab" aria-selected={designsTab === k} className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${designsTab === k ? "border-brand-400 text-ink-100" : "border-transparent text-ink-400 hover:text-ink-100"}`}>{l} {n && <span className={k === "queries" ? "ml-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs text-emerald-200" : "opacity-60"}>{n}</span>}</a>
          ))}
        </div>
      )}
      {designsTab && !only ? (designsTab === "queries" ? <QueriesTab studio={studio} index={index} onIndex={onIndex} /> : <DesignsTab studio={studio} index={index} onIndex={onIndex} />) : <>
      {only && <a href="#/projects" className="btn btn-ghost btn-sm self-start text-ink-400">← All projects</a>}
      {!only && stats.length > 0 && <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-ink-700 bg-ink-900 sm:grid-cols-3 lg:grid-cols-4" aria-label="Studio numbers">
        {stats.map((s) => (
          <div key={s.l} className="-mb-px -mr-px border-b border-r border-ink-700 px-5 py-4">
            <div className="font-display text-3xl font-extrabold tabular-nums">{s.n}</div>
            <div className="text-xs text-ink-400">{s.l}</div>
          </div>
        ))}
      </div>}

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Category">
          <button className={`chip ${!cat ? "border-ink-100 bg-ink-100 text-ink-950" : ""}`} onClick={() => setCat("")}>All <span className="opacity-60">{index.projects.length}</span></button>
          {cats.map((c) => (
            <button key={c.id} className={`chip ${cat === c.id ? "border-ink-100 bg-ink-100 text-ink-950" : ""}`} onClick={() => setCat(c.id)}>
              <span className="h-2 w-2 rounded-full" style={{ background: c.color }} />{c.name} <span className="opacity-60">{index.projects.filter((p) => p.category === c.id).length}</span>
            </button>
          ))}
          <button className="btn btn-ghost btn-sm" onClick={() => setManaging(true)}>Manage categories</button>
        </div>
        <div className="flex flex-wrap gap-2">
          <input className="input w-full py-2 sm:max-w-xs" type="search" placeholder="Search by project or client name" aria-label="Search projects" value={q} onChange={(e) => setQ(e.target.value)} />
          {clients.length > 0 && <select className="input min-w-[9.5rem] flex-1 sm:min-w-0 sm:w-auto sm:flex-none max-w-[220px] py-2" aria-label="Client" value={client} onChange={(e) => setClient(e.target.value)}><option value="">All clients</option>{clients.map((c) => <option key={c} value={c}>{c}</option>)}</select>}
          {!only && <select className="input min-w-[9.5rem] flex-1 sm:min-w-0 sm:w-auto sm:flex-none py-2" aria-label="Template" value={tpl} onChange={(e) => setTpl(e.target.value)}><option value="">All templates</option>{TEMPLATE_LIST.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>}
          <select className="input min-w-[9.5rem] flex-1 sm:min-w-0 sm:w-auto sm:flex-none py-2" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Any status</option><option value="draft">Draft</option><option value="exported">Exported</option><option value="published">Published</option></select>
          <select className="input min-w-[9.5rem] flex-1 sm:min-w-0 sm:w-auto sm:flex-none py-2" aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}><option value="updated">Recently edited</option><option value="created">Newest</option><option value="name">Name</option></select>
        </div>
      </div>

      {!index.projects.length ? (
        <Empty title="Start your first site" body="Pick a template, add content, preview it live, then export a ZIP or publish straight to a GitHub repository." action={canNew ? <button className="btn btn-pri" onClick={() => setCreating(true)}>+ New project</button> : undefined} />
      ) : !list.length ? (
        <Empty title="No projects match" body="Try another category, template or search." />
      ) : (
        view === "table" ? <ProTable key={only || tpl || "all"} list={list} only={only || tpl || undefined} mark={mark} onQuick={quickFrom} onDelete={hid("delete") ? undefined : deleteMany} onDeleteOne={hid("delete") ? undefined : deleteOne} pending={(p) => !!(p.diy && briefs[p.diy.num]?.pending)}
          extra={(p) => <>
            {p.diy && briefs[p.diy.num] ? <button type="button" className="btn btn-sm w-[7.25rem] justify-center whitespace-nowrap border-emerald-400/50 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20" title={`${briefs[p.diy.num].files ? `${briefs[p.diy.num].files} document(s)` : "No documents"}${briefs[p.diy.num].requests ? ` · ${briefs[p.diy.num].requests} request(s)` : ""} · last ${timeAgo(briefs[p.diy.num].at)}`} onClick={(e) => setQuick({ id: p.id, kind: "client", from: (e.currentTarget as HTMLElement).closest("tr") as HTMLElement | null })}>Client details</button>
              : list.some((x) => x.diy && briefs[x.diy.num]) && <span aria-hidden className="w-[7.25rem] flex-none" />}
            <PayPill p={p} onOpen={() => setPayFor(p.id)} />
          </>} />
        : view === "bento" ? (only || tpl ? (
          <section className="flex flex-col gap-3" aria-label={TEMPLATES[only || tpl]?.name || "Projects"}>
            {only && <h2 className="font-display text-2xl font-extrabold">{TEMPLATES[only]?.name || only} <span className="text-base font-semibold text-ink-400">· {list.length}</span></h2>}
            <BentoGroup items={list} all mark={mark} onQuick={quickFrom} acc={accOf} />
          </section>
        ) : (
          <div className="flex flex-col gap-8">
            {TEMPLATE_LIST.map((t) => ({ t, items: list.filter((p) => p.template === t.id) })).filter((g) => g.items.length).map(({ t, items }) => (
              <section key={t.id} className="flex flex-col gap-3" aria-label={t.name}>
                <div className="flex flex-wrap items-baseline gap-3">
                  <h2 className="font-display text-xl font-extrabold">{t.name}</h2>
                  <span className="text-sm text-ink-400">{items.length} {items.length === 1 ? "site" : "sites"}</span>
                  {items.length > 5 && <a href={`#/type/${t.id}`} className="btn btn-ghost btn-sm ml-auto text-brand-200">View all {items.length} →</a>}
                </div>
                <BentoGroup items={items} mark={mark} onQuick={quickFrom} acc={accOf} />
              </section>
            ))}
          </div>
        ))
        : only || tpl ? (
          <section className="flex flex-col gap-3" aria-label={TEMPLATES[only || tpl]?.name || "Projects"}>
            {only && <h2 className="font-display text-2xl font-extrabold">{TEMPLATES[only]?.name || only} <span className="text-base font-semibold text-ink-400">· {list.length}</span></h2>}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{list.map(card)}</div>
          </section>
        ) : (
          // One block for each type, the three most recent first; "View all" opens that type's own page.
          <div className="flex flex-col gap-8">
            {TEMPLATE_LIST.map((t) => ({ t, items: list.filter((p) => p.template === t.id) })).filter((g) => g.items.length).map(({ t, items }) => (
              <section key={t.id} className="flex flex-col gap-3" aria-label={t.name}>
                <div className="flex flex-wrap items-baseline gap-3">
                  <h2 className="font-display text-xl font-extrabold">{t.name}</h2>
                  <span className="text-sm text-ink-400">{items.length} {items.length === 1 ? "site" : "sites"}</span>
                  {items.length > 3 && <a href={`#/type/${t.id}`} className="btn btn-ghost btn-sm ml-auto text-brand-200">View all {items.length} →</a>}
                </div>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{items.slice(0, 3).map(card)}</div>
                {items.length > 3 && <a href={`#/type/${t.id}`} className="btn btn-sm self-center">View more {t.name.toLowerCase()} sites ({items.length - 3} more)</a>}
              </section>
            ))}
          </div>
        )
      )}

      </>}

      {payP && <Modal title={`Payment · ${payP.name}`} onClose={() => setPayFor("")}><PayNote id={"p:" + payP.id} pay={payP.pay} onSave={async (pay) => onIndex(await studio.savePay(payP.id, pay))} /></Modal>}
      {creating && <NewProject templates={offered} studio={studio} index={index} onClose={() => setCreating(false)} onCreated={(i, id) => { onIndex(i); setCreating(false); location.hash = `#/p/${id}`; }} />}
      {managing && <Categories studio={studio} index={index} onClose={() => setManaging(false)} onIndex={onIndex} />}
      {tearDel && <TeardownDialog title={`Delete “${tearDel.name}” and its live site`} name={tearDel.name} plan={[...projectPlan(tearDel), "Then the project itself, with its images and export snapshots, from the Studio"]}
        keeps="Other sites, and the database service they share with the Studio, are not touched. If something can't be removed, the project stays so you can try again."
        run={async (step) => { const h = await designHost().catch(() => null); return teardownProject(tearDel, { studioToken: token, db: h ? { api: h.api, studio: h.studio } : null, step }); }}
        onDone={async (r) => {
          if (r.failed.length) { toast("Some parts couldn't be removed, so the project was kept. Press Delete again to retry.", "bad"); return; }
          await declineDiy(tearDel); onIndex(await studio.remove(tearDel.id)); toast("Project and its live site deleted");
        }} onClose={nextTear}
        force={{ label: "Remove from the Studio anyway", run: async () => { await declineDiy(tearDel); onIndex(await studio.remove(tearDel.id)); toast("Project removed from the Studio. Remove the parts still listed where they live."); } }} />}
      {quick && (() => { const qp = index.projects.find((x) => x.id === quick.id); return qp ? (quick.kind === "client" && qp.diy ? <FlipModal from={quick.from} title={`Client details · ${qp.name}`} onClose={() => setQuick(null)} head={<Head kicker="Client details" p={qp} />} footer={<a className="btn btn-pri btn-sm" href={`#/p/${qp.id}`} onClick={() => setQuick(null)}>Open project</a>}><ClientDetails num={qp.diy.num} kind={qp.template} onFill={(f) => fillFrom(qp, f)} onReplied={() => setBriefsAt(Date.now())} /></FlipModal> : quick.kind === "setup" ? <QuickSetup project={qp} start={quick.tab} from={quick.from} onClose={() => setQuick(null)} studio={studio} onIndex={onIndex} onClient={qp.diy ? () => setQuick({ id: qp.id, kind: "client", from: quick.from }) : undefined} /> : <QuickOverview project={qp} from={quick.from} onClose={() => setQuick(null)} />) : null; })()}
    </main>
  );
}

function NewProject({ studio, index, onClose, onCreated, templates }: { studio: Studio; index: StudioIndex; onClose: () => void; onCreated: (i: StudioIndex, id: string) => void; templates: typeof TEMPLATE_LIST }) {
  const toast = useToast();
  const [f, setF] = useState({ name: "", client: "", template: templates[0]?.id || "portfolio", starter: "default", theme: "", category: index.categories[0]?.id || "" });
  const [man, setMan] = useState<Record<string, Manifest>>({});
  const [busy, setBusy] = useState(false);
  // Optional: the owner's own file (a menu, brochure, resume or details sheet) fills the new site, checked against the template chosen.
  const [pdoc, setPdoc] = useState<ProjectDoc | null>(null), [reading, setReading] = useState(false), [readErr, setReadErr] = useState("");
  const check = useMemo(() => (pdoc ? checkDoc(f.template, pdoc) : null), [pdoc, f.template]);
  // The project takes the name the file gives, unless one was typed.
  useEffect(() => { const n = check?.ok ? check.rd.fields.name : ""; if (n) setF((x) => (x.name.trim() ? x : { ...x, name: n.slice(0, 60) })); }, [check]);
  const readFile = async (file: File | undefined) => {
    if (!file) return; setReadErr(""); setPdoc(null); setReading(true);
    try {
      const doc = await fileDoc(file), text = docText(doc);
      if (text.trim().length < 30) throw new Error("We couldn't find any text in that file (a scanned PDF has none). Try another one.");
      setPdoc({ name: file.name.slice(0, 100), doc, text });
    } catch (e: any) { setReadErr(e?.message || "Couldn't read that file."); }
    setReading(false);
  };
  const getSheet = async (ext: RefExt) => {
    const k = f.template as LookKind, own = readDesignSettings().refs?.[k]?.[ext], ownBlob = own ? await studio.refDocBlob(k, ext) : null;
    const blob = ownBlob || (ext === "txt" ? new Blob([sheetTxt(k)], { type: "text/plain" }) : ext === "xlsx" ? await sheetXlsx(k) : await sheetDocx(k));
    const u = URL.createObjectURL(blob), l = document.createElement("a"); l.href = u; l.download = ownBlob ? own! : `${(SHEET_KIND[k] || "Website").replace(/é/g, "e").replace(/[^A-Za-z]+/g, "-").replace(/-$/, "")}-website-details.${ext}`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
    if (own && !ownBlob) toast(`Your own ${REF_NAME[ext]} sheet couldn't be read, so this is the Studio's standard one.`, "bad");
  };
  // The themes this Studio may use for the chosen type (a client Studio's partner can narrow them): a new site starts on one of them.
  const pool = TEMPLATES[f.template].themes || THEMES, offered = limitThemes(pool, undefined, f.template);
  useEffect(() => { if (offered.length && offered.length < pool.length && !offered.some((t) => t.id === f.theme)) setF((x) => ({ ...x, theme: offered[0].id })); }, [f.template, f.theme, offered.length]);
  const pick = (template: string) => setF((x) => ({ ...x, template, starter: "default", theme: (TEMPLATES[template].themes || []).some((t) => t.id === x.theme) || (!TEMPLATES[template].themes && !/^(biz|rest)-/.test(x.theme)) ? x.theme : "" }));
  useEffect(() => {
    if (!man[f.template]) loadManifest(f.template).then((m) => setMan((o) => ({ ...o, [f.template]: m }))).catch(() => {});
  }, [f.template]);
  const create = async () => {
    if (!f.name.trim()) return toast("Give the project a name.", "bad");
    if (check && !check.ok) return toast("Your file doesn't fit this template: choose another file, another template, or remove the file.", "bad");
    setBusy(true);
    try {
      let content = await loadStarter(f.template, f.starter);
      const tpl = TEMPLATES[f.template];
      const th = f.theme ? themeById(f.theme) : undefined;
      // An event theme belongs to a kind of event: the project starts with that kind's sample page (a wedding, a marathon…) instead of the conference.
      { const ev = (th as any)?.evt; if (f.template === "events" && ev?.type) { tpl.prepare?.(content); content = eventSample(content, ev.type, ev.regKind); } }
      // Likewise a business, restaurant, portfolio or shop theme: the new site starts with content for the type its card names.
      if (th && f.template !== "events" && (f.starter || "default") === "default") { tpl.prepare?.(content); content = sampleFor(f.template, content, { ...th, name: f.name.trim() || th.name }); }
      if (th) {
        content.theme = { ...(content.theme || {}), ...tpl.themeValues(th) };
        // Page DNA: the theme's layout genes, varied by this site so no two are the same (themes/dna.ts).
        const seed = newSeed(), dna = siteDnaFor(th, seed); if (dna) { content.theme.dna = dna; content.theme.dnaSeed = seed; }
      }
      // Real photos for the site's business in its empty picture slots (with the Studio's Unsplash or Pexels key; quietly skipped without one).
      try { const words = photoWords(f.template, th); const r = await findPhotos(words); photosUsed(fillPhotos(content, f.template, { words, src: r.src, list: r.list, at: new Date().toISOString() })); } catch { /* no key yet: the Photos panel in Theme says so */ }
      // The site is called what the project is called (not the sample's "Picaffectz Café"); a portfolio keeps its own (it's a person's name).
      // An event's sample is a named event (Horizon Summit, a wedding…): the new site is the project's event, everywhere it's named.
      if (f.template === "events" && content.brand && typeof content.brand === "object" && f.name.trim() && content.brand.name && content.brand.name !== f.name.trim()) content = renameAll(content, String(content.brand.name), f.name.trim());
      if (f.template !== "portfolio" && content.brand && typeof content.brand === "object" && starterBrand(content) && f.name.trim()) { const old = String(content.brand.name || ""), now = f.name.trim(); content.brand.name = now; if (content.seo?.title && old) content.seo.title = String(content.seo.title).split(old).join(now); if (content.footer?.legal && old) content.footer.legal = String(content.footer.legal).split(old).join(now); }
      let { index: i, id } = await studio.createProject({ name: f.name.trim(), template: f.template, category: f.category, client: f.client.trim(), content, summary: tpl.summary(content) });
      // From the owner's file: its pictures are saved with the project, then its words, prices and pictures go into the site.
      if (pdoc && check?.ok) {
        try {
          const rd = check.rd, { per, rest } = pairPics(rd.items, pdoc.doc.pics);
          const keep = async (u: string, n: number): Promise<{ path: string } | { url: string } | null> => { if (!u) return null; if (!u.startsWith("data:")) return { url: u }; const b = await (await fetch(u)).blob(); return studio.uploadAsset(id, new File([b], `document-${n + 1}.jpg`, { type: b.type || "image/jpeg" })); };
          const pics: ({ path: string } | { url: string } | null)[] = []; for (let k = 0; k < rd.items.length; k++) pics.push(await keep(per[k] || rd.items[k].img || "", k).catch(() => null));
          const top = rest[0] ? await keep(rest[0], 900).catch(() => null) : pics.find(Boolean) || null;
          const out = fillFromDoc(f.template, content, rd, pics, top, check.sheet ? "" : pdoc.text);
          i = await studio.saveContent(id, out.content, tpl.summary(out.content));
          toast(out.did.length ? `Created and filled in from ${pdoc.name}: ${out.did.join(", ")}.` : `Created. Nothing in ${pdoc.name} matched a part of this kind of website.`, out.did.length ? undefined : "bad");
        } catch (e) { toast(`The project was created, but filling it from your file failed: ${explain(e)}`, "bad"); }
      }
      onCreated(i, id);
    } catch (e) {
      toast(explain(e), "bad");
      setBusy(false);
    }
  };
  return (
    <Modal title="New project" xl onClose={onClose} footer={<><span className="mr-auto self-center text-[12.5px] text-ink-400 max-sm:hidden">{TEMPLATES[f.template].name}{f.theme ? ` · ${themeById(f.theme)?.name || ""}` : " · its own look"}{check?.ok && pdoc ? ` · from ${pdoc.name}` : ""}</span><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-pri" disabled={busy || reading} onClick={create}>{busy ? (pdoc && check?.ok ? "Creating and filling…" : "Creating…") : "Create project"}</button></>}>
      {/* Wide screens: the details and the template on the left, the themes filling the right (each side scrolls by itself, if at all). */}
      <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(360px,5fr)_7fr]">
        <div className="scroll-thin flex min-h-0 flex-col gap-4 overflow-y-auto border-ink-700 px-5 py-4 lg:border-r">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Project name" htmlFor="np-name"><input id="np-name" autoFocus className="input" value={f.name} placeholder="Project name, like the website's name" onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Client (optional)" htmlFor="np-client"><input id="np-client" className="input" value={f.client} onChange={(e) => setF({ ...f, client: e.target.value })} /></Field>
          </div>
          <div className="flex flex-col gap-2">
            <span className="label">Template</span>
            <div className="grid gap-2" role="radiogroup" aria-label="Template">
              {templates.map((t) => {
                const on = f.template === t.id;
                return (
                  <button key={t.id} type="button" role="radio" aria-checked={on} onClick={() => pick(t.id)} title={`${t.description}\n${t.pages.length} page${t.pages.length > 1 ? "s" : ""}: ${t.pages.map((p) => p.label).join(", ")}`}
                    className={`group flex items-start gap-3 rounded-xl border px-3.5 py-2 text-left transition ${on ? "border-brand-500 bg-brand-500/10 shadow-[0_0_0_3px_rgb(var(--brand-500,91_124_255)/.15)]" : "border-ink-700 bg-ink-950/60 hover:border-ink-500 hover:bg-ink-900"}`}>
                    <span aria-hidden className={`mt-1 grid h-4 w-4 flex-none place-items-center rounded-full border-2 ${on ? "border-brand-400" : "border-ink-500"}`}>{on && <span className="h-1.5 w-1.5 rounded-full bg-brand-400" />}</span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1"><b className="text-[14.5px] leading-snug">{t.name}</b><span className="chip py-0 text-[11px]">{t.kind}</span><span className="ml-auto text-[11px] text-ink-500">{t.pages.length} page{t.pages.length > 1 ? "s" : ""}</span></span>
                      <span className={`text-[12.5px] leading-snug text-ink-300 ${on ? "line-clamp-2" : "line-clamp-1"}`}>{t.description}</span>
                      {on && <span className="text-[11.5px] text-ink-500">{t.pages.map((p) => p.label).join(" · ")}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {man[f.template] && man[f.template].starters.length > 1 && (
              <Field label="Start from" htmlFor="np-starter">
                <select id="np-starter" className="input" value={f.starter} onChange={(e) => setF({ ...f, starter: e.target.value })}>
                  {man[f.template].starters.map((s) => <option key={s.id} value={s.id}>{s.name}: {s.description}</option>)}
                </select>
              </Field>
            )}
            <Field label="Category" htmlFor="np-cat">
              <select id="np-cat" className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
                <option value="">No category</option>
                {index.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
          </div>
          {/* Optional: start from the owner's own file, read and checked the same way as on DIY Studio. */}
          <section aria-label="Start from your file" className="flex flex-col gap-2 rounded-xl border border-dashed border-ink-600 bg-ink-950/40 p-3"
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void readFile(e.dataTransfer.files?.[0]); }}>
            <span className="flex flex-wrap items-center gap-2"><b className="text-[13.5px]">Start from your file</b><span className="chip py-0 text-[11px]">optional</span>
              <span className="text-[12px] leading-snug text-ink-400">{DOC_KINDS}, up to {DOC_MAX_MB} MB. It fills the site, and must fit the template.</span></span>
            <div className="flex flex-wrap items-center gap-2">
              <label className={`btn btn-sm btn-pri ${reading || busy ? "pointer-events-none opacity-60" : ""}`}>{reading ? "Reading…" : pdoc ? "Choose another file" : "Upload a file"}
                <input type="file" className="sr-only" accept={DOC_ACCEPT} aria-label="Upload a file to start the project from" onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ""; void readFile(x); }} /></label>
              {pdoc ? <><span className="min-w-0 truncate text-[12.5px] text-ink-200">{pdoc.name}</span><button type="button" className="btn btn-ghost btn-sm" onClick={() => { setPdoc(null); setReadErr(""); }}>Remove</button></>
                : <span className="text-[12px] text-ink-400">Details sheet: {REF_EXT.map((k, n) => <span key={k}>{n ? " · " : ""}<button type="button" className="font-semibold text-brand-300 hover:underline" title={`The ${TEMPLATES[f.template].name} details sheet, to fill in and upload here`} onClick={() => void getSheet(k)}>{REF_NAME[k]}</button></span>)}</span>}
            </div>
            {readErr && <p role="alert" className="rounded-lg border border-red-400/40 bg-red-500/10 px-3 py-2 text-[12.5px] text-red-200">{readErr}</p>}
            {check && !check.ok && <p role="alert" className="rounded-lg border border-red-400/40 bg-red-500/10 px-3 py-2 text-[12.5px] text-red-200">{check.why}</p>}
            {check && check.ok && <p className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-[12.5px] text-emerald-100">{check.sheet ? "Details sheet read. " : ""}Found: {check.found.join(", ") || "a few details"}{pdoc && pdoc.doc.pics.length ? `, ${pdoc.doc.pics.length} picture${pdoc.doc.pics.length > 1 ? "s" : ""}` : ""}. It fills the site when you press Create project.{check.unclear.length ? ` Not understood, so left out: ${check.unclear.join("; ")}.` : ""}</p>}
          </section>
        </div>
        <div className="flex min-h-0 flex-col gap-2 px-5 py-4 max-lg:border-t max-lg:border-ink-700">
          <span className="label flex flex-wrap items-center justify-between gap-2">Theme · {offered.length}
            <button type="button" className={`rounded-full border px-2.5 py-1 text-xs font-semibold normal-case tracking-normal ${!f.theme ? "border-brand-500 bg-brand-500/15 text-ink-100" : "border-ink-600 text-ink-400"}`} aria-pressed={!f.theme} onClick={() => setF({ ...f, theme: "" })}>Template's own look</button>
          </span>
          <div className="scroll-thin min-h-[320px] flex-1 overflow-y-auto pr-1 lg:min-h-0">
            <ThemeGallery compact live={f.template} current={f.theme || (TEMPLATES[f.template].themes ? offered[0]?.id : "")} themes={offered} tags={TEMPLATES[f.template].themeTags} onPick={(t) => setF({ ...f, theme: t.id })} />
          </div>
          <p className="text-xs text-ink-500">You can change the theme any time in Design → Theme &amp; layout.</p>
        </div>
      </div>
    </Modal>
  );
}

function Categories({ studio, index, onClose, onIndex }: { studio: Studio; index: StudioIndex; onClose: () => void; onIndex: (i: StudioIndex) => void }) {
  const toast = useToast();
  const [list, setList] = useState<CategoryRec[]>(index.categories.map((c) => ({ ...c })));
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const clean = list.filter((c) => c.name.trim()).map((c) => ({ ...c, name: c.name.trim() }));
    setBusy(true);
    try {
      const ids = new Set(clean.map((c) => c.id));
      onIndex(await studio.updateIndex((i) => {
        i.categories = clean;
        i.projects.forEach((p) => { if (p.category && !ids.has(p.category)) p.category = ""; });
      }, "Update categories"));
      toast("Categories saved");
      onClose();
    } catch (e) {
      toast(explain(e), "bad");
      setBusy(false);
    }
  };
  return (
    <Modal title="Categories" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-pri" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save categories"}</button></>}>
      <p className="text-sm text-ink-300">Group projects by client, purpose or anything you like. Deleting a category keeps its projects, uncategorised.</p>
      {list.map((c, i) => (
        <div key={c.id} className="flex items-center gap-2">
          <div className="flex gap-1">
            {CATEGORY_COLORS.map((col) => <button key={col} type="button" aria-label={`Colour ${col}`} aria-pressed={c.color === col} onClick={() => setList(list.map((x, j) => (j === i ? { ...x, color: col } : x)))} className={`h-5 w-5 rounded-full ${c.color === col ? "ring-2 ring-white" : ""}`} style={{ background: col }} />)}
          </div>
          <input aria-label="Category name" className="input py-2" value={c.name} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
          <button type="button" className="icon-btn hover:text-red-300" aria-label="Delete category" onClick={() => setList(list.filter((_, j) => j !== i))}>✕</button>
        </div>
      ))}
      <button type="button" className="btn btn-sm self-start" onClick={() => setList([...list, { id: slugify("cat") + "-" + Date.now().toString(36), name: "New category", color: CATEGORY_COLORS[list.length % CATEGORY_COLORS.length] }])}>+ Add category</button>
    </Modal>
  );
}
