// A project's preview link: a private address showing the draft as last saved, for clients and teammates to look at
// before it is published. Kept up to date each time the project is saved; it can be turned off or replaced by a new link.
// Search engines never list it: the address ends in #/preview/<key> (never sent to a server or a crawler), the Studio's
// pages say noindex, and the database answers it with X-Robots-Tag: noindex. Lives in the Studio's Cloudflare database
// (worker/db-worker.ts, /pv/*).
import { currentBadge } from "./badge";
import { cfCall } from "./cfdb";

export type PreviewState = { token: string; on: boolean; updated_at: string } | null;
const sc = (studio: string) => "scope=" + encodeURIComponent("studio:" + studio);
export const previewLink = (token: string) => location.origin + location.pathname.replace(/[^/]*$/, "") + "#/preview/" + token;

export const pvGet = (api: string, studio: string, project: string) => cfCall<PreviewState>(api, `/pv/get?${sc(studio)}&project=${encodeURIComponent(project)}`);
/** Saves the draft to the preview, with the Studio's "Powered by" badge look (Settings → badge), as a published site gets it
 *  in assets/badge.js: templates/pv.js hands it to the page, so the preview's badge shows and links like the real one. */
export const pvSave = (api: string, studio: string, o: { project: string; name: string; template: string; content: any; on?: boolean }) =>
  cfCall<PreviewState>(api, `/pv/save?${sc(studio)}`, { method: "POST", body: JSON.stringify({ ...o, content: { ...(o.content || {}), __studioBadge: currentBadge() } }) });
export const pvToggle = (api: string, studio: string, project: string, on: boolean) => cfCall<PreviewState>(api, `/pv/toggle?${sc(studio)}`, { method: "POST", body: JSON.stringify({ project, on }) });
export const pvRenew = (api: string, studio: string, project: string) => cfCall<PreviewState>(api, `/pv/renew?${sc(studio)}`, { method: "POST", body: JSON.stringify({ project }) });

/** The visitor's side (no sign-in: the link is the key). */
export async function pvOpen(api: string, token: string): Promise<{ name: string; template: string; updated_at: string; content: any }> {
  const r = await fetch(api.replace(/\/+$/, "") + "/pv/" + token, { cache: "no-store" });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j?.error || "Couldn't open the preview."), { status: r.status });
  return j;
}
/** Where the preview's pictures come from: every { path: "assets/…" } in the content, served through the link. */
export function pvAssets(api: string, token: string, content: any): Record<string, string> {
  const out: Record<string, string> = {}, base = api.replace(/\/+$/, "") + `/pv/${token}/f/`;
  const walk = (o: any) => { if (!o || typeof o !== "object") return; if (typeof o.path === "string" && o.path.startsWith("assets/")) out[o.path] = base + o.path.split("/").map(encodeURIComponent).join("/"); for (const v of Object.values(o)) walk(v); };
  walk(content); return out;
}
