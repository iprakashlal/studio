// Site admin tabs: the projects open in the Studio, each in a tab like a file in an editor. Only the tab on screen has
// its editor running; the others are kept here as a snapshot (unsaved edits, the section and scroll where they were
// left), so leaving a project for a Studio task or another project never loses anything, and costs nothing while away.
// The snapshots are also kept in this browser (IndexedDB), so a reload or a Studio update brings them back.
import { useSyncExternalStore } from "react";

export type TabSnap = {
  /** The content with unsaved edits (null: nothing unsaved). */
  draft: any | null;
  /** The project's content time when the tab was left (ProjectMeta.contentAt): changed since means it was saved elsewhere. */
  contentAt: string;
  /** Where the editor was: its open section (AT_HOME for Home), the form's scroll, Settings with the preview beside. */
  cat: string; scroll: number; settsPv: boolean;
  /** The unsaved changes by name ("Products", "Hero → Heading"), for the tab's hover card. */
  names: string[]; more: number;
  /** When it was left. */
  at: number;
};

export const TAB_LIMIT = 6;

type State = { ready: boolean; tabs: string[]; dirty: Record<string, boolean>; /** Publishing (or another long job) in it now. */ busy: Record<string, boolean>; /** Finished while its tab was in the background. */ done: Record<string, boolean>; snaps: Record<string, TabSnap>; used: Record<string, number>; studioHash: string };
let state: State = { ready: false, tabs: [], dirty: {}, busy: {}, done: {}, snaps: {}, used: {}, studioHash: "#/" };
let key = "", persist = true;
const subs = new Set<() => void>();
const set = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
const listKey = () => "studio-tabs:" + key;
const saveList = () => { if (!key) return; try { localStorage.setItem(listKey(), JSON.stringify({ tabs: state.tabs, used: state.used })); } catch { /* private mode: the tabs last this visit */ } };

// ---- IndexedDB: one record per tab (key "user:project") ----
let dbp: Promise<IDBDatabase | null> | null = null;
const db = () => dbp || (dbp = new Promise((res) => {
  try {
    const r = indexedDB.open("studio-tabs", 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("snaps"); };
    r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null);
  } catch { res(null); }
}));
const idb = async (mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest | void): Promise<any> => {
  const d = await db(); if (!d) return undefined;
  return new Promise((res) => {
    try { const tx = d.transaction("snaps", mode), r = run(tx.objectStore("snaps")); tx.oncomplete = () => res(r ? (r as IDBRequest).result : undefined); tx.onerror = () => res(undefined); tx.onabort = () => res(undefined); } catch { res(undefined); }
  });
};
const plain = (v: any) => { try { return structuredClone(v); } catch { return JSON.parse(JSON.stringify(v)); } };
const putDb = (id: string, s: TabSnap) => { if (persist && key) void idb("readwrite", (st) => { st.put(plain(s), key + ":" + id); }); };
const delDb = (id: string) => { if (key) void idb("readwrite", (st) => { st.delete(key + ":" + id); }); };

export const siteTabs = {
  /** Reads this person's tabs (once per person; demo Studios keep them for this visit only). */
  async load(user: string, opts: { persist: boolean }) {
    const k = user || "me"; if (k === key && state.ready) return;
    key = k; persist = opts.persist;
    let tabs: string[] = [], used: Record<string, number> = {};
    if (persist) try { const j = JSON.parse(localStorage.getItem(listKey()) || "{}"); if (Array.isArray(j.tabs)) tabs = j.tabs.filter((x: any) => typeof x === "string").slice(0, TAB_LIMIT); if (j.used && typeof j.used === "object") used = j.used; } catch { /* starts empty */ }
    const snaps: Record<string, TabSnap> = {}, dirty: Record<string, boolean> = {};
    if (persist) await Promise.all(tabs.map(async (id) => { const s = await idb("readonly", (st) => st.get(key + ":" + id)); if (s && typeof s === "object") { snaps[id] = s; if (s.draft) dirty[id] = true; } }));
    set({ ready: true, tabs, used, snaps, dirty });
  },
  get: () => state,
  isOpen: (id: string) => state.tabs.includes(id),
  /** Opens a project's tab (at the end), or marks it used if it is open. */
  open(id: string) { const used = { ...state.used, [id]: Date.now() }; set({ used, tabs: state.tabs.includes(id) ? state.tabs : [...state.tabs, id] }); saveList(); },
  /** Closes a tab and forgets its snapshot (and its unsaved edits). */
  close(id: string) {
    if (!state.tabs.includes(id)) return;
    const snaps = { ...state.snaps }, dirty = { ...state.dirty }, used = { ...state.used }; delete snaps[id]; delete dirty[id]; delete used[id];
    set({ tabs: state.tabs.filter((x) => x !== id), snaps, dirty, used }); saveList(); delDb(id);
  },
  move(id: string, to: number) { const t = state.tabs.filter((x) => x !== id); t.splice(Math.max(0, Math.min(to, t.length)), 0, id); set({ tabs: t }); saveList(); },
  /** The open project's editor tells whether it has unsaved edits (its tab shows the amber dot). */
  setDirty(id: string, on: boolean) { if (!!state.dirty[id] === on) return; set({ dirty: { ...state.dirty, [id]: on } }); },
  setBusy(id: string, on: boolean) { if (!!state.busy[id] === on) return; set({ busy: { ...state.busy, [id]: on } }); },
  setDone(id: string, on: boolean) { if (!!state.done[id] === on) return; set({ done: { ...state.done, [id]: on } }); },
  anyBusy: () => Object.values(state.busy).some(Boolean),
  /** The snapshot a project's editor opens from (null: open it as usual). */
  snap: (id: string): TabSnap | null => state.snaps[id] || null,
  /** Keeps a project's snapshot (when its editor is left, and now and then while edits are unsaved). Ignored once the tab is closed. */
  keep(id: string, s: TabSnap) {
    if (!state.tabs.includes(id)) return;
    set({ snaps: { ...state.snaps, [id]: s }, dirty: { ...state.dirty, [id]: !!s.draft } });
    putDb(id, s);
  },
  /** Drops a snapshot's unsaved edits (the saved version was chosen instead). */
  dropDraft(id: string) { const s = state.snaps[id]; if (s?.draft) this.keep(id, { ...s, draft: null, names: [], more: 0 }); },
  /** The last Studio screen (not a project), for the Studio tab. */
  studioAt(hash: string) { if (hash !== state.studioHash) set({ studioHash: hash }); },
  /** Projects that no longer exist lose their tabs. */
  prune(ids: Set<string>) { for (const id of state.tabs) if (!ids.has(id)) this.close(id); },
};

const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useSiteTabs = () => useSyncExternalStore(sub, () => state);
