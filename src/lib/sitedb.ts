// A site's own database: a Cloudflare D1 database ("pcz-site-<site>") just for that site's content, photos, orders,
// customers and visits, bound to the Studio's database Worker (SITE_<site>), which uses it for that site's rows from then
// on (worker routedDb). Sign-in, people, connections and the Studio's own records stay in the main database.
import { Cloudflare } from "./cloudflare";
import { CFDB_DATABASE, CFDB_WORKER, cfCall, newWorkerSecret } from "./cfdb";
import { CFDB_TABLES, CFDB_UPGRADES, CFDB_VERSION, SITE_DB_PREFIX, SITE_TABLES, siteDbBinding, siteDbName } from "./cfdbSchema";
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
  // A Worker without its SECRET (or not on this account yet) gets one, so sign-in works there.
  const hasSecret = (await cf.secretNames(account, CFDB_WORKER).catch(() => ["SECRET"])).includes("SECRET");
  await cf.upload(account, CFDB_WORKER, await r.text(), { d1: [{ name: "DB", id: main.uuid }, ...sites], r2: await cf.mediaBinding(account, CFDB_WORKER), keep: true, ai: true, ...(hasSecret ? {} : { secrets: { SECRET: newWorkerSecret() } }) });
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

/** A site moving to another Cloudflare account: its data is copied from its database on the old account into the Studio's
 *  database on the new one (into a database of its own there when `own`), with Cloudflare's D1 API on both accounts.
 *  Its people come too. Its saved connections (payment keys, email…) can't: they're encrypted with the old database's key,
 *  so they're set again on the new one. Nothing is removed from the old account. Safe to run again (rows already there stay). */
export async function copySiteAcross(o: { from: { cf: Cloudflare; account: string }; to: { cf: Cloudflare; account: string; api: string }; site: string; own: boolean; step: (s: string) => void }) {
  const { site, step } = o, scope = "site:" + site;
  const rows = async (cf: Cloudflare, acc: string, id: string, sql: string, params: unknown[] = []) => ((await cf.d1Query(acc, id, sql, params))?.[0]?.results || []) as any[];
  step("Finding the site's data on the old account");
  const oldList = await o.from.cf.d1List(o.from.account);
  const oldMain = oldList.find((d) => d.name === CFDB_DATABASE)?.uuid; if (!oldMain) throw new Error("The old account has no Studio database.");
  let oldOwn = "";
  try { if ((await rows(o.from.cf, o.from.account, oldMain, "select state from site_dbs where site = ?", [site]))[0]?.state === "ready") oldOwn = oldList.find((d) => d.name === siteDbName(site))?.uuid || ""; } catch { /* an older database */ }
  const newList = await o.to.cf.d1List(o.to.account);
  const newMain = newList.find((d) => d.name === CFDB_DATABASE)?.uuid; if (!newMain) throw new Error("The new account has no Studio database yet.");
  let newOwn = "";
  if (o.own) { await bindSiteDb(o.to.cf, o.to.account, o.to.api, site, step); newOwn = (await o.to.cf.d1List(o.to.account)).find((d) => d.name === siteDbName(site))?.uuid || ""; }
  // D1 takes at most 100 values in one statement: rows go in small groups.
  const hex = (v: any) => { const u = Array.isArray(v) ? v : v && Array.isArray(v.data) ? v.data : typeof v === "string" ? Array.from(atob(v), (c) => c.charCodeAt(0)) : []; let s = ""; for (const b of u) s += (b < 16 ? "0" : "") + b.toString(16); return s; };
  // The receiving databases brought up to date first (an account's database made by an older Studio lacks later tables and
  // columns, such as members.name): the same steps a Database update runs, each only where it is missing.
  step("Bringing the new database up to date");
  for (const dst of [newMain, newOwn].filter(Boolean)) {
    for (const q of CFDB_TABLES) await o.to.cf.d1Query(o.to.account, dst, q).catch(() => {});
    for (const u of CFDB_UPGRADES) { let ok = true; try { await o.to.cf.d1Query(o.to.account, dst, u.probe); } catch { ok = false; } if (!ok) for (const q of u.steps) await o.to.cf.d1Query(o.to.account, dst, q).catch(() => {}); }
  }
  // Only the columns the receiving database has: the two can be on different versions (a column added later, such as
  // members.name, is in one and not yet in the other). The receiving table is made first when it isn't there at all.
  const have = new Map<string, Set<string>>();
  const colsAt = async (dst: string, table: string) => {
    const k = dst + "/" + table; if (have.has(k)) return have.get(k)!;
    const got = new Set((await rows(o.to.cf, o.to.account, dst, `pragma table_info(${table})`).catch(() => [])).map((r: any) => String(r.name)));
    have.set(k, got); return got;
  };
  const copy = async (table: string, col: string, key: string, src: string, dst: string, label: string) => {
    let after = 0, n = 0;
    for (;;) {
      const got = await rows(o.from.cf, o.from.account, src, `select rowid as _rid, * from ${table} where ${col} = ? and rowid > ? order by rowid limit ${table === "chunks" ? 1 : 200}`, [key, after]);
      if (!got.length) break;
      const there = await colsAt(dst, table);
      if (!there.size) { step(`${label}: ${table} isn't in the new database, skipped`); break; }
      const cols = Object.keys(got[0]).filter((c) => c !== "_rid" && !(table === "enquiries" && c === "ref") && there.has(c));
      const per = table === "chunks" ? 1 : Math.max(1, Math.floor(99 / cols.length));
      for (let i = 0; i < got.length; i += per) {
        const part = got.slice(i, i + per);
        const vals = part.map(() => "(" + cols.map((c) => (table === "chunks" && c === "data" ? "unhex(?)" : "?")).join(", ") + ")").join(", ");
        await o.to.cf.d1Query(o.to.account, dst, `insert or ignore into ${table} (${cols.join(", ")}) values ${vals}`, part.flatMap((r) => cols.map((c) => (table === "chunks" && c === "data" ? hex(r[c]) : r[c]))));
      }
      n += got.length; after = got[got.length - 1]._rid; step(`${label}: ${table} (${n})`);
    }
  };
  await copy("members", "scope", scope, oldMain, newMain, "Copying the site's people");
  for (const [table, col] of Object.entries(SITE_TABLES)) await copy(table, col, col === "scope" ? scope : site, oldOwn || oldMain, newOwn || newMain, "Copying the site's data");
  if (newOwn) await o.to.cf.d1Query(o.to.account, newMain, "insert into site_dbs (site, state, at) values (?, 'ready', ?) on conflict (site) do update set state = 'ready', at = excluded.at", [site, new Date().toISOString()]);
}

/** Delete & remove: a site's own database (pcz-site-<site>) taken off the database Worker, then deleted. "none" when it has none. */
export async function dropSiteDb(cf: Cloudflare, account: string, site: string, step: (s: string) => void = () => {}): Promise<"deleted" | "none"> {
  const list = await cf.d1List(account);
  const own = list.find((d) => d.name === siteDbName(site)); if (!own) return "none";
  const main = list.find((d) => d.name === CFDB_DATABASE);
  if (main) {
    step("Taking the site's own database off the database Worker");
    const r = await fetch(`templates/cfdb/worker.js?v=${STUDIO_BUILD.id}`, { cache: "no-store" });
    if (!r.ok) throw new Error("Couldn't load the database Worker from the Studio.");
    const sites = list.filter((d) => d.name.startsWith(SITE_DB_PREFIX) && d.uuid !== own.uuid).map((d) => ({ name: siteDbBinding(d.name.slice(SITE_DB_PREFIX.length)), id: d.uuid }));
    const hasSecret = (await cf.secretNames(account, CFDB_WORKER).catch(() => ["SECRET"])).includes("SECRET");
    await cf.upload(account, CFDB_WORKER, await r.text(), { d1: [{ name: "DB", id: main.uuid }, ...sites], r2: await cf.mediaBinding(account, CFDB_WORKER), keep: true, ai: true, ...(hasSecret ? {} : { secrets: { SECRET: newWorkerSecret() } }) });
    await new Promise((ok) => setTimeout(ok, 3000));
  }
  step("Deleting the site's own database");
  await cf.d1Delete(account, own.uuid);
  return "deleted";
}
