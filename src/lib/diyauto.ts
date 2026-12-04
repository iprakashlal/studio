// DIY self edit, put online by itself: once the customer has paid for editing it themselves, their own tracking page builds
// the website from their design (the same build the Studio's Publish runs) and the Studio's database publishes it on the
// self-edit websites' Cloudflare account (normally Client Shared Picaffectz) with the token it keeps for it. The page reports how far it has got (the percentage on the tracking
// page), and at the end the website becomes a project in the Studio, linked to the live site.
import { buildDesign, type Answers } from "./designer";
import { cfSession, dbCloudflare, relays } from "./cfdb";
import { cloudflarePages } from "./pages";
import { publishHosted } from "./hosting";
import { TEMPLATES } from "../schema";
import { diyAutoCall, diyCode, type DesignHost, type Track } from "./designapi";
import type { HostCfg } from "./supa";

let running = false;
/** Runs once per page at a time; `say` gets the step and the percentage as it goes. */
export async function diyAutoBuild(h: DesignHost, t: Track, say: (step: string, pct: number) => void): Promise<"done" | "busy"> {
  if (running) return "busy"; running = true;
  const base = { num: t.num, k: t.k };
  let last = 0;
  const report = (step: string, pct: number) => { say(step, pct); if (Date.now() - last > 1500 || pct >= 99) { last = Date.now(); diyAutoCall(h, { ...base, op: "progress", step, pct }).catch(() => {}); } };
  let restore: (() => void) | null = null, relayKey = "";
  try {
    report("Getting your website ready", 3);
    const s = await diyAutoCall<{ site: string; worker: string; account: string; main?: boolean; api: string; email: string; token: string }>(h, { ...base, op: "start" });
    // Signed in to the website's database as its Administrator for the build (a Studio owner's own sign-in, if this browser has one, is kept).
    if (!cfSession.load(s.api)) { cfSession.save(s.api, { email: s.email, token: s.token } as any); restore = () => cfSession.clear(s.api); }
    report("Setting up your website's storage", 5);
    let ownApi = "";
    const note = (n: string) => diyAutoCall(h, { ...base, op: "dbnote", note: n.slice(0, 280) }).catch(() => {});
    if (s.main === false) {
      // On its own account (Client Shared Picaffectz): everything goes there, never into the Studio's main database. Its
      // people and email first; then a database of its own there if Cloudflare makes one (else that account's database).
      // If the account itself can't be used, the build stops (the Studio is told why) rather than putting it elsewhere.
      // (what went wrong is kept for the Studio by the database; the customer sees a plain line)
      // The exact reason is kept on the order (the Studio shows it under DIY → the order → Website setup note).
      const db = await diyAutoCall<{ api?: string; own?: boolean; note?: string }>(h, { ...base, op: "db" }).catch(() => ({} as { api?: string; own?: boolean; note?: string }));
      if (!db.api) throw new Error("We're finishing your website's setup. It will go online shortly.");
      if (db.own === false) await note("Its data is kept in its account's database (its own database couldn't be made: " + String(db.note || "") + ").");
      if (db.own) {
        let seen = 0;
        for (let i = 0; i < 30 && seen < 3; i++) { await new Promise((ok) => setTimeout(ok, 2000)); const st = await diyAutoCall<{ bound: boolean }>(h, { ...base, op: "dbstate" }).catch(() => ({ bound: false })); seen = st.bound ? seen + 1 : 0; report("Connecting your website's storage", Math.min(7, 5 + i / 10)); }
        if (seen >= 3) { await diyAutoCall(h, { ...base, op: "dbready" }); report("Finishing your website's storage", 7); await new Promise((ok) => setTimeout(ok, 16000)); }
        else await note("Its own database was made but took more than a minute to connect; its data was still written there.");
      }
      // The website's files go to the database on its account, through the Studio's database (which keeps that account's token).
      let dbId = "";
      relayKey = "site:" + s.site; relays.set(relayKey, async (b) => { const r = await diyAutoCall<any>(h, { ...base, op: "bridge", b: { ...b, ...(dbId ? { db: dbId } : {}) } }); if (r?.db) dbId = r.db; return r; });
      ownApi = db.api;
    } else {
      // On the Studio's own account: a database of its own there; if Cloudflare won't make it, the account's database.
      try {
        const db = await diyAutoCall<{ bound: boolean }>(h, { ...base, op: "db" });
        let seen = db.bound ? 3 : 0;
        for (let i = 0; i < 30 && seen < 3; i++) { await new Promise((ok) => setTimeout(ok, 2000)); const st = await diyAutoCall<{ bound: boolean }>(h, { ...base, op: "dbstate" }).catch(() => ({ bound: false })); seen = st.bound ? seen + 1 : 0; report("Connecting your website's storage", Math.min(7, 5 + i / 10)); }
        if (seen >= 3) { await diyAutoCall(h, { ...base, op: "dbready" }); report("Finishing your website's storage", 7); await new Promise((ok) => setTimeout(ok, 16000)); }
        else await note("Its own database wasn't connected within a minute.");
      } catch (e: any) { await note(String(e?.message || "Its own database couldn't be made.")); }
    }
    report("Building your pages from your design", 8);
    if (!t.design) throw new Error("Your design couldn't be read.");
    const d = await buildDesign(t.design.answers as Answers, t.design.copy, { ...(t.design.logo ? { logo: t.design.logo } : {}), ...(t.design.pics ? { pics: t.design.pics } : {}) });
    if (!d) throw new Error("Your design couldn't be rebuilt.");
    const tpl = TEMPLATES[d.kind]; if (!tpl) throw new Error("Unknown website type.");
    const cf = dbCloudflare(s.api, "site:" + s.site), pages = cloudflarePages(cf, s.account);
    await pages.init();
    const site = await pages.create(s.worker);
    const host: HostCfg = { kind: "cloudflare", siteId: site.siteId, siteName: site.siteName, url: site.url, account: s.account, cf: { api: ownApi || s.api, site: s.site } };
    // publishing's four steps (photos, content, pages, done) spread over 10–96%
    const span: [number, number][] = [[10, 25], [25, 40], [40, 94], [94, 96]], names = ["Uploading your photos", "Saving your content", "Putting your pages online", "Finishing"];
    const r = await publishHosted({ diy: diyCode(t.num), pages, host, tpl, draft: d.content, name: t.name, version: 1, withContent: true, getBlob: async () => null, note: "DIY self edit", step: (i, detail) => {
      const [a, b] = span[Math.min(3, Math.max(0, i))]; const m = /(\d+) of (\d+)/.exec(detail || ""); const f = m ? Math.min(1, +m[1] / Math.max(1, +m[2])) : 0;
      report(names[Math.min(3, Math.max(0, i))] + (detail ? ` (${detail})` : ""), Math.round(a + (b - a) * f));
    } });
    // A last 15 seconds before 100%: the new address settles on Cloudflare's network everywhere, so it opens at once when shown.
    for (let i = 0; i < 15; i++) { report("Making sure your website is live everywhere", 96 + Math.floor(i / 5)); await new Promise((ok) => setTimeout(ok, 1000)); }
    report("Adding it to the Studio", 99);
    await diyAutoCall(h, { ...base, op: "done", url: r.url || site.url, admin: r.admin ? (r.url || site.url).replace(/\/?$/, "/") + r.admin.replace(/^\//, "") : "", content: d.content, summary: d.summary || "" });
    say("Online", 100);
    return "done";
  } catch (e: any) {
    const msg = String(e?.message || e).slice(0, 300);
    await diyAutoCall(h, { ...base, op: "fail", err: msg }).catch(() => {});
    throw e;
  } finally { if (relayKey) relays.delete(relayKey); restore?.(); running = false; }
}
