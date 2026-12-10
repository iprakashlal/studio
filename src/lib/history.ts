// Settings → History: a record of changes to the Studio-wide settings that are kept with the Studio's project list
// (its look, the badge, the admin menus, project defaults, the AI engine, the dashboard, pinned tools and website flows).
// Every such save goes through Studio.updateIndex, which notes here what changed: who, when, and what it was before,
// so a change can be undone and the settings put back to how they were at a moment.
// Settings kept elsewhere (sign-in, people and roles, keys and tokens, DIY Studio, hosting) are not recorded. No key, token
// or password is ever written here: a part that holds one (Project defaults can hold a payment gateway's) is noted as
// changed, without its values and without a copy to go back to.
import type { StudioIndex } from "./studio";

export const HISTORY_FILE = "studio-history.json";
/** The recorded parts: what each is called, and the settings section it is changed in. */
export const HIST_KEYS: Record<string, [label: string, tab: string]> = {
  brand: ["Studio name & look", "customize"], badge: ["“Powered by” badge", "pdefs"], menus: ["Site Studio Menu", "pdefs"], pdefs: ["Project defaults", "pdefs"],
  ai: ["AI engine", "ai"], dash: ["Dashboard numbers and project view", "general"], pinned: ["Pinned project tools", "general"], flows: ["Website flows", "flows"],
};
/** One change. `before` is that part as it was (left out when it was not set, or when it is too large to keep: `big`). */
export type Change = { id: string; at: number; who: string; key: string; msg: string; what: string[]; before?: unknown; unset?: 1; big?: 1; /** That part holds a key (a payment gateway's, say): its values are neither shown nor kept, so it can't be undone from here. */ priv?: 1 };
export type History = { v: 1; changes: Change[] };
const KEEP = 80, BIG = 30_000;

/** Names of fields that hold a key, token or password. Their values are never written to the history or shown. */
const SECRET = /key|secret|token|pass|pin\b|salt|signature|credential/i;
const holdsSecret = (v: any, name = ""): boolean => v && typeof v === "object" ? Object.entries(v).some(([k, x]) => holdsSecret(x, Array.isArray(v) ? name : k)) : SECRET.test(name) && v !== undefined && v !== null && v !== "" && typeof v !== "boolean";
const show = (v: unknown): string => v === undefined || v === null || v === "" ? "not set" : typeof v === "object" ? (Array.isArray(v) ? `${v.length} item${v.length === 1 ? "" : "s"}` : "set") : String(v).length > 42 ? String(v).slice(0, 40) + "…" : String(v);
/** What differs between two values, as short lines ("mode: dark → light"), at most `max`. A picture's version number is not news. */
export function describe(a: unknown, b: unknown, max = 4): string[] {
  const out: string[] = [];
  const walk = (x: any, y: any, path: string) => {
    if (out.length > max || JSON.stringify(x) === JSON.stringify(y)) return;
    const objs = (v: any) => v && typeof v === "object" && !Array.isArray(v);
    if (objs(x) || objs(y)) { if (objs(x ?? {}) && objs(y ?? {})) { for (const k of new Set([...Object.keys(x || {}), ...Object.keys(y || {})])) walk(x?.[k], y?.[k], path ? `${path} › ${k}` : k); return; } }
    if (path === "v") return;
    if (SECRET.test(path.split(" › ").pop() || "")) { out.push(`${path}: changed`); return; }
    out.push(`${path || "value"}: ${show(x)} → ${show(y)}`);
  };
  walk(a, b, "");
  return out.length > max ? [...out.slice(0, max), "and more"] : out;
}
/** The changes between two states of the Studio's list, one per recorded part that differs. */
export function changesBetween(was: Partial<StudioIndex>, now: Partial<StudioIndex>, who: string, msg: string, at = Date.now()): Change[] {
  const out: Change[] = [];
  for (const key of Object.keys(HIST_KEYS)) {
    const a = (was as any)[key], b = (now as any)[key];
    if (JSON.stringify(a ?? null) === JSON.stringify(b ?? null)) continue;
    const what = describe(a, b); if (!what.length) continue; // only a picture's version moved
    const c: Change = { id: at.toString(36) + "-" + key, at, who, key, msg, what };
    if (holdsSecret(a) || holdsSecret(b)) c.priv = 1; else if (a === undefined) c.unset = 1; else if (JSON.stringify(a).length > BIG) c.big = 1; else c.before = a;
    out.push(c);
  }
  return out;
}
/** The recorded parts of a list, copied (to compare with after a change). */
export const histParts = (i: StudioIndex) => { const o: any = {}; for (const k of Object.keys(HIST_KEYS)) if ((i as any)[k] !== undefined) o[k] = JSON.parse(JSON.stringify((i as any)[k])); return o as Partial<StudioIndex>; };
export const addChanges = (h: History | null | undefined, add: Change[]): History => ({ v: 1, changes: [...add, ...((h?.changes || []).filter((c) => c && typeof c.at === "number" && HIST_KEYS[c.key]))].slice(0, KEEP) });
export const canUndo = (c: Change) => !c.big && !c.priv && (c.unset === 1 || c.before !== undefined);
/** Puts one part back to how a change found it. */
export function putBack(i: StudioIndex, c: Change) { if (c.unset) delete (i as any)[c.key]; else (i as any)[c.key] = JSON.parse(JSON.stringify(c.before)); }
/** To have the settings as they were at `at`: for each part, the oldest change made after that moment (its "before" is that state).
 *  `blocked` are parts changed since then that can't be put back (too large to have been kept, or holding a key). */
export function restorePlan(h: History, at: number): { undo: Change[]; blocked: Change[]; count: number } {
  const later = h.changes.filter((c) => c.at > at), undo: Change[] = [], blocked: Change[] = [];
  for (const key of Object.keys(HIST_KEYS)) {
    const mine = later.filter((c) => c.key === key); if (!mine.length) continue;
    const first = mine[mine.length - 1]; // newest first in the file
    (canUndo(first) ? undo : blocked).push(first);
  }
  return { undo, blocked, count: later.length };
}
