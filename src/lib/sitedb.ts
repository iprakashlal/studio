// A site's own database: a Cloudflare D1 database ("pcz-site-<site>") just for that site's content, photos, orders,
// customers and visits, bound to the Studio's database Worker (SITE_<site>), which uses it for that site's rows from then
// on (worker routedDb). Sign-in, people, connections and the Studio's own records stay in the main database.
import { Cloudflare } from "./cloudflare";
import { CFDB_DATABASE, CFDB_WORKER, cfCall } from "./cfdb";
import { CFDB_VERSION, SITE_DB_PREFIX, SITE_TABLES, siteDbBinding, siteDbName } from "./cfdbSchema";
import { STUDIO_BUILD } from "../build-info";

export type SiteDbState = { site: string; bound: boolean; state: "" | "copying" | "ready"; at?: string };
const sq = (site: string) => "scope=" + encodeURIComponent("site:" + site);
/** Where this site's data is kept (needs a sign-in to the database as the site's Administrator). */
export const siteDbState = (api: string, site: string) => cfCall<SiteDbState>(api, "/sdb?" + sq(site));

/** Makes the site's own D1 database (or finds it) and connects it to the database Worker on that account. The Worker's
 *  secrets and settings are kept; its code is this Studio's (the same as Update the database). */
export async function bindSiteDb(cf: Cloudflare, account: string, api: string, site: string, step: (s: string) => void) {
  step("Making the site's own database");
  let list = await cf.d1List(account);
  const main = list.find((d) => d.name === CFDB_DATABASE); if (!main) throw new Error("The Studio's database isn't on this Cloudflare account.");
  let own = list.find((d) => d.name === siteDbName(site));
  if (!own) {
    try { own = await cf.d1Create(account, siteDbName(site)); }
    catch (e: any) { if (/limit|maximum|exceed/i.test(String(e?.message))) throw new Error("Cloudflare won't make another database on this account: the free plan allows 10. Upgrade to Workers Paid (from $5 a month, 50,000 databases) or keep this site in the shared database."); throw e; }
    list = await cf.d1List(account);
  }
  step("Connecting it to the database Worker");
  const r = await fetch(`templates/cfdb/worker.js?v=${STUDIO_BUILD.id}`, { cache: "no-store" });
  if (!r.ok) throw new Error("Couldn't load the database Worker from the Studio.");
  const sites = list.filter((d) => d.name.startsWith(SITE_DB_PREFIX)).map((d) => ({ name: siteDbBinding(d.name.slice(SITE_DB_PREFIX.length)), id: d.uuid }));
  await cf.upload(account, CFDB_WORKER, await r.text(), { d1: [{ name: "DB", id: main.uuid }, ...sites], keep: true, ai: true });
  step("Waiting for Cloudflare to switch to it");
  // Cloudflare answers with the previous build for a few seconds after an upload.
  for (let i = 0; i < 25; i++) {
    try { const j = await cfCall<SiteDbState>(api, "/sdb?" + sq(site)); if (j.bound) return; } catch (e: any) { if (e?.status === 401 || e?.status === 403) { const h = await (await fetch(api + "/?t=" + Date.now(), { cache: "no-store" })).json().catch(() => null); if ((h?.sites || 0) >= sites.length && (+h?.v || 0) >= CFDB_VERSION) return; } }
    await new Promise((ok) => setTimeout(ok, 2000));
  }
  throw new Error("The site's database was made, but the database Worker doesn't see it yet. Wait a minute and try again.");
}

/** A new site: it uses its own database from the start (nothing to move). */
export const useSiteDb = (api: string, site: string) => cfCall(api, "/sdb/state?" + sq(site), { method: "POST", body: JSON.stringify({ state: "ready" }) });

/** A site already in the shared database: its rows are copied into its own, the site switches to it, anything written in
 *  the meantime is copied too, then its rows leave the shared database. Safe to run again if it stops part way. */
export async function moveSiteData(api: string, site: string, step: (s: string) => void, /** After switching: every copy of the database Worker sees the switch within 15 seconds. */ settle: () => Promise<void> = () => new Promise((ok) => setTimeout(ok, 16_000))) {
  const post = <T = any>(path: string, b: any) => cfCall<T>(api, path + "?" + sq(site), { method: "POST", body: JSON.stringify(b) });
  const tables = Object.keys(SITE_TABLES);
  const copy = async (label: string) => {
    let n = 0;
    for (const table of tables) {
      let after: number | null = 0;
      while (after != null) { const r: { copied: number; next: number | null } = await post("/sdb/copy", { table, after }); n += r.copied; after = r.next; step(`${label}: ${table} (${n} rows)`); }
    }
    return n;
  };
  const st = await siteDbState(api, site);
  if (st.state !== "ready") { await post("/sdb/state", { state: "copying" }); await copy("Copying"); await post("/sdb/state", { state: "ready" }); step("Switching the site to its own database"); await settle(); }
  await copy("Copying anything new");
  for (const table of tables) { let left = 1; while (left > 0) { left = (await post<{ left: number }>("/sdb/clean", { table })).left; step(`Clearing the shared copy: ${table}`); } }
}
