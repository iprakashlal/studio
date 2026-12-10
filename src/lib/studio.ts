// The Studio's records, kept as plain files in the data repository:
//
//   studio.json                         index of projects, categories and export history
//   projects/<id>/content.json          the site's content
//   projects/<id>/assets/uploads/*      images used by the site
//   projects/<id>/exports/v<N>.json     content snapshot saved with each export

import { cleanPdefs } from "./projdefaults";
import { cleanPrefs } from "./prefs";
import { cleanDesigns } from "./designs";
import { cleanThemeList } from "../themes/limit";
import { cleanBadge, type BadgeCfg } from "./badge";
import { cleanMenu, cleanMenus, type MenuCfg } from "./menus";
import type { Repo } from "./repo";
import { jsonB64, bytesB64 } from "./repo";
import { cleanFlows } from "./flows";
import { HISTORY_FILE, addChanges, changesBetween, histParts, putBack, type Change, type History } from "./history";
import { blobToBytes, collectAssetPaths, safeFileName, uid } from "./util";
import { TEMPLATES } from "../schema";
import type { HostCfg } from "./supa";
import { cleanBg } from "./brand";

export type ExportRec = { version: number; at: string; kind: "zip" | "github" | "netlify" | "cloudflare"; note: string; target?: string };
export type PublishTarget = { owner: string; repo: string; branch: string };
export type WorkerCfg = { account: string; name: string; url: string; dataRepo: string; mailFrom: string; build?: string; deployedAt?: string };
export type ProjectMeta = {
  id: string;
  /** Tools pinned to this project's top bar (Settings → Publish & tools). Its own choice; other projects keep theirs. */
  pinned?: string[];
  /** The project editor shows the live preview (and with it the theme and layout settings). Off by default. */
  preview?: boolean;
  name: string;
  template: string;
  category: string;
  client: string;
  notes: string;
  status: "draft" | "exported" | "published";
  createdAt: string;
  updatedAt: string;
  version: number;
  summary?: string;
  exports: ExportRec[];
  publish?: PublishTarget;
  /** Hosted outside GitHub (Netlify + Supabase). When set, this is the live site the Studio keeps in step with. */
  host?: HostCfg;
  /** The shop's Cloudflare Worker, when the Studio set it up (no secrets here: they live on the Worker). */
  worker?: WorkerCfg;
  /** Shared into this Studio by a Studio Partner (their name). */
  partner?: { name: string; url?: string };
  /** Business sites: the enquiry inbox function and its private repository (no secrets: the token lives in the function). */
  inbox?: import("./inbox").InboxCfg;
  /** When the Studio's copy of the content last changed (saves and imports). */
  contentAt?: string;
  /** content.json's blob sha on the live site when the two were last in step, and when that was. */
  siteSha?: string;
  syncedAt?: string;
  /** A private payment marker and note, shown on the project's card. Never part of the site or of a share. */
  pay?: PayInfo;
  /** Made from a DIY Studio submission: its number (DIY_0001 is num 1). Shown as a "DIY" pill; the customer tracks it by it. */
  diy?: { num: number; /** "self": the customer edits it (its Cloudflare account and settings are fixed). */ plan?: "self" | "studio"; /** The add-on package the customer paid for (the site admin's features). */ pkg?: "basic" | "pro" | "ultimate" };
  /** The Cloudflare account chosen for this site before it was first published (the account box starts on it). */
  cfAccount?: string;
  /** How to reach the client (Quick setup → Client). Kept in the Studio only; never part of the site. */
  contact?: ClientContact;
};
export type ClientContact = { email?: string; phone?: string; whatsapp?: string; company?: string; city?: string; web?: string };
export const cleanContact = (x: any): ClientContact | undefined => {
  if (!x || typeof x !== "object") return undefined;
  const o: ClientContact = {};
  for (const k of ["email", "phone", "whatsapp", "company", "city", "web"] as const) { const v = String(x[k] ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 160); if (v) o[k] = v; }
  return Object.keys(o).length ? o : undefined;
};
/** Paid, part paid or due, with a note. */
export type PayInfo = { state?: "paid" | "part" | "due"; note?: string; /** Paid through DIY (the customer paid online): locked to Paid. */ diy?: boolean };
export const cleanPay = (x: any): PayInfo | undefined => { const state = ["paid", "part", "due"].includes(x?.state) ? x.state : undefined, note = typeof x?.note === "string" ? x.note.trim().slice(0, 600) : ""; return state || note ? { ...(state ? { state } : {}), ...(note ? { note } : {}), ...(x?.diy === true && state === "paid" ? { diy: true } : {}) } : undefined; };
/** How a project's live site compares with the Studio's copy. */
export type SiteState =
  | { kind: "none" | "same" }
  | { kind: "pull" | "conflict"; siteAt: string | null };
/** The Projects page's layout: the usual cards, a bento grid, or a dense sortable table. */
export type ProjectView = "cards" | "bento" | "table";
export const PROJECT_VIEWS: string[] = ["cards", "bento", "table"];
export type CategoryRec = { id: string; name: string; color: string };
/** The Studio's own name and logo (logo: a file in the data repository). */
export type StudioBrand = { name: string; logo?: string; v?: number; /** Colour the Studio from the logo: the logo's main colour (#rrggbb). */ tint?: string; /** Light or dark Studio (dark when unset). */ mode?: "light" | "dark"; /** The logo's movement ("" or unset: still). */ anim?: string; /** The Studio's layout (unset: classic). */ layout?: string ; /** Settings → Customize → Studio layout → Background (img: the picture's path). */ bg?: import("./brand").StudioBg};
export type StudioIndex = { version: 1; /** Settings → Website flows: the journeys of each website type (lib/flows.ts). */ flows?: import("./flows").Flows; /** Choices every device shares (lib/prefs.ts). */ prefs?: import("./prefs").SyncedPrefs; categories: CategoryRec[]; projects: ProjectMeta[]; /** The engine behind the AI helpers (lib/ai.ts); Cloudflare AI when not set. */ ai?: { engine: "system" | "cloudflare" | "custom" }; /** A client Studio: what its partner hid (see lib/features.ts). */ clientFeatures?: { hide: string[]; themes?: number; themeList?: Record<string, string[]>; max?: Record<string, number> }; /** Which numbers the dashboard shows (lib/dashstats.ts). */ dash?: { stats?: string[]; /** How the Projects page lists projects (Settings → Customize → Project view style). */ view?: ProjectView }; brand?: StudioBrand; /** The "Powered by" badge every site shows (its look; each site only turns it on or off). */ badge?: import("./badge").BadgeCfg; /** Admin menus per template: renamed, reordered, combined sections. */ menus?: import("./menus").Menus; /** Settings → Project defaults, per website type (lib/projdefaults.ts). */ pdefs?: import("./projdefaults").ProjectDefaults; /** Where this Studio was moved (Netlify + Supabase). */ hosted?: import("./studiohost").HostedStudio; /** Client Studios (Studio Partners). */ partners?: import("./partners").PartnerRec[]; /** Project tools shown in the project's top bar (the rest are in Settings → Publish & tools). */ pinned?: string[]; /** Previews made on the "DIY Studio" page (lib/designs.ts). */ designs?: import("./designs").DesignRec[] };

export const CATEGORY_COLORS = ["#5B7CFF", "#3FB97A", "#F2A541", "#F06A6A", "#B57BFF", "#34C3D9", "#E86FB0", "#9AA6BC"];

const INDEX = "studio.json";
const now = () => new Date().toISOString();

export class Studio {
  constructor(readonly repo: Repo) {}
  /** Opens a project's live site (set by the workspace, which holds the token): GitHub, or Supabase when hosted outside it. */
  siteRepo: ((p: ProjectMeta) => Repo | null) | null = null;
  private lastIndex: StudioIndex | null = null;

  /** Role Management: the folder of one person's own space ("users/<them>/"), or "" for the Studio's shared list (Administrators).
   *  With a space set, the projects, categories and personal choices are that person's own; everything else is the Studio's. */
  space = "";
  /** The shared parts as last read, to notice a change only an Administrator may make. */
  private sharedWas = "";
  private static readonly OWN = ["projects", "categories", "prefs", "ai", "designs", "dash"] as const;
  /** An Administrator looking at someone else's projects (space is that person's). */
  viewing = false;

  async loadIndex(): Promise<StudioIndex> {
    if (this.space) {
      const base = normalise((await this.repo.getJSON<StudioIndex>(INDEX))?.data || {});
      const own = (await this.repo.getJSON<any>(this.space + INDEX))?.data;
      const mine = normalise(own || { categories: [{ id: "personal", name: "Personal", color: CATEGORY_COLORS[0] }, { id: "clients", name: "Clients", color: CATEGORY_COLORS[1] }, { id: "shops", name: "Shops", color: CATEGORY_COLORS[2] }], projects: [] });
      const idx: any = { ...base }; for (const k of Studio.OWN) { if ((mine as any)[k] !== undefined) idx[k] = (mine as any)[k]; else if (k !== "ai") delete idx[k]; }
      if (!idx.projects) idx.projects = []; if (!idx.categories) idx.categories = [];
      this.sharedWas = JSON.stringify(this.sharedOf(idx));
      return (this.lastIndex = idx);
    }
    const f = await this.repo.getJSON<StudioIndex>(INDEX);
    if (f) return (this.lastIndex = normalise(f.data));
    const fresh: StudioIndex = {
      version: 1,
      categories: [
        { id: "personal", name: "Personal", color: CATEGORY_COLORS[0] },
        { id: "clients", name: "Clients", color: CATEGORY_COLORS[1] },
        { id: "shops", name: "Shops", color: CATEGORY_COLORS[2] },
      ],
      projects: [],
    };
    await this.repo.pushFiles([{ path: INDEX, base64: jsonB64(fresh) }], "Set up Site Studio");
    return (this.lastIndex = fresh);
  }

  /** Re-reads the index right before writing so edits from another device aren't lost. */
  async updateIndex(fn: (i: StudioIndex) => void, message: string, files: { path: string; base64: string }[] = [], remove: string[] = []): Promise<StudioIndex> {
    const idx = await this.loadIndex();
    const was = histParts(idx);
    fn(idx);
    const self = new Set(idx.projects.filter((x) => x.diy?.plan === "self").map((x) => x.id));
    if (self.size) files = files.filter((f) => !self.has((/^projects\/([^/]+)\//.exec(f.path) || [])[1] || ""));
    if (this.space) {
      // A person's own list is saved in their own space. A change to the Studio's shared parts is not theirs to make: said, never dropped quietly.
      if (JSON.stringify(this.sharedOf(idx)) !== this.sharedWas) throw new Error(this.viewing ? "You are looking at someone else's projects. Switch back to your own projects (on the Projects page) to change a Studio-wide setting." : "Only an Administrator can change this Studio-wide setting.");
      const own: any = { version: 1 }; for (const k of Studio.OWN) if ((idx as any)[k] !== undefined) own[k] = (idx as any)[k];
      await this.repo.pushFiles([{ path: this.space + INDEX, base64: jsonB64(own) }, ...files], message, remove);
      return (this.lastIndex = idx);
    }
    await this.repo.pushFiles([{ path: INDEX, base64: jsonB64(idx) }, ...files], message, remove);
    this.note(was, idx, message);
    return (this.lastIndex = idx);
  }
  /** Settings → History: notes what a save changed in the Studio-wide settings (lib/history.ts). Never holds up or fails the save. */
  private note(was: Partial<StudioIndex>, idx: StudioIndex, message: string) {
    if (this.repo.demo) return;
    const add = changesBetween(was, idx, this.me, message); if (!add.length) return;
    this.histQ = this.histQ.then(async () => { const h = await this.repo.getJSON<History>(HISTORY_FILE).catch(() => null); await this.repo.pushFiles([{ path: HISTORY_FILE, base64: jsonB64(addChanges(h?.data, add)) }], "Note a settings change"); }).catch(() => { /* the setting itself is saved; only its note is missing */ });
  }
  private histQ: Promise<void> = Promise.resolve();
  async loadHistory(): Promise<History> { await this.histQ; const h = await this.repo.getJSON<History>(HISTORY_FILE).catch(() => null); return addChanges(h?.data, []); }
  /** Puts parts of the settings back as the given changes found them (one save, itself noted in History). */
  async putBack(changes: Change[], message: string): Promise<StudioIndex> { return this.updateIndex((i) => { for (const c of changes) putBack(i, c); }, message); }
  private sharedOf(idx: StudioIndex) { const o: any = { ...idx }; for (const k of Studio.OWN) delete o[k]; return o; }

  async createProject(p: { name: string; template: string; category: string; client: string; content: any; summary?: string; diy?: { num: number } }): Promise<{ index: StudioIndex; id: string }> {
    const id = uid();
    const meta: ProjectMeta = {
      id, name: p.name, template: p.template, category: p.category, client: p.client, notes: "",
      status: "draft", createdAt: now(), updatedAt: now(), contentAt: now(), version: 0, summary: p.summary, exports: [],
      ...(p.diy && p.diy.num > 0 ? { diy: { num: Math.floor(p.diy.num) } } : {}),
    };
    const index = await this.updateIndex((i) => i.projects.unshift(meta), `Create project ${p.name}`, [{ path: `projects/${id}/content.json`, base64: jsonB64(p.content) }]);
    return { index, id };
  }

  /** A DIY self-edit website's project: its content and photos live only in the website's own database on its account,
   *  never in the Studio's. Returns that database (as a Repo), or null for every other project. */
  private async selfSite(id: string): Promise<Repo | null> {
    const p = (this.lastIndex || (await this.loadIndex())).projects.find((x) => x.id === id);
    if (p?.diy?.plan !== "self") return null;
    const r = p.host?.cf && this.siteRepo ? this.siteRepo(p) : null;
    if (!r) throw new Error("This self-edit website keeps its content in its own database, which can't be reached from here right now.");
    return r;
  }
  private selfIds(): Set<string> { return new Set((this.lastIndex?.projects || []).filter((x) => x.diy?.plan === "self").map((x) => x.id)); }

  async loadContent(id: string): Promise<any | null> {
    const own = await this.selfSite(id);
    if (own) return (await own.getJSON("content.json"))?.data ?? null;
    const f = await this.repo.getJSON(`projects/${id}/content.json`);
    return f ? f.data : null;
  }

  async saveContent(id: string, content: any, summary: string): Promise<StudioIndex> {
    const own = await this.selfSite(id);
    if (own) {
      // Saved in the website's own database (where its admin and pages read it); the Studio keeps only the summary.
      await own.pushFiles([{ path: "content.json", base64: jsonB64(content) }], "Update content (from the Studio)");
      return this.updateIndex((i) => { const m = i.projects.find((x) => x.id === id); if (m) { m.updatedAt = m.contentAt = now(); m.summary = summary; } }, "Update project summary");
    }
    return this.updateIndex(
      (i) => {
        const m = i.projects.find((x) => x.id === id);
        if (m) {
          m.updatedAt = m.contentAt = now();
          m.summary = summary;
        }
      },
      "Update project content",
      [{ path: `projects/${id}/content.json`, base64: jsonB64(content) }],
    );
  }

  /** Saves which engine the Studio's AI helpers use. */
  async saveAi(engine: "system" | "cloudflare" | "custom"): Promise<StudioIndex> {
    return this.updateIndex((i) => { if (engine === "system" || engine === "custom") i.ai = { engine }; else delete i.ai; }, "Choose the AI engine");
  }
  /** Saves a project's payment marker and note (without counting as an edit of the site). */
  async savePay(id: string, pay: PayInfo): Promise<StudioIndex> {
    return this.updateIndex((i) => { const m = i.projects.find((x) => x.id === id); if (m) { const c = cleanPay(pay); if (c) m.pay = c; else delete m.pay; } }, "Update a payment note");
  }
  /** The signed-in person (their email), set by the workspace: their personal notes are kept under their name. */
  me = "";
  private notesPath() { const k = String(this.me || "").trim().toLowerCase().replace(/@/g, "_at_").replace(/[^a-z0-9._-]/g, "_").slice(0, 120); return k ? `users/${k}/notes.json` : ""; }
  /** Personal notes on projects: only the person who wrote them sees them (Quick setup → Notes). */
  async loadNotes(): Promise<Record<string, { text: string; at: string }>> {
    const p = this.notesPath(); if (!p) return {};
    const f = await this.repo.getJSON<Record<string, { text: string; at: string }>>(p).catch(() => null);
    return f?.data && typeof f.data === "object" ? f.data : {};
  }
  async saveNote(id: string, text: string): Promise<string> {
    const p = this.notesPath(); if (!p) throw new Error("Sign in to keep personal notes.");
    const all = await this.loadNotes(), at = now(), t = String(text || "").slice(0, 20000);
    if (t.trim()) all[id] = { text: t, at }; else delete all[id];
    await this.repo.pushFiles([{ path: p, base64: jsonB64(all) }], "Update my notes");
    return at;
  }
  async updateMeta(id: string, patch: Partial<ProjectMeta>, message = "Update project details"): Promise<StudioIndex> {
    return this.updateIndex((i) => {
      const m = i.projects.find((x) => x.id === id);
      if (m) Object.assign(m, patch, { updatedAt: now() });
    }, message);
  }

  async uploadAsset(id: string, file: File): Promise<{ path: string }> {
    const path = `assets/uploads/${Date.now()}-${safeFileName(file.name)}`;
    const own = await this.selfSite(id);
    if (own) { await own.putFile(path, bytesB64(await blobToBytes(file)), `Upload ${file.name}`); return { path }; }
    await this.repo.putFile(`projects/${id}/${path}`, bytesB64(await blobToBytes(file)), `Upload ${file.name}`);
    return { path };
  }

  /** Pictures from an imported site ZIP, at the paths its content names (only the uploads folder). */
  async importAssets(id: string, list: { path: string; data: Uint8Array }[], step?: (done: number, of: number) => void): Promise<void> {
    const ok = list.filter((f) => /^assets\/uploads\/[\w][\w.\-]{0,200}$/.test(f.path));
    const own = await this.selfSite(id);
    if (own) { for (let i = 0; i < ok.length; i++) { step?.(i, ok.length); await own.putFile(ok[i].path, bytesB64(ok[i].data), `Import ${ok[i].path.split("/").pop()}`); } return; }
    for (let i = 0; i < ok.length; i++) { step?.(i, ok.length); await this.repo.putFile(`projects/${id}/${ok[i].path}`, bytesB64(ok[i].data), `Import ${ok[i].path.split("/").pop()}`); }
  }

  /** An image of a project: the Studio's copy, or else the live site's (images uploaded in the site's own CMS stay there). */
  async assetBlob(id: string, path: string): Promise<Blob | null> {
    const b = await this.repo.getRaw(`projects/${id}/${path}`);
    if (b) return b;
    const p = this.lastIndex?.projects.find((x) => x.id === id);
    const site = p && this.siteRepo ? this.siteRepo(p) : null;
    return site ? site.getRaw(path).catch(() => null) : null;
  }

  async duplicate(id: string, name: string): Promise<StudioIndex> {
    const idx = await this.loadIndex();
    const src = idx.projects.find((p) => p.id === id);
    if (!src) throw new Error("Project not found");
    const content = await this.loadContent(id);
    const nid = uid();
    const files = [{ path: `projects/${nid}/content.json`, base64: jsonB64(content) }];
    for (const p of collectAssetPaths(content)) {
      const b = await this.assetBlob(id, p);
      if (b) files.push({ path: `projects/${nid}/${p}`, base64: bytesB64(await blobToBytes(b)) });
    }
    const copy: ProjectMeta = { ...src, id: nid, name, status: "draft", version: 0, exports: [], publish: undefined, host: undefined, pay: undefined, createdAt: now(), updatedAt: now() };
    return this.updateIndex((i) => i.projects.unshift(copy), `Duplicate ${src.name}`, files);
  }

  async remove(id: string): Promise<StudioIndex> {
    const paths = await this.repo.list(`projects/${id}/`);
    return this.updateIndex((i) => (i.projects = i.projects.filter((p) => p.id !== id)), "Delete project", [], paths);
  }

  async recordExport(id: string, rec: Omit<ExportRec, "version" | "at">, content: any, status: ProjectMeta["status"], publish?: PublishTarget, siteSha?: string, host?: HostCfg): Promise<{ index: StudioIndex; version: number }> {
    let version = 0;
    const idx0 = await this.loadIndex();
    const m0 = idx0.projects.find((x) => x.id === id);
    version = (m0?.version || 0) + 1;
    const index = await this.updateIndex(
      (i) => {
        const m = i.projects.find((x) => x.id === id);
        if (!m) return;
        m.version = version;
        m.exports.unshift({ ...rec, version, at: now() });
        m.exports = m.exports.slice(0, 50);
        if (status === "published" || m.status !== "published") m.status = status;
        if (publish) m.publish = publish;
        if (host) m.host = host;
        m.updatedAt = now();
        // Published with content: the site and the Studio now hold the same content.
        if (siteSha) { m.siteSha = siteSha; m.syncedAt = m.updatedAt; }
      },
      `Export v${version}`,
      [{ path: `projects/${id}/exports/v${version}.json`, base64: jsonB64(content) }],
    );
    return { index, version };
  }

  async loadSnapshot(id: string, version: number): Promise<any | null> {
    const f = await this.repo.getJSON(`projects/${id}/exports/v${version}.json`);
    return f ? f.data : null;
  }

  /** Copy content edited in a published site's own CMS back into the Studio project. */
  /** `track`: remember this site as the one the project is in step with (false for a secondary copy, e.g. GitHub beside Netlify). */
  async importFromSite(id: string, site: Repo, track = true): Promise<{ index: StudioIndex; content: any; missing: string[] }> {
    const f = await site.getJSON("content.json");
    if (!f) throw new Error("The site has no content.json yet.");
    // Only the content is copied, so a pull is quick however many photos the site has.
    // Images stay on the site and load from there (see assetBlob) until the Studio has its own copy.
    const index = await this.updateIndex((i) => {
      const m = i.projects.find((x) => x.id === id);
      if (m && !track) { m.updatedAt = m.contentAt = now(); m.summary = TEMPLATES[m.template]?.summary(f.data) ?? m.summary; }
      else if (m) { m.updatedAt = m.contentAt = m.syncedAt = now(); m.siteSha = f.sha; m.summary = TEMPLATES[m.template]?.summary(f.data) ?? m.summary; }
    }, "Update from the live site (edited in its own Picaffectz Web Studio)", this.selfIds().has(id) ? [] : [{ path: `projects/${id}/content.json`, base64: jsonB64(f.data) }]);
    return { index, content: f.data, missing: [] };
  }

  /** Copies photos the Studio doesn't have from a site (used when pulling from a secondary copy). Returns how many were missing everywhere. */
  async copyMissingAssets(id: string, content: any, from: Repo): Promise<number> {
    if (this.selfIds().has(id)) return 0; // a self-edit website's photos stay in its own database
    const have = new Set(await this.repo.list(`projects/${id}/assets/`).catch(() => [] as string[]));
    const files: { path: string; base64: string }[] = [];
    let missing = 0;
    for (const p of collectAssetPaths(content)) {
      if (have.has(`projects/${id}/${p}`)) continue;
      const b = await from.getRaw(p).catch(() => null);
      if (b) files.push({ path: `projects/${id}/${p}`, base64: bytesB64(await blobToBytes(b)) });
      else missing++;
    }
    if (files.length) await this.repo.pushFiles(files, `Copy ${files.length} photo(s) from the live site`);
    return missing;
  }

  /** Saves the Studio's name and logo (a PNG data URL, "" to remove it) for every device. tint: the logo's colour to
   *  theme the Studio with, "" for the standard colours, undefined to leave it as it is. mode: light or dark (undefined: unchanged). */
  /** bg: undefined keeps the background as it is, null removes it; a picture given as a data URL is saved as studio-assets/studio-bg.jpg. */
  async saveBrand(name: string, logo: string | null, tint?: string, mode?: "light" | "dark", anim?: string, layout?: string, bg?: import("./brand").StudioBg | null): Promise<StudioIndex> {
    const files: { path: string; base64: string }[] = [];
    if (logo) files.push({ path: "studio-assets/logo.png", base64: logo.split(",")[1] });
    let bgRec: import("./brand").StudioBg | undefined;
    if (bg) { bgRec = { ...bg }; if (bg.t === "image" && bg.img?.startsWith("data:")) { files.push({ path: "studio-assets/studio-bg.jpg", base64: bg.img.split(",")[1] }); bgRec.img = "studio-assets/studio-bg.jpg"; } if (bg.t !== "image") delete bgRec.img; }
    return this.updateIndex((i) => {
      i.brand = { name: name.trim(), v: Date.now(), ...(logo ? { logo: "studio-assets/logo.png" } : logo === "" ? {} : i.brand?.logo ? { logo: i.brand.logo } : {}), ...((tint === undefined ? i.brand?.tint : tint) ? { tint: tint === undefined ? i.brand!.tint : tint } : {}), ...((mode ?? i.brand?.mode) === "light" ? { mode: "light" as const } : {}), ...((anim ?? i.brand?.anim) ? { anim: anim ?? i.brand!.anim } : {}), ...((layout ?? i.brand?.layout) ? { layout: layout ?? i.brand!.layout } : {}), ...(bg === undefined ? (i.brand?.bg ? { bg: i.brand.bg } : {}) : bgRec ? { bg: bgRec } : {}) };
    }, "Update the Studio's name and logo", files);
  }

  /** A details sheet for one type of website on the DIY Studio page (Settings → DIY Studio): the file is kept in the
   *  Studio's data, and its original name in the DIY Studio settings. base64 null removes it (the Studio's own sheet is then offered). */
  async saveRefDoc(kind: string, ext: string, name: string, base64: string | null): Promise<StudioIndex> {
    const path = `studio-assets/diy-docs/${kind}.${ext}`;
    return this.updateIndex((i) => {
      const p: any = i.prefs || (i.prefs = {}), d: any = p.design || (p.design = {}), refs: any = d.refs || (d.refs = {}), r: any = refs[kind] || (refs[kind] = {});
      if (base64) r[ext] = name; else delete r[ext]; r.v = Date.now();
      if (!r.txt && !r.docx && !r.xlsx && !r.note) delete refs[kind]; if (!Object.keys(refs).length) delete d.refs;
    }, base64 ? `Add the ${kind} details sheet (.${ext})` : `Remove the ${kind} details sheet (.${ext})`, base64 ? [{ path, base64 }] : [], base64 ? [] : [path]);
  }
  /** A details sheet uploaded with saveRefDoc (null when there is none). */
  refDocBlob(kind: string, ext: string): Promise<Blob | null> { return this.repo.getRaw(`studio-assets/diy-docs/${kind}.${ext}`).catch(() => null); }

  async saveMenu(template: string, m: MenuCfg | null): Promise<StudioIndex> {
    return this.updateIndex((i) => {
      const all = cleanMenus(i.menus); const c = m && cleanMenu(m);
      // A Site Studio Menu may hold only the Studio tab's list (studioItems) and no list for sites' own admin pages.
      if (c && (c.items.length || c.studioItems?.length)) all[template] = c; else delete all[template];
      if (Object.keys(all).length) i.menus = all; else delete i.menus;
    }, "Update the admin menu");
  }

  /** Pinned tools are each project's own choice. */
  async savePinned(id: string, list: string[]): Promise<StudioIndex> {
    return this.updateIndex((i) => { const m = i.projects.find((x) => x.id === id); if (m) m.pinned = [...new Set(list)]; }, "Update a project's pinned tools");
  }

  /** Whether the project editor shows the live preview: each project's own choice. */
  async savePreviewOn(id: string, on: boolean): Promise<StudioIndex> {
    return this.updateIndex((i) => { const m = i.projects.find((x) => x.id === id); if (m) { if (on) m.preview = true; else delete m.preview; } }, on ? "Show a project's live preview" : "Hide a project's live preview");
  }

  async saveBadge(b: BadgeCfg): Promise<StudioIndex> {
    return this.updateIndex((i) => { i.badge = cleanBadge(b); }, "Update the “Powered by” badge");
  }

  /** Remember that the live site's current content is accounted for (e.g. "keep the Studio's version"). */
  async markSynced(id: string, sha: string): Promise<StudioIndex> {
    return this.updateIndex((i) => {
      const m = i.projects.find((x) => x.id === id);
      if (m) { m.siteSha = sha; m.syncedAt = now(); }
    }, "Mark the live site as reviewed");
  }

  /**
   * Compares a project with its live site. "pull": the site's CMS changed the content and the Studio
   * hasn't, so it's safe to copy over. "conflict": both changed since they were last in step.
   */
  async siteState(p: ProjectMeta, site: Repo): Promise<SiteState> {
    const f = await site.getText("content.json");
    if (!f) return { kind: "none" };
    if (p.siteSha && p.siteSha === f.sha) return { kind: "same" };
    const local = await this.loadContent(p.id);
    let live: any = null;
    try { live = JSON.parse(f.text); } catch { return { kind: "none" }; }
    if (local && stable(local) === stable(live)) {
      if (p.siteSha !== f.sha) await this.markSynced(p.id, f.sha).catch(() => {});
      return { kind: "same" };
    }
    const siteAt = await site.lastChange("content.json");
    const edited = p.contentAt || p.updatedAt;
    // Without a record of the last sync (projects published before this existed), compare dates instead.
    const studioChanged = p.syncedAt ? edited > p.syncedAt : !siteAt || edited > siteAt;
    return { kind: studioChanged ? "conflict" : "pull", siteAt };
  }
}

function normalise(i: any): StudioIndex {
  return {
    version: 1,
    ...(i?.brand && typeof i.brand.name === "string" ? { brand: { name: i.brand.name, ...(typeof i.brand.logo === "string" ? { logo: i.brand.logo } : {}), ...(typeof i.brand.v === "number" ? { v: i.brand.v } : {}), ...(typeof i.brand.tint === "string" && /^#[0-9a-f]{6}$/i.test(i.brand.tint) ? { tint: i.brand.tint } : {}), ...(i.brand.mode === "light" ? { mode: "light" as const } : {}), ...(typeof i.brand.anim === "string" && /^[a-z0-9-]{1,20}$/.test(i.brand.anim) ? { anim: i.brand.anim } : {}), ...(typeof i.brand.layout === "string" && /^[a-z0-9-]{1,20}$/.test(i.brand.layout) ? { layout: i.brand.layout } : {}), ...(cleanBg(i.brand.bg) ? { bg: cleanBg(i.brand.bg) } : {}) } } : {}),
    ...(i?.prefs && typeof i.prefs === "object" && Object.keys(cleanPrefs(i.prefs)).length ? { prefs: cleanPrefs(i.prefs) } : {}),
    ...(i?.badge && typeof i.badge === "object" ? { badge: cleanBadge(i.badge) } : {}),
    ...(i?.menus && Object.keys(cleanMenus(i.menus)).length ? { menus: cleanMenus(i.menus) } : {}),
    ...(i?.pdefs && Object.keys(cleanPdefs(i.pdefs)).length ? { pdefs: cleanPdefs(i.pdefs) } : {}),
    ...(i?.hosted && typeof i.hosted.url === "string" ? { hosted: i.hosted } : {}),
    ...(Array.isArray(i?.clientFeatures?.hide) ? { clientFeatures: { hide: i.clientFeatures.hide.filter((x: any) => typeof x === "string").slice(0, 60), ...(+i.clientFeatures.themes > 0 ? { themes: Math.floor(+i.clientFeatures.themes) } : {}), ...(Object.keys(cleanThemeList(i.clientFeatures.themeList)).length ? { themeList: cleanThemeList(i.clientFeatures.themeList) } : {}), ...(i.clientFeatures.max && typeof i.clientFeatures.max === "object" ? { max: Object.fromEntries(Object.entries(i.clientFeatures.max).filter(([k, v]) => /^[a-z]{1,20}$/.test(k) && Number.isFinite(+(v as any)) && +(v as any) >= 0).map(([k, v]) => [k, Math.floor(+(v as any))])) } : {}) } } : {}),
    ...(i?.ai?.engine === "system" || i?.ai?.engine === "custom" ? { ai: { engine: i.ai.engine as "system" | "custom" } } : {}),
    ...(Array.isArray(i?.dash?.stats) || PROJECT_VIEWS.includes(i?.dash?.view) ? { dash: { ...(Array.isArray(i?.dash?.stats) ? { stats: i.dash.stats.filter((x: any) => typeof x === "string").slice(0, 20) } : {}), ...(PROJECT_VIEWS.includes(i?.dash?.view) && i.dash.view !== "cards" ? { view: i.dash.view as ProjectView } : {}) } } : {}),
    ...(Array.isArray(i?.partners) ? { partners: i.partners.filter((x: any) => x && typeof x.id === "string") } : {}),
    ...(Array.isArray(i?.designs) && i.designs.length ? { designs: cleanDesigns(i.designs) } : {}),
    ...(Array.isArray(i?.pinned) ? { pinned: i.pinned.filter((x: any) => typeof x === "string").slice(0, 20) } : {}),
    ...(i?.flows && typeof i.flows === "object" && Object.keys(cleanFlows(i.flows)).length ? { flows: cleanFlows(i.flows) } : {}),
    categories: Array.isArray(i?.categories) ? i.categories : [],
    projects: (Array.isArray(i?.projects) ? i.projects : []).map((p: any) => ({ exports: [], version: 0, notes: "", client: "", status: "draft", ...p })),
  };
}

/** JSON with sorted keys, so key order doesn't count as a change. */
export const sameContent = (a: any, b: any) => stable(a) === stable(b);

/** Top-level sections whose content differs (hero, about, theme…). */
export function changedSections(a: any, b: any): string[] {
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  return [...keys].filter((k) => stable(a?.[k]) !== stable(b?.[k])).sort();
}

function stable(v: any): string {
  if (Array.isArray(v)) return "[" + v.map(stable).join(",") + "]";
  if (v && typeof v === "object") return "{" + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ":" + stable(v[k])).join(",") + "}";
  return JSON.stringify(v ?? null);
}
