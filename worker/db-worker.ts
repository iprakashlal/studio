// Site Studio database on Cloudflare: one Worker with a D1 database, for Studios (and their client Studios) and
// sites hosted outside GitHub. It keeps files (JSON and photos, in chunks), who may use what (members), sign-in
// codes (emailed through Resend) and enquiries. Set up and updated from the Studio; don't edit by hand.
//
// Scopes: "studio:<id>" for a Studio's files, "site:<id>" for a hosted site. Members have a role per scope:
// owner, member or partner. Owners and partners can add and remove members.
//
// env: DB (D1), SECRET (signs sessions and codes), RESEND_API_KEY, MAIL_FROM, NAME (shown in emails),
// CF_TOKEN + CF_ACCOUNT (optional: lets any signed-in owner publish their sites from any device, see /cf),
// GH_TOKEN (optional: the same for GitHub Pages sites, see /gh), AI (Workers AI: writes site text, see /ai/write).

type Env = { DB: any; /** The account's media bucket (R2), when it has one: site media is kept there instead of the database. */ MEDIA?: any; /** The main database itself (env.DB picks a site's own database when it has one). */ RAW?: any; SECRET: string; RESEND_API_KEY?: string; MAIL_FROM?: string; /** "1": the database sends with the Studio's Project defaults email (Resend), not a key of its own. */ MAIL_PD?: string; NAME?: string; CF_TOKEN?: string; CF_ACCOUNT?: string; GH_TOKEN?: string; AI?: any };
const V = CFDB_VERSION;
const CHUNK = 900_000;
const enc = new TextEncoder();
const dec = new TextDecoder();
// Other Cloudflare accounts kept here (secrets CFX_<account id> = {"t": token, "n": name}), for sites hosted on them.
function otherToken(env: any, account: string): string {
  if (!/^[\w-]{1,64}$/.test(account)) return "";
  try { return String(JSON.parse(env["CFX_" + account.replace(/-/g, "_")] || "null")?.t || ""); } catch { return ""; }
}
/** Each kept Cloudflare account's workers.dev name, looked up once per Worker instance. */
const cfxSubs = new Map<string, string>();
function otherAccounts(env: any): { id: string; name: string }[] {
  const out: { id: string; name: string }[] = [];
  for (const k of Object.keys(env)) if (k.startsWith("CFX_")) { try { const j = JSON.parse(env[k]); if (j?.t) out.push({ id: k.slice(4), name: String(j.n || "").slice(0, 80) }); } catch { /* not ours */ } }
  return out;
}

import { publicMaint, maintEmails, maintHash } from "../src/lib/maintallow";
import { CFDB_SCHEMA, CFDB_TABLES, CFDB_UPGRADES, CFDB_VERSION, CFDB_WORKER_NAME, SITE_TABLES, siteDbBinding, siteDbName, MEDIA_BINDING, isSiteMedia, mediaKey } from "../src/lib/cfdbSchema";
import { cleanInvoice } from "../src/lib/invoicecfg";
import { DIY_NOTES_MAX, DIY_PKGS, DIY_PKG_NAME, cleanDiyCoupons, cleanDiyPrices, couponCode, couponOff, diyPkgPrice, diyPrice as stdPrice, isPkg, pkgThemes, type DiyPkg, type DiyPlan, type DiyPrices } from "../src/lib/diyplans";
import { cleanDiyLook } from "../src/lib/diylook";
import { feedItems, feedSettings, feedsFor, googleFeed, metaFeed } from "../src/lib/feeds";
import { siteBase } from "../src/lib/head";
import { ROLE_IDS, cleanPrivs, fileRule, isAdminRole, isCustomRole, privsOf, userKey } from "../src/lib/roles";
import { MAIL_KINDS, MAIL_TPL_MAX, codeBlock, logoImg, mailEmail, sampleBlocks, tplOf } from "../src/lib/mailtpl";
/** This Worker's own address, noted from the latest request (emails link to the Studio's logo on it). */
let ORIGIN = "";
import { digestPage, sheetLinks } from "../src/lib/lookdigest";
import { socialFromText } from "../src/lib/social";
import { photoKeyWords } from "../src/lib/photowords";
import { COURIERS, TRACKERS, TRACKER_FIELDS, TRACK_STATES, TrackError, courierLink, courierName, pickTracker, trackLive, trackerReady, type Live } from "../src/lib/tracking";
export const SCHEMA = CFDB_SCHEMA;

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, x-sha", "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS", "Access-Control-Max-Age": "86400", "Access-Control-Expose-Headers": "x-sha, x-updated" };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });
const err = (status: number, error: string) => json({ error }, status);
const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function hmac(secret: string, data: string) {
  if (!secret) throw new Error("This database Worker has no SECRET, so it can't sign anyone in. Run Database update in the Studio (Settings → Updates) with this account's Cloudflare token connected: it adds one.");
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(data)));
}
const emailOk = (e: string) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(e);
const scopeOk = (s: string) => /^(studio|site):[a-z0-9][a-z0-9-]{0,59}$/.test(s);
const pathOk = (p: string) => !!p && p.length < 400 && !p.includes("..") && !p.startsWith("/") && /^[\w\-./ ()@+,]+$/.test(p);
const TYPES: Record<string, string> = { json: "application/json", html: "text/html; charset=utf-8", css: "text/css", js: "text/javascript", md: "text/markdown", txt: "text/plain", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", avif: "image/avif", pdf: "application/pdf", ico: "image/x-icon", mp4: "video/mp4", webm: "video/webm" };
const typeOf = (p: string) => TYPES[(p.split(".").pop() || "").toLowerCase()] || "application/octet-stream";
// Hosted sites: what anyone may read without signing in.
const publicPath = (p: string) => p === "content.json" || p === "cms/site.json" || p.startsWith("assets/");

/** Session: base64url(json).sig, signed with SECRET, 30 days. */
async function sessionFor(env: Env, email: string) {
  const body = b64u(enc.encode(JSON.stringify({ e: email, x: Date.now() + 30 * 864e5 })));
  return body + "." + b64u(await hmac(env.SECRET, "s:" + body));
}
async function who(env: Env, req: Request): Promise<string | null> {
  const t = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const [body, sig] = t.split(".");
  if (!body || !sig) return null;
  if (b64u(await hmac(env.SECRET, "s:" + body)) !== sig) return null;
  try { const o = JSON.parse(new TextDecoder().decode(unb64u(body))); return o.x > Date.now() && emailOk(o.e) ? o.e : null; } catch { return null; }
}
// ---- PIN sign-in: when the owners switch it on, a member who has set a PIN signs in with email + PIN instead of an emailed
// code, but only on a device that has already signed in with a code (it holds a secret the database remembers as a hash).
// Five wrong PINs lock that person's PIN sign-in for 15 minutes; the emailed code always works.
const pinOn = async (env: Env) => !!((await getSetting(env, "_db", "pin").catch(() => null)) as any)?.on;
const pinWeak = (pin: string) => /^(\d)\1+$/.test(pin) || "0123456789".includes(pin) || "9876543210".includes(pin) || ["1212", "2580", "0852", "121212", "123123", "112233"].includes(pin);
const pinHash = async (env: Env, email: string, salt: string, pin: string) => b64u(await hmac(env.SECRET, "pin:" + email + ":" + salt + ":" + pin));
const devHash = async (env: Env, dev: string) => b64u(await hmac(env.SECRET, "dev:" + dev));
async function pinDevice(env: Env, email: string) {
  const dev = b64u(crypto.getRandomValues(new Uint8Array(24)));
  await env.DB.prepare("insert into pin_dev (email, dev, at) values (?, ?, ?)").bind(email, await devHash(env, dev), Date.now()).run();
  await env.DB.prepare("delete from pin_dev where email = ? and dev not in (select dev from pin_dev where email = ? order by at desc limit 8)").bind(email, email).run();
  return dev;
}
const isDbOwner = async (env: Env, e: string) => !!(await env.DB.prepare("select 1 from members where email = ? and role = 'owner' and scope like 'studio:%' limit 1").bind(e).first())
  || (!(await env.DB.prepare("select 1 from members where scope like 'studio:%' limit 1").first()) && !!(await env.DB.prepare("select 1 from members where email = ? and role = 'owner' limit 1").bind(e).first()));

// ---- Sign in with Google (see /auth/google…): the setting, the addresses it may be used from, and checking Google's token.
async function gsCfg(env: Env): Promise<{ on?: boolean; clientId?: string; origins?: string[] }> { return (await getSetting(env, "_db", "google")) || {}; }
/** Remembers an address (an https origin) someone signed in from with an email code, or the owner set this up from. */
async function gsOrigin(env: Env, origin: string) {
  if (!/^https:\/\/[a-z0-9.-]{1,200}(:\d{1,5})?$/i.test(origin)) return;
  const g = await gsCfg(env), list = g.origins || [];
  if (list.includes(origin)) return;
  await putSetting(env, "_db", "google", { ...g, origins: [...list, origin].slice(-60) });
}
let gsKeys: { at: number; keys: any[] } | null = null;
/** The verified email in a Google ID token made for `aud` with this `nonce`, or "" when anything about it is off. */
async function gsEmail(idToken: string, aud: string, nonce: string): Promise<string> {
  try {
    const [h, b, sg] = idToken.split("."); if (!h || !b || !sg) return "";
    const head = JSON.parse(dec.decode(unb64u(h))), c = JSON.parse(dec.decode(unb64u(b)));
    if (head.alg !== "RS256") return "";
    if (!gsKeys || Date.now() - gsKeys.at > 3600_000 || !gsKeys.keys.some((k) => k.kid === head.kid)) { const r = await fetch("https://www.googleapis.com/oauth2/v3/certs"); if (!r.ok) return ""; gsKeys = { at: Date.now(), keys: (((await r.json()) as any).keys || []) }; }
    const jwk = gsKeys.keys.find((k) => k.kid === head.kid); if (!jwk) return "";
    const key = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, unb64u(sg), enc.encode(h + "." + b)))) return "";
    if ((c.iss !== "https://accounts.google.com" && c.iss !== "accounts.google.com") || c.aud !== aud || !(+c.exp * 1000 > Date.now()) || c.nonce !== nonce) return "";
    if (c.email_verified !== true && c.email_verified !== "true") return "";
    const email = String(c.email || "").trim().toLowerCase();
    return emailOk(email) ? email : "";
  } catch { return ""; }
}
/** The small page shown in the Google window: a message, and (when `finish`) the script that hands Google's token to this Worker. */
function gsPage(title: string, text: string, finish = false): Response {
  const esc = (x: string) => x.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as any)[ch]);
  const script = finish ? `<script>(function(){var q=new URLSearchParams(location.hash.slice(1)),h=document.getElementById("h"),p=document.getElementById("p");try{history.replaceState(null,"",location.pathname)}catch(e){}
function say(a,b){h.textContent=a;p.textContent=b}
if(q.get("error")||!q.get("id_token")){say("Not signed in",q.get("error")==="access_denied"?"You closed Google's sign-in. You can close this window.":"Google didn't finish the sign-in. Close this window and try again.");return}
fetch("/auth/google/finish",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id_token:q.get("id_token"),state:q.get("state")})}).then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})}).then(function(x){if(x.ok){say("Signed in","You can close this window and go back.");setTimeout(function(){try{window.close()}catch(e){}},400)}else say("Not signed in",(x.j&&x.j.error)||"Something went wrong. Close this window and try again.")}).catch(function(){say("Not signed in","Couldn't reach the sign-in. Close this window and try again.")})})();</script>` : "";
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>Sign in</title><style>body{font:16px/1.6 system-ui,sans-serif;max-width:420px;margin:18vh auto;padding:0 20px;color:#1d2433;text-align:center}p{color:#5b6475}</style><h1 id="h">${esc(title)}</h1><p id="p">${esc(text)}</p>${script}`, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Frame-Options": "DENY" } });
}
const roleOf = async (env: Env, scope: string, email: string | null) => (email ? ((await env.DB.prepare("select role from members where scope = ? and email = ?").bind(scope, email).first()) as any)?.role || null : null);
/** What a role may do in a scope (Role Management): the Administrator's saved choices over the standard ones. A database not yet updated has no table: the standard ones. */
async function privsFor(env: Env, scope: string, role: string | null): Promise<Record<string, boolean>> {
  if (isAdminRole(role)) return privsOf(role);
  let saved: any = null;
  try { const r: any = await env.DB.prepare("select privs from role_mgmt where scope = ? and role = ?").bind(scope, String(role)).first(); if (r) saved = JSON.parse(r.privs); } catch { /* the standard ones */ }
  return privsOf(role, saved);
}
/** May this person (not an Administrator) read or write a file of the Studio? A project is theirs when it is registered to them;
 *  writing into a project nobody has files in yet makes it theirs. Everything unregistered belongs to the Administrators. */
async function fileMay(env: Env, scope: string, email: string, path: string, shared: boolean, write: boolean): Promise<boolean | "strip"> {
  const r = fileRule(path, userKey(email), shared);
  if (!r.project) return write ? r.write : r.read;
  const own: any = await env.DB.prepare("select email from project_owners where scope = ? and project = ?").bind(scope, r.project).first().catch(() => null);
  if (own) return own.email === email;
  if (!write) return false;
  const pre = "projects/" + r.project + "/";
  if (await env.DB.prepare("select 1 from files where scope = ? and substr(path, 1, ?) = ? limit 1").bind(scope, pre.length, pre).first()) return false;
  await env.DB.prepare("insert into project_owners (scope, project, email, at) values (?, ?, ?, ?) on conflict (scope, project) do nothing").bind(scope, r.project, email, new Date().toISOString()).run();
  const now: any = await env.DB.prepare("select email from project_owners where scope = ? and project = ?").bind(scope, r.project).first();
  return now?.email === email;
}

async function readFile(env: Env, scope: string, path: string) {
  const f: any = await env.DB.prepare("select sha, size, parts, type, updated_at from files where scope = ? and path = ?").bind(scope, path).first();
  if (!f) return null;
  // parts = 0: the file is in the account's media bucket (R2), not in the database.
  if (+f.parts === 0) { const o = env.MEDIA ? await env.MEDIA.get(mediaKey(scope, path)) : null; return o ? { ...f, bytes: new Uint8Array(await o.arrayBuffer()) } : null; }
  const rows = (await env.DB.prepare("select data from chunks where scope = ? and path = ? order by n").bind(scope, path).all()).results || [];
  const parts = rows.map((r: any) => new Uint8Array(r.data));
  const out = new Uint8Array(parts.reduce((a: number, b: Uint8Array) => a + b.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return { ...f, bytes: out };
}
async function sha1(b: Uint8Array) { return hex(await crypto.subtle.digest("SHA-1", b)); }
/** A DIY self-edit website made by this Studio: its data lives only in its own database on its account, never here. */
const diySelfSites = new Map<string, { v: boolean; at: number }>();
async function isDiySelfSite(env: Env, site: string): Promise<boolean> {
  const c = diySelfSites.get(site); if (c && Date.now() - c.at < 300_000) return c.v;
  let v = false;
  try { v = !!(await env.DB.prepare("select 1 from diy_track where json_extract(data, '$.plan') = 'self' and json_extract(data, '$.auto.site') = ? limit 1").bind(site).first()); } catch { /* no DIY orders here */ }
  diySelfSites.set(site, { v, at: Date.now() }); return v;
}
const DIY_HERE = "This is a self-edit website: its data is kept only in its own database on its Cloudflare account, never in the Studio's database.";
async function writeFile(env: Env, scope: string, path: string, bytes: Uint8Array, sha?: string) {
  if (scope.startsWith("site:") && (await isDiySelfSite(env, scope.slice(5)))) throw Object.assign(new Error(DIY_HERE), { status: 403 });
  const s = sha || "c" + (await sha1(bytes));
  const upsert = "insert into files (scope, path, sha, size, parts, type, updated_at) values (?, ?, ?, ?, ?, ?, ?) on conflict (scope, path) do update set sha = excluded.sha, size = excluded.size, parts = excluded.parts, type = excluded.type, updated_at = excluded.updated_at";
  // Site media goes to the account's bucket when it has one (the file's row stays here, with no parts, so lists, sizes
  // and deletes work as before). If the bucket doesn't take it, the file is kept in the database as it always was.
  if (env.MEDIA && isSiteMedia(scope, path)) {
    let put = false; try { put = !!(await env.MEDIA.put(mediaKey(scope, path), bytes, { httpMetadata: { contentType: typeOf(path) } })); } catch { /* the database, below */ }
    if (put) { await env.DB.batch([env.DB.prepare("delete from chunks where scope = ? and path = ?").bind(scope, path), env.DB.prepare(upsert).bind(scope, path, s, bytes.length, 0, typeOf(path), new Date().toISOString())]); return s; }
  }
  const n = Math.max(1, Math.ceil(bytes.length / CHUNK));
  const st = [env.DB.prepare("delete from chunks where scope = ? and path = ?").bind(scope, path)];
  for (let i = 0; i < n; i++) st.push(env.DB.prepare("insert into chunks (scope, path, n, data) values (?, ?, ?, ?)").bind(scope, path, i, bytes.slice(i * CHUNK, (i + 1) * CHUNK)));
  st.push(env.DB.prepare("insert into files (scope, path, sha, size, parts, type, updated_at) values (?, ?, ?, ?, ?, ?, ?) on conflict (scope, path) do update set sha = excluded.sha, size = excluded.size, parts = excluded.parts, type = excluded.type, updated_at = excluded.updated_at")
    .bind(scope, path, s, bytes.length, n, typeOf(path), new Date().toISOString()));
  await env.DB.batch(st);
  return s;
}

/** Site media taken out of the account's bucket (when the files' rows go). Never stops the delete it goes with. */
async function mediaDrop(env: Env, scope: string, paths: string[]) {
  if (!env.MEDIA) return; const keys = paths.filter((x) => isSiteMedia(scope, x)).map((x) => mediaKey(scope, x));
  for (let i = 0; i < keys.length; i += 500) await env.MEDIA.delete(keys.slice(i, i + 500)).catch(() => {});
}
/** Every media file a site has in the bucket (for Delete & remove). */
async function mediaDropSite(env: Env, scope: string) {
  if (!env.MEDIA || !scope.startsWith("site:")) return;
  try { for (let cur: string | undefined, i = 0; i < 50; i++) { const l: any = await env.MEDIA.list({ prefix: mediaKey(scope, ""), cursor: cur, limit: 500 }); const keys = (l.objects || []).map((o: any) => o.key); if (keys.length) await env.MEDIA.delete(keys); if (!l.truncated) break; cur = l.cursor; } } catch { /* what is left can be removed in Cloudflare */ }
}
/** A media file sent to visitors straight from the bucket: the whole file, or the part a video player asks for. */
async function mediaServe(env: Env, req: Request, f: any, scope: string, path: string, cors: Record<string, string>): Promise<Response> {
  const size = +f.size || 0, head: Record<string, string> = { ...cors, "Content-Type": f.type || typeOf(path), "Cache-Control": "public, max-age=31536000, immutable", "x-sha": String(f.sha || ""), "x-updated": String(f.updated_at || ""), "Accept-Ranges": "bytes" };
  const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("Range") || "");
  if (rg && (rg[1] || rg[2])) {
    const from = rg[1] ? +rg[1] : Math.max(0, size - +rg[2]), to = rg[1] && rg[2] ? Math.min(+rg[2], size - 1) : size - 1;
    if (from >= size || from > to) return new Response(null, { status: 416, headers: { ...cors, "Content-Range": `bytes */${size}` } });
    const o = await env.MEDIA.get(mediaKey(scope, path), { range: { offset: from, length: to - from + 1 } }); if (!o) return err(404, "Not found.");
    return new Response(o.body, { status: 206, headers: { ...head, "Content-Range": `bytes ${from}-${to}/${size}`, "Content-Length": String(to - from + 1) } });
  }
  const o = await env.MEDIA.get(mediaKey(scope, path)); if (!o) return err(404, "Not found.");
  return new Response(o.body, { headers: { ...head, "Content-Length": String(size) } });
}
/** Another account's media bucket, reached with the token kept for that account (Cloudflare's own API): the bucket its
 *  database Worker has connected, "" when it has none. Asked at most once in five minutes per account. */
const acctMediaSeen = new Map<string, { b: string; at: number }>();
async function acctMedia(cfa: (path: string, init?: any) => Promise<any>, account: string): Promise<string> {
  const c = acctMediaSeen.get(account); if (c && Date.now() - c.at < 300_000) return c.b;
  let b = ""; try { const st: any = await cfa(`/workers/scripts/${CFDB_WORKER_NAME}/settings`); b = String((Array.isArray(st?.bindings) ? st.bindings : []).find((x: any) => x?.type === "r2_bucket" && x?.name === MEDIA_BINDING)?.bucket_name || ""); } catch { /* none */ }
  acctMediaSeen.set(account, { b, at: Date.now() }); return b;
}
const r2Obj = (account: string, tok: string, bucket: string, key: string, init: any = {}) =>
  fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/r2/buckets/${encodeURIComponent(bucket)}/objects/${key.split("/").map(encodeURIComponent).join("/")}`, { ...init, headers: { Authorization: "Bearer " + tok, ...(init.headers || {}) } });

/** A "From email" typed in an email template (Project defaults or a site's Email templates): an address, or Name <address>. "" when it isn't one. */
const cleanFrom = (x: unknown): string => { const t = oneLine(String(x ?? "")).slice(0, 160); return /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(t) || /^[^<>@,;]{1,80}<[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+>$/.test(t) ? t : ""; };
/** The From email written for one kind of email ("order", "status.ready"…) inside a set of email settings, or "". */
function fromOf(E: any, kind: string): string { let o = E; for (const k of kind.split(".")) o = o && typeof o === "object" ? o[k] : undefined; return o && typeof o === "object" ? cleanFrom(o.from) : ""; }
async function sendMail(env: Env, to: string | string[], subject: string, html: string, replyTo?: string, from?: string) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) throw new Error("Email isn't set up on this database (Resend).");
  const src = (env as any).MAIL_SRC || "this database's own Resend key (an earlier setup; set the Studio's Resend in Settings → Project defaults → Studio → Email (Resend))";
  const send = (f: string) => fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ from: f, to: Array.isArray(to) ? to : [to], subject, html, ...(replyTo ? { reply_to: replyTo } : {}) }) });
  const mine = cleanFrom(from);
  // A custom From the sending account doesn't accept (its domain isn't verified in Resend) falls back to the standard sender, so the email still goes.
  let r = await send(mine || env.MAIL_FROM);
  if (!r.ok && mine && mine !== env.MAIL_FROM && r.status >= 400 && r.status < 500) r = await send(env.MAIL_FROM);
  if (!r.ok) throw new Error("Resend didn't accept the email (" + r.status + "): " + (await r.text()).slice(0, 200) + ` · The sender “${env.MAIL_FROM}” comes from ${src}. Change it there, or verify its domain in Resend.`);
}

// ---------------------------------------------------------------- enquiry emails
const EMAIL_RE = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
const hesc = (x: string) => String(x).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]!));
const oneLine = (x: string) => String(x).replace(/[\r\n]+/g, " ").trim();
/** A site admin's template text with its {placeholders} filled in. */
const fill = (t: string, vars: Record<string, string>) => String(t).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
/** Template text → email HTML: escaped, a blank line starts a new paragraph, single line breaks are kept. */
const paras = (t: string, style = "margin:0 0 12px") => String(t).trim().split(/\n\s*\n/).filter((p) => p.trim()).map((p) => `<p style="${style}">${hesc(p.trim()).replace(/\n/g, "<br>")}</p>`).join("");
const WRAP = (inner: string) => `<div style="font:15px/1.55 system-ui,Segoe UI,Arial,sans-serif;color:#111;max-width:560px">${inner}</div>`;
/** The Studio's own email wording (Settings → Project defaults → Studio), kept in its public/emails.json. */
async function studioMails(env: Env, id: string): Promise<any> {
  try { const f = await readFile(env, "studio:" + id, "public/emails.json"); const o = f ? JSON.parse(new TextDecoder().decode(f.bytes)) || {} : {}; Object.defineProperty(o, "__id", { value: id, enumerable: false }); return o; } catch { return {}; }
}
/** One of the Studio's emails: its own subject and template when saved, otherwise the standard ones given. */
function studioMail(E: any, key: string, vars: Record<string, string>, blocks: Record<string, string>, std: { subject: string; html: string }): { subject: string; html: string; from: string } {
  const T = E && typeof E[key] === "object" ? E[key] : {}, tp = tplOf(E || {}, key);
  const subject = T.subject ? oneLine(fill(String(T.subject), vars)).slice(0, 150) || std.subject : std.subject;
  // A DIY email without a saved template goes out in the standard card layout (the one its editor opens with).
  const withLogo = { logo: E?.logo && E.__id && ORIGIN ? logoImg(`${ORIGIN}/brandlogo?s=${E.__id}`) : "", ...blocks }, K = MAIL_KINDS[key];
  return { subject, html: tp ? mailEmail(tp, vars, withLogo, WRAP) : K?.diy ? mailEmail(K.std, vars, withLogo, WRAP) : std.html, from: cleanFrom(T.from) || cleanFrom(E?.fromDefault) };
}
/** One of the Studio's DIY emails (Settings → Project defaults → DIY): its own wording and From when saved, else the standard ones given. */
async function dmail(env: Env, id: string, key: string, vars: Record<string, string>, blocks: Record<string, string>, std: { subject: string; html: string }) {
  const E = await studioMails(env, id).catch(() => null);
  return studioMail(E, key, { studio: oneLine(String(E?.name || "")) || "our studio", ...vars }, blocks, std);
}
/** A button or link line for a DIY email block; "" when there is no link. */
const dlink = (url: string, label: string, btn = true) => url ? `<p style="margin:0 0 12px">${btn ? `<a href="${hesc(url)}" style="display:inline-block;background:#3b3a78;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:8px">${hesc(label)}</a>` : `<a href="${hesc(url)}" style="color:#2b5fae">${hesc(label)}</a>`}</p>` : "";
async function siteContent(env: Env, site: string): Promise<any | null> {
  const f = await readFile(env, "site:" + site, "content.json"); if (!f) return null;
  try { return JSON.parse(new TextDecoder().decode(f.bytes)); } catch { return null; }
}
/** The site's content for the account calls, which only read it: parsed once per saved version (a small look at the
 *  file's version each time, instead of reading and parsing the whole file on every call). Never changed by its callers. */
const contentKept = new Map<string, { sha: string; c: any }>();
async function siteContentKept(env: Env, site: string): Promise<any | null> {
  const m: any = await env.DB.prepare("select sha from files where scope = ? and path = ?").bind("site:" + site, "content.json").first(); if (!m) return null;
  const k = contentKept.get(site); if (k && k.sha === String(m.sha)) return k.c;
  const c = await siteContent(env, site); if (c) { if (contentKept.size > 200) contentKept.clear(); contentKept.set(site, { sha: String(m.sha), c }); }
  return c;
}
const siteName = (c: any, site: string) => oneLine(String(c?.brand?.name || c?.brand?.logoText || site));
/** Emails for a new enquiry, when the site's published content asks for them: a copy to the site's owner
 *  (contact.form.notify) and a thank-you to the visitor (emails.reply.on). Wording comes from the site's email
 *  templates (content.emails). Owner addresses come only from that content, never from the visitor's request; the
 *  visitor only ever gets the owner's own template; and a busy hour stops the emails (enquiries are still saved),
 *  so the form can't be used to send mail to strangers or to flood an inbox. */
/** Returns what happened to the owner's copy, in words for the Enquiries list ("" when it is switched off). */
async function notifyEnquiry(env: Env, site: string, data: Record<string, string>, page: string): Promise<string> {
  env = await siteMail(env, site);
  const c = await siteContent(env, site); if (!c) return "";
  const F = c?.contact?.form || {}, E = (c?.emails && typeof c.emails === "object" ? c.emails : {}) as any;
  // The owner's copy is on unless the owner switched it off (content saved before the switch existed counts as on).
  // A business site's order always reaches the owner (it's how its orders are delivered).
  const wantOwner = (!!data.order_no && isBiz(c)) || F.notify === true || F.notifyAsk !== 1, wantReply = E.reply?.on === true && EMAIL_RE.test(data.email || "");
  if (!wantOwner && !wantReply) return "";
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) return wantOwner ? "Not emailed: email (Resend) isn't set up on this site's database." : "";
  const since = new Date(Date.now() - 3600_000).toISOString();
  const n = await env.DB.prepare("select count(*) n from enquiries where site = ? and created_at > ?").bind(site, since).first<{ n: number }>();
  if ((n?.n || 0) > 40) return wantOwner ? "Not emailed: more than 40 enquiries in an hour, so emails are paused." : "";
  const name = siteName(c, site);
  const addrs = (x: unknown) => [...new Set(String(x || "").split(/[,;\s]+/).map((y) => y.trim().toLowerCase()).filter((y) => EMAIL_RE.test(y)))].slice(0, 3);
  let owners = addrs(F.notifyTo); if (!owners.length) owners = addrs(c?.contact?.email);
  // No address written anywhere: the site's own editors get it.
  if (!owners.length && wantOwner) owners = addrs((((await env.DB.prepare("select email from members where scope = ? order by role = 'owner' desc limit 3").bind("site:" + site).all()).results || []) as any[]).map((r) => r.email).join(","));
  let said = wantOwner && !owners.length ? "Not emailed: no address to send to. Fill in “Send to” under Enquiry form." : "";
  const vars = { name: oneLine(data.name || ""), site: name, page: page || "", email: oneLine(data.email || "") };
  const label = (k: string) => k.replace(/[-_]+/g, " ").replace(/^./, (ch) => ch.toUpperCase());
  const rows = Object.entries(data).filter(([k]) => k !== "consent" && k !== "okey" && k !== "pay_state" && k !== "rz_order" && k !== "pay_gw" && k !== "cart" && k !== "_items" && !(k === "message" && data.order_no) && !k.startsWith("_")).map(([k, v]) => `<tr><td style="padding:6px 14px 6px 0;color:#667;vertical-align:top;white-space:nowrap">${hesc(label(k))}</td><td style="padding:6px 0;white-space:pre-wrap">${hesc(v)}</td></tr>`).join("");
  const table = `<table style="border-collapse:collapse;margin:0 0 14px">${rows}</table>`;
  const jobs: Promise<unknown>[] = [];
  if (wantOwner && owners.length) {
    const OO = (E.orderOwner && typeof E.orderOwner === "object" ? E.orderOwner : {}) as any, ov = { ...vars, name: vars.name || "your website", order: oneLine(String(data.order_no || "")), total: oneLine(String(data.total || "")) };
    const subject = data.order_no ? (oneLine(fill(String(OO.subject || "New order {order}{totalbit} from {name}"), { ...ov, totalbit: data.total ? " (" + data.total + ")" : "" })).slice(0, 150) || "New order")
      : oneLine(fill(String(F.notifySubject || (data.reg_no ? "New registration from {name} (" + data.reg_no + ")" : "New enquiry from {name}")), { ...vars, name: vars.name || "your website" })).slice(0, 150) || "New enquiry";
    const intro = data.order_no ? fill(String(OO.intro || "New order {order} on the {site} website."), ov) : fill(String(E.enquiry?.intro || (data.reg_no ? "New registration on the {site} website." : "New enquiry from the {site} website.")), vars);
    const foot = (data.order_no ? fill(String(OO.footer || "It is also saved under Purchased orders in the site's admin page."), ov) : fill(String(E.enquiry?.footer || "It is also saved under Enquiries in the site's admin page."), vars)) + (EMAIL_RE.test(data.email || "") ? " Reply to this email to answer the visitor." : "");
    // A template written in the editor (Email templates → Edit template) replaces the opening and closing lines.
    const oTpl = tplOf(E, data.order_no ? "orderOwner" : "enquiry");
    jobs.push(sendMail(env, owners, subject, oTpl ? mailEmail(oTpl, data.order_no ? ov : vars, { details: table }, WRAP) : WRAP(paras(intro) + table + paras(foot, "margin:0 0 8px;color:#667;font-size:13px")), EMAIL_RE.test(data.email || "") ? data.email : undefined, fromOf(E, data.order_no ? "orderOwner" : "enquiry"))
      .then(() => { said = "Emailed to " + owners.join(", ") + "."; }, (e: any) => { said = "Not emailed: " + String(e?.message || e).slice(0, 300); }));
  }
  if (wantReply) {
    // At most 3 thank-you emails to one address in an hour.
    const mine = await env.DB.prepare("select count(*) n from enquiries where site = ? and created_at > ? and instr(lower(data), ?) > 0").bind(site, since, JSON.stringify(String(data.email).toLowerCase())).first<{ n: number }>();
    if ((mine?.n || 0) <= 3) {
      const v2 = { ...vars, name: vars.name || "there" };
      const subject = oneLine(fill(String(E.reply.subject || "Thank you for contacting {site}"), v2)).slice(0, 150) || "Thank you";
      const body = fill(String(E.reply.message || "Hi {name},\n\nThank you for your message. We have received it and will get back to you soon.\n\n{site}"), v2);
      const copy = E.reply.copy === true ? `<p style="margin:14px 0 6px;color:#667;font-size:13px">${hesc(String(E.reply.copyLabel || "What you sent us"))}</p>${table}` : "";
      const rTpl = tplOf(E, "reply");
      jobs.push(sendMail(env, String(data.email).trim(), subject, rTpl ? mailEmail(rTpl, v2, { details: table }, WRAP) : WRAP(paras(body) + copy), owners[0] || (EMAIL_RE.test(c?.contact?.email || "") ? c.contact.email : undefined), fromOf(E, "reply")));
    }
  }
  await Promise.allSettled(jobs);
  return said;
}

// ---------------------------------------------------------------- writing site text (/ai/write)
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…" };
const unent = (t: string) => t.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => e[0] === "#" ? String.fromCodePoint(parseInt(e[1] === "x" || e[1] === "X" ? e.slice(2) : e.slice(1), e[1] === "x" || e[1] === "X" ? 16 : 10) || 32) : ENT[e.toLowerCase()] ?? m);
/** A page without its code blocks. A page is read up to a size limit, so its last <style> or <script> may have no
 *  closing tag (site builders put hundreds of KB of CSS in the page): that one is cut to the end too, or its CSS would be read as the page's words. */
export function noBlocks(html: string, tags: string): string {
  return html.replace(new RegExp(`<(${tags})\\b[\\s\\S]*?<\\/\\1\\s*>`, "gi"), " ").replace(new RegExp(`<(${tags})\\b[^>]*>[\\s\\S]*$`, "i"), " ").replace(/<!--[\s\S]*?-->/g, " ").replace(/<!--[\s\S]*$/, " ");
}
/** A line that is code, not words (CSS rules, variables, JSON): never taken as a page's text. */
export const codeLike = (l: string) => /\{[^{}]*:[^{}]*\}|var\(--|!important|;\s*\}|^\s*[.#@][\w-]+[^.!?]*\{|\bfunction\s*\(|=>\s*\{|"\w+":\s*["{\[]/.test(l);
/** The page's outline as text: title, description, headings, list items and paragraphs (no scripts or styles). */
export function outlineOf(html: string): string {
  const h = noBlocks(html, "script|style|noscript|svg|template|iframe");
  const clean = (x: string) => unent(x.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  const out: string[] = [];
  const t = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(h); if (t) out.push("TITLE: " + clean(t[1]));
  const d = /<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i.exec(h) || /<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i.exec(h); if (d) out.push("DESCRIPTION: " + clean(d[1]));
  const re = /<(h[1-4]|li|p|dt|dd|blockquote|figcaption)\b[^>]*>([\s\S]*?)<\/\1>/gi; let m: RegExpExecArray | null;
  const seen = new Set<string>();
  while ((m = re.exec(h))) {
    const x = clean(m[2]); if (x.length < 3 || seen.has(x)) continue; seen.add(x);
    const tag = m[1].toLowerCase(); out.push(tag[0] === "h" ? "\n" + tag.toUpperCase() + ": " + x : tag === "li" ? "- " + x : x);
  }
  return out.join("\n").slice(0, 9000);
}
const words = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
/** Texts in `o` that share 6 words in a row with the source. */
export function copiedBits(o: any, src: string, n = 6): string[] {
  const grams = new Set<string>(); const w = words(src); for (let i = 0; i + n <= w.length; i++) grams.add(w.slice(i, i + n).join(" "));
  const hit: string[] = [];
  const walk = (v: any, path: string) => {
    if (typeof v === "string") { const x = words(v); for (let i = 0; i + n <= x.length; i++) if (grams.has(x.slice(i, i + n).join(" "))) { hit.push(path); return; } }
    else if (Array.isArray(v)) v.forEach((y, i) => walk(y, path + "." + i));
    else if (v && typeof v === "object") for (const k of Object.keys(v)) walk(v[k], path ? path + "." + k : k);
  };
  walk(o, ""); return hit;
}
const BRIEF_KEYS = "brand_tagline, hero_eyebrow, hero_title, hero_text, hero_cta, about_title, about_text, mission, vision, values (4 × {title, text}), services_title, services_intro, services (up to 6 × {title, text}), process (4 × {title, text}), faq (up to 6 × {q, a}), banner_title, banner_text, cta_title, cta_text, seo_title, seo_description, footer_text";
// ---------------------------------------------------------------- Google reviews (/reviews/google)
// Finds a place from a Google Maps link (or a name and city) and returns its rating and the reviews Google's
// Places API gives (up to 5). The API key comes with each request from the owner's device and isn't kept here.
const GOOGLE_HOSTS = /^(?:[\w-]+\.)*(?:google\.[a-z.]{2,6}|goo\.gl|g\.co|g\.page)$/i;
async function placesCall(key: string, url: string, body: any, mask: string) {
  const r = await fetch(url, { method: body ? "POST" : "GET", headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": mask, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) {
    const m = String(j?.error?.message || r.status), st = String(j?.error?.status || "");
    if (/API key not valid|API_KEY_INVALID/i.test(m)) throw new Error("Google says that API key isn't valid. Check you copied all of it.");
    if (st === "PERMISSION_DENIED" || /not been used|disabled|not authorized/i.test(m)) throw new Error("Turn on \"Places API (New)\" for this key in Google Cloud (APIs & Services → Library), then try again.");
    if (r.status === 429) throw new Error("Google's limit for this key was reached. Try again later.");
    throw new Error("Google answered: " + m);
  }
  return j;
}
async function googleReviews(q: any) {
  const key = String(q.key || "").trim(), raw = String(q.link || "").trim().slice(0, 600);
  if (!/^AIza[\w-]{30,}$/.test(key)) return { error: "Paste a Google Maps Platform API key (it starts with AIza)." };
  if (!raw) return { error: "Paste the business's Google Maps link, or its name and city." };
  let id = "", text = "", ll: { latitude: number; longitude: number } | null = null;
  try {
    if (/^https?:\/\//i.test(raw)) {
      let u = new URL(raw);
      if (!GOOGLE_HOSTS.test(u.hostname)) return { error: "That isn't a Google Maps link. Open the business on Google Maps, press Share, and copy the link." };
      if (!/google\./i.test(u.hostname)) { // a short link: follow it to the full Maps address
        const r = await fetch(u.href, { redirect: "follow", headers: { "User-Agent": "Mozilla/5.0" } }); u = new URL(r.url);
        if (!GOOGLE_HOSTS.test(u.hostname)) return { error: "That link didn't lead to Google Maps." };
      }
      const full = decodeURIComponent(u.href);
      id = (/(ChIJ[\w-]{10,})/.exec(full) || [])[1] || u.searchParams.get("query_place_id") || "";
      const name = (/\/maps\/place\/([^/@?]+)/.exec(u.pathname) || [])[1];
      text = (name ? decodeURIComponent(name) : u.searchParams.get("q") || u.searchParams.get("query") || "").replace(/\+/g, " ").trim();
      const m = /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(full) || /[?&](?:ll|center)=(-?\d+\.\d+),(-?\d+\.\d+)/.exec(full);
      if (m) ll = { latitude: +m[1], longitude: +m[2] };
      if (!id && !text) return { error: "Couldn't find the business in that link. Paste its name, area and city instead." };
    } else text = raw;
    if (!id) {
      const s = await placesCall(key, "https://places.googleapis.com/v1/places:searchText", { textQuery: text, maxResultCount: 1, ...(ll ? { locationBias: { circle: { center: ll, radius: 500 } } } : {}) }, "places.id");
      id = s?.places?.[0]?.id || "";
      if (!id) return { error: `Google found no place for "${text}". Try the name with its area and city.` };
    }
    const d = await placesCall(key, `https://places.googleapis.com/v1/places/${encodeURIComponent(id)}`, null, "id,displayName,formattedAddress,rating,userRatingCount,reviews,googleMapsUri");
    const S = (v: any, n: number) => String(v ?? "").trim().slice(0, n);
    return {
      place: { id: d.id, name: S(d.displayName?.text, 120), address: S(d.formattedAddress, 200), rating: +d.rating || 0, count: +d.userRatingCount || 0, url: S(d.googleMapsUri, 300) },
      reviews: (d.reviews || []).map((r: any) => ({ rating: +r.rating || 0, text: S(r.text?.text || r.originalText?.text, 1500), author: S(r.authorAttribution?.displayName, 80), authorUrl: S(r.authorAttribution?.uri, 300), when: S(r.relativePublishTimeDescription, 40), time: S(r.publishTime, 40) })).filter((r: any) => r.text && r.author),
    };
  } catch (e: any) { return { error: e?.message || String(e) }; }
}

// ---------------------------------------------------------------- reading a product pamphlet (/ai/products)
const VISION = ["@cf/meta/llama-4-scout-17b-16e-instruct", "@cf/meta/llama-3.2-11b-vision-instruct"];
/** The text in a photo or scanned page, read by a vision model. */
async function readImage(env: Env, dataUri: string): Promise<string> {
  const ask = "Transcribe ALL the text in this product pamphlet image exactly as printed: product names, prices, specifications, features, model numbers, contact details. Keep tables as 'label: value' lines. Output only the text.";
  let last: any;
  for (const model of VISION) {
    try {
      if (model.includes("3.2")) await env.AI.run(model, { prompt: "agree" }).catch(() => null); // that model asks once for its licence to be accepted
      const r: any = await env.AI.run(model, { messages: [{ role: "user", content: [{ type: "text", text: ask }, { type: "image_url", image_url: { url: dataUri } }] }], max_tokens: 2048 });
      const t = String(r?.response ?? "").trim(); if (t) return t;
    } catch (e) { last = e; }
  }
  throw last || new Error("Couldn't read the image.");
}
/** The product list in whatever shape the model answered: {"products":[…]}, another key, a bare list or one product. */
function productsIn(v: any, depth = 0): any[] {
  if (typeof v === "string") { const t = v.replace(/```(?:json)?/gi, ""); for (const m of [/\{[\s\S]*/, /\[[\s\S]*/]) { const x = m.exec(t.trim()); if (x) { const o = parseLoose(x[0].replace(/\s*```?\s*$/, "")); if (o) return productsIn(o, depth); } } return []; }
  if (Array.isArray(v)) return v.filter((x) => x && typeof x === "object");
  if (!v || typeof v !== "object" || depth > 3) return [];
  if (Array.isArray(v.products)) return productsIn(v.products);
  if (v.name || v.product_name || v.model || v.title) return [v];
  for (const k of Object.keys(v)) { const x = productsIn(v[k], depth + 1); if (x.length) return x; }
  return [];
}
/** JSON, or JSON cut off mid-way: close what's open so the complete products survive. */
function parseLoose(t: string): any {
  try { return JSON.parse(t); } catch {}
  for (let end = t.length; end > 0; end = t.lastIndexOf("}", end - 1)) {
    const full = end === t.length, head = full ? t : t.slice(0, end + 1); let st: string[] = [], inStr = false;
    for (let i = 0; i < head.length; i++) { const c = head[i]; if (inStr) { if (c === "\\") i++; else if (c === '"') inStr = false; } else if (c === '"') inStr = true; else if (c === "{" || c === "[") st.push(c === "{" ? "}" : "]"); else if (c === "}" || c === "]") st.pop(); }
    if (inStr && !full) continue;
    try { return JSON.parse(head.replace(/[,:]\s*$/, "") + (inStr ? '"' : "") + st.reverse().join("")); } catch {}
    if (end < t.length - 20000) break;
  }
  return null;
}
const specList = (v: any) => Array.isArray(v) ? v : v && typeof v === "object" ? Object.entries(v).map(([label, value]) => ({ label, value: String(value) })) : [];
/** A product read straight from the pamphlet text: its model name, the paragraph about it, "label: value" lines as
 *  specs and short points under a features heading. Used only when the AI returned nothing. */
function fromText(all: string): any[] {
  const lines = all.split(/\n/).map((l) => l.replace(/^[-•*#>\s]+|\s+$/g, "").replace(/\*\*/g, "")).filter((l) => l && !/^--- PAGE/.test(l));
  const model = /\b[A-Z]{1,6}[- ]?\d{2,5}[A-Z]?\b/;
  let name = "", at = -1;
  for (let i = 0; i < lines.length && !name; i++) {
    const l = lines[i]; if (l.length > 60 || !model.test(l) || /:|\|/.test(l)) continue; at = i;
    const prev = lines[i - 1] || ""; name = (/^[A-Z][A-Z0-9&.\- ]{1,24}$/.test(prev) && !model.test(prev) && !l.toUpperCase().includes(prev.toUpperCase()) ? prev + " " : "") + l;
  }
  if (!name) name = lines.find((l) => l.length >= 3 && l.length <= 50 && /^[A-Z0-9][A-Z0-9&.\- ]+$/.test(l)) || "";
  if (!name) return [];
  const specs: { label: string; value: string }[] = [];
  for (const l of lines) { const m = /^([A-Za-z][^:|]{1,60}?)\s*[:|]\s*([^|]{1,120}?)\s*\|?$/.exec(l); if (m && !/https?$/i.test(m[1]) && !/phone|email|call|www/i.test(m[1])) specs.push({ label: m[1].trim(), value: m[2].trim() }); }
  const summary = lines.filter((l) => l.length > 70 && /[a-z]/.test(l) && !/:/.test(l)).sort((a, b) => b.length - a.length)[0] || "";
  const fi = lines.findIndex((l) => /^key\s*features|^features/i.test(l)), features: string[] = [];
  if (fi >= 0) for (const l of lines.slice(fi + 1)) { if (/:|\|/.test(l) || l.length > 90 || !/[a-z]/.test(l) || features.length >= 8) break; if (l.length > 3) features.push(l); }
  // The type: the short line just under the name ("SUBMERGED ARC AUTOMATIC WELDER"), else a line naming a kind of product.
  const next = lines[at + 1] || "", kind = /welder|machine|system|series|inverter|pump|motor|printer|unit/i;
  const cat = at >= 0 && next.length < 50 && !/:/.test(next) && /^[A-Z]/.test(next) && next.split(" ").length >= 2 ? next : lines.find((l) => l.length < 50 && kind.test(l) && l !== name) || "";
  const category = cat.replace(/\s*[-–]\s*premium$/i, "").toLowerCase().replace(/^./, (c) => c.toUpperCase()).replace(/\b(saw|mig|tig|mma|igbt|ac|dc)\b/gi, (w) => w.toUpperCase());
  return [{ name: name.replace(/\s+/g, " "), category, summary, features, specs, details: "", price: "", page: 1 }];
}
const PRODUCT_KEYS = `{"products":[{"name":"","category":"","summary":"one or two sentences","price":"exactly as printed, or empty","features":["short points"],"details":"a fuller description in paragraphs","specs":[{"label":"","value":""}],"page":1}]}`;
async function readPamphlet(env: Env, q: any) {
  const pages: string[] = [];
  const text = String(q.text || "").slice(0, 60000); if (text.trim()) pages.push(text);
  const imgs = (Array.isArray(q.images) ? q.images : []).slice(0, 8);
  try {
    for (const im of imgs) {
      const uri = String(im?.data || ""); if (!/^data:image\/(jpeg|png|webp);base64,/.test(uri) || uri.length > 4_500_000) continue;
      pages.push(`--- PAGE ${+im.page || pages.length + 1} ---\n` + (await readImage(env, uri)));
    }
  } catch (e: any) { return { error: /neuron|quota|limit|429/i.test(String(e?.message || e)) ? "Today's free AI allowance is used up. Try again tomorrow." : "Couldn't read the pamphlet's pictures: " + (e?.message || e) }; }
  const all = pages.join("\n\n").slice(0, 24000);
  if (words(all).length < 12) return { error: "Couldn't find any text in that pamphlet. Try a clearer photo or the original PDF." };
  const sys = `You turn a business's own product pamphlet into catalogue entries. Return ONLY JSON shaped like ${PRODUCT_KEYS}. One entry per distinct product or model. Rules: use only what the pamphlet says; never invent prices, numbers, ratings, certifications or features; copy prices, model numbers and specification values exactly as printed; leave a field empty ("" or []) when the pamphlet doesn't say; category is a short group name the pamphlet suggests (or ""); summary is one or two plain sentences; features are short points; specs are label/value pairs from tables or lists; page is the page number (from the --- PAGE n --- markers) where the product appears, or 1. Skip company contact details, terms and general marketing text.`;
  const model = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
  const user = (q.hint ? "Note from the owner: " + String(q.hint).slice(0, 500) + "\n\n" : "") + "PAMPHLET TEXT:\n" + all;
  const S = (v: any, n = 2000) => (typeof v === "string" || typeof v === "number" ? String(v).trim().slice(0, n) : "");
  const clean = (list: any[]) => list.map((p: any) => ({
    name: S(p?.name ?? p?.product_name ?? p?.productName ?? p?.product ?? p?.model ?? p?.title, 120), category: S(p?.category, 60), summary: S(p?.summary ?? p?.description, 400), price: S(p?.price, 60),
    features: (Array.isArray(p?.features) ? p.features : []).map((x: any) => S(x, 160)).filter(Boolean).slice(0, 12),
    details: S(p?.details, 3000), specs: specList(p?.specs ?? p?.specifications).map((x: any) => ({ label: S(x?.label, 80), value: S(x?.value, 200) })).filter((x: any) => x.label || x.value).slice(0, 30),
    page: Math.max(1, Math.min(99, parseInt(p?.page, 10) || 1)),
  })).filter((p: any) => p.name).slice(0, 60);
  let products: any[] = [], guessed = false;
  // Two tries: JSON mode first; then plain text (JSON mode can come back empty or cut short on long spec sheets).
  for (const json of [true, false]) {
    let r: any;
    try { r = await env.AI.run(model, { messages: [{ role: "system", content: sys }, { role: "user", content: user }], max_tokens: json ? 4000 : 6000, temperature: 0.1, ...(json ? { response_format: { type: "json_object" } } : {}) }); }
    catch (e: any) { if (/neuron|quota|limit|429/i.test(String(e?.message || e))) return { error: "Today's free AI allowance is used up. Try again tomorrow." }; if (!json) break; continue; }
    products = clean(productsIn(r?.response ?? r));
    if (products.length) break;
  }
  // The AI found nothing, but the pamphlet has text: build the product from the text itself, for the owner to check.
  if (!products.length) { products = clean(fromText(all)); guessed = products.length > 0; }
  if (!products.length) return { error: "No products were found in that pamphlet. Add a note naming the product (for example \"one product: MZ 1250 welder\") and try again." };
  // The pamphlet's own social links (also read from page pictures), for the site's footer row.
  return { products, read: words(all).length, social: socialFromText(all), ...(guessed ? { guessed: true } : {}) };
}

/** Translates up to 30 short texts in one go. Returns { t: (string | null)[] } in the same order (null: try again). */
async function translateTexts(env: Env, q: any): Promise<any> {
  const to = oneLine(String(q.to || "")).slice(0, 40), from = oneLine(String(q.from || "English")).slice(0, 40);
  const texts: string[] = (Array.isArray(q.texts) ? q.texts : []).slice(0, 30).map((x: any) => String(x ?? "").slice(0, 1500));
  if (!/^[\p{L} ()-]{2,40}$/u.test(to) || !texts.length) return { error: "Choose a language and some text." };
  const sys = `You translate the text of a small business website from ${from} into ${to}, written in ${to}'s own script. Rules: translate naturally, the way a good ${to} website for Indian customers reads, not word for word; keep brand and product names, people's names, numbers, prices, units, emails, web addresses and emoji exactly as they are; keep every line break and every marker exactly where it is (**bold**, ==highlight==, __underline__, {accent:…}, list dashes, #, | table bars, HTML tags, {placeholders} in curly brackets); short labels stay short; never add notes or explanations. You receive a JSON object {"texts": {"1": "…", "2": "…"}} and answer with only a JSON object {"t": {"1": "…", "2": "…"}} with the same numbers, each holding the translation of the text with that number.`;
  // Texts go and come back numbered ({"1": "…"}), so a line the model drops or merges costs only that line, not the batch.
  let failed = "";
  const ask = async (idx: number[]): Promise<Map<number, string>> => {
    const got = new Map<number, string>();
    try {
      const r: any = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", { messages: [{ role: "system", content: sys }, { role: "user", content: JSON.stringify({ texts: Object.fromEntries(idx.map((i) => [String(i + 1), texts[i]])) }) }], max_tokens: 6000, temperature: 0.2, response_format: { type: "json_object" } });
      const raw = typeof r?.response === "string" ? r.response : JSON.stringify(r?.response ?? r);
      let j: any = null; try { j = JSON.parse(raw); } catch { try { const m = /\{[\s\S]*\}/.exec(raw); j = m ? JSON.parse(m[0]) : null; } catch { j = null; } }
      // An answer that isn't valid JSON as a whole (cut short, a stray quote) still holds good numbered lines.
      if (!j) for (const m of raw.matchAll(/"(\d+)"\s*:\s*"((?:[^"\\]|\\.)*)"/g)) { try { const v = JSON.parse('"' + m[2] + '"'); if (typeof v === "string" && v.trim() && idx.includes(+m[1] - 1)) got.set(+m[1] - 1, v.slice(0, 4000)); } catch { /* that line is asked again */ } }
      const t = j?.t;
      if (Array.isArray(t)) { if (t.length === idx.length) t.forEach((x: any, k: number) => { if (typeof x === "string" && x.trim()) got.set(idx[k], x.slice(0, 4000)); }); }
      else if (t && typeof t === "object") for (const i of idx) { const x = t[String(i + 1)]; if (typeof x === "string" && x.trim()) got.set(i, x.slice(0, 4000)); }
    } catch (e: any) { failed = String(e?.message || e); /* the model or its answer failed: these lines are asked again below */ }
    return got;
  };
  const all = texts.map((_, i) => i), half = Math.ceil(all.length / 2);
  // Two halves at once (shorter answers come back sooner), then one more go at whatever is still missing.
  const first = await Promise.all((all.length > 6 ? [all.slice(0, half), all.slice(half)] : [all]).map(ask));
  const done = new Map<number, string>(); for (const m of first) for (const [k, v] of m) done.set(k, v);
  const missing = all.filter((i) => !done.has(i));
  if (missing.length) for (const [k, v] of await ask(missing)) done.set(k, v);
  // Nothing at all came back and the model itself failed: say why, so the editor doesn't treat the texts as untranslatable.
  if (!done.size && failed) return { error: /neuron|quota|limit|429|capacity/i.test(failed) ? "Today's free AI allowance on this Cloudflare account is used up. Press Translate again after it resets (midnight UTC), or type translations in." : "The translator didn't answer (" + failed.slice(0, 120) + ")." };
  return { t: all.map((i) => done.get(i) ?? null) };
}
/** A public https address (not this machine, a bare IP or an internal name). */
/* ============================================================
   Read-only views that show the data grouped by area in Cloudflare's D1 console (DIY, Studio settings, the
   Studio's own files and public pages, and each site's admin). They store nothing and nothing here reads
   them: the tables stay exactly as they are. Bump VIEWS_V when a view changes, so it is made again.
   ============================================================ */
const VIEWS_V = "v1";
const SITE_OF = "substr(scope, 6)", STUDIO_OF = "substr(scope, 8)";
const VIEWS: Record<string, string> = {
  // DIY Studio: every query sent in and every saved draft, newest first.
  v_diy: `select 'query' as what, q.studio as studio, cast(q.id as text) as id, q.name as name, q.kind as kind, q.person as person, q.email as email, q.phone as phone, q.status as status, '' as theme,
      (select count(*) from design_pics p where p.studio = q.studio and p.ref = q.id) as pictures, q.created_at as at from design_queries q
    union all select 'draft', d.studio, d.id, d.name, d.kind, '', d.email, '', '', d.theme_name, 0, d.updated_at from design_drafts d
    order by at desc`,
  // Studio settings: the Studio's index file (studio.json), its saved connections (names only: the values are encrypted) and its people.
  v_studio_settings: `select 'settings file' as what, ${STUDIO_OF} as studio, path as name, size || ' bytes' as detail, updated_at as at from files where scope like 'studio:%' and path = 'studio.json'
    union all select 'connection', case when scope like 'studio:%' then ${STUDIO_OF} else '(this database)' end, name, 'encrypted', updated_at from settings where scope like 'studio:%' or scope = '_db'
    union all select 'member', ${STUDIO_OF}, email, role, added_at from members where scope like 'studio:%'
    order by studio, what, name`,
  // The Studio's own files: projects, their pictures and exports.
  v_studio_files: `select ${STUDIO_OF} as studio, case when path like 'projects/%' then substr(path, 10, instr(substr(path, 10), '/') - 1) else '' end as project, path, size, type, updated_at
    from files where scope like 'studio:%' and path <> 'studio.json' and path not like 'public/%' order by studio, path`,
  // The Studio's own public pages (its main site) and the emails it keeps.
  v_studio_site_admin: `select ${STUDIO_OF} as studio, path, size, type, updated_at from files where scope like 'studio:%' and path like 'public/%' order by studio, path`,
  // Each site's admin at a glance: one row per site.
  v_site_admin: `select s.site as site,
      (select group_concat(email, ', ') from members m where m.scope = 'site:' || s.site) as admins,
      (select count(*) from files f where f.scope = 'site:' || s.site) as files,
      (select coalesce(sum(size), 0) from files f where f.scope = 'site:' || s.site) as bytes,
      (select max(updated_at) from files f where f.scope = 'site:' || s.site) as last_saved,
      (select count(*) from settings t where t.scope = 'site:' || s.site) as connections,
      (select count(*) from enquiries e where e.site = s.site and e.data not like '%"reg_no"%') as enquiries,
      (select count(*) from enquiries e where e.site = s.site and e.data like '%"reg_no"%') as registrations,
      (select count(*) from customers c where c.site = s.site) as customers,
      (select count(*) from carts c where c.site = s.site) as carts,
      (select count(*) from reviews r where r.site = s.site) as reviews,
      (select count(*) from stock k where k.site = s.site) as stock_items,
      (select count(*) from payments p where p.site = s.site) as payments
    from (select ${SITE_OF} as site from files where scope like 'site:%' union select ${SITE_OF} from members where scope like 'site:%') s order by s.site`,
  // Each site's files (content, draft, pictures).
  v_site_files: `select ${SITE_OF} as site, path, size, type, updated_at from files where scope like 'site:%' order by site, path`,
  // Each site's saved connections (names only: the values are encrypted) and its admins.
  v_site_settings: `select 'connection' as what, ${SITE_OF} as site, name, 'encrypted' as detail, updated_at as at from settings where scope like 'site:%'
    union all select 'admin', ${SITE_OF}, email, role, added_at from members where scope like 'site:%' order by site, what, name`,
};
/** Makes the views once per version. Any failure is ignored: the views are only a convenience and must never stop the worker. */
async function ensureViews(env: Env) {
  try {
    const have = new Set((((await env.DB.prepare("select name from sqlite_master where type = 'view' and sql like ?").bind(`%/*${VIEWS_V}*/%`).all()).results || []) as any[]).map((r) => r.name));
    const todo = Object.keys(VIEWS).filter((n) => !have.has(n)); if (!todo.length) return;
    await env.DB.batch(todo.flatMap((n) => [env.DB.prepare(`drop view if exists ${n}`), env.DB.prepare(`create view ${n} as /*${VIEWS_V}*/ ${VIEWS[n]}`)]));
  } catch { /* the tables are untouched either way */ }
}

/* ============================================================
   Connections an owner can switch on: their own AI API, WhatsApp (Meta's Cloud API) and payment gateways.
   Their keys are kept in this database encrypted with the Worker's own secret, are never sent back to
   a browser, and each is used only when it is switched on.
   ============================================================ */
/** Table changes from CFDB_UPGRADES that are in place. Each is tried once per start; a failure leaves the old way of working in use. */
const upgraded: Record<string, boolean> = {}, upgradeTried: Record<string, boolean> = {};
async function upgradedTo(env: Env, name: string): Promise<boolean> {
  if (upgraded[name]) return true; if (upgradeTried[name]) return false; upgradeTried[name] = true;
  const u = CFDB_UPGRADES.find((x) => x.name === name); if (!u) return false;
  // (on the main database: a site's own database has every change from the start, see siteDbOf)
  const D = (env as any).RAW || env.DB;
  const there = async () => { try { await D.prepare(u.probe).first(); return true; } catch { return false; } };
  if (!(await there())) { try { await D.batch(u.steps.map((s) => D.prepare(s))); } catch { /* left as it was */ } if (!(await there())) return false; }
  return (upgraded[name] = true);
}
/** The condition and value that find an enquiry by its order or registration number: by the indexed number once the database
 *  has it (see CFDB_UPGRADES), and until then by looking for it in the saved text, as before. */
async function byRef(env: Env, no: string, old: [string, string]): Promise<[string, string]> { return (await upgradedTo(env, "enquiries.ref")) ? ["ref = ?", no] : old; }
/* ============================================================
   A site's own database. A site can have a D1 database of its own, bound to this Worker as SITE_<site> (the Studio makes it
   and binds it: lib/sitedb.ts). Every query on a site's own tables (SITE_TABLES: its files and photos, enquiries and orders,
   stock, carts, reviews, customers, points, visits, payments) goes there once the site is "ready" in site_dbs; everything
   else (sign-in, people, connections, the Studio's records) stays in this main database. Nothing else in this file changes:
   env.DB is a stand-in that picks the database for each statement when it runs:
     - an argument "site:<x>" or "<x>" naming a site with its own database → that one; "studio:…"/"diy:…" → the main one;
     - otherwise the site the request is for (its scope=site:<x>, or a site named in its address) → its own database;
     - tables, upgrades and anything not about a site's own tables → the main one.
   ============================================================ */
const ROUTED_RE = new RegExp("\\b(?:from|into|update|join)\\s+(" + Object.keys(SITE_TABLES).join("|") + ")\\b", "i");
let siteReady: { at: number; set: Set<string> } = { at: 0, set: new Set() };
/** Sites using their own database (and bound here), from site_dbs; read again every 15 seconds. */
async function readySites(env: any, fresh = false): Promise<Set<string>> {
  if (!fresh && Date.now() - siteReady.at < 15_000) return siteReady.set;
  const set = new Set<string>();
  try { for (const r of ((await env.RAW.prepare("select site from site_dbs where state = 'ready'").all()).results || []) as any[]) if (env[siteDbBinding(String(r.site))]) set.add(String(r.site)); } catch { /* table not there yet */ }
  siteReady = { at: Date.now(), set }; return set;
}
const siteInit = new Set<string>();
/** A site's own database, with its tables (and every table change) in place the first time it is used here. */
async function siteDbOf(env: any, site: string): Promise<any | null> {
  const d = env[siteDbBinding(site)]; if (!d) return null;
  if (!siteInit.has(site)) {
    try { await d.batch(CFDB_TABLES.map((q) => d.prepare(q))); }
    catch (e) { if (await siteDbGone(env, d, e)) return null; throw e; }
    for (const u of CFDB_UPGRADES) { let ok = true; try { await d.prepare(u.probe).first(); } catch { ok = false; } if (!ok) await d.batch(u.steps.map((q) => d.prepare(q))).catch(() => {}); }
    siteInit.add(site);
  }
  return d;
}
/** The database a statement runs on (see above). */
async function pickDb(env: any, sql: string, args: unknown[], ctx: string[]): Promise<any> {
  if (/^\s*(create|drop|alter|pragma)\b/i.test(sql) || !ROUTED_RE.test(sql)) return env.RAW;
  const ready = await readySites(env);
  if (!ready.size) return env.RAW;
  let site = "";
  for (const a of args) if (typeof a === "string") { if (a.startsWith("site:")) { site = a.slice(5); break; } if (a.startsWith("studio:") || a.startsWith("diy:")) return env.RAW; }
  if (!site) for (const a of args) if (typeof a === "string" && ready.has(a)) { site = a; break; }
  if (!site) site = ctx.find((x) => ready.has(x)) || "";
  return site && ready.has(site) ? (await siteDbOf(env, site)) || env.RAW : env.RAW;
}
/** A site's own database that Cloudflare says was deleted (removed in the dashboard while still bound here): the site goes
 *  back to the main database, where its rows still are unless they were moved, instead of every request for it failing. */
const GONE_RE = /has been deleted|database not found|no such database/i;
async function siteDbGone(env: any, d: any, e: any): Promise<boolean> {
  if (d === env.RAW || !GONE_RE.test(String(e?.message || e))) return false;
  const site = [...siteReady.set].find((x) => env[siteDbBinding(x)] === d);
  if (!site) return false;
  await env.RAW.prepare("update site_dbs set state = 'gone' where site = ?").bind(site).run().catch(() => {});
  siteReady = { at: 0, set: new Set() }; siteInit.delete(site);
  return true;
}
/** env.DB for one request: `ctx` are the sites the request may be for (its scope, the parts of its address). */
function routedDb(env: any, ctx: string[]) {
  const on = async (sql: string, args: unknown[], f: (st: any) => Promise<any>) => {
    let d: any;
    try { d = await pickDb(env, sql, args, ctx); return await f(d.prepare(sql).bind(...args)); }
    catch (e) { if (d && (await siteDbGone(env, d, e))) return f(env.RAW.prepare(sql).bind(...args)); throw e; }
  };
  const stmt = (sql: string, args: unknown[] = []): any => ({
    sql, args, bind: (...a: unknown[]) => stmt(sql, a),
    first: () => on(sql, args, (q) => q.first()),
    all: () => on(sql, args, (q) => q.all()),
    run: () => on(sql, args, (q) => q.run()),
  });
  return {
    prepare: (sql: string) => stmt(sql),
    // A batch runs together on each database it touches (almost always one).
    batch: async (list: any[]) => {
      const dbs = await Promise.all(list.map((x) => pickDb(env, x.sql, x.args, ctx)));
      const out: any[] = new Array(list.length), groups = new Map<any, number[]>();
      dbs.forEach((d, i) => { const g = groups.get(d) || []; g.push(i); groups.set(d, g); });
      const run1 = async (d: any, idx: number[]) => (await d.batch(idx.map((i) => d.prepare(list[i].sql).bind(...list[i].args)))) || [];
      for (const [d, idx] of groups) {
        let r: any[]; try { r = await run1(d, idx); } catch (e) { if (!(await siteDbGone(env, d, e))) throw e; r = await run1(env.RAW, idx); }
        idx.forEach((i, j) => (out[i] = r[j]));
      }
      return out;
    },
  };
}
/** Cloudflare's D1 API on a database Worker's account (another account's, reached with its kept token): a site's own tables
 *  in its own database there when it has moved to one (site_dbs says "ready"), everything else in that account's main one. */
function remoteQ(cfa: (path: string, init?: any) => Promise<any>, site: string) {
  let own: string | null | undefined;
  const raw = async (id: string, sql: string, params: unknown[] = []) => ((await cfa(`/d1/database/${id}/query`, { method: "POST", body: JSON.stringify({ sql, params }) }))?.[0]?.results || []) as any[];
  return async (mainId: string, sql: string, params: unknown[] = []) => {
    if (!/^\s*(create|drop|alter)\b/i.test(sql) && ROUTED_RE.test(sql)) {
      if (own === undefined) {
        own = null;
        try { if ((await raw(mainId, "select state from site_dbs where site = ?", [site]))[0]?.state === "ready") own = String(((await cfa(`/d1/database?name=${encodeURIComponent(siteDbName(site))}`)) || []).find((d: any) => d.name === siteDbName(site))?.uuid || "") || null; } catch { /* an older database: no site_dbs */ }
      }
      if (own) return raw(own, sql, params);
    }
    return raw(mainId, sql, params);
  };
}
/** Every database in use: the main one, then each site's own (for sweeps that run over all sites). */
async function allDbs(env: any): Promise<any[]> { const out = [env.RAW || env.DB]; for (const s of await readySites(env)) { const d = await siteDbOf(env, s).catch(() => null); if (d) out.push(d); } return out; }
/** The Studio's side: give a site its own database (already bound), move its rows in, and clean them out of the main one. */
async function siteDbAdmin(env: any, site: string, p: string, req: Request): Promise<Response> {
  await ensure(env);
  const now = new Date().toISOString(), bound = !!env[siteDbBinding(site)];
  const state = async () => ((await env.RAW.prepare("select state, at from site_dbs where site = ?").bind(site).first()) as any) || null;
  if (p === "/sdb" && req.method === "GET") return json({ site, bound, ...((await state()) || { state: "" }) });
  const b: any = await req.json().catch(() => ({}));
  if (!bound) return err(409, "This site's own database isn't connected to the database Worker yet.");
  if (p === "/sdb/state") {
    const st = b.state === "ready" || b.state === "copying" ? b.state : ""; if (!st) return err(400, "Which state?");
    await siteDbOf(env, site);
    await env.RAW.prepare("insert into site_dbs (site, state, at) values (?, ?, ?) on conflict (site) do update set state = excluded.state, at = excluded.at").bind(site, st, now).run();
    await readySites(env, true); return json({ ok: true, site, state: st });
  }
  // One page of one table, copied from the main database into the site's own (rows already there are left as they are).
  if (p === "/sdb/copy") {
    const t = String(b.table || ""), col = SITE_TABLES[t]; if (!col) return err(400, "Which table?");
    const key = col === "scope" ? "site:" + site : site, after = Math.max(0, Math.floor(+b.after || 0)), n = t === "chunks" ? 8 : t === "files" ? 100 : 200;
    const rows = ((await env.RAW.prepare(`select rowid as _rid, * from ${t} where ${col} = ? and rowid > ? order by rowid limit ?`).bind(key, after, n).all()).results || []) as any[];
    const d = await siteDbOf(env, site);
    if (rows.length) {
      const cols = Object.keys(rows[0]).filter((c) => c !== "_rid" && !(t === "enquiries" && c === "ref"));
      await d.batch(rows.map((r) => d.prepare(`insert or ignore into ${t} (${cols.join(", ")}) values (${cols.map(() => "?").join(", ")})`).bind(...cols.map((c) => r[c]))));
    }
    return json({ copied: rows.length, next: rows.length === n ? rows[rows.length - 1]._rid : null });
  }
  // Once the site reads its own database: its rows go from the main one, a page at a time.
  if (p === "/sdb/clean") {
    if (((await state()) as any)?.state !== "ready") return err(409, "Switch the site to its own database first.");
    const t = String(b.table || ""), col = SITE_TABLES[t]; if (!col) return err(400, "Which table?");
    const key = col === "scope" ? "site:" + site : site;
    const r: any = await env.RAW.prepare(`delete from ${t} where rowid in (select rowid from ${t} where ${col} = ? limit 500)`).bind(key).run();
    const left: any = await env.RAW.prepare(`select count(*) n from ${t} where ${col} = ?`).bind(key).first();
    return json({ left: +left?.n || 0, removed: r?.meta?.changes ?? null });
  }
  return err(404, "Not found.");
}

let ensured = false;
async function ensure(env: Env) {
  if (ensured) return;
  await env.DB.batch(CFDB_TABLES.map((sql) => env.DB.prepare(sql)));
  ensured = true;
  await ensureViews(env);
}
const SETTINGS: Record<string, { secret: string[]; text: string[]; flags: string[] }> = {
  ai: { secret: ["key"], text: ["base", "model", "vision", "image"], flags: ["on"] },
  // Unsplash: real photos found by words, in the place of a drawn picture (the owner's own free access key).
  un: { secret: ["key"], text: [], flags: ["on"] },
  // Pexels: the same, from the owner's own free Pexels API key (used when no Unsplash key is saved).
  px: { secret: ["key"], text: [], flags: ["on"] },
  wa: { secret: ["token"], text: ["phoneId", "waba", "cc", "lang", "to", "phones", "tplOtp", "tplOrder", "tplEnquiry"], flags: ["on", "login", "orderOtp", "orderAlert", "enquiryAlert"] },
  rz: { secret: ["secret"], text: ["keyId"], flags: ["on"] },
  cf: { secret: ["secret"], text: ["appId"], flags: ["test"] },
  pe: { secret: ["secret"], text: ["clientId", "version"], flags: ["test"] },
  st: { secret: ["secret"], text: [], flags: [] },
  pp: { secret: ["secret"], text: ["clientId"], flags: ["test"] },
  // Petpooja (the restaurant's billing system): orders placed on the site go to it, and it sends back each order's status.
  pos: { secret: ["secret", "token"], text: ["appKey", "restId", "url"], flags: ["on"] },
  // SMS (text messages) through the owner's own account with MSG91 or Twilio: codes for signing in and for checkout.
  sms: { secret: ["key"], text: ["provider", "tpl", "varName", "sender", "sid", "from", "text", "cc", "phones", "chan", "email"], flags: ["on", "login", "orderOtp"] },
};
// Courier tracking (shops): one connection per service the shop has an account with (tk_<service>), and what to do with what they say.
for (const id of Object.keys(TRACKERS)) SETTINGS["tk_" + id] = TRACKER_FIELDS;
SETTINGS.ship = { secret: [], text: [], flags: ["manual", "quiet"] };
// Email through the site's own Resend account (key and sender), when the Studio's owner has switched the site to "Custom".
SETTINGS.mail = { secret: ["key"], text: ["from"], flags: ["on"] };
// The site admin's own choices (tour, click-to-edit, menu layout...), kept here so they follow its people to any device.
SETTINGS.prefs = { secret: [], text: ["json"], flags: [] };
// Instagram for a site's social photo wall: the account owner's own access token (Instagram API with Instagram Login).
// "at" is when the token was saved or last renewed: Instagram's long-lived tokens last 60 days and are renewed here before that.
SETTINGS.ig = { secret: ["token"], text: ["at"], flags: ["on"] };
async function aesKey(env: Env) { return crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", enc.encode("settings:" + env.SECRET)), "AES-GCM", false, ["encrypt", "decrypt"]); }
/** A project's own Resend key and sender can be dropped into its database from outside (the Studio does it through
 *  Cloudflare's D1 API when the owner isn't signed in to the site yet, since the sign-in code itself needs working email).
 *  The row is plain text; the first read here encrypts it as the site's "mail" setting and deletes the row. */
async function adoptMail(env: Env, scope: string) {
  const r: any = await env.DB.prepare("select value from settings where scope = ? and name = 'mail!pending'").bind(scope).first(); if (!r) return;
  let v: any = null; try { v = JSON.parse(String(r.value)); } catch { /* ignored */ }
  await env.DB.prepare("delete from settings where scope = ? and name = 'mail!pending'").bind(scope).run();
  if (v && /^re_\S{8,}$/.test(String(v.key || "")) && /^[^<>\s@]+@[^<>\s@]+\.[^<>\s@]+$|<[^<>\s@]+@[^<>\s@]+\.[^<>\s@]+>$/.test(String(v.from || "").trim())) await putSetting(env, scope, "mail", { on: true, key: String(v.key), from: String(v.from).trim(), ...(v.copied ? { copied: true } : {}) });
}
/** Settings → Project defaults: which section each connection belongs to, and the website types. */
const PD_SEC: Record<string, string> = { mail: "mail", wa: "msg", sms: "msg", rz: "pay", cf: "pay", pe: "pay", st: "pay", pp: "pay" };
const PD_KIND = /^(portfolio|business|store|restaurant|events)$/;
const pdSeen = new Map<string, { at: number; f: { kind: string; on: string[]; off: Record<string, boolean> } | null }>();
/** What a site's published content says about the Studio's defaults (kept a few seconds: one request reads it often). */
async function pdFollow(env: Env, site: string) {
  const k = site, hit = pdSeen.get(k); if (hit && Date.now() - hit.at < 15000) return hit.f;
  const c = await siteContent(env, site).catch(() => null), D = c?.studioDefaults;
  const f = D && typeof D.kind === "string" && Array.isArray(D.on) ? { kind: D.kind, on: D.on.map(String), off: c?.defaultsOff && typeof c.defaultsOff === "object" ? c.defaultsOff : {} } : null;
  if (pdSeen.size > 200) pdSeen.clear(); pdSeen.set(k, { at: Date.now(), f }); return f;
}
/** A connection a site uses: the Studio's (Project defaults) when the site follows that section and the Studio set one,
 *  otherwise the site's own. The site's own settings screens read and write getOwnSetting. */
async function getSetting(env: Env, scope: string, name: string): Promise<any | null> {
  const sec = PD_SEC[name];
  if (sec && scope.startsWith("site:")) {
    const f = await pdFollow(env, scope.slice(5)).catch(() => null);
    if (f && PD_KIND.test(f.kind) && f.on.includes(sec) && f.off[sec] !== true) {
      const r: any = await env.DB.prepare("select scope from settings where scope like ? and name = ? order by updated_at desc limit 1").bind("pd:" + f.kind + ":studio:%", name).first().catch(() => null);
      if (r?.scope) { const d = await getOwnSetting(env, r.scope, name); if (d) return d; }
    }
  }
  return getOwnSetting(env, scope, name);
}
async function getOwnSetting(env: Env, scope: string, name: string): Promise<any | null> {
  await ensure(env);
  if (name === "mail" && scope.startsWith("site:")) await adoptMail(env, scope).catch(() => {});
  const r: any = await env.DB.prepare("select value from settings where scope = ? and name = ?").bind(scope, name).first(); if (!r) return null;
  try { const b = unb64u(r.value); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, await aesKey(env), b.slice(12)))); } catch { return null; }
}
async function putSetting(env: Env, scope: string, name: string, value: any | null) {
  await ensure(env);
  if (value == null) { await env.DB.prepare("delete from settings where scope = ? and name = ?").bind(scope, name).run(); return; }
  const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(env), enc.encode(JSON.stringify(value))));
  const all = new Uint8Array(12 + ct.length); all.set(iv); all.set(ct, 12);
  let s = ""; for (let i = 0; i < all.length; i += 8000) s += String.fromCharCode(...all.subarray(i, i + 8000));
  await env.DB.prepare("insert into settings (scope, name, value, updated_at) values (?, ?, ?, ?) on conflict (scope, name) do update set value = excluded.value, updated_at = excluded.updated_at")
    .bind(scope, name, btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), new Date().toISOString()).run();
}
// ---------------------------------------------------------------- where a shop order's parcel is
/** The shipment saved on an order: { c: courier, awb, url, name, at }. */
const trackOf = (d: any): any | null => { try { const t = JSON.parse(String(d?._track || "")); return t && (t.awb || t.url) ? t : null; } catch { return null; } };
/** What the customer may see of it. */
const trackShown = (t: any) => (t ? { c: String(t.c || "other"), name: t.c === "other" || !COURIERS[t.c] ? String(t.name || "Courier") : courierName(t.c), awb: String(t.awb || ""), link: /^https:\/\//.test(String(t.url || "")) ? String(t.url) : courierLink(t.c, String(t.awb || "")) } : null);
async function shipSaved(env: Env, site: string): Promise<Record<string, any>> {
  await ensure(env); const o: Record<string, any> = {};
  for (const r of ((await env.DB.prepare("select name from settings where scope = ? and name like 'tk!_%' escape '!'").bind("site:" + site).all()).results || []) as any[]) { const id = String(r.name).slice(3); if (TRACKERS[id]) { const z = await getSetting(env, "site:" + site, r.name).catch(() => null); if (z) o[id] = z; } }
  return o;
}
const SHIP_OPEN = ["new", "read", "accepted", "preparing", "ready"];
/** Asks the tracking service where the parcel is (at most every 20 minutes; a delivered parcel is not asked about again),
 *  keeps the answer with the order, and moves the order on when the parcel has left or arrived. */
async function shipLive(env: Env, site: string, rowId: number, d: any, status: string, force = false): Promise<{ live: (Live & { t: number; via: string }) | null; why: string; status: string }> {
  const t = trackOf(d); if (!t || !t.awb) return { live: null, why: "", status };
  let had: any = null; try { had = JSON.parse(String(d._trk || "")); } catch { /* never asked */ }
  if (had && (had.st === "delivered" || (!force && Date.now() - (+had.t || 0) < 20 * 60_000))) return { live: had, why: "", status };
  // A service that failed a moment ago is not asked again at once (the page asks every time it is opened).
  if (!force && !had && +d._trk_bad > Date.now() - 5 * 60_000) return { live: null, why: String(d._trk_why || ""), status };
  const saved = await shipSaved(env, site), id = pickTracker(saved, String(t.c || ""));
  if (!id) return { live: had, why: Object.keys(saved).length ? "No tracking connection covers this courier." : "", status };
  let live: Live;
  try { live = await trackLive(id, saved[id], String(t.awb), String(t.c || "")); }
  catch (e: any) {
    const why = e instanceof TrackError ? e.message : "The tracking service couldn't be read.";
    if (!had) await env.DB.prepare("update enquiries set data = ? where id = ? and site = ?").bind(JSON.stringify({ ...d, _trk_bad: String(Date.now()), _trk_why: why }), rowId, site).run().catch(() => {});
    return { live: had, why, status };
  }
  const keep = { ...live, ev: live.ev.slice(0, 25), t: Date.now(), via: id }, nd = { ...d, _trk: JSON.stringify(keep) }; delete nd._trk_bad; delete nd._trk_why;
  const opt = await getSetting(env, "site:" + site, "ship").catch(() => null);
  let next = status;
  if (!opt?.manual) { if (live.st === "delivered" && [...SHIP_OPEN, "out"].includes(status)) next = "done"; else if (["picked", "transit", "out"].includes(live.st) && SHIP_OPEN.includes(status)) next = "out"; }
  await env.DB.prepare("update enquiries set data = ?, status = ? where id = ? and site = ?").bind(JSON.stringify(nd), next, rowId, site).run();
  return { live: keep, why: "", status: next };
}
/* ---- Order emails: the customer's confirmation, the "shipped" note and status notes, all worded by the site's email
   templates (content.emails.order / shipped / status.*). Placeholders: {name} {order} {total} {site} {items} {when}
   {courier} {tracking}. A status email is sent once per status per order, and only if the site switched it on. */
const ORDER_DEF: Record<string, { subject: string; heading: string; message: string; footer: string }> = {
  placed: { subject: "Thanks for your order {order}", heading: "We've got your order", message: "Hi {name},\n\nThanks for your order {order} from {site}. We've received it and will get it ready soon.\n\nOrder total: {total}", footer: "Questions? Just reply to this email." },
  shipped: { subject: "Your order {order} has shipped", heading: "Your order is on its way", message: "Hi {name}, your order {order} from {site} has shipped with {courier}.{trackline}", footer: "Thank you for shopping with us." },
  ready: { subject: "Your order {order} is ready", heading: "Your order is ready", message: "Hi {name}, your order {order} from {site} is ready.", footer: "Thank you!" },
  out: { subject: "Your order {order} is out for delivery", heading: "On its way to you", message: "Hi {name}, your order {order} from {site} is out for delivery.", footer: "Thank you!" },
  done: { subject: "Your order {order} is complete", heading: "Order complete", message: "Hi {name}, your order {order} from {site} is complete. We hope you enjoy it!", footer: "Thank you for choosing us." },
  cancelled: { subject: "Your order {order} was cancelled", heading: "Order cancelled", message: "Hi {name}, your order {order} from {site} has been cancelled. If you didn't ask for this, just reply to this email.", footer: "" },
};
const itemsText = (d: any) => { try { const a = JSON.parse(String(d?._items || "[]")); return Array.isArray(a) ? a.slice(0, 40).map((x: any) => `• ${Math.max(1, +x.q || 1)} × ${oneLine(String(x.n || ""))}`).join("\n") : ""; } catch { return ""; } };
/** Sends one order email to the customer. kind: placed, shipped, ready, out, done or cancelled. Returns a line for the order's note, or "". */
async function orderMail(env: Env, site: string, kind: string, d: any, c0?: any): Promise<string> {
  env = await siteMail(env, site);
  const to = emailKey(d?.email); if (!to || !env.RESEND_API_KEY || !env.MAIL_FROM) return "";
  const c = c0 || (await siteContent(env, site).catch(() => null)), E = (c?.emails && typeof c.emails === "object" ? c.emails : {}) as any;
  const T: any = kind === "placed" ? E.order : kind === "shipped" ? E.shipped : E.status?.[kind];
  if (kind !== "shipped" && (isBiz(c) && kind === "placed" ? T?.on === false : T?.on !== true)) return "";
  const def = ORDER_DEF[kind]; if (!def) return "";
  const t = kind === "shipped" ? trackShown(trackOf(d)) : null; if (kind === "shipped" && !t) return "";
  const name = siteName(c, site);
  const vars: Record<string, string> = { name: oneLine(String(d.name || "")) || "there", order: oneLine(String(d.order_no || "")), total: oneLine(String(d.total || "")), site: name, shop: name, when: oneLine([d.mode, d.when].filter(Boolean).join(", ")), items: itemsText(d), courier: t ? t.name : "", tracking: t?.awb || "", trackline: t?.awb ? "\nTracking number: " + t.awb : "" };
  const subject = oneLine(fill(String(T?.subject || def.subject), vars)).slice(0, 150) || "Your order";
  const body = fill(String(T?.message || def.message), vars), heading = oneLine(fill(String(T?.heading || def.heading), vars));
  const foot = fill(String(T?.footer ?? def.footer) || (T && "footer" in T ? "" : def.footer), vars);
  const showItems = kind !== "shipped" && T?.items !== false && vars.items;
  const btn = t?.link ? `<p style="margin:0 0 12px"><a href="${hesc(t.link)}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px">${hesc(oneLine(String(T?.button || "Track your parcel")))}</a></p>` : "";
  const list = showItems ? `<p style="margin:0 0 6px;color:#667;font-size:13px">${hesc(String(T?.itemsLabel || "Your order"))}</p>${paras(vars.items, "margin:0 0 12px")}` : "";
  const reply = emailKey(c?.contact?.email) || undefined;
  const tpl = tplOf(E, kind === "placed" ? "order" : kind === "shipped" ? "shipped" : "status." + kind);
  await sendMail(env, to, subject, tpl ? mailEmail(tpl, { ...vars, tracklink: t?.link || "" }, { items: vars.items ? paras(vars.items, "margin:0 0 12px") : "" }, WRAP) : WRAP(`<h2 style="margin:0 0 12px;font-size:20px">${hesc(heading)}</h2>${paras(body)}${list}${btn}${foot ? paras(foot, "margin:0 0 8px;color:#667;font-size:13px") : ""}`), reply, fromOf(E, kind === "placed" ? "order" : kind === "shipped" ? "shipped" : "status." + kind));
  return kind === "shipped" ? "Shipping email sent to " + to : "Order email (" + kind + ") sent to " + to;
}
async function shippedMail(env: Env, site: string, d: any) { return orderMail(env, site, "shipped", d); }

/** The environment a site's emails are sent with: its own Resend key and sender when the site chose Custom and both are
 *  filled in; else its website type's, when the Studio set that type to Custom (Project defaults) and the site follows
 *  it; otherwise the Studio's Resend. A copy of the Studio's that an earlier build left in the site is not a Custom. */
async function siteMail(env: Env, site: string): Promise<Env> {
  if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(site)) return env;
  const m = await getOwnSetting(env, "site:" + site, "mail").catch(() => null);
  if (m?.on && m.key && m.from && !(m.copied && (env as any).MAIL_STUDIO)) return { ...env, RESEND_API_KEY: String(m.key), MAIL_FROM: String(m.from), MAIL_SRC: m.copied ? "the Studio's email, copied into this site's database by an earlier build" : "this project's own Resend (its Email (Resend) settings → Custom)" } as Env;
  const f = await pdFollow(env, site).catch(() => null);
  if (f && PD_KIND.test(f.kind) && f.on.includes("mail") && f.off.mail !== true) {
    const r: any = await env.DB.prepare("select scope from settings where scope like ? and name = 'mail' order by updated_at desc limit 1").bind("pd:" + f.kind + ":studio:%").first().catch(() => null);
    const d = r?.scope ? await getOwnSetting(env, String(r.scope), "mail").catch(() => null) : null;
    if (d?.on && d.key && d.from) return { ...env, RESEND_API_KEY: String(d.key), MAIL_FROM: String(d.from), MAIL_SRC: "the Resend set for this website type (Settings → Project defaults → its type → Email (Resend) → Custom)" } as Env;
  }
  return env;
}
/* ============================================================
   Built-in analytics. A published site's pages report a view (assets/fx.js, only once the visitor allows analytics) to
   /a/hit; the Studio and the site's own admin read the totals with /a/stats. Nothing that names a visitor is kept.
   ============================================================ */
const dayOf = (t: number) => new Date(t).toISOString().slice(0, 10);
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|monitor|curl|wget|python|httpclient|facebookexternalhit|whatsapp/i;
const aclip = (v: unknown, n: number) => String(v ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, n);
/** Only a site this database serves (its own content here, or a GitHub site that signs in here) is counted. */
async function siteKnown(env: Env, site: string) {
  return !!((await env.DB.prepare("select 1 x from files where scope = ? and path = 'content.json'").bind("site:" + site).first()) || (await env.DB.prepare("select 1 x from site_repos where site = ?").bind(site).first()));
}
/** Where a view is counted: a site this database serves (b.site), or the Studio's own "DIY Studio" page (b.diy: the
 *  Studio's id), kept as "diy:<id>" so it never mixes with a site's numbers. "" when it isn't counted. */
async function anTarget(env: Env, b: any, check = true): Promise<string> {
  if (b.diy !== undefined) {
    const id = String(b.diy || ""); if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(id)) return "";
    if (check && !(await env.DB.prepare("select 1 x from files where scope = ? and path = 'studio.json'").bind("studio:" + id).first())) return "";
    return "diy:" + id;
  }
  const site = String(b.site || ""); if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(site)) return "";
  return !check || (await siteKnown(env, site)) ? site : "";
}
const visitorHash = async (env: Env, req: Request, site: string, day: string) => b64u(await hmac(env.SECRET, "v:" + site + ":" + day + ":" + (req.headers.get("CF-Connecting-IP") || req.headers.get("X-Forwarded-For") || "") + ":" + (req.headers.get("User-Agent") || ""))).slice(0, 16);
/* Analytics housekeeping: addresses that aren't counted (the owner's own computers), and clearing what was counted. */
const AN_IGNORE_SQL = "create table if not exists an_ignore (site text primary key, ips text not null default '[]', updated_at text not null default '')";
const ipOf = (req: Request) => (req.headers.get("CF-Connecting-IP") || "").trim().toLowerCase();
/** An address as it is compared: IPv4 whole; IPv6 by its first four groups (a home connection keeps those and changes the rest). */
function ipKey(ip: string): string {
  const v = String(ip || "").trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(v)) return v.split(".").every((n) => +n <= 255) ? v : "";
  if (!/^[0-9a-f:]{2,39}$/.test(v) || !v.includes(":")) return "";
  const [head, tail = ""] = v.split("::"), h = head ? head.split(":") : [], t = v.includes("::") ? (tail ? tail.split(":") : []) : [];
  if (h.length + t.length > 8 || (!v.includes("::") && h.length !== 8)) return "";
  const all = [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t].map((x) => (x || "0").replace(/^0+(?=.)/, ""));
  return all.slice(0, 4).join(":") + "::/64";
}
const cleanIps = (list: unknown): string[] => [...new Set((Array.isArray(list) ? list : []).map((x) => String(x || "").trim().toLowerCase().replace(/^\[|\]$/g, "")).filter((x) => ipKey(x)))].slice(0, 25);
const anIgnoreCache = new Map<string, { at: number; keys: Set<string> }>();
/** Is this request from an address the site asked not to count? (Read once a minute per site.) */
async function anIgnored(env: Env, req: Request, site: string): Promise<boolean> {
  const k = ipKey(ipOf(req)); if (!k) return false;
  let c = anIgnoreCache.get(site);
  if (!c || Date.now() - c.at > 60_000) {
    let ips: string[] = [];
    try { const r: any = await ((env as any).RAW || env.DB).prepare("select ips from an_ignore where site = ?").bind(site).first(); ips = cleanIps(JSON.parse(r?.ips || "[]")); } catch { /* an older database: nothing is ignored */ }
    c = { at: Date.now(), keys: new Set(ips.map(ipKey)) }; anIgnoreCache.set(site, c);
  }
  return c.keys.has(k);
}
/** Reading and saving the list, and clearing counted data, for one target ("<site>" or "diy:<studio>"), with any way of running SQL
 *  (this database, or another account's through Cloudflare's API). */
async function anHousekeeping(q: (sql: string, args: unknown[]) => Promise<any[]>, target: string, op: string, b: any, me: string): Promise<any> {
  const day = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? String(v) : "");
  if (op === "ignore-get" || op === "ignore-set") {
    await q(AN_IGNORE_SQL, []);
    if (op === "ignore-set") { const ips = cleanIps(b.ips); await q("insert into an_ignore (site, ips, updated_at) values (?, ?, ?) on conflict (site) do update set ips = excluded.ips, updated_at = excluded.updated_at", [target, JSON.stringify(ips), new Date().toISOString()]); anIgnoreCache.delete(target); }
    let ips: string[] = []; try { ips = cleanIps(JSON.parse((await q("select ips from an_ignore where site = ?", [target]))[0]?.ips || "[]")); } catch { /* none */ }
    return { ips, me };
  }
  if (op === "reset") {
    const from = day(b.from), to = day(b.to), ranged = !!(from && to);
    if ((b.from || b.to) && !ranged) throw Object.assign(new Error("Give both dates, like 2026-01-31."), { status: 400 });
    if (ranged && from > to) throw Object.assign(new Error("The first date is after the last one."), { status: 400 });
    // The dates are the asker's own days (tz: minutes east of UTC), as on the Analytics page; the stored day is UTC, so
    // the exact times decide, and the days around them only narrow the search.
    const tz = Math.max(-840, Math.min(840, Math.round(+b.tz || 0))), t0 = Date.parse(from + "T00:00:00Z") - tz * 60_000, t1 = Date.parse(to + "T00:00:00Z") + 864e5 - tz * 60_000;
    const w = ranged ? " and day >= ? and day <= ? and ts >= ? and ts < ?" : "", a = ranged ? [target, dayOf(t0), dayOf(t1), t0, t1] : [target];
    const views = +((await q("select count(*) n from hits where site = ?" + w, a))[0]?.n || 0), events = +((await q("select count(*) n from events where site = ?" + w, a).catch(() => [{ n: 0 }]))[0]?.n || 0);
    await q("delete from hits where site = ?" + w, a); await q("delete from events where site = ?" + w, a).catch(() => []);
    return { ok: true, views, events, ...(ranged ? { from, to } : {}) };
  }
  throw Object.assign(new Error("Unknown operation."), { status: 400 });
}
const none = () => new Response(null, { status: 204, headers: cors });
const pvOk = (v: unknown) => (/^[a-z0-9]{4,16}$/.test(String(v || "")) ? String(v) : "");
async function recordHit(env: Env, req: Request): Promise<Response> {
  const ua = req.headers.get("User-Agent") || "";
  if (BOT.test(ua)) return none();
  let b: any = {}; try { b = JSON.parse(await req.text()); } catch { return none(); }
  await ensure(env);
  const site = await anTarget(env, b); if (!site) return none();
  if (await anIgnored(env, req, site)) return none();
  const now = Date.now(), day = dayOf(now), vh = await visitorHash(env, req, site, day);
  // One visitor's own reloads count once a minute per page, so a stuck refresh can't pump the numbers.
  let path = aclip(b.path, 200) || "/"; if (!path.startsWith("/")) path = "/" + path;
  const recent = await env.DB.prepare("select 1 x from hits where site = ? and day = ? and vh = ? and path = ? and ts > ? limit 1").bind(site, day, vh, path, now - 60_000).first();
  if (recent) return none();
  let ref = ""; try { const h = new URL(String(b.ref || "")).hostname.replace(/^www\./, ""); if (h && h !== String(b.host || "").replace(/^www\./, "")) ref = h.slice(0, 100); } catch { /* none */ }
  const dev = ["mobile", "tablet", "desktop"].includes(b.dev) ? b.dev : /Mobi|Android|iPhone/i.test(ua) ? "mobile" : "desktop";
  const cc = aclip((req as any).cf?.country || req.headers.get("CF-IPCountry") || "", 2).toUpperCase().replace(/[^A-Z]/g, "");
  const src = aclip(b.src, 60).toLowerCase(), pv = pvOk(b.pv);
  if (await upgradedTo(env, "hits.engaged")) await env.DB.prepare("insert into hits (site, day, ts, path, ref, src, dev, cc, vh, pv) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(site, day, now, path, ref, src, dev, cc, vh, pv).run();
  else await env.DB.prepare("insert into hits (site, day, ts, path, ref, src, dev, cc, vh) values (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(site, day, now, path, ref, src, dev, cc, vh).run();
  // Now and then, rows older than about 13 months go.
  if (Math.random() < 0.002) { const old = dayOf(now - 400 * 864e5), D = (env as any).RAW ? routedDb(env as any, [site]) : env.DB; await D.prepare("delete from hits where day < ?").bind(old).run().catch(() => {}); await D.prepare("delete from events where day < ?").bind(old).run().catch(() => {}); }
  return none();
}
/** Live analytics for one site: a stream of lines (JSON), each one either new page views since the last line
 *  ({hits:[…]}) or how many are on the site now ({now, active, views30}), with a heartbeat so proxies keep it open.
 *  It reads only rows newer than its cursor (index on site, ts), once a second, and ends after 50 seconds. */
function liveStream(env: Env, site: string, since: number): Response {
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const w = writable.getWriter(), send = (o: unknown) => w.write(enc.encode(JSON.stringify(o) + "\n"));
  (async () => {
    const start = Date.now(), end = start + 50_000;
    let cur = since > start - 3_600_000 && since <= start ? since : start - 60_000, pulse = 0, beat = start;
    const q = async (sql: string, args: unknown[]) => ((await env.DB.prepare(sql).bind(...args).all()).results || []) as any[];
    try {
      while (Date.now() < end) {
        const now = Date.now();
        // How many are on now (first, so the page has this database's clock before the views come)
        if (now - pulse >= 10_000) {
          pulse = now;
          const a: any = (await q("select count(distinct vh) n, count(*) v from hits where site = ? and day >= ? and ts > ?", [site, dayOf(now - 300_000), now - 300_000]))[0] || {};
          const h: any = (await q("select count(*) v from hits where site = ? and day >= ? and ts > ?", [site, dayOf(now - 1_800_000), now - 1_800_000]))[0] || {};
          await send({ now, cur, active: +a.n || 0, views5: +a.v || 0, views30: +h.v || 0 }); beat = now;
        }
        // (the day too, so a database still without the (site, ts) index reads only today's rows)
        const rows = await q("select ts, path, cc, dev, ref, src from hits where site = ? and day >= ? and ts > ? order by ts limit 100", [site, dayOf(cur), cur]);
        if (rows.length) { cur = +rows[rows.length - 1].ts; await send({ now: Date.now(), hits: rows }); beat = now; }
        else if (now - beat >= 15_000) { await send({ beat: now, now }); beat = now; }
        await new Promise((ok) => setTimeout(ok, 1000));
      }
      await send({ end: Date.now(), cur });
    } catch { /* the viewer left, or the database didn't answer: the page opens a new stream */ }
    try { await w.close(); } catch { /* already gone */ }
  })();
  return new Response(readable, { headers: { ...cors, "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
}
/** The end of a page view: how long it was looked at (seconds, only while on screen) and how far down it was read. */
async function recordEnd(env: Env, req: Request): Promise<Response> {
  let b: any = {}; try { b = JSON.parse(await req.text()); } catch { return none(); }
  const site = await anTarget(env, b, false), pv = pvOk(b.pv); if (!site || !pv) return none();
  const sec = Math.max(0, Math.min(3600, Math.round(+b.sec || 0))), depth = Math.max(0, Math.min(100, Math.round(+b.depth || 0)));
  await ensure(env); if (!(await upgradedTo(env, "hits.engaged"))) return none();
  // Only the page view's own row, and only upwards (a page sends this each time it is left, and again when it is closed).
  await env.DB.prepare("update hits set dur = max(dur, ?), depth = max(depth, ?) where site = ? and pv = ? and ts > ?").bind(sec, depth, site, pv, Date.now() - 2 * 864e5).run();
  return none();
}
const EV_KINDS = ["imp", "cart", "call", "whatsapp", "email", "form", "out", /* DIY Studio: how far a visitor got, and the type of website chosen */ "step", "kind"];
/** What visitors did on a page: products seen and added to the cart, taps on call / WhatsApp / email, forms, links out. */
async function recordEvents(env: Env, req: Request): Promise<Response> {
  if (BOT.test(req.headers.get("User-Agent") || "")) return none();
  let b: any = {}; try { b = JSON.parse(await req.text()); } catch { return none(); }
  const pv = pvOk(b.pv), list = Array.isArray(b.ev) ? b.ev.slice(0, 30) : [];
  if (!pv || !list.length) return none();
  await ensure(env); const site = await anTarget(env, b); if (!site) return none();
  if (await anIgnored(env, req, site)) return none();
  const now = Date.now(), day = dayOf(now), vh = await visitorHash(env, req, site, day);
  const rows = list.map((e: any) => ({ k: String(e?.k || ""), key: aclip(e?.key, 120) })).filter((e: any) => EV_KINDS.includes(e.k));
  if (rows.length) await env.DB.batch(rows.map((e: any) => env.DB.prepare("insert into events (site, day, ts, kind, key, vh, pv) values (?, ?, ?, ?, ?, ?, ?)").bind(site, day, now, e.k, e.key, vh, pv)));
  return none();
}
/** A money amount as the site wrote it ("₹1,480.00", "1480") as a number. */
const moneyOf = (v: unknown) => { const n = parseFloat(String(v ?? "").replace(/[^\d.]/g, "")); return Number.isFinite(n) ? n : 0; };
/** A site's numbers for a period: the last `days` days, or from..to (YYYY-MM-DD, inclusive), with the same length before
 *  it to compare. `q` runs one query: this database's own, or (through /cfx/db) a site database on another Cloudflare account.
 *  tz: the reader's offset from UTC in minutes, for the hour of the day. top: how many rows each list has (up to 100). */
async function siteStats(q: (sql: string, args: unknown[]) => Promise<any[]>, site: string, o: { days?: number; from?: string; to?: string; tz?: number; top?: number }) {
  const now = Date.now(), D = /^\d{4}-\d{2}-\d{2}$/;
  let from: string, to: string;
  if (o.from && o.to && D.test(o.from) && D.test(o.to) && o.from <= o.to) { from = o.from; to = o.to; }
  else { const days = Math.max(1, Math.min(366, Math.round(o.days || 30))); to = dayOf(now); from = dayOf(now - (days - 1) * 864e5); }
  const span = Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1, prevTo = dayOf(Date.parse(from) - 864e5), prevFrom = dayOf(Date.parse(from) - span * 864e5);
  const n = Math.max(5, Math.min(100, Math.round(o.top || 15))), tz = Math.max(-720, Math.min(840, Math.round(o.tz || 0)));
  const W = "from hits where site = ? and day >= ? and day <= ?", A = [site, from, to];
  const safe = async (sql: string, args: unknown[]) => { try { return await q(sql, args); } catch { return [] as any[]; } };
  const top = async (col: string, extra = "") => (await q(`select ${col} k, count(*) v, count(distinct day || vh) u ${W} ${extra} group by ${col} order by v desc limit ${n}`, A)).map((r) => ({ k: String(r.k ?? ""), v: +r.v, u: +r.u }));
  const sums = async (f: string, t: string) => (await safe(`select count(*) v, count(distinct day || vh) u, coalesce(sum(dur), 0) d, sum(case when dur > 0 then 1 else 0 end) dn, coalesce(avg(case when dur > 0 then depth end), 0) dp from hits where site = ? and day >= ? and day <= ?`, [site, f, t]))[0]
    || (await q(`select count(*) v, count(distinct day || vh) u, 0 d, 0 dn, 0 dp from hits where site = ? and day >= ? and day <= ?`, [site, f, t]))[0];
  const bounce = async (f: string, t: string) => +((await safe("select count(*) b from (select day, vh, count(*) c, max(dur) m from hits where site = ? and day >= ? and day <= ? group by day, vh) where c = 1 and m < 10", [site, f, t]))[0]?.b || 0);
  const t = await sums(from, to), p = await sums(prevFrom, prevTo);
  const [live] = await q("select count(distinct vh) n from hits where site = ? and ts > ?", [site, now - 5 * 60_000]);
  const daily = (await safe(`select day, count(*) v, count(distinct vh) u, coalesce(sum(dur), 0) d ${W} group by day order by day`, A)).map((r) => ({ day: String(r.day), v: +r.v, u: +r.u, d: +r.d }));
  const pages = (await safe(`select path k, count(*) v, count(distinct day || vh) u, coalesce(avg(case when dur > 0 then dur end), 0) t, coalesce(avg(case when dur > 0 then depth end), 0) dp ${W} group by path order by v desc limit ${n}`, A)).map((r) => ({ k: String(r.k), v: +r.v, u: +r.u, t: Math.round(+r.t), dp: Math.round(+r.dp) }));
  const edge = async (dir: string) => (await safe(`select path k, count(*) v from (select path, row_number() over (partition by day, vh order by ts ${dir}) rn ${W}) where rn = 1 group by path order by v desc limit ${n}`, A)).map((r) => ({ k: String(r.k), v: +r.v, u: +r.v }));
  const hours = Array(24).fill(0), week = Array(7).fill(0);
  for (const r of await safe(`select cast(strftime('%H', ts / 1000 + ? * 60, 'unixepoch') as integer) h, cast(strftime('%w', ts / 1000 + ? * 60, 'unixepoch') as integer) w, count(*) v ${W} group by h, w`, [tz, tz, ...A])) { hours[+r.h] += +r.v; week[+r.w] += +r.v; }
  // Products: seen in lists (impressions), their own page opened (views, with the time spent there), and added to the cart.
  const P = new Map<string, { k: string; imp: number; v: number; t: number; cart: number }>(), pr = (k: string) => { let x = P.get(k); if (!x) P.set(k, (x = { k, imp: 0, v: 0, t: 0, cart: 0 })); return x; };
  for (const r of await safe("select key, kind, count(*) c from events where site = ? and day >= ? and day <= ? and kind in ('imp', 'cart') and key != '' group by key, kind", A)) { const x = pr(String(r.key)); if (r.kind === "imp") x.imp = +r.c; else x.cart = +r.c; }
  for (const r of await safe(`select substr(path, instr(path, '?p=') + 3) k, count(*) v, coalesce(avg(case when dur > 0 then dur end), 0) t ${W} and path like '%product.html?p=%' group by k`, A)) { let k = String(r.k); try { k = decodeURIComponent(k); } catch { /* as written */ } const x = pr(k); x.v += +r.v; x.t = Math.round(+r.t); }
  const products = [...P.values()].sort((a, b) => b.v - a.v || b.imp - a.imp || b.cart - a.cart).slice(0, n);
  const actions: Record<string, number> = {}; for (const r of await safe("select kind, count(*) c from events where site = ? and day >= ? and day <= ? and kind not in ('imp', 'step', 'kind') group by kind", A)) actions[String(r.kind)] = +r.c;
  const outs = (await safe(`select key k, count(*) v from events where site = ? and day >= ? and day <= ? and kind = 'out' group by key order by v desc limit ${n}`, A)).map((r) => ({ k: String(r.k), v: +r.v, u: +r.v }));
  // Orders and enquiries the site's forms saved in the period (the shop and restaurant orders carry an order number and a total).
  let orders = 0, revenue = 0, enquiries = 0, pOrders = 0, pRevenue = 0, regs = 0, regRevenue = 0, pRegs = 0;
  for (const r of await safe("select data, created_at from enquiries where site = ? and created_at >= ? and created_at < ? and status != 'cancelled' limit 20000", [site, prevFrom, dayOf(Date.parse(to) + 864e5)])) {
    let d: any = {}; try { d = JSON.parse(r.data); } catch { /* skip */ }
    const cur = String(r.created_at) >= from;
    if (d?.order_no) { if (cur) { orders++; revenue += moneyOf(d.total); } else { pOrders++; pRevenue += moneyOf(d.total); } }
    else if (d?.reg_no) { if (cur) { regs++; regRevenue += moneyOf(d.total); } else pRegs++; } // an event's registrations
    else if (cur) enquiries++;
  }
  return { days: span, from, to, views: +t?.v || 0, visitors: +t?.u || 0, prevViews: +p?.v || 0, prevVisitors: +p?.u || 0, live: +live?.n || 0,
    time: +t?.d || 0, timed: +t?.dn || 0, prevTime: +p?.d || 0, depth: Math.round(+t?.dp || 0), bounces: await bounce(from, to), prevBounces: await bounce(prevFrom, prevTo),
    orders, revenue: Math.round(revenue), enquiries, regs, regRevenue: Math.round(regRevenue), prevRegs: pRegs, prevOrders: pOrders, prevRevenue: Math.round(pRevenue), daily, hours, week,
    pages, entries: await edge("asc"), exits: await edge("desc"), refs: await top("ref", "and ref != ''"), sources: await top("src", "and src != ''"), devices: await top("dev"), countries: await top("cc", "and cc != ''"),
    products, actions, outs };
}
/** The "DIY Studio" page's own numbers for the period siteStats chose: visitors at each step (each counted once a
 *  day), the types of website they chose, and the requests and saved previews it brought (with the period before). */
async function diyStats(q: (sql: string, args: unknown[]) => Promise<any[]>, sid: string, st: { from: string; to: string; days: number }) {
  const safe = async (sql: string, args: unknown[]) => { try { return await q(sql, args); } catch { return [] as any[]; } };
  const key = "diy:" + sid, A = [key, st.from, st.to], end = dayOf(Date.parse(st.to) + 864e5), prevFrom = dayOf(Date.parse(st.from) - st.days * 864e5);
  const steps: Record<string, number> = {};
  for (const r of await safe("select key, count(distinct day || vh) u from events where site = ? and day >= ? and day <= ? and kind = 'step' group by key", A)) steps[String(r.key)] = +r.u;
  const kinds = (await safe("select key k, count(distinct day || vh) u from events where site = ? and day >= ? and day <= ? and kind = 'kind' and key != '' group by key order by u desc limit 20", A)).map((r) => ({ k: String(r.k), v: +r.u, u: +r.u }));
  const [rq] = await safe("select sum(case when created_at >= ? then 1 else 0 end) c, sum(case when created_at < ? then 1 else 0 end) p from design_queries where studio = ? and created_at >= ? and created_at < ?", [st.from, st.from, sid, prevFrom, end]);
  const reqKinds = (await safe("select kind k, count(*) v from design_queries where studio = ? and created_at >= ? and created_at < ? group by kind order by v desc", [sid, st.from, end])).map((r) => ({ k: String(r.k || "other"), v: +r.v, u: +r.v }));
  const [dr] = await safe("select count(*) c from design_drafts where studio = ? and created_at >= ? and created_at < ?", [sid, st.from, end]);
  const requests = +rq?.c || 0;
  return { enquiries: requests, diy: { steps, kinds, requests, prevRequests: +rq?.p || 0, reqKinds, drafts: +dr?.c || 0 } };
}
/** The Studio's Resend: ONE key and sender for everything (Settings → Project defaults → Studio → Email (Resend)), kept
 *  encrypted in the Studio's main database as the "mail" setting of pd:studio:<studio>. Everything sends with it unless a
 *  site (or a website type) chose Custom: the Studio's own emails, DIY, sign-in codes, and every site's emails.
 *  A database on another Cloudflare account of the same owner has no such setting: the Studio's database gives it the
 *  same key and sender as the STUDIO_MAIL secret (see pushStudioMail), and it sends with that.
 *  Earlier builds kept it per website type (pd:<type>:…) or as the Worker's own RESEND_API_KEY and MAIL_FROM: the first
 *  read moves that into the one setting, so nothing has to be typed again. Read once a minute, and again after a save. */
let pdMail: { at: number; v: { key: string; from: string } | null } = { at: 0, v: null };
const STUDIO_MAIL_SRC = "the Studio's Resend (Settings → Project defaults → Studio → Email (Resend))";
async function studioMailRead(env: Env): Promise<{ key: string; from: string } | null> {
  const ok = (m: any) => (m?.key && m.from ? { key: String(m.key), from: String(m.from) } : null);
  const D = (env as any).RAW || env.DB;
  const one: any = await D.prepare("select scope from settings where scope like 'pd:studio:studio:%' and name = 'mail' order by updated_at desc limit 1").first().catch(() => null);
  if (one?.scope) return ok(await getOwnSetting(env, String(one.scope), "mail"));
  // Moved over once from where earlier builds kept it: the database's own key and sender when that is what it sent
  // with, else the one kept under a website type.
  const adoptOwn = async () => {
    if (!env.RESEND_API_KEY || !env.MAIL_FROM || (env as any).STUDIO_MAIL) return null;
    const st: any = await D.prepare("select scope from files where path = 'studio.json' and scope like 'studio:%' order by scope limit 1").first().catch(() => null);
    if (!st?.scope) return null;
    const v = { key: String(env.RESEND_API_KEY), from: String(env.MAIL_FROM) }; await putSetting(env, "pd:studio:" + st.scope, "mail", { on: true, ...v }); return v;
  };
  if (env.MAIL_PD !== "1") { const v = await adoptOwn(); if (v) return v; }
  const rows = ((await D.prepare("select scope from settings where scope like 'pd:%:studio:%' and name = 'mail' order by updated_at desc").all().catch(() => null))?.results || []) as any[];
  for (const r of rows) {
    const m = await getOwnSetting(env, String(r.scope), "mail"), v = m?.on ? ok(m) : null; if (!v) continue;
    const central = "pd:studio:" + String(r.scope).split(":").slice(2).join(":");
    await putSetting(env, central, "mail", { on: true, key: v.key, from: v.from });
    // the same key and sender kept per website type is the Studio's own, not a Custom one: one copy is enough
    for (const x of rows) { const y = await getOwnSetting(env, String(x.scope), "mail"); if (y && String(y.key) === v.key && String(y.from) === v.from) await putSetting(env, String(x.scope), "mail", null); }
    return v;
  }
  return adoptOwn();
}
async function withStudioMail(env: Env): Promise<Env> {
  if (Date.now() - pdMail.at > 60000) {
    pdMail = { at: Date.now(), v: null };
    try { pdMail.v = await studioMailRead(env); } catch { /* no settings yet */ }
  }
  if (pdMail.v) return { ...env, RESEND_API_KEY: pdMail.v.key, MAIL_FROM: pdMail.v.from, MAIL_SRC: STUDIO_MAIL_SRC, MAIL_STUDIO: "central" } as Env;
  // On another account: the Studio's key and sender, given to this database by the Studio's own.
  try { const m = JSON.parse(String((env as any).STUDIO_MAIL || "null")); if (m?.key && m.from) return { ...env, RESEND_API_KEY: String(m.key), MAIL_FROM: String(m.from), MAIL_SRC: STUDIO_MAIL_SRC + ", shared with this Cloudflare account by the Studio's database", MAIL_STUDIO: "shared" } as Env; } catch { /* not ours */ }
  return env;
}
/** The Studio's Resend given to the database Workers on the owner's other Cloudflare accounts (those whose tokens this
 *  database keeps), as their STUDIO_MAIL secret: sites there send with it with nothing typed again. `only`: one account. */
const pushedMail = new Map<string, { text: string; at: number }>();
async function pushStudioMail(env: Env, only?: string): Promise<{ shared: string[]; failed: string[] }> {
  const out = { shared: [] as string[], failed: [] as string[] };
  const m = (await withStudioMail(env)) as any; if (m.MAIL_STUDIO !== "central") return out;
  const text = JSON.stringify({ key: m.RESEND_API_KEY, from: m.MAIL_FROM });
  for (const a of otherAccounts(env)) {
    if (a.id === env.CF_ACCOUNT || (only && a.id !== only)) continue;
    const tok = otherToken(env, a.id); if (!tok) continue;
    // given a moment ago (several sites of one account ask in a row): not written again
    const was = pushedMail.get(a.id); if (was && was.text === text && Date.now() - was.at < 600000) { out.shared.push(a.name || a.id); continue; }
    try {
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${a.id}/workers/scripts/${CFDB_WORKER_NAME}/secrets`, { method: "PUT", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify({ name: "STUDIO_MAIL", text, type: "secret_text" }) });
      if (r.status === 404) continue; // no database on that account
      const j: any = await r.json().catch(() => null);
      if (!r.ok || !j?.success) throw new Error(String(j?.errors?.[0]?.message || r.status));
      pushedMail.set(a.id, { text, at: Date.now() }); out.shared.push(a.name || a.id);
    } catch { out.failed.push(a.name || a.id); }
  }
  return out;
}
/** What a browser may see of a setting: everything but the secrets (those only say whether one is saved). */
function maskSetting(name: string, v: any) {
  const S = SETTINGS[name], o: any = {}; if (!v) return null;
  for (const k of S.text) o[k] = String(v[k] ?? ""); for (const k of S.flags) o[k] = !!v[k]; for (const k of S.secret) o[k] = !!v[k];
  return o;
}
/** The newest saved setting of a kind in this database (the Studio's own AI API serves every site on it). */
async function anySetting(env: Env, name: string): Promise<any | null> {
  await ensure(env);
  const r: any = await env.DB.prepare("select scope from settings where name = ? order by updated_at desc limit 1").bind(name).first();
  return r ? getSetting(env, r.scope, name) : null;
}

/** An OpenAI-compatible chat API in the place of Workers AI: same call, same answer shape. */
function customAI(c: any) {
  const base = String(c.base || "").trim().replace(/\/+$/, "").replace(/\/chat\/completions$/, "");
  return {
    run: async (_model: string, o: any) => {
      if (!o?.messages) return { response: "" };
      const vision = o.messages.some((m: any) => Array.isArray(m.content));
      const send = (fmt: boolean) => fetch(base + "/chat/completions", { signal: AbortSignal.timeout(40000), method: "POST", headers: { Authorization: "Bearer " + c.key, "Content-Type": "application/json" },
        body: JSON.stringify({ model: (vision && c.vision) || c.model, messages: o.messages, ...(o.max_tokens ? { max_tokens: Math.min(o.max_tokens, 8000) } : {}), ...(o.temperature != null ? { temperature: o.temperature } : {}), ...(fmt && o.response_format ? { response_format: o.response_format } : {}) }) });
      let r: Response; try { r = await send(true); } catch (e: any) { throw new Error(e?.name === "TimeoutError" || e?.name === "AbortError" ? "Your AI API took too long to answer (40 s). Check the model name, or try a faster model." : String(e?.message || e)); }
      // Not every API knows the JSON switch: asked again without it (the prompts already ask for JSON).
      if (r.status === 400 && o.response_format) r = await send(false);
      if (!r.ok) { const t = (await r.text()).replace(/\s+/g, " ").slice(0, 240); throw new Error(r.status === 401 || r.status === 403 ? `Your AI API refused the key (${r.status}). Check it under Settings → AI.` : r.status === 429 ? "Your AI API says its limit is reached (429)." : `Your AI API answered ${r.status}: ${t}`); }
      const j: any = await r.json().catch(() => null), m = j?.choices?.[0]?.message?.content;
      return { response: typeof m === "string" ? m : Array.isArray(m) ? m.map((x: any) => x?.text || "").join("") : "" };
    },
  };
}

/* ---- WhatsApp (Meta's WhatsApp Business Cloud API). Messages a business starts must use templates it has had approved. ---- */
const waNum = (v: unknown, cc = "91") => { let d = String(v ?? "").replace(/\D/g, ""); if (d.length === 10) d = (String(cc || "91").replace(/\D/g, "") || "91") + d; return d.length >= 11 && d.length <= 15 ? d : ""; };
/** A template's variable can't hold line breaks, tabs or long runs of spaces. */
const waText = (s: unknown, n = 300) => String(s ?? "").replace(/[\r\n\t]+/g, " ").replace(/ {4,}/g, "   ").trim().slice(0, n) || "-";
async function waSend(c: any, to: string, tpl: string, params: string[], otp?: string) {
  const comps: any[] = [{ type: "body", parameters: params.map((t) => ({ type: "text", text: waText(t) })) }];
  // An authentication template carries the code in its copy-code button as well.
  if (otp) comps.push({ type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: otp }] });
  const r = await fetch(`https://graph.facebook.com/v23.0/${encodeURIComponent(String(c.phoneId).trim())}/messages`, { method: "POST", headers: { Authorization: "Bearer " + c.token, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "template", template: { name: String(tpl).trim(), language: { code: String(c.lang || "en").trim() || "en" }, components: comps } }) });
  if (!r.ok) throw new Error(`WhatsApp didn't accept the message (${r.status}): ` + (await r.text()).replace(/\s+/g, " ").slice(0, 200));
}
/* Setting WhatsApp up from the token alone: Meta is asked which WhatsApp account, numbers and templates the token can use. */
const GRAPH = "https://graph.facebook.com/v23.0";
async function graph(token: string, path: string, init?: { method?: string; body?: any }): Promise<any> {
  const r = await fetch(GRAPH + path, { method: init?.method || "GET", headers: { Authorization: "Bearer " + token, ...(init?.body ? { "Content-Type": "application/json" } : {}) }, ...(init?.body ? { body: JSON.stringify(init.body) } : {}) });
  const j: any = await r.json().catch(() => null);
  if (!r.ok) { const e: any = new Error(String(j?.error?.error_user_msg || j?.error?.message || `Meta answered ${r.status}.`).slice(0, 300)); e.status = r.status; e.code = j?.error?.code; throw e; }
  return j;
}
/** The WhatsApp accounts a token reaches, each with its numbers and templates. `hint`: an ID typed by the owner.
    Meta lists the token's targets without saying what each is, so every ID is tried as a WhatsApp account, then as a
    business that owns WhatsApp accounts, then as a single phone number. */
async function waFind(token: string, hint = ""): Promise<{ wabas: any[]; why?: string }> {
  const ids = new Set<string>(); let why = "", refused = false, said = "", scopes: string[] | null = null;
  let raw = "", named = 0, firms = 0;
  const note = (e: any) => { const m = String(e?.message || "").trim(); if (m) raw = m; if (m && !/^Meta answered 404|nonexisting field|Unsupported get request|does not exist/i.test(m)) said = m; };
  if (/^\d{6,20}$/.test(hint)) ids.add(hint);
  try { const d = await graph(token, "/debug_token?input_token=" + encodeURIComponent(token)); for (const g of d?.data?.granular_scopes || []) if (/^(whatsapp_business_(management|messaging)|business_management)$/.test(g?.scope)) for (const t of g.target_ids || []) ids.add(String(t)); if (Array.isArray(d?.data?.scopes)) scopes = d.data.scopes.map(String); if (d?.data?.is_valid === false) why = "Meta says this token isn't valid (it may have expired)."; }
  catch (e: any) { if (e?.status === 401 || e?.code === 190) { refused = true; why = "Meta refused the token. Check that you copied all of it and that it hasn't expired."; } }
  named = ids.size - (/^\d{6,20}$/.test(hint) ? 1 : 0);
  const wabas: any[] = [], seen = new Set<string>();
  const account = async (id: string): Promise<boolean> => {
    if (seen.has(id)) return true;
    const ph = await graph(token, `/${id}/phone_numbers?fields=id,display_phone_number,verified_name&limit=20`).catch((e) => { note(e); throw e; }), tp = await graph(token, `/${id}/message_templates?fields=name,status,category,language&limit=200`).catch(() => ({ data: [] }));
    seen.add(id);
    wabas.push({ id, phones: (ph?.data || []).map((x: any) => ({ id: String(x.id), number: String(x.display_phone_number || ""), name: String(x.verified_name || "") })), templates: (tp?.data || []).map((x: any) => ({ name: String(x.name), status: String(x.status || ""), category: String(x.category || ""), language: String(x.language || "") })) });
    return true;
  };
  const lone: any[] = [];
  // A token that names no assets (some are made for "all assets"): ask which businesses it belongs to, and look there.
  if (!ids.size && !refused) { const b = await graph(token, "/me/businesses?fields=id&limit=10").catch((e) => { note(e); return null; }); for (const x of b?.data || []) if (x?.id) { ids.add(String(x.id)); firms++; } }
  for (const id of refused ? [] : [...ids].slice(0, 8)) {
    if (await account(id).catch(() => false)) continue;
    // Not a WhatsApp account: a business portfolio that owns some?
    let got = false;
    for (const edge of ["owned_whatsapp_business_accounts", "client_whatsapp_business_accounts"]) {
      const r = await graph(token, `/${id}/${edge}?fields=id&limit=5`).catch(() => null);
      for (const w of r?.data || []) if (await account(String(w.id)).catch(() => false)) got = true;
    }
    if (got) continue;
    // Or one phone number's own ID.
    const one = await graph(token, `/${id}?fields=id,display_phone_number,verified_name`).catch(() => null);
    if (one?.display_phone_number) lone.push({ id: String(one.id || id), number: String(one.display_phone_number), name: String(one.verified_name || "") });
  }
  // Only a number was found: enough to send from; its templates can't be listed without the account's ID.
  if (!wabas.length && lone.length) wabas.push({ id: "", phones: lone, templates: [] });
  // Say what is actually missing, when Meta told us.
  if (!wabas.length && !why && scopes) { const need = ["whatsapp_business_management", "whatsapp_business_messaging"].filter((x) => !scopes!.includes(x)); if (need.length) why = `This token was made without the permission${need.length > 1 ? "s" : ""} ${need.join(" and ")}. In Business settings → System users, press Generate new token, tick whatsapp_business_management and whatsapp_business_messaging in the list of permissions, and paste the new token here.`; }
  if (!wabas.length && !why && hint && /^\d{6,20}$/.test(hint)) why = `Meta would not open ${hint} with this token${said || raw ? `: “${(said || raw).slice(0, 220)}”` : ""}. That usually means the number pasted is not the WhatsApp Business Account ID, or the token was made without whatsapp_business_management. On the app's WhatsApp → API Setup page (Step 1. Try it out), copy the “WhatsApp Business Account ID”, or paste the “Phone number ID” shown beside it instead: either one works here.`;
  else if (!wabas.length && !why && hint) why = "The ID pasted should be digits only: the WhatsApp Business Account ID, or the Phone number ID, from the app's WhatsApp → API Setup page.";
  // What was looked at, so the next step is clear.
  const tail = !wabas.length && !why ? ` (Looked at: ${named} asset${named === 1 ? "" : "s"} named by the token, ${firms} business${firms === 1 ? "" : "es"} it belongs to.${said ? ` Meta said: “${said.slice(0, 200)}”.` : ""})` : "";
  return { wabas, ...(wabas.length ? {} : { why: why || "The token works, but Meta didn't show a WhatsApp account for it. Give the system user Full control of your WhatsApp account (Business settings → System users → Assign assets → WhatsApp accounts), generate a new token, and press Connect again. Or paste the WhatsApp Business Account ID, or the Phone number ID, below (both are on the app's WhatsApp → API Setup page)." + tail }) };
}
const WA_TPL: Record<string, (lang: string) => any> = {
  otp: (language) => ({ name: "signin_code", language, category: "authentication", components: [{ type: "body", add_security_recommendation: true }, { type: "footer", code_expiration_minutes: 10 }, { type: "buttons", buttons: [{ type: "otp", otp_type: "copy_code" }] }] }),
  order: (language) => ({ name: "order_alert", language, category: "utility", components: [{ type: "body", text: "New order {{1}} from {{2}}. To pay {{3}}. {{4}}", example: { body_text: [["ORD-1118-1234", "Asha Rao", "Rs 376", "Delivery, today 7:30 pm"]] } }] }),
  enquiry: (language) => ({ name: "enquiry_alert", language, category: "utility", components: [{ type: "body", text: "New enquiry from {{1}} ({{2}}): {{3}}", example: { body_text: [["Asha Rao", "9876543210", "Do you take group bookings on Sunday?"]] } }] }),
};
const waReady = (c: any) => !!(c && c.on && c.token && String(c.phoneId || "").trim());
/** "name@site.com = +91 98…" lines: the WhatsApp number of each person who signs in. */
/* ---- SMS: a code sent as a text message through the owner's own MSG91 (India, DLT templates) or Twilio account. */
const smsReady = (z: any) => !!(z && z.on && z.key && (z.provider === "twilio" ? String(z.sid || "").trim() && String(z.from || "").trim() : z.provider === "mcentral" ? String(z.sid || "").trim() : String(z.tpl || "").trim()));
/** Message Central (VerifyNow) makes and checks its own codes, so it can't carry a code this database made (sign-in codes). */
const smsOwnCode = (z: any) => z?.provider !== "mcentral";
const MC = "https://cpaas.messagecentral.com";
async function mcToken(z: any): Promise<string> {
  const q = new URLSearchParams({ customerId: String(z.sid).trim(), key: btoa(String(z.key)), scope: "NEW" }); if (String(z.email || "").trim()) { q.set("email", String(z.email).trim()); q.set("country", "IN"); }
  const r = await fetch(`${MC}/auth/v1/authentication/token?${q}`, { headers: { accept: "*/*" } }); let j: any = null; try { j = await r.json(); } catch { /* not JSON */ }
  if (!r.ok || !j?.token) throw new Error(`Message Central didn't accept the sign-in (${r.status}). Check the Customer ID and password.`);
  return String(j.token);
}
/** A number as Message Central wants it: the country code and the rest apart. */
const mcParts = (z: any, to: string) => { const cc = String(z.cc || "91").replace(/\D/g, "") || "91"; return to.startsWith(cc) ? { countryCode: cc, mobileNumber: to.slice(cc.length) } : { countryCode: cc, mobileNumber: to }; };
/** Message Central checks the code a customer typed against the one it sent. */
async function mcCheck(z: any, to: string, ref: string, code: string): Promise<boolean> {
  const q = new URLSearchParams({ ...mcParts(z, to), verificationId: ref, customerId: String(z.sid).trim(), code });
  const r = await fetch(`${MC}/verification/v3/validateOtp?${q}`, { headers: { accept: "*/*", authToken: await mcToken(z) } }); let j: any = null; try { j = await r.json(); } catch { /* not JSON */ }
  return r.ok && j?.data?.verificationStatus === "VERIFICATION_COMPLETED";
}
/** Sends a code by SMS. Gives back a reference when the SMS company made the code itself (it is then checked with them). */
async function smsSend(z: any, to: string, code: string, brand: string): Promise<string | void> {
  if (z.provider === "mcentral") {
    const q = new URLSearchParams({ ...mcParts(z, to), customerId: String(z.sid).trim(), flowType: "SMS", otpLength: "6" }); // (its own default is 4 digits)
    const r = await fetch(`${MC}/verification/v3/send?${q}`, { method: "POST", headers: { accept: "*/*", authToken: await mcToken(z) } }); let j: any = null; try { j = await r.json(); } catch { /* not JSON */ }
    const ref = String(j?.data?.verificationId ?? ""); if (!r.ok || !ref) throw new Error(`Message Central didn't send the code (${r.status})${j?.message ? ": " + String(j.message).slice(0, 200) : ""}`);
    return ref;
  }
  if (z.provider === "sent") {
    // Sent (sent.dm): a template with the code in its variable; on SMS, or on whichever channel Sent picks.
    const v = String(z.varName || "code").trim() || "code", chan = ["sms", "whatsapp", "rcs", "sent"].includes(z.chan) ? z.chan : "sms";
    const r = await fetch("https://api.sent.dm/v3/messages", { method: "POST", headers: { "x-api-key": z.key, "Content-Type": "application/json" }, body: JSON.stringify({ to: ["+" + to], template: { id: String(z.tpl).trim(), parameters: { [v]: code } }, channel: [chan] }) });
    let j: any = null; try { j = await r.json(); } catch { /* not JSON */ }
    if (!r.ok || j?.success === false) throw new Error(`Sent didn't accept the message (${r.status})${j?.error?.message ? ": " + String(j.error.message).slice(0, 200) : ""}`);
    return;
  }
  if (z.provider === "twilio") {
    const body = (String(z.text || "").trim() || "{code} is your verification code for {site}.").replace(/\{code\}/g, code).replace(/\{site\}/g, brand).slice(0, 300), from = String(z.from).trim();
    const f = new URLSearchParams({ To: "+" + to, Body: body }); f.set(/^MG[0-9a-f]{32}$/i.test(from) ? "MessagingServiceSid" : "From", from);
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(String(z.sid).trim())}/Messages.json`, { method: "POST", headers: { Authorization: "Basic " + btoa(String(z.sid).trim() + ":" + z.key), "Content-Type": "application/x-www-form-urlencoded" }, body: f.toString() });
    if (!r.ok) { let m = ""; try { m = String(((await r.json()) as any)?.message || ""); } catch { /* not JSON */ } throw new Error(`Twilio didn't accept the message (${r.status})${m ? ": " + m.slice(0, 200) : ""}`); }
    return;
  }
  // MSG91 "flow": the template approved on DLT, with the code in its variable (the name is tried as typed, in capitals and in small letters).
  const v = String(z.varName || "var1").trim() || "var1", rec: any = { mobiles: to, [v]: code, [v.toUpperCase()]: code, [v.toLowerCase()]: code }, tpl = String(z.tpl).trim();
  const r = await fetch("https://control.msg91.com/api/v5/flow/", { method: "POST", headers: { authkey: z.key, "Content-Type": "application/json", accept: "application/json" }, body: JSON.stringify({ template_id: tpl, flow_id: tpl, ...(String(z.sender || "").trim() ? { sender: String(z.sender).trim() } : {}), short_url: "0", recipients: [rec] }) });
  let j: any = null; try { j = await r.json(); } catch { /* not JSON */ }
  if (!r.ok || !j || j.type !== "success") throw new Error(`MSG91 didn't accept the message (${r.status})${j?.message ? ": " + String(j.message).slice(0, 200) : ""}`);
}
/** What the Studio lets a site use for codes (content.cms.msg): sign-in codes besides email, and checkout codes. Unset: everything. */
function msgPolicy(c: any): { login: { wa: boolean; sms: boolean }; checkout: { wa: boolean; sms: boolean } } {
  const m = c?.cms?.msg || {}, of = (v: unknown) => ({ wa: v == null || v === "" || v === "wa" || v === "both", sms: v == null || v === "" || v === "sms" || v === "both" });
  return { login: of(m.login), checkout: of(m.checkout) };
}
/** How a site can send a checkout code just now: WhatsApp, SMS or both, and whether every customer has to verify. */
async function codeWays(env: Env, site: string, c?: any) {
  const [w, z, sc] = await Promise.all([getSetting(env, "site:" + site, "wa").catch(() => null), getSetting(env, "site:" + site, "sms").catch(() => null), c === undefined ? siteContent(env, site).catch(() => null) : c]), pol = msgPolicy(sc).checkout;
  const wa = pol.wa && waReady(w) && !!String(w.tplOtp || "").trim(), sms = pol.sms && smsReady(z);
  // every customer verifies: asked for in the WhatsApp or SMS card, or by the site's own switch (Checkout → Contact details)
  const asked = !!(isRest(sc) ? sc?.ordering?.verifyPhone : sc?.checkout?.verifyPhone);
  return { w, z, wa, sms, any: wa || sms, need: (wa && !!w.orderOtp) || (sms && !!z.orderOtp) || ((wa || sms) && asked), cc: String(w?.cc || z?.cc || "91") };
}
const waPhoneOf = (lines: unknown, email: string) => { for (const l of String(lines || "").split(/\n/)) { const i = l.indexOf("="); if (i > 0 && l.slice(0, i).trim().toLowerCase() === email) return l.slice(i + 1).trim(); } return ""; };
/** Tells the owner on WhatsApp about a new order or enquiry, when they switched that on. Says what happened. */
async function waAlert(env: Env, site: string, data: Record<string, string>): Promise<string> {
  const c = await getSetting(env, "site:" + site, "wa"); if (!waReady(c)) return "";
  const order = !!data.order_no, tpl = String((order ? c.orderAlert && c.tplOrder : c.enquiryAlert && c.tplEnquiry) || "").trim(); if (!tpl) return "";
  const to = [...new Set(String(c.to || "").split(/[,;\n]+/).map((x) => waNum(x, c.cc)).filter(Boolean))].slice(0, 3); if (!to.length) return "Not sent on WhatsApp: no number to send to.";
  const since = new Date(Date.now() - 3600_000).toISOString(), n: any = await env.DB.prepare("select count(*) n from enquiries where site = ? and created_at > ?").bind(site, since).first();
  if ((n?.n || 0) > 60) return "Not sent on WhatsApp: more than 60 in an hour, so messages are paused.";
  const params = order ? [data.order_no, data.name || "-", data.total || "-", [data.mode, data.when].filter(Boolean).join(", ") || "-"] : [data.name || "-", data.phone || data.email || "-", data.message || [data.type, data.date, data.time, data.guests && data.guests + " guests"].filter(Boolean).join(", ") || "-"];
  try { for (const t of to) await waSend(c, t, tpl, params); return "Sent on WhatsApp."; } catch (e: any) { return "Not sent on WhatsApp: " + String(e?.message || e).slice(0, 240); }
}

/* ---- Razorpay for a restaurant's Order now page: the amount is worked out here from the site's own menu, never taken from the browser. ---- */
const rslug = (s: unknown) => String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "item";
const rnum = (p: unknown) => { const n = parseFloat(String(p ?? "").replace(/[^\d.]/g, "")); return isFinite(n) ? n : NaN; };
/** The bill of a restaurant order, by the same rules as the site's Order now page (assets/order.js). */
/** Points (content.loyalty): earned on every order, spent at checkout by a guest whose mobile number is verified. */
export const loyOf = (c: any) => { const L = c?.loyalty || {}; return { on: !!L.on, earn: Math.max(0, +L.earn || 0), worth: Math.max(0, +L.worth || 0), min: Math.max(0, Math.floor(+L.min || 0)), maxPct: Math.max(0, Math.min(100, L.maxPct == null || L.maxPct === "" ? 50 : +L.maxPct || 0)) }; };
/** Points a bill may be paid with: what the guest asked for, no more than they have, than the site's limit of the
 *  bill, or than the bill itself. `bal` comes from this database only (never from the page). */
export function pointsFor(c: any, want: unknown, bal: number, amount: number): { points: number; off: number } {
  const L = loyOf(c), ask = Math.min(Math.floor(+(want as any) || 0), Math.floor(bal || 0));
  if (!L.on || !(L.worth > 0) || ask <= 0 || ask < L.min || !(amount > 0)) return { points: 0, off: 0 };
  const points = Math.max(0, Math.min(ask, Math.floor((amount * L.maxPct) / 100 / L.worth)));
  return { points, off: Math.round(points * L.worth * 100) / 100 };
}
export function restBill(c: any, q: any): { total: number; points?: number; pointsOff?: number; net?: number; parts?: { sub: number; disc: number; pack: number; del: number; tax: number; pct: number; tip: number; incl: boolean }; units?: number[] } | { error: string } {
  const o = c?.ordering || {}; if (!o.on) return { error: "Online ordering is switched off." };
  const mode = String(q?.mode || ""), modes = o.modes || {}; if (!["delivery", "pickup", "dinein"].includes(mode) || !modes[mode]) return { error: "That way of ordering isn't offered." };
  const dishes = new Map<string, any>();
  for (const k of c?.food?.categories || []) { if (!k || !String(k.name || "").trim()) continue; for (const d of k.items || []) if (d && String(d.name || "").trim() && !d.noOrder && !d.soldOut) dishes.set(rslug(k.name) + "/" + rslug(d.name), d); }
  let sub = 0; const units: number[] = []; const lines = Array.isArray(q?.items) ? q.items.slice(0, 60) : []; if (!lines.length) return { error: "The cart is empty." };
  for (const l of lines) {
    const d = dishes.get(String(l?.id || "")); if (!d) return { error: "A dish in the cart is no longer on the menu. Refresh the page." };
    const V = rchoices(d), qty = Math.max(1, Math.min(50, Math.floor(+l.qty || 0)));
    let unit = V.length ? Number((V.find((v) => v.label === String(l.variant)) || { price: NaN }).price) : rnum(d.price);
    if (isNaN(unit)) return { error: "A dish in the cart changed. Refresh the page." };
    const opts = new Map<string, number>(); for (const g of d.addons || []) for (const s of (g && g.options) || []) { const t = String(s || ""), i = t.lastIndexOf("="), label = (i > 0 ? t.slice(0, i) : t).trim(), pr = i > 0 ? rnum(t.slice(i + 1)) : 0; if (label) opts.set(label, isNaN(pr) ? 0 : pr); }
    for (const a of Array.isArray(l.addons) ? l.addons.slice(0, 20) : []) { if (!opts.has(String(a))) return { error: "An extra in the cart changed. Refresh the page." }; unit += opts.get(String(a))!; }
    sub += unit * qty; units.push(Math.round(unit * 100) / 100);
  }
  const cp = (o.coupons || []).find((x: any) => x && x.on !== false && +x.value > 0 && String(x.code || "").trim().toUpperCase() === String(q.coupon || "").trim().toUpperCase() && String(q.coupon || "").trim());
  let disc = 0; if (cp && sub >= (+cp.min || 0)) disc = Math.min(sub, cp.kind === "flat" ? +cp.value : Math.min((sub * +cp.value) / 100, +cp.max > 0 ? +cp.max : Infinity));
  disc = Math.round(disc * 100) / 100;
  const pack = mode === "dinein" ? 0 : Math.max(0, +o.packing || 0);
  let fee: number | null = null, okArea = true;
  if (mode === "delivery") {
    const L = String(o.areas || "").split(/\n/).map((x) => x.trim()).filter(Boolean);
    if (L.length) { okArea = false; const pin = String(q.pin || "").replace(/\D/g, ""), area = String(q.area || "").trim().toLowerCase();
      for (const l of L) { const i = l.lastIndexOf("="), key = (i > 0 ? l.slice(0, i) : l).trim().toLowerCase(), f = i > 0 ? rnum(l.slice(i + 1)) : NaN; if (!key) continue; if (/^\d{4,}$/.test(key) ? key === pin : !!area && (area.includes(key) || key.includes(area))) { okArea = true; fee = isNaN(f) ? null : f; break; } } }
  }
  if (!okArea) return { error: "We don't deliver to that address." };
  const free = +o.freeAbove > 0 && sub - disc >= +o.freeAbove, del = mode !== "delivery" ? 0 : free ? 0 : Math.max(0, fee != null ? fee : +o.deliveryFee || 0);
  // points the guest spends (q._bal: their balance, set by this database after their number is verified)
  const pt = pointsFor(c, q.points, +q._bal || 0, sub - disc);
  const base = sub - disc - pt.off + pack, pct = Math.max(0, +o.taxPercent || 0), tax = o.taxIncluded || !pct ? 0 : Math.round(base * pct) / 100;
  const tip = o.tips !== false && mode !== "pickup" ? Math.max(0, Math.min(5000, +q.tip || 0)) : 0;
  const raw = base + tax + del + tip, total = o.roundOff === false ? Math.round(raw * 100) / 100 : Math.round(raw);
  if (mode !== "dinein" && sub < Math.max(0, +o.minOrder || 0)) return { error: "The order is below the minimum." };
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return { total, points: pt.points, pointsOff: pt.off, net: Math.round((sub - disc - pt.off) * 100) / 100, units, parts: { sub: r2(sub), disc: r2(disc + pt.off), pack: r2(pack), del: r2(del), tax: r2(tax), pct, tip: r2(tip), incl: !!o.taxIncluded } };
}

/* ---- Petpooja: an order placed on the site is handed to the restaurant's Petpooja, which then reports its status. ---- */
const POS_URL = "https://pponlineordercb.petpooja.com/save_order";
const posReady = (z: any) => !!(z && z.on && z.secret && z.token && z.appKey && z.restId);
/** The cart as Petpooja items. Every dish (or the chosen size) needs the item's ID from Petpooja; without one the order can't be sent. */
export function posItems(c: any, q: any): { items: any[]; sub: number } | { error: string } {
  const dishes = new Map<string, any>();
  for (const k of c?.food?.categories || []) { if (!k || !String(k.name || "").trim()) continue; for (const d of k.items || []) if (d && String(d.name || "").trim()) dishes.set(rslug(k.name) + "/" + rslug(d.name), d); }
  const items: any[] = []; let sub = 0;
  for (const l of Array.isArray(q?.items) ? q.items.slice(0, 60) : []) {
    const d = dishes.get(String(l?.id || "")); if (!d) return { error: "a dish that is no longer on the menu" };
    const V = rchoices(d), v = V.length ? V.find((x) => x.label === String(l.variant)) : null, qty = Math.max(1, Math.min(50, Math.floor(+l.qty || 0)));
    if (V.length && !v) return { error: `a size or variety of “${String(d.name).slice(0, 60)}” that is no longer on the menu` };
    const id = String(d.posId || "").trim(), vid = v ? String(v.posId || "").trim() : "";
    if (!id) return { error: `“${String(d.name).slice(0, 60)}” has no Petpooja item ID` };
    let unit = v ? rnum(v.price) : rnum(d.price); if (isNaN(unit)) return { error: "a dish whose price changed" };
    const opts = new Map<string, number>(); for (const g of d.addons || []) for (const o of (g && g.options) || []) { const t = String(o || ""), i = t.lastIndexOf("="), label = (i > 0 ? t.slice(0, i) : t).trim(), pr = i > 0 ? rnum(t.slice(i + 1)) : 0; if (label) opts.set(label, isNaN(pr) ? 0 : pr); }
    const extras = (Array.isArray(l.addons) ? l.addons.slice(0, 20) : []).map(String).filter((a: string) => opts.has(a)); for (const a of extras) unit += opts.get(a)!;
    sub += unit * qty;
    items.push({ id, name: String(d.name).slice(0, 120), gst_liability: "restaurant", item_tax: [], item_discount: "", price: unit.toFixed(2), final_price: unit.toFixed(2), quantity: String(qty), description: extras.length ? "Extras: " + extras.join(", ") : "", variation_name: v ? String(v.label) : "", variation_id: vid, AddonItem: { details: [] } });
  }
  return items.length ? { items, sub } : { error: "an empty cart" };
}
/** A guest's verified points balance: their number proved with the code sent on WhatsApp (the same proof an order
 *  needs), then looked up here. 0 when the proof is missing or stale. */
/** What an order held, in short: each thing's name, how many, and its picture (a path inside the site). Kept with the
 *  order so a signed-in customer's history can show it. */
function orderItems(c0: any, cart: any): { n: string; q: number; i: string; p?: number }[] {
  const c = shopOf(c0);
  const out: { n: string; q: number; i: string; p?: number }[] = [], lines = Array.isArray(cart?.items) ? cart.items.slice(0, 40) : [], pic = (v: any) => (typeof v?.path === "string" && !/^[a-z]+:|^\/\//i.test(v.path) ? v.path.slice(0, 200) : "");
  if (isRest(c)) {
    const dishes = new Map<string, any>(); for (const k of c?.food?.categories || []) for (const d of k?.items || []) if (d && String(d.name || "").trim()) dishes.set(rslug(k.name) + "/" + rslug(d.name), d);
    for (const l of lines) { const d = dishes.get(String(l?.id || "")); if (d) out.push({ n: (oneLine(String(d.name)) + (l.variant ? " · " + oneLine(String(l.variant)) : "")).slice(0, 90), q: Math.max(1, Math.floor(+l.qty || 1)), i: pic(d.image) }); }
  } else {
    const P = new Map<string, any>((Array.isArray(c?.products) ? c.products : []).filter((x: any) => x && x.id).map((x: any) => [String(x.id), x]));
    for (const l of lines) { const p = P.get(String(l?.id || "")); if (p) out.push({ n: (oneLine(String(p.name)) + (l.opt ? " · " + oneLine(String(l.opt)) : "")).slice(0, 90), q: Math.max(1, Math.floor(+l.qty || 1)), i: pic(Array.isArray(p.images) ? p.images[0] : null) }); }
  }
  return out;
}
/* ---- Inventory (content.inventory.on): how many of each product or dish are left, kept on this database. An item is
   counted only once the owner gives it a quantity; everything else sells without a limit. An option or size can have
   its own count ("<item>|<option>"), else it draws on the item's. Orders take from it as they are placed (an unpaid
   order that asks for more than is left is refused), a cancelled order gives it back, and every change is logged. */
const invOn = (c: any) => !!c?.inventory?.on;
/** A customer's saved items: up to 200 short ids, each once. */
const cleanFavs = (v: unknown): string[] => [...new Set((Array.isArray(v) ? v : []).map((x) => String(x || "").trim().slice(0, 140)).filter(Boolean))].slice(0, 200);
const stockKey = (id: unknown, opt?: unknown) => { const a = String(id || "").trim().slice(0, 130), b = oneLine(String(opt || "")).toLowerCase().slice(0, 60); return b ? a + "|" + b : a; };
/** Every item that can be counted on this site: [key, name], options and sizes after their item. */
function stockItems(c: any): { item: string; name: string; group: string; opt: boolean }[] {
  const out: { item: string; name: string; group: string; opt: boolean }[] = [];
  if (isRest(c)) { for (const k of c?.food?.categories || []) for (const d of k?.items || []) { if (!d || !String(d.name || "").trim()) continue; const id = rslug(k.name) + "/" + rslug(d.name), nm = oneLine(String(d.name)).slice(0, 90); out.push({ item: id, name: nm, group: oneLine(String(k.name || "")).slice(0, 60), opt: false }); for (const v of Array.isArray(d.variants) ? d.variants : []) if (v && String(v.label || "").trim()) out.push({ item: stockKey(id, v.label), name: nm + " · " + oneLine(String(v.label)).slice(0, 40), group: "", opt: true }); } }
  else { const cats = new Map<string, string>((Array.isArray(c?.categories) ? c.categories : []).map((x: any) => [String(x?.id || ""), oneLine(String(x?.name || ""))])); for (const p of Array.isArray(c?.products) ? c.products : []) { if (!p || !p.id) continue; const nm = oneLine(String(p.name || "")).slice(0, 90); out.push({ item: String(p.id), name: nm, group: cats.get(String(p.category || "")) || "", opt: false }); for (const o of [...(p.kindsOn && Array.isArray(p.kinds) ? p.kinds : []), ...(Array.isArray(p.options) ? p.options : [])]) { const l = oneLine(String(typeof o === "string" ? o : o?.label || o?.name || "")); if (l) out.push({ item: stockKey(p.id, l), name: nm + " · " + l.slice(0, 40), group: "", opt: true }); } } }
  return out.slice(0, 1500);
}
/** What a cart needs from stock: for each counted row, how many, and what to call it. */
async function stockNeed(env: Env, site: string, c: any, cart: any): Promise<{ need: Map<string, { q: number; name: string }>; rows: Map<string, { qty: number; low: number }> }> {
  await ensure(env);
  const lines = (Array.isArray(cart?.items) ? cart.items.slice(0, 40) : []).map((l: any) => ({ base: stockKey(l?.id), own: [String(l?.opt || l?.variant || ""), ...String(l?.opt || "").split(" · ")].filter((x, i, a) => x.trim() && a.indexOf(x) === i).map((x) => stockKey(l?.id, x)), q: Math.max(1, Math.min(999, Math.floor(+l?.qty || 1))) })).filter((l: any) => l.base);
  const need = new Map<string, { q: number; name: string }>(), rows = new Map<string, { qty: number; low: number }>(); if (!lines.length) return { need, rows };
  const keys = [...new Set(lines.flatMap((l: any) => [l.base, ...l.own]))] as string[];
  for (const r of ((await env.DB.prepare(`select item, qty, low from stock where site = ? and item in (${keys.map(() => "?").join(",")})`).bind(site, ...keys).all()).results || []) as any[]) rows.set(String(r.item), { qty: +r.qty || 0, low: +r.low || 0 });
  const names = new Map(stockItems(c).map((x) => [x.item, x.name]));
  // a line draws on its own option's count when that option is counted, else on the item's
  for (const l of lines) { const k = l.own.find((x: string) => rows.has(x)) || (rows.has(l.base) ? l.base : ""); if (!k) continue; const had = need.get(k); need.set(k, { q: (had?.q || 0) + l.q, name: names.get(k) || names.get(l.base) || "that item" }); }
  return { need, rows };
}
const stockSorry = (name: string, left: number) => (left > 0 ? `Sorry, only ${left} left of ${name}. Change the quantity in your cart and try again.` : `Sorry, ${name} has just sold out. Remove it from your cart to go on.`);
/** "" when everything in the cart is in stock, else what to tell the customer. */
async function stockCheck(env: Env, site: string, c: any, cart: any): Promise<string> {
  const { need, rows } = await stockNeed(env, site, c, cart);
  for (const [k, n] of need) { const left = rows.get(k)!.qty; if (left < n.q) return stockSorry(n.name, Math.max(0, left)); }
  return "";
}
/** Takes an order's items out of stock. `force` (an order already paid for) never refuses: it takes what there is. */
async function stockTake(env: Env, site: string, c: any, cart: any, ref: string, force = false): Promise<{ taken: [string, number][]; short: string; low: { name: string; qty: number }[] }> {
  const { need, rows } = await stockNeed(env, site, c, cart), now = new Date().toISOString(), taken: [string, number][] = [], low: { name: string; qty: number }[] = []; let short = "";
  for (const [k, n] of need) {
    const r: any = await env.DB.prepare("update stock set qty = qty - ?, updated_at = ? where site = ? and item = ? and qty >= ?").bind(n.q, now, site, k, n.q).run();
    if (r?.meta?.changes) { taken.push([k, n.q]); continue; }
    const left = Math.max(0, +(((await env.DB.prepare("select qty from stock where site = ? and item = ?").bind(site, k).first()) as any)?.qty) || 0);
    short = short || stockSorry(n.name, left);
    if (!force) { await stockBack(env, site, taken, ref, "Order not placed"); return { taken: [], short, low: [] }; }
    if (left > 0) { await env.DB.prepare("update stock set qty = 0, updated_at = ? where site = ? and item = ?").bind(now, site, k).run(); taken.push([k, left]); }
  }
  if (!taken.length) return { taken, short, low };
  const after = new Map<string, number>(); for (const r of ((await env.DB.prepare(`select item, qty from stock where site = ? and item in (${taken.map(() => "?").join(",")})`).bind(site, ...taken.map((t) => t[0])).all()).results || []) as any[]) after.set(String(r.item), +r.qty || 0);
  await env.DB.batch(taken.map(([k, q]) => env.DB.prepare("insert into stock_log (site, item, delta, qty, why, ref, at) values (?, ?, ?, ?, 'Order', ?, ?)").bind(site, k, -q, after.get(k) ?? 0, ref.slice(0, 40), now)));
  for (const [k, q] of taken) { const a = after.get(k) ?? 0, lw = rows.get(k)?.low || 0; if ((a <= lw && a + q > lw) || (a === 0 && q > 0)) low.push({ name: need.get(k)!.name, qty: a }); }
  return { taken, short, low };
}
/** Gives quantities back to stock (a cancelled order). */
async function stockBack(env: Env, site: string, taken: [string, number][], ref: string, why: string) {
  const now = new Date().toISOString();
  for (const [k, q] of taken) { if (!(q > 0)) continue; const r: any = await env.DB.prepare("update stock set qty = qty + ?, updated_at = ? where site = ? and item = ? returning qty").bind(q, now, site, k).first(); if (r) await env.DB.prepare("insert into stock_log (site, item, delta, qty, why, ref, at) values (?, ?, ?, ?, ?, ?, ?)").bind(site, k, q, +r.qty || 0, why.slice(0, 60), ref.slice(0, 40), now).run(); }
}
/** An email to the owner when an order takes an item down to its low mark (or to nothing). */
async function stockLowMail(env: Env, site: string, c: any, low: { name: string; qty: number }[]) {
  env = await siteMail(env, site);
  if (!low.length || c?.inventory?.alert === false || !env.RESEND_API_KEY || !env.MAIL_FROM) return;
  const addrs = (v: unknown) => String(v || "").split(/[,;\s]+/).map((x) => x.trim()).filter((x) => EMAIL_RE.test(x)).slice(0, 5);
  let to = addrs(c?.inventory?.alertTo); if (!to.length) to = addrs(c?.contact?.form?.notifyTo); if (!to.length) to = addrs(c?.contact?.email);
  if (!to.length) to = addrs((((await env.DB.prepare("select email from members where scope = ? order by role = 'owner' desc limit 3").bind("site:" + site).all()).results || []) as any[]).map((r) => r.email).join(","));
  if (!to.length) return;
  const out = low.filter((x) => x.qty <= 0), few = low.filter((x) => x.qty > 0);
  await sendMail(env, to, `${out.length ? "Sold out: " + out.map((x) => x.name).join(", ") : "Running low: " + few.map((x) => x.name).join(", ")}`.slice(0, 150), WRAP(`<h2 style="margin:0 0 12px;font-size:20px">Stock at ${hesc(siteName(c, site))}</h2>${out.length ? paras("Sold out:\n" + out.map((x) => "• " + x.name).join("\n")) : ""}${few.length ? paras("Running low:\n" + few.map((x) => `• ${x.name}: ${x.qty} left`).join("\n")) : ""}${paras("Add stock under Inventory in your site's admin page.", "margin:0 0 8px;color:#667;font-size:13px")}`));
}
/* ---- Abandoned carts (content.recovery): a shopper who typed their email at checkout and left leaves their cart here; a
   reminder with a link that puts it back goes out after an hour (and again a day later, if the owner wants). An order
   from the same email closes the cart as recovered. Reminders are sent by a sweep that runs whenever the site is used
   (no clock needed), at most one every few minutes, at most 50 emails a day per site, and every email has a stop link. */
const recOn = (c: any) => !!c?.recovery?.on;
const recKey = (email: string) => email.trim().toLowerCase();
const recMoney = (c: any, n: number) => { const cur = siteCur(c); try { return new Intl.NumberFormat("en-IN", { style: "currency", currency: cur, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n); } catch { return cur + " " + n; } };
const recTok = () => { const a = new Uint8Array(16); crypto.getRandomValues(a); return [...a].map((x) => x.toString(16).padStart(2, "0")).join(""); };
async function recSend(env: Env, site: string, c: any, row: any, origin: string): Promise<void> {
  env = await siteMail(env, site);
  const R = c?.recovery || {}, shop = siteName(c, site), items: { n: string; q: number }[] = (() => { try { return JSON.parse(row.items); } catch { return []; } })();
  const base = String(R.url || "").trim().replace(/[?#].*$/, ""), back = /^https:\/\//.test(base) ? base : String(row.back || "");
  if (!/^https:\/\//.test(back)) throw new Error("No shop address to link to.");
  const link = back + "?rc=" + row.tok, stop = origin + "/cart/" + site + "/" + row.tok + "/stop";
  const list = items.slice(0, 12).map((x) => `• ${x.n}${x.q > 1 ? " × " + x.q : ""}`).join("\n") + (items.length > 12 ? `\n• and ${items.length - 12} more` : "");
  const vars = { name: oneLine(row.name).split(" ")[0] || "there", items: list, total: recMoney(c, +row.total || 0), shop, offer: oneLine(String(R.offer || "")) };
  const subject = oneLine(fill(String(R.subject || "You left something in your cart at {shop}"), vars)).slice(0, 150);
  const text = fill(String(R.body || "Hi {name},\n\nYou left these in your cart at {shop}:\n\n{items}\n\nTotal: {total}\n\n{offer}"), vars).replace(/\n{3,}/g, "\n\n");
  const html = WRAP(`${paras(text)}<p style="margin:18px 0"><a href="${hesc(link)}" style="background:#111;color:#fff;padding:11px 20px;border-radius:8px;text-decoration:none;display:inline-block">${hesc(String(R.button || "Back to my cart"))}</a></p><p style="margin:0;color:#889;font-size:12px">Don't want these reminders? <a href="${hesc(stop)}" style="color:#889">Stop them</a>.</p>`);
  await sendMail(env, row.email, subject, html, undefined);
}
let recLast = 0;
/** Sends the reminders that are due. Runs at most every 4 minutes per instance, whenever the site is used. */
async function recSweep(env: Env, origin: string, force = false): Promise<number> {
  // Each database in use (the main one and every site's own), one after another.
  if ((env as any).RAW && !(env as any).__one) {
    if (!force && Date.now() - recLast < ((env as any).REC_GAP ?? 240_000)) return 0; recLast = Date.now();
    let n = 0; for (const d of await allDbs(env)) n += await recSweep({ ...env, DB: d, __one: true } as any, origin, true).catch(() => 0); return n;
  }
  const now = Date.now(); if (!force && now - recLast < ((env as any).REC_GAP ?? 240_000)) return 0; recLast = now; if (!env.RESEND_API_KEY || !env.MAIL_FROM) return 0;
  const rows = (((await env.DB.prepare("select * from carts where status = 'open' and sent < 2 and email != '' and updated_at < ? and updated_at > ? order by updated_at limit 60").bind(new Date(now - 1800_000).toISOString(), new Date(now - 7 * 86400_000).toISOString()).all()).results) || []) as any[];
  const cache = new Map<string, any>(), day = new Map<string, number>(); let sent = 0;
  for (const r of rows) {
    if (sent >= 20) break;
    if (!cache.has(r.site)) cache.set(r.site, await siteContent(env, r.site).catch(() => null));
    const c = cache.get(r.site), R = c?.recovery; if (!recOn(c) || R.auto === false) continue;
    const after = Math.max(0.5, Math.min(72, +R.after || 1)) * 3600_000, again = R.again === 0 || R.again === "0" ? 0 : Math.max(2, Math.min(240, +R.again || 24)) * 3600_000;
    const last = Date.parse(r.sent ? r.sent_at : r.updated_at) || 0; if (now - last < (r.sent ? again : after) || (r.sent && !again)) continue;
    if (!day.has(r.site)) day.set(r.site, +(((await env.DB.prepare("select count(*) n from carts where site = ? and sent_at > ?").bind(r.site, new Date(now - 86400_000).toISOString()).first()) as any)?.n || 0));
    if ((day.get(r.site) || 0) >= 50) continue;
    try { await recSend(env, r.site, c, r, origin); } catch { await env.DB.prepare("update carts set sent = 2, sent_at = ? where site = ? and ckey = ?").bind(new Date().toISOString(), r.site, r.ckey).run(); continue; }
    await env.DB.prepare("update carts set sent = sent + 1, sent_at = ? where site = ? and ckey = ?").bind(new Date().toISOString(), r.site, r.ckey).run(); day.set(r.site, (day.get(r.site) || 0) + 1); sent++;
  }
  if (Math.random() < 0.02) await env.DB.prepare("delete from carts where updated_at < ?").bind(new Date(now - 45 * 86400_000).toISOString()).run().catch(() => {});
  return sent;
}
/* ---- Product and dish reviews (content.reviews): shoppers rate and write about a product or dish on its page. Each review
   waits for the owner's approval unless that is switched off; one from an email that ordered the item is marked as a
   verified buyer. Only a first name and initial are shown, never the email address. */
const revOn = (c: any) => !!c?.reviews?.on;
const revName = (n: string) => { const w = oneLine(n).split(" ").filter(Boolean); return w.length > 1 ? w[0] + " " + w[w.length - 1][0].toUpperCase() + "." : w[0] || "Customer"; };
const revShown = (r: any) => ({ id: r.id, name: revName(r.name), rating: r.rating, title: r.title, body: r.body, verified: !!r.verified, reply: r.reply || "", at: String(r.created_at).slice(0, 10) });
async function ownerTo(env: Env, site: string, c: any, pref: unknown): Promise<string[]> {
  const addrs = (v: unknown) => String(v || "").split(/[,;\s]+/).map((x) => x.trim()).filter((x) => EMAIL_RE.test(x)).slice(0, 5);
  let to = addrs(pref); if (!to.length) to = addrs(c?.contact?.form?.notifyTo); if (!to.length) to = addrs(c?.contact?.email);
  if (!to.length) to = addrs((((await env.DB.prepare("select email from members where scope = ? order by role = 'owner' desc limit 3").bind("site:" + site).all()).results || []) as any[]).map((r) => r.email).join(","));
  return to;
}
const cleanDob = (v: unknown) => (/^(19|20)\d\d-\d\d-\d\d$/.test(String(v ?? "")) ? String(v) : "");
const cleanGender = (v: unknown) => (["female", "male", "other"].includes(String(v ?? "")) ? String(v) : "");
const cleanAddr = (a: any) => { const t = (v: unknown, n = 120) => oneLine(String(v ?? "")).replace(/\s+/g, " ").slice(0, n); return { label: t(a?.label, 30), line1: t(a?.line1), line2: t(a?.line2), city: t(a?.city, 60), pin: t(a?.pin, 12), state: t(a?.state, 60) }; };
/* ---- Customer accounts (content.account): a customer signs in with a code sent to their mobile number or email address,
   and stays signed in on that device with a pass only this database can make. The pass names the customer by that number
   or address (the same key their record and points are kept under). */
const CUST_DAYS = 30;
const custPass = async (env: Env, site: string, key: string, exp: number) => exp + "." + b64u(await hmac(env.SECRET, "cust:" + site + ":" + key + ":" + exp));
async function custOk(env: Env, site: string, key: string, pass: unknown): Promise<boolean> {
  const [exp, sig] = String(pass || "").split("."); return !!key && +exp > Date.now() && sig === b64u(await hmac(env.SECRET, "cust:" + site + ":" + key + ":" + exp));
}
/* ---- A business's client area (content.account.docs.on): what a signed-in customer and the business share with each
   other. A file (up to 10 MB, kept in the site's own files under clients/<id>/, which no public address serves) or a
   link; each has a thread of comments in cleaned rich text. Everything is per customer; an item can name one of their orders. ---- */
const DOC_MAX = 10 * 1024 * 1024, DOC_EXT = /\.(pdf|png|jpe?g|webp|gif|docx?|xlsx?|pptx?|csv|txt|zip)$/i;
/** Rich text from an editor, made safe: only plain formatting tags, no attributes but a link's http(s)/mailto address. */
export function cleanRich(html: unknown): string {
  const ok = new Set(["b", "strong", "i", "em", "u", "s", "strike", "p", "br", "ul", "ol", "li", "h3", "h4", "blockquote", "code", "pre", "a", "div"]);
  let s = String(html ?? "").slice(0, 40000).replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|iframe|object|embed|svg|math|template)\b[\s\S]*?(<\/\1\s*>|$)/gi, "");
  s = s.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g, (m, tag: string, rest: string) => {
    const t = tag.toLowerCase(), close = m.startsWith("</"); if (!ok.has(t)) return "";
    const name = t === "div" ? "p" : t;
    if (close) return name === "br" ? "" : `</${name}>`;
    if (name === "a") { const h = /\shref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(rest), url = (h ? h[1] ?? h[2] ?? h[3] ?? "" : "").trim(); return /^(https?:\/\/|mailto:)[^\s"'<>]{1,600}$/i.test(url) ? `<a href="${url.replace(/"/g, "%22")}" target="_blank" rel="noopener noreferrer nofollow">` : "<a>"; }
    return `<${name}>`;
  });
  return s.replace(/<a>([\s\S]*?)<\/a>/g, "$1").replace(/(<p>\s*<\/p>)+/g, "").trim().slice(0, 20000);
}
const docsOn = (c: any) => !!c?.account?.on && c?.account?.docs?.on === true;
async function clientDocs(env: Env, site: string, me: { who: "customer" | "business"; ckey: string; name: string }, b: any): Promise<Response> {
  const op = String(b.op || "list"), now = new Date().toISOString(), ckey = me.ckey, scope = "site:" + site;
  const own = async (id: unknown) => (await env.DB.prepare("select id, who, kind, name, url from client_docs where site = ? and ckey = ? and id = ?").bind(site, ckey, Math.floor(+(id as any) || 0)).first()) as any;
  const note = async (doc: number, body: unknown) => { const h = cleanRich(body); if (h.replace(/<[^>]+>/g, "").trim()) await env.DB.prepare("insert into client_notes (site, doc, who, by_name, body, at) values (?, ?, ?, ?, ?, ?)").bind(site, doc, me.who, me.name, h, now).run(); return !!h; };
  if (op === "add") {
    const n: any = await env.DB.prepare("select count(*) n from client_docs where site = ? and ckey = ?").bind(site, ckey).first(); if ((n?.n || 0) >= 200) return err(400, "This space is full (200 items). Remove one you no longer need.");
    const kind = b.kind === "file" ? "file" : "link", order = oneLine(String(b.order || "")).slice(0, 40);
    let name = oneLine(String(b.name || "")).replace(/[\\/]+/g, " ").slice(0, 120), url = "", bytes: Uint8Array | null = null;
    if (kind === "link") { url = String(b.url || "").trim(); if (!/^https?:\/\/[^\s"'<>]{3,600}$/i.test(url)) return err(400, "Paste a link that starts with https://"); name = name || url.replace(/^https?:\/\//i, "").slice(0, 80); }
    else {
      if (!name || !DOC_EXT.test(name)) return err(400, "That kind of file can't be shared here. Use a PDF, a picture, a Word, Excel or PowerPoint file, a CSV, a text file or a ZIP.");
      try { bytes = Uint8Array.from(atob(String(b.b64 || "")), (ch) => ch.charCodeAt(0)); } catch { return err(400, "That file didn't arrive whole. Try again."); }
      if (!bytes.length) return err(400, "That file is empty."); if (bytes.length > DOC_MAX) return err(400, "That file is over 10 MB. Share a link to it instead.");
    }
    const r: any = await env.DB.prepare("insert into client_docs (site, ckey, who, kind, name, url, size, order_no, by_name, at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) returning id").bind(site, ckey, me.who, kind, name, url, bytes ? bytes.length : 0, order, me.name, now).first();
    const id = +r?.id; if (!id) return err(500, "That couldn't be saved. Try again.");
    if (bytes) { try { await writeFile(env, scope, `clients/${id}/${name.replace(/[^\w\-. ()]+/g, "_")}`, bytes); } catch (e: any) { await env.DB.prepare("delete from client_docs where site = ? and id = ?").bind(site, id).run(); return err(e?.status || 500, e?.message || "That file couldn't be saved."); } }
    if (b.note) await note(id, b.note);
  } else if (op === "note") {
    const d = await own(b.doc); if (!d) return err(404, "That item isn't here any more.");
    if (!(await note(d.id, b.body))) return err(400, "Write a comment first.");
  } else if (op === "get") {
    const d = await own(b.doc); if (!d || d.kind !== "file") return err(404, "That file isn't here any more.");
    const f = await readFile(env, scope, `clients/${d.id}/${String(d.name).replace(/[^\w\-. ()]+/g, "_")}`); if (!f) return err(404, "That file isn't here any more.");
    let bin = ""; for (let i = 0; i < f.bytes.length; i += 0x8000) bin += String.fromCharCode(...f.bytes.subarray(i, i + 0x8000));
    return json({ ok: true, name: d.name, type: typeOf(d.name), b64: btoa(bin) });
  } else if (op === "remove") {
    const d = await own(b.doc); if (!d) return err(404, "That item isn't here any more.");
    if (me.who !== "business" && d.who !== me.who) return err(403, "Only what you shared can be removed by you.");
    const path = `clients/${d.id}/${String(d.name).replace(/[^\w\-. ()]+/g, "_")}`;
    await env.DB.batch([env.DB.prepare("delete from client_notes where site = ? and doc = ?").bind(site, d.id), env.DB.prepare("delete from client_docs where site = ? and id = ?").bind(site, d.id), env.DB.prepare("delete from chunks where scope = ? and path = ?").bind(scope, path), env.DB.prepare("delete from files where scope = ? and path = ?").bind(scope, path)]);
  } else if (op !== "list") return err(400, "Unknown request.");
  const docs = (((await env.DB.prepare("select id, who, kind, name, url, size, order_no, by_name, at from client_docs where site = ? and ckey = ? order by id desc limit 200").bind(site, ckey).all()).results || []) as any[]);
  const notes = docs.length ? (((await env.DB.prepare(`select doc, who, by_name, body, at from client_notes where site = ? and doc in (${docs.map(() => "?").join(",")}) order by id`).bind(site, ...docs.map((d) => d.id)).all()).results || []) as any[]) : [];
  return json({ ok: true, docs: docs.map((d) => ({ id: d.id, who: d.who, kind: d.kind, name: d.name, url: d.kind === "link" ? d.url : "", size: d.size, order: d.order_no, by: d.by_name, at: d.at, notes: notes.filter((n) => n.doc === d.id).map((n) => ({ who: n.who, by: n.by_name, body: n.body, at: n.at })) })) });
}
/** What signing in is offered with on this site just now, or null when accounts are off or no code can be sent. */
function acctOf(env: Env, c: any, cw: { wa: boolean; sms: boolean }): { by: string; phone: string[]; email: boolean } | null {
  const a = c?.account; if (!a?.on) return null;
  const by = a.by === "email" || a.by === "either" ? a.by : "phone", via = [cw.wa ? "wa" : "", cw.sms ? "sms" : ""].filter(Boolean);
  const phone = by === "email" ? [] : via, email = by !== "phone" && !!(env.RESEND_API_KEY && env.MAIL_FROM);
  return phone.length || email ? { by, phone, email } : null;
}
/** The customer a signed-in pass stands for, among the number and address given: their key, or "". */
async function custWho(env: Env, site: string, A: { phone: string[]; email: boolean } | null, cc: string, phone: unknown, email: unknown, pass: unknown): Promise<{ key: string; kind: "" | "phone" | "email" }> {
  if (!A || !pass) return { key: "", kind: "" };
  const pk = A.phone.length ? waNum(phone, cc) : "", ek = A.email ? emailKey(email) : "";
  if (pk && (await custOk(env, site, pk, pass))) return { key: pk, kind: "phone" };
  if (ek && (await custOk(env, site, ek, pass))) return { key: ek, kind: "email" };
  return { key: "", kind: "" };
}
async function pointsBal(env: Env, site: string, phone: unknown, token: unknown, more?: { email?: unknown; acct?: unknown }): Promise<{ key: string; bal: number; ok: boolean }> {
  if (more?.acct) { // signed in: the pass is the proof
    const sc = await siteContent(env, site).catch(() => null), cw = await codeWays(env, site, sc), who = await custWho(env, site, acctOf(env, sc, cw), cw.cc, phone, more.email, more.acct);
    if (who.key) { const r: any = await env.DB.prepare("select points from customers where site = ? and ckey = ?").bind(site, who.key).first(); return { key: who.key, bal: Math.max(0, +r?.points || 0), ok: true }; }
  }
  const cc = (await getSetting(env, "site:" + site, "wa").catch(() => null))?.cc || (await getSetting(env, "site:" + site, "sms").catch(() => null))?.cc, num = waNum(phone, cc), [exp, sig] = String(token || "").split(".");
  if (!num || !(+exp > Date.now()) || sig !== b64u(await hmac(env.SECRET, "otp:" + site + ":" + num + ":" + exp))) return { key: num, bal: 0, ok: false };
  const r: any = await env.DB.prepare("select points from customers where site = ? and ckey = ?").bind(site, num).first();
  return { key: num, bal: Math.max(0, +r?.points || 0), ok: true };
}
/** Keeps the customer of an order (by mobile number, else email), counts the order, and settles its points: spent ones
 *  come off, new ones are earned on what was paid for the goods. Gives back a line for the order's record. */
async function custOrder(env: Env, site: string, c: any, data: Record<string, string>, cart: any, who = ""): Promise<string> {
  const w = { cc: (await getSetting(env, "site:" + site, "wa").catch(() => null))?.cc || (await getSetting(env, "site:" + site, "sms").catch(() => null))?.cc };
  // a signed-in customer is kept under what they signed in with; anyone else by mobile number, else email
  const key = who || waNum(data.phone, w?.cc) || String(data.email || "").trim().toLowerCase().slice(0, 120); if (!key) return "";
  if (await env.DB.prepare("select 1 from points where site = ? and order_no = ? limit 1").bind(site, data.order_no).first()) return "";
  const L = loyOf(c), verified = data._phone || who ? 1 : 0, now = new Date().toISOString();
  let net = NaN, used = 0, off = 0;
  if (cart && typeof cart === "object") {
    if (isRest(c)) { const bal = verified ? Math.max(0, +((await env.DB.prepare("select points from customers where site = ? and ckey = ?").bind(site, key).first()) as any)?.points || 0) : 0;
      const b = restBill(c, { ...cart, _bal: bal }); if (!("error" in b)) { net = b.net ?? b.total; used = b.points || 0; off = b.pointsOff || 0; } }
    else if (Array.isArray(shopOf(c)?.products)) { const bal = verified ? Math.max(0, +((await env.DB.prepare("select points from customers where site = ? and ckey = ?").bind(site, key).first()) as any)?.points || 0) : 0;
      const b = shopBill(shopOf(c), { ...cart, _bal: bal }); if (!("error" in b)) { net = b.net ?? b.total; used = b.points || 0; off = b.pointsOff || 0; } }
  }
  if (isNaN(net)) net = rnum(data.total);
  const spent = isNaN(net) ? 0 : net, earned = L.on && L.earn > 0 ? Math.floor((spent / 100) * L.earn) : 0;
  await env.DB.prepare("insert into customers (site, ckey, name, phone, email, verified, orders, spent, points, first_at, last_at) values (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?) on conflict (site, ckey) do update set name = case when excluded.name <> '' then excluded.name else name end, phone = case when excluded.phone <> '' then excluded.phone else phone end, email = case when excluded.email <> '' then excluded.email else email end, verified = max(verified, excluded.verified), orders = orders + 1, spent = spent + excluded.spent, points = max(0, points + excluded.points), last_at = excluded.last_at")
    .bind(site, key, oneLine(String(data.name || "")).slice(0, 100), String(data.phone || "").slice(0, 24), String(data.email || "").trim().slice(0, 120), verified, spent, earned - used, now, now).run();
  const st = []; if (used) st.push(env.DB.prepare("insert into points (site, ckey, delta, why, order_no, at) values (?, ?, ?, ?, ?, ?)").bind(site, key, -used, "Spent on an order", data.order_no, now));
  st.push(env.DB.prepare("insert into points (site, ckey, delta, why, order_no, at) values (?, ?, ?, ?, ?, ?)").bind(site, key, earned, "Earned on an order", data.order_no, now));
  await env.DB.batch(st);
  const cur = siteCur(c);
  return L.on ? [used ? `Spent ${used} point${used === 1 ? "" : "s"} (${pgMoney(cur, Math.round(off * 100))} off)` : "", earned ? `Earned ${earned} point${earned === 1 ? "" : "s"}` : ""].filter(Boolean).join(". ") : "";
}
/** Sends one saved order to Petpooja. Gives back a short line for the order's record. */
async function posSend(env: Env, site: string, z: any, c: any, q: any, data: Record<string, string>, origin: string): Promise<string> {
  const it = posItems(c, q); if ("error" in it) return "Not sent to Petpooja: " + it.error + ".";
  const bill = restBill(c, q); if ("error" in bill) return "Not sent to Petpooja: " + bill.error;
  const o = c.ordering || {}, mode = String(q.mode), now = new Date(Date.now() + 330 * 60000).toISOString().replace("T", " ").slice(0, 19);
  const cp = (o.coupons || []).find((x: any) => x && x.on !== false && +x.value > 0 && String(x.code || "").trim().toUpperCase() === String(q.coupon || "").trim().toUpperCase() && String(q.coupon || "").trim());
  let disc = 0; if (cp && it.sub >= (+cp.min || 0)) disc = Math.min(it.sub, cp.kind === "flat" ? +cp.value : Math.min((it.sub * +cp.value) / 100, +cp.max > 0 ? +cp.max : Infinity)); disc = Math.round(disc * 100) / 100;
  // Points spent are part of the order's discount, so Petpooja's bill comes to the same total.
  disc = Math.round((disc + (bill.pointsOff || 0)) * 100) / 100;
  const pack = mode === "dinein" ? 0 : Math.max(0, +o.packing || 0), pct = Math.max(0, +o.taxPercent || 0), tax = o.taxIncluded || !pct ? 0 : Math.round((it.sub - disc + pack) * pct) / 100;
  const tip = o.tips !== false && mode !== "pickup" ? Math.max(0, Math.min(5000, +q.tip || 0)) : 0, del = Math.max(0, Math.round((bill.total - (it.sub - disc + pack + tax + tip)) * 100) / 100);
  const paid = data._paid === "yes", key = b64u(await hmac(env.SECRET, "pos:" + site)).slice(0, 32);
  const body = { app_key: z.appKey, app_secret: z.secret, access_token: z.token, orderinfo: { OrderInfo: {
    Restaurant: { details: { res_name: siteName(c, site), address: oneLine(String(c?.contact?.address || "")).slice(0, 300), contact_information: String(c?.contact?.phone || "").slice(0, 40), restID: z.restId } },
    Customer: { details: { email: String(data.email || ""), name: String(data.name || "Guest").slice(0, 100), address: String(data.address || "").slice(0, 400), phone: String(data.phone || "").replace(/[^\d+]/g, "").slice(0, 16), latitude: "", longitude: "" } },
    Order: { details: { orderID: data.order_no, preorder_date: now.slice(0, 10), preorder_time: now.slice(11), service_charge: "0", sc_tax_amount: "0", delivery_charges: String(del), dc_tax_amount: "0", dc_gst_details: [], packing_charges: String(pack), pc_tax_amount: "0", pc_gst_details: [],
      order_type: mode === "delivery" ? "H" : mode === "pickup" ? "P" : "D", ondc_bap: "", advanced_order: "N", urgent_order: false, urgent_time: 20, payment_type: paid ? "ONLINE" : "COD", table_no: String(data.table || ""), no_of_persons: "0",
      discount_total: String(disc), tax_total: String(tax), discount_type: "F", total: String(bill.total), description: oneLine(String(data.notes || "")).slice(0, 300) + (tip ? ` (tip ${tip})` : ""), created_on: now, enable_delivery: 1, min_prep_time: Math.max(0, Math.round(+o.prepMinutes || 20)),
      callback_url: origin + "/hook/pos/" + site + "?k=" + key, collect_cash: paid ? "0" : String(bill.total), otp: "" } },
    OrderItem: { details: it.items },
    Tax: { details: tax ? [{ id: String(o.posTaxId || ""), title: "GST", type: "P", price: String(pct), tax: String(tax), restaurant_liable_amt: String(tax) }] : [] },
    Discount: { details: disc ? [{ id: "", title: cp ? String(cp.code) : "Discount", type: "F", price: String(disc) }] : [] } }, udid: "", device_type: "Web" } };
  try {
    const u = /^https:\/\/[\w.-]+\.petpooja\.com\//.test(String(z.url || "")) ? String(z.url) : POS_URL;
    const r = await fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), j: any = await r.json().catch(() => null);
    if (r.ok && j && String(j.success) === "1") return "Sent to Petpooja" + (j.orderID ? " (its order " + String(j.orderID).slice(0, 40) + ")" : "") + ".";
    return "Not sent to Petpooja: " + oneLine(String((j && (j.message || j.error)) || "it answered " + r.status)).slice(0, 200);
  } catch { return "Not sent to Petpooja: it couldn't be reached."; }
}
const POS_STATUS: Record<string, string> = { "-1": "cancelled", "1": "accepted", "2": "accepted", "3": "accepted", "4": "out", "5": "ready", "10": "done" };

/* ---- A shop's bill, by the same rules as the shop's own checkout (assets/store.js): prices come from the site's content. ---- */
/** What a dish is sold as, exactly as the site works it out (rest.js dishChoices): sizes, varieties, or every variety in every size. */
function rchoices(d: any): { label: string; price: number; posId: string }[] {
  const ok = (v: any) => v && String(v.label || "").trim() && !isNaN(rnum(v.price));
  const S = (d.variants || []).filter(ok), K = d.kindsOn ? (Array.isArray(d.kinds) ? d.kinds : []).filter(ok) : [];
  if (!K.length) return (d.variants || []).filter((v: any) => v && v.label && !isNaN(rnum(v.price))).map((v: any) => ({ label: String(v.label), price: rnum(v.price), posId: String(v.posId || "").trim() }));
  const s0 = S.length ? rnum(S[0].price) : 0, t = (v: any) => String(v.label).trim();
  return S.length ? K.flatMap((k: any) => S.map((v: any) => ({ label: t(k) + " · " + t(v), price: rnum(k.price) + rnum(v.price) - s0, posId: String(k.posId || v.posId || "").trim() })))
    : K.map((k: any) => ({ label: t(k), price: rnum(k.price), posId: String(k.posId || "").trim() }));
}
/** A product's price for the chosen variety (p.kindsOn, p.kinds; the variety is the first part of the line's option). NaN: no such variety. */
function kindPrice(p: any, opt: unknown): number {
  const K = p?.kindsOn ? (Array.isArray(p.kinds) ? p.kinds : []).filter((k: any) => k && String(k.label || "").trim() && isFinite(Number(k.price)) && Number(k.price) >= 0) : [];
  if (!K.length) return Number(p?.price);
  const first = String(opt ?? "").split(" · ")[0].trim(), k = K.find((x: any) => String(x.label).trim() === first);
  return k ? Number(k.price) : NaN;
}
/* ---- Business sites that sell (content.shop.on): products, services and packages marked for sale (their `sell`), each with
   a price. They are priced here like a shop's products, with the same ids the site's own page gives them. ---- */
const bslug = (v: unknown) => String(v || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "item";
const isBiz = (c: any) => !!c?.shop?.on && !Array.isArray(c?.products) && !isRest(c);
/** What a business site sells: [id, item] for products (p-), services (s-) and packages (k-) with sell.on and a price. */
export function bizItems(c: any): { id: string; name: string; price: number; img: any }[] {
  const out: { id: string; name: string; price: number; img: any }[] = [];
  const take = (L: any, pre: string, nameOf: (x: any) => string, idOf: (x: any) => string) => {
    const seen = new Set<string>();
    for (const x of Array.isArray(L) ? L : []) {
      if (!x || !String(nameOf(x) || "").trim()) continue;
      let id = bslug(idOf(x)), n = 2; while (seen.has(id)) id = bslug(idOf(x)) + "-" + n++; seen.add(id);
      const pr = Number(x?.sell?.price);
      if (x?.sell?.on && isFinite(pr) && pr >= 0) out.push({ id: pre + id, name: oneLine(String(nameOf(x))).slice(0, 120), price: pr, img: Array.isArray(x.images) ? x.images[0] : x.image || null });
    }
  };
  take(c?.products?.items, "p-", (x) => x.name, (x) => x.id || x.name);
  take(c?.services?.items, "s-", (x) => x.title, (x) => x.id || x.title);
  take(c?.pricing?.plans, "k-", (x) => x.name, (x) => x.id || x.name);
  return out;
}
/** A business site seen as a shop (its items as products, its shop settings as the shop's), for pricing and order lines. */
const shopOf = (c: any) => (isBiz(c) ? { ...c, products: bizItems(c).map((x) => ({ id: x.id, name: x.name, price: x.price, images: x.img ? [x.img] : [] })), settings: { currency: String(c.shop.currency || "INR").toUpperCase(), taxPercent: +c.shop.taxPercent || 0, taxIncluded: c.shop.taxIncluded !== false, maxQty: +c.shop.maxQty || 10 }, shipping: {} } : c);
/** What a shop's or business's coupon takes off goods worth `sub` (0 when the code isn't one of its active ones, or the order is below its minimum). */
export function couponOffShop(c: any, code: unknown, sub: number): number {
  const want = String(code || "").trim().toUpperCase(); if (!want || !(sub > 0)) return 0;
  const cp = (Array.isArray(c?.coupons) ? c.coupons : []).find((x: any) => x && x.on !== false && +x.value > 0 && String(x.code || "").trim().toUpperCase() === want);
  if (!cp || sub < (+cp.min || 0)) return 0;
  const d = Math.min(sub, cp.kind === "flat" ? +cp.value : Math.min((sub * +cp.value) / 100, +cp.max > 0 ? +cp.max : Infinity));
  return Math.round(d * 100) / 100;
}
export function shopBill(c: any, q: any): { total: number; points?: number; pointsOff?: number; net?: number } | { error: string } {
  const S = c?.settings || {}, P = new Map<string, any>((Array.isArray(c?.products) ? c.products : []).filter((p: any) => p && p.id).map((p: any) => [String(p.id), p]));
  const lines = Array.isArray(q?.items) ? q.items.slice(0, 100) : []; if (!lines.length) return { error: "The cart is empty." };
  const max = Math.max(1, Number(S.maxQty) || 10); let sub = 0;
  for (const l of lines) {
    const p = P.get(String(l?.id || "")), price = kindPrice(p, l?.opt);
    if (!p || p.stock === "out" || !isFinite(price) || price < 0) return { error: "Something in the cart is no longer sold. Refresh the page." };
    sub += price * Math.max(1, Math.min(max, Math.floor(+l.qty || 0)));
  }
  const H = c?.shipping || {}, num = (v: any) => (v === "" || v == null || isNaN(Number(v)) ? null : Math.max(0, Number(v)));
  const pin = String(q?.pin || "").replace(/\D/g, ""); let fee: number | null = null, freeOver: number | null = null;
  if (H.on && pin.length >= 4) {
    const hit = (list: any) => String(list || "").split(/[\s,;]+/).filter(Boolean).some((t) => { const r = /^(\d{4,6})-(\d{4,6})$/.exec(t); if (r) return pin.length === r[1].length && +pin >= +r[1] && +pin <= +r[2]; return /^\d{2,6}$/.test(t) && (t.length === pin.length ? t === pin : pin.startsWith(t)); });
    const z = (Array.isArray(H.zones) ? H.zones : []).find((x: any) => x && x.on !== false && hit(x.pins));
    if (z) { fee = num(z.fee); freeOver = num(z.freeOver); } else if (H.rest === "no") return { error: "We don't deliver to that PIN code." }; else fee = num(H.restFee);
  }
  // a coupon (content.coupons, Offers & coupons): off the goods, before points, tax and the free-shipping limit, as on the site
  const disc = couponOffShop(c, q?.coupon, sub);
  const over = freeOver != null ? freeOver : Number(S.freeShippingOver), free = over > 0 && sub - disc >= over;
  // points the buyer spends (q._bal: their balance, set by this database after their number is verified)
  const pt = pointsFor(c, q.points, +q._bal || 0, sub - disc);
  const ship = free ? 0 : fee != null ? fee : Number(S.shippingFee) || 0, pct = Number(S.taxPercent) || 0, taxAdd = pct && !S.taxIncluded ? Math.round((sub - disc - pt.off) * pct) / 100 : 0;
  return { total: Math.round((sub - disc - pt.off + ship + taxAdd) * 100) / 100, points: pt.points, pointsOff: pt.off, net: Math.round((sub - disc - pt.off) * 100) / 100 };
}

/* ---- Payment gateways a site's owner can connect with their own keys. The amount is always worked out here, the gateway is
   asked by this database whether the money arrived, and an order is saved as paid only then. ---- */
const PG: Record<string, { name: string; key: string; inr?: boolean }> = { rz: { name: "Razorpay", key: "razorpay", inr: true }, cf: { name: "Cashfree", key: "cashfree", inr: true }, pe: { name: "PhonePe", key: "phonepe", inr: true }, st: { name: "Stripe", key: "stripe" }, pp: { name: "PayPal", key: "paypal" } };
const PG_CUR = ["INR", "USD", "EUR", "GBP", "AUD", "CAD", "SGD", "AED", "NZD", "CHF"];
const pgReady = (g: string, z: any) => !!z && !!(g === "rz" ? z.on && z.secret && z.keyId : g === "cf" ? z.secret && z.appId : g === "pe" ? z.secret && z.clientId : g === "st" ? z.secret : g === "pp" ? z.secret && z.clientId : false);
const isRest = (c: any) => !!(c?.ordering && c?.food);
/** A site that asks customers to prove their email address at checkout (its own content says so), on a database that can send mail. */
const emailCheckOn = (env: Env, c: any) => !!(env.RESEND_API_KEY && env.MAIL_FROM) && !!(isRest(c) ? c?.ordering?.verifyEmail : c?.checkout?.verifyEmail);
const emailKey = (v: unknown) => { const e = String(v || "").trim().toLowerCase().slice(0, 120); return EMAIL_RE.test(e) ? e : ""; };
/** Whether the site's published content has this way to pay switched on. */
const pgOn = (c: any, g: string) => !!(isRest(c) ? c.ordering?.pay?.[PG[g].key] : c?.payments?.[PG[g].key]?.enabled);
function siteCur(c: any): string {
  if (isBiz(c)) return String(c.shop.currency || "INR").toUpperCase();
  if (isRest(c)) { const s = String(c.food.currency || "₹").trim(); return ({ "₹": "INR", Rs: "INR", "Rs.": "INR", $: "USD", "€": "EUR", "£": "GBP" } as Record<string, string>)[s] || (/^[A-Z]{3}$/.test(s) ? s : ""); }
  return String(c?.settings?.currency || "").toUpperCase();
}
const pgMoney = (cur: string, minor: number) => (cur === "INR" ? "₹" : cur + " ") + (minor / 100).toFixed(2).replace(/\.00$/, "");
class PgError extends Error { constructor(m: string, public keys = false) { super(m); } }
const pgFail = (g: string, r: Response) => new PgError(r.status === 401 || r.status === 403 ? `${PG[g].name} refused this site's keys. The owner needs to check them.` : `${PG[g].name} couldn't start the payment just now. Please try again, or choose another way to pay.`, r.status === 401 || r.status === 403);
const cfHost = (z: any) => (z.test ? "https://sandbox.cashfree.com" : "https://api.cashfree.com"), cfHead = (z: any) => ({ "x-client-id": z.appId, "x-client-secret": z.secret, "x-api-version": "2023-08-01", "Content-Type": "application/json", Accept: "application/json" });
const peHost = (z: any) => (z.test ? "https://api-preprod.phonepe.com/apis/pg-sandbox" : "https://api.phonepe.com/apis/pg");
async function peToken(z: any) {
  const r = await fetch(z.test ? "https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token" : "https://api.phonepe.com/apis/identity-manager/v1/oauth/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: z.clientId, client_version: String(z.version || "1"), client_secret: z.secret, grant_type: "client_credentials" }).toString() });
  const j: any = await r.json().catch(() => null); if (!r.ok || !j?.access_token) throw pgFail("pe", r.ok ? new Response(null, { status: 401 }) : r); return String(j.access_token);
}
const ppHost = (z: any) => (z.test ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com");
async function ppToken(z: any) {
  const r = await fetch(ppHost(z) + "/v1/oauth2/token", { method: "POST", headers: { Authorization: "Basic " + btoa(z.clientId + ":" + z.secret), "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials" });
  const j: any = await r.json().catch(() => null); if (!r.ok || !j?.access_token) throw pgFail("pp", r.ok ? new Response(null, { status: 401 }) : r); return String(j.access_token);
}
type PgOrder = { no: string; id: string; amount: number; cur: string; back: string; name: string; cust: { name: string; email: string; phone: string } };
/** Starts a payment at the gateway. Gives back the reference this database keeps, and what the page needs to open the gateway. */
async function pgStart(g: string, z: any, o: PgOrder): Promise<{ ref: string; out: any }> {
  const ok = o.back + "&r=", email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.cust.email) ? o.cust.email : "";
  if (g === "rz") {
    const r = await fetch("https://api.razorpay.com/v1/orders", { method: "POST", headers: { Authorization: "Basic " + btoa(z.keyId + ":" + z.secret), "Content-Type": "application/json" }, body: JSON.stringify({ amount: o.amount, currency: o.cur, receipt: o.no, notes: { order_no: o.no } }) });
    const j: any = await r.json().catch(() => null); if (!r.ok || !j?.id) throw pgFail(g, r);
    return { ref: String(j.id), out: { key: z.keyId, order_id: j.id } };
  }
  if (g === "cf") {
    const phone = o.cust.phone.replace(/\D/g, "").slice(-10); if (phone.length < 10) throw new PgError("Cashfree needs a 10-digit mobile number. Add it and try again.");
    const r = await fetch(cfHost(z) + "/pg/orders", { method: "POST", headers: cfHead(z), body: JSON.stringify({ order_id: o.id, order_amount: +(o.amount / 100).toFixed(2), order_currency: o.cur, customer_details: { customer_id: "c" + phone, customer_phone: phone, ...(o.cust.name ? { customer_name: o.cust.name.slice(0, 100) } : {}), ...(email ? { customer_email: email } : {}) }, order_meta: { return_url: ok + "cf:" + o.id }, order_note: "Order " + o.no }) });
    const j: any = await r.json().catch(() => null); if (!r.ok || !j?.payment_session_id) throw pgFail(g, r);
    return { ref: "cf:" + o.id, out: { session: String(j.payment_session_id), mode: z.test ? "sandbox" : "production" } };
  }
  if (g === "pe") {
    const t = await peToken(z);
    const r = await fetch(peHost(z) + "/checkout/v2/pay", { method: "POST", headers: { Authorization: "O-Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify({ merchantOrderId: o.id, amount: o.amount, paymentFlow: { type: "PG_CHECKOUT", message: "Order " + o.no, merchantUrls: { redirectUrl: ok + "pe:" + o.id } } }) });
    const j: any = await r.json().catch(() => null); if (!r.ok || !/^https:\/\//.test(String(j?.redirectUrl || ""))) throw pgFail(g, r);
    return { ref: "pe:" + o.id, out: { go: String(j.redirectUrl) } };
  }
  if (g === "st") {
    const f = new URLSearchParams({ mode: "payment", success_url: o.back, cancel_url: o.back + "&x=1", client_reference_id: o.no, "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": o.cur.toLowerCase(), "line_items[0][price_data][unit_amount]": String(o.amount), "line_items[0][price_data][product_data][name]": `Order ${o.no}, ${o.name}`.slice(0, 200), ...(email ? { customer_email: email } : {}) });
    const r = await fetch("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers: { Authorization: "Bearer " + z.secret, "Content-Type": "application/x-www-form-urlencoded" }, body: f.toString() });
    const j: any = await r.json().catch(() => null); if (!r.ok || !j?.id || !/^https:\/\//.test(String(j.url || ""))) throw pgFail(g, r);
    return { ref: "st:" + j.id, out: { go: String(j.url) } };
  }
  if (g === "pp") {
    const t = await ppToken(z);
    const r = await fetch(ppHost(z) + "/v2/checkout/orders", { method: "POST", headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify({ intent: "CAPTURE", purchase_units: [{ reference_id: o.no, description: ("Order " + o.no).slice(0, 120), amount: { currency_code: o.cur, value: (o.amount / 100).toFixed(2) } }], payment_source: { paypal: { experience_context: { brand_name: o.name.slice(0, 120), user_action: "PAY_NOW", shipping_preference: "NO_SHIPPING", return_url: o.back, cancel_url: o.back + "&x=1" } } } }) });
    const j: any = await r.json().catch(() => null), go = String((j?.links || []).find((l: any) => l && (l.rel === "payer-action" || l.rel === "approve"))?.href || "");
    if (!r.ok || !j?.id || !/^https:\/\//.test(go)) throw pgFail(g, r);
    return { ref: "pp:" + j.id, out: { go } };
  }
  throw new PgError("Unknown way to pay.");
}
/** Asks the gateway itself whether a payment this database started was paid, in full. */
async function pgCheck(g: string, z: any, id: string, amount: number, cur: string): Promise<{ paid: boolean; id: string }> {
  const near = (v: unknown) => Math.abs(Math.round(Number(v)) - amount) <= 1;
  if (g === "cf") {
    const r = await fetch(cfHost(z) + "/pg/orders/" + encodeURIComponent(id), { headers: cfHead(z) }), j: any = await r.json().catch(() => null); if (!r.ok || !j) throw new Error("cf " + r.status);
    return { paid: j.order_status === "PAID" && near(Number(j.order_amount) * 100) && String(j.order_currency || cur) === cur, id: String(j.cf_order_id || id) };
  }
  if (g === "pe") {
    const r = await fetch(peHost(z) + "/checkout/v2/order/" + encodeURIComponent(id) + "/status", { headers: { Authorization: "O-Bearer " + (await peToken(z)), "Content-Type": "application/json" } }), j: any = await r.json().catch(() => null); if (!r.ok || !j) throw new Error("pe " + r.status);
    return { paid: j.state === "COMPLETED" && near(j.amount), id: String(j.orderId || id) };
  }
  if (g === "st") {
    const r = await fetch("https://api.stripe.com/v1/checkout/sessions/" + encodeURIComponent(id), { headers: { Authorization: "Bearer " + z.secret } }), j: any = await r.json().catch(() => null); if (!r.ok || !j) throw new Error("st " + r.status);
    return { paid: j.payment_status === "paid" && near(j.amount_total) && String(j.currency || "").toUpperCase() === cur, id: String(j.payment_intent || id) };
  }
  if (g === "pp") {
    const t = await ppToken(z), h = { Authorization: "Bearer " + t, "Content-Type": "application/json" };
    let r = await fetch(ppHost(z) + "/v2/checkout/orders/" + encodeURIComponent(id) + "/capture", { method: "POST", headers: h, body: "{}" }), j: any = await r.json().catch(() => null);
    // Already captured (the page was opened twice), or not approved by the payer: the order itself says which.
    if (!r.ok) { r = await fetch(ppHost(z) + "/v2/checkout/orders/" + encodeURIComponent(id), { headers: h }); j = await r.json().catch(() => null); if (!r.ok || !j) throw new Error("pp " + r.status); }
    const cap = j?.purchase_units?.[0]?.payments?.captures?.[0];
    return { paid: j.status === "COMPLETED" && !!cap && cap.status === "COMPLETED" && near(Number(cap.amount?.value) * 100) && String(cap.amount?.currency_code) === cur, id: String(cap?.id || id) };
  }
  return { paid: false, id };
}

/* ---- Event registrations (the Events template). What a registration costs is worked out here from the site's own
   tickets, never taken from the page; a paid one is saved as paid only once the gateway says so. ---- */
const isEvt = (c: any) => !!(c?.register && typeof c.register === "object" && c?.event && typeof c.event === "object");
/** How each kind of registration is priced (the same table as REG in the template's assets/evt.js). */
const EVT_REG: Record<string, { label: string; tix?: boolean; qty?: boolean; amount?: boolean }> = {
  tickets: { label: "Tickets", tix: true, qty: true }, delegate: { label: "Delegate registration", tix: true, qty: true }, rsvp: { label: "RSVP" }, team: { label: "Team registration", tix: true },
  stall: { label: "Stall booking", tix: true, qty: true }, entry: { label: "Participant entry", tix: true }, seat: { label: "Seat reservation", tix: true, qty: true }, enrol: { label: "Enrolment", tix: true },
  donate: { label: "Donation", amount: true }, volunteer: { label: "Volunteer sign-up" }, media: { label: "Press accreditation" },
};
const evtKind = (c: any) => { const k = String(c?.register?.kind || ""); return EVT_REG[k] ? k : EVT_REG[String(c?.theme?.regKind || "")] ? String(c.theme.regKind) : "tickets"; };
/** Open until the end of its closing day (with half a day's grace, as the site may be anywhere in the world). */
const evtOpen = (c: any) => { const R = c?.register || {}; if (R.enabled === false) return false; const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(R.closes || "")); return !(m && Date.now() > Date.UTC(+m[1], +m[2] - 1, +m[3]) + 36 * 3600_000); };
const evtTickets = (c: any): any[] => (Array.isArray(c?.register?.tickets) ? c.register.tickets : []).filter((t: any) => t && String(t.name || "").trim());
type EvtBill = { total: number; count: number; kind: string; lines: { name: string; qty: number; price: number }[] };
/** What a registration comes to. `q.lines` is [{ i: the ticket's place in the list, qty }], or `q.amount` for a donation. */
export function evtBill(c: any, q: any): EvtBill | { error: string } {
  if (!isEvt(c)) return { error: "This site doesn't take registrations." };
  if (!evtOpen(c)) return { error: oneLine(String(c.register.closedText || "Registration is closed.")).slice(0, 200) };
  const kind = evtKind(c), K = EVT_REG[kind], T = evtTickets(c), max = Math.max(1, Math.min(50, Math.floor(+c.register.maxPer || 10)));
  if (K.amount) { const a = Math.round((+q?.amount || 0) * 100) / 100; if (!(a >= 1) || a > 10_000_000) return { error: "Enter an amount." }; return { total: a, count: 1, kind, lines: [{ name: K.label, qty: 1, price: a }] }; }
  const lines: EvtBill["lines"] = []; let total = 0, count = 0;
  if (K.tix && T.length) {
    const seen = new Set<number>();
    for (const l of Array.isArray(q?.lines) ? q.lines.slice(0, 20) : []) {
      const i = Math.floor(+l?.i), t = T[i], qty = Math.floor(+l?.qty || 0); if (!t || seen.has(i) || qty < 1) continue; seen.add(i);
      const nm = oneLine(String(t.name)).slice(0, 80);
      if (t.soldOut) return { error: `${nm} is sold out.` };
      if (qty > (K.qty ? max : 1)) return { error: `You can book up to ${K.qty ? max : 1} of ${nm}.` };
      const price = Math.max(0, +t.price || 0); lines.push({ name: nm, qty, price }); total += price * qty; count += qty;
    }
    if (!lines.length || (!K.qty && lines.length > 1)) return { error: "Choose an option first." };
  }
  return { total: Math.round(total * 100) / 100, count: count || 1, kind, lines };
}
/** How many of each ticket are taken so far (cancelled registrations give theirs back). */
async function evtSold(env: Env, site: string): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  const rows = ((await env.DB.prepare("select data from enquiries where site = ? and status != 'cancelled' and instr(data, '\"_lines\"') > 0 order by id desc limit 5000").bind(site).all()).results || []) as any[];
  for (const r of rows) { try { for (const l of JSON.parse(JSON.parse(r.data)._lines || "[]")) if (l && l.name) out[String(l.name)] = (out[String(l.name)] || 0) + Math.max(0, Math.floor(+l.qty || 0)); } catch { /* an entry that can't be read is skipped */ } }
  return out;
}
/** The tickets with a limit, and how many of each are left. */
async function evtLeft(env: Env, site: string, c: any): Promise<Record<string, number>> {
  const lim = evtTickets(c).filter((t) => Math.floor(+t.limit || 0) > 0); if (!lim.length) return {};
  const sold = await evtSold(env, site), out: Record<string, number> = {};
  for (const t of lim) { const nm = oneLine(String(t.name)).slice(0, 80); out[nm] = Math.max(0, Math.floor(+t.limit) - (sold[nm] || 0)); }
  return out;
}
/** A sentence when a registration asks for more places than are left, or "". */
async function evtFull(env: Env, site: string, c: any, bill: EvtBill): Promise<string> {
  const left = await evtLeft(env, site, c);
  for (const l of bill.lines) if (l.name in left && l.qty > left[l.name]) return left[l.name] > 0 ? `Only ${left[l.name]} left of ${l.name}. Choose fewer and try again.` : `${l.name} is sold out.`;
  return "";
}
const evtWhen = (c: any) => { const E = c?.event || {}; return oneLine(String(E.dateText || [E.date, E.time].filter(Boolean).join(", "))); };
/** The registrant's own copy: their number, what they chose and whether it is paid. */
async function regMail(env: Env, site: string, c: any, d: Record<string, string>): Promise<string> {
  if (c?.register?.confirmMail === false) return ""; // switched off for this site (Registration → Email people their registration)
  env = await siteMail(env, site);
  if (!env.RESEND_API_KEY || !env.MAIL_FROM || !EMAIL_RE.test(d.email || "")) return "";
  const name = siteName(c, site), where = oneLine([c?.event?.venue, c?.event?.city].filter(Boolean).join(", "));
  const lines = [`Registration number: ${d.reg_no}`, evtWhen(c) && `When: ${evtWhen(c)}`, where && `Where: ${where}`, d.tickets && `You chose: ${d.tickets}`, d.total && `Total: ${d.total}${d._paid === "yes" ? " (paid)" : d.payment ? ` (${d.payment})` : ""}`].filter(Boolean).join("\n");
  try { await sendMail(env, d.email, `Your registration for ${name}: ${d.reg_no}`.slice(0, 150), WRAP(`<h2 style="margin:0 0 12px;font-size:20px">You're registered for ${hesc(name)}</h2>${paras(`Hello ${oneLine(d.name || "")},\n\n${oneLine(String(c?.register?.success || "Your registration is received."))}`)}${paras(lines)}${paras("Keep this email: the registration number is your reference.", "margin:0;color:#555;font-size:13px")}`), EMAIL_RE.test(String(c?.contact?.email || "")) ? String(c.contact.email) : undefined); return "Confirmation emailed."; }
  catch (e: any) { return "Confirmation not emailed: " + String(e?.message || e).slice(0, 200); }
}

/** The pictures a page shows: <img> (with lazy-loading and srcset variants), <source>, CSS background images in style attributes and the share image. */
function picturesOf(html: string, base: URL): { url: string; alt: string }[] {
  const out: { url: string; alt: string }[] = [], seen = new Set<string>();
  const add = (raw: string, alt = "") => {
    const v = raw.replace(/&amp;/g, "&").trim(); if (!v || /^data:/i.test(v)) return;
    let u: URL; try { u = new URL(v, base); } catch { return; }
    if (u.protocol !== "https:" || !publicUrl(u.href) || /\.(svg|ico)(\?|$)/i.test(u.pathname) || /(sprite|pixel|spacer|blank|1x1|tracking|favicon)/i.test(u.pathname)) return;
    const key = u.origin + u.pathname; if (seen.has(key) || out.length >= 60) return; seen.add(key);
    out.push({ url: u.href, alt: alt.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim().slice(0, 120) });
  };
  const attr = (tag: string, name: string) => { const m = new RegExp("\\s" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i").exec(tag); return m ? m[1] ?? m[2] ?? m[3] ?? "" : ""; };
  const biggest = (srcset: string) => srcset.split(",").map((x) => x.trim().split(/\s+/)).filter((x) => x[0]).sort((a, b) => (parseFloat(b[1]) || 0) - (parseFloat(a[1]) || 0))[0]?.[0] || "";
  const og = /<meta[^>]+property=["']og:image["'][^>]*>/i.exec(html); if (og) add(attr(og[0], "content"), "Share image");
  for (const m of html.matchAll(/<(img|source)\b[^>]*>/gi)) {
    const t = m[0], alt = attr(t, "alt");
    const set = attr(t, "data-srcset") || attr(t, "srcset");
    add((set && biggest(set)) || attr(t, "data-src") || attr(t, "data-lazy-src") || attr(t, "data-original") || attr(t, "src"), alt);
  }
  for (const m of html.matchAll(/style\s*=\s*["'][^"']*background(?:-image)?\s*:[^"']*url\(\s*(?:&quot;|["'])?([^"')&]+)/gi)) add(m[1]);
  return out;
}
/** A page's pictures with what the page says about each: its description, the heading or caption nearest to it, whether
 *  it is the logo (named so, or the first picture inside the header) or the share image, and the width the page gives it.
 *  For DIY Studio, which places a visitor's own pictures on their new website by these (no AI). */
export function pagePics(html: string, base: URL): { url: string; alt: string; near: string; kind: string; w: number }[] {
  const out: { url: string; alt: string; near: string; kind: string; w: number }[] = [], seen = new Set<string>();
  const h = noBlocks(html, "script|style|noscript|template");
  const attr = (tag: string, name: string) => { const m = new RegExp("\\s" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i").exec(tag); return m ? m[1] ?? m[2] ?? m[3] ?? "" : ""; };
  const txt = (s: string) => unent(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim().slice(0, 120);
  const biggest = (srcset: string) => srcset.split(",").map((x) => x.trim().split(/\s+/)).filter((x) => x[0]).sort((a, b) => (parseFloat(b[1]) || 0) - (parseFloat(a[1]) || 0))[0]?.[0] || "";
  const add = (raw: string, alt: string, near: string, kind: string, w: number) => {
    const v = raw.replace(/&amp;/g, "&").trim(); if (!v || /^data:/i.test(v)) return;
    let u: URL; try { u = new URL(v, base); } catch { return; }
    if (u.protocol !== "https:" || !publicUrl(u.href) || /\.(svg|ico|gif)(\?|$)/i.test(u.pathname) || /(sprite|pixel|spacer|blank|1x1|tracking|favicon)/i.test(u.pathname)) return;
    const key = u.origin + u.pathname; if (seen.has(key) || out.length >= 40) return; seen.add(key);
    out.push({ url: u.href, alt: txt(alt), near, kind, w });
  };
  const og = /<meta[^>]+property=["']og:image["'][^>]*>/i.exec(html); if (og) add(attr(og[0], "content"), "", "", "share", 0);
  const head = /<header\b[\s\S]*?<\/header>/i.exec(h), headAt = head ? [head.index, head.index + head[0].length] : [-1, -1];
  let logo = false;
  for (const m of h.matchAll(/<img\b[^>]*>/gi)) {
    const t = m[0], at = m.index || 0, alt = attr(t, "alt") || attr(t, "title"), set = attr(t, "data-srcset") || attr(t, "srcset");
    const src = (set && biggest(set)) || attr(t, "data-src") || attr(t, "data-lazy-src") || attr(t, "data-original") || attr(t, "src");
    // What names it: its caption, else the heading of the same block (a card's title after or before its picture). The
    // stretch looked at ends at the next picture, and a heading more than one closed block away belongs to another card.
    const aft = h.slice(at + t.length, at + t.length + 600).split(/<img\b/i)[0], bef = h.slice(Math.max(0, at - 700), at).split(/<img\b[^>]*>/i).pop() || "";
    const closes = (s: string) => (s.match(/<\/(div|li|article|section|figure|td)>/gi) || []).length;
    const cap = /<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i.exec(aft), ha = /<(h[2-6])\b[^>]*>([\s\S]*?)<\/\1>/i.exec(aft), hb = [...bef.matchAll(/<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/gi)].pop();
    const ca = ha ? closes(aft.slice(0, ha.index)) : 9, cb = hb ? closes(bef.slice((hb.index || 0) + hb[0].length)) : 9;
    const near = cap ? txt(cap[1]) : ha && ca <= 1 && ca <= cb ? txt(ha[2]) : hb && cb <= 1 ? txt(hb[2]) : hb && !/^h[1-2]$/i.test(hb[1]) && cb <= 2 ? txt(hb[2]) : "";
    const named = /logo/i.test(alt + " " + attr(t, "class") + " " + attr(t, "id") + " " + src), inHead = at >= headAt[0] && at < headAt[1];
    const kind = !logo && (named || inHead) ? "logo" : ""; if (kind) logo = true;
    add(src, alt, kind ? "" : near, kind, parseInt(attr(t, "width"), 10) || 0);
  }
  return out;
}
function publicUrl(url: string): URL | null {
  if (!/^https:\/\/[^\s/]+\.[^\s]+$/i.test(url)) return null;
  let u: URL; try { u = new URL(url); } catch { return null; }
  const host = u.hostname.toLowerCase();
  return /^(localhost|[\d.]+|\[.*\])$/.test(host) || /\.(local|internal|localhost)$/.test(host) ? null : u;
}
/** Reads a page and its stylesheets and returns only the design facts (see src/lib/lookdigest.ts). */
async function lookAt(url: string): Promise<any> {
  const u = publicUrl(url.trim()); if (!u) return { error: "Enter the page's public address (https://…)." };
  const get = async (x: string, accept: string) => { const r = await fetch(x, { headers: { "User-Agent": "Mozilla/5.0 (site-studio reference reader)", Accept: accept }, redirect: "follow" }); if (!r.ok) throw new Error(String(r.status)); return (await r.text()).slice(0, 1_500_000); };
  let html = ""; try { html = await get(u.href, "text/html"); } catch (e: any) { return { error: /^\d+$/.test(String(e?.message)) ? `That page answered ${e.message}.` : "Couldn't open that address." }; }
  let css = "";
  for (const link of sheetLinks(html, u.href).slice(0, 5)) { if (!publicUrl(link) || css.length > 2_500_000) continue; try { css += "\n" + (await get(link, "text/css")); } catch { /* that sheet is skipped */ } }
  return { digest: digestPage(html, css) };
}
async function writeSite(env: Env, q: any) {
  const brand = String(q.brand || "").trim().slice(0, 80), notes = String(q.notes || "").slice(0, 1500), kind = String(q.kind || "business");
  if (!brand) return { error: "Enter your brand name." };
  let src = String(q.text || "").slice(0, 20000);
  if (!src.trim()) {
    const url = String(q.url || "").trim();
    if (!/^https:\/\/[^\s/]+\.[^\s]+$/i.test(url)) return { error: "Enter the site's address (https://…)." };
    const host = new URL(url).hostname.toLowerCase();
    if (/^(localhost|[\d.]+|\[.*\])$/.test(host) || /\.(local|internal|localhost)$/.test(host)) return { error: "Use the site's public address." };
    let r: Response; try { r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (site-studio reference reader)", Accept: "text/html" }, redirect: "follow" }); } catch { return { error: "Couldn't open that address." }; }
    if (!r.ok) return { error: `That site answered ${r.status}.` };
    const html = (await r.text()).slice(0, 3_000_000);
    src = outlineOf(html);
  }
  if (words(src).length < 40) return { error: "That page has almost no text to read (it may build its text with JavaScript). Paste the page's text into the box instead.", thin: true };
  const sys = `You write website copy for small businesses. You are given a REFERENCE website's outline only to understand what kind of business it is and which topics a site like it covers. Write completely NEW, original copy for a different business named "${brand}". Rules: never reuse the reference's sentences, phrases, slogans or distinctive wording; never mention the reference business, its name, people, clients, prices, numbers, years, awards or locations; do not invent facts (no years, statistics, client names, awards, certifications, prices or testimonials); keep claims general and honest; use the name ${brand} naturally; plain, warm, professional English; short sentences. Site type: ${kind}. Return ONLY a JSON object with these keys: ${BRIEF_KEYS}. Every value is a string or an array as described; use "" when a key doesn't fit.`;
  const user = `${notes ? "About " + brand + " (from the owner, use this): " + notes + "\n\n" : ""}REFERENCE OUTLINE (for topics only, do not copy):\n${src.slice(0, 7000)}`;
  const model = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
  const ask = async (messages: any[]) => {
    const r: any = await env.AI.run(model, { messages, max_tokens: 3000, temperature: 0.8, response_format: { type: "json_object" } });
    const t = typeof r?.response === "string" ? r.response : JSON.stringify(r?.response ?? r);
    try { return JSON.parse(t); } catch { const m = /\{[\s\S]*\}/.exec(t); if (m) return JSON.parse(m[0]); throw new Error("The writer returned something unreadable. Try again."); }
  };
  let brief: any;
  try { brief = await ask([{ role: "system", content: sys }, { role: "user", content: user }]); }
  catch (e: any) { return { error: /neuron|quota|limit|429/i.test(String(e?.message || e)) ? "Today's free AI allowance is used up. Try again tomorrow." : "Couldn't write the text: " + (e?.message || e) }; }
  let flagged = copiedBits(brief, src);
  if (flagged.length) {
    try {
      const again = await ask([{ role: "system", content: sys }, { role: "user", content: user }, { role: "assistant", content: JSON.stringify(brief) },
        { role: "user", content: `These fields reuse wording from the reference: ${flagged.join(", ")}. Rewrite them in completely different words (keep the rest). Return the whole JSON again.` }]);
      if (again && typeof again === "object") { brief = again; flagged = copiedBits(brief, src); }
    } catch { /* keep the first answer; flagged fields are left out by the Studio */ }
  }
  return { brief, flagged, words: words(src).length };
}


/* ============================================================
   DIY Studio: a visitor answers a few questions on the Studio's own page, gets a preview, and sends the request.
   The request is kept in this database (design_queries) and emailed to the Studio's owners. The Studio's own look
   (GET /sb/<studio>) and its chosen AI engine are read from the Studio's own files here: nothing leaves this database
   except the email and, when the owner chose Cloudflare AI or their own AI API, the text-writing call.
   ============================================================ */
const DQ_KINDS = ["portfolio", "store", "business", "restaurant", "events"];
const DQ_LABEL: Record<string, string> = { portfolio: "Personal website", store: "Online shop", business: "Business website", restaurant: "Restaurant or café", events: "Event website" };
const studioId = (x: string) => (/^[a-z0-9][a-z0-9-]{0,59}$/.test(x) ? x : "");
/** Whether `email` is an owner or Administrator of a Studio on this database whose projects include `site`. */
async function studioOwnsSite(env: Env, email: string, site: string): Promise<boolean> {
  const rows = ((await env.DB.prepare("select scope, role from members where email = ? and scope like 'studio:%'").bind(email).all().catch(() => ({ results: [] }))).results || []) as any[];
  for (const r of rows) {
    if (!isAdminRole(String(r.role))) continue;
    const idx = await studioIndex(env, String(r.scope).slice(7)).catch(() => null);
    if ((idx?.projects || []).some((x: any) => x?.host?.cf?.site === site || x?.id === site)) return true;
  }
  return false;
}
/** The Studio (its id) that publishes this site and has this person as an Administrator, or "". */
async function studioAdminOf(env: Env, email: string, site: string): Promise<string> {
  const rows = ((await env.DB.prepare("select scope, role from members where email = ? and scope like 'studio:%'").bind(email).all().catch(() => ({ results: [] }))).results || []) as any[];
  for (const r of rows) {
    if (!isAdminRole(String(r.role))) continue;
    const id = String(r.scope).slice(7), idx = await studioIndex(env, id).catch(() => null);
    if ((idx?.projects || []).some((x: any) => x?.host?.cf?.site === site || x?.id === site)) return id;
  }
  return "";
}
/* ---- A site's provider access. The Studio's Administrators are among a website's people so they can open its admin
   page, but the website's own people (the customer and whoever they add) never see those addresses: not in Role
   Management, not in any list, and they can't change or remove them. Only someone who is provider access sees them. ---- */
async function studioAccess(env: Env, scope: string): Promise<Set<string>> {
  if (!scope.startsWith("site:")) return new Set();
  try { return new Set((((await env.DB.prepare("select email from studio_access where scope = ?").bind(scope).all()).results || []) as any[]).map((r) => String(r.email))); } catch { return new Set(); /* a database not updated yet */ }
}
/** Marks these people (only those who are among the site's people) as provider access. */
async function markStudioAccess(env: Env, scope: string, emails: string[]) {
  for (const e of emails) await env.DB.prepare("insert into studio_access (scope, email) select ?1, ?2 where exists (select 1 from members where scope = ?1 and email = ?2) on conflict (scope, email) do nothing").bind(scope, e).run().catch(() => {});
}
/** Who this person must not see or change on a site (empty for provider access itself, and in a Studio). A Studio's
 *  Administrator opening one of its sites marks that Studio's Administrators here first (sites made before this existed). */
async function hiddenFrom(env: Env, scope: string, email: string): Promise<{ hide: Set<string>; all: Set<string> }> {
  if (!scope.startsWith("site:")) return { hide: new Set(), all: new Set() };
  let all = await studioAccess(env, scope);
  if (!all.has(email)) { const sid = await studioAdminOf(env, email, scope.slice(5)).catch(() => ""); if (sid) { await markStudioAccess(env, scope, await studioOwners(env, sid)); all = await studioAccess(env, scope); } }
  return { hide: all.has(email) ? new Set() : all, all };
}
async function studioIndex(env: Env, id: string): Promise<any | null> {
  const f = await readFile(env, "studio:" + id, "studio.json"); if (!f) return null;
  try { return JSON.parse(new TextDecoder().decode(f.bytes)); } catch { return null; }
}
/** At most `max` calls per `secs` for a key; false when over. */
async function dqRate(env: Env, key: string, max: number, secs: number): Promise<boolean> {
  await ensure(env); const now = Date.now();
  const r: any = await env.DB.prepare("select n, exp from dq_rate where k = ?").bind(key).first();
  if (!r || r.exp < now) { await env.DB.prepare("insert or replace into dq_rate (k, n, exp) values (?, 1, ?)").bind(key, now + secs * 1000).run(); return true; }
  if (r.n >= max) return false;
  await env.DB.prepare("update dq_rate set n = n + 1 where k = ?").bind(key).run(); return true;
}
const clip = (x: unknown, n: number) => String(x ?? "").replace(/\u0000/g, "").trim().slice(0, n);
function dqStrings(o: any, keys: number, len: number): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(o && typeof o === "object" ? o : {}).slice(0, keys)) if (/^[a-z]{1,20}$/.test(k) && typeof v === "string") out[k] = v.slice(0, len);
  return out;
}
function dqCopy(c: any) {
  const out: any = {}; if (!c || typeof c !== "object") return out;
  for (const k of ["tagline", "hero_text", "about_text", "services_text", "work_text", "cta_text"]) if (typeof c[k] === "string" && c[k].trim()) out[k] = c[k].trim().slice(0, 900);
  if (Array.isArray(c.items)) out.items = c.items.slice(0, 12).filter((i: any) => i && typeof i.name === "string").map((i: any) => ({ name: clip(i.name, 120), text: clip(i.text, 260) }));
  if (Array.isArray(c.faq)) out.faq = c.faq.slice(0, 6).filter((i: any) => i && typeof i.q === "string" && typeof i.a === "string").map((i: any) => ({ q: clip(i.q, 160), a: clip(i.a, 420) }));
  return out;
}
const b64Of = (bytes: Uint8Array) => { let s = ""; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); };

/** The owner's DIY Studio choices that a visitor's page needs: on or off, colour palettes and layout choices (checked again by the page). */
async function dqDesignPub(d: any) {
  const out: any = { on: d?.on !== false }; if (!d || typeof d !== "object") return out;
  const HEX = /^#[0-9a-f]{6}$/i, KEY = /^[A-Za-z]{1,20}$/;
  if (typeof d.pick === "boolean") out.pick = d.pick;
  // Page DNA (Project defaults → Studio): DIY websites follow it. Genes and options are short words.
  if (d.dna && typeof d.dna === "object") {
    const a: any = {}, al = d.dna.allow && typeof d.dna.allow === "object" ? d.dna.allow : {};
    for (const k of ["head", "cards", "flow", "pics", "rhythm", "edge", "mark"]) if (Array.isArray(al[k])) { const l = al[k].filter((v: any) => typeof v === "string" && /^[a-z]{2,12}$/.test(v)).slice(0, 8); if (l.length) a[k] = l; }
    out.dna = { on: d.dna.on !== false, unique: d.dna.unique !== false, ...(Object.keys(a).length ? { allow: a } : {}) };
  }
  if (typeof d.domain === "string" && /^(?=.{4,100}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(d.domain.trim().toLowerCase())) out.domain = d.domain.trim().toLowerCase();
  if (d.gallery && typeof d.gallery === "object") {
    const g = d.gallery, o: any = {}, tx = (v: any, n: number) => (typeof v === "string" ? v.replace(/[<>]/g, "").trim().slice(0, n) : "");
    if (typeof g.domain === "string" && /^(?=.{4,100}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(g.domain.trim().toLowerCase())) o.domain = g.domain.trim().toLowerCase();
    if (tx(g.link, 24)) o.link = tx(g.link, 24);
    if (g.count === "total" || g.count === "off") o.count = g.count;
    if (Array.isArray(g.types)) { const l = ["business", "restaurant", "portfolio", "store", "events"].filter((k) => g.types.includes(k)); if (l.length && l.length < 4) o.types = l; }
    if (g.tags === false) o.tags = false;
    if (tx(g.title, 80)) o.title = tx(g.title, 80);
    if (tx(g.intro, 400)) o.intro = tx(g.intro, 400);
    if (Array.isArray(g.reserved)) { const l = [...new Set(g.reserved.filter((v: any) => typeof v === "string" && /^[\w-]{1,60}$/.test(v)))].slice(0, 3000); if (l.length) o.reserved = l; }   // reserved themes: hidden from visitors
    if (Object.keys(o).length) out.gallery = o;
  }
  if (d.themes && typeof d.themes === "object") { const th: any = {}; for (const kind of ["business", "restaurant", "portfolio", "store", "events"]) if (Array.isArray(d.themes[kind])) th[kind] = d.themes[kind].filter((v: any) => typeof v === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(v)).slice(0, 400); out.themes = th; }
  if (d.images && typeof d.images === "object") { const im: any = {}; if (d.images.on === true) im.on = true; if (["photo", "illustration", "3d", "flat"].includes(d.images.style)) im.style = d.images.style; if (d.images.source === "engine" || d.images.source === "unsplash") im.source = d.images.source; if (Object.keys(im).length) out.images = im; }
  if (d.help === false) out.help = false;
  if (d.phoneNotice === false) out.phoneNotice = false;   // phones get the page itself   // the page's help tour turned off
  // Track my web under maintenance, with the owner's message.
  if (d.track && typeof d.track === "object" && d.track.off === true) out.track = { off: true, ...(typeof d.track.text === "string" && d.track.text.trim() ? { text: d.track.text.replace(/[<>]/g, "").trim().slice(0, 400) } : {}), ...(maintEmails(d.track.allow).length ? { allowH: await Promise.all(maintEmails(d.track.allow).map(maintHash)) } : {}) };
  // The owner's details sheets per type: their names and the help line (the files themselves are fetched from /sd/…).
  if (d.refs && typeof d.refs === "object") {
    const o: any = {};
    for (const k of ["business", "restaurant", "portfolio", "store", "events"]) {
      const r = d.refs[k]; if (!r || typeof r !== "object") continue; const c: any = {};
      for (const e of ["txt", "xlsx", "docx"]) if (typeof r[e] === "string" && r[e].trim()) c[e] = r[e].replace(/[<>"\\/]/g, "").trim().slice(0, 100);
      if (typeof r.note === "string" && r.note.trim()) c.note = r.note.replace(/[<>]/g, "").trim().slice(0, 300);
      if (Number.isFinite(+r.v) && +r.v > 0) c.v = Math.round(+r.v);
      if (Object.keys(c).length) o[k] = c;
    }
    if (Object.keys(o).length) out.refs = o;
  }
  // Website types turned off on the DIY Studio page, with the message over each card ("Coming Soon" when none).
  if (d.kinds && typeof d.kinds === "object") { const ks: any = {}; for (const k of ["business", "restaurant", "portfolio", "store", "events"]) { const r = d.kinds[k]; if (!r || typeof r !== "object" || r.off !== true) continue; const t = typeof r.text === "string" ? r.text.replace(/[<>]/g, "").trim().slice(0, 80) : ""; ks[k] = { off: true, ...(t ? { text: t } : {}) }; } if (Object.keys(ks).length) out.kinds = ks; }
  if (d.notice && typeof d.notice === "object") { const n: any = {}; if (d.notice.on === false) n.on = false; const t = typeof d.notice.text === "string" ? d.notice.text.replace(/[<>]/g, "").trim().slice(0, 400) : ""; if (t) n.text = t; if (Object.keys(n).length) out.notice = n; }
  if (d.chat && typeof d.chat === "object") {
    const c: any = {}, hex = (v: any) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : "");
    for (const k of ["you", "bot", "page"]) if (hex(d.chat[k])) c[k] = hex(d.chat[k]);
    const im = d.chat.image; if (typeof im === "string" && im.length <= 100000 && /^(data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+|https:\/\/[^\s<>"']{3,400})$/.test(im)) c.image = im;
    if (Number.isFinite(+d.chat.dim) && +d.chat.dim > 0) c.dim = Math.min(80, Math.round(+d.chat.dim));
    if (Object.keys(c).length) out.chat = c;
  }
  if (d.carousel && typeof d.carousel === "object") { const c: any = {}; for (const kind of ["business", "restaurant", "portfolio", "store", "events"]) if (d.carousel[kind] === "custom") c[kind] = "custom"; if (Object.keys(c).length) out.carousel = c; }
  // the page's own look, wording, question order and background: cleaned by the same code the Studio saves them with
  Object.assign(out, cleanDiyLook(d));
  if (d.questions && typeof d.questions === "object") {
    const q: any = {}, tx = (v: any, n: number) => (typeof v === "string" ? v.replace(/[<>]/g, "").trim().slice(0, n) : "");
    for (const g of ["basics", "business", "restaurant", "portfolio", "store", "events"]) {
      const src = d.questions[g]; if (!src || typeof src !== "object") continue;
      const rules: any = {};
      for (const id of Object.keys(src).slice(0, 80)) { if (!/^[a-z]{1,20}$/.test(id)) continue; const r = src[id] || {}, o: any = {}; if (r.h === true) o.h = true; if (tx(r.t, 300)) o.t = tx(r.t, 300); if (tx(r.p, 300)) o.p = tx(r.p, 300); if (Object.keys(o).length) rules[id] = o; }
      if (Object.keys(rules).length) q[g] = rules;
    }
    if (Object.keys(q).length) out.questions = q;
  }
  if (d.look && typeof d.look === "object") {
    const look: any = {};
    for (const kind of ["business", "restaurant", "portfolio", "store", "events"]) {
      const src = d.look[kind]; if (!src || typeof src !== "object") continue;
      const rules: any = {};
      for (const key of Object.keys(src).slice(0, 30)) {
        const r = src[key]; if (!KEY.test(key) || !r || typeof r !== "object") continue;
        const o: any = {}; if (typeof r.d === "string") o.d = clip(r.d, 30); if (Array.isArray(r.a)) o.a = r.a.filter((v: any) => typeof v === "string").slice(0, 60).map((v: string) => clip(v, 30)); if (r.h === true) o.h = true;
        rules[key] = o;
      }
      look[kind] = rules;
    }
    out.look = look;
  }
  // Pictures (the page's logo and backgrounds) make this large. If it is too large to send with every visit, the pictures are
  // left out one by one, largest kind first, and everything else is still sent: never nothing.
  const size = () => JSON.stringify(out).length, MAX = 600_000;
  for (const drop of [() => { if (out.bg?.slides) delete out.bg.slides; }, () => { if (out.bg?.image) delete out.bg.image; }, () => { if (out.chat?.image) delete out.chat.image; }, () => { if (out.ui?.logo) delete out.ui.logo; }]) { if (size() <= MAX) break; drop(); }
  return size() > MAX ? { on: out.on } : out;
}

/** The Studio's name, logo and colours, for its sign-in and public pages (no secrets, nothing about the owner). */
async function dqBrand(env: Env, id: string) {
  const idx = await studioIndex(env, id); if (!idx) return null;
  // A Studio that never set its name and logo still gives the DIY page its settings (maintenance, prices, looks).
  const b = idx.brand && typeof idx.brand.name === "string" ? idx.brand : { name: "Picaffectz Studio" };
  let logo = "";
  if (typeof b.logo === "string" && pathOk(b.logo)) { const f = await readFile(env, "studio:" + id, b.logo); if (f && f.bytes.length <= 150_000) logo = `data:${f.type || "image/png"};base64,${b64Of(f.bytes)}`; }
  return { name: clip(b.name, 80), logo, v: +b.v || 0, tint: /^#[0-9a-f]{6}$/i.test(b.tint || "") ? b.tint : "", mode: b.mode === "light" ? "light" : "dark", anim: clip(b.anim, 20), layout: clip(b.layout, 20), design: (await dqDesignPub(idx?.prefs?.design)) };
}

/** DIY Studio: a code to confirm the visitor's email (sent from this database), and the pass that code earns. */
async function dqOtp(env: Env, id: string, req: Request, send: boolean): Promise<Response> {
  await ensure(env);
  if (!(await env.DB.prepare("select 1 from members where scope = ? limit 1").bind("studio:" + id).first())) return err(404, "Not found.");
  let b: any; try { b = JSON.parse((await req.text()).slice(0, 2000) || "{}"); } catch { return err(400, "Couldn't read the request."); }
  const em = emailKey(b.email); if (!em) return err(400, "Enter a valid email address.");
  const k = "dq:" + id + ":" + em, now = Date.now();
  if (send) {
    const ip = req.headers.get("cf-connecting-ip") || "x";
    if (!(await dqRate(env, "dqotp:" + id, 60, 3600)) || !(await dqRate(env, "dqotpip:" + ip, 8, 3600))) return err(429, "Too many codes were asked for. Please try again later.");
    const prev: any = await env.DB.prepare("select sent from otps where k = ?").bind(k).first();
    if (prev && now - prev.sent < 45_000) return err(429, "A code was just sent. Wait a minute before asking for another.");
    const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
    await env.DB.prepare("insert into otps (k, hash, expires, tries, sent) values (?, ?, ?, 0, ?) on conflict (k) do update set hash = excluded.hash, expires = excluded.expires, tries = 0, sent = excluded.sent").bind(k, b64u(await hmac(env.SECRET, k + ":" + code)), now + 10 * 60_000, now).run();
    const name = oneLine(String((await studioIndex(env, id))?.brand?.name || "")).slice(0, 60) || "Picaffectz";
    const M = studioMail(await studioMails(env, id), "diyCode", { studio: name, email: em, code }, { code: codeBlock(code) }, { subject: `${code} is your code for ${name}`, html: `<p>Your code to confirm this email address for ${hesc(name)}:</p><p style="font-size:28px;font-weight:700;letter-spacing:4px">${code}</p><p>It works for 10 minutes. If you didn't ask for it, ignore this email.</p>` });
    try { await sendMail(env, em, M.subject, M.html, undefined, M.from); }
    catch { const exp = now + 8 * 3600_000; return json({ ok: false, skip: exp + "." + b64u(await hmac(env.SECRET, "dqskip:" + id + ":" + em + ":" + exp)) }); }
    return json({ ok: true });
  }
  const c: any = await env.DB.prepare("select hash, expires, tries from otps where k = ?").bind(k).first();
  if (!c || c.expires < now) return err(403, "The code has expired. Ask for a new one.");
  if (c.tries >= 5) return err(429, "Too many tries. Ask for a new code.");
  if (c.hash !== b64u(await hmac(env.SECRET, k + ":" + String(b.code || "").trim()))) { await env.DB.prepare("update otps set tries = tries + 1 where k = ?").bind(k).run(); return err(403, "That code isn't right."); }
  await env.DB.prepare("update otps set expires = 0 where k = ?").bind(k).run();
  const exp = now + 8 * 3600_000;
  return json({ ok: true, token: exp + "." + b64u(await hmac(env.SECRET, "dqotp:" + id + ":" + em + ":" + exp)) });
}
/** Does this pass (earned by confirming the email with its code, or given instead when mail can't be sent) belong to this email? */
async function dqPass(env: Env, id: string, email: string, otp: any, skip: any): Promise<"otp" | "skip" | ""> {
  const em = emailKey(email), [oexp, osig] = String(otp || "").split("."), [sexp, ssig] = String(skip || "").split(".");
  if (!em) return "";
  if (+oexp > Date.now() && osig === b64u(await hmac(env.SECRET, "dqotp:" + id + ":" + em + ":" + oexp))) return "otp";
  if (+sexp > Date.now() && ssig === b64u(await hmac(env.SECRET, "dqskip:" + id + ":" + em + ":" + sexp))) return "skip";
  return "";
}
/** DIY Studio: the progress of someone whose email is confirmed is kept here as they answer (Projects → Design previews), until they send it (then it is a DIY submission). */
async function dqDraft(env: Env, id: string, req: Request): Promise<Response> {
  await ensure(env);
  const raw = await req.text(); if (raw.length > 400_000) return err(413, "That is too big.");
  let q: any; try { q = JSON.parse(raw || "{}"); } catch { return err(400, "Couldn't read the request."); }
  if (!(await env.DB.prepare("select 1 from members where scope = ? limit 1").bind("studio:" + id).first())) return err(404, "Not found.");
  const ip = req.headers.get("cf-connecting-ip") || "x";
  if (!(await dqRate(env, "dqdr:" + id, 1500, 3600)) || !(await dqRate(env, "dqdrip:" + ip, 300, 3600))) return err(429, "Too many requests just now.");
  const email = clip(q.email, 120); if (!EMAIL_RE.test(email)) return err(400, "Confirm your email first.");
  if (!(await dqPass(env, id, email, q.otp, q.skip))) return err(403, "Please confirm your email address with the code we send you.");
  const did = String(q.id || "").replace(/[^a-z0-9_-]/gi, "").slice(0, 40); if (!did) return err(400, "Which design?");
  const answers = dqStrings(q.answers, 110, 3000), copy = dqCopy(q.copy);
  if (typeof q.answers?.doctext === "string" && q.answers.doctext.trim()) answers.doctext = q.answers.doctext.slice(0, 12000);
  if (typeof q.answers?.docsec === "string" && q.answers.docsec.length <= 9000) { try { if (JSON.parse(q.answers.docsec)) answers.docsec = q.answers.docsec; } catch { /* not kept */ } }
  if (answers.doclink && !/^https?:\/\//i.test(answers.doclink)) delete answers.doclink;
  const logo = typeof q.logo === "string" && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(q.logo) && q.logo.length <= 60_000 ? q.logo : "";
  const kind = DQ_KINDS.includes(q.kind) ? q.kind : "", now = new Date().toISOString();
  // (a design already sent is not brought back as a preview)
  if (await env.DB.prepare("select 1 from design_queries where studio = ? and json_extract(answers, '$.draftid') = ? limit 1").bind(id, did).first()) return json({ ok: true, sent: true });
  await env.DB.prepare("insert into design_drafts (studio, id, email, name, kind, theme_id, theme_name, summary, answers, copy, logo, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) on conflict (studio, id) do update set email = excluded.email, name = excluded.name, kind = excluded.kind, theme_id = excluded.theme_id, theme_name = excluded.theme_name, summary = excluded.summary, answers = excluded.answers, copy = excluded.copy, logo = excluded.logo, updated_at = excluded.updated_at where design_drafts.email = excluded.email")
    .bind(id, did, email, clip(q.name, 120), kind, clip(q.themeId, 60), clip(q.themeName, 80), clip(q.summary, 300), JSON.stringify(answers), JSON.stringify(copy), logo, now, now).run();
  await env.DB.prepare("delete from design_drafts where studio = ? and updated_at < ?").bind(id, new Date(Date.now() - 90 * 86400_000).toISOString()).run().catch(() => {});
  return json({ ok: true });
}
/* ---- DIY tracking: every submission gets a number (DIY_0001, counted per Studio) the customer follows it by, with their
   email. A signed key (in the emailed link, and given back once the number and email match) opens it without typing. ---- */
const diyCode = (n: number) => "DIY_" + String(n).padStart(4, "0");
const diyKey = async (env: Env, id: string, num: number, email: string) => b64u(await hmac(env.SECRET, "dqtr:" + id + ":" + num + ":" + email.toLowerCase())).slice(0, 24);
/** Gives a submission its number (the next one for this Studio). */
async function diyNumber(env: Env, id: string, qid: number, email: string, name: string, kind: string, at: string): Promise<number> {
  const r: any = await env.DB.prepare("insert into diy_track (studio, num, qid, email, name, kind, created_at, updated_at) select ?, coalesce(max(num), 0) + 1, ?, ?, ?, ?, ?, ? from diy_track where studio = ? returning num")
    .bind(id, qid, email.toLowerCase(), name, kind, at, at, id).first();
  return +r?.num || 0;
}
/** Submissions sent before numbers existed get theirs, in the order they came. */
async function diyBackfill(env: Env, id: string) {
  const rows = ((await env.DB.prepare("select id, email, name, kind, created_at from design_queries q where studio = ? and not exists (select 1 from diy_track t where t.studio = q.studio and t.qid = q.id) order by id limit 500").bind(id).all()).results || []) as any[];
  for (const r of rows) await diyNumber(env, id, r.id, String(r.email || ""), String(r.name || ""), String(r.kind || ""), String(r.created_at || new Date().toISOString()));
}
const diyData = (r: any) => { try { const d = JSON.parse(r?.data || "{}"); return d && typeof d === "object" ? d : {}; } catch { return {}; } };
async function diySet(env: Env, id: string, num: number, patch: Record<string, unknown>) {
  const r: any = await env.DB.prepare("select data from diy_track where studio = ? and num = ?").bind(id, num).first(); if (!r) return null;
  const d = { ...diyData(r), ...patch }; for (const k of Object.keys(d)) if (d[k] === null) delete d[k];
  await env.DB.prepare("update diy_track set data = ?, updated_at = ? where studio = ? and num = ?").bind(JSON.stringify(d), new Date().toISOString(), id, num).run();
  // What decides "Your domain" changed: the website's own database is told (its admin page can't see this database).
  if (["site", "plan", "paidAt", "approvedAt", "declinedAt", "service", "account", "url", "auto"].some((k) => k in patch)) await diyGrant(env, d).catch(() => {});
  // Where the website is served (its Worker on its account): registered to the site, so the Studio may publish its pages
  // there (Push updates, publishing from any device), as when a site is first published from the Studio.
  if (("site" in patch || "service" in patch || "account" in patch) && d.site && d.service) {
    const acct = String(d.account || env.CF_ACCOUNT || ""), S = "site:" + String(d.site), key = acct === env.CF_ACCOUNT ? String(d.service) : `${acct}/${d.service}@${S}`;
    await env.DB.prepare("insert or ignore into workers (worker, scope) values (?, ?)").bind(key, S).run().catch(() => {});
  }
  return d;
}
/** A self-edit website with a database of its own: its admin page reads that database only, not the Studio's where the
 *  orders are. So the Studio writes a small note there (settings "diy"): whether it may connect its own domain (a paid
 *  Self edit, or Approved; not declined), and the Worker serving it. The domain's own progress is kept in the same note,
 *  by the website (the site never writes to the Studio's database). */
async function diyGrant(env: Env, d: any): Promise<{ ok: boolean; msg: string }> {
  const site = String(d.site || ""), db = String(d.auto?.ownDb || ""), acct = String(d.account || "");
  const allowed = !d.declinedAt && ((d.plan === "self" && !!d.paidAt) || !!d.approvedAt);
  if (!site) return { ok: false, msg: "Not linked to its website yet: publish it to Cloudflare, or open this once it's online." };
  if (!allowed) return { ok: false, msg: d.declinedAt ? "Closed (declined)." : "Not yet: it opens with a paid Self edit plan, or when you switch Approved on." };
  if (!db) return { ok: true, msg: "Ready (the website's data is in the Studio's database)." }; // read straight from the order
  if (!acct) return { ok: false, msg: "Its Cloudflare account isn't recorded on the order. Publish it once from the Studio." };
  const token = otherToken(env, acct) || (acct === env.CF_ACCOUNT ? env.CF_TOKEN || "" : "");
  if (!token) return { ok: false, msg: "No Cloudflare key is kept for its account (Settings → Hostings)." };
  const val = JSON.stringify({ ok: true, num: +d.num || 0, service: String(d.service || ""), account: acct, url: String(d.url || "") });
  const q = "insert into settings (scope, name, value, updated_at) values (?, 'diy', ?, ?) on conflict (scope, name) do update set value = json_set(excluded.value, '$.domain', json(json_extract(settings.value, '$.domain'))), updated_at = excluded.updated_at";
  const w: any = await fetch(`https://api.cloudflare.com/client/v4/accounts/${acct}/d1/database/${db}/query`, { method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: JSON.stringify({ sql: q, params: ["site:" + site, val, new Date().toISOString()] }) }).then((x) => x.json()).catch((e) => ({ errors: [{ message: String(e?.message || e) }] }));
  if (!w?.success) return { ok: false, msg: "Couldn't write to the website's own database: " + String(w?.errors?.[0]?.message || "no answer") };
  // Connecting the domain is done by that account's own database Worker (the one the site's admin page talks to): it is
  // given this account's key, as a secret of its own (once), the same way this Worker keeps it. Never in a database.
  if (acct !== env.CF_ACCOUNT) {
    const sec = "CFX_" + acct.replace(/-/g, "_"), base = `https://api.cloudflare.com/client/v4/accounts/${acct}/workers/scripts/${CFDB_WORKER_NAME}/secrets`, H = { Authorization: "Bearer " + token };
    const have: any = await fetch(base, { headers: H }).then((x) => x.json()).catch(() => null);
    if (!have?.success) return { ok: false, msg: "Couldn't reach its account's database Worker: " + String(have?.errors?.[0]?.message || "no answer") };
    if (!(have.result || []).some((x: any) => x?.name === sec)) {
      const n = (() => { try { return String(JSON.parse((env as any)[sec] || "null")?.n || ""); } catch { return ""; } })();
      const put: any = await fetch(base, { method: "PUT", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify({ name: sec, text: JSON.stringify({ t: token, n }), type: "secret_text" }) }).then((x) => x.json()).catch(() => null);
      if (!put?.success) return { ok: false, msg: "Couldn't give its account's database Worker the Cloudflare key: " + String(put?.errors?.[0]?.message || "no answer") };
    }
  }
  // The site's admin page talks to the database Worker at auto.api: it must be new enough to read the note.
  const api = String(d.auto?.api || "");
  if (/^https:\/\//.test(api)) {
    const v = +((await fetch(api.replace(/\/?$/, "/") + "?t=" + Date.now()).then((x) => x.json()).catch(() => null)) as any)?.v || 0;
    if (v < 185) return { ok: false, msg: v ? `Its database Worker (${api.replace(/^https:\/\//, "")}) is on version ${v}; it needs ${CFDB_VERSION}. Run Settings → Updates → Update everything.` : `Its database Worker (${api.replace(/^https:\/\//, "")}) didn't answer.` };
  }
  return { ok: true, msg: "Ready." };
}
/** The tracking page's address for a customer: the DIY page they used, opened on their submission. */
const diyLink = (origin: string, num: number, k: string) => `${origin.replace(/\/+$/, "")}/#/design?track=${String(num).padStart(4, "0")}&k=${k}`;
const httpsOrigin = (req: Request) => { const o = req.headers.get("origin") || ""; return /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(o) ? o : ""; };
/** What the customer sees on the tracking page. Only their own submission, found by its number and their email (or the key). */
/** Whether a DIY order still exists: made into a project, while that project is still in the Studio; otherwise, while its
 *  submission is still there. (Deleting either used to leave the tracking row behind, and it could still be opened.) */
async function diyAlive(env: Env, id: string, t: any, idx: any): Promise<boolean> {
  const d = diyData(t); if (d.declinedAt) return false;
  if (d.project) {
    const has = (x: any) => !!x && Array.isArray(x.projects) && x.projects.some((p: any) => p && p.id === d.project);
    if (!idx || has(idx)) return true;
    // A project made by someone in their own space is listed in that space's studio.json.
    const spaces = (((await env.DB.prepare("select path from files where scope = ? and path like 'users/%/studio.json'").bind("studio:" + id).all().catch(() => ({ results: [] }))).results || []) as any[]);
    for (const r of spaces) { const f = await readFile(env, "studio:" + id, String(r.path)).catch(() => null); if (!f) continue; try { if (has(JSON.parse(new TextDecoder().decode(f.bytes)))) return true; } catch { /* unreadable: not counted */ } }
    return false;
  }
  if (!t.qid) return false;
  return !!(await env.DB.prepare("select 1 from design_queries where studio = ? and id = ?").bind(id, t.qid).first().catch(() => ({ 1: 1 })));
}
async function diyTrack(env: Env, id: string, req: Request): Promise<Response> {
  await ensure(env);
  const ip = req.headers.get("cf-connecting-ip") || "x";
  // Only wrong guesses count towards the limit: an open tracking page refreshes itself, and a customer may look often.
  const fails: any = await env.DB.prepare("select n, exp from dq_rate where k = ?").bind("dqtf:" + ip).first().catch(() => null);
  if (fails && fails.exp > Date.now() && fails.n >= 20) return err(429, "Too many wrong tries just now. Please wait a little and try again.");
  const q: any = await req.json().catch(() => ({})), num = Math.floor(+String(q.num ?? "").replace(/^DIY_?/i, "")) || 0;
  if (!num) return err(400, "Enter your DIY number.");
  const t: any = await env.DB.prepare("select * from diy_track where studio = ? and num = ?").bind(id, num).first();
  const email = emailKey(q.email), k = String(q.k || "");
  const ok = !!t && (email ? email === String(t.email).toLowerCase() : !!k && k === (await diyKey(env, id, num, String(t.email))));
  if (!ok) await dqRate(env, "dqtf:" + ip, 1e9, 3600);
  // The same answer for a wrong number and a wrong email, so neither can be guessed.
  if (!ok) return err(404, "We couldn't find that. Check the number and the email you used.");
  // Declined (its project was deleted, and the submission with it): it can't be opened again by number and email; a page
  // already open (it has the key) is told, so it can show the notice.
  const idx0 = await studioIndex(env, id).catch(() => null);
  { const dd = diyData(t), gone = dd.declinedAt || (!(await diyAlive(env, id, t, idx0)) ? String(t.updated_at || t.created_at || new Date().toISOString()) : ""); if (gone) { if (email) return err(404, "We couldn't find that. Check the number and the email you used.");
    // Another website sent with the same email that still exists: "Track another website" opens it (the next one after this, else the first).
    let next: any = null;
    { const rest: any[] = []; for (const o of (((await env.DB.prepare("select num, qid, email, data, created_at, updated_at from diy_track where studio = ? and lower(email) = ? and num <> ? order by num").bind(id, String(t.email).toLowerCase(), num).all().catch(() => ({ results: [] }))).results || []) as any[])) if (await diyAlive(env, id, o, idx0)) rest.push(o);
      const o = rest.find((x) => +x.num > num) || rest[0]; if (o) next = { num: +o.num, code: diyCode(+o.num), k: await diyKey(env, id, +o.num, String(o.email)) }; }
    return json({ num, code: diyCode(num), k, declined: gone, ...(next ? { next } : {}), studio: oneLine(String((await studioMails(env, id).catch(() => null))?.name || "")) || null }); } }
  const d = await diyExpire(env, id, num, diyData(t)), sub: any = t.qid ? await env.DB.prepare("select answers, copy, logo, note from design_queries where studio = ? and id = ?").bind(id, t.qid).first() : null;
  const pics: Record<string, string[]> = {};
  if (sub) for (const x of ((await env.DB.prepare("select slot, data from design_pics where studio = ? and ref = ? order by slot, idx").bind(id, t.qid).all().catch(() => ({ results: [] }))).results || []) as any[]) (pics[x.slot] ||= []).push(x.data);
  const E = await studioMails(env, id).catch(() => null), idx = await studioIndex(env, id).catch(() => null);
  const own = await diyPrices(env, id);
  const gws: string[] = []; for (const g of Object.keys(PG)) if (pgReady(g, await getOwnSetting(env, "studio:" + id, g).catch(() => null))) gws.push(g);
  // Its address (name.picaffectz.com) while that's on, in place of the workers.dev one.
  if (d.deployedAt && !d.declinedAt && workersDevHost(d.url) && (await subZone(env, id)) && !(await env.DB.prepare("select 1 from subdomains where studio = ? and num = ?").bind(id, num).first().catch(() => null)) && (await subEnsure(env, id, num).catch(() => "")) && d.auto?.subNote) await diySet(env, id, num, { auto: { ...d.auto, subNote: "" } }).catch(() => null);
  const pretty = d.deployedAt ? await subUrl(env, id, num, "").catch(() => "") : "", shownUrl = d.deployedAt ? await diyAddr(env, id, num, d).catch(() => "") : "";
  // Every website sent with the same email that still exists (not declined or deleted): the page lists them all, so one sign-in shows each of them.
  const orders: any[] = [];
  for (const o of (((await env.DB.prepare("select num, qid, name, kind, created_at, email, data from diy_track where studio = ? and lower(email) = ? order by num").bind(id, String(t.email).toLowerCase()).all().catch(() => ({ results: [] }))).results || []) as any[])) {
    if (+o.num !== num && !(await diyAlive(env, id, o, idx0))) continue;
    orders.push({ num: +o.num, code: diyCode(+o.num), name: String(o.name || ""), kind: String(o.kind || ""), at: o.created_at, k: await diyKey(env, id, +o.num, String(o.email)) });
  }
  return json({
    ...(orders.length > 1 ? { orders } : {}),
    code: diyCode(num), num, name: t.name, kind: t.kind, at: t.created_at, k: await diyKey(env, id, num, String(t.email)),
    studio: oneLine(String(E?.name || idx?.brand?.name || "")),
    confirmed: d.confirmedAt || null, deployed: d.deployedAt || null, approved: d.approvedAt && !(d.upgradedAt && String(d.approvedAt) <= String(d.upgradedAt)) ? d.approvedAt : null,
    url: d.deployedAt && /^https:\/\//.test(String(d.url || "")) ? shownUrl || pretty || d.url : null,
    prices: { self: stdPrice("self", t.kind, own), studio: stdPrice("studio", t.kind, own) }, gws,
    // (only whether the Studio has coupon codes: the codes themselves never leave the database)
    coupons: !!cleanDiyCoupons(idx?.prefs?.design?.coupons),
    // The add-on packages (Settings → DIY payments for the price; Project defaults → Site admin Features for the themes).
    pkgs: (() => { const af = idx?.pdefs?.[t.kind]?.adminfeat, v = af?.on === false ? null : af?.v; return DIY_PKGS.map((p) => ({ id: p, price: diyPkgPrice(p, t.kind, own), themes: pkgThemes(v, p) })); })(),
    pkg: d.paidAt && isPkg(d.pkg) ? d.pkg : null,
    // The Studio's "Powered by" badge (Project defaults → Studio → Badge): a self-edit website is built by the tracking
    // page, outside the Studio, so it takes the badge's look with it (nothing secret: text, link, size, colours, icon).
    ...(idx?.badge && typeof idx.badge === "object" ? { badge: idx.badge } : {}),
    // A paid self-edit website is built by the tracking page: it takes the package's settings with it.
    ...(d.paidAt && d.plan === "self" && isPkg(d.pkg) ? { pkgDef: (() => { const af = idx?.pdefs?.[t.kind]?.adminfeat; return af?.on === false ? null : af?.v || {}; })() } : {}),
    plan: d.paidAt ? d.plan : null, paid: d.paidAt ? { at: d.paidAt, amount: d.paid?.amount || 0, gw: d.paid?.gw || "", ...(d.paid?.coupon?.code ? { coupon: { code: String(d.paid.coupon.code), pct: +d.paid.coupon.pct || 0, full: +d.paid.coupon.full || 0 } } : {}) } : null,
    // Purchase details (and the bill): each payment, with the bill's look from Project defaults → DIY → Invoice.
    ...(d.paidAt && d.paid ? (() => {
      const plan = (d.paid.upgrade ? "Self edit" : d.plan === "self" ? "Self edit" : "Assist") + " plan" + (isPkg(d.pkg) ? " · " + DIY_PKG_NAME[d.pkg as DiyPkg] + " package" : "") + " — " + (DQ_LABEL[String(t.kind)] || "Website");
      const extra = [...(d.paid.upgrade ? [{ ...d.paid.upgrade, what: "Switch to Assist" }] : []), ...(Array.isArray(d.paid.more) ? d.paid.more.map((m: any) => ({ ...m, what: "More change requests" })) : [])];
      const how = (g: string) => (PG[g] ? PG[g].name : g === "studio" ? "Paid to the studio directly" : "");
      const first = { what: plan, amount: Math.max(0, (+d.paid.amount || 0) - extra.reduce((a: number, x: any) => a + (+x.amount || 0), 0)), at: String(d.paidAt), how: how(String(d.paid.gw || "")) };
      return { purchases: [first, ...extra.map((x: any) => ({ what: String(x.what), amount: +x.amount || 0, at: String(x.at || d.paidAt), how: how(String(x.gw || "")) }))], invoice: cleanInvoice(idx?.prefs?.design?.invoice) || null, billTo: { name: String(t.name || ""), email: String(t.email || "") } };
    })() : {}),
    released: d.releasedAt || null, declined: d.declinedAt || null, waived: !!d.payWaived && !d.paidAt, ...(d.payWaived && !d.paidAt && isPkg(d.payWaived.pkg) ? { waivedPkg: d.payWaived.pkg } : {}), brief: briefOut(d), choiceAt: d.choiceAt || null, upgradedAt: d.upgradedAt || null,
    // Self edit, paid: switching to Assist costs the difference.
    ...(d.paidAt && d.plan === "self" ? { upgrade: Math.max(0, stdPrice("studio", t.kind, own) - stdPrice("self", t.kind, own)) } : {}),
    choice: d.choice === "studio" || d.choice === "self" ? d.choice : null, auto: d.auto && typeof d.auto === "object" ? { state: String(d.auto.state || ""), pct: +d.auto.pct || 0, step: String(d.auto.step || "").slice(0, 120), err: String(d.auto.err || "").slice(0, 300) } : null,
    ...(d.paidAt && d.plan === "self" && /^https:\/\//.test(String(d.admin || "")) ? { admin: subMove(String(d.admin), pretty) } : {}),
    ...(d.paidAt && d.plan === "self" && d.domain?.status === "connected" ? { domain: String(d.domain.name) } : {}),
    ...(d.paidAt ? await diyExtras(env, id, t, d) : {}),
    ...(sub ? { design: { answers: JSON.parse(sub.answers || "{}"), copy: JSON.parse(sub.copy || "{}"), ...(sub.logo ? { logo: sub.logo } : {}), ...(Object.keys(pics).length ? { pics } : {}) } } : {}),
  });
}
/** The customer's submission, for a step on their tracking page: by its number and the key their page holds. */
async function diyByKey(env: Env, id: string, q: any): Promise<any | null> {
  const num = Math.floor(+String(q?.num ?? "").replace(/^DIY_?/i, "")) || 0; if (!num) return null;
  const t: any = await env.DB.prepare("select * from diy_track where studio = ? and num = ?").bind(id, num).first();
  return t && String(q?.k || "") === (await diyKey(env, id, num, String(t.email))) ? t : null;
}
/** The Studio's own prices (Settings → DIY payments, kept in its studio.json), else the standard ones. */
async function diyPrices(env: Env, id: string): Promise<DiyPrices | undefined> { const idx = await studioIndex(env, id).catch(() => null); return cleanDiyPrices(idx?.prefs?.design?.prices); }
/** The Studio's coupon codes (Settings → DIY payments, kept in its studio.json), and the one a customer typed, if it is one of them. */
async function diyCoupon(env: Env, id: string, code: unknown): Promise<{ code: string; pct: number } | null> {
  const c = couponCode(code); if (!c) return null;
  const idx = await studioIndex(env, id).catch(() => null);
  return (cleanDiyCoupons(idx?.prefs?.design?.coupons) || []).find((x) => x.code === c) || null;
}
/** A coupon checked for a first payment (the plan and package chosen): the total, what comes off, what is left. Nothing is kept. */
async function diyCouponCheck(env: Env, id: string, req: Request): Promise<Response> {
  await ensure(env);
  const q: any = await req.json().catch(() => ({})), t = await diyByKey(env, id, q); if (!t) return err(404, "We couldn't find that. Open your tracking page again.");
  const d = diyData(t); if (d.paidAt) return err(409, "This is already paid.");
  if (q.plan !== "self" && q.plan !== "studio") return err(400, "Choose how your website is edited first.");
  const cp = await diyCoupon(env, id, q.code); if (!cp) return err(404, "That coupon code isn't valid.");
  const pkg: DiyPkg = isPkg(q.pkg) ? q.pkg : "basic", pr = await diyPrices(env, id), full = stdPrice(q.plan, t.kind, pr) + diyPkgPrice(pkg, t.kind, pr);
  if (!(full > 0)) return err(400, "There's no price for this website type.");
  return json({ ok: true, code: cp.code, pct: cp.pct, full, ...couponOff(full, cp.pct) });
}
const inr = (rupees: number) => "₹" + rupees.toLocaleString("en-IN");
/** Emails, best effort: the Studio's owners and (when given) the customer. */
async function diyMail(env: Env, id: string, toOwners: { subject: string; html: string; from?: string } | null, toCustomer: { to: string; subject: string; html: string; from?: string } | null) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) return;
  try {
    if (toOwners) { const owners = ((await env.DB.prepare("select email from members where scope = ? and role in ('owner', 'partner') order by role = 'owner' desc limit 3").bind("studio:" + id).all()).results || []).map((r: any) => r.email as string); if (owners.length) await sendMail(env, owners, toOwners.subject, toOwners.html, undefined, toOwners.from); }
    if (toCustomer && EMAIL_RE.test(toCustomer.to)) await sendMail(env, toCustomer.to, toCustomer.subject, toCustomer.html, undefined, toCustomer.from);
  } catch { /* the change is kept either way */ }
}
/** Starts the payment for the plan the customer chose (the amount comes from DIY_PRICES, never the page). */
async function diyPayStart(env: Env, id: string, req: Request): Promise<Response> {
  await ensure(env);
  const q: any = await req.json().catch(() => ({})), t = await diyByKey(env, id, q); if (!t) return err(404, "We couldn't find that. Open your tracking page again.");
  const d = diyData(t), up = q.plan === "upgrade", more = q.plan === "more";
  if (d.declinedAt) return err(410, "This project has been declined.");
  if (q.gw === "waived") {
    if (!d.payWaived || d.paidAt || (q.plan !== "self" && q.plan !== "studio")) return err(409, "Choose a plan and pay with one of the ways shown.");
    await diyStudioPaid(env, id, t, q.plan, "payment received", isPkg(d.payWaived?.pkg) ? d.payWaived.pkg : isPkg(q.pkg) ? q.pkg : "basic");
    return json({ ok: true, done: true });
  }
  if (more) {
    if (!d.paidAt) return err(409, "Choose how your website is edited and pay first.");
    const used: any = await env.DB.prepare("select count(*) n from diy_notes where studio = ? and num = ? and who = 'customer'").bind(id, t.num).first();
    if ((used?.n || 0) < diyMax(d)) return err(409, "You still have change requests left.");
  }
  if (!more && (up ? !(d.paidAt && d.plan === "self") : !!d.paidAt)) return err(409, up ? "Only a paid self-edit website can switch to Assist." : "This is already paid.");
  const plan = (up ? "studio" : more ? (d.plan === "self" ? "self" : "studio") : q.plan === "self" || q.plan === "studio" ? q.plan : "") as DiyPlan; if (!plan) return err(400, "Choose how your website is edited.");
  // The add-on package is paid with the plan (the first payment only); Basic is ₹0 unless the Studio priced it.
  const pkg: DiyPkg = isPkg(q.pkg) ? q.pkg : "basic";
  const pr = await diyPrices(env, id), full = more ? DIY_MORE.price : up ? stdPrice("studio", t.kind, pr) - stdPrice("self", t.kind, pr) : stdPrice(plan, t.kind, pr) + diyPkgPrice(pkg, t.kind, pr); if (!(full > 0)) return err(400, up ? "There's nothing more to pay for Assist." : "There's no price for this website type.");
  // A coupon (the first payment only): its percentage comes off the whole total. 100%: nothing to pay, the plan is on at once.
  let cp: { code: string; pct: number; off: number; full: number } | null = null, rupees = full;
  if (q.coupon && !more && !up) {
    const c = await diyCoupon(env, id, q.coupon); if (!c) return err(404, "That coupon code isn't valid.");
    const o = couponOff(full, c.pct); cp = { code: c.code, pct: c.pct, off: o.off, full }; rupees = o.pay;
    if (rupees <= 0) {
      const dn = await diyStudioPaid(env, id, t, plan, `coupon ${c.code}`, pkg, { amount: 0, gw: "coupon", coupon: cp });
      await diyMail(env, id, { subject: `${diyCode(t.num)} used coupon ${c.code} (100% off): nothing to pay`.slice(0, 150), html: WRAP(`<p style="margin:0"><b>${hesc(t.name)}</b> (${diyCode(t.num)}) used coupon <b>${hesc(c.code)}</b>: 100% off ${inr(full)}, so nothing was paid. Plan: ${plan === "self" ? "Self edit" : "Assist"}${isPkg(dn?.pkg) ? `, ${DIY_PKG_NAME[dn.pkg as DiyPkg]} package` : ""}.</p>`) }, null);
      return json({ ok: true, done: true, coupon: cp });
    }
  }
  // Editing it themselves is paid at once (the website is then built and put online by itself); "we edit it" once it's approved.
  const g = String(q.gw || ""); if (!PG[g]) return err(400, "Choose a way to pay.");
  const z = await getOwnSetting(env, "studio:" + id, g).catch(() => null); if (!pgReady(g, z)) return err(404, "That way to pay isn't set up.");
  if (!PG[g].inr && !PG_CUR.includes("INR")) return err(400, `${PG[g].name} can't take rupees here.`);
  const n: any = await env.DB.prepare("select count(*) n from payments where site = ? and created_at > ?").bind("diy:" + id, new Date(Date.now() - 3600_000).toISOString()).first();
  if ((n?.n || 0) >= 100) return err(429, "Too many payments were started. Please try again in a while.");
  const code = diyCode(t.num), no = code.replace("_", "-") + "-" + (more ? "M" + (Date.now() % 100000) : up ? "U" : plan === "self" ? "S" : "P"), amount = rupees * 100;
  // Back to the tracking page after the gateway's own page (Razorpay opens over the page instead).
  let back = ""; if (g !== "rz") { let b: URL | null = null; try { b = new URL(String(q.back || "")); } catch { /* none */ } if (!b || b.protocol !== "https:" && b.hostname !== "127.0.0.1" && b.hostname !== "localhost") return err(400, "Where should the payment come back to?"); back = b.origin + b.pathname + "?diytrack=" + String(t.num).padStart(4, "0") + "&k=" + String(q.k) + "&paid=" + g; }
  const id2 = no + "-" + Array.from(crypto.getRandomValues(new Uint8Array(5)), (x) => x.toString(16).padStart(2, "0")).join("");
  const sub: any = t.qid ? await env.DB.prepare("select person, phone from design_queries where studio = ? and id = ?").bind(id, t.qid).first().catch(() => null) : null;
  const E = await studioMails(env, id).catch(() => null), sn = oneLine(String(E?.name || "")) || "Website";
  let made: { ref: string; out: any };
  try { made = await pgStart(g, z, { no, id: id2, amount, cur: "INR", back, name: sn, cust: { name: oneLine(String(sub?.person || "")).slice(0, 100), email: String(t.email), phone: String(sub?.phone || q.phone || "").slice(0, 30) } }); }
  catch (e: any) { return err(e instanceof PgError && !e.keys && /needs a/.test(e.message) ? 400 : 502, e instanceof PgError ? e.message : `${PG[g].name} couldn't start the payment just now. Please try again.`); }
  await env.DB.prepare("insert into payments (rz_order, site, order_no, amount, status, created_at) values (?, ?, ?, ?, 'created', ?)").bind(made.ref, "diy:" + id, code + ":" + (more ? "more" : up ? "upgrade" : plan + ":" + pkg + (cp ? `:${cp.code}-${cp.pct}-${cp.full}` : "")), amount, new Date().toISOString()).run();
  return json({ ...made.out, ref: made.ref, amount, currency: "INR", name: sn, plan, ...(more || up ? {} : { pkg }), ...(cp ? { coupon: cp } : {}) });
}
/** The payment came back: the gateway itself is asked (Razorpay: its signature is checked). Paid in full → the plan is on. */
async function diyPayDone(env: Env, id: string, req: Request): Promise<Response> {
  await ensure(env);
  const q: any = await req.json().catch(() => ({})), t = await diyByKey(env, id, q); if (!t) return err(404, "We couldn't find that. Open your tracking page again.");
  const ref = String(q.ref || ""), row: any = await env.DB.prepare("select order_no, amount, status from payments where rz_order = ? and site = ?").bind(ref, "diy:" + id).first();
  // Already paid: a return from any payment but a switch to Assist just says so (an open page may check again).
  { const d1 = diyData(t), on = String(row?.order_no || ""); if (d1.paidAt && !(on === diyCode(t.num) + ":upgrade" && d1.plan === "self") && !(on === diyCode(t.num) + ":more" && row?.status !== "paid")) return json({ ok: true, again: true }); }
  if (!row || !String(row.order_no).startsWith(diyCode(t.num) + ":")) return err(400, "The payment couldn't be confirmed. If money left your account, contact us with your DIY number.");
  const kindOf = String(row.order_no).split(":")[1], paidPkg = String(row.order_no).split(":")[2], up = kindOf === "upgrade", moreReq = kindOf === "more", d0 = diyData(t);
  // (a coupon used for this payment was kept with it when it started: CODE-percent-full price)
  const cpm = /^([A-Z0-9]{3,20})-(\d{2,3})-(\d{1,8})$/.exec(String(row.order_no).split(":")[3] || ""), paidCp = cpm ? { code: cpm[1], pct: +cpm[2], full: +cpm[3], off: +cpm[3] - row.amount / 100 } : null;
  if (moreReq ? row.status === "paid" : up ? d0.plan === "studio" : !!d0.paidAt) return json({ ok: true, again: true });
  const plan = (up ? "studio" : moreReq ? d0.plan === "self" ? "self" : "studio" : kindOf) as DiyPlan, g = ref.startsWith("cf:") ? "cf" : ref.startsWith("pe:") ? "pe" : ref.startsWith("st:") ? "st" : ref.startsWith("pp:") ? "pp" : "rz";
  const z = await getOwnSetting(env, "studio:" + id, g).catch(() => null); if (!z) return err(400, "The payment couldn't be confirmed just now.");
  let pid = "";
  if (g === "rz") {
    const want = z.secret ? hex((await hmac(z.secret, ref + "|" + String(q.rz_payment || ""))).buffer as ArrayBuffer) : "";
    if (!want || want !== String(q.rz_sig || "")) return err(400, "The payment couldn't be confirmed. If money left your account, contact us with your DIY number.");
    pid = String(q.rz_payment || "").slice(0, 60);
  } else {
    let got: { paid: boolean; id: string };
    try { got = await pgCheck(g, z, ref.slice(3), row.amount, "INR"); } catch { return err(502, `We couldn't reach ${PG[g].name} to confirm the payment. Please try again in a moment.`); }
    if (!got.paid) return err(402, "The payment hasn't gone through. If money left your account, it is usually returned by the bank; or try again.");
    pid = got.id.slice(0, 60);
  }
  await env.DB.prepare("update payments set status = 'paid' where rz_order = ?").bind(ref).run();
  if (moreReq) {
    const dm = (await diySet(env, id, t.num, { extraReq: (+d0.extraReq || 0) + DIY_MORE.requests, paid: { ...(d0.paid || {}), amount: (+d0.paid?.amount || 0) + row.amount / 100, more: [...(Array.isArray(d0.paid?.more) ? d0.paid.more : []), { amount: row.amount / 100, gw: g, ref, pid, at: new Date().toISOString() }] } })) || {};
    await diyMarkProjectPaid(env, id, t.num, dm).catch(() => {});
    await diyMail(env, id, await dmail(env, id, "diyMore", { name: String(t.name), code: diyCode(t.num), amount: inr(row.amount / 100), gateway: PG[g].name, count: String(DIY_MORE.requests) }, {}, { subject: `${diyCode(t.num)} bought ${DIY_MORE.requests} more change requests: ${inr(row.amount / 100)}`.slice(0, 150), html: WRAP(`<p style="margin:0"><b>${hesc(t.name)}</b> (${diyCode(t.num)}) paid <b>${inr(row.amount / 100)}</b> through ${PG[g].name} for ${DIY_MORE.requests} more change requests.</p>`) }), null);
    return json({ ok: true, plan: plan, more: true });
  }
  const at = new Date().toISOString(), d = (await diySet(env, id, t.num, up ? { plan, choice: "studio", upgradedAt: at, approvedAt: null, approvedBy: null, releasedAt: null, paid: { ...(d0.paid || {}), amount: (+d0.paid?.amount || 0) + row.amount / 100, upgrade: { amount: row.amount / 100, gw: g, ref, pid, at } } } : { plan, choice: plan, choiceAt: d0.choiceAt || at, paidAt: at, ...(isPkg(paidPkg) ? { pkg: paidPkg } : {}), paid: { amount: row.amount / 100, gw: g, ref, pid, ...(paidCp ? { coupon: paidCp } : {}) } })) || {};
  if (plan === "studio") await diyEnsurePreview(env, id, t, d).catch(() => {});
  await diyMarkProjectPaid(env, id, t.num, d).catch(() => {});
  if (plan === "self" && !up && !d.deployedAt) await diySet(env, id, t.num, { auto: { state: "queued", pct: 0, step: "Waiting to start", at } });
  // Editing it themselves: the customer becomes an Administrator of their site's admin page (signed in with this email).
  if (plan === "self" && /^[a-z0-9][a-z0-9-]{0,59}$/.test(String(d.site || ""))) await env.DB.prepare("insert into members (scope, email, role) values (?, ?, 'owner') on conflict (scope, email) do update set role = 'owner'").bind("site:" + d.site, String(t.email).toLowerCase()).run().catch(() => {});
  const code = diyCode(t.num), E = await studioMails(env, id).catch(() => null), sn = oneLine(String(E?.name || "")) || "our studio", amt = inr(row.amount / 100) + (paidCp && !up ? ` (coupon ${paidCp.code}: ${paidCp.pct}% off ${inr(paidCp.full)})` : "");
  const link = d.origin ? diyLink(d.origin, t.num, String(q.k)) : "", what = plan === "self" ? "you edit it yourself" : `${sn} Assist makes the changes for you`;
  await diyMail(env, id,
    await dmail(env, id, "diyPaidOwner", { name: String(t.name), code, amount: amt, gateway: PG[g].name, plan: up ? "switched from Self edit to Assist" : (plan === "self" ? "Self edit" : "Assist") + (isPkg(d.pkg) ? `, ${DIY_PKG_NAME[d.pkg as DiyPkg]} package` : ""), email: String(t.email), payment: pid || "", result: plan === "self" ? "the customer edits it themselves. They are now an Administrator of the site's admin page." : "you make the changes. They can send up to 3 change requests from their tracking page." }, {}, { subject: `${code} paid: ${amt} (${up ? "switched from Self edit to Assist" : plan === "self" ? "Self edit" : "Assist"})`.slice(0, 150), html: WRAP(`<p style="margin:0 0 12px"><b>${hesc(t.name)}</b> (${code}) paid <b>${amt}</b> through ${PG[g].name}: ${plan === "self" ? "the customer edits it themselves. They are now an Administrator of the site's admin page." : "you make the changes. They can send up to 3 change requests from their tracking page."}</p><p style="margin:0;color:#555">${hesc(String(t.email))}${pid ? " · payment " + hesc(pid) : ""}</p>`) }),
    { to: String(t.email), ...(await dmail(env, id, "diyPaid", { name: String(t.name), code, amount: amt, what: String(what), studio: sn, admin: plan === "self" && d.admin ? String(d.admin) : "", link: link || "" }, { admin: plan === "self" && d.admin ? dlink(String(d.admin), "Your admin page: " + String(d.admin) + ". Sign in there with this email address.", false) : "", track: dlink(link || "", "Open your tracking page") }, { subject: `Payment received for ${code}: ${t.name}`.slice(0, 150), html: WRAP(`<p style="margin:0 0 12px">Thank you! We received <b>${amt}</b> for <b>${hesc(t.name)}</b> (${code}). From now on ${what}.</p>${plan === "self" && d.admin ? `<p style="margin:0 0 12px">Your admin page: <a href="${hesc(d.admin)}">${hesc(d.admin)}</a>. Sign in there with this email address.</p>` : ""}${link ? `<p style="margin:0"><a href="${hesc(link)}">Open your tracking page</a></p>` : ""}`) })) });
  return json({ ok: true, plan });
}

/* ---- Settings → Customer Payment Record: every DIY customer who paid (each payment: the first one, a switch to Assist,
   more change requests), with its project, gateway and payment ids; the Studio's note; taking it off the list (only when
   the project is finished or deleted); and a refund to where the money came from, through the same gateway. ---- */
/** Refunds a payment in full or in part (minor units), back to the payer's own card, UPI or account. */
async function pgRefund(g: string, z: any, ref: string, pid: string, amount: number, cur: string, rid: string): Promise<{ id: string; status: string }> {
  const fail = async (r: Response) => { const j: any = await r.json().catch(() => null); const m = String(j?.error?.description || j?.message || j?.error?.message || j?.details?.[0]?.description || j?.error || "").slice(0, 200); return new Error(`${PG[g].name} didn't make the refund${m ? ": " + m : ` (error ${r.status})`}.`); };
  if (g === "rz") {
    if (!/^pay_/.test(pid)) throw new Error("This Razorpay payment has no payment id kept, so it can't be refunded from here. Refund it in the Razorpay Dashboard.");
    const r = await fetch("https://api.razorpay.com/v1/payments/" + encodeURIComponent(pid) + "/refund", { method: "POST", headers: { Authorization: "Basic " + btoa(z.keyId + ":" + z.secret), "Content-Type": "application/json" }, body: JSON.stringify({ amount, receipt: rid, notes: { ref } }) });
    if (!r.ok) throw await fail(r); const j: any = await r.json(); return { id: String(j.id || ""), status: String(j.status || "pending") };
  }
  if (g === "cf") {
    const r = await fetch(cfHost(z) + "/pg/orders/" + encodeURIComponent(ref.slice(3)) + "/refunds", { method: "POST", headers: cfHead(z), body: JSON.stringify({ refund_amount: +(amount / 100).toFixed(2), refund_id: rid, refund_note: "Refund from the Studio" }) });
    if (!r.ok) throw await fail(r); const j: any = await r.json(); return { id: String(j.cf_refund_id || j.refund_id || rid), status: String(j.refund_status || "PENDING").toLowerCase() };
  }
  if (g === "pe") {
    const r = await fetch(peHost(z) + "/payments/v2/refund", { method: "POST", headers: { Authorization: "O-Bearer " + (await peToken(z)), "Content-Type": "application/json" }, body: JSON.stringify({ merchantRefundId: rid, originalMerchantOrderId: ref.slice(3), amount }) });
    if (!r.ok) throw await fail(r); const j: any = await r.json(); return { id: String(j.refundId || rid), status: String(j.state || "PENDING").toLowerCase() };
  }
  if (g === "st") {
    if (!/^pi_/.test(pid)) throw new Error("This Stripe payment has no payment id kept, so it can't be refunded from here. Refund it in the Stripe Dashboard.");
    const r = await fetch("https://api.stripe.com/v1/refunds", { method: "POST", headers: { Authorization: "Bearer " + z.secret, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": rid }, body: new URLSearchParams({ payment_intent: pid, amount: String(amount) }).toString() });
    if (!r.ok) throw await fail(r); const j: any = await r.json(); return { id: String(j.id || ""), status: String(j.status || "pending") };
  }
  if (g === "pp") {
    if (!pid) throw new Error("This PayPal payment has no capture id kept, so it can't be refunded from here. Refund it in PayPal.");
    const r = await fetch(ppHost(z) + "/v2/payments/captures/" + encodeURIComponent(pid) + "/refund", { method: "POST", headers: { Authorization: "Bearer " + (await ppToken(z)), "Content-Type": "application/json", "PayPal-Request-Id": rid }, body: JSON.stringify({ amount: { value: (amount / 100).toFixed(2), currency_code: cur } }) });
    if (!r.ok) throw await fail(r); const j: any = await r.json(); return { id: String(j.id || ""), status: String(j.status || "pending").toLowerCase() };
  }
  throw new Error("This payment wasn't made online, so there's nothing to refund through a gateway.");
}
type PayRec = { ref: string; num: number; code: string; customer: string; email: string; kind: string; what: string; plan: string; gw: string; gwName: string; pid: string; amount: number; cur: string; at: string; project: string; projectName: string; projectState: "active" | "completed" | "deleted"; note: string; refund: any; canDelete: boolean; canRefund: boolean };
async function payRecords(env: Env, id: string): Promise<PayRec[]> {
  const idx: any = await studioIndex(env, id).catch(() => null), projects: any[] = Array.isArray(idx?.projects) ? idx.projects : [];
  const pays = new Map<string, any>(); for (const r of ((await env.DB.prepare("select rz_order, order_no, amount, status, created_at from payments where site = ?").bind("diy:" + id).all()).results || []) as any[]) pays.set(String(r.rz_order), r);
  const meta = new Map<string, any>(); for (const r of ((await env.DB.prepare("select ref, note, hidden, refund from pay_records where studio = ?").bind(id).all().catch(() => ({ results: [] }))).results || []) as any[]) meta.set(String(r.ref), r);
  const out: PayRec[] = [];
  for (const t of ((await env.DB.prepare("select num, email, name, kind, data from diy_track where studio = ? order by num desc").bind(id).all()).results || []) as any[]) {
    const d = diyData(t); if (!d.paidAt || !d.paid) continue;
    const proj = d.project ? projects.find((x) => x.id === d.project) : projects.find((x) => x?.diy?.num === t.num);
    const done = !!(d.releasedAt || (d.plan === "self" && (d.deployedAt || d.auto?.state === "done")));
    const state: PayRec["projectState"] = d.project && !proj ? "deleted" : done ? "completed" : "active";
    const first = { amount: 0, gw: String(d.paid.gw || ""), ref: String(d.paid.ref || ""), pid: String(d.paid.pid || ""), at: String(d.paidAt), what: d.paid.upgrade ? "Self edit" : d.plan === "self" ? "Self edit" : "Assist" };
    const extra = [...(d.paid.upgrade ? [{ ...d.paid.upgrade, what: "Switch to Assist" }] : []), ...(Array.isArray(d.paid.more) ? d.paid.more.map((m: any) => ({ ...m, what: "More change requests" })) : [])];
    first.amount = first.ref && pays.get(first.ref) ? +pays.get(first.ref).amount / 100 : Math.max(0, (+d.paid.amount || 0) - extra.reduce((a: number, x: any) => a + (+x.amount || 0), 0));
    for (const e of [first, ...extra]) {
      const ref = String(e.ref || (e.gw === "studio" ? "studio:" + t.num : "")); if (!ref) continue;
      const m = meta.get(ref); if (m?.hidden) continue;
      let refund: any = null; try { refund = m?.refund ? JSON.parse(m.refund) : null; } catch { refund = null; }
      const online = !!PG[String(e.gw)] && +e.amount > 0;
      out.push({ ref, num: t.num, code: diyCode(t.num), customer: String(t.name || ""), email: String(t.email || ""), kind: String(t.kind || ""), what: String(e.what), plan: d.plan === "self" ? "Self edit" : "Assist", gw: String(e.gw || ""), gwName: e.gw === "studio" ? "Marked paid in the Studio" : PG[String(e.gw)]?.name || String(e.gw || ""), pid: String(e.pid || ""), amount: +e.amount || 0, cur: "INR", at: String(e.at || d.paidAt), project: String(proj?.id || d.project || ""), projectName: String(proj?.name || t.name || ""), projectState: state, note: String(m?.note || ""), refund, canDelete: state !== "active", canRefund: online && (!refund || refund.status === "failed") });
    }
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}
async function payRecordOp(env: Env, id: string, email: string, b: any): Promise<Response> {
  await ensure(env);
  const op = String(b?.op || ""), ref = String(b?.ref || "").slice(0, 120), now = new Date().toISOString();
  if (op === "list") return json({ rows: await payRecords(env, id) });
  const rec = (await payRecords(env, id)).find((r) => r.ref === ref); if (!rec) return err(404, "That payment isn't on the list any more.");
  const keep = async (set: Record<string, unknown>) => {
    await env.DB.prepare("insert into pay_records (studio, ref, updated_at, updated_by) values (?, ?, ?, ?) on conflict (studio, ref) do nothing").bind(id, ref, now, email).run();
    for (const [k, v] of Object.entries(set)) await env.DB.prepare(`update pay_records set ${k} = ?, updated_at = ?, updated_by = ? where studio = ? and ref = ?`).bind(v, now, email, id, ref).run();
  };
  if (op === "note") { await keep({ note: String(b.note || "").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").slice(0, 2000) }); return json({ ok: true }); }
  if (op === "delete") {
    if (!rec.canDelete) return err(409, "A payment can be taken off the list only once its project is finished or deleted.");
    await keep({ hidden: 1 }); return json({ ok: true });
  }
  if (op === "refund") {
    if (!rec.canRefund) return err(409, rec.refund ? "This payment is already refunded (or a refund is on its way)." : "This payment wasn't made online, so it can't be refunded from here.");
    const minor = Math.round(rec.amount * 100), want = b.amount != null ? Math.round(+b.amount * 100) : minor;
    if (!(want > 0) || want > minor) return err(400, `Refund between ₹1 and ${inr(rec.amount)}.`);
    // one refund at a time: the row is claimed first, so a second click (or a second person) can't send another
    await env.DB.prepare("insert into pay_records (studio, ref, updated_at, updated_by) values (?, ?, ?, ?) on conflict (studio, ref) do nothing").bind(id, ref, now, email).run();
    const claim = await env.DB.prepare("update pay_records set refund = ?, updated_at = ?, updated_by = ? where studio = ? and ref = ? and (refund = '' or refund like '%\"status\":\"failed\"%')").bind(JSON.stringify({ status: "requesting", at: now, by: email }), now, email, id, ref).run();
    if (!claim?.meta?.changes) return err(409, "A refund for this payment has already been asked for.");
    const z = await getOwnSetting(env, "studio:" + id, rec.gw).catch(() => null);
    const rid = ("rf_" + ref.replace(/[^\w-]/g, "")).slice(0, 40);
    try {
      if (!z) throw new Error(`${PG[rec.gw]?.name || "The gateway"} isn't connected to the Studio any more, so the refund can't be made from here.`);
      const r = await pgRefund(rec.gw, z, ref, rec.pid, want, rec.cur, rid);
      const refund = { id: r.id, status: r.status, amount: want / 100, full: want === minor, at: now, by: email };
      await keep({ refund: JSON.stringify(refund) });
      await diyMail(env, id, await dmail(env, id, "diyRefund", { staff: String(email), amount: inr(want / 100), customer: String(rec.customer), code: String(rec.code), what: String(rec.what), gateway: String(rec.gwName), refundId: String(r.id || ""), status: String(r.status || "") }, {}, { subject: `${rec.code} refunded ${inr(want / 100)} through ${rec.gwName}`.slice(0, 150), html: WRAP(`<p style="margin:0">${hesc(email)} refunded <b>${inr(want / 100)}</b> of ${hesc(rec.customer)}'s payment (${rec.code}, ${hesc(rec.what)}) through ${hesc(rec.gwName)}. Refund id: ${hesc(r.id)} (${hesc(r.status)}). It goes back to where the money came from, usually within 5–7 working days.</p>`) }), null);
      return json({ ok: true, refund });
    } catch (e: any) {
      const msg = String(e?.message || e).slice(0, 300);
      await keep({ refund: JSON.stringify({ status: "failed", err: msg, at: now, by: email }) });
      return err(502, msg);
    }
  }
  return err(400, "Unknown request.");
}
/** A DIY project's payment marker in the Studio (paid through DIY: locked to Paid on the project card). */
const cpNote = (d: any) => { const c = d?.paid?.coupon; return c?.code ? `, coupon ${c.code}: ${c.pct}% off ₹${(+c.full || 0).toLocaleString("en-IN")}` : ""; };
const diyPayNote = (d: any) => (d?.paidAt ? { state: "paid", diy: true, note: d.paid?.gw === "coupon" ? `Nothing to pay: coupon ${d.paid?.coupon?.code || ""} (100% off ₹${(+d.paid?.coupon?.full || 0).toLocaleString("en-IN")}) on ${String(d.paidAt).slice(0, 10)} (DIY, ${d.plan === "self" ? "self edit" : "Assist"})` : d.paid?.gw === "studio" && !(+d.paid?.amount) ? `Marked paid by the Studio on ${String(d.paidAt).slice(0, 10)} (DIY, ${d.plan === "self" ? "self edit" : "Assist"}, no online payment)` : `Paid ₹${(+d.paid?.amount || 0).toLocaleString("en-IN")} through ${d.paid?.gw === "studio" ? "the Studio" : PG[String(d.paid?.gw || "rz")]?.name || "online payment"} on ${String(d.paidAt).slice(0, 10)} (DIY, ${d.plan === "self" ? "self edit" : d.upgradedAt ? "self edit, then Assist" : "Assist"}${cpNote(d)})` } : undefined);
/** When a DIY customer pays, its project in the Studio (made from it) shows Paid. */
async function diyMarkProjectPaid(env: Env, id: string, num: number, d: any) {
  const idx: any = await studioIndex(env, id); if (!idx || !Array.isArray(idx.projects)) return;
  const p = idx.projects.find((x: any) => (d.project && x.id === d.project) || x?.diy?.num === num); if (!p) return;
  p.pay = diyPayNote(d); p.diy = { ...(p.diy || { num }), plan: d.plan, ...(isPkg(d.pkg) ? { pkg: d.pkg } : {}) }; p.updatedAt = new Date().toISOString();
  await writeFile(env, "studio:" + id, "studio.json", new TextEncoder().encode(JSON.stringify(idx, null, 2)));
}
/* ---- DIY self-edit, put online by itself: the customer's own tracking page builds the website (the same way the Studio does)
   and this database publishes it on the self-edit websites' Cloudflare account (Settings → DIY payments, normally
   "Client Shared Picaffectz") with the token it keeps for it. Steps: start (a site name, the
   customer as its Administrator, the Worker registered to it, a sign-in for the build), progress, done (the project appears in
   the Studio, the tracking page shows it online). Only for a paid self-edit plan, with the tracking key. ---- */
/** The Cloudflare account DIY self-edit websites go on: the one set in Settings → DIY payments (selfAcc), else the kept
 *  account named "Client Shared Picaffectz". Only that account, never the Studio's own: when its token isn't kept in this
 *  database, nothing is published (the Studio is told). A site already started keeps the account it started on. */
async function diySelfAccount(env: Env, id: string, d: any): Promise<{ acct: string; token: string; main: boolean; name: string } | null> {
  const tok = (a: string) => otherToken(env, a) || (a && a === env.CF_ACCOUNT ? env.CF_TOKEN || "" : "");
  if (d?.account && tok(String(d.account))) return { acct: String(d.account), token: tok(String(d.account)), main: d.account === env.CF_ACCOUNT, name: "" };
  const idx: any = await studioIndex(env, id).catch(() => null), want = idx?.prefs?.design?.selfAcc;
  const pick = (want && /^[\w-]{1,64}$/.test(String(want.id || "")) ? { id: String(want.id), name: String(want.name || "") } : null)
    || otherAccounts(env).find((a) => /client\s*shared\s*picaffectz/i.test(a.name)) || null;
  if (!pick) return null;
  const t = tok(pick.id); return t ? { acct: pick.id, token: t, main: pick.id === env.CF_ACCOUNT, name: pick.name } : null;
}
/** A site's own database on another Cloudflare account, reached through this one (see /cfx/db and the DIY build's /dqa bridge): `b` says the op. */
async function cfxDbCall(env: Env, b: any): Promise<Response> {
      // A site's own database on another Cloudflare account, reached through this one: its files read and written
      // with Cloudflare's D1 API and that account's kept token. The site's data stays in its own database; the
      // Studio's owners reach it from any device without signing in to it separately.
      const site = String(b.site || ""), op = String(b.op || "");
      let a = String(b.account || "");
      // The database the site really uses is the one at its address (b.api): when the project names another account
      // (it was moved but not published again), the kept account whose workers.dev name matches the address is used.
      const wantSub = /^https:\/\/picaffectz-db\.([a-z0-9-]+)\.workers\.dev/i.exec(String(b.api || ""))?.[1]?.toLowerCase();
      if (wantSub) {
        const kept = [...new Set([a, ...otherAccounts(env).map((x) => x.id), ...(env.CF_TOKEN && env.CF_ACCOUNT ? [env.CF_ACCOUNT] : [])].filter((x) => /^[\w-]{1,64}$/.test(x)))];
        for (const acc of kept) {
          const tk = otherToken(env, acc) || (acc === env.CF_ACCOUNT ? env.CF_TOKEN || "" : ""); if (!tk) continue;
          let sub = cfxSubs.get(acc);
          if (sub === undefined) { try { const r = await fetch("https://api.cloudflare.com/client/v4/accounts/" + acc + "/workers/subdomain", { headers: { Authorization: "Bearer " + tk } }); sub = String(((await r.json().catch(() => null)) as any)?.result?.subdomain || "").toLowerCase(); } catch { sub = ""; } cfxSubs.set(acc, sub); }
          if (sub === wantSub) { a = acc; break; }
        }
      }
      if (!/^[\w-]{1,64}$/.test(a) || !/^[a-z0-9][a-z0-9-]{0,62}$/.test(site)) return err(400, "Which site?");
      const tok = otherToken(env, a) || (a === env.CF_ACCOUNT ? env.CF_TOKEN || "" : "");
      if (!tok) return err(409, "That Cloudflare account isn't kept here yet: add it in Settings → Sites and hosting accounts.");
      const cfa = async (path: string, init: any = {}) => {
        const r = await fetch("https://api.cloudflare.com/client/v4/accounts/" + a + path, { ...init, headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" } });
        const j: any = await r.json().catch(() => null);
        if (!r.ok || !j?.success) {
          const code = +j?.errors?.[0]?.code || 0, msg = String(j?.errors?.[0]?.message || "Cloudflare answered " + r.status);
          // The token kept for that account no longer works (it was deleted, rolled or expired): say which, and how to renew it.
          if (code === 10000 || code === 9109 || /Authentication error|Invalid API Token/i.test(msg)) {
            let n = ""; try { n = String(JSON.parse(env["CFX_" + a.replace(/-/g, "_")] || "null")?.n || ""); } catch { /* none */ }
            const e: any = new Error(`Cloudflare refused the token the Studio keeps for ${n || "that account"} (it was deleted, rolled or has run out). Renew it: Settings → Hostings → Cloudflare connection → Connect another account, pick ${n || "that account"} and press Allow (or Replace token under Cloudflare accounts).`); e.cf = true; e.authGone = true; throw e;
          }
          const e: any = new Error(msg); e.cf = true; throw e;
        }
        return j.result;
      };
      // The Studio's Resend given to that account's database Worker (its STUDIO_MAIL secret), so every site there that
      // didn't choose Custom sends with it.
      if (op === "mailcopy") {
        const m = (await withStudioMail(env)) as any;
        if (m.MAIL_STUDIO !== "central") return err(409, "The Studio has no email to share yet: fill in Settings → Project defaults → Studio → Email (Resend).");
        if (a === env.CF_ACCOUNT) return json({ ok: true, main: true });
        const sh = await pushStudioMail(env, a);
        if (!sh.shared.length) return err(502, "The Studio's email couldn't be given to that account's database. Run Update the database for that account, then try again.");
        return json({ ok: true });
      }
      let dbId = String(b.db || "");
      const rq = remoteQ(cfa, site), q = (sql: string, params: unknown[] = []) => rq(dbId, sql, params);
      const bytesOf = (v: any): Uint8Array => Array.isArray(v) ? new Uint8Array(v) : typeof v === "string" ? Uint8Array.from(atob(v), (c) => c.charCodeAt(0)) : v && Array.isArray(v.data) ? new Uint8Array(v.data) : new Uint8Array(0);
      const hex = (u: Uint8Array) => { let s = ""; for (let i = 0; i < u.length; i++) s += (u[i] < 16 ? "0" : "") + u[i].toString(16); return s; };
      const b64 = (u: Uint8Array) => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
      const S2 = "site:" + site, path = String(b.path || "");
      try {
        if (!/^[\w-]{1,64}$/.test(dbId)) {
          const list = (await cfa(`/d1/database?name=${encodeURIComponent(CFDB_WORKER_NAME)}`)) || [];
          dbId = String(list.find((d: any) => d.name === CFDB_WORKER_NAME)?.uuid || "");
          if (!dbId) return err(404, "No Studio database on that Cloudflare account.");
        }
        if (op === "list") {
          const pre = String(b.prefix || "");
          return json({ db: dbId, paths: (await q("select path from files where scope = ? and substr(path, 1, ?) = ? order by path", [S2, pre.length, pre])).map((r) => r.path) });
        }
        if (op === "meta") return json({ db: dbId, meta: (await q("select sha, updated_at from files where scope = ? and path = ?", [S2, path]))[0] || null });
        if (op === "get") {
          if (!pathOk(path)) return err(400, "Bad file name.");
          const f = (await q("select sha, size, parts, type, updated_at from files where scope = ? and path = ?", [S2, path]))[0];
          if (!f) return json({ db: dbId, file: null });
          if (+f.parts === 0) {
            // in that account's media bucket
            const bucket = await acctMedia(cfa, a), r = bucket ? await r2Obj(a, tok, bucket, mediaKey(S2, path)).catch(() => null) : null;
            if (!r || !r.ok) return err(502, "That file is in the account's media storage (R2) and couldn't be read from there" + (r ? " (" + r.status + ")" : "") + ". The token kept for that account needs R2 read and write permission.");
            return json({ db: dbId, file: { b64: b64(new Uint8Array(await r.arrayBuffer())), sha: f.sha, type: f.type, updated_at: f.updated_at } });
          }
          const parts = (await q("select data from chunks where scope = ? and path = ? order by n", [S2, path])).map((r) => bytesOf(r.data));
          const all = new Uint8Array(parts.reduce((x, y) => x + y.length, 0)); let o = 0; for (const x of parts) { all.set(x, o); o += x.length; }
          return json({ db: dbId, file: { b64: b64(all), sha: f.sha, type: f.type, updated_at: f.updated_at } });
        }
        if (op === "put") {
          if (!pathOk(path)) return err(400, "Bad file name.");
          const bytes = bytesOf(String(b.b64 || ""));
          if (b.sha) { const cur = (await q("select sha from files where scope = ? and path = ?", [S2, path]))[0]; if (cur && cur.sha !== String(b.sha)) return err(409, "The file changed since it was loaded."); }
          const s = "c" + (await sha1(bytes));
          // Site media goes to that account's bucket when its database Worker has one connected; if the bucket doesn't
          // take it (the kept token may not have R2 permission), the file goes to the database as before.
          if (isSiteMedia(S2, path)) {
            const bucket = await acctMedia(cfa, a);
            const r = bucket ? await r2Obj(a, tok, bucket, mediaKey(S2, path), { method: "PUT", body: bytes, headers: { "Content-Type": typeOf(path) } }).catch(() => null) : null;
            if (r && r.ok) {
              await q("insert into files (scope, path, sha, size, parts, type, updated_at) values (?, ?, ?, ?, ?, ?, ?) on conflict (scope, path) do update set sha = excluded.sha, size = excluded.size, parts = excluded.parts, type = excluded.type, updated_at = excluded.updated_at", [S2, path, s, bytes.length, 0, typeOf(path), new Date().toISOString()]);
              await q("delete from chunks where scope = ? and path = ?", [S2, path]);
              return json({ db: dbId, sha: s, media: true });
            }
          }
          // Chunks first (unhex keeps the bytes exact through the API), then the file's row, then any old extra chunks.
          let size = 700_000, n = Math.max(1, Math.ceil(bytes.length / size)), lit = false;
          const putChunk = async (i: number) => {
            const part = bytes.slice(i * size, (i + 1) * size);
            if (lit) await q(`insert into chunks (scope, path, n, data) values (?, ?, ?, X'${hex(part)}') on conflict (scope, path, n) do update set data = excluded.data`, [S2, path, i]);
            else await q("insert into chunks (scope, path, n, data) values (?, ?, ?, unhex(?)) on conflict (scope, path, n) do update set data = excluded.data", [S2, path, i, hex(part)]);
          };
          try { for (let i = 0; i < n; i++) await putChunk(i); }
          catch (e: any) { if (!/unhex|no such function/i.test(String(e?.message))) throw e; lit = true; size = 40_000; n = Math.max(1, Math.ceil(bytes.length / size)); for (let i = 0; i < n; i++) await putChunk(i); }
          await q("insert into files (scope, path, sha, size, parts, type, updated_at) values (?, ?, ?, ?, ?, ?, ?) on conflict (scope, path) do update set sha = excluded.sha, size = excluded.size, parts = excluded.parts, type = excluded.type, updated_at = excluded.updated_at", [S2, path, s, bytes.length, n, typeOf(path), new Date().toISOString()]);
          await q("delete from chunks where scope = ? and path = ? and n >= ?", [S2, path, n]);
          return json({ db: dbId, sha: s });
        }
        if (op === "enq") {
          // The site's enquiries (business sites): list, change status, delete.
          const sub = String(b.sub || "list");
          if (sub === "list") return json({ db: dbId, rows: (await q("select id, site, data, page, status, created_at from enquiries where site = ? order by created_at desc limit 500", [site])).map((r: any) => { let d = {}; try { d = JSON.parse(r.data); } catch { /* kept as is */ } return { ...r, data: d }; }) });
          const id = Number(b.id); if (!Number.isInteger(id)) return err(400, "Which enquiry?");
          if (sub === "paid") { const rw = (await q("select data from enquiries where id = ? and site = ?", [id, site]))[0] as any; if (!rw) return err(404, "Not found."); const d = JSON.parse(rw.data); if (!d.order_no) return err(400, "That isn't an order."); if (b.paid) d._paid = "yes"; else delete d._paid; await q("update enquiries set data = ? where id = ? and site = ?", [JSON.stringify(d), id, site]); return json({ db: dbId, ok: true }); }
          if (sub === "status") { const st = String(b.status || ""); if (!["new", "read", "replied", "archived", "accepted", "preparing", "ready", "out", "done", "cancelled"].includes(st)) return err(400, "Unknown status."); await q("update enquiries set status = ? where id = ? and site = ?", [st, id, site]); return json({ db: dbId, ok: true }); }
          if (sub === "delete") { await q("delete from enquiries where id = ? and site = ?", [id, site]); return json({ db: dbId, ok: true }); }
          return err(400, "Unknown operation.");
        }
        // Analytics housekeeping for a site on another account: its not-counted addresses, and clearing what was counted.
        if (op === "an") { try { return json({ db: dbId, ...(await anHousekeeping(q, site, String(b.sub || ""), b, String(b._me || ""))) }); } catch (e: any) { if (e?.status) return err(e.status, e.message); throw e; } }
        if (op === "stats") return json({ db: dbId, stats: await siteStats(q, site, { days: +b.days || 30, from: b.from, to: b.to, tz: +b.tz || 0, top: +b.top || 15 }) });
        if (op === "live") {
          // Live analytics for a site on another account (no stream through here: one answer, the page asks again shortly).
          const now = Date.now(), since = +b.since > now - 3_600_000 && +b.since <= now ? +b.since : now - 60_000;
          const hits = await q("select ts, path, cc, dev, ref, src from hits where site = ? and day >= ? and ts > ? order by ts limit 100", [site, dayOf(since), since]);
          const a: any = (await q("select count(distinct vh) n, count(*) v from hits where site = ? and day >= ? and ts > ?", [site, dayOf(now - 300_000), now - 300_000]))[0] || {};
          const h: any = (await q("select count(*) v from hits where site = ? and day >= ? and ts > ?", [site, dayOf(now - 1_800_000), now - 1_800_000]))[0] || {};
          return json({ db: dbId, hits, now, cur: hits.length ? +hits[hits.length - 1].ts : since, active: +a.n || 0, views5: +a.v || 0, views30: +h.v || 0 });
        }
        if (op === "mem") {
          // The site's sign-in emails (its editors): list, add, remove.
          const sub = String(b.sub || "list");
          // Asked by a Studio: its Administrators among the site's people are marked as provider access (hidden from the site's own people).
          if (b._studio) { try { for (const o of await studioOwners(env, String(b._studio))) await q("insert into studio_access (scope, email) select ?1, ?2 where exists (select 1 from members where scope = ?1 and email = ?2) on conflict (scope, email) do nothing", [S2, o]); } catch { /* that database isn't updated yet */ } }
          if (sub === "list") {
            let prov: string[] = []; try { prov = ((await q("select email from studio_access where scope = ?", [S2])) as any[]).map((r) => String(r.email)); } catch { /* not updated yet */ }
            return json({ db: dbId, rows: ((await q("select email, role from members where scope = ? order by email", [S2])) as any[]).map((r) => (prov.includes(String(r.email)) ? { ...r, studio: true } : r)) });
          }
          const e = String(b.email || "").trim().toLowerCase(); if (!emailOk(e)) return err(400, "Enter a valid email.");
          if (sub === "add") { await q("insert into members (scope, email, role) values (?, ?, 'owner') on conflict (scope, email) do nothing", [S2, e]); return json({ db: dbId, ok: true }); }
          if (sub === "remove") { await q("delete from members where scope = ? and email = ?", [S2, e]); await q("delete from studio_access where scope = ? and email = ?", [S2, e]).catch(() => {}); return json({ db: dbId, ok: true }); }
          return err(400, "Unknown operation.");
        }
        if (op === "mail") {
          // The site's own Resend key and sender, left as a pending row that the site's database encrypts and adopts on its next email.
          if (!/^re_\S{8,}$/.test(String(b.key || ""))) return err(400, "That doesn't look like a Resend API key (it starts with re_).");
          const from = String(b.from || "").trim(); if (!/^[^<>\s@]+@[^<>\s@]+\.[^<>\s@]+$|<[^<>\s@]+@[^<>\s@]+\.[^<>\s@]+>$/.test(from)) return err(400, "Enter a sender like Name <hello@your-domain.com>.");
          await q("create table if not exists settings (scope text not null, name text not null, value text not null, updated_at text not null, primary key (scope, name))");
          await q("insert into settings (scope, name, value, updated_at) values (?, 'mail!pending', ?, ?) on conflict (scope, name) do update set value = excluded.value, updated_at = excluded.updated_at", [S2, JSON.stringify({ key: String(b.key), from }), new Date().toISOString()]);
          return json({ db: dbId, ok: true });
        }
        if (op === "pdmail") {
          // The site's account is given the Studio's Resend (see mailcopy). A copy of it that an earlier build left in
          // the site's own settings is removed once that account's database is new enough to use the shared one; a
          // Resend the site chose itself (Custom) is never touched.
          const m = (await withStudioMail(env)) as any;
          if (m.MAIL_STUDIO !== "central") return err(409, "The Studio has no email to share yet: fill in Settings → Project defaults → Studio → Email (Resend).");
          if (a !== env.CF_ACCOUNT) await pushStudioMail(env, a);
          await q("create table if not exists settings (scope text not null, name text not null, value text not null, updated_at text not null, primary key (scope, name))");
          const own = (await q("select 1 from settings where scope = ? and name = 'mail'", [S2])).length > 0, copied = (await q("select 1 from settings where scope = ? and name = 'mail!copied'", [S2])).length > 0;
          if (own && !copied) return json({ db: dbId, ok: true, had: true });
          let ver = 0; try { ver = +((await (await fetch(String(b.api || "").replace(/\/+$/, "") + "/?t=" + Date.now())).json()) as any)?.v || 0; } catch { /* not reachable: treated as older */ }
          if (a === env.CF_ACCOUNT || ver >= 175) { await q("delete from settings where scope = ? and name in ('mail', 'mail!copied', 'mail!pending')", [S2]).catch(() => {}); return json({ db: dbId, ok: true }); }
          // That account's database is an older build: it gets the copy it understands, until it is updated.
          await q("insert into settings (scope, name, value, updated_at) values (?, 'mail!pending', ?, ?) on conflict (scope, name) do update set value = excluded.value, updated_at = excluded.updated_at", [S2, JSON.stringify({ key: m.RESEND_API_KEY, from: m.MAIL_FROM, copied: true }), new Date().toISOString()]);
          await q("insert into settings (scope, name, value, updated_at) values (?, 'mail!copied', '1', ?) on conflict (scope, name) do update set updated_at = excluded.updated_at", [S2, new Date().toISOString()]);
          return json({ db: dbId, ok: true });
        }
        if (op === "sdb") {
          // The site's own database there: its state ("ready" switches the site to it; it must already be bound).
          const st = String(b.state || "");
          await q("create table if not exists site_dbs (site text primary key, state text not null, at text not null)");
          if (st === "ready") await q("insert into site_dbs (site, state, at) values (?, 'ready', ?) on conflict (site) do update set state = excluded.state, at = excluded.at", [site, new Date().toISOString()]);
          return json({ db: dbId, ok: true, state: ((await q("select state from site_dbs where site = ?", [site]))[0] as any)?.state || "" });
        }
        if (op === "purge") {
          // Delete & remove, for a site whose database is on another account: every row it has there (see /sdb/purge).
          const n: Record<string, number> = {};
          const run = async (qq: (sql: string, params?: unknown[]) => Promise<any[]>, t: string, col: string) => { try { await qq(`delete from ${t} where ${col} = ?`, [col === "scope" ? S2 : site]); n[t] = (n[t] || 0) + 1; } catch { /* table not there */ } };
          // its media in that account's bucket goes too (while its files' rows are still there to say which)
          try { const bucket = await acctMedia(cfa, a); if (bucket) for (const r of await q("select path from files where scope = ? and parts = 0 limit 2000", [S2])) await r2Obj(a, tok, bucket, mediaKey(S2, String(r.path)), { method: "DELETE" }).catch(() => null); } catch { /* what is left can be removed in Cloudflare */ }
          for (const [t, col] of Object.entries(SITE_TABLES)) await run(q, t, col);
          for (const t of ["members", "settings", "role_mgmt", "workers", "repos"]) await run(q, t, "scope");
          for (const t of ["site_repos", "site_dbs"]) await run(q, t, "site");
          // and anything left in the main database there (the site's own database was used above while it was switched on)
          const rq2 = remoteQ(cfa, site), q2 = (sql: string, params: unknown[] = []) => rq2(dbId, sql, params);
          for (const [t, col] of Object.entries(SITE_TABLES)) await run(q2, t, col);
          return json({ db: dbId, ok: true, tables: n });
        }
        if (op === "delete") {
          const list = (Array.isArray(b.paths) ? b.paths : []).filter(pathOk).slice(0, 200);
          for (const x of list) { await q("delete from chunks where scope = ? and path = ?", [S2, x]); await q("delete from files where scope = ? and path = ?", [S2, x]); }
          { const media = list.filter((x: string) => isSiteMedia(S2, x)), bucket = media.length ? await acctMedia(cfa, a) : ""; if (bucket) for (const x of media) await r2Obj(a, tok, bucket, mediaKey(S2, x), { method: "DELETE" }).catch(() => null); }
          return json({ db: dbId, n: list.length });
        }
        return err(400, "Unknown operation.");
      } catch (e: any) { return err(502, "Couldn't reach the site's database on its Cloudflare account: " + (e?.message || e)); }
}
/** Who of the Studio is added to a DIY website it builds by itself: its owner only (not every Administrator), so the
 *  site's admin page lists the customer and the Studio's owner. Administrators only if the Studio has no owner. */
async function studioOwners(env: Env, id: string): Promise<string[]> {
  const rows = ((await env.DB.prepare("select email, role from members where scope = ?").bind("studio:" + id).all()).results || []) as any[];
  const pick = (f: (r: string) => boolean) => rows.filter((r) => f(String(r.role)) && emailOk(String(r.email))).map((r) => String(r.email).toLowerCase());
  const own = pick((r) => r === "owner"); return own.length ? own : pick(isAdminRole);
}
/** A self-edit website's own database on a Cloudflare account that is not the Studio's main one (normally Client Shared
 *  Picaffectz): its D1 database is made and bound to that account's database Worker with the token kept for it, its tables
 *  and people set up, and the site switched to it, so the build then writes the site there (see the /dqa "bridge" op). */
async function diyAcctDb(env: Env, id: string, t: any, d: any, A: { acct: string; token: string }): Promise<Response> {
  // Everything of a self-edit website is kept on its account (Client Shared Picaffectz): its people, its email and its
  // data. First that account's database service (needed: without it the website isn't built), then a database of the
  // website's own there (wanted: if Cloudflare won't make it, the website's data goes in that account's database).
  // A Worker may only make 50 calls out per request on Cloudflare's free plan, so the work is batched: each database
  // gets its tables in one call, and the people, the switch and the email are written straight with that account's
  // token (about 15 calls in all; one table at a time used to need over 130, and the setup stopped part-way).
  const site = String(d.auto?.site || ""), name = siteDbName(site), bind = siteDbBinding(site), S2 = "site:" + site;
  const cfa = async (path: string, init: any = {}) => {
    const r = await fetch("https://api.cloudflare.com/client/v4/accounts/" + A.acct + path, { ...init, headers: { Authorization: "Bearer " + A.token, ...(init.headers || {}) } });
    const j: any = await r.json().catch(() => null);
    if (!r.ok || !j?.success) throw new Error(j?.errors?.[0]?.message || "Cloudflare answered " + r.status);
    return j.result;
  };
  const sql = (db: string, q: string, params: unknown[] = []) => cfa(`/d1/database/${db}/query`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sql: q, params }) });
  /** A database brought up to date: every table in one call, then only the column upgrades it lacks. */
  const upToDate = async (db: string) => {
    await sql(db, CFDB_SCHEMA);
    for (const u of CFDB_UPGRADES) { let ok = true; try { await sql(db, u.probe); } catch { ok = false; } if (!ok) await sql(db, u.steps.join(";\n") + ";").catch(() => {}); }
  };
  const lit = (v: string) => "'" + v.replace(/'/g, "''") + "'";
  let api = "", st: any = null, list: any[] = [], mainId = "", old = "";
  try {
    const sub = String((await cfa("/workers/subdomain"))?.subdomain || "").toLowerCase(); if (!sub) throw new Error("that account has no workers.dev address");
    api = `https://${CFDB_WORKER_NAME}.${sub}.workers.dev`;
    st = await cfa(`/workers/scripts/${CFDB_WORKER_NAME}/settings`).catch(() => null);
    if (!st) throw new Error("the Studio's database isn't set up on that account yet (Settings → Hostings → Update the database, for that account)");
    list = (await cfa("/d1/database?per_page=100")) || [];
    const mainDb = list.find((x) => x.name === CFDB_WORKER_NAME); if (!mainDb) throw new Error("the Studio's database isn't on that account");
    mainId = String(mainDb.uuid);
    await upToDate(mainId);
    // its people: the customer and the Studio's administrators, as the site's owners (one call)
    const emails = new Set<string>([String(t.email).toLowerCase()]);
    for (const e of await studioOwners(env, id)) emails.add(e);
    await sql(mainId, [...emails].filter(emailOk).map((e) => `insert into members (scope, email, role) values (${lit(S2)}, ${lit(e)}, 'owner') on conflict (scope, email) do nothing`).join(";\n") + ";");
    // the Studio's administrators are its provider access: the customer never sees those addresses among the site's people
    { const cust = String(t.email).toLowerCase(), prov = (await studioOwners(env, id)).filter((e) => emailOk(e) && e !== cust); if (prov.length) await sql(mainId, prov.map((e) => `insert into studio_access (scope, email) values (${lit(S2)}, ${lit(e)}) on conflict (scope, email) do nothing`).join(";\n") + ";").catch(() => {}); }
    // the Studio's Resend, for its sign-in codes (that account's STUDIO_MAIL secret)
    const m = (await withStudioMail(env)) as any;
    if (m.MAIL_STUDIO === "central") {
      for (const [n, text] of [["STUDIO_MAIL", JSON.stringify({ key: m.RESEND_API_KEY, from: m.MAIL_FROM })]] as const)
        await cfa(`/workers/scripts/${CFDB_WORKER_NAME}/secrets`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: n, text, type: "secret_text" }) }).catch(() => {});
    } else old = "The Studio's Resend isn't filled in yet (Settings → Project defaults → Studio → Email (Resend)), so the website can't email sign-in codes. ";
    const hv: any = await fetch(api + "/?t=" + Date.now(), { cache: "no-store" }).then((r) => r.json()).catch(() => null);
    if (hv && +hv.v < V) old += `That account's database service is an older version (v${hv.v}, the Studio is v${V}): run Update the database for that account.`;
  } catch (e: any) {
    const why = String(e?.message || e).slice(0, 240);
    await diySet(env, id, t.num, { auto: { ...(d.auto || {}), dbNote: "The website couldn't be set up on " + A.acct + ": " + why } }).catch(() => {});
    return err(502, "The website couldn't be set up on its account: " + why);
  }
  // A database of its own there: made, connected to that account's database service, given its tables, then switched on.
  // Its data goes only there: if it can't be made, nothing is built.
  try {
    let own = list.find((x) => x.name === name);
    if (!own) {
      try { own = await cfa("/d1/database", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) }); }
      catch (e: any) { throw new Error(/limit|maximum|exceed/i.test(String(e?.message)) ? "that Cloudflare account can't hold another database (the free plan allows 10)" : String(e?.message || e)); }
    }
    const have: any[] = Array.isArray(st?.bindings) ? st.bindings : [];
    let need = have.filter((b) => /^SITE_/.test(String(b?.name))).length;
    if (!have.some((b) => b?.name === bind)) {
      const keep = have.map((b) => (b?.type === "secret_text" || b?.type === "secret_key" ? { type: "inherit", name: b.name } : b));
      const fd = new FormData();
      fd.append("settings", new Blob([JSON.stringify({ bindings: [...keep, { type: "d1", name: bind, id: own.uuid }] })], { type: "application/json" }));
      await cfa(`/workers/scripts/${CFDB_WORKER_NAME}/settings`, { method: "PATCH", body: fd });
      need++;
    }
    await upToDate(String(own.uuid));
    await sql(mainId, "create table if not exists site_dbs (site text primary key, state text not null, at text not null)");
    await sql(mainId, "insert into site_dbs (site, state, at) values (?, 'ready', ?) on conflict (site) do update set state = excluded.state, at = excluded.at", [site, new Date().toISOString()]);
    await diySet(env, id, t.num, { auto: { ...(d.auto || {}), ownDb: String(own.uuid), api, need, dbNote: old } });
    return json({ ok: true, bound: false, own: true, api, account: A.acct });
  } catch (e: any) {
    const why = String(e?.message || e).slice(0, 240);
    // Never put elsewhere (not the Studio's database, not that account's shared one): the build stops and the Studio is told.
    await diySet(env, id, t.num, { auto: { ...(d.auto || {}), api, dbNote: (old ? old + " " : "") + "Its own database couldn't be made on " + A.acct + ": " + why } }).catch(() => {});
    return err(502, "The website's own database couldn't be made: " + why);
  }
}
async function diyAuto(env: Env, id: string, req: Request): Promise<Response> {
  await ensure(env);
  const q: any = await req.json().catch(() => ({})), t = await diyByKey(env, id, q); if (!t) return err(404, "We couldn't find that. Open your tracking page again.");
  const d = diyData(t), op = String(q.op || "");
  if (!(d.paidAt && d.plan === "self")) return err(409, "This website isn't on the self-edit plan yet.");
  const A = await diySelfAccount(env, id, d);
  if (A?.main) {
    // A self-edit website never goes on the Studio's own account, so none of its data can reach the Studio's database.
    await diySet(env, id, t.num, { auto: { ...(d.auto || {}), state: "waiting", err: "We're finishing your website's setup. It will go online shortly.", dbNote: "Self-edit websites are only made on Client Shared Picaffectz, never on the Studio's own account: pick that account in Settings → Project defaults (DIY self edit account)." } }).catch(() => {});
    return err(409, "Your website is paid and queued. We're finishing its setup and it will go online shortly.");
  }
  if (!A) {
    if (d.auto?.state !== "waiting") { await diySet(env, id, t.num, { auto: { ...(d.auto || {}), state: "waiting", err: "We're finishing your website's setup. It will go online shortly." } }); await diyMail(env, id, await dmail(env, id, "diyWaiting", { name: String(t.name), code: diyCode(t.num) }, {}, { subject: `${diyCode(t.num)} is waiting: self-edit account not connected`, html: WRAP(`<p style="margin:0">${hesc(t.name)} (${diyCode(t.num)}) is paid for self edit, but it can't be put online by itself: the Studio's database keeps no token for the self-edit websites' Cloudflare account (Client Shared Picaffectz). Keep that account's token in Settings → Hostings → Publish from any device; the customer's tracking page then finishes it.</p>`) }), null); }
    return err(409, "Your website is paid and queued. We're finishing its setup and it will go online shortly.");
  }
  const now = new Date().toISOString(), email = String(t.email).toLowerCase(), api = new URL(req.url).origin;
  if (op === "start") {
    let site = String(d.auto?.site || "");
    if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(site)) {
      const base = (String(t.name || "site").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32) || "site").replace(/^-/, "");
      for (let i = 0; i < 50; i++) {
        const c = i ? base + "-" + (i + 1) : base;
        const used = (await env.DB.prepare("select 1 from members where scope = ? limit 1").bind("site:" + c).first()) || (await env.DB.prepare("select 1 from workers where worker = ? or worker like ? limit 1").bind(c, "%/" + c + "@%").first());
        if (!used) { site = c; break; }
      }
      if (!site) return err(409, "Couldn't find a free name for the website.");
    }
    // The customer and the Studio's owners run the site; its Worker is registered to it, so the build may publish it.
    await env.DB.prepare("insert into members (scope, email, role) values (?, ?, 'owner') on conflict (scope, email) do update set role = 'owner'").bind("site:" + site, email).run();
    for (const e of await studioOwners(env, id)) await env.DB.prepare("insert into members (scope, email, role) values (?, ?, 'owner') on conflict (scope, email) do nothing").bind("site:" + site, e).run();
    await markStudioAccess(env, "site:" + site, (await studioOwners(env, id)).filter((e) => e !== email));
    // registered the way publishing checks it: "<worker>" on the main account, "<account>/<worker>@<scope>" on another
    await env.DB.prepare("insert into workers (worker, scope) values (?, ?) on conflict (worker) do update set scope = excluded.scope").bind(A.main ? site : A.acct + "/" + site + "@site:" + site, "site:" + site).run();
    await diySet(env, id, t.num, { site, account: A.acct, service: site, auto: { state: "building", pct: Math.max(2, +d.auto?.pct || 0), step: "Starting", site, at: d.auto?.at || now } });
    return json({ ok: true, site, worker: site, account: A.acct, main: A.main, api, email, token: await sessionFor(env, email) });
  }
  // The website's own database (pcz-site-<site>) on the Studio's account, connected to this database Worker without
  // re-uploading its code: its settings get one more D1 binding, every other binding kept as it is.
  if (op === "db") {
    const site = String(d.auto?.site || ""); if (!site) return err(409, "Start first.");
    // a site's own D1 database is bound to this database Worker, so only on the account this Worker runs on;
    // elsewhere the website keeps its rows in the Studio's database (the builder carries on without it)
    if (!A.main) return diyAcctDb(env, id, t, d, A);
    const cfx = async (path: string, init: any = {}) => { const r = await fetch("https://api.cloudflare.com/client/v4/accounts/" + env.CF_ACCOUNT + path, { ...init, headers: { Authorization: "Bearer " + env.CF_TOKEN, ...(init.headers || {}) } }); const j: any = await r.json().catch(() => null); if (!r.ok || !j?.success) throw new Error(j?.errors?.[0]?.message || "Cloudflare answered " + r.status); return j.result; };
    try {
      if ((env as any)[siteDbBinding(site)]) return json({ ok: true, bound: true });
      const name = siteDbName(site);
      let db: any = ((await cfx(`/d1/database?name=${encodeURIComponent(name)}`)) || []).find((x: any) => x.name === name);
      if (!db) db = await cfx("/d1/database", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
      const st: any = await cfx(`/workers/scripts/${CFDB_WORKER_NAME}/settings`);
      const keep = (Array.isArray(st?.bindings) ? st.bindings : []).filter((b: any) => b?.name !== siteDbBinding(site)).map((b: any) => (b?.type === "secret_text" || b?.type === "secret_key" ? { type: "inherit", name: b.name } : b));
      const fd = new FormData();
      fd.append("settings", new Blob([JSON.stringify({ bindings: [...keep, { type: "d1", name: siteDbBinding(site), id: db.uuid }] })], { type: "application/json" }));
      await cfx(`/workers/scripts/${CFDB_WORKER_NAME}/settings`, { method: "PATCH", body: fd });
      await diySet(env, id, t.num, { auto: { ...(d.auto || {}), ownDb: db.uuid } });
      return json({ ok: true, bound: false });
    } catch (e: any) { return err(502, "The website's own database couldn't be made: " + String(e?.message || e).slice(0, 200)); }
  }
  if (op === "dbstate") {
    // On another account: its database Worker lists how many site databases it sees (its own address answers that).
    if (!A.main) { const api = String(d.auto?.api || ""), need = +d.auto?.need || 0; if (!api) return json({ bound: false }); const h: any = await fetch(api + "/?t=" + Date.now(), { cache: "no-store" }).then((r) => r.json()).catch(() => null); return json({ bound: (+h?.sites || 0) >= need }); }
    return json({ bound: !!(env as any)[siteDbBinding(String(d.auto?.site || ""))] });
  }
  // The build's reads and writes of the website's files, for a website whose own database is on another account: only this
  // website's files, in the database made for it above.
  if (op === "bridge") {
    const site = String(d.auto?.site || ""), b: any = q.b && typeof q.b === "object" ? q.b : {};
    if (A.main || !site || !d.auto?.api) return err(409, "Not on another account.");
    if (!d.auto?.ownDb) return err(409, "Its own database isn't made yet.");
    if (!["list", "meta", "get", "put", "delete"].includes(String(b.op))) return err(403, "Not allowed.");
    return cfxDbCall(env, { ...b, account: A.acct, site, api: String(d.auto.api) });
  }
  if (op === "dbready") {
    if (!A.main) { await diySet(env, id, t.num, { auto: { ...(d.auto || {}), db: "own" } }); return json({ ok: true });
    }
    const site = String(d.auto?.site || ""); if (!site || !(env as any)[siteDbBinding(site)]) return err(409, "Not connected yet.");
    await siteDbOf(env, site);
    await env.RAW.prepare("insert into site_dbs (site, state, at) values (?, 'ready', ?) on conflict (site) do update set state = 'ready', at = excluded.at").bind(site, now).run();
    return json({ ok: true });
  }
  // The website couldn't get its own database and went online on the shared one: kept for the Studio (DIY details, hosting panel).
  if (op === "dbnote") {
    const note = String(q.note || "").slice(0, 300) || "Its own database wasn't ready in time.";
    await diySet(env, id, t.num, { auto: { ...(d.auto || {}), dbNote: d.auto?.dbNote || note } });
    return json({ ok: true });
  }
  if (op === "progress") {
    if (d.auto?.state === "done") return json({ ok: true });
    await diySet(env, id, t.num, { auto: { ...(d.auto || {}), state: "building", pct: Math.max(0, Math.min(99, Math.round(+q.pct || 0))), step: String(q.step || "").slice(0, 120), err: "" } });
    return json({ ok: true });
  }
  if (op === "fail") { await diySet(env, id, t.num, { auto: { ...(d.auto || {}), state: "failed", err: String(q.err || "").slice(0, 300) } }); return json({ ok: true }); }
  if (op === "done") {
    const site = String(d.auto?.site || ""), url = String(q.url || ""), admin = String(q.admin || "");
    if (!site || !/^https:\/\//.test(url)) return err(400, "Not finished yet.");
    if (!d.auto?.ownDb || !/^https:\/\//.test(String(d.auto?.api || ""))) return err(409, "Its own database isn't made yet.");
    const content = q.content && typeof q.content === "object" ? q.content : null; const raw = content ? JSON.stringify(content) : "";
    if (raw.length > 8_000_000) return err(413, "The website's content is too large.");
    // Its address (name.picaffectz.com), when the Studio has them: shown on the project, in the emails and on the tracking page.
    await diySet(env, id, t.num, { url }).catch(() => null);
    let subWhy = "";
    let sub = await subEnsure(env, id, t.num, (w) => { subWhy = w; }).catch((e: any) => { subWhy = "error: " + String(e?.message || e).slice(0, 160); return ""; }), shown = sub ? `https://${sub}/` : url;
    // The project in the Studio, linked to the live site (as if it had been published from the Studio).
    let pid = String(d.project || "");
    const idx: any = await studioIndex(env, id).catch(() => null);
    if (idx && !pid) {
      pid = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      const meta: any = { id: pid, name: String(t.name || site).slice(0, 120), template: String(t.kind), category: idx.categories?.[0]?.id || "", client: String(t.name || "").slice(0, 120), notes: "Made by itself from " + diyCode(t.num) + " (self edit)", status: "published", createdAt: now, updatedAt: now, contentAt: now, version: 1, summary: String(q.summary || "").slice(0, 300), exports: [{ at: now, version: 1, kind: "cloudflare", note: "DIY self edit", target: site }], diy: { num: t.num, plan: "self" }, host: { kind: "cloudflare", siteId: site, siteName: site, url: shown, account: A.acct, cf: { api: String(d.auto?.api || ""), site } }, pay: diyPayNote(d) };
      // Only the project's entry: its content stays in the website's own database (the Studio reads it from there).
      idx.projects = [meta, ...(Array.isArray(idx.projects) ? idx.projects : [])];
      await writeFile(env, "studio:" + id, "studio.json", new TextEncoder().encode(JSON.stringify(idx, null, 2)));
    }
    if (t.qid) await env.DB.prepare("update design_queries set status = 'done' where studio = ? and id = ?").bind(id, t.qid).run().catch(() => {});
    const dd = (await diySet(env, id, t.num, { project: pid || null, confirmedAt: d.confirmedAt || now, deployedAt: d.deployedAt || now, approvedAt: d.approvedAt || now, url, ...(admin ? { admin } : {}), auto: { ...(d.auto || {}), state: "done", pct: 100, step: "Online", err: "" } })) || {};
    // No address on the first try (the order is only counted as existing once its project is there): once more now it is.
    if (!sub) {
      sub = await subEnsure(env, id, t.num, (w) => { subWhy = w; }).catch((e: any) => { subWhy = "error: " + String(e?.message || e).slice(0, 160); return ""; });
      if (sub) shown = `https://${sub}/`;
      else if (subWhy && subWhy !== "addresses are off" && subWhy !== "own domain connected") await diySet(env, id, t.num, { auto: { ...(dd.auto || {}), subNote: subWhy } }).catch(() => null);
    }
    const code = diyCode(t.num), E = await studioMails(env, id).catch(() => null), sn = oneLine(String(E?.name || "")) || "our studio";
    await diyMail(env, id,
      await dmail(env, id, "diyOnlineOwner", { name: String(t.name), code, url: String(shown) }, {}, { subject: `${code} is online by itself: ${t.name}`.slice(0, 150), html: WRAP(`<p style="margin:0 0 12px"><b>${hesc(t.name)}</b> (${code}, self edit) was built and published by itself at <a href="${hesc(shown)}">${hesc(shown)}</a>. It's now a project in your Studio.</p>`) }),
      { to: String(t.email), ...(await dmail(env, id, "diyOnline", { name: String(t.name), code, url: String(shown), admin: dd.admin ? subMove(String(dd.admin), sub ? shown : "") : "", studio: sn }, { adminnote: dd.admin ? `<p style="margin:0 0 12px">Edit it from your admin page: <a href="${hesc(subMove(String(dd.admin), sub ? shown : ""))}">${hesc(subMove(String(dd.admin), sub ? shown : ""))}</a> (sign in with this email). You can connect your own domain there, under Settings → Your domain.</p>` : "" }, { subject: `Your website is online: ${t.name}`.slice(0, 150), html: WRAP(`<p style="margin:0 0 12px">Your website <b>${hesc(t.name)}</b> is online at <a href="${hesc(shown)}">${hesc(shown)}</a>.</p>${dd.admin ? `<p style="margin:0 0 12px">Edit it from your admin page: <a href="${hesc(subMove(String(dd.admin), sub ? shown : ""))}">${hesc(subMove(String(dd.admin), sub ? shown : ""))}</a> (sign in with this email). You can connect your own domain there, under Settings → Your domain.</p>` : ""}<p style="margin:0">— ${hesc(sn)}</p>`) })) }).catch(() => {});
    return json({ ok: true, project: pid });
  }
  return err(400, "Unknown step.");
}
/* ---- The customer's choice before it's built: "we edit it" (paid once it's approved). ---- */
async function diyChoose(env: Env, id: string, req: Request): Promise<Response> {
  await ensure(env);
  const q: any = await req.json().catch(() => ({})), t = await diyByKey(env, id, q); if (!t) return err(404, "We couldn't find that. Open your tracking page again.");
  // Assist: once it's approved and paid, the customer submits it for release (then their website link opens and the last step ticks).
  if (q.op === "release") {
    const d = diyData(t), ok = d.paidAt && d.plan === "studio" && d.approvedAt && !(d.upgradedAt && String(d.approvedAt) <= String(d.upgradedAt));
    if (!ok) return err(409, "Your website isn't ready for release yet.");
    if (d.releasedAt) return json({ ok: true, again: true });
    const at = new Date().toISOString(); await diySet(env, id, t.num, { releasedAt: at });
    await diyMail(env, id, await dmail(env, id, "diyReleased", { name: String(t.name), code: diyCode(t.num), email: String(t.email), url: d.url ? String(d.url) : "" }, {}, { subject: `${diyCode(t.num)} submitted for release: ${t.name}`.slice(0, 150), html: WRAP(`<p style="margin:0">${hesc(t.name)} (${diyCode(t.num)}, ${hesc(String(t.email))}) submitted their website for release${d.url ? `: <a href="${hesc(d.url)}">${hesc(d.url)}</a>` : ""}.</p>`) }), null);
    return json({ ok: true, released: at });
  }
  const c = q.choice === "studio" || q.choice === "self" ? q.choice : null; if (!c) return err(400, "Choose one.");
  if (diyData(t).paidAt) return err(409, "This is already decided.");
  await diySet(env, id, t.num, { choice: c, choiceAt: new Date().toISOString() }); return json({ ok: true, choice: c });
}
/* ---- DIY "We edit it" plan: the customer sends up to DIY_NOTES_MAX change requests from their tracking page; the Studio replies. ---- */
async function diyNote(env: Env, id: string, req: Request): Promise<Response> {
  await ensure(env);
  const q: any = await req.json().catch(() => ({})), t = await diyByKey(env, id, q); if (!t) return err(404, "We couldn't find that. Open your tracking page again.");
  const d = diyData(t); if (d.declinedAt) return err(410, "This project has been declined."); if (!d.paidAt) return err(409, "Change requests start once you have paid.");
  const body = String(q.body || "").replace(/\u0000/g, "").trim().slice(0, 2000); if (body.length < 3) return err(400, "Write what you'd like changed.");
  if (d.declinedAt) return err(410, "This project has been declined.");
  const n: any = await env.DB.prepare("select count(*) n from diy_notes where studio = ? and num = ? and who = 'customer'").bind(id, t.num).first(), max = diyMax(d);
  if ((n?.n || 0) >= max) return err(409, `You've used all ${max} change requests. You can get ${DIY_MORE.requests} more on your tracking page.`);
  const got = diyFilesIn(q.files, 3); if (typeof got === "string") return err(400, got);
  const ins: any = await env.DB.prepare("insert into diy_notes (studio, num, who, body, at) values (?, ?, 'customer', ?, ?) returning id").bind(id, t.num, body, new Date().toISOString()).first();
  if (got.length && ins?.id) {
    const exp = new Date(Date.now() + DIY_FILE_DAYS * 864e5).toISOString();
    for (let i = 0; i < got.length; i++) await writeFile(env, "diy:" + id, `note/${t.num}/${ins.id}/${i}`, got[i].bytes);
    const fresh = diyData(await env.DB.prepare("select data from diy_track where studio = ? and num = ?").bind(id, t.num).first());
    await diySet(env, id, t.num, { noteFiles: { ...(fresh.noteFiles || {}), [ins.id]: got.map((f) => ({ name: f.name, size: f.bytes.length, type: f.type, kind: "other", exp })) } });
  }
  const left = max - (n?.n || 0) - 1;
  await diyMail(env, id, await dmail(env, id, "diyChange", { name: String(t.name), code: diyCode(t.num), email: String(t.email), n: String((n?.n || 0) + 1), max: String(max), left: String(left), files: String(got.length) }, { note: `<blockquote style="margin:0 0 12px;padding:8px 12px;border-left:3px solid #2b50e6;background:#f5f7ff">${hesc(body).replace(/\n/g, "<br>")}</blockquote>` }, { subject: `${diyCode(t.num)}: change request ${(n?.n || 0) + 1} of ${max} (${t.name})${got.length ? ` with ${got.length} file${got.length === 1 ? "" : "s"}` : ""}`.slice(0, 150), html: WRAP(`<p style="margin:0 0 10px"><b>${hesc(t.name)}</b> (${diyCode(t.num)}, ${hesc(String(t.email))}) asks:</p><blockquote style="margin:0 0 12px;padding:8px 12px;border-left:3px solid #2b50e6;background:#f5f7ff">${hesc(body).replace(/\n/g, "<br>")}</blockquote><p style="margin:0;color:#555">${left} request${left === 1 ? "" : "s"} left. Reply from the project: Publish & tools → DIY settings.</p>`) }), null);
  return json({ ok: true, left });
}
/* ---- DIY "We edit it" path: once the Studio has confirmed the design, the customer sends their content (documents) and notes
   for the website. Kept on the main database (scope diy:<studio>, files brief/<num>/<i>); the Studio sees them on the project
   card (Client details) and in the project. Sending again replaces what was sent. ---- */
const DIY_BRIEF = { files: 6, each: 8_000_000, total: 20_000_000 };
/** Documents a customer sends are kept for 3 days, then deleted (the list keeps their names, marked deleted). */
const DIY_FILE_DAYS = 3;
/** 3 more change requests, bought from the tracking page once the first 3 are used (rupees). */
const DIY_MORE = { price: 999, requests: 3 };
const diyMax = (d: any) => DIY_NOTES_MAX + (+d?.extraReq || 0);
/** Reads files sent as { name, type, data (base64) }: checked for count and size, names made safe. */
function diyFilesIn(list: any, max: number): { name: string; type: string; kind: string; bytes: Uint8Array }[] | string {
  const files = (Array.isArray(list) ? list : []).slice(0, max + 1); if (files.length > max) return `Send at most ${max} files.`;
  const got: { name: string; type: string; kind: string; bytes: Uint8Array }[] = []; let total = 0;
  for (const f of files) {
    let bytes: Uint8Array; try { bytes = Uint8Array.from(atob(String(f?.data || "")), (c) => c.charCodeAt(0)); } catch { return "A file couldn't be read. Choose it again."; }
    const name = oneLine(String(f?.name || "file")).replace(/[\\/:*?"<>|]+/g, "_").slice(0, 120) || "file";
    if (!bytes.length) return `“${name}” is empty.`;
    if (bytes.length > DIY_BRIEF.each) return `“${name}” is larger than ${DIY_BRIEF.each / 1e6} MB.`;
    total += bytes.length; if (total > DIY_BRIEF.total) return `The files come to more than ${DIY_BRIEF.total / 1e6} MB together.`;
    got.push({ name, type: String(f?.type || "").slice(0, 100), kind: f?.kind === "sheet" ? "sheet" : "other", bytes });
  }
  return got;
}
const delPrefix = async (env: Env, scope: string, pre: string) => { for (const tb of ["chunks", "files"]) await env.DB.prepare(`delete from ${tb} where scope = ? and substr(path, 1, ?) = ?`).bind(scope, pre.length, pre).run(); };
/** Deletes this submission's documents older than DIY_FILE_DAYS (content and request attachments); gives back the data. */
async function diyExpire(env: Env, id: string, num: number, d: any): Promise<any> {
  const now = new Date().toISOString(); let changed = false;
  const old = (f: any) => !f.gone && f.exp && String(f.exp) <= now;
  if (Array.isArray(d.brief?.files) && d.brief.files.some(old)) {
    for (let i = 0; i < d.brief.files.length; i++) if (old(d.brief.files[i])) { await delPrefix(env, "diy:" + id, `brief/${num}/${i}`); d.brief.files[i] = { ...d.brief.files[i], gone: true }; }
    changed = true;
  }
  for (const [nid, list] of Object.entries(d.noteFiles || {}) as [string, any[]][]) if (list.some(old)) {
    for (let i = 0; i < list.length; i++) if (old(list[i])) { await delPrefix(env, "diy:" + id, `note/${num}/${nid}/${i}`); list[i] = { ...list[i], gone: true }; }
    changed = true;
  }
  return changed ? (await diySet(env, id, num, { brief: d.brief, noteFiles: d.noteFiles })) || d : d;
}
const fileMeta = (f: any) => ({ name: String(f.name || "file"), size: +f.size || 0, type: String(f.type || ""), kind: f.kind === "sheet" ? "sheet" : "other", exp: String(f.exp || ""), gone: !!f.gone });
const b64of = (b: Uint8Array) => { let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
const briefOut = (d: any) => (d?.brief?.at ? { at: String(d.brief.at), body: String(d.brief.body || ""), files: (Array.isArray(d.brief.files) ? d.brief.files : []).map(fileMeta) } : null);
async function diyBrief(env: Env, id: string, req: Request): Promise<Response> {
  await ensure(env);
  const q: any = await req.json().catch(() => ({})), t = await diyByKey(env, id, q); if (!t) return err(404, "We couldn't find that. Open your tracking page again.");
  const d = diyData(t);
  if (!d.confirmedAt && !(d.paidAt && d.plan === "studio")) return err(409, "We haven't confirmed your design yet. You can send your details once we have.");
  if (d.plan === "self" || (!d.plan && d.choice === "self")) return err(409, "You're editing this website yourself, so there's nothing to send us.");
  // Sent once: what was sent can't be changed. More documents go with a change request.
  if (d.declinedAt) return err(410, "This project has been declined.");
  if (d.brief?.at) return err(409, "Your content is already with us and can't be changed. To send more documents, attach them to a change request.");
  const body = String(q.body || "").replace(/\u0000/g, "").trim().slice(0, 20000);
  const got = diyFilesIn(q.files, DIY_BRIEF.files); if (typeof got === "string") return err(400, got);
  if (!got.some((f) => f.kind === "sheet")) return err(400, "Add your website details document (the filled-in details sheet).");
  const scope = "diy:" + id, pre = `brief/${t.num}/`, at = new Date().toISOString(), exp = new Date(Date.now() + DIY_FILE_DAYS * 864e5).toISOString();
  await delPrefix(env, scope, pre);
  for (let i = 0; i < got.length; i++) await writeFile(env, scope, pre + i, got[i].bytes);
  const meta = got.map((f) => ({ name: f.name, size: f.bytes.length, type: f.type, kind: f.kind, exp }));
  await diySet(env, id, t.num, { brief: { at, body, files: meta } });
  const code = diyCode(t.num);
  await diyMail(env, id, await dmail(env, id, "diyContent", { name: String(t.name), code, email: String(t.email), files: String(meta.length), names: meta.map((f) => f.name).join(", "), days: String(DIY_FILE_DAYS) }, { note: body ? `<blockquote style="margin:0 0 12px;padding:8px 12px;border-left:3px solid #2b50e6;background:#f5f7ff;white-space:pre-wrap">${hesc(body.slice(0, 3000))}</blockquote>` : "" }, { subject: `${code}: sent their content (${t.name})`.slice(0, 150), html: WRAP(`<p style="margin:0 0 10px"><b>${hesc(t.name)}</b> (${code}, ${hesc(String(t.email))}) sent their content for the website: ${meta.length} file${meta.length === 1 ? "" : "s"} (${meta.map((f) => hesc(f.name)).join(", ")}). The files are kept for ${DIY_FILE_DAYS} days.</p>${body ? `<blockquote style="margin:0 0 12px;padding:8px 12px;border-left:3px solid #2b50e6;background:#f5f7ff;white-space:pre-wrap">${hesc(body.slice(0, 3000))}</blockquote>` : ""}<p style="margin:0;color:#555">See it on the project's card in your Studio: Client details.</p>`) }), null);
  return json({ ok: true, brief: briefOut({ brief: { at, body, files: meta } }) });
}
/* ---- Database Management (Settings → Database Management): the Studio's records, its DIY records and each client site's
   records, listed by kind with search, multi-select delete, edit of the main fields, add (for some) and an expiry date on
   any record. Rows only: whole databases are never removed here. Administrators of the Studio only. ---- */
type DbmCol = { id: string; label: string; table: string; where: string; arg: "studio" | "diy" | "studioId" | "site" | "siteScope"; cols: string[]; search: string[]; edit?: string[]; add?: string[]; order: string; files?: boolean; long?: string[] };
const DBM: Record<"studio" | "diy" | "site", DbmCol[]> = {
  studio: [
    { id: "members", label: "People", table: "members", where: "scope = ?", arg: "studio", cols: ["email", "role", "added_at"], search: ["email", "role"], edit: ["role"], add: ["email", "role"], order: "added_at desc" },
    { id: "owners", label: "Project owners", table: "project_owners", where: "scope = ?", arg: "studio", cols: ["project", "email", "at"], search: ["project", "email"], edit: ["email"], order: "at desc" },
    { id: "roles", label: "Roles", table: "role_mgmt", where: "scope = ?", arg: "studio", cols: ["role", "updated_at", "updated_by"], search: ["role"], order: "updated_at desc" },
    { id: "files", label: "Files", table: "files", where: "scope = ?", arg: "studio", cols: ["path", "size", "type", "updated_at"], search: ["path", "type"], order: "updated_at desc", files: true },
    { id: "settings", label: "Settings", table: "settings", where: "scope = ?", arg: "studio", cols: ["name", "value", "updated_at"], search: ["name"], edit: ["value"], add: ["name", "value"], order: "updated_at desc", long: ["value"] },
    { id: "approvals", label: "Approvals", table: "approvals", where: "scope = ?", arg: "studio", cols: ["name", "project", "status", "note", "created_at"], search: ["name", "project", "status"], edit: ["status", "note"], order: "created_at desc" },
    { id: "previews", label: "Preview links", table: "previews", where: "scope = ?", arg: "studio", cols: ["name", "project", "live", "updated_at"], search: ["name", "project"], edit: ["live"], order: "updated_at desc" },
  ],
  diy: [
    { id: "submissions", label: "Submissions", table: "design_queries", where: "studio = ?", arg: "studioId", cols: ["id", "name", "kind", "person", "email", "phone", "status", "created_at"], search: ["name", "kind", "person", "email", "phone"], edit: ["name", "person", "email", "phone", "status"], order: "id desc" },
    { id: "tracking", label: "Tracking (DIY numbers)", table: "diy_track", where: "studio = ?", arg: "studioId", cols: ["num", "name", "email", "kind", "data", "updated_at"], search: ["name", "email", "kind"], edit: ["name", "email"], order: "num desc", long: ["data"] },
    { id: "requests", label: "Change requests", table: "diy_notes", where: "studio = ?", arg: "studioId", cols: ["num", "who", "body", "at"], search: ["body", "who"], edit: ["body"], order: "id desc" },
    { id: "drafts", label: "Drafts", table: "design_drafts", where: "studio = ?", arg: "studioId", cols: ["name", "email", "kind", "theme_name", "created_at"], search: ["name", "email", "kind"], order: "created_at desc" },
    { id: "pictures", label: "Pictures", table: "design_pics", where: "studio = ?", arg: "studioId", cols: ["ref", "slot", "idx"], search: ["slot"], order: "ref desc" },
    { id: "documents", label: "Documents", table: "files", where: "scope = ?", arg: "diy", cols: ["path", "size", "type", "updated_at"], search: ["path"], order: "updated_at desc", files: true },
    { id: "payments", label: "Payments", table: "payments", where: "site = ?", arg: "diy", cols: ["order_no", "amount", "status", "created_at"], search: ["order_no", "status"], edit: ["status"], order: "created_at desc" },
  ],
  site: [
    { id: "members", label: "People", table: "members", where: "scope = ?", arg: "siteScope", cols: ["email", "role", "added_at"], search: ["email", "role"], edit: ["role"], add: ["email", "role"], order: "added_at desc" },
    { id: "enquiries", label: "Enquiries", table: "enquiries", where: "site = ?", arg: "site", cols: ["id", "status", "page", "data", "created_at"], search: ["data", "status", "page"], edit: ["status"], order: "id desc", long: ["data"] },
    { id: "customers", label: "Customers", table: "customers", where: "site = ?", arg: "site", cols: ["name", "email", "phone", "orders", "spent", "points", "last_at"], search: ["name", "email", "phone"], edit: ["name", "email", "phone"], order: "last_at desc" },
    { id: "carts", label: "Orders & carts", table: "carts", where: "site = ?", arg: "site", cols: ["name", "email", "phone", "total", "status"], search: ["name", "email", "phone", "status"], edit: ["status"], order: "rowid desc" },
    { id: "payments", label: "Payments", table: "payments", where: "site = ?", arg: "site", cols: ["order_no", "amount", "status", "created_at"], search: ["order_no", "status"], edit: ["status"], order: "created_at desc" },
    { id: "reviews", label: "Reviews", table: "reviews", where: "site = ?", arg: "site", cols: ["item", "name", "rating", "title", "body", "status"], search: ["item", "name", "title", "body"], edit: ["status", "reply"], order: "id desc" },
    { id: "stock", label: "Stock", table: "stock", where: "site = ?", arg: "site", cols: ["item", "qty", "low", "updated_at"], search: ["item"], edit: ["qty", "low"], add: ["item", "qty", "low"], order: "item" },
    { id: "points", label: "Points", table: "points", where: "site = ?", arg: "site", cols: ["ckey", "delta", "why", "order_no", "at"], search: ["why", "order_no"], order: "id desc" },
    { id: "files", label: "Files & photos", table: "files", where: "scope = ?", arg: "siteScope", cols: ["path", "size", "type", "updated_at"], search: ["path", "type"], order: "updated_at desc", files: true },
    { id: "settings", label: "Settings", table: "settings", where: "scope = ?", arg: "siteScope", cols: ["name", "value", "updated_at"], search: ["name"], edit: ["value"], add: ["name", "value"], order: "updated_at desc", long: ["value"] },
    { id: "hits", label: "Visits (analytics)", table: "hits", where: "site = ?", arg: "site", cols: ["day", "path", "ref", "src", "dev", "cc"], search: ["path", "ref", "src", "day"], order: "ts desc" },
    { id: "events", label: "Events (analytics)", table: "events", where: "site = ?", arg: "site", cols: ["day", "kind", "key"], search: ["kind", "key", "day"], order: "ts desc" },
  ],
};
const dbmArg = (c: DbmCol, sid: string, site: string) => (c.arg === "studio" ? "studio:" + sid : c.arg === "diy" ? "diy:" + sid : c.arg === "studioId" ? sid : c.arg === "site" ? site : "site:" + site);
/** Deletes rows (by rowid, inside the collection), with a file's chunks, and their expiry entries. */
async function dbmDelete(env: Env, grp: string, c: DbmCol, sid: string, site: string, rids: number[]) {
  const a = dbmArg(c, sid, site); let n = 0;
  for (const rid of rids) {
    if (c.files) { const f: any = await env.DB.prepare(`select scope, path from files where rowid = ? and ${c.where}`).bind(rid, a).first(); if (f) { await env.DB.prepare("delete from chunks where scope = ? and path = ?").bind(f.scope, f.path).run(); await mediaDrop(env, String(f.scope), [String(f.path)]); } }
    const r: any = await env.DB.prepare(`delete from ${c.table} where rowid = ? and ${c.where}`).bind(rid, a).run(); n += +r?.meta?.changes || 0;
    await env.RAW.prepare("delete from db_expiry where grp = ? and col = ? and site = ? and rid = ?").bind(grp, c.id, site, rid).run().catch(() => {});
  }
  return n;
}
/** Records whose expiry date has passed are deleted (looked at whenever Database Management is used). */
async function dbmSweep(env: Env, sid: string) {
  const due = ((await env.RAW.prepare("select grp, col, site, rid from db_expiry where sid = ? and exp <= ? limit 200").bind(sid, new Date().toISOString()).all().catch(() => ({ results: [] }))).results || []) as any[];
  for (const e of due) { const c = (DBM as any)[e.grp]?.find((x: DbmCol) => x.id === e.col); if (c) await dbmDelete(env, e.grp, c, sid, e.site, [+e.rid]).catch(() => {}); else await env.RAW.prepare("delete from db_expiry where grp = ? and col = ? and site = ? and rid = ?").bind(e.grp, e.col, e.site, e.rid).run(); }
  return due.length;
}
async function dbManage(env: Env, sid: string, email: string, b: any): Promise<Response> {
  await ensure(env);
  const swept = await dbmSweep(env, sid);
  const grp = String(b.grp || "") as "studio" | "diy" | "site";
  if (!DBM[grp]) return err(400, "Which part?");
  const site = grp === "site" ? String(b.site || "") : "";
  if (grp === "site") {
    if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(site)) return err(400, "Which site?");
    const mine = (await studioOwnsSite(env, email, site)) || !!(await env.DB.prepare("select 1 from members where scope = ? and email = ? and role in ('owner', 'partner')").bind("site:" + site, email).first());
    if (!mine) return err(403, "That site isn't one this Studio publishes.");
  }
  const op = String(b.op || "");
  if (op === "counts") {
    const out: Record<string, number> = {};
    for (const c of DBM[grp]) { const r: any = await env.DB.prepare(`select count(*) n from ${c.table} where ${c.where}`).bind(dbmArg(c, sid, site)).first().catch(() => null); out[c.id] = r ? +r.n : -1; }
    return json({ counts: out, swept, cols: DBM[grp].map((c) => ({ id: c.id, label: c.label, cols: c.cols, edit: c.edit || [], add: c.add || [], long: c.long || [] })) });
  }
  const c = DBM[grp].find((x) => x.id === String(b.col || "")); if (!c) return err(400, "Which kind of record?");
  const a = dbmArg(c, sid, site), rids = (Array.isArray(b.rids) ? b.rids : []).map((x: any) => Math.floor(+x)).filter((x: number) => x > 0).slice(0, 500);
  if (op === "list") {
    const qs = String(b.q || "").trim().slice(0, 100), off = Math.max(0, Math.floor(+b.offset || 0));
    const sw = qs ? " and (" + c.search.map((x) => `cast(${x} as text) like ?`).join(" or ") + ")" : "", sa = qs ? c.search.map(() => `%${qs}%`) : [];
    const total: any = await env.DB.prepare(`select count(*) n from ${c.table} where ${c.where}${sw}`).bind(a, ...sa).first();
    const rows = ((await env.DB.prepare(`select rowid as _rid, ${c.cols.join(", ")} from ${c.table} where ${c.where}${sw} order by ${c.order} limit 50 offset ?`).bind(a, ...sa, off).all()).results || []) as any[];
    const ex = new Map<number, string>();
    if (rows.length) for (const e of ((await env.RAW.prepare(`select rid, exp from db_expiry where grp = ? and col = ? and site = ? and rid in (${rows.map(() => "?").join(",")})`).bind(grp, c.id, site, ...rows.map((r) => r._rid)).all().catch(() => ({ results: [] }))).results || []) as any[]) ex.set(+e.rid, String(e.exp));
    return json({ total: +total?.n || 0, rows: rows.map((r) => { const o: any = { _rid: r._rid, _exp: ex.get(+r._rid) || null }; for (const k of c.cols) { const v = r[k]; o[k] = typeof v === "string" && v.length > 400 ? v.slice(0, 400) + "…" : v; } return o; }) });
  }
  // One record's editable fields in full (the list shortens long values).
  if (op === "get") {
    const r: any = rids[0] && (c.edit || []).length ? await env.DB.prepare(`select ${(c.edit || []).join(", ")} from ${c.table} where rowid = ? and ${c.where}`).bind(rids[0], a).first() : null;
    return r ? json({ row: r }) : err(404, "That record isn't there any more.");
  }
  if (op === "delete") {
    if (!rids.length) return err(400, "Choose what to delete.");
    if (c.table === "members") { const me: any[] = ((await env.DB.prepare(`select rowid r from members where ${c.where} and email = ?`).bind(a, email).all()).results || []) as any[]; if (me.some((m) => rids.includes(+m.r))) return err(409, "You can't remove yourself here."); }
    return json({ ok: true, deleted: await dbmDelete(env, grp, c, sid, site, rids) });
  }
  if (op === "update") {
    const rid = rids[0], set = b.set && typeof b.set === "object" ? b.set : {}, keys = Object.keys(set).filter((k) => (c.edit || []).includes(k));
    if (!rid || !keys.length) return err(400, "Nothing to change.");
    if (c.table === "members" && keys.includes("role") && !/^[a-z][a-z0-9_-]{1,30}$/.test(String(set.role))) return err(400, "That isn't a role.");
    const r: any = await env.DB.prepare(`update ${c.table} set ${keys.map((k) => `${k} = ?`).join(", ")} where rowid = ? and ${c.where}`).bind(...keys.map((k) => (typeof set[k] === "number" ? set[k] : String(set[k] ?? "").slice(0, 100_000))), rid, a).run();
    return json({ ok: true, changed: +r?.meta?.changes || 0 });
  }
  if (op === "add") {
    const v = b.values && typeof b.values === "object" ? b.values : {}, keys = (c.add || []).filter((k) => String(v[k] ?? "").trim() !== "");
    if (!c.add?.length) return err(400, "Records of this kind can't be added here.");
    if (keys.length !== c.add.length) return err(400, `Fill in ${c.add.join(", ")}.`);
    const now = new Date().toISOString(), scopeCol = c.where.split(" ")[0];
    const extra: Record<string, any> = c.table === "settings" || c.table === "stock" ? { updated_at: now } : c.table === "members" ? {} : {};
    if (c.table === "members") v.email = String(v.email).trim().toLowerCase();
    const cols = [scopeCol, ...keys, ...Object.keys(extra)], vals = [a, ...keys.map((k) => (["qty", "low"].includes(k) ? Math.floor(+v[k] || 0) : String(v[k]).slice(0, 100_000))), ...Object.values(extra)];
    await env.DB.prepare(`insert or replace into ${c.table} (${cols.join(", ")}) values (${cols.map(() => "?").join(", ")})`).bind(...vals).run();
    return json({ ok: true });
  }
  if (op === "expire") {
    if (!rids.length) return err(400, "Choose the records.");
    const exp = b.exp ? new Date(String(b.exp)) : null; if (exp && isNaN(+exp)) return err(400, "That isn't a date.");
    for (const rid of rids) {
      if (exp) await env.RAW.prepare("insert or replace into db_expiry (grp, col, site, rid, exp, sid) values (?, ?, ?, ?, ?, ?)").bind(grp, c.id, site, rid, exp.toISOString(), sid).run();
      else await env.RAW.prepare("delete from db_expiry where grp = ? and col = ? and site = ? and rid = ?").bind(grp, c.id, site, rid).run();
    }
    return json({ ok: true });
  }
  return err(400, "Unknown action.");
}

/** Paid from the Studio's side (marked paid, or Payment received and the customer pressed Proceed): the plan starts as if paid online. */
async function diyStudioPaid(env: Env, sid: string, t: any, plan: DiyPlan, by: string, pkg?: DiyPkg, /** Instead of "marked paid by the Studio": a 100% coupon. */ paid?: any): Promise<any> {
  const d0 = diyData(t), at = new Date().toISOString();
  const d = (await diySet(env, sid, t.num, { plan, choice: plan, choiceAt: d0.choiceAt || at, paidAt: at, ...(pkg ? { pkg } : {}), paid: paid ? { ...paid, by } : { amount: 0, gw: "studio", by } })) || {};
  if (plan === "studio") await diyEnsurePreview(env, sid, t, d).catch(() => {});
  await diyMarkProjectPaid(env, sid, t.num, d).catch(() => {});
  if (plan === "self") {
    if (!d.deployedAt) await diySet(env, sid, t.num, { auto: { state: "queued", pct: 0, step: "Waiting to start", at } });
    if (/^[a-z0-9][a-z0-9-]{0,59}$/.test(String(d.site || ""))) await env.DB.prepare("insert into members (scope, email, role) values (?, ?, 'owner') on conflict (scope, email) do update set role = 'owner'").bind("site:" + d.site, String(t.email).toLowerCase()).run().catch(() => {});
  }
  return d;
}
/** The customer's notes and the Studio's replies, and the preview link of their project (when it's on). */
async function diyExtras(env: Env, id: string, t: any, d: any) {
  const notes = (((await env.DB.prepare("select id, who, body, at from diy_notes where studio = ? and num = ? order by id").bind(id, t.num).all()).results || []) as any[]).map((x) => ({ ...x, files: ((d.noteFiles || {})[x.id] || []).map(fileMeta) }));
  const pv: any = d.project ? await env.DB.prepare("select token, live from previews where scope = ? and project = ?").bind("studio:" + id, String(d.project)).first().catch(() => null) : null;
  const left = Math.max(0, diyMax(d) - notes.filter((x) => x.who === "customer").length);
  return { notes, left, max: diyMax(d), ...(left === 0 ? { more: DIY_MORE } : {}), preview: pv && pv.live ? String(pv.token) : null };
}
/** On paying for "We edit it": the project's preview link is made (on) from the Studio's copy of its content, if it hasn't one. */
async function diyEnsurePreview(env: Env, id: string, t: any, d: any) {
  if (!d.project) return;
  const scope = "studio:" + id;
  if (await env.DB.prepare("select 1 from previews where scope = ? and project = ?").bind(scope, String(d.project)).first()) return;
  const f = await readFile(env, scope, `projects/${d.project}/content.json`).catch(() => null); if (!f) return;
  const token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, "0")).join("");
  await env.DB.prepare("insert into previews (token, scope, project, name, template, content, live, created_by, updated_at) values (?, ?, ?, ?, ?, ?, 1, 'diy', ?)")
    .bind(token, scope, String(d.project), String(t.name || "Website"), String(t.kind || ""), new TextDecoder().decode(f.bytes), new Date().toISOString()).run().catch(() => {});
}

/* ---- DIY "Self edit": the customer connects their own domain from their site's admin page. The domain is added to the
   Studio's Cloudflare account (the token this database keeps for publishing) and, once its nameservers point there,
   attached to the site's Worker with HTTPS. Only a whole domain (example.com, with www) that isn't already on that account:
   never a subdomain of one, so nobody can put their site under someone else's domain. ---- */
const DOMAIN_RE = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
/** Second-level names under a country code people register at (example.co.in is a whole domain). */
const CC_SLD = /\.(co|com|net|org|gov|edu|ac|ind|gen|firm|res|ltd|plc|me|biz)\.[a-z]{2}$/;
const wholeDomain = (d: string) => { const parts = d.split("."); return parts.length === 2 || (parts.length === 3 && CC_SLD.test(d)); };
async function cfApi(token: string, method: string, path: string, body?: unknown): Promise<any> {
  const r = await fetch("https://api.cloudflare.com/client/v4" + path, { method, headers: { Authorization: "Bearer " + token, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j: any = await r.json().catch(() => null);
  if (!r.ok || !j?.success) { const e: any = new Error(String(j?.errors?.[0]?.message || `Cloudflare answered ${r.status}`)); e.status = r.status; e.code = j?.errors?.[0]?.code || 0; throw e; }
  return j.result;
}
/* ---- DIY website addresses: name.picaffectz.com (Settings → DIY Studio → Website addresses) ----
 * A DIY website runs on the Client Shared account at <worker>.<account>.workers.dev. Its own zone (picaffectz.com) is on
 * the Studio's main account, so a domain can't be attached to it there; instead a wildcard route sends *.picaffectz.com
 * to this database Worker, which forwards each name to its website (subServe). The list is the subdomains table. */
const SUB_RESERVED = new Set(["www", "studio", "api", "admin", "app", "apps", "mail", "email", "webmail", "smtp", "imap", "pop", "ftp", "ns1", "ns2", "dns", "mx", "dev", "test", "staging", "beta", "demo", "blog", "shop", "store", "help", "support", "docs", "cdn", "static", "assets", "img", "images", "media", "m", "status", "db", "cf", "dash", "dashboard", "login", "signin", "account", "accounts", "my", "pay", "payments", "billing", "secure", "diy", "track", "picaffectz"]);
type SubZone = { zone: string; zoneId: string; route?: string; dns?: string; at?: string };
async function subZone(env: Env, id: string): Promise<SubZone | null> {
  const r: any = await env.DB.prepare("select value from settings where scope = ? and name = 'subzone'").bind("studio:" + id).first().catch(() => null);
  try { const z = r ? JSON.parse(String(r.value || "{}")) : null; return z && /^[a-z0-9.-]+\.[a-z]{2,}$/.test(String(z.zone || "")) ? z : null; } catch { return null; }
}
/** "Meera Krishnan" → "meera-krishnan" (letters and digits only, at most 40). */
const subSlug = (s: string) => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "") || "site";
const workersDevHost = (url: unknown) => { try { const h = new URL(String(url || "")).hostname; return /\.workers\.dev$/.test(h) ? h : ""; } catch { return ""; } };
/** Makes, keeps or retires a DIY order's address to match the order: on while it's online on its workers.dev address and
 *  still exists; off while its own domain is connected; gone once it's declined or deleted. Gives the address while it's on. */
async function subEnsure(env: Env, id: string, num: number, why?: (s: string) => void): Promise<string> {
  const z = await subZone(env, id); if (!z || !num) { why?.(!z ? "addresses are off" : "no number"); return ""; }
  const t: any = await env.DB.prepare("select * from diy_track where studio = ? and num = ?").bind(id, num).first().catch(() => null);
  const had: any = await env.DB.prepare("select host, state from subdomains where studio = ? and num = ?").bind(id, num).first().catch(() => null);
  if (!t || !(await diyAlive(env, id, t, await studioIndex(env, id).catch(() => null)))) { why?.(!t ? "order not found" : "order counted as deleted"); if (had) await subDrop(env, id, num); return ""; }
  const d = diyData(t), target = workersDevHost(d.url); if (!target) { why?.("not on a workers.dev address: " + String(d.url || "none").slice(0, 120)); return had?.state === "on" ? String(had.host) : ""; }
  const state = d.domain && typeof d.domain === "object" && d.domain.status === "connected" ? "off" : "on";
  let host = String(had?.host || "");
  if (host) await env.DB.prepare("update subdomains set target = ?, site = ?, state = ? where host = ?").bind(target, String(d.site || ""), state, host).run();
  else {
    const base = subSlug(String(t.name || d.site || ""));
    for (let i = 1; i < 60 && !host; i++) {
      const name = i === 1 ? base : `${base.slice(0, 36)}-${i}`, cand = `${name}.${z.zone}`;
      if (SUB_RESERVED.has(name)) continue;
      const r: any = await env.DB.prepare("insert into subdomains (host, studio, num, site, target, state, created_at) values (?, ?, ?, ?, ?, ?, ?) on conflict (host) do nothing returning host").bind(cand, id, num, String(d.site || ""), target, state, new Date().toISOString()).first().catch(() => null);
      if (r?.host) host = cand;
    }
  }
  if (host) SUB_CACHE.delete(host); else why?.("no free name");
  if (host && state !== "on") why?.("own domain connected");
  return host && state === "on" ? host : "";
}
async function subDrop(env: Env, id: string, num: number) {
  for (const r of (((await env.DB.prepare("select host from subdomains where studio = ? and num = ?").bind(id, num).all().catch(() => ({ results: [] }))).results || []) as any[])) SUB_CACHE.delete(String(r.host));
  await env.DB.prepare("delete from subdomains where studio = ? and num = ?").bind(id, num).run().catch(() => {});
}
/* ---- Studio projects (not DIY) published to Cloudflare can have an address too: rows with num 0 and site "project:<id>". ---- */
/** A Studio project from the Studio's list, or from the list of someone's own space. */
async function subFindProject(env: Env, id: string, pid: string): Promise<any | null> {
  const has = (x: any) => (Array.isArray(x?.projects) ? x.projects.find((p: any) => p && p.id === pid) : null);
  const idx: any = await studioIndex(env, id).catch(() => null); const hit = has(idx); if (hit) return hit;
  for (const r of (((await env.DB.prepare("select path from files where scope = ? and path like 'users/%/studio.json'").bind("studio:" + id).all().catch(() => ({ results: [] }))).results || []) as any[])) {
    const f = await readFile(env, "studio:" + id, String(r.path)).catch(() => null); if (!f) continue;
    try { const h = has(JSON.parse(new TextDecoder().decode(f.bytes))); if (h) return h; } catch { /* unreadable */ }
  }
  return null;
}
/** Makes, keeps, renames or turns off a project's address. `on: false` keeps it off (Update leaves it off); a connected
 *  domain turns it off while connected. Gives { host, state }. */
async function subProject(env: Env, id: string, pid: string, o: { on?: boolean; name?: string } = {}): Promise<{ host: string; state: string }> {
  const z = await subZone(env, id); if (!z || !/^[\w-]{1,80}$/.test(pid)) return { host: "", state: "" };
  const key = "project:" + pid, had: any = await env.DB.prepare("select host, state from subdomains where studio = ? and num = 0 and site = ?").bind(id, key).first().catch(() => null);
  const p = await subFindProject(env, id, pid);
  if (!p || p.diy) { if (had) { await env.DB.prepare("delete from subdomains where host = ?").bind(had.host).run().catch(() => {}); SUB_CACHE.delete(String(had.host)); } return { host: "", state: "" }; }
  const target = p.host?.kind === "cloudflare" ? workersDevHost(p.host?.url) : "";
  if (!target) return { host: had?.host || "", state: had?.state || "" };
  const chose = o.on === false ? "no" : o.on === true ? "" : had?.state === "no" ? "no" : "";
  const state = chose || (p.host?.domain ? "off" : "on");
  let host = String(had?.host || "");
  const want = o.name ? subSlug(o.name) : "";
  if (host && want && host !== `${want}.${z.zone}`) { await env.DB.prepare("delete from subdomains where host = ?").bind(host).run().catch(() => {}); SUB_CACHE.delete(host); host = ""; }
  if (host) await env.DB.prepare("update subdomains set target = ?, state = ? where host = ?").bind(target, state, host).run();
  else {
    const base = want || subSlug(String(p.name || pid));
    for (let i = 1; i < 60 && !host; i++) {
      const name = i === 1 ? base : `${base.slice(0, 36)}-${i}`, cand = `${name}.${z.zone}`;
      if (SUB_RESERVED.has(name)) continue;
      const r: any = await env.DB.prepare("insert into subdomains (host, studio, num, site, target, state, created_at) values (?, ?, 0, ?, ?, ?, ?) on conflict (host) do nothing returning host").bind(cand, id, key, target, state, new Date().toISOString()).first().catch(() => null);
      if (r?.host) host = cand;
    }
  }
  if (host) SUB_CACHE.delete(host);
  return { host, state };
}
/** The address to show for an order: https://name.picaffectz.com/ while it's on, else the one given. */
async function subUrl(env: Env, id: string, num: number, fallback: string): Promise<string> {
  if (!(await subZone(env, id))) return fallback;   // (addresses turned off: the rows wait, unused, for them to come back)
  const r: any = await env.DB.prepare("select host from subdomains where studio = ? and num = ? and state = 'on'").bind(id, num).first().catch(() => null);
  return r?.host ? `https://${r.host}/` : fallback;
}
/** The address a DIY website is shown with everywhere: its own domain while that's connected, else its address
 *  (name.picaffectz.com) while that's on, else its workers.dev link. (`own: false` leaves the domain out: the domain panel.) */
async function diyAddr(env: Env, id: string, num: number, d: any, own = true): Promise<string> {
  if (own && d?.domain && typeof d.domain === "object" && d.domain.status === "connected" && d.domain.name) return `https://www.${d.domain.name}/`;
  return subUrl(env, id, num, /^https:\/\//.test(String(d?.url || "")) ? String(d.url) : "");
}
/** A link on the website's workers.dev address (its admin page), moved to its address while that's on. */
const subMove = (link: string, pretty: string) => { if (!pretty || !link) return link; try { const a = new URL(link), b = new URL(pretty); if (!/\.workers\.dev$/.test(a.hostname)) return link; a.protocol = b.protocol; a.host = b.host; return a.toString(); } catch { return link; } };
/** The website's own domain changed where only the site is known (a website with a database of its own). */
async function subBySite(env: Env, site: string) {
  for (const r of (((await env.DB.prepare("select studio, num from subdomains where site = ?").bind(site).all().catch(() => ({ results: [] }))).results || []) as any[])) await subEnsure(env, String(r.studio), +r.num).catch(() => "");
}
// Each Worker instance keeps answers for a minute, so a page's many files don't each ask the database.
const SUB_CACHE = new Map<string, { target: string; on: boolean; at: number }>();
let SUB_ZONES: { list: string[]; at: number } | null = null;
/** A request for name.<zone>: forwarded to the website it names; null when the host isn't one of the zones set up here. */
async function subServe(env: Env, req: Request, u: URL): Promise<Response | null> {
  const host = u.hostname.toLowerCase();
  if (!SUB_ZONES || Date.now() - SUB_ZONES.at > 60_000) {
    const rows = (((await env.DB.prepare("select value from settings where name = 'subzone'").all().catch(() => ({ results: [] }))).results || []) as any[]);
    SUB_ZONES = { list: rows.map((r) => { try { return String(JSON.parse(String(r.value || "{}")).zone || ""); } catch { return ""; } }).filter(Boolean), at: Date.now() };
  }
  if (!SUB_ZONES.list.some((z) => host.endsWith("." + z))) return null;
  let hit = SUB_CACHE.get(host);
  if (!hit || Date.now() - hit.at > 60_000) {
    const r: any = await env.DB.prepare("select target, state from subdomains where host = ?").bind(host).first().catch(() => null);
    hit = { target: String(r?.target || ""), on: r?.state === "on", at: Date.now() }; SUB_CACHE.set(host, hit);
  }
  if (!hit.target || !hit.on) return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Website not found</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.5 system-ui,sans-serif;background:#0d1220;color:#dfe4ee;text-align:center;padding:24px}h1{font-size:24px;margin:0 0 8px}p{margin:0;color:#9aa4b8}</style></head><body><main><h1>There's no website here</h1><p>${hesc(host)} isn't in use. If you followed a link, check it with whoever shared it.</p></main></body></html>`, { status: 404, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  const to = new URL(req.url); to.protocol = "https:"; to.hostname = hit.target; to.port = "";
  const h = new Headers(req.headers); h.delete("host"); h.set("x-forwarded-host", host); h.set("x-forwarded-proto", "https");
  const r = await fetch(to.toString(), { method: req.method, headers: h, body: req.method === "GET" || req.method === "HEAD" ? undefined : req.body, redirect: "manual" });
  const out = new Headers(r.headers), loc = out.get("location");
  if (loc) out.set("location", loc.split("//" + hit.target).join("//" + host));
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: out });
}
/** Settings → DIY Studio → Website addresses: GET the state; POST { zone } sets it up (owners), POST { off: true } takes it down.
 *  Uses the token this database keeps for its own Cloudflare account (CF_TOKEN), which needs DNS and Workers Routes on the zone. */
async function subSetup(env: Env, id: string, req: Request): Promise<Response> {
  const z = await subZone(env, id);
  const count = async () => +((await env.DB.prepare("select count(*) as n from subdomains where studio = ? and state = 'on'").bind(id).first().catch(() => null)) as any)?.n || 0;
  if (req.method === "GET") return json({ zone: z?.zone || "", on: !!z, at: z?.at || null, sites: z ? await count() : 0, token: !!env.CF_TOKEN });
  const b: any = await req.json().catch(() => ({})), token = env.CF_TOKEN || "";
  if (!token) return err(409, "This database has no Cloudflare token for its own account (CF_TOKEN), so it can't set up the addresses.");
  const why = (e: any) => err(502, e?.status === 403 || e?.code === 10000 || e?.code === 9109 ? "The Cloudflare token this database keeps can't change that domain. Give it Zone → DNS: Edit and Zone → Workers Routes: Edit for the domain, then try again." : "Cloudflare said: " + String(e?.message || e).slice(0, 200));
  try {
    if (b.off) {
      if (z?.zoneId) {
        if (z.route) await cfApi(token, "DELETE", `/zones/${z.zoneId}/workers/routes/${z.route}`).catch(() => null);
        if (z.dns) await cfApi(token, "DELETE", `/zones/${z.zoneId}/dns_records/${z.dns}`).catch(() => null);
      }
      await env.DB.prepare("delete from settings where scope = ? and name = 'subzone'").bind("studio:" + id).run();
      SUB_ZONES = null; SUB_CACHE.clear();
      return json({ ok: true, on: false });
    }
    const zone = String(b.zone || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^\*\./, "").replace(/\.$/, "");
    if (!DOMAIN_RE.test(zone)) return err(400, "Type the domain like picaffectz.com.");
    const zs: any[] = await cfApi(token, "GET", `/zones?name=${encodeURIComponent(zone)}`);
    const zr = zs?.[0]; if (!zr?.id) return err(404, `${zone} isn't on this database's Cloudflare account. Use a domain that is.`);
    // 1. Every name: a proxied wildcard record (the free certificate covers name.<zone>). A wildcard someone made already is left alone.
    const recs: any[] = await cfApi(token, "GET", `/zones/${zr.id}/dns_records?per_page=1000`);
    const wild = (recs || []).find((r) => r.name === "*." + zone);
    let dns = "";
    if (wild && !String(wild.comment || "").startsWith("DIY website addresses")) return err(409, `${zone} already has a wildcard record (*.${zone}). Remove it in Cloudflare first, or use another domain.`);
    if (wild) dns = wild.id; else dns = (await cfApi(token, "POST", `/zones/${zr.id}/dns_records`, { type: "AAAA", name: "*", content: "100::", proxied: true, ttl: 1, comment: "DIY website addresses (Picaffectz Studio)" })).id;
    // 2. Names already in use (studio, www…) keep going where they go: each gets a route of its own with no Worker, which wins over the wildcard.
    const routes: any[] = (await cfApi(token, "GET", `/zones/${zr.id}/workers/routes`)) || [];
    const has = new Set(routes.map((r) => String(r.pattern)));
    const kept: string[] = [];
    for (const n of [...new Set((recs || []).map((r) => String(r.name)))]) {
      if (n === zone || n.startsWith("*") || !n.endsWith("." + zone)) continue;
      kept.push(n);
      if (!has.has(`${n}/*`)) await cfApi(token, "POST", `/zones/${zr.id}/workers/routes`, { pattern: `${n}/*` });
    }
    // 3. Every other name comes here (this Worker forwards it to its website).
    const pat = `*.${zone}/*`, mine = routes.find((r) => r.pattern === pat);
    if (mine && mine.script && mine.script !== CFDB_WORKER_NAME) return err(409, `${pat} already sends to another Worker (${mine.script}). Remove that route in Cloudflare first.`);
    const route = mine ? mine.id : (await cfApi(token, "POST", `/zones/${zr.id}/workers/routes`, { pattern: pat, script: CFDB_WORKER_NAME })).id;
    const v: SubZone = { zone, zoneId: zr.id, route, dns, at: new Date().toISOString() };
    await env.DB.prepare("insert into settings (scope, name, value, updated_at) values (?, 'subzone', ?, ?) on conflict (scope, name) do update set value = excluded.value, updated_at = excluded.updated_at").bind("studio:" + id, JSON.stringify(v), v.at).run();
    SUB_ZONES = null;
    // 4. The DIY websites already online get theirs now.
    let made = 0;
    for (const r of (((await env.DB.prepare("select num from diy_track where studio = ?").bind(id).all().catch(() => ({ results: [] }))).results || []) as any[])) if (await subEnsure(env, id, +r.num).catch(() => "")) made++;
    // Studio projects published to Cloudflare get theirs too (except those whose address was turned off).
    const projs: any[] = [], seenP = new Set<string>(), addP = (x: any) => { for (const p of (Array.isArray(x?.projects) ? x.projects : [])) if (p?.id && !p.diy && p.host?.kind === "cloudflare" && !seenP.has(p.id)) { seenP.add(p.id); projs.push(p); } };
    addP(await studioIndex(env, id).catch(() => null));
    for (const r of (((await env.DB.prepare("select path from files where scope = ? and path like 'users/%/studio.json'").bind("studio:" + id).all().catch(() => ({ results: [] }))).results || []) as any[])) { const f = await readFile(env, "studio:" + id, String(r.path)).catch(() => null); if (f) try { addP(JSON.parse(new TextDecoder().decode(f.bytes))); } catch { /* unreadable */ } }
    for (const p of projs) if ((await subProject(env, id, String(p.id)).catch(() => ({ state: "" }))).state === "on") made++;
    return json({ ok: true, on: true, zone, sites: made, kept });
  } catch (e: any) { return why(e); }
}
async function diyDomain(env: Env, site: string, p: string, req: Request): Promise<Response> {
  await ensure(env);
  // The customer connects a domain themselves once their order is a paid Self edit, or once the Studio has Approved it
  // (DIY settings → Approved), whatever the plan; never while it's declined.
  const t: any = await env.DB.prepare("select * from diy_track where json_extract(data, '$.site') = ? and json_extract(data, '$.declinedAt') is null and ((json_extract(data, '$.plan') = 'self' and json_extract(data, '$.paidAt') is not null) or json_extract(data, '$.approvedAt') is not null) order by num desc limit 1").bind(site).first().catch(() => null);
  // A website with a database of its own: the note the Studio keeps there (see diyGrant).
  const note: any = t ? null : await env.DB.prepare("select value from settings where scope = ? and name = 'diy'").bind("site:" + site).first().catch(() => null);
  let nd: any = null; try { nd = note ? JSON.parse(String(note.value || "{}")) : null; } catch { nd = null; }
  if (!t && nd?.ok) return diyDomainOn(env, site, p, req, { ...nd, domain: nd.domain || null }, async (v) => {
    const cur: any = await env.DB.prepare("select value from settings where scope = ? and name = 'diy'").bind("site:" + site).first().catch(() => null);
    let o: any = {}; try { o = JSON.parse(String(cur?.value || "{}")); } catch { o = {}; }
    if (v) o.domain = v; else delete o.domain;
    await env.DB.prepare("update settings set value = ?, updated_at = ? where scope = ? and name = 'diy'").bind(JSON.stringify(o), new Date().toISOString(), "site:" + site).run();
    // (its address goes off while a domain is connected, and comes back when it's removed)
    const ord: any = await env.DB.prepare("select studio, num, data from diy_track where json_extract(data, '$.site') = ?").bind(site).first().catch(() => null);
    if (ord) { await diySet(env, String(ord.studio), +ord.num, { domain: v || null }).catch(() => null); await subEnsure(env, String(ord.studio), +ord.num).catch(() => ""); } else await subBySite(env, site).catch(() => {});
  });
  if (!t && nd && !nd.ok) return json({ eligible: false, why: "assist" });
  if (!t) {
    // Why not, for the panel to say: the site tells its DIY number (DIY_0017 → 17); its order is looked at only to explain.
    const n = Math.floor(+(new URL(req.url).searchParams.get("num") || 0)); let why = "none";
    if (n > 0) {
      const rows = ((await env.DB.prepare("select * from diy_track where num = ?").bind(n).all().catch(() => null))?.results || []) as any[];
      const ds = rows.map((r) => diyData(r)), mine = ds.find((x) => x.site === site) || ds.find((x) => !x.site) || ds[0];
      if (mine) why = mine.site && mine.site !== site ? "other" : mine.declinedAt ? "declined" : (mine.approvedAt || (mine.paidAt && mine.plan === "self")) ? "unlinked" : !mine.paidAt ? "unpaid" : "assist";
    }
    return json({ eligible: false, why });
  }
  const td = diyData(t);
  return diyDomainOn(env, site, p, req, { ...td, url: await diyAddr(env, String(t.studio), +t.num, td, false).catch(() => td.url) || td.url }, async (v) => { await diySet(env, t.studio, t.num, { domain: v }); await subEnsure(env, String(t.studio), +t.num).catch(() => ""); });
}
/** Your domain from the customer's tracking key: { num, k, op?: "add" | "check" | "remove", domain? }. Open to a paid Self
 *  edit order or an Approved one (never a declined one), for the website it was made into. */
async function diyDomainKey(env: Env, id: string, req: Request): Promise<Response> {
  await ensure(env);
  const q: any = await req.json().catch(() => ({})), t = await diyByKey(env, id, q);
  if (!t) return err(404, "We couldn't find your website. Open your tracking page again.");
  const d = diyData(t), op = ["add", "check", "remove"].includes(q.op) ? String(q.op) : "";
  if (d.declinedAt) return json({ eligible: false, why: "declined" });
  if (!((d.plan === "self" && d.paidAt) || d.approvedAt)) return json({ eligible: false, why: d.paidAt ? "assist" : "unpaid" });
  if (!d.service || !(d.site || d.url)) return json({ eligible: false, why: "unlinked" });
  const inner = new Request("https://x/dqd" + (op ? "/" + op : ""), { method: op ? "POST" : "GET", ...(op ? { body: JSON.stringify({ domain: q.domain }) } : {}) });
  return diyDomainOn(env, String(d.site || ""), "/dqd" + (op ? "/" + op : ""), inner, { ...d, url: await diyAddr(env, id, +t.num, d, false).catch(() => d.url) || d.url }, async (v) => { await diySet(env, id, +t.num, { domain: v }); await subEnsure(env, id, +t.num).catch(() => ""); });
}
/** Your domain, once allowed: d has the Worker serving the site (service), its account and the domain so far; keep saves it. */
async function diyDomainOn(env: Env, _site: string, p: string, req: Request, d: any, keep: (v: any) => Promise<void>): Promise<Response> {
  const acct = String(d.account || env.CF_ACCOUNT || ""), token = otherToken(env, acct) || (acct && acct === env.CF_ACCOUNT ? env.CF_TOKEN || "" : "");
  const dom = d.domain && typeof d.domain === "object" ? d.domain : null;
  const say = (x: any = dom) => json({ eligible: true, ready: !!token && !!d.service, domain: x || null, url: d.url || "" });
  if (p === "/dqd" && req.method === "GET") return say();
  if (!token || !d.service) return err(409, "Connecting a domain isn't available for this website yet. Ask us to switch it on.");
  const set = async (v: any) => { await keep(v); return say(v); };
  const attach = async (name: string, zoneId: string) => {
    for (const hn of [name, "www." + name]) await cfApi(token, "PUT", `/accounts/${acct}/workers/domains`, { environment: "production", hostname: hn, service: d.service, zone_id: zoneId });
    return set({ name, zoneId, status: "connected", at: new Date().toISOString() });
  };
  try {
    if (p === "/dqd/add" && req.method === "POST") {
      if (dom?.status === "connected") return err(409, "Remove the domain you have first.");
      const b: any = await req.json().catch(() => ({})), name = String(b.domain || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "").replace(/\.$/, "");
      if (!DOMAIN_RE.test(name)) return err(400, "That doesn't look like a domain. Type it like example.com.");
      if (!wholeDomain(name)) return err(400, "Use your main domain, like example.com (www is added by itself).");
      const have: any[] = await cfApi(token, "GET", `/zones?name=${encodeURIComponent(name)}`);
      // Already on the account: only if this customer added it before (a domain someone else has there is refused).
      if (have?.length && have[0].id !== dom?.zoneId) return err(409, "That domain is already set up with us for another website. Contact us if it's yours.");
      // (a domain they added before but never switched over is taken off the account: it was only ever theirs)
      if (dom?.status === "pending" && dom.zoneId && dom.name !== name) await cfApi(token, "DELETE", `/zones/${dom.zoneId}`).catch(() => null);
      const z = have?.[0] || (await cfApi(token, "POST", "/zones", { name, account: { id: acct }, type: "full", jump_start: true }));
      if (z.status === "active") return attach(name, z.id);
      return set({ name, zoneId: z.id, ns: z.name_servers || [], registrar: String(z.original_registrar || "").slice(0, 80), was: (z.original_name_servers || []).slice(0, 4), status: "pending", at: new Date().toISOString() });
    }
    if (p === "/dqd/check" && req.method === "POST") {
      if (!dom?.zoneId || dom.status !== "pending") return say();
      await cfApi(token, "PUT", `/zones/${dom.zoneId}/activation_check`).catch(() => null);
      const z = await cfApi(token, "GET", `/zones/${dom.zoneId}`);
      return z.status === "active" ? attach(dom.name, dom.zoneId) : say({ ...dom, checked: new Date().toISOString() });
    }
    if (p === "/dqd/remove" && req.method === "POST") {
      if (dom?.status === "pending" && dom.zoneId) await cfApi(token, "DELETE", `/zones/${dom.zoneId}`).catch(() => null);
      if (dom?.status === "connected") for (const x of (await cfApi(token, "GET", `/accounts/${acct}/workers/domains?service=${encodeURIComponent(d.service)}`)) || []) if (x.hostname === dom.name || x.hostname === "www." + dom.name) await cfApi(token, "DELETE", `/accounts/${acct}/workers/domains/${x.id}`);
      return set(null);
    }
  } catch (e: any) { return err(502, e?.status === 403 || e?.code === 10000 ? "Our Cloudflare account doesn't allow adding domains right now. Contact us." : "Cloudflare said: " + String(e?.message || e).slice(0, 200)); }
  return err(404, "Not found.");
}
async function dqSubmit(env: Env, id: string, req: Request, ctx?: { waitUntil(p: Promise<unknown>): void }): Promise<Response> {
  await ensure(env);
  const raw = await req.text(); if (raw.length > 3_200_000) return err(413, "That is too big. Use smaller pictures or a smaller PDF.");
  let q: any; try { q = JSON.parse(raw || "{}"); } catch { return err(400, "Couldn't read the request."); }
  if (q.website) return json({ ok: true });
  if (!(await env.DB.prepare("select 1 from members where scope = ? limit 1").bind("studio:" + id).first())) return err(404, "Not found.");
  const ip = req.headers.get("cf-connecting-ip") || "x";
  if (!(await dqRate(env, "dq:" + id, 30, 3600)) || !(await dqRate(env, "dqip:" + ip, 6, 3600))) return err(429, "Too many requests just now. Please try again in a little while.");
  const kind = DQ_KINDS.includes(q.kind) ? q.kind : "", person = clip(q.person, 80), phone = clip(q.phone, 30), email = clip(q.email, 120), note = clip(q.note, 1000), name = clip(q.name, 120);
  if (!kind || !name) return err(400, "Something is missing from the design. Please start again.");
  if (!person) return err(400, "Please tell us your name.");
  if (!EMAIL_RE.test(email)) return err(400, email ? "That email address doesn't look right." : "Please give your email address.");
  // The email must be confirmed with the code sent to it (or, when this database can't send mail at all, with the pass it gave instead).
  const em = emailKey(email), [oexp, osig] = String(q.otp || "").split("."), [sexp, ssig] = String(q.skip || "").split(".");
  const okOtp = !!em && +oexp > Date.now() && osig === b64u(await hmac(env.SECRET, "dqotp:" + id + ":" + em + ":" + oexp));
  const okSkip = !okOtp && !!em && +sexp > Date.now() && ssig === b64u(await hmac(env.SECRET, "dqskip:" + id + ":" + em + ":" + sexp));
  // Sent from inside the Studio by one of its own members (Connect with Picaffectz while designing for a customer): the
  // member's sign-in stands in for the emailed code, so it goes straight through.
  const byMember = !okOtp && !okSkip && !!(await roleOf(env, "studio:" + id, await who(env, req)));
  if (!okOtp && !okSkip && !byMember) return err(403, "Please confirm your email address with the code we send you.");
  const answers = dqStrings(q.answers, 110, 3000), copy = dqCopy(q.copy);
  const draftId = String(q.draft || "").replace(/[^a-z0-9_-]/gi, "").slice(0, 40); if (draftId) answers.draftid = draftId;
  // The text read from the person's own document (kept longer than an ordinary answer) and the link they gave.
  answers.emailverified = okOtp ? "yes" : byMember ? "studio" : "no";
  if (typeof q.answers?.doctext === "string" && q.answers.doctext.trim()) answers.doctext = q.answers.doctext.slice(0, 12000);
  if (typeof q.answers?.docsec === "string" && q.answers.docsec.length <= 9000) { try { if (JSON.parse(q.answers.docsec)) answers.docsec = q.answers.docsec; } catch { /* not kept */ } }
  if (answers.doclink && !/^https?:\/\//i.test(answers.doclink)) delete answers.doclink;
  let logo = ""; if (typeof q.logo === "string" && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(q.logo) && q.logo.length <= 160_000) logo = q.logo;
  let pdf = "", pdfName = "";
  if (q.pdf && typeof q.pdf.b64 === "string") { if (!/^JVBER/.test(q.pdf.b64) || q.pdf.b64.length > 1_700_000 || !/^[A-Za-z0-9+/=]+$/.test(q.pdf.b64)) return err(400, "The menu must be a PDF under 1.2 MB."); pdf = q.pdf.b64; pdfName = clip(q.pdf.name, 100) || "menu.pdf"; }
  const made: any = await env.DB.prepare("insert into design_queries (studio, name, kind, person, phone, email, note, answers, copy, logo, pdf_name, pdf, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) returning id")
    .bind(id, name, kind, person, phone, email, note, JSON.stringify(answers), JSON.stringify(copy), logo, pdfName, pdf, new Date().toISOString()).first();
  // The pictures they chose (profile photo, banners, restaurant photos): each already made small on their device.
  if (made?.id && q.pics && typeof q.pics === "object") {
    const rows: [string, number, string][] = []; let total = 0;
    for (const slot of ["photo", "banner", "bimage", "photos"]) for (const [i, d] of (Array.isArray(q.pics[slot]) ? q.pics[slot] : []).slice(0, 4).entries()) {
      if (typeof d === "string" && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(d) && d.length <= 190_000 && total + d.length <= 700_000) { total += d.length; rows.push([slot, i, d]); }
    }
    if (rows.length) await env.DB.batch(rows.map(([slot, i, d]) => env.DB.prepare("insert or replace into design_pics (studio, ref, slot, idx, data) values (?, ?, ?, ?, ?)").bind(id, made.id, slot, i, d))).catch(() => {});
  }
  if (draftId) await env.DB.prepare("delete from design_drafts where studio = ? and id = ?").bind(id, draftId).run().catch(() => {});
  // Its DIY number, which the customer tracks it by.
  // (earlier submissions without one get theirs first, so the numbers follow the order they came in)
  if (made?.id) await diyBackfill(env, id).catch(() => {});
  const num = made?.id ? +(((await env.DB.prepare("select num from diy_track where studio = ? and qid = ?").bind(id, made.id).first().catch(() => null)) as any)?.num || 0) : 0;
  const tk = num ? await diyKey(env, id, num, email) : "", origin = httpsOrigin(req);
  if (num && origin) await diySet(env, id, num, { origin }).catch(() => {});
  // The request is kept either way; the email is a copy, so a mail problem never fails it.
  const mail = (async () => {
    let said = "";
    try {
      const owners = ((await env.DB.prepare("select email from members where scope = ? and role in ('owner', 'partner') order by role = 'owner' desc limit 3").bind("studio:" + id).all()).results || []).map((r: any) => r.email as string);
      if (!owners.length) said = "Not emailed: no owner address.";
      else if (!env.RESEND_API_KEY || !env.MAIL_FROM) said = "Not emailed: email (Resend) isn't set up on this database.";
      else {
        const rows: [string, string][] = [["Name", person], ["Phone", phone], ["Email", email], ["Type", DQ_LABEL[kind]], ["Website name", name], ["What they do", answers.about || ""], ["City", answers.city || ""], ["Pages", answers.pages || ""], ["Feel", answers.style || ""], ["Colour", answers.colour || ""], ["Items", (answers.items || "").replace(/\n/g, ", ")], ["Visitors can", answers.goal || ""], ["Hours", answers.hours || ""], ["Address", answers.address || ""], ["Their document", answers.doc || ""], ["Document link", answers.doclink || ""], ["Chosen look", [answers.theme, answers.accent, answers.mode].filter(Boolean).join(" · ")], ["Note", note]];
        const table = `<table style="border-collapse:collapse;margin:0 0 14px">${rows.filter(([, v]) => v).map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#666;vertical-align:top">${hesc(k)}</td><td style="padding:4px 0">${hesc(v).replace(/\n/g, "<br>")}</td></tr>`).join("")}</table>`;
        const E = await studioMails(env, id), M = studioMail(E, "diyRequest", { person, email, phone, name, type: DQ_LABEL[kind] || kind, studio: oneLine(String(E?.name || "")) }, { details: table }, { subject: `New website request: ${name} (${DQ_LABEL[kind]})`.slice(0, 150), html: WRAP(`<p style="margin:0 0 12px"><b>${hesc(person)}</b> designed a website on your DIY Studio page and wants to take it forward.</p>${table}<p style="margin:0;color:#666">Open Projects → DIY Studio Query in your Studio to see the preview.${pdf ? " A menu PDF is attached to the request there." : ""}</p>`) });
        await sendMail(env, owners, M.subject, M.html, EMAIL_RE.test(email) ? email : undefined, M.from);
      }
    } catch (e: any) { said = "Not emailed: " + String(e?.message || e).slice(0, 200); }
    if (said && made?.id) await env.DB.prepare("update design_queries set mail = ? where id = ?").bind(said, made.id).run().catch(() => {});
    // The customer's own copy: their DIY number and the link to follow it.
    if (num && env.RESEND_API_KEY && env.MAIL_FROM) try {
      const E = await studioMails(env, id), sn = oneLine(String(E?.name || "")) || "our studio", code = diyCode(num), link = origin ? diyLink(origin, num, tk) : "";
      const M = studioMail(E, "diyReceipt", { person, name, code, num: String(num), link, studio: sn, type: DQ_LABEL[kind] || kind }, { track: dlink(link, "Track my website") }, {
        subject: `Your website request ${code}: ${name}`.slice(0, 150),
        html: WRAP(`<p style="margin:0 0 12px">Hi ${hesc(person)},</p><p style="margin:0 0 12px">Thank you for designing <b>${hesc(name)}</b> with ${hesc(sn)}. We have your request.</p>`
          + `<p style="margin:0 0 6px;color:#555">Your request number</p><p style="margin:0 0 16px;font:700 26px/1.2 ui-monospace,Consolas,monospace;letter-spacing:.04em">${code}</p>`
          + (link ? `<p style="margin:0 0 16px"><a href="${hesc(link)}" style="display:inline-block;background:#2b50e6;color:#fff;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:8px">Track my website</a></p>` : "")
          + `<p style="margin:0 0 12px;color:#555">You can also open the DIY page, press <b>Track my web</b> and enter ${num} with this email address. You'll see your design and where it has got to.</p>`),
      });
      await sendMail(env, email, M.subject, M.html, undefined, M.from);
    } catch { /* the request is kept and tracked either way */ }
  })();
  if (ctx?.waitUntil) ctx.waitUntil(mail); else await mail;
  return json({ ok: true, ...(num ? { num, code: diyCode(num), k: tk } : {}) });
}

/** "DIY Studio": reads a public web page the visitor points to and returns its plain text and a few facts (name, description,
 *  phone, email, Instagram), so the site can start from what they already have. Public pages only, small, rate-limited. */
async function dqRead(env: Env, id: string, req: Request): Promise<Response> {
  const ip = req.headers.get("cf-connecting-ip") || "x";
  if (!(await dqRate(env, "dqrd:" + id, 60, 3600)) || !(await dqRate(env, "dqrdip:" + ip, 10, 3600))) return json({ error: "busy" });
  if (!(await studioIndex(env, id))) return err(404, "Not found.");
  let q: any; try { q = JSON.parse((await req.text()).slice(0, 2000) || "{}"); } catch { return json({ error: "Couldn't read the request." }); }
  const u = publicUrl(String(q.url || "").trim()); if (!u) return json({ error: "That isn't a public web address (it must start with https://)." });
  let html = "";
  try {
    const r = await fetch(u.href, { headers: { "User-Agent": "Mozilla/5.0 (site-studio reference reader)", Accept: "text/html" }, redirect: "follow", signal: AbortSignal.timeout(8000) });
    if (!r.ok) return json({ error: `That page answered ${r.status}.` });
    if (!/html|text\/plain/i.test(r.headers.get("content-type") || "")) return json({ error: "That address isn't a web page." });
    html = new TextDecoder().decode((await r.arrayBuffer()).slice(0, 2_000_000));
  } catch { return json({ error: "Couldn't open that address." }); }
  const dec = (t: string) => t.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&(?:#39|rsquo|lsquo);/g, "'").replace(/&#(\d{2,5});/g, (_, n) => String.fromCharCode(+n));
  const meta = (re: RegExp) => dec((re.exec(html)?.[1] || "").trim());
  const title = clip(meta(/<title[^>]*>([\s\S]*?)<\/title>/i), 160);
  const site = clip(meta(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']*)["']/i) || meta(/<meta[^>]+content=["']([^"']*)["'][^>]+property=["']og:site_name["']/i), 100);
  const description = clip(meta(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) || meta(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']*)["']/i) || meta(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i), 300);
  const extra: string[] = [];
  for (const m of html.matchAll(/href=["']tel:([^"']+)["']/gi)) extra.push("Call " + dec(m[1]).trim());
  for (const m of html.matchAll(/href=["']mailto:([^"'?]+)/gi)) extra.push("Email " + dec(m[1]).trim());
  const ig = /instagram\.com\/([\w.]{2,30})/i.exec(html); if (ig && !/^(p|reel|explore|accounts)$/i.test(ig[1])) extra.push("Instagram https://instagram.com/" + ig[1]);
  const body = noBlocks(html, "script|style|noscript|svg|head|template")
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article|footer|header|td|ul|ol)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ");
  const lines: string[] = [];
  for (const raw of dec(body).split("\n")) { const l = raw.replace(/\s+/g, " ").trim(); if (l.length >= 2 && l !== lines[lines.length - 1] && !codeLike(l)) lines.push(l); if (lines.length >= 400) break; }
  const text = [...new Set([...extra, ...lines])].join("\n").slice(0, 12000);
  if (!text && !title) return json({ error: "That page has no readable text (it may need JavaScript to show its content)." });
  // its pictures, with what the page says about each (DIY Studio places them on the new website by these)
  let pics: ReturnType<typeof pagePics> = []; try { pics = pagePics(html, u); } catch { /* text only */ }
  return json({ title, site, description, text, pics });
}

/** The AI that serves DIY Studio: the choice made under Settings → AI for DIY Studio, else the Studio's engine (also Settings → AI). The Picaffectz system (or an engine that isn't ready) has no AI here: the visitor's own device does the work. */
async function dqEngine(env: Env, idx: any): Promise<{ choice: string; ai: any }> {
  const mine = idx?.prefs?.design?.ai, g = idx?.ai?.engine;
  const choice = mine === "custom" || mine === "system" || mine === "cloudflare" ? mine : g === "custom" ? "custom" : g === "system" ? "system" : "cloudflare";
  let ai: any = null;
  if (choice === "custom") { const c = await anySetting(env, "ai"); if (c?.on && c.key && c.model && publicUrl(String(c.base || "").trim())) ai = customAI(c); }
  else if (choice === "cloudflare" && env.AI) ai = env.AI;
  return { choice, ai };
}

/** Reads a document or page's text and picks out what a visitor's answers need (their name, what they do, items, contact details…). With no AI available the visitor's device reads it by rules instead. */
/** The sections an AI found in a document (team, FAQ, pricing…), cut down to the fields and lengths the website uses. */
const DQ_SEC: Record<string, [string, number][]> = {
  services: [["title", 60], ["body", 220]], process: [["title", 60], ["body", 220]], highlights: [["title", 60], ["body", 220]], events: [["title", 60], ["body", 220]], values: [["title", 60], ["body", 220]], skills: [["title", 60], ["body", 220]],
  team: [["name", 50], ["role", 60], ["bio", 240]], testimonials: [["quote", 300], ["name", 50], ["role", 60], ["company", 60]], faq: [["q", 140], ["a", 400]],
  pricing: [["name", 40], ["price", 20], ["period", 30], ["blurb", 160]], stats: [["value", 20], ["label", 40]], work: [["title", 70], ["summary", 220], ["client", 60], ["result", 80]],
  offers: [["title", 60], ["body", 160], ["when", 40], ["price", 20]], experience: [["period", 30], ["title", 60], ["org", 60]], education: [["period", 30], ["title", 70], ["sub", 70]],
};
function dqSections(x: any): Record<string, any> {
  const out: Record<string, any> = {}; if (!x || typeof x !== "object") return out;
  for (const [k, fields] of Object.entries(DQ_SEC)) {
    if (!Array.isArray(x[k])) continue;
    const list = x[k].slice(0, 8).map((e: any) => { const o: any = {}; for (const [f, n] of fields) o[f] = clip(e?.[f], n); if (k === "pricing") o.features = (Array.isArray(e?.features) ? e.features : []).slice(0, 7).map((v: any) => clip(v, 80)).filter(Boolean); if (k === "experience") o.bullets = (Array.isArray(e?.bullets) ? e.bullets : []).slice(0, 4).map((v: any) => clip(v, 160)).filter(Boolean); if (["services", "process", "highlights", "events", "values", "skills"].includes(k)) o.bullets = []; return o; }).filter((o: any) => fields.some(([f]) => k === "team" ? f === "name" && o[f] : o[fields[0][0]]));
    if (list.length) out[k] = list;
  }
  for (const k of ["clients", "languages"]) if (Array.isArray(x[k])) { const l = x[k].slice(0, 12).map((v: any) => clip(v, 40)).filter(Boolean); if (l.length) out[k] = l; }
  for (const k of ["mission", "vision"]) { const v = clip(x[k], 220); if (v) out[k] = v; }
  return out;
}

/** Photos from Unsplash for a few words, asked with the owner's own access key (kept here; never sent to a browser). */
/** ---- The social photo wall's automatic photos (GET /wall/<site>): the newest posts of the owner's Instagram (with the token
 *  they saved) or the newest pins of a public Pinterest profile or board (its public feed, no key). */
type WallPic = { img: string; url: string; caption: string };
const igPics = (data: any): WallPic[] => (Array.isArray(data) ? data : []).map((m: any) => ({ img: String((m.media_type === "VIDEO" ? m.thumbnail_url : m.media_url) || ""), url: String(m.permalink || ""), caption: oneLine(String(m.caption || "")).slice(0, 160) })).filter((x: WallPic) => /^https:\/\//.test(x.img));
/** A token that starts with EAA is read through Facebook's Graph API. Meta gives this kind to newer apps (Instagram API with
 *  Unified login: the Instagram accounts shared with the token are listed by me/assigned_instagram_accounts), and to apps that
 *  reach the Instagram account through its Facebook Page (then it is the account linked to a Page the token can see). */
async function igMediaFb(token: string, n: number, handle = ""): Promise<{ items?: WallPic[]; error?: string }> {
  const G = "https://graph.facebook.com/", t = "access_token=" + encodeURIComponent(token), get = async (path: string) => { const r = await fetch(G + path + (path.includes("?") ? "&" : "?") + t, { signal: AbortSignal.timeout(15000) }); return { ok: r.ok, status: r.status, j: (await r.json().catch(() => null)) as any }; };
  const said = (x: { status: number; j: any }) => (x.j?.error?.message ? "Facebook said: " + String(x.j.error.message).slice(0, 220) : `Facebook answered ${x.status}.`);
  try {
    // a person's token lists their Pages; a Page's own token is asked about itself
    const F = "fields=name,instagram_business_account,connected_instagram_account", igOf = (p: any) => String(p?.instagram_business_account?.id || p?.connected_instagram_account?.id || "");
    let id = "", me = "", pages: any[] = [];
    // Unified login (what Meta gives newer apps): the token is a business one, and the Instagram accounts shared with it are listed directly
    const u = await get("me/assigned_instagram_accounts?fields=id,username&limit=20");
    if (u.ok) { const acc = (Array.isArray(u.j?.data) ? u.j.data : []).find((x: any) => x?.id); id = String(acc?.id || ""); me = String(acc?.username || "").toLowerCase(); }
    const a = id ? { ok: true, status: 200, j: null as any } : await get("me/accounts?" + F + "&limit=50");
    if (!id && a.ok) { pages = Array.isArray(a.j?.data) ? a.j.data : []; id = pages.map(igOf).find(Boolean) || ""; }
    if (!id) { const b = await get("me?" + F); if (b.ok) id = igOf(b.j); else if (!a.ok) return { error: said(a) }; }
    if (!/^\d+$/.test(id)) {
      // say which of the things it needs is missing: the permissions the token was given, and the Pages it can see
      const pr = await get("me/permissions"), have: string[] = pr.ok && Array.isArray(pr.j?.data) ? pr.j.data.filter((x: any) => x?.status === "granted").map((x: any) => String(x.permission)) : [];
      const lack = ["pages_show_list", "instagram_basic"].filter((x) => !have.includes(x));
      if (pr.ok && lack.length) return { error: `This Facebook token wasn't given the permission${lack.length > 1 ? "s" : ""} ${lack.join(" and ")}${have.length ? ` (it has: ${have.slice(0, 12).join(", ")})` : ""}. Easiest: in your Meta app open Instagram API → “API setup with Unified login” → “2. Generate access tokens” and press Generate token beside your Instagram account, then paste that token here. (A token from Graph API Explorer needs pages_show_list, instagram_basic and pages_read_engagement ticked.)` };
      if (!pages.length) return { error: "This Facebook token can't see any Facebook Page. When Meta asks which Pages the app may use, tick the Page your Instagram account is linked to (or choose all), then generate the token again. If the Page belongs to a business portfolio, also add the permission business_management." };
      return { error: `This Facebook token can see ${pages.length === 1 ? "the Page" : "the Pages"} ${pages.slice(0, 5).map((p) => "“" + oneLine(String(p?.name || p?.id || "")).slice(0, 40) + "”").join(", ")}, but no Instagram account is linked to ${pages.length === 1 ? "it" : "any of them"}. Link your Instagram account to the Page (the Page's Settings → Linked accounts → Instagram), make sure it is a Business or Creator account, then press Test again.` };
    }
    // Another account's posts, by its handle (Meta's Business Discovery): any public Business or Creator account can be read
    // through the token's own account. The token's own handle is simply its own posts.
    if (handle && !me) { const w = await get(id + "?fields=username"); if (w.ok) me = String(w.j?.username || "").toLowerCase(); }
    if (handle && handle.toLowerCase() !== me) {
      const d = await get(id + `?fields=business_discovery.username(${handle}){username,media.limit(${n}){caption,media_type,media_url,thumbnail_url,permalink}}`);
      if (d.ok) return { items: igPics(d.j?.business_discovery?.media?.data) };
      const msg = String(d.j?.error?.message || "");
      return { error: /username|user id|cannot find|does not exist|unsupported get/i.test(msg) || d.j?.error?.code === 110 ? `Instagram can't show @${handle}: the account has to exist, be public, and be a Business or Creator account (free to switch in the Instagram app).` : said(d) };
    }
    const m = await get(id + `/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink&limit=${n}`);
    return m.ok ? { items: igPics(m.j?.data) } : { error: said(m) };
  } catch { return { error: "Facebook didn't answer in time." }; }
}
/** `handle`: whose posts (another account is looked up through the token's own account; empty = the token's own account).
 *  `shared`: the token is the Studio's, serving a site that has none of its own, so it may only be used for that site's handle. */
async function igMedia(token: string, n: number, handle = "", shared = false): Promise<{ items?: WallPic[]; error?: string }> {
  if (/^EAA/.test(token)) return igMediaFb(token, n, handle);
  if (shared) return { error: "The Studio's Instagram token is the kind that can only show its own account (it starts with IGAA). A token that starts with EAA is needed to show other accounts by their handle." };
  try {
    const r = await fetch(`https://graph.instagram.com/me/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink&limit=${n}&access_token=${encodeURIComponent(token)}`, { signal: AbortSignal.timeout(15000) });
    const j: any = await r.json().catch(() => null);
    if (!r.ok) return { error: j?.error?.message ? "Instagram said: " + String(j.error.message).slice(0, 200) : `Instagram answered ${r.status}.` };
    return { items: igPics(j?.data) };
  } catch { return { error: "Instagram didn't answer in time." }; }
}
/** Renews the token when it is over 30 days old (it can be renewed from one day after it was made until it runs out at 60). */
async function igRenew(env: Env, scope: string, c: any) {
  // a Facebook token (EAA…) can only be renewed with the app's secret, which is not kept here: the owner pastes a new one when it runs out
  if (/^EAA/.test(String(c.token)) || Date.now() - (+c.at || 0) < 30 * 86400000) return;
  try {
    const r = await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(String(c.token))}`, { signal: AbortSignal.timeout(15000) });
    const j: any = await r.json().catch(() => null);
    // a failed renewal is tried again a day later, not on every visit
    await putSetting(env, scope, "ig", r.ok && j?.access_token ? { ...c, token: String(j.access_token), at: String(Date.now()) } : { ...c, at: String(Date.now() - 29 * 86400000) });
  } catch { /* tried again next time */ }
}
/** A Pinterest profile or board, as the owner wrote it (name, name/board or its address) → its public feed's address. */
function pinFeed(src: string): string | null {
  const m = String(src || "").trim().replace(/^@/, "").replace(/^https?:\/\/(?:[a-z]{2,3}\.)?pinterest\.[a-z.]{2,6}\//i, "").replace(/[?#].*$/, "").split("/").filter(Boolean);
  if (!m.length || m.length > 2 || m.some((x) => !/^[\w.%-]{1,80}$/.test(x))) return null;
  return "https://www.pinterest.com/" + m[0] + (m[1] ? "/" + m[1] + ".rss" : "/feed.rss");
}
const unXml = (t: string) => t.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, "&");
function pinParse(xml: string, n: number): WallPic[] {
  const out: WallPic[] = [];
  for (const it of xml.match(/<item\b[\s\S]*?<\/item>/g) || []) {
    const tag = (k: string) => unXml((it.match(new RegExp("<" + k + "\\b[^>]*>([\\s\\S]*?)</" + k + ">")) || [])[1] || "").trim();
    const img = (tag("description").match(/<img[^>]+src=["']([^"']+)["']/i) || [])[1] || "", url = tag("link");
    if (!/^https:\/\/i\.pinimg\.com\//.test(img) || !/^https:\/\/([a-z]{2,3}\.)?pinterest\.[a-z.]{2,6}\//.test(url)) continue;
    out.push({ img: img.replace(/\/\d{2,4}x\//, "/564x/"), url, caption: oneLine(tag("title").replace(/<[^>]+>/g, "")).slice(0, 160) });
    if (out.length >= n) break;
  }
  return out;
}
async function pinMedia(src: string, n: number): Promise<{ items?: WallPic[]; error?: string }> {
  const feed = pinFeed(src); if (!feed) return { error: "That doesn't look like a Pinterest profile or board. Write it as name or name/board, or paste its address." };
  try {
    const r = await fetch(feed, { signal: AbortSignal.timeout(15000), headers: { "User-Agent": "Mozilla/5.0 (compatible; PicaffectzStudio/1.0; +https://picaffectz.com)", Accept: "application/rss+xml, application/xml;q=0.9, text/xml;q=0.8" } });
    if (r.status === 404) return { error: "Pinterest has no public profile or board at that address." };
    if (!r.ok) return { error: `Pinterest answered ${r.status}.` };
    const items = pinParse(await r.text(), n);
    return items.length ? { items } : { error: "Pinterest's feed for that profile or board has no pins with pictures (a secret board has no feed)." };
  } catch { return { error: "Pinterest didn't answer in time." }; }
}
const igHandle = (v: unknown) => { const h = String(v || "").trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/[/?#].*$/, ""); return /^[A-Za-z0-9._]{1,30}$/.test(h) ? h : ""; };
/** The Studio's own Instagram token (Settings → General), which serves every site on this database that has none of its own. */
async function studioIg(env: Env): Promise<any | null> {
  const r: any = await env.DB.prepare("select scope from settings where name = 'ig' and scope like 'studio:%' order by updated_at desc limit 1").first().catch(() => null);
  const c = r ? await getSetting(env, r.scope, "ig").catch(() => null) : null; return c?.on && c.token ? c : null;
}
/** The Studio's token is shared and the address is public, so a site may spend it on a limited number of accounts a day:
 *  12 different handles that were found, and 40 that weren't (a handle typed letter by letter in the Studio is many handles that
 *  aren't found, so those are counted apart and generously). The site must be one this database knows.
 *  igHandleOk says whether one more may be tried; igHandleNote records how it went. */
type IgTry = [string, number, number?];
/** Where a site's tries are counted: under the site itself when this database knows it; otherwise (a site kept on a database of
 *  its own, or on GitHub Pages, that asks the Studio's database for its wall) in one shared count for all such sites. */
async function igBucket(env: Env, site: string): Promise<{ scope: string; found: number; missed: number }> {
  const scope = "site:" + site;
  const known = (await env.DB.prepare("select 1 x from members where scope = ? limit 1").bind(scope).first().catch(() => null)) || (await env.DB.prepare("select 1 x from files where scope = ? limit 1").bind(scope).first().catch(() => null));
  return known ? { scope, found: 12, missed: 40 } : { scope: "wall:others", found: 150, missed: 300 };
}
async function igTries(env: Env, scope: string): Promise<IgTry[]> { const cur = await getSetting(env, scope, "igh").catch(() => null), now = Date.now(); return (Array.isArray(cur?.l) ? cur.l : []).filter((x: any) => Array.isArray(x) && now - +x[1] < 86400000); }
async function igHandleOk(env: Env, site: string, handle: string): Promise<boolean> {
  const h = handle.toLowerCase(), B = await igBucket(env, site), list = await igTries(env, B.scope);
  if (list.some((x) => x[0] === h && x[2] === 1)) return true;
  return list.filter((x) => x[2] === 1).length < B.found && list.filter((x) => x[2] !== 1).length < B.missed;
}
async function igHandleNote(env: Env, site: string, handle: string, found: boolean) {
  const h = handle.toLowerCase(), B = await igBucket(env, site), list = await igTries(env, B.scope);
  if (list.some((x) => x[0] === h && (x[2] === 1) === found)) return;
  await putSetting(env, B.scope, "igh", { l: [...list.filter((x) => x[0] !== h), [h, Date.now(), found ? 1 : 0]].slice(-500) }).catch(() => {});
}
async function wallFeed(env: Env, site: string, src: string, pin: string, n: number, handle = ""): Promise<{ items?: WallPic[]; error?: string }> {
  if (src === "pinterest") return pinMedia(pin, n);
  const scope = "site:" + site, c = await getSetting(env, scope, "ig").catch(() => null);
  // the site's own token: its own posts, or the handle it names
  if (c?.on && c.token) { await igRenew(env, scope, c); return igMedia(String(((await getSetting(env, scope, "ig").catch(() => null)) || c).token), n, handle); }
  // no token of its own: the Studio's, for the handle the site gives
  const s = await studioIg(env);
  if (!s) return { error: "Instagram isn't connected yet: neither for this site nor for the Studio." };
  if (!handle) return { error: "Give the wall your Instagram handle (Social photo wall → Your handle)." };
  if (!(await igHandleOk(env, site, handle))) return { error: "Too many different Instagram accounts have been asked for today. Try again tomorrow." };
  const r = await igMedia(String(s.token), n, handle, true);
  await igHandleNote(env, site, handle, !!r.items);
  return r;
}
async function unsplashFind(key: string, words: string, n: number): Promise<{ photos?: any[]; error?: string }> {
  try {
    const r = await fetch(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(words)}&per_page=${Math.max(1, Math.min(30, n))}&orientation=landscape&content_filter=high`, { signal: AbortSignal.timeout(15000), headers: { Authorization: "Client-ID " + key, "Accept-Version": "v1" } });
    if (r.status === 401) return { error: "Unsplash didn't accept the access key. Check it under Settings → AI → Pictures drawn by AI." };
    if (r.status === 403 || r.status === 429) return { error: "Unsplash's hourly limit for this key is used up (50 searches an hour until Unsplash approves the app). Please try again later." };
    const j: any = await r.json().catch(() => null);
    if (!r.ok) return { error: `Unsplash answered ${r.status}${j?.errors?.[0] ? ": " + String(j.errors[0]).slice(0, 140) : ""}` };
    const photos = (j?.results || []).filter((x: any) => x?.urls?.regular).map((x: any) => ({ url: x.urls.raw ? String(x.urls.raw) + "&w=1600&q=70&fm=webp&fit=max" : String(x.urls.regular), thumb: x.urls.raw ? String(x.urls.raw) + "&w=480&q=60&fm=webp&fit=max" : String(x.urls.small || x.urls.regular), alt: String(x.alt_description || x.description || "").slice(0, 160), src: "unsplash", by: String(x.user?.name || "").slice(0, 80), link: String(x.user?.links?.html || ""), page: String(x.links?.html || ""), dl: String(x.links?.download_location || "") }));
    return photos.length ? { photos } : { error: "Unsplash has no photo for those words. Try simpler words." };
  } catch { return { error: "Unsplash didn't answer in time. Please try again." }; }
}
/** Pexels: real photos for words (the owner's own free key). Same answer shape as unsplashFind; the page and photographer are credited. */
async function pexelsFind(key: string, words: string, n: number): Promise<{ photos?: any[]; error?: string }> {
  try {
    const r = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(words)}&per_page=${Math.max(1, Math.min(30, n))}&orientation=landscape`, { signal: AbortSignal.timeout(15000), headers: { Authorization: key } });
    if (r.status === 401 || r.status === 403) return { error: "Pexels didn't accept the API key. Check it under Settings → AI → Photos." };
    if (r.status === 429) return { error: "Pexels' hourly limit for this key is used up. Please try again later." };
    const j: any = await r.json().catch(() => null);
    if (!r.ok) return { error: `Pexels answered ${r.status}` };
    const photos = (j?.photos || []).filter((x: any) => x?.src?.original).map((x: any) => { const o = String(x.src.original).split("?")[0]; return { url: o + "?auto=compress&cs=tinysrgb&w=1600", thumb: o + "?auto=compress&cs=tinysrgb&w=480", by: String(x.photographer || "").slice(0, 80), link: String(x.photographer_url || ""), page: String(x.url || ""), alt: String(x.alt || "").slice(0, 160), src: "pexels" }; });
    return photos.length ? { photos } : { error: "Pexels has no photo for those words. Try simpler words." };
  } catch { return { error: "Pexels didn't answer in time. Please try again." }; }
}
/** Short looping clips for a video element pack, from Pexels videos with the Studio's saved Pexels key: the smallest MP4 that is
 *  still sharp (about 640 px), with its poster picture; each search kept 30 days (photo_cache). */
async function packVideos(env: Env, words: string): Promise<{ videos?: any[]; error?: string }> {
  const px: any = await anySetting(env, "px");
  if (!px?.key) return { error: "Video packs need a free Pexels key under Settings → AI → Photos." };
  const k = `pexels-video|${words.toLowerCase()}`, cached = (await upgradedTo(env, "photo_cache")) ? ((await env.DB.prepare("select v, at from photo_cache where k = ?").bind(k).first()) as any) : null;
  if (cached && Date.now() - +cached.at < 30 * 86400e3) { try { return { videos: JSON.parse(cached.v) }; } catch { /* fetch again */ } }
  try {
    const r = await fetch(`https://api.pexels.com/videos/search?query=${encodeURIComponent(words)}&per_page=12&size=small`, { signal: AbortSignal.timeout(15000), headers: { Authorization: String(px.key) } });
    if (r.status === 401 || r.status === 403) return { error: "Pexels didn't accept the API key. Check it under Settings → AI → Photos." };
    if (r.status === 429) return { error: "Pexels' hourly limit for this key is used up. Please try again later." };
    const j: any = await r.json().catch(() => null);
    if (!r.ok) return { error: `Pexels answered ${r.status}` };
    const videos = (j?.videos || []).filter((v: any) => (v?.duration || 0) <= 30).map((v: any) => {
      const files = (v.video_files || []).filter((f: any) => f?.file_type === "video/mp4" && /^https:\/\//.test(String(f.link || "")) && (f.width || 0) >= 360).sort((a: any, b: any) => Math.abs((a.width || 0) - 640) - Math.abs((b.width || 0) - 640));
      return files[0] ? { url: String(files[0].link), poster: String(v.image || ""), by: String(v.user?.name || ""), link: String(v.url || ""), kind: "video" } : null;
    }).filter(Boolean).slice(0, 8);
    if (!videos.length) return { error: "Pexels has no clip for those words." };
    if (await upgradedTo(env, "photo_cache")) await env.DB.prepare("insert into photo_cache (k, v, at) values (?, ?, ?) on conflict (k) do update set v = excluded.v, at = excluded.at").bind(k, JSON.stringify(videos), Date.now()).run().catch(() => {});
    return { videos };
  } catch { return { error: "Pexels didn't answer in time. Please try again." }; }
}
/** Photos for a site's theme: from the saved Unsplash key, else the Pexels key; each search is kept 30 days (photo_cache). */
async function themePhotos(env: Env, words: string, n: number): Promise<{ photos?: any[]; error?: string; source?: string }> {
  const un: any = await anySetting(env, "un"), px: any = await anySetting(env, "px");
  const src = un?.key ? "unsplash" : px?.key ? "pexels" : "";
  if (!src) return { error: "No photo key is saved yet. Add a free Unsplash or Pexels key under Settings → AI → Photos." };
  const k = `${src}|${n}|${words.toLowerCase()}`, cached = (await upgradedTo(env, "photo_cache")) ? ((await env.DB.prepare("select v, at from photo_cache where k = ?").bind(k).first()) as any) : null;
  if (cached && Date.now() - +cached.at < 30 * 86400e3) { try { return { photos: JSON.parse(cached.v), source: src }; } catch { /* fetch again */ } }
  const r = src === "unsplash" ? await unsplashFind(String(un.key), words, Math.min(n, 30)) : await pexelsFind(String(px.key), words, n);
  if (r.photos && (await upgradedTo(env, "photo_cache"))) await env.DB.prepare("insert into photo_cache (k, v, at) values (?, ?, ?) on conflict (k) do update set v = excluded.v, at = excluded.at").bind(k, JSON.stringify(r.photos), Date.now()).run().catch(() => {});
  return { ...r, source: src };
}
/** Unsplash asks to be told when one of its photos is used: its "download" address is called, with the key. */
async function dqPhotoUsed(env: Env, id: string, req: Request): Promise<Response> {
  if (!(await dqRate(env, "dqun2:" + id, 400, 3600))) return json({ ok: true });
  let q: any; try { q = JSON.parse((await req.text()).slice(0, 2000) || "{}"); } catch { return json({ ok: true }); }
  const dl = String(q.dl || ""), c: any = await anySetting(env, "un");
  if (c?.key && /^https:\/\/api\.unsplash\.com\/photos\/[\w-]{3,40}\/download(\?[\w=&%.-]{0,400})?$/.test(dl)) await fetch(dl, { signal: AbortSignal.timeout(8000), headers: { Authorization: "Client-ID " + c.key, "Accept-Version": "v1" } }).catch(() => {});
  return json({ ok: true });
}

/** A picture drawn from words by the Studio's own AI engine (Cloudflare's: the fast FLUX model). The Picaffectz system can't draw: the page then says so. */
async function dqImage(env: Env, id: string, req: Request): Promise<Response> {
  const ip = req.headers.get("cf-connecting-ip") || "x";
  if (!(await dqRate(env, "dqimg:" + id, 120, 3600)) || !(await dqRate(env, "dqimgip:" + ip, 16, 3600))) return json({ engine: "system", error: "busy" });
  const idx = await studioIndex(env, id); if (!idx) return err(404, "Not found.");
  let body: any; try { body = JSON.parse((await req.text()).slice(0, 2000) || "{}"); } catch { return err(400, "Couldn't read the request."); }
  return drawPicture(env, idx, body);
}
/** A picture from a few words with the Studio's settings: photos found on Unsplash, or drawn by its AI engine (Cloudflare AI or
 *  the owner's own AI API). Used by DIY Studio (dqImage) and by a site's own admin page (/ai/draw). */
async function drawPicture(env: Env, idx: any, body: any): Promise<Response> {
  const d = idx?.prefs?.design;
  if (d?.images?.source === "unsplash") {
    const b: any = body || {};
    const words = clip(b.words || b.prompt, 120); if (words.length < 2) return err(400, "Describe the picture first.");
    const c: any = await anySetting(env, "un"); if (!c?.key) return json({ engine: "unsplash", error: "No Unsplash access key is saved yet. Add it under Settings → AI → Pictures drawn by AI." });
    return json({ engine: "unsplash", ...(await unsplashFind(String(c.key), words, +b.n || 4)) });
  }
  // Anything but Unsplash is drawn by the Studio's engine (there is no other generator).
  const { choice, ai } = await dqEngine(env, idx); if ((choice !== "cloudflare" && choice !== "custom") || !ai) return json({ engine: "system" });
  const q: any = body || {};
  const prompt = clip(q.prompt, 400); if (prompt.length < 3) return err(400, "Describe the picture first.");
  if (choice === "custom") {
    // The owner's own API: an OpenAI-style picture endpoint, with the picture model named in Settings (or a known one for OpenAI and Gemini).
    try {
      const c: any = await anySetting(env, "ai"), base = String(c?.base || "").trim().replace(/\/+$/, "").replace(/\/chat\/completions$/, "");
      const model = String(c?.image || "").trim() || (/api\.openai\.com/.test(base) ? "dall-e-3" : /generativelanguage\.googleapis\.com/.test(base) ? "gemini-2.5-flash-image" : "");
      if (!model) return json({ engine: "custom", error: "No picture model is set. Add one under Settings → AI (for example dall-e-3 or gemini-2.5-flash-image)." });
      // Gemini's picture models ("…-image", "nano banana") are not on its OpenAI-style address: they are asked on Google's own endpoint.
      if (/generativelanguage\.googleapis\.com/.test(base) && !/imagen/i.test(model)) {
        const g = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model.replace(/^models\//, ""))}:generateContent`, { signal: AbortSignal.timeout(60000), method: "POST", headers: { "x-goog-api-key": c.key, "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ parts: [{ text: "Draw this picture: " + prompt }] }], generationConfig: { responseModalities: ["IMAGE", "TEXT"] } }) });
        const gj: any = await g.json().catch(() => null);
        if (!g.ok) return json({ engine: "custom", error: `Google answered ${g.status}: ` + String(gj?.error?.message || "").slice(0, 160) });
        const part = (gj?.candidates?.[0]?.content?.parts || []).find((x: any) => x?.inlineData?.data || x?.inline_data?.data), gi = part?.inlineData?.data || part?.inline_data?.data;
        if (typeof gi !== "string" || gi.length < 100) return json({ engine: "custom", error: "Google returned no picture (the words may have been filtered, or this model doesn't draw)." });
        return json({ engine: "custom", image: gi });
      }
      // Gemini's own picture models (the "Nano Banana" ones) draw through generateContent; the OpenAI-style address only knows Imagen.
      if (/generativelanguage\.googleapis\.com/.test(base) && !/^imagen/i.test(model)) {
        const g = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model.replace(/^models\//, ""))}:generateContent`, { method: "POST", signal: AbortSignal.timeout(60000), headers: { "x-goog-api-key": c.key, "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ["IMAGE"] } }) });
        if (!g.ok) { const t = (await g.text()).replace(/\s+/g, " "); const m = /"message":\s*"([^"]{1,200})/.exec(t); return json({ engine: "custom", error: `Gemini answered ${g.status}${m ? ": " + m[1] : ""}` }); }
        const gj: any = await g.json().catch(() => null), parts: any[] = gj?.candidates?.[0]?.content?.parts || [], inl = parts.map((x) => x?.inlineData || x?.inline_data).find((x) => x?.data);
        if (!inl) return json({ engine: "custom", error: "Gemini returned no picture. That model may not draw pictures; try gemini-2.5-flash-image." });
        return json({ engine: "custom", image: inl.data });
      }
      const send = (fmt: boolean) => fetch(base + "/images/generations", { signal: AbortSignal.timeout(60000), method: "POST", headers: { Authorization: "Bearer " + c.key, "Content-Type": "application/json" }, body: JSON.stringify({ model, prompt, n: 1, ...(fmt ? { response_format: "b64_json" } : {}) }) });
      let r = await send(true); if (r.status === 400) r = await send(false);
      if (!r.ok) { const t = (await r.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 140); return json({ engine: choice, error: `Your AI API answered ${r.status} for the picture model "${model}"${t ? ": " + t : ""}` }); }
      const j: any = await r.json().catch(() => null), x = j?.data?.[0];
      let img = typeof x?.b64_json === "string" ? x.b64_json : "";
      if (!img && typeof x?.url === "string" && publicUrl(x.url)) { const b = new Uint8Array(await (await fetch(x.url)).arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); img = btoa(s); }
      if (img.length < 100) return json({ engine: choice, error: "empty" });
      return json({ engine: "custom", image: img });
    } catch (e: any) { return json({ engine: choice, error: String(e?.message || e).slice(0, 160) }); }
  }
  try {
    const r: any = await ai.run("@cf/black-forest-labs/flux-1-schnell", { prompt, steps: 4 });
    const img = typeof r?.image === "string" ? r.image : "";
    if (img.length < 100) return json({ engine: choice, error: "empty" });
    return json({ engine: "cloudflare", image: img });
  } catch (e: any) { return json({ engine: choice, error: String(e?.message || e).slice(0, 160) }); }
}

async function dqUnderstand(env: Env, id: string, req: Request): Promise<Response> {
  const ip = req.headers.get("cf-connecting-ip") || "x";
  if (!(await dqRate(env, "dqun:" + id, 80, 3600)) || !(await dqRate(env, "dqunip:" + ip, 12, 3600))) return json({ engine: "system", error: "busy" });
  const idx = await studioIndex(env, id); if (!idx) return err(404, "Not found.");
  const { choice, ai } = await dqEngine(env, idx); if (!ai) return json({ engine: "system" });
  let q: any; try { q = JSON.parse((await req.text()).slice(0, 20000) || "{}"); } catch { return err(400, "Couldn't read the request."); }
  const kind = DQ_KINDS.includes(q.kind) ? q.kind : "business", text = clip(q.text, 9000); if (text.length < 30) return json({ engine: "system" });
  const sys = `You read the text of a ${DQ_LABEL[kind].toLowerCase()}'s document or web page and pick out facts for a website. Use ONLY facts written in the text. Never invent anything. Leave out what isn't there. Reply with JSON only: {"name": short name (max 45 chars), "about": what they do in one short line (max 100 chars), "city": city or area, "story": 1-2 plain sentences about them (max 300 chars), "usp": what makes them special (max 160 chars), "items": up to 8 short names of the ${kind === "store" ? "products" : kind === "restaurant" ? "dishes" : kind === "portfolio" ? "skills" : "services"} they offer, "phone": phone number, "email": email address, "hours": opening hours in one line, "address": street address, "social": Instagram address, "sections": {each of these only when the text has it: "services": [{"title","body"}], "team": [{"name","role","bio"}], "testimonials": [{"quote","name","role","company"}], "faq": [{"q","a"}], "pricing": [{"name","price","period","blurb","features":[]}], "process": [{"title","body"}], "stats": [{"value","label"}], "clients": [names], "work": [{"title","summary","client","result"}], "highlights": [{"title","body"}], "offers": [{"title","body","when","price"}], "events": [{"title","body"}], "experience": [{"period","title","org","bullets":[]}], "education": [{"period","title","sub"}], "languages": [names], "mission": text, "vision": text, "values": [{"title","body"}]}}. Copy the wording of the text; keep every entry short. Use plain words.`;
  try {
    const r: any = await ai.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", { messages: [{ role: "system", content: sys }, { role: "user", content: text }], max_tokens: 2200, temperature: 0.1, response_format: { type: "json_object" } });
    const t = typeof r?.response === "string" ? r.response : JSON.stringify(r?.response ?? r);
    let j: any; try { j = JSON.parse(t); } catch { const m = /\{[\s\S]*\}/.exec(t); j = m ? JSON.parse(m[0]) : null; }
    if (!j || typeof j !== "object") return json({ engine: "system", error: "unreadable" });
    const f: any = {}; for (const [k, n] of [["name", 60], ["about", 110], ["city", 60], ["story", 400], ["usp", 200], ["phone", 30], ["email", 80], ["hours", 90], ["address", 140], ["social", 120]] as [string, number][]) { const v = clip(j[k], n); if (v) f[k] = v; }
    const items = (Array.isArray(j.items) ? j.items : []).map((x: any) => clip(x, 60)).filter(Boolean).slice(0, 8); if (items.length) f.items = items;
    const sections = dqSections(j.sections); if (Object.keys(sections).length) f.sections = sections;
    return json({ engine: choice, fields: f });
  } catch (e: any) { return json({ engine: "system", error: String(e?.message || e).slice(0, 160) }); }
}

async function dqWrite(env: Env, id: string, req: Request): Promise<Response> {
  const ip = req.headers.get("cf-connecting-ip") || "x";
  if (!(await dqRate(env, "dqai:" + id, 80, 3600)) || !(await dqRate(env, "dqaiip:" + ip, 12, 3600))) return json({ engine: "system", error: "busy" });
  const idx = await studioIndex(env, id); if (!idx) return err(404, "Not found.");
  const { choice, ai } = await dqEngine(env, idx);
  // The Picaffectz system (or an engine that isn't ready) writes on the visitor's own device.
  if (!ai) return json({ engine: "system" });
  let q: any; try { q = JSON.parse((await req.text()).slice(0, 20000) || "{}"); } catch { return err(400, "Couldn't read the request."); }
  const kind = DQ_KINDS.includes(q.kind) ? q.kind : "business", brand = clip(q.brand, 80); if (!brand) return err(400, "Missing name.");
  const items: string[] = (Array.isArray(q.items) ? q.items : []).slice(0, 8).map((x: any) => clip(x, 100)).filter(Boolean);
  const facts = [["About", clip(q.about, 200)], ["City", clip(q.city, 60)], ["Their story", clip(q.story, 900)], ["What makes them special", clip(q.usp, 400)], ["From their own document (use only facts found here)", clip(q.doc, 3000)]].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join("\n");
  const noun = kind === "store" ? "products" : kind === "restaurant" ? "dishes" : kind === "portfolio" ? "skills" : "services";
  const sys = `You write short, friendly website text in plain words for a small ${DQ_LABEL[kind].toLowerCase()}. Use ONLY what the owner told you. Never invent facts: no years, numbers, prices, awards, client names, addresses or claims. Keep every line short and simple. Return JSON only: {"tagline": at most 8 words, "hero_text": at most 30 words, "about_text": four to five short lines (about 60 words in all), built only from their About, services and what makes them special (a story they wrote is shown as it is, separately), "services_text": four to five short lines (about 55 words) that sum up what they offer, built only from their services, About and what makes them special, "work_text": four to five short lines (about 55 words) that sum up the projects they delivered, built only from the projects listed (empty text if none are listed), "cta_text": at most 14 words, "items": [{"name": the ${noun.slice(0, -1)} exactly as given, "text": one sentence of at most 18 words describing it, using their About line, story and what makes them special where they fit, without inventing facts}] in the same order, "faq": [{"q": question, "a": answer}] three general questions a customer might ask, answered without inventing facts}.`;
  const work: string[] = (Array.isArray(q.work) ? q.work : []).slice(0, 6).map((x: any) => clip(x, 160)).filter(Boolean);
  const user = `Name: ${brand}\n${facts}\n${noun}: ${items.join("; ") || "(none given)"}${work.length ? `\nProjects delivered: ${work.join("; ")}` : ""}`;
  try {
    const r: any = await ai.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", { messages: [{ role: "system", content: sys }, { role: "user", content: user }], max_tokens: 1600, temperature: 0.7, response_format: { type: "json_object" } });
    const t = typeof r?.response === "string" ? r.response : JSON.stringify(r?.response ?? r);
    let j: any; try { j = JSON.parse(t); } catch { const m = /\{[\s\S]*\}/.exec(t); j = m ? JSON.parse(m[0]) : null; }
    const copy = dqCopy(j); if (!Object.keys(copy).length) return json({ engine: "system", error: "unreadable" });
    return json({ engine: choice, copy });
  } catch (e: any) { return json({ engine: "system", error: String(e?.message || e).slice(0, 160) }); }
}

export default {
  async fetch(req: Request, env: Env, ctx?: { waitUntil(p: Promise<unknown>): void }): Promise<Response> {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const u = new URL(req.url), p = u.pathname.replace(/\/+$/, "") || "/";
    ORIGIN = u.origin;
    // A DIY website's address (name.picaffectz.com): forwarded to its website before anything else here.
    if (!u.hostname.endsWith(".workers.dev")) { try { const s = await subServe(env, req, u); if (s) return s; } catch (e: any) { return new Response("This website can't be reached just now. Please try again in a moment.", { status: 502, headers: { "content-type": "text/plain; charset=utf-8" } }); } }
    try {
      // env.DB picks each statement's database (a site's own, or the main one): see routedDb.
      if (!(env as any).RAW) { const sc = u.searchParams.get("scope") || "", ctxSites = [...(sc.startsWith("site:") ? [sc.slice(5)] : []), ...p.split("/").slice(2).filter((x) => /^[a-z0-9][a-z0-9-]{0,59}$/.test(x))]; env = { ...env, RAW: env.DB, DB: routedDb({ ...env, RAW: env.DB }, ctxSites) } as any; }
      env = await withStudioMail(env);
      // The Studio's logo for its emails (public, a picture only): GET /brandlogo?s=<studio>
      if (p === "/brandlogo" && req.method === "GET") {
        const sid = u.searchParams.get("s") || "", m = /^data:(image\/(?:png|jpe?g|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(String((await studioMails(env, /^[a-z0-9][a-z0-9-]{0,59}$/.test(sid) ? sid : "-")).logo || ""));
        if (!m) return new Response("Not found", { status: 404, headers: cors });
        const bin = atob(m[2]), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new Response(bytes, { headers: { ...cors, "Content-Type": m[1], "Cache-Control": "public, max-age=86400" } });
      }
      if (p === "/") return json({ ok: true, service: "site-studio-db", v: V, media: !!env.MEDIA, sites: Object.keys(env).filter((k) => /^SITE_/.test(k)).length, mail: !!(env.RESEND_API_KEY && env.MAIL_FROM), ...((env as any).MAIL_STUDIO ? { mailPd: true, mailStudio: (env as any).MAIL_STUDIO } : {}), ...(env.CF_TOKEN && env.CF_ACCOUNT ? { deploy: true, account: env.CF_ACCOUNT } : {}), ...(env.GH_TOKEN ? { gh: true } : {}), ...(env.SECRET ? {} : { noSecret: true }), ...(env.AI ? { ai: true, pamphlet: 2 } : {}), reviews: true, analytics: 2, dq: 1, look: 1, outline: 1, pictures: 1, connect: 2, translate: 4, approvals: 1, accounts: 2, cfx: 4, cfa: 1, google: 1, studioPages: 1, del: 1, enqMail: 3, ...(otherAccounts(env).length ? { more: otherAccounts(env).length } : {}) });

      // ---- a site's social photo wall, filled by itself (public): GET /wall/<site>?src=instagram|pinterest&pin=<profile or board>&n=12
      // Answers are kept for half an hour, so a busy site asks Instagram or Pinterest twice an hour at most.
      if (/^\/wall\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "GET") {
        const src = u.searchParams.get("src") === "pinterest" ? "pinterest" : "instagram", pin = String(u.searchParams.get("pin") || "").slice(0, 200), n = Math.max(3, Math.min(24, +(u.searchParams.get("n") || 12) || 12)), handle = src === "instagram" ? igHandle(u.searchParams.get("h")) : "";
        const key = new Request(u.origin + p + "?src=" + src + "&pin=" + encodeURIComponent(pin) + "&n=" + n + "&h=" + handle.toLowerCase()), store = (globalThis as any).caches?.default;
        const hit = store ? await store.match(key).catch(() => null) : null; if (hit) return hit;
        const r = await wallFeed(env, p.split("/")[2], src, pin, n, handle);
        const res = new Response(JSON.stringify(r.items ? { items: r.items } : { items: [], error: r.error }), { headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "public, max-age=" + (r.items ? 1800 : 120) } });
        if (store) { const put = store.put(key, res.clone()).catch(() => {}); if (ctx?.waitUntil) ctx.waitUntil(put); else await put; }
        return res;
      }

      // The owner's own AI API in the place of Workers AI, when a request asks for it.
      if (p.startsWith("/ai/") && u.searchParams.get("engine") === "custom") {
        const c = await anySetting(env, "ai");
        if (!c?.on || !c.key || !c.model || !publicUrl(String(c.base || "").trim())) return json({ error: "Your own AI API isn't set up yet. Fill it in under Settings → AI." });
        env = { ...env, AI: customAI(c) };
      }

      // ---- sign in with an emailed code (members only)
      if (p === "/auth/code" && req.method === "POST") {
        const { email: raw, site: forSite, studio: forStudio } = (await req.json()) as any; const email = String(raw || "").trim().toLowerCase();
        if (!emailOk(email)) return err(400, "Enter a valid email.");
        const known = await env.DB.prepare("select 1 from members where email = ? limit 1").bind(email).first();
        if (!known) return err(403, `${email} isn't a member here. Ask the owner to add you.`);
        const prev: any = await env.DB.prepare("select sent from codes where email = ?").bind(email).first();
        if (prev && Date.now() - prev.sent < 45_000) return err(429, "A code was just sent. Wait a minute before asking for another.");
        const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
        await env.DB.prepare("insert into codes (email, hash, expires, tries, sent) values (?, ?, ?, 0, ?) on conflict (email) do update set hash = excluded.hash, expires = excluded.expires, tries = 0, sent = excluded.sent")
          .bind(email, b64u(await hmac(env.SECRET, "c:" + email + ":" + code)), Date.now() + 10 * 60_000, Date.now()).run();
        // A site's admin page names its site: that site's own wording is used when this email is one of its editors.
        // The Studio's sign-in names the Studio: its own wording (Settings → Customize) for its members.
        let subject = "Your sign-in code", intro = `Enter this code to sign in${env.NAME ? " to " + env.NAME : ""}:`, footer = "It works for 10 minutes. If you didn't ask for it, ignore this email.", heading = "Your sign-in code";
        let mailEnv = env, custom = "", fromAs = "";
        if (typeof forSite === "string" && /^[a-z0-9][a-z0-9-]{0,59}$/.test(forSite) && (await env.DB.prepare("select 1 from members where email = ? and scope = ? limit 1").bind(email, "site:" + forSite).first())) {
          mailEnv = await siteMail(env, forSite);
          const c = await siteContent(env, forSite).catch(() => null), T = c?.emails?.signin;
          if (c) intro = `Enter this code to sign in to ${siteName(c, forSite)}:`; // the site's own name, not the Studio's
          if (T && typeof T === "object") {
            fromAs = cleanFrom(T.from);
            const vars = { site: siteName(c, forSite), email };
            if (T.subject) { subject = oneLine(fill(String(T.subject), vars)).slice(0, 150) || subject; heading = subject; }
            if (T.intro) intro = fill(String(T.intro), vars);
            if (T.footer) footer = fill(String(T.footer), vars);
            const tp = tplOf(c.emails, "signin"); if (tp && /\{code\}/.test(tp)) custom = mailEmail(tp, { ...vars, code }, { code: codeBlock(code) }, WRAP);
          }
        }
        else if (typeof forStudio === "string" && /^[a-z0-9][a-z0-9-]{0,59}$/.test(forStudio) && (await env.DB.prepare("select 1 from members where email = ? and scope = ? limit 1").bind(email, "studio:" + forStudio).first())) {
          let E: any = null; try { const f = await readFile(env, "studio:" + forStudio, "public/emails.json"); if (f) E = JSON.parse(new TextDecoder().decode(f.bytes)); } catch { /* standard wording */ }
          const T = E?.signin;
          if (T && typeof T === "object") {
            fromAs = cleanFrom(T.from) || cleanFrom(E.fromDefault);
            const nm = oneLine(String(E.name || env.NAME || "the Studio")).slice(0, 80), vars = { studio: nm, site: nm, email };
            if (T.subject) { subject = oneLine(fill(String(T.subject), vars)).slice(0, 150) || subject; heading = subject; }
            if (T.intro) intro = fill(String(T.intro), vars);
            if (T.footer) footer = fill(String(T.footer), vars);
            const tp = tplOf(E, "signin"); if (tp && /\{code\}/.test(tp)) custom = mailEmail(tp, { ...vars, code }, { code: codeBlock(code) }, WRAP);
          }
        }
        // The same code on WhatsApp too, when the Studio or the site has that switched on and knows this person's number.
        let onWa = false, onSms = false;
        const waScope = typeof forSite === "string" && /^[a-z0-9][a-z0-9-]{0,59}$/.test(forSite) ? "site:" + forSite : typeof forStudio === "string" && /^[a-z0-9][a-z0-9-]{0,59}$/.test(forStudio) ? "studio:" + forStudio : "";
        if (waScope && (await env.DB.prepare("select 1 from members where email = ? and scope = ? limit 1").bind(email, waScope).first())) {
          const w = await getSetting(env, waScope, "wa").catch(() => null), num = waReady(w) && w.login && String(w.tplOtp || "").trim() ? waNum(waPhoneOf(w.phones, email), w.cc) : "";
          // what the Studio lets this site use for sign-in codes (a Studio's own sign-in may use both)
          const pol = waScope.startsWith("site:") ? msgPolicy(await siteContent(env, waScope.slice(5)).catch(() => null)).login : { wa: true, sms: true };
          if (num && pol.wa) try { await waSend(w, num, w.tplOtp, [code], code); onWa = true; } catch { /* the email still goes */ }
          const z = await getSetting(env, waScope, "sms").catch(() => null), sn = pol.sms && smsReady(z) && smsOwnCode(z) && z.login ? waNum(waPhoneOf(z.phones, email), z.cc) : "";
          if (sn) try { await smsSend(z, sn, code, env.NAME || "your account"); onSms = true; } catch { /* the email still goes */ }
        }
        try { await sendMail(mailEnv, email, subject, custom ? custom : WRAP(`<h2 style="margin:0 0 12px;font-size:20px">${hesc(heading)}</h2>${paras(intro)}<p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:0 0 14px">${code}</p>${paras(footer, "margin:0 0 8px;color:#667;font-size:13px")}`), undefined, fromAs); }
        catch (e) { if (!onWa && !onSms) throw e; }
        return json({ ok: true, ...(onWa ? { whatsapp: true } : {}), ...(onSms ? { sms: true } : {}) });
      }
      if (p === "/auth/verify" && req.method === "POST") {
        const b = (await req.json()) as any; const email = String(b.email || "").trim().toLowerCase(), code = String(b.code || "").trim();
        const c: any = await env.DB.prepare("select hash, expires, tries from codes where email = ?").bind(email).first();
        if (!c || c.expires < Date.now()) return err(403, "The code has expired. Ask for a new one.");
        if (c.tries >= 5) return err(429, "Too many tries. Ask for a new code.");
        if (b64u(await hmac(env.SECRET, "c:" + email + ":" + code)) !== c.hash) { await env.DB.prepare("update codes set tries = tries + 1 where email = ?").bind(email).run(); return err(403, "That code isn't right."); }
        await env.DB.prepare("delete from codes where email = ?").bind(email).run();
        // The address this sign-in came from is now known: Sign in with Google is offered there (and only on such addresses).
        try { await gsOrigin(env, req.headers.get("origin") || ""); } catch { /* the sign-in still stands */ }
        return json({ token: await sessionFor(env, email), email, ...((await pinOn(env)) ? { dev: await pinDevice(env, email) } : {}) });
      }
      // ---- Sign in with Google, for emails that are already members (the same people who can get a code by email).
      // No Google script on the page and no secret: Google sends a signed token to this Worker, which checks it.
      if (p === "/auth/google" && req.method === "GET") { const g = await gsCfg(env); return json({ on: !!(g.on && g.clientId), clientId: g.clientId || "", redirect: u.origin + "/auth/google/cb" }); }
      if (p === "/auth/google/set" && req.method === "POST") {
        const e = await who(env, req); if (!e) return err(401, "Sign in first.");
        // The Studio's owners; on a database with no Studio in it (a site's own), that site's owners.
        const owner = await env.DB.prepare("select 1 from members where email = ? and role = 'owner' and scope like 'studio:%' limit 1").bind(e).first()
          || (!(await env.DB.prepare("select 1 from members where scope like 'studio:%' limit 1").first()) && await env.DB.prepare("select 1 from members where email = ? and role = 'owner' limit 1").bind(e).first());
        if (!owner) return err(403, "Only the owners can change how people sign in.");
        const b = (await req.json()) as any, clientId = String(b.clientId || "").trim();
        if (clientId && !/^[\w.-]{10,200}\.apps\.googleusercontent\.com$/.test(clientId)) return err(400, "That doesn't look like a Google client ID (it ends in .apps.googleusercontent.com).");
        const g = await gsCfg(env); await putSetting(env, "_db", "google", { ...g, clientId, on: !!b.on && !!clientId });
        try { await gsOrigin(env, req.headers.get("origin") || ""); } catch { /* saved all the same */ }
        return json({ ok: true, on: !!b.on && !!clientId, clientId });
      }
      if (p === "/auth/google/start" && req.method === "GET") {
        const g = await gsCfg(env), origin = String(u.searchParams.get("origin") || ""), nonce = String(u.searchParams.get("nonce") || "");
        if (!g.on || !g.clientId) return gsPage("Sign in with Google isn't switched on here.", "Use your email and a code instead.");
        if (!/^[A-Za-z0-9_-]{32,128}$/.test(nonce)) return gsPage("That sign-in link is incomplete.", "Go back and press Sign in with Google again.");
        if (!(g.origins || []).includes(origin)) return gsPage("Sign in with a code once first.", "Sign in with Google works on an address after someone has signed in there with an email code.");
        const body = b64u(enc.encode(JSON.stringify({ o: origin, n: nonce, x: Date.now() + 10 * 60000 }))), state = body + "." + b64u(await hmac(env.SECRET, "g:" + body));
        return Response.redirect("https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ client_id: g.clientId, redirect_uri: u.origin + "/auth/google/cb", response_type: "id_token", scope: "openid email", nonce, state, prompt: "select_account" }), 302);
      }
      // Google sends the person back here with the token in the address's fragment, which only this page can read.
      if (p === "/auth/google/cb" && req.method === "GET") return gsPage("Signing you in…", "One moment.", true);
      if (p === "/auth/google/finish" && req.method === "POST") {
        const b = (await req.json().catch(() => ({}))) as any, [body, sig] = String(b.state || "").split(".");
        if (!body || !sig || b64u(await hmac(env.SECRET, "g:" + body)) !== sig) return err(400, "That sign-in didn't start here. Go back and press Sign in with Google again.");
        let st: any = null; try { st = JSON.parse(dec.decode(unb64u(body))); } catch { /* refused below */ }
        if (!st || st.x < Date.now()) return err(400, "That took too long. Go back and press Sign in with Google again.");
        const g = await gsCfg(env); if (!g.on || !g.clientId) return err(403, "Sign in with Google isn't switched on here.");
        const email = await gsEmail(String(b.id_token || ""), g.clientId, st.n);
        if (!email) return err(403, "Google's answer couldn't be checked. Go back and try again.");
        if (!(await env.DB.prepare("select 1 from members where email = ? limit 1").bind(email).first())) return err(403, `${email} isn't a member here. Ask the owner to add you, then sign in again.`);
        // Kept for two minutes for the page that started it (it holds the other half), and given out once.
        await putSetting(env, "_gs", b64u(await hmac(env.SECRET, "gn:" + st.n)), { token: await sessionFor(env, email), email, o: st.o, x: Date.now() + 2 * 60000 });
        return json({ ok: true, email });
      }
      if (p === "/auth/google/poll" && req.method === "POST") {
        const b = (await req.json().catch(() => ({}))) as any, nonce = String(b.nonce || "");
        if (!/^[A-Za-z0-9_-]{32,128}$/.test(nonce)) return err(400, "Not a sign-in.");
        const key = b64u(await hmac(env.SECRET, "gn:" + nonce)), r = await getSetting(env, "_gs", key);
        if (!r) return json({ wait: true });
        await putSetting(env, "_gs", key, null);
        if (r.x < Date.now() || r.o !== (req.headers.get("origin") || "")) return err(403, "That sign-in can't be used here. Press Sign in with Google again.");
        return json({ token: r.token, email: r.email });
      }
      // ---- PIN sign-in (see pinOn above)
      if (p === "/auth/pin" && req.method === "GET") {
        const e = await who(env, req), on = await pinOn(env);
        return json({ on, ...(e ? { has: !!(await env.DB.prepare("select 1 from pins where email = ?").bind(e).first()) } : {}) });
      }
      if (p === "/auth/pin/set-on" && req.method === "POST") {
        const e = await who(env, req); if (!e) return err(401, "Sign in first.");
        if (!(await isDbOwner(env, e))) return err(403, "Only the owners can change how people sign in.");
        const b = (await req.json().catch(() => ({}))) as any; await putSetting(env, "_db", "pin", { on: !!b.on });
        return json({ ok: true, on: !!b.on });
      }
      if (p === "/auth/pin/save" && req.method === "POST") {
        const e = await who(env, req); if (!e) return err(401, "Sign in first.");
        if (!(await pinOn(env))) return err(403, "PIN sign-in isn't switched on.");
        const b = (await req.json().catch(() => ({}))) as any, pin = String(b.pin || "");
        if (!/^\d{4,6}$/.test(pin)) return err(400, "A PIN is 4 to 6 digits.");
        if (pinWeak(pin)) return err(400, "That PIN is too easy to guess (like 1234 or 1111). Choose another.");
        const salt = b64u(crypto.getRandomValues(new Uint8Array(12)));
        await env.DB.prepare("insert into pins (email, salt, hash, tries, locked, set_at) values (?, ?, ?, 0, 0, ?) on conflict (email) do update set salt = excluded.salt, hash = excluded.hash, tries = 0, locked = 0, set_at = excluded.set_at").bind(e, salt, await pinHash(env, e, salt, pin), new Date().toISOString()).run();
        return json({ ok: true, dev: await pinDevice(env, e) });
      }
      if (p === "/auth/pin/device" && req.method === "POST") { // this device signed in another way (Google): let it use the PIN too
        const e = await who(env, req); if (!e) return err(401, "Sign in first.");
        if (!(await pinOn(env)) || !(await env.DB.prepare("select 1 from pins where email = ?").bind(e).first())) return err(404, "No PIN.");
        return json({ ok: true, dev: await pinDevice(env, e) });
      }
      if (p === "/auth/pin/remove" && req.method === "POST") {
        const e = await who(env, req); if (!e) return err(401, "Sign in first.");
        await env.DB.batch([env.DB.prepare("delete from pins where email = ?").bind(e), env.DB.prepare("delete from pin_dev where email = ?").bind(e)]);
        return json({ ok: true });
      }
      if (p === "/auth/pin/login" && req.method === "POST") {
        const b = (await req.json().catch(() => ({}))) as any, email = String(b.email || "").trim().toLowerCase(), pin = String(b.pin || ""), dev = String(b.dev || "");
        const no = () => err(403, "That PIN isn't right, or this device hasn't signed in with a code yet. Use an emailed code instead.");
        if (!(await pinOn(env))) return err(403, "PIN sign-in isn't switched on.");
        if (!emailOk(email) || !/^\d{4,6}$/.test(pin) || !/^[\w-]{20,60}$/.test(dev)) return no();
        const row: any = await env.DB.prepare("select salt, hash, locked from pins where email = ?").bind(email).first();
        const dv = row && (await env.DB.prepare("select 1 from pin_dev where email = ? and dev = ?").bind(email, await devHash(env, dev)).first());
        if (!row || !dv) return no();
        if (row.locked > Date.now()) return err(429, `Too many wrong PINs. PIN sign-in is paused for ${Math.ceil((row.locked - Date.now()) / 60000)} minutes; use an emailed code instead.`);
        if (await pinHash(env, email, row.salt, pin) !== row.hash) {
          const r: any = await env.DB.prepare("update pins set tries = tries + 1 where email = ? returning tries").bind(email).first(), left = 5 - (r?.tries || 5);
          if (left <= 0) { await env.DB.prepare("update pins set tries = 0, locked = ? where email = ?").bind(Date.now() + 15 * 60_000, email).run(); return err(429, "Too many wrong PINs. PIN sign-in is paused for 15 minutes; use an emailed code instead."); }
          return err(403, `That PIN isn't right. ${left} ${left === 1 ? "try" : "tries"} left.`);
        }
        if (!(await env.DB.prepare("select 1 from members where email = ? limit 1").bind(email).first())) return no();
        await env.DB.prepare("update pins set tries = 0, locked = 0 where email = ?").bind(email).run();
        return json({ token: await sessionFor(env, email), email });
      }
      if (p === "/me") {
        const e = await who(env, req); if (!e) return err(401, "Sign in first.");
        const rows = (await env.DB.prepare("select scope, role from members where email = ?").bind(e).all()).results || [];
        return json({ email: e, scopes: rows });
      }

      // ---- a published site's page view (built-in analytics): public, nothing that names the visitor is kept
      if (p === "/a/hit" && req.method === "POST") return recordHit(env, req);
      if (p === "/a/end" && req.method === "POST") return recordEnd(env, req);
      if (p === "/a/ev" && req.method === "POST") return recordEvents(env, req);
      // ---- public reads for hosted sites: /p/<site>/<path>
      // ---- Product feeds of a shop or restaurant kept here, made live from its content (always up to date):
      //      GET /feed/<site>/google.xml (Google Merchant Center; Meta reads it too) and /feed/<site>/meta.csv (Meta Commerce Manager).
      //      The site's address is its SEO → Site address, else ?base= (the address the Studio shows the link with).
      if (p.startsWith("/feed/") && req.method === "GET") {
        const [, , site, file] = p.split("/");
        if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(site) || !["google.xml", "meta.csv"].includes(file)) return err(404, "Not found.");
        await ensure(env);
        const f = await readFile(env, "site:" + site, "content.json"); if (!f) return err(404, "Not found.");
        let c: any = null; try { c = JSON.parse(new TextDecoder().decode(f.bytes)); } catch { return err(404, "Not found."); }
        const info = await readFile(env, "site:" + site, "cms/site.json"); let tpl = ""; try { tpl = info ? String(JSON.parse(new TextDecoder().decode(info.bytes)).template || "") : ""; } catch { /* below */ }
        if (!tpl) tpl = Array.isArray(c?.products) ? "store" : c?.food ? "restaurant" : "";
        const qb = u.searchParams.get("base") || "", base = siteBase(c, /^https:\/\/[^\s"<>]{3,300}$/.test(qb) ? qb : "");
        if (!feedsFor(tpl) || !feedSettings(c).on || !base) return err(404, "This site's product feed is off.");
        const items = feedItems(tpl, c, base, `${u.origin}/p/${encodeURIComponent(site)}/`);
        const body = file === "google.xml" ? googleFeed(items, c, base) : metaFeed(items);
        return new Response(body, { headers: { ...cors, "Content-Type": file === "google.xml" ? "application/xml; charset=utf-8" : "text/csv; charset=utf-8", "Cache-Control": "public, max-age=900", "X-Robots-Tag": "noindex" } });
      }
      if (p.startsWith("/p/") && req.method === "GET") {
        const [, , site, ...rest] = p.split("/"); const path = decodeURIComponent(rest.join("/"));
        if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(site) || !pathOk(path) || !publicPath(path)) return err(404, "Not found.");
        if (env.MEDIA && isSiteMedia("site:" + site, path)) {
          const m: any = await env.DB.prepare("select sha, size, parts, type, updated_at from files where scope = ? and path = ?").bind("site:" + site, path).first();
          if (m && +m.parts === 0) return mediaServe(env, req, m, "site:" + site, path, cors);
        }
        const f = await readFile(env, "site:" + site, path); if (!f) return err(404, "Not found.");
        const head = { ...cors, "Content-Type": f.type || typeOf(path), "Cache-Control": path.startsWith("assets/") && !path.startsWith("assets/data/") ? "public, max-age=31536000, immutable" : "no-store", "x-sha": f.sha, "x-updated": f.updated_at, "Accept-Ranges": "bytes" };
        // A part of the file (Range: bytes=a-b), which video players use to seek, and iPhones need to play at all.
        const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("Range") || ""), size = f.bytes.length;
        if (rg && (rg[1] || rg[2])) {
          const from = rg[1] ? +rg[1] : Math.max(0, size - +rg[2]), to = rg[1] && rg[2] ? Math.min(+rg[2], size - 1) : size - 1;
          if (from >= size || from > to) return new Response(null, { status: 416, headers: { ...cors, "Content-Range": `bytes */${size}` } });
          return new Response(f.bytes.slice(from, to + 1), { status: 206, headers: { ...head, "Content-Range": `bytes ${from}-${to}/${size}` } });
        }
        // The site's content as visitors get it: addresses let through its maintenance page go out only as hashes.
        if (path === "content.json") { try { const c = JSON.parse(new TextDecoder().decode(f.bytes)); if (c?.maintenance && "allow" in c.maintenance) return new Response(JSON.stringify(await publicMaint(c)), { headers: { ...head, "x-sha": "" } }); } catch { /* sent as it is */ } }
        return new Response(f.bytes, { headers: head });
      }
      // ---- the Studio's own public pages (privacy, terms…): GET /sp/<studio> → its public/pages.json
      if (p.startsWith("/sp/") && req.method === "GET") {
        const id = p.split("/")[2] || "";
        if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(id)) return err(404, "Not found.");
        const f = await readFile(env, "studio:" + id, "public/pages.json"); if (!f) return err(404, "Not found.");
        return new Response(f.bytes, { headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
      }
      // ---- client approval (public, by an unguessable link): GET /rv/<token> the snapshot and its notes,
      //      GET /rv/<token>/f/<path> a picture of that project, POST /rv/<token>/note | /decide
      // ---- A project's preview link (no sign-in: the link is the key). The draft as last saved; off → 410. Never indexed.
      if (p.startsWith("/pv/") && !u.searchParams.has("scope") && req.method === "GET") {
        const [, , token, sub, ...rest] = p.split("/");
        if (!/^[a-f0-9]{32}$/.test(token || "")) return err(404, "Not found.");
        await ensure(env);
        const a: any = await env.DB.prepare("select scope, project, name, template, live, updated_at" + (sub ? "" : ", content") + " from previews where token = ?").bind(token).first();
        const nx = { "X-Robots-Tag": "noindex, nofollow" };
        if (!a) return new Response(JSON.stringify({ error: "This preview link isn't valid any more. Ask for the new one." }), { status: 404, headers: { ...cors, ...nx, "Content-Type": "application/json" } });
        if (!a.live) return new Response(JSON.stringify({ error: "This preview link is turned off." }), { status: 410, headers: { ...cors, ...nx, "Content-Type": "application/json" } });
        if (sub === "f") {
          const path = decodeURIComponent(rest.join("/"));
          if (!pathOk(path) || !path.startsWith("assets/")) return err(404, "Not found.");
          const f = await readFile(env, a.scope, `projects/${a.project}/${path}`); if (!f) return err(404, "Not found.");
          return new Response(f.bytes, { headers: { ...cors, ...nx, "Content-Type": f.type || "application/octet-stream", "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" } });
        }
        if (sub) return err(404, "Not found.");
        let content: any = {}; try { content = JSON.parse(a.content); } catch { /* an empty preview */ }
        return new Response(JSON.stringify({ name: a.name, template: a.template, updated_at: a.updated_at, content }), { headers: { ...cors, ...nx, "Content-Type": "application/json", "Cache-Control": "no-store" } });
      }
      if (p.startsWith("/rv/") && !u.searchParams.has("scope")) {
        const [, , token, sub, ...rest] = p.split("/");
        if (!/^[a-f0-9]{32}$/.test(token || "")) return err(404, "Not found.");
        const a: any = await env.DB.prepare("select token, scope, project, name, template, note, status, decided_by, decided_at, created_by, created_at" + (sub ? "" : ", content") + " from approvals where token = ?").bind(token).first();
        if (!a) return err(404, "Not found.");
        if (a.status === "closed") return err(410, "This review link has been closed. Ask for a new one.");
        if (sub === "f" && req.method === "GET") {
          const path = decodeURIComponent(rest.join("/"));
          if (!pathOk(path) || !path.startsWith("assets/")) return err(404, "Not found.");
          const f = await readFile(env, a.scope, `projects/${a.project}/${path}`); if (!f) return err(404, "Not found.");
          return new Response(f.bytes, { headers: { ...cors, "Content-Type": f.type || "application/octet-stream", "Cache-Control": "private, max-age=600", "X-Content-Type-Options": "nosniff" } });
        }
        const notes = async () => ((await env.DB.prepare("select id, who, body, page, kind, created_at from approval_notes where token = ? order by id limit 300").bind(token).all()).results || []);
        if (!sub && req.method === "GET") {
          let content: any = {}; try { content = JSON.parse(a.content); } catch { /* an empty preview */ }
          return json({ name: a.name, template: a.template, note: a.note, status: a.status, decided_by: a.decided_by, decided_at: a.decided_at, created_at: a.created_at, content, notes: await notes() });
        }
        if ((sub === "note" || sub === "decide") && req.method === "POST") {
          const b = (await req.json().catch(() => ({}))) as any;
          const whoIs = oneLine(String(b.who || "")).slice(0, 80), body = String(b.body || "").trim().slice(0, 2000), now = new Date().toISOString();
          if (!whoIs) return err(400, "Enter your name.");
          const hour = new Date(Date.now() - 3600_000).toISOString();
          const n: any = await env.DB.prepare("select count(*) n, sum(case when created_at > ? then 1 else 0 end) h from approval_notes where token = ?").bind(hour, token).first();
          if ((n?.n || 0) >= 300 || (n?.h || 0) >= 40) return err(429, "Too many notes on this link for now. Try again later.");
          let kind = "comment", status = a.status;
          if (sub === "decide") {
            if (b.decision !== "approved" && b.decision !== "changes") return err(400, "Choose approve or request changes.");
            if (b.decision === "changes" && !body) return err(400, "Say what should change.");
            kind = b.decision; status = b.decision;
            await env.DB.prepare("update approvals set status = ?, decided_by = ?, decided_at = ? where token = ?").bind(status, whoIs, now, token).run();
          } else if (!body) return err(400, "Write your comment.");
          await env.DB.prepare("insert into approval_notes (token, who, body, page, kind, created_at) values (?, ?, ?, ?, ?, ?)").bind(token, whoIs, body, oneLine(String(b.page || "")).slice(0, 120), kind, now).run();
          // Tell the person who shared it (a copy only: the note is saved either way).
          const mail = (async () => {
            if (!env.RESEND_API_KEY || !env.MAIL_FROM || !EMAIL_RE.test(a.created_by || "")) return;
            const what = kind === "approved" ? "approved" : kind === "changes" ? "asked for changes to" : "commented on";
            const E = String(a.scope || "").startsWith("studio:") ? await studioMails(env, String(a.scope).slice(7)) : {};
            const M = studioMail(E, "review", { who: whoIs, action: what, project: oneLine(a.name), studio: oneLine(String(E?.name || "")) }, { note: body ? paras(body) : "" }, { subject: `${whoIs} ${what} ${oneLine(a.name)}`.slice(0, 150), html: WRAP(`<h2 style="margin:0 0 12px;font-size:20px">${hesc(whoIs)} ${what} ${hesc(a.name)}</h2>${body ? paras(body) : ""}${paras("Open the project in your Studio → Share for approval to read it and reply.", "margin:0 0 8px;color:#667;font-size:13px")}`) });
            await sendMail(env, a.created_by, M.subject, M.html, undefined, M.from);
          })().catch((e) => { if ((env as any).DEBUG) console.log("approval mail:", e?.message); });
          if (ctx?.waitUntil) ctx.waitUntil(mail); else await mail;
          return json({ ok: true, status, notes: await notes() });
        }
        return err(404, "Not found.");
      }
      // ---- enquiries from a hosted site's form (public): POST /enquire/<site>; members read them with /e/*
      // ---- what a site's Order now page may use: a code on WhatsApp for the guest's number, and online payment
      if (/^\/site\/[a-z0-9][a-z0-9-]{0,59}\/can$/.test(p) && req.method === "GET") {
        const site = p.split("/")[2], w = await getSetting(env, "site:" + site, "wa").catch(() => null), z = await getSetting(env, "site:" + site, "rz").catch(() => null);
        const pg: string[] = []; for (const g of ["cf", "pe", "st", "pp"]) if (pgReady(g, await getSetting(env, "site:" + site, g).catch(() => null))) pg.push(g);
        const sc = await siteContent(env, site).catch(() => null), cw = await codeWays(env, site, sc), canCode = cw.any;
        return json({ otp: cw.need, pts: canCode && loyOf(sc).on, via: [cw.wa ? "wa" : "", cw.sms ? "sms" : ""].filter(Boolean), em: emailCheckOn(env, sc), acct: acctOf(env, sc, cw), rz: z?.on && z.secret && z.keyId ? String(z.keyId) : "", pg });
      }
      if (/^\/points\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const site = p.split("/")[2], b = (await req.json()) as any, L = loyOf(await siteContent(env, site));
        if (!L.on) return err(404, "Not found.");
        const v = await pointsBal(env, site, b.phone, b.otp, { email: b.email, acct: b.acct }); if (!v.ok) return err(403, "Verify your mobile number first.");
        return json({ points: v.bal, worth: L.worth, min: L.min, maxPct: L.maxPct, earn: L.earn });
      }
      // ---- Customer accounts: signing in with a proved number or address, and the customer's own orders and points.
      if (/^\/acct\/(in|me|save|favs|docs)\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const site = p.split("/")[3], b = (await req.json()) as any, sc = await siteContentKept(env, site).catch(() => null), cw = await codeWays(env, site, sc), A = acctOf(env, sc, cw);
        if (!A) return err(404, "Not found.");
        if (p.startsWith("/acct/in/")) {
          // the proof is the one a code check just gave (never the "couldn't send" pass: that proves nothing about who this is)
          let key = "", kind = "";
          if (A.phone.length && b.phone) { const num = waNum(b.phone, cw.cc), [exp, sig] = String(b.otp || "").split("."); if (num && +exp > Date.now() && sig === b64u(await hmac(env.SECRET, "otp:" + site + ":" + num + ":" + exp))) { key = num; kind = "phone"; } }
          else if (A.email && b.email) { const em = emailKey(b.email), [exp, sig] = String(b.eotp || "").split("."); if (em && +exp > Date.now() && sig === b64u(await hmac(env.SECRET, "eotp:" + site + ":" + em + ":" + exp))) { key = em; kind = "email"; } }
          if (!key) return err(403, "That code has expired. Ask for a new one.");
          const exp = Date.now() + CUST_DAYS * 86400_000;
          return json({ ok: true, key, kind, pass: await custPass(env, site, key, exp) });
        }
        const key = String(b.key || ""); if (!(await custOk(env, site, key, b.pass))) return err(401, "Please sign in again.");
        const byMail = key.includes("@");
        // The customer's own details: their name, the other contact (never the one they signed in with), and their addresses.
        // The client area: what this customer and the business share with each other.
        if (p.startsWith("/acct/docs/")) {
          if (!docsOn(sc)) return err(404, "Not found.");
          const cr: any = await env.DB.prepare("select name from customers where site = ? and ckey = ?").bind(site, key).first();
          return clientDocs(env, site, { who: "customer", ckey: key, name: oneLine(String(cr?.name || "")).slice(0, 100) || key }, b);
        }
        // The customer's saved items (favourite dishes, a wishlist): kept with their account, so they follow them to any device.
        if (p.startsWith("/acct/favs/")) {
          const favs = cleanFavs(b.favs);
          let kept: any = {}; try { kept = JSON.parse(String(((await env.DB.prepare("select data from profiles where site = ? and ckey = ?").bind(site, key).first()) as any)?.data || "{}")) || {}; } catch { /* none kept */ }
          await env.DB.prepare("insert into profiles (site, ckey, data) values (?, ?, ?) on conflict (site, ckey) do update set data = excluded.data").bind(site, key, JSON.stringify({ ...kept, favs })).run();
          return json({ ok: true, favs });
        }
        if (p.startsWith("/acct/save/")) {
          const name = oneLine(String(b.name || "")).replace(/\s+/g, " ").slice(0, 100), phone = byMail ? String(b.phone || "").replace(/[^\d+ ()-]/g, "").slice(0, 24) : "", email = byMail ? "" : emailKey(b.email);
          if (!byMail && String(b.email || "").trim() && !email) return err(400, "Enter a valid email address.");
          if (byMail && phone && phone.replace(/\D/g, "").length < 8) return err(400, "Enter a mobile number with at least 8 digits.");
          const addrs = (Array.isArray(b.addresses) ? b.addresses : []).slice(0, 6).map(cleanAddr).filter((a: any) => a.line1 || a.city || a.pin), now = new Date().toISOString();
          // Date of birth and gender are kept only when the page sends them (a shop that doesn't ask never touches them).
          let kept: any = {}; try { kept = JSON.parse(String(((await env.DB.prepare("select data from profiles where site = ? and ckey = ?").bind(site, key).first()) as any)?.data || "{}")) || {}; } catch { /* none kept */ }
          const dob = "dob" in b ? (/^(19|20)\d\d-\d\d-\d\d$/.test(String(b.dob)) && String(b.dob) <= now.slice(0, 10) ? String(b.dob) : "") : cleanDob(kept.dob), gender = "gender" in b ? cleanGender(b.gender) : cleanGender(kept.gender);
          await env.DB.batch([
            env.DB.prepare("insert into customers (site, ckey, name, phone, email, verified, orders, spent, points, first_at, last_at) values (?, ?, ?, ?, ?, 1, 0, 0, 0, ?, ?) on conflict (site, ckey) do update set name = excluded.name, phone = case when ? = 1 then excluded.phone else phone end, email = case when ? = 1 then email else excluded.email end, verified = 1")
              .bind(site, key, name, byMail ? phone : "+" + key, byMail ? key : email, now, now, byMail ? 1 : 0, byMail ? 1 : 0),
            env.DB.prepare("insert into profiles (site, ckey, data) values (?, ?, ?) on conflict (site, ckey) do update set data = excluded.data").bind(site, key, JSON.stringify({ addresses: addrs, dob, gender, favs: cleanFavs(kept.favs) })),
          ]);
          return json({ ok: true, profile: { name, phone: byMail ? phone : "+" + key, email: byMail ? key : email, addresses: addrs, dob, gender } });
        }
        // who they are, their profile and their order numbers are asked for together (one wait, not three)
        const [row, pfRow, noRows]: any[] = await Promise.all([
          env.DB.prepare("select name, phone, email, orders, spent, points, first_at from customers where site = ? and ckey = ?").bind(site, key).first(),
          env.DB.prepare("select data from profiles where site = ? and ckey = ?").bind(site, key).first().catch(() => null),
          env.DB.prepare("select order_no, max(at) t from points where site = ? and ckey = ? and order_no <> '' group by order_no order by t desc limit 25").bind(site, key).all(),
        ]);
        let addresses: any[] = [], pf: any = {}; try { pf = JSON.parse(String(pfRow?.data || "{}")) || {}; addresses = (pf.addresses || []).slice(0, 6).map(cleanAddr); } catch { /* none kept */ }
        const nos = ((noRows?.results || []) as any[]).map((r) => String(r.order_no));
        let found: any[] | null = null;
        // (a site with no points ledger for this customer, such as a business that sells: their orders are found by the
        // address they proved when signing in)
        // (those rows are the orders themselves, so they are not asked for a second time)
        if (!nos.length && byMail) { found = [];
          for (const r of (((await env.DB.prepare("select data, status, created_at from enquiries where site = ? and instr(lower(data), ?) > 0 and instr(data, '\"order_no\"') > 0 order by id desc limit 25").bind(site, `"email":${JSON.stringify(key)}`).all()).results || []) as any[])) { try { const d = JSON.parse(r.data); if (d?.order_no && String(d.email || "").trim().toLowerCase() === key) { nos.push(String(d.order_no)); found.push(r); } } catch { /* not an order */ } } }
        const orders: any[] = [];
        if (nos.length) {
          let rows: any[] = found || [];
          if (!found) { const by = await Promise.all(nos.map((n) => byRef(env, n, ["instr(data, ?) > 0", `"order_no":${JSON.stringify(n)}`])));
            rows = ((await env.DB.prepare(`select data, status, created_at from enquiries where site = ? and (${by.map((x) => x[0]).join(" or ")}) order by created_at desc limit 40`).bind(site, ...by.map((x) => x[1])).all()).results || []) as any[]; }
          for (const r of rows) { let d: any = null; try { d = JSON.parse(r.data); } catch { continue; } if (!nos.includes(String(d.order_no))) continue;
            let items: any[] = []; try { items = JSON.parse(String(d._items || "[]")).slice(0, 40); } catch { /* an older order: its text is shown */ }
            orders.push({ no: String(d.order_no), at: r.created_at, total: String(d.total || ""), status: String(r.status || "new"), mode: String(d.mode || ""), paid: d._paid === "yes", pay: String(d.payment || d.pay || ""), address: String(d.address || ""), name: String(d.name || ""), points: String(d._points || ""), ...(d._bill ? (() => { try { return { bill: JSON.parse(String(d._bill)) }; } catch { return {}; } })() : {}), ...(trackOf(d) ? { track: trackShown(trackOf(d)) } : {}), items, text: String(d.items || d.order || d.message || "").slice(0, 2000) }); }
        }
        const L = loyOf(sc);
        return json({ ok: true, name: row?.name || "", phone: byMail ? row?.phone || "" : "+" + key, email: byMail ? key : row?.email || "", addresses, favs: cleanFavs(pf.favs), dob: cleanDob(pf.dob), gender: cleanGender(pf.gender), count: Math.max(+row?.orders || 0, orders.length), points: Math.max(0, +row?.points || 0), loyalty: L.on ? { worth: L.worth, min: L.min, maxPct: L.maxPct } : null, orders });
      }
      // ---- A customer proves their email address at checkout: a 6-digit code by email, then a proof only this database can make.
      if (/^\/eotp\/(send|check)\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const site = p.split("/")[3], b = (await req.json()) as any, sc = await siteContent(env, site).catch(() => null);
        if (!emailCheckOn(env, sc) && !acctOf(env, sc, { wa: false, sms: false })?.email) return err(404, "Not found."); // (also where customers sign in by email)
        const em = emailKey(b.email); if (!em) return err(400, "Enter a valid email address.");
        const k = "e:" + site + ":" + em, now = Date.now();
        if (p.startsWith("/eotp/send/")) {
          const prev: any = await env.DB.prepare("select sent from otps where k = ?").bind(k).first();
          if (prev && now - prev.sent < 45_000) return err(429, "A code was just sent. Wait a minute before asking for another.");
          const n: any = await env.DB.prepare("select count(*) n from otps where k like ? and sent > ?").bind("e:" + site + ":%", now - 3600_000).first();
          if ((n?.n || 0) >= 150) return err(429, "Too many codes were asked for. Please try again later.");
          const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)), name = oneLine(String(sc?.brand?.name || "")).slice(0, 60) || "your order";
          await env.DB.prepare("insert into otps (k, hash, expires, tries, sent) values (?, ?, ?, 0, ?) on conflict (k) do update set hash = excluded.hash, expires = excluded.expires, tries = 0, sent = excluded.sent").bind(k, b64u(await hmac(env.SECRET, k + ":" + code)), now + 10 * 60_000, now).run();
          try { await sendMail(await siteMail(env, site), em, `${code} is your code for ${name}`, `<p>Your code to confirm this email address for ${hesc(name)}:</p><p style="font-size:28px;font-weight:700;letter-spacing:4px">${code}</p><p>It works for 10 minutes. If you didn't ask for it, ignore this email.</p>`); }
          catch {
            // The database could not send mail to this address at all (for example its sender is still in test mode). Customers are
            // not locked out for that: the order may go ahead unverified, with a pass only this database can make, and is marked so.
            const exp = now + 45 * 60_000;
            return json({ ok: false, skip: exp + "." + b64u(await hmac(env.SECRET, "eskip:" + site + ":" + em + ":" + exp)) });
          }
          return json({ ok: true });
        }
        const c: any = await env.DB.prepare("select hash, expires, tries from otps where k = ?").bind(k).first();
        if (!c || c.expires < now) return err(403, "The code has expired. Ask for a new one.");
        if (c.tries >= 5) return err(429, "Too many tries. Ask for a new code.");
        if (c.hash !== b64u(await hmac(env.SECRET, k + ":" + String(b.code || "").trim()))) { await env.DB.prepare("update otps set tries = tries + 1 where k = ?").bind(k).run(); return err(403, "That code isn't right."); }
        await env.DB.prepare("update otps set expires = 0 where k = ?").bind(k).run();
        const exp = now + 45 * 60_000;
        return json({ ok: true, token: exp + "." + b64u(await hmac(env.SECRET, "eotp:" + site + ":" + em + ":" + exp)) });
      }
      if (/^\/otp\/(send|check)\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const site = p.split("/")[3], b = (await req.json()) as any, sc = await siteContent(env, site).catch(() => null), cw = await codeWays(env, site, sc), w = cw.w;
        // Codes go out where the site asks guests to verify, or where points can be spent (a guest verifies to use theirs).
        if (!(cw.any && (cw.need || loyOf(sc).on || acctOf(env, sc, cw)?.phone.length))) return err(404, "Not found."); // (also where customers sign in by mobile)
        // on WhatsApp or by SMS: the one asked for when the site has both, else the one it has
        const via = b.via === "sms" && cw.sms ? "sms" : b.via === "wa" && cw.wa ? "wa" : cw.wa ? "wa" : "sms";
        const num = waNum(b.phone, cw.cc); if (!num) return err(400, "Enter your mobile number with its country code.");
        const k = "o:" + site + ":" + num, now = Date.now();
        if (p.startsWith("/otp/send/")) {
          const prev: any = await env.DB.prepare("select sent from otps where k = ?").bind(k).first();
          if (prev && now - prev.sent < 45_000) return err(429, "A code was just sent. Wait a minute before asking for another.");
          // No more than 80 codes an hour for a site: each one is a paid message for its owner.
          const n: any = await env.DB.prepare("select count(*) n from otps where k like ? and sent > ?").bind("o:" + site + ":%", now - 3600_000).first();
          if ((n?.n || 0) >= 80) return err(429, "Too many codes were asked for. Please try again later, or call us.");
          const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
          await env.DB.prepare("insert into otps (k, hash, expires, tries, sent) values (?, ?, ?, 0, ?) on conflict (k) do update set hash = excluded.hash, expires = excluded.expires, tries = 0, sent = excluded.sent").bind(k, b64u(await hmac(env.SECRET, k + ":" + code)), now + 10 * 60_000, now).run();
          try {
            if (via === "sms") { const ref = await smsSend(cw.z, num, code, siteName(sc, site)); if (ref) await env.DB.prepare("update otps set hash = ? where k = ?").bind("ref:" + ref, k).run(); }
            else await waSend(w, num, w.tplOtp, [code], code);
          }
          catch { return err(502, `We couldn't send the code ${via === "sms" ? "by SMS" : "on WhatsApp"} just now. Check the number${cw.wa && cw.sms ? ", try the other way" : ""}, or call us to order.`); }
          return json({ ok: true, via });
        }
        const c: any = await env.DB.prepare("select hash, expires, tries from otps where k = ?").bind(k).first();
        if (!c || c.expires < now) return err(403, "The code has expired. Ask for a new one.");
        if (c.tries >= 5) return err(429, "Too many tries. Ask for a new code.");
        // a code the SMS company made itself is checked with them; any other against what was kept here
        const typed = String(b.code || "").trim(), right = String(c.hash).startsWith("ref:") ? /^\d{4,8}$/.test(typed) && !!cw.z && (await mcCheck(cw.z, num, String(c.hash).slice(4), typed).catch(() => false)) : c.hash === b64u(await hmac(env.SECRET, k + ":" + typed));
        if (!right) { await env.DB.prepare("update otps set tries = tries + 1 where k = ?").bind(k).run(); return err(403, "That code isn't right."); }
        await env.DB.prepare("update otps set expires = 0 where k = ?").bind(k).run();
        const exp = now + 45 * 60_000;
        // (the ".s" on the end only says the code went by SMS, for the order's record)
        return json({ ok: true, token: exp + "." + b64u(await hmac(env.SECRET, "otp:" + site + ":" + num + ":" + exp)) + (via === "sms" ? ".s" : "") });
      }
      // ---- Petpooja reports an order's status (accepted, ready, dispatched, delivered, cancelled). The address carries a key only this database can make.
      if (/^\/hook\/pos\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const site = p.split("/")[3], key = b64u(await hmac(env.SECRET, "pos:" + site)).slice(0, 32);
        if (u.searchParams.get("k") !== key) return err(403, "Not allowed.");
        const z = await getSetting(env, "site:" + site, "pos").catch(() => null); if (!posReady(z)) return err(404, "Not set up.");
        const b = (await req.json().catch(() => ({}))) as any, no = String(b.orderID || b.clientOrderID || ""), st = POS_STATUS[String(b.status)];
        if (String(b.restID || "") !== String(z.restId) || !/^[A-Z0-9][A-Z0-9-]{3,29}$/.test(no) || !st) return json({ success: false, message: "Unknown order or status." }, 400);
        const by = await byRef(env, no, ["data like ?", `%"order_no":"${no}"%`]);
        const rows = ((await env.DB.prepare(`select id, data, status from enquiries where site = ? and ${by[0]} order by id desc limit 5`).bind(site, by[1]).all()).results || []) as any[];
        const row = rows.find((r) => { try { return JSON.parse(r.data).order_no === no; } catch { return false; } });
        if (!row) return json({ success: false, message: "Order not found." }, 404);
        const d = JSON.parse(row.data); d._pos = "Petpooja: " + ({ accepted: "accepted", ready: "food ready", out: "dispatched", done: "delivered", cancelled: "cancelled" } as Record<string, string>)[st] + (b.cancel_reason ? " (" + oneLine(String(b.cancel_reason)).slice(0, 120) + ")" : "") + (b.rider_name ? `, rider ${oneLine(String(b.rider_name)).slice(0, 60)} ${String(b.rider_phone_number || "").replace(/[^\d+ ]/g, "").slice(0, 20)}` : "");
        if (+b.minimum_prep_time > 0) d._pos_prep = String(Math.round(+b.minimum_prep_time));
        await env.DB.prepare("update enquiries set status = ?, data = ? where id = ?").bind(st, JSON.stringify(d), row.id).run();
        return json({ success: true, message: "Order status updated." });
      }
      // ---- an online payment for an order (restaurant or shop): the amount comes from the site's own content, worked out here
      if (/^\/pay\/(rz|cf|pe|st|pp)\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const g = p.split("/")[2], site = p.split("/")[3], z = await getSetting(env, "site:" + site, g);
        if (!pgReady(g, z)) return err(404, "Online payment isn't set up for this site.");
        const q = (await req.json()) as any, no = String(q.order_no || "");
        if (!/^[A-Z0-9][A-Z0-9-]{3,29}$/.test(no)) return err(400, "Which order?");
        const c = await siteContent(env, site), rest = isRest(c);
        if (g !== "rz" && !pgOn(c, g)) return err(404, "That way to pay isn't switched on for this site.");
        q._bal = +q.points > 0 ? (await pointsBal(env, site, q.phone, q.otp, { email: q.email, acct: q.acct })).bal : 0;
        const bill = rest ? restBill(c, q) : Array.isArray(shopOf(c)?.products) ? shopBill(shopOf(c), q) : { error: "This site doesn't take orders." };
        if ("error" in bill) return err(409, bill.error);
        if (invOn(c)) { const sorry = await stockCheck(env, site, c, { items: q.items }); if (sorry) return err(409, sorry); }
        if (Math.abs(bill.total - (+q.total || 0)) > 0.5) return err(409, rest ? "The menu or its prices changed while you were ordering. Refresh the page and check your cart." : "Prices or delivery charges changed while you were ordering. Refresh the page and check your cart.");
        const n: any = await env.DB.prepare("select count(*) n from payments where site = ? and created_at > ?").bind(site, new Date(Date.now() - 3600_000).toISOString()).first();
        if ((n?.n || 0) >= 200) return err(429, "Too many payments were started. Please try again in a while.");
        const amount = Math.round(bill.total * 100), cur = siteCur(c);
        if (PG[g].inr ? cur !== "INR" || amount < 100 : !PG_CUR.includes(cur) || amount < 100) return err(400, PG[g].inr ? `${PG[g].name} works for totals in rupees of ₹1 or more.` : `${PG[g].name} can't take this site's currency here.`);
        let back = ""; if (g !== "rz") { let b: URL | null = null; try { b = new URL(String(q.back || "")); } catch { /* none */ } if (!b || !/^https?:$/.test(b.protocol)) return err(400, "Where should the payment come back to?"); back = b.origin + b.pathname + "?paid=" + g + "&o=" + encodeURIComponent(no); }
        const cust = { name: oneLine(String(q.name || "")).slice(0, 100), email: String(q.email || "").trim().slice(0, 200), phone: String(q.phone || "").slice(0, 30) };
        const id = no + "-" + Array.from(crypto.getRandomValues(new Uint8Array(5)), (x) => x.toString(16).padStart(2, "0")).join("");
        let made: { ref: string; out: any };
        try { made = await pgStart(g, z, { no, id, amount, cur, back, name: siteName(c, site), cust }); } catch (e: any) { return err(e instanceof PgError && !e.keys && /needs a/.test(e.message) ? 400 : 502, e instanceof PgError ? e.message : `${PG[g].name} couldn't start the payment just now. Please try again, or choose another way to pay.`); }
        await env.DB.prepare("insert into payments (rz_order, site, order_no, amount, status, created_at) values (?, ?, ?, ?, 'created', ?)").bind(made.ref, site, no, amount, new Date().toISOString()).run();
        return json({ ...made.out, ref: made.ref, amount, currency: cur, name: siteName(c, site) });
      }
      // ---- event registrations (the Events template)
      //      GET  /reg/<site>            which ways to pay are ready, and the places left of tickets that have a limit
      //      POST /reg/pay/<gw>/<site>   starts an online payment for a registration (the amount is worked out here)
      //      POST /reg/<site>            saves a registration: free, to be paid later, or with a payment this database checks
      if (/^\/reg\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "GET") {
        const site = p.split("/")[2]; await ensure(env);
        const c = await siteContent(env, site).catch(() => null); if (!isEvt(c)) return err(404, "Not found.");
        const pay: string[] = []; for (const g of Object.keys(PG)) if (pgOn(c, g) && pgReady(g, await getSetting(env, "site:" + site, g).catch(() => null))) pay.push(g);
        return new Response(JSON.stringify({ open: evtOpen(c), pay, left: await evtLeft(env, site, c) }), { headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
      }
      if (/^\/reg\/pay\/(rz|cf|pe|st|pp)\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const g = p.split("/")[3], site = p.split("/")[4], z = await getSetting(env, "site:" + site, g).catch(() => null);
        if (!pgReady(g, z)) return err(404, "Online payment isn't set up for this site.");
        const q = (await req.json().catch(() => ({}))) as any, no = String(q.reg_no || "");
        if (!/^REG-[A-Z0-9]{6}$/.test(no)) return err(400, "Which registration?");
        const c = await siteContent(env, site); if (!isEvt(c) || !pgOn(c, g)) return err(404, "That way to pay isn't switched on for this site.");
        const bill = evtBill(c, q); if ("error" in bill) return err(409, bill.error);
        if (!(bill.total > 0)) return err(400, "There is nothing to pay for this registration.");
        { const full = await evtFull(env, site, c, bill); if (full) return err(409, full); }
        const n: any = await env.DB.prepare("select count(*) n from payments where site = ? and created_at > ?").bind(site, new Date(Date.now() - 3600_000).toISOString()).first();
        if ((n?.n || 0) >= 200) return err(429, "Too many payments were started. Please try again in a while.");
        const amount = Math.round(bill.total * 100), cur = siteCur(c);
        if (PG[g].inr ? cur !== "INR" || amount < 100 : !PG_CUR.includes(cur) || amount < 100) return err(400, PG[g].inr ? `${PG[g].name} works for totals in rupees of ₹1 or more.` : `${PG[g].name} can't take this site's currency here.`);
        let back = ""; if (g !== "rz") { let b: URL | null = null; try { b = new URL(String(q.back || "")); } catch { /* none */ } if (!b || !/^https?:$/.test(b.protocol)) return err(400, "Where should the payment come back to?"); back = b.origin + b.pathname + "?paid=" + g + "&o=" + encodeURIComponent(no); }
        const cust = { name: oneLine(String(q.name || "")).slice(0, 100), email: String(q.email || "").trim().slice(0, 200), phone: String(q.phone || "").slice(0, 30) };
        const id = no + "-" + Array.from(crypto.getRandomValues(new Uint8Array(5)), (x) => x.toString(16).padStart(2, "0")).join("");
        let made: { ref: string; out: any };
        try { made = await pgStart(g, z, { no, id, amount, cur, back, name: siteName(c, site), cust }); } catch (e: any) { return err(e instanceof PgError && !e.keys && /needs a/.test(e.message) ? 400 : 502, e instanceof PgError ? e.message : `${PG[g].name} couldn't start the payment just now. Please try again, or choose another way to pay.`); }
        await env.DB.prepare("insert into payments (rz_order, site, order_no, amount, status, created_at) values (?, ?, ?, ?, 'created', ?)").bind(made.ref, site, no, amount, new Date().toISOString()).run();
        return json({ ...made.out, ref: made.ref, amount, currency: cur, name: siteName(c, site) });
      }
      if (/^\/reg\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const site = p.split("/")[2]; await ensure(env);
        const raw = await req.text(); if (raw.length > 20000) return err(413, "Too long.");
        let q: any; try { q = JSON.parse(raw || "{}"); } catch { return err(400, "Couldn't read the registration."); }
        // spam traps: the hidden box only robots fill in, and a form sent faster than anyone can type (a paid one has its own check)
        if (q.website || (q.took != null && Number(q.took) < 1500 && !q.pay)) return json({ ok: true });
        const data: Record<string, string> = {};
        for (const [k, v] of Object.entries(q.data || {}).slice(0, 34)) if (/^[a-z0-9][\w-]{0,39}$/i.test(k) && v != null && String(v).trim()) data[k] = String(v).slice(0, 3000);
        const no = String(data.reg_no || ""); if (!/^REG-[A-Z0-9]{6}$/.test(no)) return err(400, "The registration has no number. Refresh the page and try again.");
        if (!oneLine(data.name || "") || !EMAIL_RE.test(String(data.email || "").trim())) return err(400, "Please give your name and a valid email address.");
        const c = await siteContent(env, site).catch(() => null); if (!isEvt(c)) return err(404, "This site doesn't take registrations.");
        // The same registration sent twice (the page was opened again after paying) is kept once.
        const by = await byRef(env, no, ["instr(data, ?) > 0", `"reg_no":"${no}"`]);
        if (await env.DB.prepare(`select 1 x from enquiries where site = ? and ${by[0]} limit 1`).bind(site, by[1]).first()) return json({ ok: true, again: true });
        const bill = evtBill(c, q.cart || {}); if ("error" in bill) return err(409, bill.error);
        const hour = new Date(Date.now() - 3600_000).toISOString();
        if (+(((await env.DB.prepare("select count(*) n from enquiries where site = ? and created_at > ?").bind(site, hour).first()) as any)?.n || 0) >= 600) return err(429, "Too many registrations just now. Please try again in a few minutes.");
        const amount = Math.round(bill.total * 100), cur = siteCur(c), P = q.pay && typeof q.pay === "object" ? q.pay : null;
        // What was chosen and what it costs are written here, from the site's own tickets.
        for (const k of ["tickets", "count", "total", "payment", "pay_gw", "type"]) delete data[k];
        data.type = EVT_REG[bill.kind].label;
        if (bill.lines.length) { data.tickets = bill.lines.map((l) => (EVT_REG[bill.kind].qty || l.qty > 1 ? l.qty + " × " : "") + l.name).join(", "); data.count = String(bill.count); data._lines = JSON.stringify(bill.lines.map((l) => ({ name: l.name, qty: l.qty }))); }
        if (amount > 0) {
          data.total = pgMoney(cur || "INR", amount);
          if (P && P.rz_order) {
            // Razorpay: its own signature for the payment this database started.
            const z = await getSetting(env, "site:" + site, "rz").catch(() => null);
            const row: any = z?.secret ? await env.DB.prepare("select order_no, amount from payments where rz_order = ? and site = ?").bind(String(P.rz_order), site).first() : null;
            const want = row ? hex((await hmac(z.secret, P.rz_order + "|" + P.rz_payment)).buffer as ArrayBuffer) : "";
            if (!row || row.order_no !== no || row.amount !== amount || !want || want !== String(P.rz_sig || "")) return err(400, "The payment couldn't be confirmed. If money left your account, contact us with your registration number " + no + ".");
            await env.DB.prepare("update payments set status = 'paid' where rz_order = ?").bind(String(P.rz_order)).run();
            data._paid = "yes"; data._paid_by = `Razorpay, ${pgMoney(cur, amount)}, ${String(P.rz_payment).slice(0, 40)}`; data.payment = "Paid online"; data.pay_gw = "Razorpay";
          } else if (P && P.gw) {
            // Any other gateway: this database asks the gateway itself whether the payment it started was paid in full.
            const g = String(P.gw), ref = String(P.ref || ""), z = PG[g] && g !== "rz" && ref.startsWith(g + ":") ? await getSetting(env, "site:" + site, g).catch(() => null) : null;
            const row: any = pgReady(g, z) ? await env.DB.prepare("select order_no, amount, status from payments where rz_order = ? and site = ?").bind(ref, site).first() : null;
            if (!row || row.order_no !== no || row.amount !== amount) return err(400, "The payment couldn't be confirmed. If money left your account, contact us with your registration number " + no + ".");
            let got: { paid: boolean; id: string };
            try { got = await pgCheck(g, z, ref.slice(3), row.amount, cur); } catch { return err(502, `We couldn't reach ${PG[g].name} to confirm the payment. Please try again in a moment.`); }
            if (!got.paid) return err(402, "The payment wasn't completed, so you aren't registered yet. You can try again.");
            await env.DB.prepare("update payments set status = 'paid' where rz_order = ?").bind(ref).run();
            data._paid = "yes"; data._paid_by = `${PG[g].name}, ${pgMoney(cur, amount)}, ${got.id.slice(0, 60)}`; data.payment = "Paid online"; data.pay_gw = PG[g].name;
          } else {
            // Not paid online: allowed unless the site takes online payment only.
            let online = false; if (c.register.payLater === false) for (const g of Object.keys(PG)) if (pgOn(c, g) && pgReady(g, await getSetting(env, "site:" + site, g).catch(() => null))) { online = true; break; }
            if (online) return err(402, "Please pay online to complete your registration.");
            data.payment = oneLine(String(c.register.payLaterLabel || "Pay at the venue")).slice(0, 120);
          }
        }
        // A place that ran out while someone was filling in the form: refused unless it is already paid for (the owner sees the note).
        { const full = await evtFull(env, site, c, bill); if (full) { if (data._paid !== "yes") return err(409, full); data._full = "Paid after the places ran out: " + full; } }
        const page = String(q.page || "").slice(0, 200), made: any = await env.DB.prepare("insert into enquiries (site, data, page, created_at) values (?, ?, ?, ?) returning id").bind(site, JSON.stringify(data), page, new Date().toISOString()).first();
        // The registration is saved either way; the emails are copies, so a mail failure never fails the form.
        const rowId = made?.id, mail = Promise.all([notifyEnquiry(env, site, data, page).catch((e: any) => "Not emailed: " + String(e?.message || e).slice(0, 300)), waAlert(env, site, data).catch(() => ""), regMail(env, site, c, data).catch(() => "")])
          .then(([said, wa, rm]) => ((said || wa || rm) && rowId ? env.DB.prepare("update enquiries set data = ? where id = ? and site = ?").bind(JSON.stringify({ ...data, ...(said ? { _mail: said } : {}), ...(wa ? { _wa: wa } : {}), ...(rm ? { _rmail: rm } : {}) }), rowId, site).run() : null)).catch(() => {});
        if (ctx?.waitUntil) ctx.waitUntil(mail); else await mail;
        return json({ ok: true, paid: data._paid === "yes" });
      }
      // ---- how an order from a site's Order now page is doing, for the guest who placed it (the order's own key opens it)
      if (p.startsWith("/order/") && req.method === "GET") {
        const [, , site, no] = p.split("/"), k = u.searchParams.get("k") || "";
        if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(site || "") || !/^[A-Z0-9][A-Z0-9-]{3,29}$/.test(no || "") || !/^[a-f0-9]{16,64}$/.test(k)) return err(404, "Not found.");
        const by = await byRef(env, no, ["data like ?", `%"order_no":"${no}"%`]);
        const rows = ((await env.DB.prepare(`select status, data from enquiries where site = ? and ${by[0]} order by id desc limit 5`).bind(site, by[1]).all()).results || []) as any[];
        const hit = rows.find((r) => { try { const d = JSON.parse(r.data); return d.order_no === no && d.okey === k; } catch { return false; } });
        if (!hit) return err(404, "Not found.");
        let paid = "", track: any = null; try { const hd = JSON.parse(hit.data); paid = String(hd._paid || ""); track = trackShown(trackOf(hd)); } catch { /* none */ }
        return json({ status: hit.status, paid, ...(track ? { track } : {}) });
      }
      // ---- reviews: GET /rev/<site> gives every item's average, GET /rev/<site>?item= its approved reviews, POST adds one
      if (/^\/rev\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "GET") {
        const site = p.split("/")[2], item = (u.searchParams.get("item") || "").slice(0, 200); await ensure(env);
        const hdr = { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" };
        if (!item) {
          const s: Record<string, [number, number]> = {}; for (const r of ((await env.DB.prepare("select item, avg(rating) a, count(*) n from reviews where site = ? and status = 'live' group by item limit 3000").bind(site).all()).results || []) as any[]) s[String(r.item)] = [Math.round(+r.a * 10) / 10, +r.n];
          return new Response(JSON.stringify({ s }), { headers: hdr });
        }
        const rows = ((await env.DB.prepare("select id, name, rating, title, body, verified, reply, created_at from reviews where site = ? and item = ? and status = 'live' order by id desc limit 60").bind(site, item).all()).results || []) as any[];
        const hist = [0, 0, 0, 0, 0]; let sum = 0; for (const r of rows) { hist[Math.max(1, Math.min(5, r.rating)) - 1]++; sum += r.rating; }
        return new Response(JSON.stringify({ n: rows.length, a: rows.length ? Math.round((sum / rows.length) * 10) / 10 : 0, hist, list: rows.slice(0, 30).map(revShown) }), { headers: hdr });
      }
      if (/^\/rev\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const site = p.split("/")[2], b = (await req.json().catch(() => ({}))) as any; await ensure(env);
        const c = await siteContent(env, site).catch(() => null); if (!revOn(c)) return err(404, "Reviews aren't switched on for this site.");
        if (String(b.hp || "")) return json({ ok: true, status: "pending" });
        const it = stockItems(c).find((x) => !x.opt && x.item === String(b.item || "")); if (!it) return err(404, "We couldn't find that item.");
        const rating = Math.round(+b.rating), body = String(b.body || "").replace(/\r/g, "").trim().slice(0, 1500), name = oneLine(String(b.name || "")).slice(0, 60), title = oneLine(String(b.title || "")).slice(0, 100), email = String(b.email || "").trim().toLowerCase().slice(0, 120);
        if (!(rating >= 1 && rating <= 5)) return err(400, "Choose a star rating.");
        if (!name) return err(400, "Please give your name.");
        if (body.length < 3) return err(400, "Please write a few words about it.");
        if (email && !EMAIL_RE.test(email)) return err(400, "That email address doesn't look right.");
        if (c.reviews.needEmail !== false && !email) return err(400, "Please give your email address (it is never shown).");
        const hour = new Date(Date.now() - 3600_000).toISOString();
        if (+(((await env.DB.prepare("select count(*) n from reviews where site = ? and created_at > ?").bind(site, hour).first()) as any)?.n || 0) >= 40) return err(429, "Too many reviews just now. Please try again in a while.");
        if (email && (await env.DB.prepare("select 1 x from reviews where site = ? and item = ? and email = ?").bind(site, it.item, email).first())) return err(409, "You've already reviewed this.");
        let verified = 0;
        if (email) { const nm = JSON.stringify(it.name.split(" · ")[0]).slice(1, -1); verified = (await env.DB.prepare("select 1 x from enquiries where site = ? and status != 'cancelled' and instr(data, '\"order_no\"') > 0 and instr(lower(data), ?) > 0 and instr(data, ?) > 0 limit 1").bind(site, email, nm).first()) ? 1 : 0; }
        if (c.reviews.buyersOnly && !verified) return err(403, "Only people who have ordered this can review it. Use the email address you ordered with.");
        const live = c.reviews.auto === true || (c.reviews.trustBuyers && verified);
        await env.DB.prepare("insert into reviews (site, item, label, name, email, rating, title, body, verified, status, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(site, it.item, it.name.slice(0, 120), name, email, rating, title, body, verified, live ? "live" : "pending", new Date().toISOString()).run();
        if (!live && c.reviews.alert !== false && (await siteMail(env, site)).RESEND_API_KEY && (await siteMail(env, site)).MAIL_FROM) { const to = await ownerTo(env, site, c, c.reviews.alertTo); if (to.length) { const mm = sendMail(await siteMail(env, site), to, `New review to approve: ${it.name}`.slice(0, 150), WRAP(`<h2 style="margin:0 0 12px;font-size:20px">New review for ${hesc(it.name)}</h2>${paras(`${"★".repeat(rating)}${"☆".repeat(5 - rating)}  ${name}${verified ? " (verified buyer)" : ""}\n${title ? title + "\n" : ""}\n${body}`)}${paras("Approve or hide it under Reviews in your site's admin page.", "margin:0 0 8px;color:#667;font-size:13px")}`)).catch(() => {}); if (ctx?.waitUntil) ctx.waitUntil(mm); else await mm; } }
        return json({ ok: true, status: live ? "live" : "pending" });
      }
      // ---- abandoned carts: the page saves the cart once an email is typed, and restores it from the link in the reminder
      if (/^\/cart\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const site = p.split("/")[2], b = (await req.json().catch(() => ({}))) as any; await ensure(env);
        const c = await siteContent(env, site).catch(() => null); if (!recOn(c)) return json({ ok: true, off: true });
        const email = String(b.email || "").trim().slice(0, 120); if (!EMAIL_RE.test(email)) return json({ ok: true });
        const lines = Array.isArray(b.lines) ? b.lines.slice(0, 40) : [], key = recKey(email);
        if (!lines.length) { await env.DB.prepare("delete from carts where site = ? and ckey = ? and status = 'open'").bind(site, key).run(); return json({ ok: true }); }
        const items = (Array.isArray(b.items) ? b.items : []).slice(0, 40).map((x: any) => ({ n: oneLine(String(x?.n || "")).slice(0, 100), q: Math.max(1, Math.min(999, Math.round(+x?.q || 1))) })).filter((x: any) => x.n);
        const total = Math.max(0, Math.min(10_000_000, +b.total || 0)), now = new Date().toISOString();
        let back = ""; try { const u = new URL(String(b.back || "")); const o = req.headers.get("origin"); if (u.protocol === "https:" && (!o || o === u.origin)) back = (u.origin + u.pathname).slice(0, 300); } catch { /* no link */ }
        const old: any = await env.DB.prepare("select status, lines, tok from carts where site = ? and ckey = ?").bind(site, key).first(); if (old?.status === "stop") return json({ ok: true });
        const ls = JSON.stringify(lines).slice(0, 12000), same = old && old.lines === ls && old.status === "open";
        await env.DB.prepare("insert into carts (site, ckey, tok, email, name, phone, lines, items, total, cur, back, status, sent, order_no, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', 0, '', ?, ?) on conflict (site, ckey) do update set name = excluded.name, phone = excluded.phone, lines = excluded.lines, items = excluded.items, total = excluded.total, back = excluded.back, status = 'open', order_no = '', " + (same ? "" : "sent = 0, sent_at = null, ") + "updated_at = " + (same ? "carts.updated_at" : "excluded.updated_at"))
          .bind(site, key, recTok(), email.toLowerCase(), oneLine(String(b.name || "")).slice(0, 80), oneLine(String(b.phone || "")).slice(0, 30), ls, JSON.stringify(items).slice(0, 6000), total, siteCur(c), back, now, now).run();
        const sw = recSweep(env, new URL(req.url).origin).catch(() => 0); if (ctx?.waitUntil) ctx.waitUntil(sw); else await sw;
        return json({ ok: true });
      }
      if (/^\/cart\/[a-z0-9][a-z0-9-]{0,59}\/[a-f0-9]{32}$/.test(p) && req.method === "GET") {
        const [, , site, tok] = p.split("/"); await ensure(env);
        const r: any = await env.DB.prepare("select lines, status from carts where site = ? and tok = ?").bind(site, tok).first();
        if (!r || r.status === "recovered") return json({ lines: [] });
        return json({ lines: JSON.parse(r.lines) });
      }
      if (/^\/cart\/[a-z0-9][a-z0-9-]{0,59}\/[a-f0-9]{32}\/stop$/.test(p) && req.method === "GET") {
        const [, , site, tok] = p.split("/"); await ensure(env);
        await env.DB.prepare("update carts set status = 'stop' where site = ? and tok = ? and status = 'open'").bind(site, tok).run();
        return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font:16px system-ui;max-width:420px;margin:15vh auto;padding:0 20px"><h2>No more reminders</h2><p>We won\'t email you about this cart again.</p>', { headers: { "Content-Type": "text/html; charset=utf-8" } });
      }
      // ---- what is left of each counted item, for the site's pages (never more than "plenty": 99)
      if (/^\/stock\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "GET") {
        const site = p.split("/")[2]; await ensure(env);
        const s: Record<string, number> = {}; for (const r of ((await env.DB.prepare("select item, qty from stock where site = ? limit 3000").bind(site).all()).results || []) as any[]) s[String(r.item)] = Math.max(0, Math.min(99, +r.qty || 0));
        { const sw = recSweep(env, new URL(req.url).origin).catch(() => 0); if (ctx?.waitUntil) ctx.waitUntil(sw); }
        return new Response(JSON.stringify({ s }), { headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
      }
      // ---- where a shop order's parcel is: POST /track/<site> { no, k | contact | key + pass }. The order's own key
      //      opens it (the device that ordered), or the mobile number or email the order was placed with.
      if (/^\/track\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const site = p.split("/")[2], b = (await req.json().catch(() => ({}))) as any, no = String(b.no || "").trim().toUpperCase();
        if (!/^[A-Z0-9][A-Z0-9-]{3,29}$/.test(no)) return err(404, "We couldn't find that order. Check the order number.");
        // lookups by contact are counted, so order numbers can't be guessed at speed
        const byKey = /^[a-f0-9]{16,64}$/.test(String(b.k || ""));
        if (!byKey) { const now = Date.now(), k = "trk:" + site + ":" + Math.floor(now / 3600_000); const n: any = await env.DB.prepare("select tries from otps where k = ?").bind(k).first(); if ((n?.tries || 0) >= 400) return err(429, "Too many lookups just now. Please try again later.");
          await env.DB.prepare("insert into otps (k, hash, expires, tries, sent) values (?, '', ?, 1, ?) on conflict (k) do update set tries = tries + 1").bind(k, now + 2 * 3600_000, now).run(); }
        const by = await byRef(env, no, ["data like ?", `%"order_no":"${no}"%`]);
        const rows = ((await env.DB.prepare(`select id, status, data, created_at from enquiries where site = ? and ${by[0]} order by id desc limit 5`).bind(site, by[1]).all()).results || []) as any[];
        let cust = ""; if (b.key && (await custOk(env, site, String(b.key), b.pass))) cust = String(b.key);
        const same = (d: any, c: string) => { const e = emailKey(c); if (e) return e === emailKey(d.email); const a = String(c || "").replace(/\D/g, ""), z = String(d.phone || "").replace(/\D/g, ""); return a.length >= 8 && z.length >= 8 && a.slice(-10) === z.slice(-10); };
        let hit: any = null, hd: any = null;
        for (const r of rows) { let d: any; try { d = JSON.parse(r.data); } catch { continue; } if (d.order_no !== no) continue; if ((byKey && d.okey === b.k) || (cust && same(d, cust.includes("@") ? cust : "+" + cust)) || (b.contact && same(d, String(b.contact)))) { hit = r; hd = d; break; } }
        if (!hit) return err(404, "We couldn't find that order. Check the order number and the mobile number or email you ordered with.");
        const got = await shipLive(env, site, hit.id, hd, hit.status).catch(() => ({ live: null, why: "", status: hit.status }));
        const L = got.live;
        return json({ no, at: hit.created_at, status: got.status, total: String(hd.total || ""), paid: hd._paid === "yes", track: trackShown(trackOf(hd)), live: L ? { st: L.st, label: TRACK_STATES[L.st] || L.say, say: L.say, eta: L.eta, link: L.link, ev: L.ev, at: L.t } : null });
      }
      // ---- DIY Studio (public): the Studio's own look, the request, and the text writer. See dqSubmit / dqWrite.
      if (p.startsWith("/sb/") && req.method === "GET") {
        const id = studioId(p.split("/")[2] || ""); const b = id ? await dqBrand(env, id) : null; if (!b) return err(404, "Not found.");
        return new Response(JSON.stringify(b), { headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "public, max-age=60" } });
      }
      // A details sheet the owner uploaded for one type of website (Settings → DIY Studio), to download and fill in.
      if (p.startsWith("/sd/") && req.method === "GET") {
        const [, , sid, file] = p.split("/"), id = studioId(sid || ""), m = /^(business|restaurant|portfolio|store|events)\.(txt|xlsx|docx)$/.exec(decodeURIComponent(file || ""));
        if (!id || !m) return err(404, "Not found.");
        const idx = await studioIndex(env, id), name = idx?.prefs?.design?.refs?.[m[1]]?.[m[2]];
        const f = typeof name === "string" && name ? await readFile(env, "studio:" + id, `studio-assets/diy-docs/${m[1]}.${m[2]}`) : null;
        if (!f) return err(404, "That sheet isn't there any more.");
        const type = m[2] === "txt" ? "text/plain; charset=utf-8" : m[2] === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        const safe = String(name).replace(/[^\w .()-]+/g, "_").replace(/\.(txt|xlsx|docx)$/i, "") + "." + m[2];
        return new Response(f.bytes, { headers: { ...cors, "Content-Type": type, "Content-Disposition": `attachment; filename="${safe}"`, "Cache-Control": "public, max-age=60" } });
      }
      if (p.startsWith("/dq/photo-used/") && req.method === "POST") { const id = studioId(p.split("/")[3] || ""); if (!id) return err(404, "Not found."); return dqPhotoUsed(env, id, req); }
      // Real photos for a kind of website (Themes gallery previews and DIY sites' empty pictures): fixed searches only, with the
      // Studio's own photo key, kept 30 days; nothing when the Studio has no key.
      if (p.startsWith("/dq/kindphotos/") && req.method === "GET") {
        const id = studioId(p.split("/")[3] || ""); if (!id) return err(404, "Not found.");
        const KIND_WORDS: Record<string, string> = { restaurant: "indian restaurant food", business: "small business india", events: "event india", store: "shop products india", portfolio: "creative workspace" };
        // t: a theme's type ("business:Pharmacy", "events:Wedding"), searched only from the Studio's own fixed list (lib/photowords).
        const k = String(u.searchParams.get("k") || ""), t = String(u.searchParams.get("t") || "").slice(0, 60), tw = t.startsWith(k + ":") ? photoKeyWords(t) : "", words = tw || KIND_WORDS[k]; if (!words) return err(400, "Unknown kind.");
        if (!(await dqRate(env, "dqkp:" + id, 3000, 3600))) return json({ photos: [] });
        const r = await themePhotos(env, words, 12);
        return new Response(JSON.stringify({ photos: (r.photos || []).map((x: any) => ({ url: x.url, thumb: x.thumb, by: x.by, link: x.link, page: x.page, alt: x.alt, src: x.src })) }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=3600", ...cors } });
      }
      // Clips for a video element pack (t=pack:<id>): fixed searches only (lib/photowords), with the Studio's own Pexels key.
      if (p.startsWith("/dq/packvideos/") && req.method === "GET") {
        const id = studioId(p.split("/")[3] || ""); if (!id) return err(404, "Not found.");
        const t = String(u.searchParams.get("t") || "").slice(0, 60), words = t.startsWith("pack:v-") ? photoKeyWords(t) : ""; if (!words) return err(400, "Unknown pack.");
        if (!(await dqRate(env, "dqpv:" + id, 600, 3600))) return json({ videos: [] });
        const r = await packVideos(env, words);
        return new Response(JSON.stringify({ videos: r.videos || [], error: r.error || undefined }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=3600", ...cors } });
      }
      if (p.startsWith("/dq/image/") && req.method === "POST") { const id = studioId(p.split("/")[3] || ""); if (!id) return err(404, "Not found."); return dqImage(env, id, req); }
      if (p.startsWith("/dq/understand/") && req.method === "POST") { const id = studioId(p.split("/")[3] || ""); if (!id) return err(404, "Not found."); return dqUnderstand(env, id, req); }
      if (p.startsWith("/dq/read/") && req.method === "POST") { const id = studioId(p.split("/")[3] || ""); if (!id) return err(404, "Not found."); return dqRead(env, id, req); }
      if (/^\/dq\/otp\/(send|check)\/[a-z0-9-]+$/.test(p) && req.method === "POST") { const id = studioId(p.split("/")[4] || ""); if (!id) return err(404, "Not found."); return dqOtp(env, id, req, p.startsWith("/dq/otp/send/")); }
      if (/^\/dqn\/[a-z0-9-]+$/.test(p) && req.method === "POST") { const id = studioId(p.split("/")[2] || ""); if (!id) return err(404, "Not found."); const ip = req.headers.get("cf-connecting-ip") || "x"; if (!(await dqRate(env, "dqn:" + ip, 20, 3600))) return err(429, "Too many tries just now."); return diyNote(env, id, req); }
      // Your domain, for the customer of a DIY self-edit website: served here, where the order, its plan and the Cloudflare
      // key are; the customer proves who they are with the key of their tracking page (as its other steps do).
      if (/^\/dqm\/[a-z0-9-]+$/.test(p) && req.method === "POST") { const id = studioId(p.split("/")[2] || ""); if (!id) return err(404, "Not found."); const ip = req.headers.get("cf-connecting-ip") || "x"; if (!(await dqRate(env, "dqm:" + ip, 300, 3600))) return err(429, "Too many tries just now. Please wait a little."); return diyDomainKey(env, id, req); }
      if (/^\/(dqa|dqc)\/[a-z0-9-]+$/.test(p) && req.method === "POST") { const id = studioId(p.split("/")[2] || ""); if (!id) return err(404, "Not found."); const ip = req.headers.get("cf-connecting-ip") || "x"; if (!(await dqRate(env, "dqa:" + ip, p.startsWith("/dqa/") ? 3000 : 400, 3600))) return err(429, "Too many tries just now. Please wait a little."); return p.startsWith("/dqa/") ? diyAuto(env, id, req) : diyChoose(env, id, req); }
      if (/^\/dqp\/[a-z0-9-]+(\/done|\/coupon)?$/.test(p) && req.method === "POST") { const id = studioId(p.split("/")[2] || ""); if (!id) return err(404, "Not found."); const ip = req.headers.get("cf-connecting-ip") || "x"; if (!(await dqRate(env, "dqp:" + ip, 30, 3600))) return err(429, "Too many tries just now. Please wait a little."); if (p.endsWith("/coupon")) { if (!(await dqRate(env, "dqc:" + ip, 12, 3600))) return err(429, "Too many codes tried just now. Please wait a little."); return diyCouponCheck(env, id, req); } return p.endsWith("/done") ? diyPayDone(env, id, req) : diyPayStart(env, id, req); }
      if (/^\/dqb\/[a-z0-9-]+$/.test(p) && req.method === "POST") { const id = studioId(p.split("/")[2] || ""); if (!id) return err(404, "Not found."); const ip = req.headers.get("cf-connecting-ip") || "x"; if (!(await dqRate(env, "dqb:" + ip, 30, 3600))) return err(429, "Too many tries just now. Please wait a little."); return diyBrief(env, id, req); }
      if (/^\/dqt\/[a-z0-9-]+$/.test(p) && req.method === "POST") { const id = studioId(p.split("/")[2] || ""); if (!id) return err(404, "Not found."); return diyTrack(env, id, req); }
      if (p.startsWith("/dq/draft/") && req.method === "POST") { const id = studioId(p.split("/")[3] || ""); if (!id) return err(404, "Not found."); return dqDraft(env, id, req); }
      if (p.startsWith("/dq/write/") && req.method === "POST") { const id = studioId(p.split("/")[3] || ""); if (!id) return err(404, "Not found."); return dqWrite(env, id, req); }
      if (/^\/dq\/[a-z0-9-]+$/.test(p) && !["/dq/addresses", "/dq/subproj", "/dq/subzone", "/dq/paysync", "/dq/list", "/dq/get", "/dq/status", "/dq/delete", "/dq/drafts", "/dq/draft-delete", "/dq/link", "/dq/track", "/dq/sync", "/dq/approve", "/dq/note", "/dq/briefs", "/dq/bfile", "/dq/markpaid", "/dq/waive", "/dq/decline"].includes(p) && req.method === "POST") { const id = studioId(p.split("/")[2]); if (!id) return err(404, "Not found."); return dqSubmit(env, id, req, ctx); }

      if (p.startsWith("/enquire/") && req.method === "POST") {
        const site = p.split("/")[2]; if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(site)) return err(404, "Not found.");
        const raw = await req.text(); if (raw.length > 20000) return err(413, "Too long.");
        const q = JSON.parse(raw || "{}");
        // spam traps: the hidden box only robots fill in, and a form sent faster than anyone can type (orders have their own checks)
        if (q.website || (q.took != null && Number(q.took) < 1500 && !(q.data && q.data.order_no))) return json({ ok: true });
        const data: Record<string, string> = {};
        for (const [k, v] of Object.entries(q.data || {}).slice(0, 25)) if (/^[a-z0-9][\w-]{0,39}$/i.test(k) && v != null && String(v).trim()) data[k] = String(v).slice(0, 5000);
        if (!Object.keys(data).length) return err(400, "The form was empty.");
        let who = ""; // the signed-in customer's key, when there is one
        if (data.order_no) {
          // The guest's mobile number, proved with a code on WhatsApp, when the site asks for that.
          const sc0 = await siteContent(env, site).catch(() => null), cw = await codeWays(env, site, sc0), A = acctOf(env, sc0, cw);
          // A signed-in customer: their pass stands for the number or address they signed in with.
          const me = await custWho(env, site, A, cw.cc, data.phone, data.email, data.acct_token); delete data.acct_token; who = me.key;
          if (me.kind === "phone") data._phone = "Verified (signed in)"; if (me.kind === "email") data._email = "Verified (signed in)";
          if (cw.any && me.kind !== "phone") {
            const num = waNum(data.phone, cw.cc), [exp, sig, how] = String(data.otp_token || "").split(".");
            const proved = !!num && +exp > Date.now() && sig === b64u(await hmac(env.SECRET, "otp:" + site + ":" + num + ":" + exp));
            // Required where the site asks every guest for it; otherwise taken when given (a guest who verified to spend points).
            if (proved) data._phone = how === "s" ? "Verified by SMS" : "Verified on WhatsApp"; else if (cw.need) return err(403, "Please verify your mobile number first.");
          }
          delete data.otp_token;
          // an email address that must be proved (the site's own setting): the proof, or the pass given when the code could not be sent
          { const em = emailKey(data.email), tk = String(data.email_token || ""); delete data.email_token;
            const skip = tk.startsWith("s:"), [exp, sig] = (skip ? tk.slice(2) : tk).split("."), good = !!em && +exp > Date.now() && sig === b64u(await hmac(env.SECRET, (skip ? "eskip:" : "eotp:") + site + ":" + em + ":" + exp));
            if (em && me.kind !== "email" && emailCheckOn(env, sc0)) {
              if (!good) return err(403, "Please verify your email address first.");
              data._email = skip ? "Not verified: the code could not be sent" : "Verified by a code";
            }
            // Where customers must sign in before ordering: a pass, or (email only) the note that no code could be sent to them.
            if (A && !who && !(A.email && good && skip)) return err(403, "Please sign in before placing the order."); }
          // An online payment is accepted only with Razorpay's own signature for the payment this database started.
          if (data.rz_order || data.rz_payment || data.rz_sig) {
            const z = await getSetting(env, "site:" + site, "rz").catch(() => null);
            const row: any = z?.secret ? await env.DB.prepare("select order_no, amount from payments where rz_order = ? and site = ?").bind(String(data.rz_order || ""), site).first() : null;
            const want = row ? hex((await hmac(z.secret, data.rz_order + "|" + data.rz_payment)).buffer as ArrayBuffer) : "";
            if (!row || row.order_no !== data.order_no || !want || want !== String(data.rz_sig || "")) return err(400, "The payment couldn't be confirmed. If money left your account, contact us with your order number.");
            await env.DB.prepare("update payments set status = 'paid' where rz_order = ?").bind(data.rz_order).run();
            data._paid = "yes"; data._paid_by = `Razorpay, ₹${(row.amount / 100).toFixed(2).replace(/\.00$/, "")}, ${String(data.rz_payment).slice(0, 40)}`;
            delete data.rz_sig;
          }
          // Any other gateway: this database asks the gateway itself whether the payment it started was paid in full.
          if (data.pay_gw || data.pay_ref) {
            const g = String(data.pay_gw || ""), ref = String(data.pay_ref || ""), z = PG[g] && g !== "rz" && ref.startsWith(g + ":") ? await getSetting(env, "site:" + site, g).catch(() => null) : null;
            const row: any = pgReady(g, z) ? await env.DB.prepare("select order_no, amount, status from payments where rz_order = ? and site = ?").bind(ref, site).first() : null;
            if (!row || row.order_no !== data.order_no) return err(400, "The payment couldn't be confirmed. If money left your account, contact us with your order number.");
            // The same paid order sent twice (the page was opened again) is kept once.
            if (row.status === "paid") return json({ ok: true, again: true });
            const cur = siteCur(await siteContent(env, site)); let got: { paid: boolean; id: string };
            try { got = await pgCheck(g, z, ref.slice(3), row.amount, cur); } catch { return err(502, `We couldn't reach ${PG[g].name} to confirm the payment. Please try again in a moment.`); }
            if (!got.paid) return err(402, "The payment wasn't completed, so the order isn't placed yet. You can try again.");
            await env.DB.prepare("update payments set status = 'paid' where rz_order = ?").bind(ref).run();
            data._paid = "yes"; data._paid_by = `${PG[g].name}, ${pgMoney(cur, row.amount)}, ${got.id.slice(0, 60)}`; data.pay_gw = PG[g].name; delete data.pay_ref;
          }
        }
        // Inventory: the order's items leave stock now. An unpaid order that asks for more than is left is refused; one
        // already paid for is kept, and the shortfall noted for the owner.
        let lowNow: { name: string; qty: number }[] = [], stockC: any = null;
        if (data.order_no && q.cart && typeof q.cart === "object") {
          stockC = await siteContent(env, site).catch(() => null);
          if (invOn(stockC)) { const paid = data._paid === "yes", tk = await stockTake(env, site, stockC, q.cart, String(data.order_no), paid); if (tk.short && !paid) return err(409, tk.short); if (tk.taken.length) data._stock = JSON.stringify(tk.taken); if (tk.short) data._stock_short = "Not enough stock when this paid order came in. " + tk.short.replace(/ (Change|Remove).*$/, ""); lowNow = tk.low; }
        }
        // A restaurant that uses Petpooja: the order is handed to it now, and its answer is kept with the order.
        if (data.order_no && q.cart && typeof q.cart === "object") q.cart._bal = data._phone && +q.cart.points > 0 ? Math.max(0, +((await env.DB.prepare("select points from customers where site = ? and ckey = ?").bind(site, waNum(data.phone, (await codeWays(env, site)).cc)).first()) as any)?.points || 0) : 0;
        if (data.order_no && q.cart && typeof q.cart === "object") {
          const pz = await getSetting(env, "site:" + site, "pos").catch(() => null);
          if (posReady(pz)) { const pc = await siteContent(env, site); if (isRest(pc)) data._pos = await posSend(env, site, pz, pc, q.cart, data, u.origin); }
        }
        // The customer is kept, and the order's points settled, with the order.
        if (data.order_no && q.cart) { try { const it = orderItems(await siteContent(env, site), q.cart); if (it.length) { const sc2 = await siteContent(env, site); if (isRest(sc2)) { const rb = restBill(sc2, q.cart); if (!("error" in rb) && rb.units && rb.units.length === it.length) { it.forEach((x: any, i: number) => { x.p = rb.units![i]; }); data._bill = JSON.stringify({ ...rb.parts, total: rb.total }); } } data._items = JSON.stringify(it).slice(0, 6000); } } catch { /* the order's text is enough */ } }
        if (data.order_no) { const said = await custOrder(env, site, await siteContent(env, site), data, q.cart, who).catch(() => ""); if (said) data._points = said; }
        const made: any = await env.DB.prepare("insert into enquiries (site, data, page, created_at) values (?, ?, ?, ?) returning id").bind(site, JSON.stringify(data), String(q.page || "").slice(0, 200), new Date().toISOString()).first();
        // The enquiry is saved either way; the email is a copy, so a mail failure never fails the form. What happened
        // to the email is noted on the enquiry (_mail: keys starting with "_" never come from the visitor).
        const rowId = made?.id;
        if (data.order_no && EMAIL_RE.test(String(data.email || ""))) await env.DB.prepare("update carts set status = 'recovered', order_no = ?, updated_at = ? where site = ? and ckey = ? and status != 'recovered'").bind(String(data.order_no).slice(0, 30), new Date().toISOString(), site, recKey(String(data.email))).run().catch(() => {});
        if (lowNow.length) { const lm = stockLowMail(env, site, stockC, lowNow).catch(() => {}); if (ctx?.waitUntil) ctx.waitUntil(lm); else await lm; }
        const mail = Promise.all([notifyEnquiry(env, site, data, String(q.page || "").slice(0, 200)).catch((e: any) => "Not emailed: " + String(e?.message || e).slice(0, 300)), waAlert(env, site, data).catch(() => ""), data.order_no ? orderMail(env, site, "placed", data).catch(() => "") : Promise.resolve("")])
          .then(([said, wa, om]) => ((said || wa || om) && rowId ? env.DB.prepare("update enquiries set data = ? where id = ? and site = ?").bind(JSON.stringify({ ...data, ...(said ? { _mail: said } : {}), ...(wa ? { _wa: wa } : {}), ...(om ? { _omail: om } : {}) }), rowId, site).run() : null)).catch(() => {});
        if (ctx?.waitUntil) ctx.waitUntil(mail); else await mail;
        return json({ ok: true });
      }

      // ---- new site text from a reference site's outline (Workers AI), for any Studio or site owner
      if (p === "/reviews/google" && req.method === "POST") {
        const email = await who(env, req); if (!email) return err(401, "Sign in first.");
        if (!(await env.DB.prepare("select 1 from members where email = ? and role in ('owner', 'partner') limit 1").bind(email).first())) return err(403, "Only owners can use this.");
        return json(await googleReviews((await req.json()) as any));
      }
      // ---- a picture from a few words for a site's own admin page (signed in to that site): drawn or found with the settings of
      // the Studio that keeps the site on this database, as the Studio's own editor does.
      if (p === "/ai/draw" && req.method === "POST") {
        const email = await who(env, req); if (!email) return err(401, "Sign in first.");
        let b: any; try { b = JSON.parse((await req.text()).slice(0, 2000) || "{}"); } catch { return err(400, "Couldn't read the request."); }
        const site = String(b.site || "").slice(0, 80);
        const ok = await env.DB.prepare("select 1 from members where email = ? and (scope = ? or scope like 'studio:%') limit 1").bind(email, "site:" + site).first();
        if (!ok) return err(403, "Only people who can edit this site can use this.");
        if (!(await dqRate(env, "draw:" + email, 60, 3600))) return json({ engine: "system", error: "busy" });
        const st: any = await env.DB.prepare("select scope from files where path = 'studio.json' and scope like 'studio:%' order by scope limit 1").first();
        const idx = st ? await studioIndex(env, String(st.scope).slice(7)) : null;
        if (!idx) return json({ engine: "system", error: "This database has no Studio to draw pictures with." });
        return drawPicture(env, idx, b);
      }
      // ---- real photos for a site's theme (Unsplash or Pexels with the owner's key), for anyone signed in to the Studio
      if ((p === "/ai/photos" || p === "/ai/photo-used") && req.method === "POST") {
        const email = await who(env, req); if (!email) return err(401, "Sign in first.");
        if (!(await env.DB.prepare("select 1 from members where email = ? limit 1").bind(email).first())) return err(403, "Only people in this Studio can use this.");
        const b: any = await req.json().catch(() => ({}));
        if (p === "/ai/photo-used") {
          const dl = String(b.dl || ""), c: any = await anySetting(env, "un");
          if (c?.key && /^https:\/\/api\.unsplash\.com\/photos\/[\w-]{3,40}\/download(\?[\w=&%.-]{0,400})?$/.test(dl)) await fetch(dl, { signal: AbortSignal.timeout(8000), headers: { Authorization: "Client-ID " + c.key, "Accept-Version": "v1" } }).catch(() => {});
          return json({ ok: true });
        }
        const words = clip(b.words, 120); if (words.length < 2) return err(400, "Say what the photos should show.");
        return json(await themePhotos(env, words, Math.max(4, Math.min(24, +b.n || 12))));
      }
      if (p === "/ai/products" && req.method === "POST") {
        const email = await who(env, req); if (!email) return err(401, "Sign in first.");
        if (!(await env.DB.prepare("select 1 from members where email = ? and role in ('owner', 'partner') limit 1").bind(email).first())) return err(403, "Only owners can use this.");
        if (!env.AI) return err(501, "Reading pamphlets needs the database updated once (from a device with the Cloudflare token).");
        return json(await readPamphlet(env, (await req.json()) as any));
      }
      // ---- translate a site's text into another language (Workers AI), for Languages in the editor
      if (p === "/ai/translate" && req.method === "POST") {
        const email = await who(env, req); if (!email) return err(401, "Sign in first.");
        if (!(await env.DB.prepare("select 1 from members where email = ? limit 1").bind(email).first())) return err(403, "Only members can use this.");
        if (!env.AI) return json({ error: "Translating needs Workers AI on this database. Update the database once (Settings → Hostings)." });
        return json(await translateTexts(env, (await req.json()) as any));
      }
      // ---- how a reference page looks (colours, fonts, corners, interaction libraries), for "theme from a reference"
      if (p === "/ai/look" && req.method === "POST") {
        const email = await who(env, req); if (!email) return err(401, "Sign in first.");
        if (!(await env.DB.prepare("select 1 from members where email = ? limit 1").bind(email).first())) return err(403, "Only members can use this.");
        return json(await lookAt(String(((await req.json()) as any).url || "")));
      }
      // A reference page's text outline, for the on-device writer. No AI is used, so it costs nothing from the allowance.
      if (p === "/ai/outline" && req.method === "POST") {
        const email = await who(env, req); if (!email) return err(401, "Sign in first.");
        if (!(await env.DB.prepare("select 1 from members where email = ? and role in ('owner', 'partner') limit 1").bind(email).first())) return err(403, "Only owners can use this.");
        const q = (await req.json()) as any, u2 = publicUrl(String(q?.url || "").trim());
        if (!u2) return json({ error: "Enter the site's public address (https://…)." });
        let r2: Response; try { r2 = await fetch(u2.href, { headers: { "User-Agent": "Mozilla/5.0 (site-studio reference reader)", Accept: "text/html" }, redirect: "follow" }); } catch { return json({ error: "Couldn't open that address." }); }
        if (!r2.ok) return json({ error: `That site answered ${r2.status}.` });
        return json({ text: outlineOf((await r2.text()).slice(0, 3_000_000)).slice(0, 20000) });
      }
      // The pictures on a reference page (no AI): the list, and one picture's bytes so the Studio can keep a copy the owner chose.
      if ((p === "/ai/pictures" || p === "/ai/picture") && req.method === "POST") {
        const email = await who(env, req); if (!email) return err(401, "Sign in first.");
        if (!(await env.DB.prepare("select 1 from members where email = ? and role in ('owner', 'partner') limit 1").bind(email).first())) return err(403, "Only owners can use this.");
        const q = (await req.json()) as any, u2 = publicUrl(String(q?.url || "").trim());
        if (!u2) return json({ error: "Enter the site's public address (https://…)." });
        let r2: Response; try { r2 = await fetch(u2.href, { headers: { "User-Agent": "Mozilla/5.0 (site-studio reference reader)", Accept: p === "/ai/picture" ? "image/*" : "text/html" }, redirect: "follow" }); } catch { return json({ error: "Couldn't open that address." }); }
        if (!r2.ok) return json({ error: `That site answered ${r2.status}.` });
        if (p === "/ai/picture") {
          const type = (r2.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
          if (!/^image\/(jpeg|png|webp|gif|avif)$/.test(type)) return json({ error: "That address isn't a picture the site can use (JPG, PNG, WebP, GIF or AVIF)." });
          const buf = await r2.arrayBuffer(); if (buf.byteLength > 20 * 1024 * 1024) return json({ error: "That picture is over 20 MB." });
          return new Response(buf, { headers: { ...cors, "Content-Type": type, "Cache-Control": "no-store" } });
        }
        return json({ pictures: picturesOf((await r2.text()).slice(0, 3_000_000), u2) });
      }
      if (p === "/ai/write" && req.method === "POST") {
        const email = await who(env, req); if (!email) return err(401, "Sign in first.");
        if (!(await env.DB.prepare("select 1 from members where email = ? and role in ('owner', 'partner') limit 1").bind(email).first())) return err(403, "Only owners can use this.");
        if (!env.AI) return err(501, "Writing needs the database updated once (Settings → Hosting accounts, from a device with the Cloudflare token).");
        return json(await writeSite(env, (await req.json()) as any));
      }

      // ---- everything else needs a member of the scope
      const email = await who(env, req); if (!email) return err(401, "Sign in first.");
      const scope = u.searchParams.get("scope") || "";
      if (!scopeOk(scope)) return err(400, "Unknown scope.");
      // A DIY self-edit website writes nothing in the Studio's database: only publishing (/cf), and taking it down or
      // removing its files, are done here; everything else goes to its own database on its account.
      if (scope.startsWith("site:") && req.method !== "GET" && !["/cf", "/sdb/purge", "/f/delete", "/a/stats"].includes(p) && !p.startsWith("/f/get") && !p.startsWith("/f/meta") && !p.startsWith("/f/list")
        && (await isDiySelfSite(env, scope.slice(5)))) return err(403, DIY_HERE);
      let role = await roleOf(env, scope, email);
      // A site's numbers (built-in analytics) for the owners of the Studio that publishes it, even when they were never
      // added to the site's own people: the Studio's Analytics page reads them with the Studio's sign-in.
      if (!role && scope.startsWith("site:") && (p === "/a/stats" || p === "/a/live") && (await studioOwnsSite(env, email, scope.slice(5)))) role = "member";
      // Taking a site down (Delete & remove): also for the owners of the Studio that publishes it.
      if (!role && scope.startsWith("site:") && p === "/sdb/purge" && (await studioOwnsSite(env, email, scope.slice(5)))) role = "owner";
      // Analytics housekeeping (not-counted addresses, clearing counted data): also for the owners of the Studio that publishes the site.
      if (!role && scope.startsWith("site:") && (p === "/a/ignore" || p === "/a/reset") && (await studioOwnsSite(env, email, scope.slice(5)))) role = "owner";
      if (!role) return err(403, `${email} isn't a member of this ${scope.startsWith("site:") ? "site" : "Studio"}.`);
      // Role Management: Administrators (and a Studio Partner) may do everything; the other roles what their privileges say.
      const admin = isAdminRole(role), inStudio = scope.startsWith("studio:");
      let privCache: Record<string, boolean> | null = null;
      const can = async (k: string) => admin || !!(privCache ||= await privsFor(env, scope, role))[k];
      // Role Management itself: an Administrator, or a role allowed to manage roles (it never makes or changes Administrators,
      // and never changes what its own role may do).
      const rolesMgr = admin || (inStudio && (await can("roles")));
      if (p === "/payrec" && req.method === "POST") {
        if (!inStudio || !(await can("payments"))) return err(403, "Your role can't see customer payments. Ask an Administrator (Role Management).");
        return payRecordOp(env, scope.slice(7), email, await req.json().catch(() => ({})));
      }
      if (p === "/dbm" && req.method === "POST") {
        if (!inStudio || !(await can("dbm"))) return err(403, "Your role can't manage the database. Ask an Administrator (Role Management).");
        return dbManage(env, scope.slice(7), email, await req.json().catch(() => ({})));
      }
      if (p === "/roles" && req.method === "GET") {
        const rows = rolesMgr ? ((await env.DB.prepare("select role, privs, updated_at, updated_by from role_mgmt where scope = ?").bind(scope).all().catch(() => ({ results: [] as any[] }))).results || []) : [];
        const saved: any = {}; for (const r of rows as any[]) { try { saved[r.role] = JSON.parse(r.privs); } catch { /* standard */ } }
        const roles: any = {}; for (const r of ROLE_IDS) roles[r] = privsOf(r, saved[r]);
        // The roles the Administrators added, in the order they were made.
        const custom = Object.keys(saved).filter(isCustomRole).sort((a, b) => String(saved[a]._made || "").localeCompare(String(saved[b]._made || ""))).map((id) => { roles[id] = privsOf(id, saved[id]); return { id, label: String(saved[id]._label || id.slice(2)), hint: String(saved[id]._hint || "") }; });
        let myLabel = ""; if (isCustomRole(role)) { try { const r: any = await env.DB.prepare("select privs from role_mgmt where scope = ? and role = ?").bind(scope, role).first(); myLabel = String(JSON.parse(r?.privs || "{}")._label || ""); } catch { /* none */ } }
        const ready = !!(await env.DB.prepare("select 1 from sqlite_master where type = 'table' and name = 'role_mgmt'").first().catch(() => null));
        // The person's own name (Role Management), shown in the Studio instead of their email.
        let myName = ""; if (await upgradedTo(env, "members.name")) { try { const r: any = await env.DB.prepare("select name from members where scope = ? and email = ?").bind(scope, email).first(); myName = String(r?.name || ""); } catch { /* none */ } }
        const hid = rolesMgr ? await hiddenFrom(env, scope, email) : { hide: new Set<string>(), all: new Set<string>() };
        return json({ me: { email, role, ...(myLabel ? { label: myLabel } : {}), ...(myName ? { name: myName } : {}), key: userKey(email), privs: await privsFor(env, scope, role) }, ready, ...(rolesMgr ? { roles, custom, members: (((await env.DB.prepare(`select email, role, added_at${(await upgradedTo(env, "members.name")) ? ", name" : ""} from members where scope = ? order by email`).bind(scope).all()).results || []) as any[]).filter((m) => !hid.hide.has(String(m.email))).map((m) => (hid.all.has(String(m.email)) ? { ...m, studio: true } : m)), owners: inStudio ? ((await env.DB.prepare("select project, email from project_owners where scope = ?").bind(scope).all().catch(() => ({ results: [] as any[] }))).results || []) : [] } : {}) });
      }
      if (p === "/roles" && req.method === "POST") {
        if (role !== "owner" && !rolesMgr) return err(403, "Only an Administrator can change Role Management.");
        const b = (await req.json().catch(() => ({}))) as any, r = String(b.role || "");
        if (role !== "owner" && r === role) return err(403, "Only an Administrator can change what your own role may do.");
        const custom = isCustomRole(r);
        if ((!ROLE_IDS.includes(r) && !custom) || r === "owner") return err(400, "Choose a role other than Administrator: Administrators can always do everything.");
        // A role an Administrator adds keeps its name and note with its privileges. A new one must have a name, and not one already used.
        let meta: Record<string, string> = {};
        if (custom) {
          const old: any = await env.DB.prepare("select privs from role_mgmt where scope = ? and role = ?").bind(scope, r).first();
          let was: any = {}; try { was = JSON.parse(old?.privs || "{}"); } catch { /* none */ }
          if (b.create && old) return err(409, "There is already a role with that name.");
          if (!b.create && !old) return err(404, "That role isn't here any more.");
          const label = String(b.label ?? was._label ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 40), hint = String(b.hint ?? was._hint ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 160);
          if (!label) return err(400, "Give the role a name.");
          if (["administrator", "manager", "developer", "tester (qa)", "tester", "demo", "studio partner"].includes(label.toLowerCase())) return err(400, "That name is a built-in role's. Choose another.");
          const others = ((await env.DB.prepare("select role, privs from role_mgmt where scope = ? and role like 'c-%' and role != ?").bind(scope, r).all()).results || []) as any[];
          if (others.some((o) => { try { return String(JSON.parse(o.privs)._label || "").toLowerCase() === label.toLowerCase(); } catch { return false; } })) return err(409, "There is already a role with that name.");
          if (b.create && others.length >= 30) return err(400, "Up to 30 roles of your own.");
          meta = { _label: label, _hint: hint, _made: String(was._made || new Date().toISOString()) };
          if (!b.privs) b.privs = was;
        }
        await env.DB.prepare("insert into role_mgmt (scope, role, privs, updated_at, updated_by) values (?, ?, ?, ?, ?) on conflict (scope, role) do update set privs = excluded.privs, updated_at = excluded.updated_at, updated_by = excluded.updated_by")
          .bind(scope, r, JSON.stringify({ ...cleanPrivs(r, b.privs), ...meta }), new Date().toISOString(), email).run();
        return json({ ok: true, privs: privsOf(r, cleanPrivs(r, b.privs)) });
      }
      // A role an Administrator added, removed: the people who had it are given another role first (Manager unless said).
      if (p === "/roles/delete" && req.method === "POST") {
        if (role !== "owner" && !rolesMgr) return err(403, "Only an Administrator can change Role Management.");
        const b = (await req.json().catch(() => ({}))) as any, r = String(b.role || ""), to = String(b.to || "member");
        if (!isCustomRole(r)) return err(400, "Only the roles you added can be removed.");
        if (to === r || (!ROLE_IDS.includes(to) && !(isCustomRole(to) && (await env.DB.prepare("select 1 x from role_mgmt where scope = ? and role = ?").bind(scope, to).first())))) return err(400, "Choose the role the people who have it get instead.");
        await env.DB.batch([env.DB.prepare("update members set role = ? where scope = ? and role = ?").bind(to, scope, r), env.DB.prepare("delete from role_mgmt where scope = ? and role = ?").bind(scope, r)]);
        return json({ ok: true });
      }
      // Whose a project is, set by an Administrator (handing a project to someone, or taking it back with email "").
      if (p === "/roles/project" && req.method === "POST") {
        if (role !== "owner" || !inStudio) return err(403, "Only an Administrator can hand a project to someone.");
        const b = (await req.json().catch(() => ({}))) as any, pr = String(b.project || ""), to = String(b.email || "").trim().toLowerCase();
        if (!/^[\w-]{1,80}$/.test(pr)) return err(400, "Which project?");
        if (!to) await env.DB.prepare("delete from project_owners where scope = ? and project = ?").bind(scope, pr).run();
        else { if (!(await roleOf(env, scope, to))) return err(400, to + " can't sign in to this Studio yet. Add them first.");
          await env.DB.prepare("insert into project_owners (scope, project, email, at) values (?, ?, ?, ?) on conflict (scope, project) do update set email = excluded.email, at = excluded.at").bind(scope, pr, to, new Date().toISOString()).run(); }
        return json({ ok: true });
      }

      // ---- an email template tried out: the draft in the editor, with made-up details, sent only to the person signed in
      if (p === "/mail/test" && req.method === "POST") {
        if (!scope.startsWith("site:")) return err(400, "Test emails are for a site's templates.");
        const b = (await req.json().catch(() => ({}))) as any, kind = String(b.kind || ""), K = MAIL_KINDS[kind];
        if (!K) return err(400, "Unknown email.");
        const site = scope.slice(5), c = await siteContent(env, site).catch(() => null), vars = { ...K.sample, site: siteName(c, site), ...(kind === "signin" ? { email } : {}) };
        const tpl = String(typeof b.tpl === "string" && b.tpl.trim() ? b.tpl : K.std).slice(0, MAIL_TPL_MAX);
        // At most 10 test emails per person in 10 minutes.
        const tk = "mailtest:" + email, hit: any = await env.DB.prepare("select tries, sent from codes where email = ?").bind(tk).first(), fresh = !hit || Date.now() - (hit.sent || 0) > 600_000;
        if (!fresh && hit.tries >= 10) return err(429, "That's 10 test emails in ten minutes. Wait a few minutes and try again.");
        await env.DB.prepare("insert into codes (email, hash, expires, tries, sent) values (?, '', 0, 1, ?) on conflict (email) do update set tries = ?, sent = ?").bind(tk, Date.now(), fresh ? 1 : hit.tries + 1, fresh ? Date.now() : hit.sent).run();
        const subject = "[Test] " + (oneLine(fill(String(b.subject || K.subject), vars)).slice(0, 140) || K.label);
        await sendMail(await siteMail(env, site), email, subject, mailEmail(tpl, vars, sampleBlocks(kind), WRAP), undefined, cleanFrom(b.from));
        return json({ ok: true, to: email });
      }

      // ---- connections (the owner's own AI API, WhatsApp, Razorpay): owners set them; the keys are never sent back
      if (p === "/set" || p === "/set/test" || p === "/set/wa" || p === "/set/sms") {
        if (role !== "owner") return err(403, "Only an owner can change connections.");
        // Settings → Project defaults: the Studio's own connection for a website type, used by the sites that follow it.
        const pdK = u.searchParams.get("pd") || "";
        if (pdK && ((!PD_KIND.test(pdK) && pdK !== "studio") || !scope.startsWith("studio:"))) return err(400, "Unknown website type.");
        const sc = pdK ? "pd:" + pdK + ":" + scope : scope;
        // SMS: a test code to the owner's own phone, with what is saved.
        if (p === "/set/sms" && req.method === "POST") {
          const b = (await req.json()) as any, z = await getOwnSetting(env, sc, "sms"), to = waNum(b.to, z?.cc);
          if (!smsReady(z)) return json({ error: "Switch SMS on, fill in the boxes and press Save first." });
          if (!to) return json({ error: "Enter the mobile number to send the test to." });
          try { const own = !(await smsSend(z, to, "123456", env.NAME || "your site")); return json({ ok: true, own }); } catch (e: any) { return json({ error: String(e?.message || e).slice(0, 300) }); }
        }
        // WhatsApp set up from the token: find the account, make the templates, send a test code.
        if (p === "/set/wa" && req.method === "POST") {
          const b = (await req.json()) as any, old = (await getOwnSetting(env, sc, "wa")) || {}, token = String(b.token || "").trim() || String(old.token || "");
          if (!token) return json({ error: "Paste the access token first." });
          if (b.do === "find") {
            const f = await waFind(token, String(b.waba || old.waba || "").trim());
            // A token that works is kept at once, so the next steps need nothing typed again.
            if (f.wabas.length && String(b.token || "").trim()) await putSetting(env, sc, "wa", { ...old, token });
            return json(f);
          }
          if (b.do === "templates") {
            const waba = String(b.waba || old.waba || "").trim(); if (!/^\d{6,20}$/.test(waba)) return json({ error: "Which WhatsApp account? Press Connect first." });
            const lang = String(b.lang || old.lang || "en").trim() || "en", out: any[] = [];
            for (const k of (Array.isArray(b.make) ? b.make : []).filter((x: string) => WA_TPL[x]).slice(0, 3)) {
              const t = WA_TPL[k](lang);
              try { const r = await graph(token, `/${waba}/message_templates`, { method: "POST", body: t }); out.push({ kind: k, name: t.name, status: String(r?.status || "PENDING") }); }
              catch (e: any) { out.push({ kind: k, name: t.name, ...(/already exists|2388024/i.test(String(e?.message) + e?.code) ? { status: "EXISTS" } : { error: String(e?.message || e).slice(0, 240) }) }); }
            }
            return json({ made: out });
          }
          if (b.do === "test") {
            const to = waNum(b.to, old.cc), tpl = String(b.tpl || old.tplOtp || "").trim(), phoneId = String(b.phoneId || old.phoneId || "").trim();
            if (!to) return json({ error: "Enter the WhatsApp number to send the test to." }); if (!tpl || !phoneId) return json({ error: "Choose the number to send from and the template for codes first." });
            try { await waSend({ token, phoneId, lang: b.lang || old.lang }, to, tpl, ["123456"], "123456"); return json({ ok: true }); } catch (e: any) { return json({ error: String(e?.message || e).slice(0, 300) }); }
          }
          return err(400, "Unknown step.");
        }
        if (p === "/set" && req.method === "GET") { const o: any = {}; for (const n of Object.keys(SETTINGS)) o[n] = maskSetting(n, await getOwnSetting(env, sc, n)); return json(o); }
        const b = (await req.json()) as any, name = String(b.name || ""), S = SETTINGS[name];
        // Pinterest needs no key, so it is not a saved connection: only its feed is tried, for the wall's settings screen.
        if (p === "/set/test" && name === "pin") { const r = await pinMedia(String(b.pin || ""), 6); return r.items ? json({ ok: true, said: r.items.length + (r.items.length === 1 ? " pin" : " pins") }) : json({ error: r.error }); }
        if (!S) return err(400, "Unknown connection.");
        if (p === "/set/test" && name.startsWith("tk_")) {
          const id = name.slice(3), z = await getOwnSetting(env, sc, name); if (!trackerReady(id, { ...z, on: true })) return json({ error: "Fill in the boxes and press Save first." });
          try { const live = await trackLive(id, z, String(b.awb || ""), String(b.courier || (TRACKERS[id].kind === "courier" ? id : "other"))); return json({ ok: true, live: { st: live.st, label: TRACK_STATES[live.st] || live.say, say: live.say, eta: live.eta, ev: live.ev.slice(0, 5), n: live.ev.length } }); }
          catch (e: any) { return json({ error: e instanceof TrackError ? e.message : "The tracking service's answer couldn't be read." }); }
        }
        if (p === "/set/test") {
          if (name === "px") { const c = await getOwnSetting(env, sc, "px"); if (!c?.key) return json({ error: "Save the API key first." }); const r = await pexelsFind(String(c.key), "coffee shop", 1); return r.photos ? json({ ok: true, said: `a photo by ${r.photos[0].by || "a Pexels photographer"}` }) : json({ error: r.error }); }
          if (name === "un") { const c = await getOwnSetting(env, sc, "un"); if (!c?.key) return json({ error: "Save the access key first." }); const r = await unsplashFind(String(c.key), "coffee shop", 1); return r.photos ? json({ ok: true, said: `a photo by ${r.photos[0].by || "an Unsplash photographer"}` }) : json({ error: r.error }); }
          if (name === "ig") { const c = await getOwnSetting(env, sc, "ig"); if (!c?.token) return json({ error: "Save the access token first." }); const h = igHandle(b.handle); if (b.handle && !h) return json({ error: "That doesn't look like an Instagram handle." }); const r = await igMedia(String(c.token), 6, h, !!h && !/^EAA/.test(String(c.token))); return r.items ? json({ ok: true, said: r.items.length + (r.items.length === 1 ? " post" : " posts") + (h ? " from @" + h : "") }) : json({ error: r.error }); }
          if (name !== "ai") return err(400, "Nothing to test.");
          const c = await getOwnSetting(env, sc, "ai"); if (!c?.key || !c.model || !publicUrl(String(c.base || "").trim())) return json({ error: "Fill in the address, the model and the key first." });
          try { const r: any = await customAI(c).run("", { messages: [{ role: "user", content: "Reply with the single word: ready" }], max_tokens: 20, temperature: 0 }); return json({ ok: true, said: String(r.response || "").trim().slice(0, 80) }); }
          catch (e: any) { return json({ error: String(e?.message || e).slice(0, 300) }); }
        }
        if (pdK === "studio" && name !== "mail") return err(400, "Only the Studio's email is kept here.");
        if (b.value == null) { await putSetting(env, sc, name, null); if (name === "mail") pdMail.at = 0; return json({ ok: true }); }
        if (name === "mail" && !sc.startsWith("site:") && !sc.startsWith("pd:")) return err(400, "Site email is set per site.");
        const old = (await getOwnSetting(env, sc, name)) || {}, v: any = {};
        for (const k of S.text) v[k] = String(b.value[k] ?? old[k] ?? "").slice(0, 3000).trim();
        for (const k of S.flags) v[k] = b.value[k] == null ? !!old[k] : !!b.value[k];
        // A secret left empty keeps the one already saved.
        for (const k of S.secret) v[k] = String(b.value[k] || "").trim().slice(0, 600) || old[k] || "";
        // Which Resend a site uses is its owner's choice: the Studio's (the default), or its own (Custom).
        if (name === "mail") {
          if (pdK === "studio") { if (!v.key || !v.from) return err(400, "Fill in the Resend API key and the sender."); v.on = true; }
          if (v.from && !EMAIL_RE.test(v.from.replace(/^.*<([^<>]+)>\s*$/, "$1"))) return err(400, "The sender should look like Name <codes@your-domain.com>.");
          if (v.key && !/^re_\S{8,}$/.test(v.key)) return err(400, "A Resend API key starts with re_.");
        }
        if (name === "ai" && v.base && !publicUrl(v.base)) return err(400, "The API address must be a public https:// address.");
        if (name.startsWith("tk_") && v.url && !publicUrl(v.url.replace(/\{(awb|courier)\}/g, "x"))) return err(400, "The tracking address must be a public https:// address.");
        await putSetting(env, sc, name, v);
        if (name === "mail") await env.DB.prepare("delete from settings where scope = ? and name = 'mail!copied'").bind(sc).run().catch(() => {});
        if (name === "mail" && sc.startsWith("pd:")) pdMail.at = 0;
        // The Studio's Resend, changed: the databases on the owner's other Cloudflare accounts are given the new one.
        if (name === "mail" && pdK === "studio") { const sh = await pushStudioMail(env).catch(() => ({ shared: [], failed: [] })); return json({ ok: true, value: maskSetting(name, v), ...sh }); }
        return json({ ok: true, value: maskSetting(name, v) });
      }
      // In a Studio, someone who is not an Administrator has their own space (users/<them>/) and their own projects;
      // the rest is read-only for them, and other people's spaces and projects are closed.
      const limited = inStudio && !admin, sharedOk = limited ? (await can("shared")) || (await can("diyset")) || (await can("hostings")) : true;
      const siteEdit = scope.startsWith("site:") && !admin ? await can("edit") : true;
      if (p === "/f/list") {
        const pre = u.searchParams.get("prefix") || "";
        const rows = (await env.DB.prepare("select path from files where scope = ? and substr(path, 1, ?) = ? order by path").bind(scope, pre.length, pre).all()).results || [];
        let paths = rows.map((r: any) => r.path as string);
        if (limited) {
          const mine = new Set((((await env.DB.prepare("select project from project_owners where scope = ? and email = ?").bind(scope, email).all().catch(() => ({ results: [] as any[] }))).results || []) as any[]).map((r) => r.project));
          paths = paths.filter((x) => { const r = fileRule(x, userKey(email), sharedOk); return r.project ? mine.has(r.project) : !!r.read; });
        }
        return json(paths);
      }
      const path = u.searchParams.get("path") || "";
      if (limited && (p === "/f/meta" || p === "/f/get")) {
        const ok = await fileMay(env, scope, email, path, sharedOk, false);
        if (!ok) return p === "/f/meta" ? json(null) : err(404, "Not found.");
        if (ok === "strip" && p === "/f/get") {
          // The shared list, without anyone's projects (each person's own are in their own space).
          const f = await readFile(env, scope, path); if (!f) return err(404, "Not found.");
          let o: any = {}; try { o = JSON.parse(new TextDecoder().decode(f.bytes)); } catch { /* empty */ }
          o.projects = []; delete o.prefs;
          return new Response(JSON.stringify(o), { headers: { ...cors, "Content-Type": "application/json", "x-sha": f.sha, "x-updated": f.updated_at } });
        }
      }
      if (limited && p === "/f/put" && !(await fileMay(env, scope, email, path, sharedOk, true))) return err(403, path === "studio.json" ? "Only an Administrator can change this Studio-wide setting." : "Your role can't change this. Ask an Administrator (Settings → Role Management).");
      if (!siteEdit && (p === "/f/put" || p === "/f/delete")) return err(403, "Your role can't change this site's content. Ask its Administrator (Role Management).");
      if (p === "/f/meta") { const f: any = await env.DB.prepare("select sha, size, updated_at from files where scope = ? and path = ?").bind(scope, path).first(); return json(f || null); }
      if (p === "/f/get") {
        const f = await readFile(env, scope, path); if (!f) return err(404, "Not found.");
        return new Response(f.bytes, { headers: { ...cors, "Content-Type": f.type || typeOf(path), "x-sha": f.sha, "x-updated": f.updated_at } });
      }
      if (p === "/f/put" && req.method === "PUT") {
        if (!pathOk(path)) return err(400, "Bad file name.");
        if (scope.startsWith("site:") && (await isDiySelfSite(env, scope.slice(5)))) return err(403, DIY_HERE);
        const want = u.searchParams.get("sha");
        if (want) { const cur: any = await env.DB.prepare("select sha from files where scope = ? and path = ?").bind(scope, path).first(); if (cur && cur.sha !== want) return err(409, "The file changed since it was loaded."); }
        const sha = await writeFile(env, scope, path, new Uint8Array(await req.arrayBuffer()), req.headers.get("x-sha") || undefined);
        return json({ sha });
      }
      if (p === "/f/delete" && req.method === "POST") {
        const { paths } = (await req.json()) as any; let list = (Array.isArray(paths) ? paths : []).filter(pathOk).slice(0, 500) as string[];
        if (limited) {
          const okd: string[] = []; const seen: Record<string, boolean> = {};
          for (const x of list) { const r = fileRule(x, userKey(email), sharedOk); const k = r.project ? "p:" + r.project : x; if (!(k in seen)) seen[k] = r.project ? !!(await env.DB.prepare("select 1 from project_owners where scope = ? and project = ? and email = ?").bind(scope, r.project, email).first().catch(() => null)) : r.write; if (seen[k]) okd.push(x); }
          if (okd.length !== list.length) return err(403, "Your role can't delete some of these files.");
          list = okd;
        }
        await env.DB.batch(list.flatMap((x: string) => [env.DB.prepare("delete from chunks where scope = ? and path = ?").bind(scope, x), env.DB.prepare("delete from files where scope = ? and path = ?").bind(scope, x)]));
        await mediaDrop(env, scope, list);
        return json({ ok: true, n: list.length });
      }
      // ---- Other Cloudflare accounts, managed from any device (Settings → Sites and hosting accounts). Tokens go in as
      // Worker secrets (CFX_<account>) through the main token kept here and are never read back; only names and ids.
      if (p.startsWith("/cfx")) {
        if (!scope.startsWith("studio:")) return err(400, "Only for the Studio's own scope.");
        if (role !== "owner" && role !== "partner" && !(await can("hostings"))) return err(403, "Your role can't change the Studio's hosting accounts. Ask an Administrator (Role Management).");
        const keepSecret = async (name: string, text: string | null) => {
          if (!env.CF_TOKEN || !env.CF_ACCOUNT) return err(409, "Turn on Publish from any device first (Settings), so the database can keep tokens itself.");
          const base = `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT}/workers/scripts/${CFDB_WORKER_NAME}/secrets`;
          const r = text == null
            ? await fetch(base + "/" + name, { method: "DELETE", headers: { Authorization: "Bearer " + env.CF_TOKEN } })
            : await fetch(base, { method: "PUT", headers: { Authorization: "Bearer " + env.CF_TOKEN, "Content-Type": "application/json" }, body: JSON.stringify({ name, text, type: "secret_text" }) });
          if (!r.ok && !(text == null && r.status === 404)) return err(502, "Cloudflare didn't keep it: " + (((await r.json().catch(() => null)) as any)?.errors?.[0]?.message || r.status));
          return null;
        };
        if (p === "/cfx" && req.method === "GET") return json({ main: env.CF_TOKEN && env.CF_ACCOUNT ? env.CF_ACCOUNT : null, accounts: otherAccounts(env),
          // Sites every device can publish: "<worker>" on the main account, "<account>/<worker>" on another.
          workers: (((await env.DB.prepare("select worker from workers where scope = ? limit 500").bind(scope).all()).results || []) as any[]).map((r) => String(r.worker).split("@")[0]) });
        if (p === "/cfx/put" && req.method === "POST") {
          const b = (await req.json()) as any, token = String(b.token || "").trim();
          if (!/^[\w-]{20,200}$/.test(token)) return err(400, "Paste the account's Cloudflare API token.");
          const r = await fetch("https://api.cloudflare.com/client/v4/accounts?per_page=50", { headers: { Authorization: "Bearer " + token } });
          const list = ((await r.json().catch(() => null)) as any)?.result || [];
          if (!r.ok || !list.length) return err(400, "Cloudflare didn't accept that token, or it can't see any account. Create it while signed in to that account.");
          const kept: { id: string; name: string }[] = [];
          for (const a of list) {
            if (!/^[\w-]{1,64}$/.test(String(a.id)) || a.id === env.CF_ACCOUNT) continue;
            const bad = await keepSecret("CFX_" + String(a.id).replace(/-/g, "_"), JSON.stringify({ t: token, n: String(a.name || "").slice(0, 80) }));
            if (bad) return bad;
            kept.push({ id: a.id, name: String(a.name || "") });
          }
          if (!kept.length) return err(400, "That token is for the Studio's own Cloudflare account, which is already used.");
          return json({ ok: true, accounts: kept });
        }
        if (p === "/cfx/delete" && req.method === "POST") {
          const a = String(((await req.json()) as any).account || "");
          if (!/^[\w-]{1,64}$/.test(a)) return err(400, "Which account?");
          return (await keepSecret("CFX_" + a.replace(/-/g, "_"), null)) || json({ ok: true });
        }
        if (p === "/cfx/site" && req.method === "POST") {
          // Lets the Studio's owners publish this site's Worker on that account from any device.
          const b = (await req.json()) as any, a = String(b.account || ""), w = String(b.worker || "");
          if (!/^[\w-]{1,64}$/.test(a) || !/^[a-z0-9][a-z0-9-]{0,62}$/.test(w)) return err(400, "Which site?");
          const main = a === env.CF_ACCOUNT;
          if (!main && !otherToken(env, a)) return err(409, "That Cloudflare account isn't kept here yet: add it first.");
          await env.DB.prepare("insert into workers (worker, scope) values (?, ?) on conflict (worker) do update set scope = excluded.scope").bind(main ? w : a + "/" + w + "@" + scope, scope).run();
          // Its content in this database too: the site's own owners can publish it (and the Studio publishes it as the site).
          const site = String(b.site || "");
          if (/^[a-z0-9][a-z0-9-]{0,62}$/.test(site)) await env.DB.prepare("insert into workers (worker, scope) values (?, ?) on conflict (worker) do update set scope = excluded.scope").bind(main ? w : a + "/" + w + "@site:" + site, "site:" + site).run();
          return json({ ok: true });
        }
        if (p === "/cfx/db" && req.method === "POST") {
          const bd = (await req.json()) as any;
          if (bd?.op === "an" && bd.sub !== "ignore-get" && !admin) return err(403, "Only an Administrator can change this.");
          return cfxDbCall(env, { ...bd, _me: ipOf(req), _studio: inStudio && admin ? scope.slice(7) : "" });
        }
        if (p === "/cfx/import" && req.method === "POST") {
          // Copies a site from the Studio's database on another Cloudflare account into this one, with that account's
          // kept token and Cloudflare's D1 API: no sign-in to the old database needed, from any device. Step by step
          // (the Studio calls it once to start, then once per file), so each call stays small.
          const b = (await req.json()) as any, a = String(b.account || ""), site = String(b.site || ""), step = String(b.step || "start");
          if (!/^[\w-]{1,64}$/.test(a) || !/^[a-z0-9][a-z0-9-]{0,62}$/.test(site)) return err(400, "Which site?");
          const tok = otherToken(env, a); if (!tok) return err(409, "That Cloudflare account isn't kept here yet: add it first (Settings → Sites and hosting accounts).");
          const cfa = async (path: string, init: any = {}) => {
            const r = await fetch("https://api.cloudflare.com/client/v4/accounts/" + a + path, { ...init, headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" } });
            const j: any = await r.json().catch(() => null);
            if (!r.ok || !j?.success) throw new Error(j?.errors?.[0]?.message || "Cloudflare answered " + r.status);
            return j.result;
          };
          const q = remoteQ(cfa, site);
          const bytesOf = (v: any): Uint8Array => Array.isArray(v) ? new Uint8Array(v) : typeof v === "string" ? Uint8Array.from(atob(v), (c) => c.charCodeAt(0)) : v && Array.isArray(v.data) ? new Uint8Array(v.data) : new Uint8Array(0);
          const S2 = "site:" + site;
          try {
            if (step === "start") {
              const list = (await cfa(`/d1/database?name=${encodeURIComponent(CFDB_WORKER_NAME)}`)) || [];
              const dbId = String(list.find((d: any) => d.name === CFDB_WORKER_NAME)?.uuid || "");
              if (!dbId) return err(404, "No Studio database on that Cloudflare account.");
              const files = await q(dbId, "select path, sha, size, parts, type, updated_at from files where scope = ? order by path", [S2]);
              if (!files.some((f) => f.path === "content.json")) return err(404, `The site ${site} has no content in that database.`);
              // Editors (with their roles) and enquiries, in this first call.
              const mem = await q(dbId, "select email, role from members where scope = ?", [S2]);
              for (const m of mem) if (emailOk(String(m.email || ""))) await env.DB.prepare("insert into members (scope, email, role) values (?, ?, ?) on conflict (scope, email) do nothing").bind(S2, String(m.email).toLowerCase(), ["owner", "member", "partner"].includes(m.role) ? m.role : "member").run();
              let enquiries = 0;
              if (!(await env.DB.prepare("select 1 from enquiries where site = ? limit 1").bind(site).first())) {
                const rows = await q(dbId, "select data, page, status, created_at from enquiries where site = ? order by created_at limit 1000", [site]);
                for (const r of rows) await env.DB.prepare("insert into enquiries (site, data, page, status, created_at) values (?, ?, ?, ?, ?)").bind(site, String(r.data || "{}"), String(r.page || ""), String(r.status || "new"), String(r.created_at || new Date().toISOString())).run();
                enquiries = rows.length;
              }
              return json({ db: dbId, files: files.map((f) => f.path), editors: mem.length, enquiries });
            }
            if (step === "file") {
              const dbId = String(b.db || ""), path = String(b.path || "");
              if (!/^[\w-]{1,64}$/.test(dbId) || !pathOk(path)) return err(400, "Which file?");
              const f = (await q(dbId, "select sha, size, parts, type, updated_at from files where scope = ? and path = ?", [S2, path]))[0];
              if (!f) return json({ ok: false, missing: path });
              if (+f.parts === 0) {
                // In that account's media bucket: read from there, and kept here the way this account keeps media.
                const bucket = await acctMedia(cfa, a), r = bucket ? await r2Obj(a, tok, bucket, mediaKey(S2, path)).catch(() => null) : null;
                if (!r || !r.ok) return json({ ok: false, missing: path });
                await writeFile(env, S2, path, new Uint8Array(await r.arrayBuffer()), String(f.sha || "") || undefined);
                return json({ ok: true });
              }
              const chunks = await q(dbId, "select n, data from chunks where scope = ? and path = ? order by n", [S2, path]);
              await env.DB.batch([
                env.DB.prepare("delete from chunks where scope = ? and path = ?").bind(S2, path),
                env.DB.prepare("insert into files (scope, path, sha, size, parts, type, updated_at) values (?, ?, ?, ?, ?, ?, ?) on conflict (scope, path) do update set sha = excluded.sha, size = excluded.size, parts = excluded.parts, type = excluded.type, updated_at = excluded.updated_at").bind(S2, path, String(f.sha), Number(f.size) || 0, chunks.length || 1, String(f.type || ""), String(f.updated_at || new Date().toISOString())),
                ...chunks.map((c) => env.DB.prepare("insert into chunks (scope, path, n, data) values (?, ?, ?, ?)").bind(S2, path, Number(c.n) || 0, bytesOf(c.data))),
              ]);
              return json({ ok: true });
            }
          } catch (e: any) { return err(502, "Couldn't read the other account's database: " + (e?.message || e)); }
          return err(400, "Unknown step.");
        }
        return err(404, "Not found.");
      }
      // ---- Connect once, use on every device: the Studio's own Cloudflare work (new sites, the database, domains,
      // updates) made with the tokens kept here, for the Studio's OWNERS only, signed in by email code. Limited to
      // Workers, D1 and zones (domains and DNS): no tokens, members, billing or OAuth clients. A site's own owners
      // never reach this; they keep to /cf below.
      if (p === "/cfa/accounts" || p === "/cfa") {
        if (!scope.startsWith("studio:")) return err(400, "Only for the Studio's own scope.");
        if (role !== "owner" && !(await can("hostings"))) return err(403, "Your role can't use the Studio's Cloudflare accounts. Ask an Administrator (Role Management).");
        const tokenFor = (a: string) => otherToken(env, a) || (a && a === env.CF_ACCOUNT ? env.CF_TOKEN || "" : "");
        if (p === "/cfa/accounts" && req.method === "GET") {
          // The accounts a token is kept for, with their names as Cloudflare gives them (the main one first).
          const ids = [...(env.CF_TOKEN && env.CF_ACCOUNT ? [env.CF_ACCOUNT] : []), ...otherAccounts(env).map((x) => x.id)];
          const out: { id: string; name: string }[] = [];
          for (const id of ids) {
            if (out.some((x) => x.id === id)) continue;
            let name = otherAccounts(env).find((x) => x.id === id)?.name || "";
            if (!name) { try { const r = await fetch("https://api.cloudflare.com/client/v4/accounts/" + id, { headers: { Authorization: "Bearer " + tokenFor(id) } }); name = String((((await r.json().catch(() => null)) as any)?.result?.name) || ""); } catch { /* shown by its id */ } }
            out.push({ id, name: (name || "Cloudflare account " + id.slice(0, 6)).slice(0, 80) });
          }
          return json({ accounts: out, main: env.CF_TOKEN && env.CF_ACCOUNT ? env.CF_ACCOUNT : null });
        }
        if (p === "/cfa" && req.method === "POST") {
          const q = (await req.json()) as any, method = String(q.method || "GET").toUpperCase(), path = String(q.path || "");
          if (!/^\/[\w\-./?=&%:,]*$/.test(path) || path.includes("..") || !["GET", "POST", "PUT", "PATCH", "DELETE"].includes(method)) return err(400, "Not a Cloudflare call the Studio makes.");
          // The account's R2 buckets may be listed (nothing else about R2): how the Studio finds a "site-media" bucket to
          // connect to that account's database Worker.
          const r2List = method === "GET" ? /^\/accounts\/([\w-]{1,64})\/r2\/buckets(\?[\w=&]*)?$/.exec(path) : null;
          const inAcc = r2List || /^\/accounts\/([\w-]{1,64})\/(workers|d1)\//.exec(path), zone = /^\/zones(\/|\?|$)/.test(path);
          if (!inAcc && !zone) return err(403, "The database only passes on calls about Workers, D1 and domains.");
          const A = inAcc ? inAcc[1] : /^[\w-]{1,64}$/.test(String(q.acct || "")) ? String(q.acct) : env.CF_ACCOUNT || "";
          const tok = tokenFor(A);
          if (!tok) return err(501, "The database keeps no Cloudflare token for the account " + (A ? A.slice(0, 8) + "…" : "(none named)") + ". Paste that account's token once on a device (Settings → Hostings → Cloudflare connection → Paste a token instead) and press Turn on under Publish from any device.");
          // Uploading a site's files carries its own short upload token, as Cloudflare asks.
          const jwt = /^\/accounts\/[\w-]+\/workers\/assets\/upload/.test(path) && /^[\w.~+/=-]{8,4096}$/.test(String(q.jwt || "")) ? String(q.jwt) : "";
          const body = q.body64 ? Uint8Array.from(atob(String(q.body64)), (c) => c.charCodeAt(0)) : q.body != null ? String(q.body) : undefined;
          const r = await fetch("https://api.cloudflare.com/client/v4" + path, { method, headers: { Authorization: "Bearer " + (jwt || tok), ...(q.contentType ? { "Content-Type": String(q.contentType) } : {}) }, body: method === "GET" ? undefined : body });
          return json({ status: r.status, body: await r.text() });
        }
        return err(404, "Not found.");
      }
      // ---- publish from any device: the calls a site's (or Studio's) pages need, made with the token kept here.
      // Only Workers registered to this scope (the `workers` table, written by the Studio with the token), only by
      // its owners and partners, and only with no bindings but its own files, so nobody gets more than the pages.
      if (p === "/cf" && req.method === "POST") {
        if (!(await can("publishCf"))) return err(403, "Your role can't publish to Cloudflare. Ask an Administrator (Role Management).");
        const q = (await req.json()) as any, method = String(q.method || "GET").toUpperCase(), path = String(q.path || "");
        // Which account: the main one (CF_TOKEN) or another account kept here (CFX_<account id>), from the call's path.
        const A = (/^\/accounts\/([\w-]+)\//.exec(path) || [])[1] || env.CF_ACCOUNT || "";
        const tokenOf = otherToken(env, A) || (A === env.CF_ACCOUNT ? env.CF_TOKEN : "");
        if (!tokenOf) return err(501, "This database can't publish there: no Cloudflare token for that account is kept here.");
        const main = A === env.CF_ACCOUNT;
        const ACC = "/accounts/" + A + "/workers";
        let worker = "", useJwt = false, m: RegExpMatchArray | null;
        if (method === "GET" && path === ACC + "/subdomain") { /* the account's workers.dev name */ }
        else if (method === "POST" && path === ACC + "/assets/upload?base64=true") useJwt = true;
        else if ((m = path.match(/^\/accounts\/([\w-]+)\/workers\/scripts\/([a-z0-9][a-z0-9-]{0,62})(\/settings|\/assets-upload-session|\/subdomain|\?force=true)?$/)) && m[1] === A
          && ((method === "GET" && m[3] === "/settings") || (method === "POST" && (m[3] === "/assets-upload-session" || m[3] === "/subdomain")) || (method === "PUT" && !m[3]) || (method === "DELETE" && m[3] === "?force=true"))) worker = m[2];
        else return err(403, "Not something publishing needs.");
        // Registered here (this site's database or this Worker's main one); or a self-edit site the Studio built on this account:
        // its own database is bound to this Worker as that site's, and its Worker has the site's own name.
        const wkey = main ? worker : A + "/" + worker + "@" + scope, R = (env as any).RAW;
        const ownSite = scope.startsWith("site:") && worker === scope.slice(5) && !!R && env.DB !== R;
        const reg = async (db: any) => !!db && !!(await db.prepare("select 1 from workers where worker = ? and scope = ?").bind(wkey, scope).first().catch(() => null));
        // Or, from the Studio, a Worker registered to a site whose Administrator this person is (a self-edit DIY site: its
        // Worker is registered to the site, and the Studio's owners are among the site's people). They could already
        // publish it as the site, so the Studio lets them too, with no one-time publish from a device that has the token.
        const viaSite = async (db: any) => {
          if (!db || !inStudio || !worker) return false;
          const rows = ((await (main ? db.prepare("select scope from workers where worker = ? and scope like 'site:%'").bind(worker) : db.prepare("select scope from workers where scope like 'site:%' and worker = ? || scope").bind(A + "/" + worker + "@")).all().catch(() => ({ results: [] }))).results || []) as any[];
          for (const r of rows) { const s = String(r.scope || ""); if (isAdminRole(String((await roleOf(env, s, email)) || "")) || (await studioOwnsSite(env, email, s.slice(5)))) return true; }
          return false;
        };
        if (worker && !ownSite && !(await reg(env.DB)) && !(R && R !== env.DB && (await reg(R))) && !(await viaSite(env.DB)) && !(R && R !== env.DB && (await viaSite(R)))) return err(403, `The Worker ${worker} isn't registered to ${scope}. Publish once from a device with the Cloudflare token.`);
        const body = q.body64 ? Uint8Array.from(atob(String(q.body64)), (c) => c.charCodeAt(0)) : q.body != null ? String(q.body) : undefined;
        if (method === "PUT") {
          const text = typeof body === "string" ? body : new TextDecoder().decode(body);
          const mm = /name="metadata"[^\r\n]*\r\n(?:[^\r\n]+\r\n)*\r\n(\{[\s\S]*?\})\r\n--/.exec(text);
          let meta: any = null; try { meta = mm ? JSON.parse(mm[1]) : null; } catch { meta = null; }
          if (!meta || !Array.isArray(meta.bindings) || meta.bindings.some((x: any) => x?.type !== "assets") || meta.keep_bindings) return err(403, "A site's Worker can only be given its own files.");
        }
        if (useJwt && !/^[\w.~+/=-]{8,4096}$/.test(String(q.jwt || ""))) return err(400, "Missing upload token.");
        const r = await fetch("https://api.cloudflare.com/client/v4" + path, { method, headers: { Authorization: "Bearer " + (useJwt ? q.jwt : tokenOf), ...(q.contentType ? { "Content-Type": String(q.contentType) } : {}) }, body: method === "GET" ? undefined : body });
        return json({ status: r.status, body: await r.text() });
      }
      // ---- Email sign-in for a GitHub Pages site's admin page: the Studio links the site to its repository and names who may sign in.
      // After this the site's people sign in here with an emailed code and save through /gh (the kept token), with no GitHub token on their devices.
      // ---- A GitHub repository the Studio just published: kept on the list its people may publish to with the kept token
      // (what Hostings → Publish from any device → Update GitHub sites does), and checked with GitHub there and then.
      if (p === "/gh/register" && req.method === "POST") {
        if (!inStudio || !admin) return err(403, "Only an Administrator can add a repository for publishing from any device.");
        if (!env.GH_TOKEN) return err(501, "This database keeps no GitHub token.");
        const b = (await req.json().catch(() => ({}))) as any, repo = String(b.repo || "").toLowerCase();
        if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return err(400, "Which repository?");
        const other: any = await env.DB.prepare("select scope from repos where repo = ?").bind(repo).first();
        if (other && other.scope !== scope) return err(403, "This repository is kept for another Studio.");
        await env.DB.prepare("insert into repos (repo, scope) values (?, ?) on conflict (repo) do update set scope = excluded.scope").bind(repo, scope).run();
        const r = await fetch("https://api.github.com/repos/" + repo, { headers: { Authorization: "Bearer " + env.GH_TOKEN, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "site-studio-db" } }).catch(() => null);
        return json({ ok: true, github: r ? r.status : 0 });
      }
      // ---- Who signs in to a GitHub Pages site's admin page (shown when publishing it again).
      if (p === "/site/people" && req.method === "GET") {
        if (!inStudio) return err(403, "Not a Studio.");
        const site = u.searchParams.get("site") || "";
        if (!/^[\w-]{3,80}$/.test(site)) return err(400, "Which site?");
        const had: any = await env.DB.prepare("select studio, repo from site_repos where site = ?").bind(site).first();
        if (!had || had.studio !== scope.slice(7)) return json({ linked: false, people: [] });
        const rows: any[] = (await env.DB.prepare("select email, role from members where scope = ? order by role = 'owner' desc, email").bind("site:" + site).all()).results || [];
        return json({ linked: true, repo: had.repo, people: rows.map((x) => ({ email: x.email, role: x.role })) });
      }
      if (p === "/site/link" && req.method === "POST") {
        if (!inStudio || !(await can("publishGh"))) return err(403, "Your role can't publish to GitHub. Ask an Administrator (Role Management).");
        if (!env.GH_TOKEN) return err(501, "This database keeps no GitHub token, so it can't save for the site's people. Turn on Publish from any device (Settings → Hostings).");
        const b = (await req.json().catch(() => ({}))) as any, site = String(b.site || ""), repo = String(b.repo || "").toLowerCase();
        if (!/^[\w-]{3,80}$/.test(site) || !/^[\w.-]+\/[\w.-]+$/.test(repo)) return err(400, "Which site and repository?");
        const studio = scope.slice(7), had: any = await env.DB.prepare("select studio from site_repos where site = ?").bind(site).first();
        if (had && had.studio !== studio) return err(403, "This site is linked to another Studio.");
        // The site must be this Studio's to link: one of its repositories, or a site nobody has people in yet.
        const registered = !!(await env.DB.prepare("select 1 from repos where repo = ? and scope = ?").bind(repo, scope).first());
        // Someone who isn't an Administrator links only repositories this Studio already publishes: the kept token may reach others.
        if (!admin && !registered) return err(403, "Only an Administrator can set up email sign-in for a repository this Studio hasn't published through its database yet.");
        const mine = !!had || registered || !(await env.DB.prepare("select 1 from members where scope = ? limit 1").bind("site:" + site).first());
        if (!mine) return err(403, "This site already has its own people. An Administrator of the site can link it.");
        await env.DB.prepare("insert into site_repos (site, repo, studio, at) values (?, ?, ?, ?) on conflict (site) do update set repo = excluded.repo, at = excluded.at").bind(site, repo, studio, new Date().toISOString()).run();
        const mails = [...new Set([email, ...(Array.isArray(b.emails) ? b.emails : [])].map((x: any) => String(x || "").trim().toLowerCase()).filter(emailOk))].slice(0, 20);
        for (const m of mails) await env.DB.prepare("insert into members (scope, email, role) values (?, ?, 'owner') on conflict (scope, email) do nothing").bind("site:" + site, m).run();
        return json({ ok: true, people: mails });
      }
      // ---- GitHub Pages sites from any device: calls on repositories registered to this scope, with the kept token.
      if (p === "/gh" && req.method === "POST") {
        if (!env.GH_TOKEN) return err(501, "This database can't reach GitHub: no GitHub token is kept here.");
        // A site's own people (its GitHub Pages admin page, signed in by email) change that site's repository; a Studio's people publish its sites.
        const forSite = scope.startsWith("site:");
        if (forSite ? !(await can("edit")) : !(await can("publishGh"))) return err(403, forSite ? "Your role can't change this site. Ask its Administrator (Role Management)." : "Your role can't publish to GitHub. Ask an Administrator (Role Management).");
        const q = (await req.json()) as any, repo = String(q.repo || "").toLowerCase(), path = String(q.path || ""), method = String(q.method || "GET").toUpperCase();
        if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || (path && !/^\/[\w\-./%?=&,~]*$/.test(path)) || path.includes("..") || !["GET", "PUT", "POST", "PATCH", "DELETE"].includes(method)) return err(400, "Not a GitHub call publishing needs.");
        if (forSite) { if (!(await env.DB.prepare("select 1 from site_repos where site = ? and repo = ?").bind(scope.slice(5), repo).first().catch(() => null))) return err(403, "This site's repository isn't linked to its email sign-in. Publish the site again from the Studio."); }
        else if (!(await env.DB.prepare("select 1 from repos where repo = ? and scope = ?").bind(repo, scope).first())) return err(403, `The repository ${repo} isn't registered to ${scope}. Turn on Publish from any device again from a Studio that has the GitHub token.`);
        const r = await fetch("https://api.github.com/repos/" + repo + path, { method, headers: { Authorization: "Bearer " + env.GH_TOKEN, Accept: q.raw ? "application/vnd.github.raw+json" : "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "site-studio-db", ...(q.body != null ? { "Content-Type": "application/json" } : {}) }, body: method === "GET" ? undefined : q.body != null ? String(q.body) : undefined });
        const bytes = new Uint8Array(await r.arrayBuffer());
        let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return json({ status: r.status, b64: btoa(bin), type: r.headers.get("content-type") || "" });
      }
      if (p === "/m") { const hid = await hiddenFrom(env, scope, email); return json((((await env.DB.prepare("select email, role, added_at from members where scope = ? order by email").bind(scope).all()).results || []) as any[]).filter((m) => !hid.hide.has(String(m.email))).map((m) => (hid.all.has(String(m.email)) ? { ...m, studio: true } : m))); }
      // A site's provider access can't be changed, renamed or removed by the site's own people.
      const PROVIDER = "That address already has access to this website as its provider, and can't be changed here.";
      const provider = async (e: string) => p.startsWith("/m/") && scope.startsWith("site:") && (await hiddenFrom(env, scope, email)).hide.has(e);
      if (p === "/m/add" && req.method === "POST") {
        if (role !== "owner" && role !== "partner" && !rolesMgr) return err(403, "Only an Administrator can add people or change their role.");
        const b = (await req.json()) as any; const e = String(b.email || "").trim().toLowerCase();
        if (await provider(e)) return err(403, PROVIDER);
        if (!admin) { const was: any = await env.DB.prepare("select role from members where scope = ? and email = ?").bind(scope, e).first(); if (isAdminRole(String(b.role || "")) || isAdminRole(String(was?.role || ""))) return err(403, "Only an Administrator can make or change Administrators."); if (e === email) return err(403, "Only an Administrator can change your own role."); }
        // A role the Administrators added counts only while it exists in this Studio or site.
        const r = [...ROLE_IDS, "partner"].includes(b.role) || (isCustomRole(b.role) && (await env.DB.prepare("select 1 x from role_mgmt where scope = ? and role = ?").bind(scope, String(b.role)).first())) ? String(b.role) : "member";
        // The last Administrator can't be made something else: nobody could manage roles any more.
        if (r !== "owner" && (await roleOf(env, scope, e)) === "owner" && ((await env.DB.prepare("select count(*) n from members where scope = ? and role = 'owner'").bind(scope).first()) as any)?.n <= 1) return err(400, "This is the only Administrator. Make someone else an Administrator first.");
        if (!emailOk(e)) return err(400, "Enter a valid email.");
        await env.DB.prepare("insert into members (scope, email, role) values (?, ?, ?) on conflict (scope, email) do update set role = excluded.role").bind(scope, e, r).run();
        return json({ ok: true });
      }
      // A person's name (Role Management): an Administrator (or a role allowed Role Management) sets anyone's; everyone may set their own.
      if (p === "/m/name" && req.method === "POST") {
        const b = (await req.json().catch(() => ({}))) as any, e = String(b.email || "").trim().toLowerCase(), nm = String(b.name || "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
        if (e !== email && role !== "owner" && role !== "partner" && !rolesMgr) return err(403, "Only an Administrator can change other people's names.");
        if (await provider(e)) return err(403, PROVIDER);
        if (!(await upgradedTo(env, "members.name"))) return err(409, "Names need the database updated once: Settings → Hostings → Update the database.");
        const r = await env.DB.prepare("update members set name = ? where scope = ? and email = ?").bind(nm, scope, e).run();
        if (!r.meta?.changes) return err(404, "That person isn't in this list any more.");
        return json({ ok: true, name: nm });
      }
      if (p === "/m/remove" && req.method === "POST") {
        if (role !== "owner" && role !== "partner" && !rolesMgr) return err(403, "Only an Administrator can remove people.");
        const b = (await req.json()) as any;
        if (await provider(String(b.email || "").toLowerCase())) return err(403, PROVIDER);
        if (!admin) { const was: any = await env.DB.prepare("select role from members where scope = ? and email = ?").bind(scope, String(b.email || "").toLowerCase()).first(); if (isAdminRole(String(was?.role || ""))) return err(403, "Only an Administrator can remove an Administrator."); }
        await env.DB.prepare("delete from members where scope = ? and email = ?").bind(scope, String(b.email || "").toLowerCase()).run();
        await env.DB.prepare("delete from studio_access where scope = ? and email = ?").bind(scope, String(b.email || "").toLowerCase()).run().catch(() => {});
        return json({ ok: true });
      }
      // ---- client approval, the Studio's side (members of the Studio): share, list, reply, close
      // ---- Preview links (the Studio's side): read, keep up to date on save, turn on or off, replace.
      // ---- A site's own database (the Studio, as the site's Administrator): its state, switching to it, moving its rows in.
      if ((p === "/sdb" || p.startsWith("/sdb/")) && p !== "/sdb/purge") {
        if (!scope.startsWith("site:")) return err(400, "A site's own database is set per site.");
        if (role !== "owner") return err(403, "Only the site's Administrators can change where its data is kept.");
        return siteDbAdmin(env, scope.slice(5), p, req);
      }
      // ---- A DIY "Self edit" site's own domain, from its admin page (its Administrators).
      if (p === "/dqd" || p.startsWith("/dqd/")) {
        if (!scope.startsWith("site:")) return err(400, "Domains are a site's.");
        if (role !== "owner") return err(403, "Only the site's Administrator can connect a domain.");
        return diyDomain(env, scope.slice(5), p, req);
      }
      if (p.startsWith("/pv/")) {
        if (!scope.startsWith("studio:")) return err(400, "Preview links belong to a Studio.");
        await ensure(env);
        const b = req.method === "POST" ? ((await req.json().catch(() => ({}))) as any) : {};
        const project = String(b.project || u.searchParams.get("project") || "");
        if (!/^[\w-]{1,80}$/.test(project)) return err(400, "Which project?");
        const cur: any = await env.DB.prepare("select token, live, updated_at from previews where scope = ? and project = ?").bind(scope, project).first();
        const show = (r: any) => json(r ? { token: r.token, on: !!r.live, updated_at: r.updated_at } : null);
        if (p === "/pv/get") return show(cur);
        if (req.method !== "POST") return err(405, "Use POST.");
        if (role === "viewer") return err(403, "Viewers can't change preview links.");
        const newTok = () => [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, "0")).join("");
        const now = new Date().toISOString();
        if (p === "/pv/save") {
          // The draft as just saved. Makes the link when there is none (on unless said), else keeps it as it is (on or off).
          const content = JSON.stringify(b.content || {}); if (content.length > 1_800_000) return err(413, "This project's content is too large for a preview link.");
          const name = oneLine(String(b.name || "Project")).slice(0, 120), template = String(b.template || "").slice(0, 40);
          if (cur) await env.DB.prepare("update previews set content = ?, name = ?, template = ?, updated_at = ? where token = ?").bind(content, name, template, now, cur.token).run();
          else await env.DB.prepare("insert into previews (token, scope, project, name, template, content, live, created_by, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(newTok(), scope, project, name, template, content, b.on === false ? 0 : 1, email, now).run();
          return show(await env.DB.prepare("select token, live, updated_at from previews where scope = ? and project = ?").bind(scope, project).first());
        }
        if (!cur) return err(404, "This project has no preview link yet.");
        if (p === "/pv/toggle") { await env.DB.prepare("update previews set live = ? where token = ?").bind(b.on ? 1 : 0, cur.token).run(); return show({ ...cur, live: b.on ? 1 : 0 }); }
        if (p === "/pv/renew") { const t = newTok(); await env.DB.prepare("update previews set token = ? where token = ?").bind(t, cur.token).run(); return show({ ...cur, token: t }); }
        if (p === "/pv/delete") { await env.DB.prepare("delete from previews where token = ?").bind(cur.token).run(); return json(null); }
        return err(404, "Not found.");
      }
      if (p.startsWith("/rv/")) {
        if (!scope.startsWith("studio:")) return err(400, "Sharing for approval belongs to a Studio.");
        const b = req.method === "POST" ? ((await req.json().catch(() => ({}))) as any) : {};
        const project = String(b.project || u.searchParams.get("project") || "");
        if (p === "/rv/new" && req.method === "POST") {
          if (role === "viewer") return err(403, "Viewers can't share for approval.");
          if (!/^[\w-]{1,80}$/.test(project)) return err(400, "Which project?");
          const content = JSON.stringify(b.content || {}); if (content.length > 1_800_000) return err(413, "This project's content is too large to share this way.");
          const token = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, "0")).join("");
          await env.DB.prepare("insert into approvals (token, scope, project, name, template, content, note, created_by, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)")
            .bind(token, scope, project, oneLine(String(b.name || "Project")).slice(0, 120), String(b.template || "").slice(0, 40), content, String(b.note || "").trim().slice(0, 2000), email, new Date().toISOString()).run();
          return json({ token });
        }
        if (p === "/rv/list") {
          const rows = ((await env.DB.prepare("select token, name, note, status, decided_by, decided_at, created_by, created_at from approvals where scope = ? and project = ? order by created_at desc limit 20").bind(scope, project).all()).results || []) as any[];
          for (const r of rows) r.notes = (await env.DB.prepare("select id, who, body, page, kind, created_at from approval_notes where token = ? order by id limit 300").bind(r.token).all()).results || [];
          return json(rows);
        }
        // What the client last said about each project (its newest link that is still open), for the project cards.
        if (p === "/rv/summary") {
          const rows = ((await env.DB.prepare("select token, project, status, decided_by, decided_at, created_at from approvals where scope = ? and status != 'closed' order by created_at desc limit 400").bind(scope).all()).results || []) as any[];
          const summary: Record<string, any> = {}, byTok: Record<string, any> = {};
          for (const r of rows) if (!summary[r.project]) { summary[r.project] = byTok[r.token] = { token: r.token, status: r.status, decided_by: r.decided_by || "", decided_at: r.decided_at || null, created_at: r.created_at, comments: 0, waiting: false }; }
          const toks = Object.keys(byTok);
          for (let i = 0; i < toks.length; i += 40) {
            const part = toks.slice(i, i + 40);
            const notes = ((await env.DB.prepare(`select token, who, body, kind, created_at from approval_notes where token in (${part.map(() => "?").join(",")}) order by id`).bind(...part).all()).results || []) as any[];
            for (const n of notes) { const s = byTok[n.token]; if (!s) continue; s.waiting = n.kind === "comment"; if (n.kind !== "reply") { s.comments++; s.last = { who: n.who, body: String(n.body || "").slice(0, 240), kind: n.kind, created_at: n.created_at }; } }
          }
          return json({ summary });
        }
        const tok = String(b.token || ""), own: any = await env.DB.prepare("select token from approvals where token = ? and scope = ?").bind(tok, scope).first();
        if (!own) return err(404, "That review link isn't in this Studio.");
        if (p === "/rv/reply" && req.method === "POST") {
          const body = String(b.body || "").trim().slice(0, 2000); if (!body) return err(400, "Write your reply.");
          await env.DB.prepare("insert into approval_notes (token, who, body, page, kind, created_at) values (?, ?, ?, '', 'reply', ?)").bind(tok, oneLine(String(b.who || email)).slice(0, 80), body, new Date().toISOString()).run();
          return json({ ok: true });
        }
        if (p === "/rv/close" && req.method === "POST") { await env.DB.prepare("update approvals set status = 'closed', content = '{}' where token = ?").bind(tok).run(); return json({ ok: true }); }
        if (p === "/rv/delete" && req.method === "POST") { await env.DB.batch([env.DB.prepare("delete from approval_notes where token = ?").bind(tok), env.DB.prepare("delete from approvals where token = ?").bind(tok)]); return json({ ok: true }); }
        return err(404, "Not found.");
      }
      // ---- The client area, from the business's side: who has shared anything, and one customer's items
      if (p === "/c/docs" && req.method === "POST") {
        const b = (await req.json()) as any, site = scope.replace(/^site:/, "");
        if (b.op === "who") {
          const rows = (((await env.DB.prepare("select d.ckey, count(*) n, max(d.at) last, (select name from customers c where c.site = d.site and c.ckey = d.ckey) name from client_docs d where d.site = ? group by d.ckey order by last desc limit 500").bind(site).all()).results || []) as any[]);
          return json({ ok: true, rows });
        }
        const ckey = String(b.key || "").trim().toLowerCase().slice(0, 120); if (!ckey) return err(400, "Choose a customer.");
        const mn: any = await env.DB.prepare("select name from members where scope = ? and email = ?").bind(scope, email).first().catch(() => null);
        return clientDocs(env, site, { who: "business", ckey, name: oneLine(String(mn?.name || "")).slice(0, 100) || "The team" }, b);
      }
      // ---- Customer data: everyone who ordered from this site, with their points
      if (p === "/c/list") {
        const site = scope.replace(/^site:/, ""), find = String(u.searchParams.get("q") || "").trim().toLowerCase().slice(0, 60), like = "%" + find.replace(/[%_]/g, "") + "%";
        const page = Math.max(0, Math.floor(+(u.searchParams.get("page") || 0))), per = Math.max(1, Math.min(5000, Math.floor(+(u.searchParams.get("per") || 20))));
        const where = find ? "site = ? and (lower(name) like ? or phone like ? or lower(email) like ? or ckey like ?)" : "site = ?", args = find ? [site, like, like, like, like] : [site];
        const tot: any = await env.DB.prepare(`select count(*) n, coalesce(sum(points), 0) pts, coalesce(sum(spent), 0) spent, coalesce(sum(orders), 0) orders from customers where ${where}`).bind(...args).first();
        const rows = (await env.DB.prepare(`select ckey, name, phone, email, verified, orders, spent, points, first_at, last_at from customers where ${where} order by last_at desc limit ? offset ?`).bind(...args, per, page * per).all()).results || [];
        return json({ rows, total: tot?.n || 0, points: tot?.pts || 0, spent: tot?.spent || 0, orders: tot?.orders || 0 });
      }
      if (p === "/c/points") {
        const site = scope.replace(/^site:/, ""), key = String(u.searchParams.get("key") || "");
        return json((await env.DB.prepare("select delta, why, order_no, at from points where site = ? and ckey = ? order by id desc limit 100").bind(site, key).all()).results || []);
      }
      // Orders saved before customer records were kept (or before this database knew them): counted in now, once each.
      // No points are given for them unless asked (`points`), and then by the site's rule of today.
      if (p === "/c/rebuild" && req.method === "POST") {
        const b = (await req.json().catch(() => ({}))) as any, site = scope.replace(/^site:/, ""), c = await siteContent(env, site).catch(() => null), L = loyOf(c);
        const cc = (await getSetting(env, "site:" + site, "wa").catch(() => null))?.cc || (await getSetting(env, "site:" + site, "sms").catch(() => null))?.cc;
        const rows = ((await env.DB.prepare("select data, created_at from enquiries where site = ? order by created_at asc limit 5000").bind(site).all()).results || []) as any[];
        const done = new Set((((await env.DB.prepare("select distinct order_no from points where site = ? and order_no <> ''").bind(site).all()).results || []) as any[]).map((r) => String(r.order_no)));
        let orders = 0; const who = new Set<string>(), st: any[] = [];
        for (const r of rows) {
          let d: any = null; try { d = JSON.parse(r.data); } catch { /* not an order */ }
          const no = String(d?.order_no || ""); if (!no || done.has(no)) continue;
          const key = waNum(d.phone, cc) || String(d.email || "").trim().toLowerCase().slice(0, 120); if (!key) continue;
          const n = rnum(d.total), spent = isNaN(n) ? 0 : n, earned = b.points && L.on && L.earn > 0 ? Math.floor((spent / 100) * L.earn) : 0, at = String(r.created_at || new Date().toISOString());
          st.push(env.DB.prepare("insert into customers (site, ckey, name, phone, email, verified, orders, spent, points, first_at, last_at) values (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?) on conflict (site, ckey) do update set name = case when name = '' then excluded.name else name end, phone = case when phone = '' then excluded.phone else phone end, email = case when email = '' then excluded.email else email end, verified = max(verified, excluded.verified), orders = orders + 1, spent = spent + excluded.spent, points = points + excluded.points, first_at = min(first_at, excluded.first_at), last_at = max(last_at, excluded.last_at)")
            .bind(site, key, oneLine(String(d.name || "")).slice(0, 100), String(d.phone || "").slice(0, 24), String(d.email || "").trim().slice(0, 120), d._phone ? 1 : 0, spent, earned, at, at));
          st.push(env.DB.prepare("insert into points (site, ckey, delta, why, order_no, at) values (?, ?, ?, ?, ?, ?)").bind(site, key, earned, earned ? "Earned on an earlier order" : "Earlier order counted in", no, at));
          done.add(no); who.add(key); orders++;
        }
        for (let i = 0; i < st.length; i += 80) await env.DB.batch(st.slice(i, i + 80));
        return json({ ok: true, orders, customers: who.size });
      }
      if ((p === "/c/adjust" || p === "/c/delete") && req.method === "POST") {
        const b = (await req.json()) as any, site = scope.replace(/^site:/, ""), key = String(b.key || "");
        const row: any = await env.DB.prepare("select points from customers where site = ? and ckey = ?").bind(site, key).first(); if (!row) return err(404, "That customer isn't here any more.");
        if (p === "/c/delete") { await env.DB.batch([env.DB.prepare("delete from points where site = ? and ckey = ?").bind(site, key), env.DB.prepare("delete from customers where site = ? and ckey = ?").bind(site, key)]); return json({ ok: true }); }
        const d = Math.round(+b.delta || 0); if (!d || Math.abs(d) > 1_000_000) return err(400, "How many points?");
        const next = Math.max(0, (+row.points || 0) + d), real = next - (+row.points || 0);
        await env.DB.batch([env.DB.prepare("update customers set points = ? where site = ? and ckey = ?").bind(next, site, key), env.DB.prepare("insert into points (site, ckey, delta, why, order_no, at) values (?, ?, ?, ?, '', ?)").bind(site, key, real, oneLine(String(b.why || "Changed by the owner")).slice(0, 120), new Date().toISOString())]);
        return json({ ok: true, points: next });
      }
      // ---- DIY Studio requests, for the Studio's members
      if (p === "/dq/drafts" || p === "/dq/draft-delete") {
        if (!scope.startsWith("studio:")) return err(400, "Unknown scope.");
        await ensure(env); const sid = scope.slice(7);
        if (p === "/dq/drafts") {
          const rows = (await env.DB.prepare("select id, email, name, kind, theme_id, theme_name, summary, answers, copy, logo, created_at, updated_at from design_drafts where studio = ? order by updated_at desc limit 200").bind(sid).all()).results || [];
          return json(rows.map((r: any) => ({ id: r.id, email: r.email, name: r.name, kind: r.kind, themeId: r.theme_id, themeName: r.theme_name, summary: r.summary, answers: JSON.parse(r.answers || "{}"), copy: JSON.parse(r.copy || "{}"), ...(r.logo ? { logo: r.logo } : {}), createdAt: r.created_at, updatedAt: r.updated_at })));
        }
        const b: any = await req.json().catch(() => ({}));
        await env.DB.prepare("delete from design_drafts where studio = ? and id = ?").bind(sid, String(b.id || "")).run(); return json({ ok: true });
      }
      if (p === "/dq/addresses" || p === "/dq/subproj" || p === "/dq/subzone" || p === "/dq/list" || p === "/dq/get" || p === "/dq/status" || p === "/dq/delete" || p === "/dq/link" || p === "/dq/track" || p === "/dq/sync" || p === "/dq/approve" || p === "/dq/note" || p === "/dq/paysync" || p === "/dq/briefs" || p === "/dq/bfile" || p === "/dq/markpaid" || p === "/dq/waive" || p === "/dq/decline") {
        if (!scope.startsWith("studio:")) return err(400, "Unknown scope.");
        await ensure(env); const sid = scope.slice(7);
        // Settings → DIY Studio → Website addresses (setting them up changes the Studio's Cloudflare domain: Administrators only).
        // Every DIY website's address now (its own domain, else name.picaffectz.com, else workers.dev), for the Studio's lists.
        if (p === "/dq/addresses") {
          const out: any[] = [], zoned = !!(await subZone(env, sid));
          const haveSub = new Set(((((await env.DB.prepare("select num from subdomains where studio = ?").bind(sid).all().catch(() => ({ results: [] }))).results || []) as any[]).map((x) => +x.num)));
          for (const r of (((await env.DB.prepare("select num, data from diy_track where studio = ?").bind(sid).all().catch(() => ({ results: [] }))).results || []) as any[])) {
            const d = diyData(r); if (!d.deployedAt || d.declinedAt || !/^https:\/\//.test(String(d.url || ""))) continue;
            // Online but without an address yet (it should have had one when it went online): made now, as Update would.
            if (zoned && !haveSub.has(+r.num) && (await subEnsure(env, sid, +r.num).catch(() => "")) && d.auto?.subNote) await diySet(env, sid, +r.num, { auto: { ...d.auto, subNote: "" } }).catch(() => null);
            out.push({ num: +r.num, site: String(d.site || ""), service: String(d.service || ""), url: await diyAddr(env, sid, +r.num, d) });
          }
          // Studio projects with an address: shown with it in the Studio's lists (and dropped once their project is gone).
          if (zoned) for (const r of (((await env.DB.prepare("select host, site, state from subdomains where studio = ? and num = 0 and site like 'project:%'").bind(sid).all().catch(() => ({ results: [] }))).results || []) as any[])) {
            const pr = await subFindProject(env, sid, String(r.site).slice(8)).catch(() => undefined);
            if (pr === null) { await env.DB.prepare("delete from subdomains where host = ?").bind(r.host).run().catch(() => {}); SUB_CACHE.delete(String(r.host)); continue; }
            if (r.state !== "on" || !pr?.host) continue;
            out.push({ num: 0, project: String(pr.id), site: String(pr.host.siteId || ""), service: String(pr.host.cf?.site || ""), url: `https://${r.host}/` });
          }
          return json(out);
        }
        // A Studio project's address (Hosting → Publish): GET what it is now; POST { project, on, name } sets it.
        if (p === "/dq/subproj") {
          const sb: any = req.method === "POST" ? await req.json().catch(() => ({})) : {}, pid = String((req.method === "GET" ? u.searchParams.get("project") : sb?.project) || "");
          if (!/^[\w-]{1,80}$/.test(pid)) return err(400, "Which project?");
          const z = await subZone(env, sid); if (!z) return json({ zone: "", host: "", state: "" });
          if (req.method === "GET") { const r: any = await env.DB.prepare("select host, state from subdomains where studio = ? and num = 0 and site = ?").bind(sid, "project:" + pid).first().catch(() => null); return json({ zone: z.zone, host: r?.host || "", state: r?.state || "", suggest: subSlug(String((await subFindProject(env, sid, pid).catch(() => null))?.name || "")) }); }
          if (!(await can("edit"))) return err(403, "Your role can't change this. Ask an Administrator (Role Management).");
          const r = await subProject(env, sid, pid, { on: sb?.on === false ? false : sb?.on === true ? true : undefined, name: typeof sb?.name === "string" ? sb.name : undefined });
          return json({ zone: z.zone, ...r });
        }
        if (p === "/dq/subzone") { if (req.method !== "GET" && !admin) return err(403, "Only an Administrator can set up website addresses."); return subSetup(env, sid, req); }
        // DIY projects paid before the Studio marked payments by itself (or paid while it couldn't): their cards show Paid.
        if (p === "/dq/paysync") {
          const idx: any = await studioIndex(env, sid); if (!idx || !Array.isArray(idx.projects)) return json({ ok: true, n: 0 });
          let n = 0;
          for (const r of ((await env.DB.prepare("select num, data from diy_track where studio = ?").bind(sid).all()).results || []) as any[]) {
            const d = diyData(r); if (!d.paidAt) continue;
            const pr = idx.projects.find((x: any) => (d.project && x.id === d.project) || x?.diy?.num === +r.num);
            if (!pr || (pr.pay?.diy && pr.diy?.plan === d.plan)) continue;
            pr.pay = diyPayNote(d); pr.diy = { ...(pr.diy || { num: +r.num }), plan: d.plan }; n++;
          }
          if (n) await writeFile(env, "studio:" + sid, "studio.json", new TextEncoder().encode(JSON.stringify(idx, null, 2)));
          return json({ ok: true, n });
        }
        // Client details: which DIY submissions have sent their content (for the project cards), and one of their files.
        if (p === "/dq/briefs") {
          const out: { num: number; at: string; files: number; requests: number; pending: boolean }[] = [];
          const asks = new Map<number, { n: number; at: string }>(), last = new Map<number, string>();
          for (const r of ((await env.DB.prepare("select num, count(*) n, max(at) at from diy_notes where studio = ? and who = 'customer' group by num").bind(sid).all()).results || []) as any[]) asks.set(+r.num, { n: +r.n, at: String(r.at) });
          // Who wrote last on each: a customer's request with no answer yet is waiting for the Studio.
          for (const r of ((await env.DB.prepare("select num, who from diy_notes n where studio = ? and id = (select max(id) from diy_notes m where m.studio = n.studio and m.num = n.num)").bind(sid).all()).results || []) as any[]) last.set(+r.num, String(r.who));
          for (const r of ((await env.DB.prepare("select num, data from diy_track where studio = ?").bind(sid).all()).results || []) as any[]) {
            const b = briefOut(await diyExpire(env, sid, +r.num, diyData(r))), q = asks.get(+r.num);
            if (b || q) out.push({ num: +r.num, at: [b?.at || "", q?.at || ""].sort().pop() || "", files: b?.files.length || 0, requests: q?.n || 0, pending: last.get(+r.num) === "customer" });
          }
          return json(out);
        }
        if (p === "/dq/bfile") {
          const num = Math.floor(+(u.searchParams.get("num") || 0)), i = Math.floor(+(u.searchParams.get("i") || -1)), nid = Math.floor(+(u.searchParams.get("n") || 0));
          const t: any = num ? await env.DB.prepare("select data from diy_track where studio = ? and num = ?").bind(sid, num).first() : null;
          const dd = t ? await diyExpire(env, sid, num, diyData(t)) : null;
          const list = nid ? ((dd?.noteFiles || {})[nid] || []).map(fileMeta) : briefOut(dd)?.files || [], f = list[i];
          if (!f || f.gone) return err(404, f?.gone ? `That file was deleted after ${DIY_FILE_DAYS} days.` : "That file isn't there any more.");
          const got: any = await readFile(env, "diy:" + sid, nid ? `note/${num}/${nid}/${i}` : `brief/${num}/${i}`); if (!got) return err(404, "That file isn't there any more.");
          return json({ name: f.name, type: f.type, data: b64of(got.bytes) });
        }
        // Marked paid by the Studio (no online payment): the plan starts as if the customer had paid.
        if (p === "/dq/markpaid") {
          if (!(await can("edit"))) return err(403, "Your role can't change this. Ask an Administrator (Role Management).");
          const b2: any = await req.json().catch(() => ({})), num = Math.floor(+b2.num || 0), plan = b2.plan === "self" ? "self" : "studio";
          const t: any = num ? await env.DB.prepare("select * from diy_track where studio = ? and num = ?").bind(sid, num).first() : null; if (!t) return err(404, "Not found.");
          if (diyData(t).paidAt) return err(409, "It's already paid.");
          await diyStudioPaid(env, sid, t, plan, email, isPkg(b2.pkg) ? b2.pkg : undefined);
          return json({ ok: true, plan });
        }
        // Payment received (a special customer): their page shows Proceed instead of the ways to pay, for either plan.
        // Declined: the project was deleted; their page is greyed out with a notice. Both can be undone (on: false).
        if (p === "/dq/waive" || p === "/dq/decline") {
          if (!(await can("edit"))) return err(403, "Your role can't change this. Ask an Administrator (Role Management).");
          const b2: any = await req.json().catch(() => ({})), num = Math.floor(+b2.num || 0), on = b2.on !== false;
          const t: any = num ? await env.DB.prepare("select num from diy_track where studio = ? and num = ?").bind(sid, num).first() : null; if (!t) return json({ ok: true, none: true });
          if (p === "/dq/decline" && on) {
            // The project was deleted: the DIY submission goes too (its answers, pictures, documents and requests). Only a
            // marker stays, so a tracking page that's open shows the notice; the number and email no longer open it.
            const row: any = await env.DB.prepare("select qid from diy_track where studio = ? and num = ?").bind(sid, num).first();
            if (row?.qid) { await env.DB.prepare("delete from design_pics where studio = ? and ref = ?").bind(sid, row.qid).run().catch(() => {}); await env.DB.prepare("delete from design_queries where studio = ? and id = ?").bind(sid, row.qid).run().catch(() => {}); }
            await env.DB.prepare("delete from diy_notes where studio = ? and num = ?").bind(sid, num).run().catch(() => {});
            for (const pre of [`brief/${num}/`, `note/${num}/`]) await delPrefix(env, "diy:" + sid, pre).catch(() => {});
            await env.DB.prepare("update diy_track set qid = 0, data = ?, updated_at = ? where studio = ? and num = ?").bind(JSON.stringify({ declinedAt: new Date().toISOString() }), new Date().toISOString(), sid, num).run();
            await subDrop(env, sid, num);
            return json({ ok: true, on, deleted: true });
          }
          // Payment received keeps the package the Studio chose (Basic, Pro or Ultimate): Proceed on their page uses it.
          await diySet(env, sid, num, p === "/dq/waive" ? { payWaived: on ? { at: new Date().toISOString(), by: email, ...(isPkg(b2.pkg) ? { pkg: b2.pkg } : {}) } : null } : { declinedAt: on ? new Date().toISOString() : null });
          if (p === "/dq/decline") await subEnsure(env, sid, num).catch(() => "");
          return json({ ok: true, on });
        }
        if (p === "/dq/list") {
          await diyBackfill(env, sid).catch(() => {});
          // A submission made into a project leaves the list: the project has it (its tracking stays, in diy_track).
          const rows = (await env.DB.prepare("select id, name, kind, person, phone, email, note, answers, copy, status, mail, pdf_name, (logo != '') as has_logo, exists (select 1 from design_pics p where p.studio = design_queries.studio and p.ref = design_queries.id) as has_pics, (select num from diy_track t where t.studio = design_queries.studio and t.qid = design_queries.id) as num, created_at from design_queries where studio = ? and status != 'project' order by id desc limit 300").bind(sid).all()).results || [];
          // Payment received (Proceed on their page) and paid, for the card's Payment received button.
          const pay = new Map<number, { waived: boolean; paid: boolean; plan: string }>();
          for (const t of ((await env.DB.prepare("select num, data from diy_track where studio = ?").bind(sid).all()).results || []) as any[]) { const d = diyData(t); pay.set(+t.num, { waived: !!d.payWaived, paid: !!d.paidAt, plan: String(d.plan || "") }); }
          return json(rows.map((r: any) => ({ ...r, answers: JSON.parse(r.answers || "{}"), copy: JSON.parse(r.copy || "{}"), has_logo: !!r.has_logo, has_pics: !!r.has_pics, ...(r.num ? pay.get(+r.num) || {} : {}) })));
        }
        const b: any = req.method === "POST" ? await req.json().catch(() => ({})) : {}, qid = Math.floor(+(b.id ?? u.searchParams.get("id")) || 0);
        if (!qid && p !== "/dq/track" && p !== "/dq/sync" && p !== "/dq/approve" && p !== "/dq/note") return err(400, "Which request?");
        if (p === "/dq/get") { const r: any = await env.DB.prepare("select logo, pdf_name, pdf from design_queries where studio = ? and id = ?").bind(sid, qid).first(); if (!r) return err(404, "Not found."); const pics: Record<string, string[]> = {}; for (const x of ((await env.DB.prepare("select slot, data from design_pics where studio = ? and ref = ? order by slot, idx").bind(sid, qid).all().catch(() => ({ results: [] }))).results || []) as any[]) (pics[x.slot] ||= []).push(x.data); return json({ ...r, pics }); }
        // ---- DIY settings (a project made from a submission): what the customer chose and paid, Approved, the site it's on.
        if (p === "/dq/track" || p === "/dq/sync" || p === "/dq/approve") {
          const num = Math.floor(+(b.num ?? u.searchParams.get("num")) || 0), t: any = num ? await env.DB.prepare("select * from diy_track where studio = ? and num = ?").bind(sid, num).first() : null;
          if (!t) return err(404, "This DIY submission isn't in the database any more.");
          // Where the site is: its database site, the Worker serving it, the account, its address and its admin page.
          const site = /^[a-z0-9][a-z0-9-]{0,59}$/.test(String(b.site || "")) ? String(b.site) : "", url = /^https:\/\/\S+$/.test(String(b.url || "")) ? String(b.url).slice(0, 300) : "";
          const svc = String(b.service || "").replace(/[^\w-]/g, "").slice(0, 63), acc = String(b.account || "").replace(/[^a-f0-9]/gi, "").slice(0, 40);
          // (an empty Worker or account never replaces the one the order has)
          const where = site ? { site, ...(svc ? { service: svc } : {}), ...(acc ? { account: acc } : {}), url, admin: /^https:\/\/\S+$/.test(String(b.admin || "")) ? String(b.admin).slice(0, 300) : "" } : {};
          let d = diyData(t);
          if (p !== "/dq/track" && !(await can("edit"))) return err(403, "Your role can't change this. Ask an Administrator (Role Management).");
          if (p === "/dq/sync" && site) d = (await diySet(env, sid, num, { ...where, deployedAt: d.deployedAt || new Date().toISOString() })) || d;
          if ((p === "/dq/sync" && site) || p === "/dq/approve") await subEnsure(env, sid, num).catch(() => "");
          if (p === "/dq/approve") {
            const on = !!b.on;
            if (on && !site && !d.site && !d.deployedAt && !url) return err(400, "Publish the website first.");
            d = (await diySet(env, sid, num, { ...where, ...(!site && url && !d.url ? { url } : {}), ...((site || url) && !d.deployedAt ? { deployedAt: new Date().toISOString() } : {}), approvedAt: on ? (d.approvedAt && !(d.upgradedAt && String(d.approvedAt) <= String(d.upgradedAt)) ? d.approvedAt : new Date().toISOString()) : null, approvedBy: on ? email : null })) || d;
            if (on && b.tell !== false) {
              const origin = String(d.origin || (/^https:\/\/[a-z0-9.-]+$/i.test(String(b.origin || "")) ? b.origin : "")), link = origin ? diyLink(origin, num, await diyKey(env, sid, num, String(t.email))) : "";
              const E = await studioMails(env, sid).catch(() => null), sn = oneLine(String(E?.name || "")) || "our studio";
              await diyMail(env, sid, null, { to: String(t.email), ...(await dmail(env, sid, "diyApproved", { name: String(t.name), code: diyCode(num), url: d.url ? String(d.url) : "", studio: sn, link: link || "" }, { next: d.paidAt ? `<p style="margin:0 0 12px">It's released: your website link now opens from your tracking page. ${hesc(sn)} Assist makes your changes from here.</p>` : `<p style="margin:0 0 12px">One last step: choose who edits it from now on, you or ${hesc(sn)}, on your tracking page.</p>`, track: dlink(link || "", d.paidAt ? "Open your tracking page" : "Choose and finish") }, { subject: `${diyCode(num)}: your website is approved`, html: WRAP(`<p style="margin:0 0 12px">Good news: <b>${hesc(t.name)}</b> is built and approved${d.url ? ` (<a href="${hesc(d.url)}">${hesc(d.url)}</a>)` : ""}.</p>${d.paidAt ? `<p style="margin:0 0 12px">It's released: your website link now opens from your tracking page. ${hesc(sn)} Assist makes your changes from here.</p>` : `<p style="margin:0 0 12px">One last step: choose who edits it from now on, you or ${hesc(sn)}, on your tracking page.</p>`}${link ? `<p style="margin:0"><a href="${hesc(link)}" style="display:inline-block;background:#2b50e6;color:#fff;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:8px">${d.paidAt ? "Open your tracking page" : "Choose and finish"}</a></p>` : ""}`) })) });
            }
          }
          d = await diyExpire(env, sid, num, d);
          // For the Studio: whether the customer's "Your domain" works, or why not.
          const domainCheck = p !== "/dq/track" ? await diyGrant(env, d).catch((e) => ({ ok: false, msg: String(e?.message || e) })) : undefined;
          const notes = (((await env.DB.prepare("select id, who, body, at from diy_notes where studio = ? and num = ? order by id").bind(sid, num).all()).results || []) as any[]).map((x) => ({ ...x, files: ((d.noteFiles || {})[x.id] || []).map(fileMeta) }));
          // the person who sent it (for the project's client details): from their submission
          const who: any = t.qid ? await env.DB.prepare("select person, phone, answers from design_queries where studio = ? and id = ?").bind(sid, t.qid).first().catch(() => null) : null;
          let city = ""; try { city = String(JSON.parse(String(who?.answers || "{}"))?.city || "").slice(0, 80); } catch { /* none */ }
          return json({ ...(domainCheck ? { domainCheck } : {}), code: diyCode(num), num, email: t.email, name: t.name, kind: t.kind, at: t.created_at, person: String(who?.person || ""), phone: String(who?.phone || ""), city, data: d, notes, prices: await (async () => { const own = await diyPrices(env, sid); return { self: stdPrice("self", t.kind, own), studio: stdPrice("studio", t.kind, own) }; })() });
        }
        // A reply to the customer's change request (shown on their tracking page, and emailed to them).
        if (p === "/dq/note") {
          if (!(await can("edit"))) return err(403, "Your role can't reply. Ask an Administrator (Role Management).");
          const num = Math.floor(+b.num || 0), t: any = num ? await env.DB.prepare("select * from diy_track where studio = ? and num = ?").bind(sid, num).first() : null; if (!t) return err(404, "Not found.");
          const body = String(b.body || "").trim().slice(0, 2000); if (!body) return err(400, "Write a reply.");
          await env.DB.prepare("insert into diy_notes (studio, num, who, body, at) values (?, ?, 'studio', ?, ?)").bind(sid, num, body, new Date().toISOString()).run();
          const d = diyData(t), link = d.origin ? diyLink(d.origin, num, await diyKey(env, sid, num, String(t.email))) : "";
          await diyMail(env, sid, null, { to: String(t.email), ...(await dmail(env, sid, "diyReply", { name: String(t.name), code: diyCode(num), link: link || "" }, { note: `<blockquote style="margin:0 0 12px;padding:8px 12px;border-left:3px solid #2b50e6;background:#f5f7ff">${hesc(body).replace(/\n/g, "<br>")}</blockquote>`, track: dlink(link || "", "Open your tracking page") }, { subject: `${diyCode(num)}: a reply about your website`, html: WRAP(`<p style="margin:0 0 10px">About <b>${hesc(t.name)}</b>:</p><blockquote style="margin:0 0 12px;padding:8px 12px;border-left:3px solid #2b50e6;background:#f5f7ff">${hesc(body).replace(/\n/g, "<br>")}</blockquote>${link ? `<p style="margin:0"><a href="${hesc(link)}">Open your tracking page</a></p>` : ""}`) })) });
          const notes = ((await env.DB.prepare("select id, who, body, at from diy_notes where studio = ? and num = ? order by id").bind(sid, num).all()).results || []) as any[];
          return json({ ok: true, notes });
        }
        // "Make it a project": the submission is confirmed (the customer's tracking page says so) and leaves the list.
        if (p === "/dq/link") {
          if (!(await can("edit"))) return err(403, "Your role can't make projects. Ask an Administrator (Role Management).");
          const project = String(b.project || ""); if (!/^[\w-]{1,80}$/.test(project)) return err(400, "Which project?");
          const t: any = await env.DB.prepare("select num, email, name from diy_track where studio = ? and qid = ?").bind(sid, qid).first(); if (!t) return err(404, "Not found.");
          const at = new Date().toISOString();
          await diySet(env, sid, t.num, { project, confirmedAt: at, confirmedBy: email });
          await env.DB.prepare("update design_queries set status = 'project' where studio = ? and id = ?").bind(sid, qid).run();
          return json({ ok: true, num: t.num, code: diyCode(t.num) });
        }
        if (p === "/dq/status") { if (!["new", "read", "done"].includes(b.status)) return err(400, "Unknown status."); await env.DB.prepare("update design_queries set status = ? where studio = ? and id = ?").bind(b.status, sid, qid).run(); return json({ ok: true }); }
        await env.DB.prepare("delete from design_pics where studio = ? and ref = ?").bind(sid, qid).run().catch(() => {}); await env.DB.prepare("delete from design_queries where studio = ? and id = ?").bind(sid, qid).run();
        // (deleted for good: its tracking goes too, so the customer's link says it can't be found)
        const gone: any = await env.DB.prepare("select num from diy_track where studio = ? and qid = ?").bind(sid, qid).first().catch(() => null);
        if (gone?.num) for (const pre of [`brief/${gone.num}/`, `note/${gone.num}/`]) await delPrefix(env, "diy:" + sid, pre).catch(() => {});
        if (gone?.num) await subDrop(env, sid, +gone.num);
        await env.DB.prepare("delete from diy_track where studio = ? and qid = ?").bind(sid, qid).run().catch(() => {}); return json({ ok: true });
      }
      // Built-in analytics: a site's numbers, for its own people (and the Studio's owners, who are members of the sites they publish).
      // The Studio's own "DIY Studio" page: its visits, how far visitors got, and the requests and previews it brought.
      // Live: new page views as they happen, pushed down one open response (a stream) for up to 50 seconds; the page
      // opens the next one. One small indexed read a second per site while someone is watching, nothing otherwise.
      if (p === "/a/live" && (scope.startsWith("site:") || (scope.startsWith("studio:") && u.searchParams.get("page") === "diy"))) {
        await ensure(env);
        return liveStream(env, scope.startsWith("site:") ? scope.slice(5) : "diy:" + scope.slice(7), +(u.searchParams.get("since") || 0));
      }
      // Analytics housekeeping, for a site or the Studio's own "DIY Studio" page: the addresses that aren't counted (an
      // owner's own computers), and clearing what was counted (all of it, or between two dates). Administrators only.
      if ((p === "/a/ignore" || p === "/a/reset") && (scope.startsWith("site:") || (scope.startsWith("studio:") && u.searchParams.get("page") === "diy"))) {
        await ensure(env);
        const target = scope.startsWith("site:") ? scope.slice(5) : "diy:" + scope.slice(7), write = req.method === "POST";
        if (write && !isAdminRole(role)) return err(403, "Only an Administrator can change this.");
        const body = write ? ((await req.json().catch(() => ({}))) as any) : {};
        const D = (env as any).RAW || env.DB;
        // (the list is kept in the main database; views and events are in the site's own database when it has one)
        const q = async (sql: string, args: unknown[]) => { const d = /\ban_ignore\b/.test(sql) ? D : env.DB; return ((await d.prepare(sql).bind(...args).all()).results || []) as any[]; };
        try { return json(await anHousekeeping(q, target, p === "/a/reset" ? "reset" : write ? "ignore-set" : "ignore-get", body, ipOf(req))); } catch (e: any) { if (e?.status) return err(e.status, e.message); throw e; }
      }
      if (p === "/a/stats" && scope.startsWith("studio:") && u.searchParams.get("page") === "diy") {
        await ensure(env);
        await upgradedTo(env, "hits.engaged");
        const g = (k: string) => u.searchParams.get(k) || undefined, sid = scope.slice(7);
        const q = async (sql: string, args: unknown[]) => ((await env.DB.prepare(sql).bind(...args).all()).results || []) as any[];
        const st: any = await siteStats(q, "diy:" + sid, { days: +(g("days") || 30), from: g("from"), to: g("to"), tz: +(g("tz") || 0), top: +(g("top") || 15) });
        return json({ ...st, ...(await diyStats(q, sid, st)) });
      }
      // Delete & remove: every row this site has in this database (its own database and the main one), its people, settings,
      // repository and Worker links, and its own-database switch. Its own D1 database itself is deleted by the Studio afterwards.
      if (p === "/sdb/purge" && req.method === "POST" && scope.startsWith("site:")) {
        if (!isAdminRole(role)) return err(403, "Only the site's owners can delete its data.");
        await ensure(env);
        const site = scope.slice(5), n: Record<string, number> = {};
        const del = async (d: any, t: string, col: "site" | "scope") => { try { const r = await d.prepare(`delete from ${t} where ${col} = ?`).bind(col === "scope" ? scope : site).run(); n[t] = (n[t] || 0) + (+r?.meta?.changes || 0); } catch { /* table not here */ } };
        await mediaDropSite(env, scope);
        for (const [t, col] of Object.entries(SITE_TABLES)) { await del(env.DB, t, col as any); await del(env.RAW, t, col as any); }
        for (const t of ["members", "settings", "role_mgmt", "workers", "repos"]) await del(env.RAW, t, "scope");
        for (const t of ["site_repos", "site_dbs", "an_ignore"]) await del(env.RAW, t, "site");
        siteReady = { at: 0, set: new Set() };
        return json({ ok: true, removed: n });
      }
      if (p === "/a/stats" && scope.startsWith("site:")) {
        await ensure(env);
        await upgradedTo(env, "hits.engaged");
        const g = (k: string) => u.searchParams.get(k) || undefined;
        return json(await siteStats(async (sql, args) => ((await env.DB.prepare(sql).bind(...args).all()).results || []) as any[], scope.slice(5), { days: +(g("days") || 30), from: g("from"), to: g("to"), tz: +(g("tz") || 0), top: +(g("top") || 15) }));
      }
      if (p === "/e/list") {
        const site = scope.replace(/^site:/, "");
        const rows = (await env.DB.prepare("select id, site, data, page, status, created_at from enquiries where site = ? order by created_at desc limit 500").bind(site).all()).results || [];
        return json(rows.map((r: any) => ({ ...r, data: JSON.parse(r.data) })));
      }
      // The owner has seen an order's payment in their UPI app (or takes it back). Kept on the order as _paid.
      if (p === "/e/paid" && req.method === "POST") {
        const b = (await req.json()) as any, site = scope.replace(/^site:/, "");
        const row: any = await env.DB.prepare("select data from enquiries where id = ? and site = ?").bind(b.id, site).first(); if (!row) return err(404, "Not found.");
        const d = JSON.parse(row.data); if (!d.order_no) return err(400, "That isn't an order.");
        if (b.paid) d._paid = "yes"; else delete d._paid;
        await env.DB.prepare("update enquiries set data = ? where id = ? and site = ?").bind(JSON.stringify(d), b.id, site).run();
        return json({ ok: true });
      }
      // ---- Reviews: every review for the owner to approve, hide, answer or delete.
      if (p === "/rw/list") {
        const site = scope.replace(/^site:/, ""); await ensure(env);
        const rows = (await env.DB.prepare("select id, item, label, name, email, rating, title, body, verified, status, reply, created_at from reviews where site = ? order by id desc limit 500").bind(site).all()).results || [];
        const c = await siteContent(env, site).catch(() => null);
        return json({ on: revOn(c), moderate: c?.reviews?.auto !== true, rows });
      }
      if (p === "/rw/set" && req.method === "POST") {
        const b = (await req.json()) as any, site = scope.replace(/^site:/, ""), id = +b.id;
        const r: any = await env.DB.prepare("select id from reviews where id = ? and site = ?").bind(id, site).first(); if (!r) return err(404, "That review isn't here any more.");
        if (b.status != null) { if (!["live", "pending", "hidden"].includes(String(b.status))) return err(400, "Which state?"); await env.DB.prepare("update reviews set status = ? where id = ? and site = ?").bind(String(b.status), id, site).run(); }
        if (b.reply != null) { const t = String(b.reply).trim().slice(0, 800); await env.DB.prepare("update reviews set reply = ?, reply_at = ? where id = ? and site = ?").bind(t, t ? new Date().toISOString() : null, id, site).run(); }
        return json({ ok: true });
      }
      if (p === "/rw/del" && req.method === "POST") {
        const b = (await req.json()) as any, site = scope.replace(/^site:/, "");
        await env.DB.prepare("delete from reviews where id = ? and site = ?").bind(+b.id, site).run(); return json({ ok: true });
      }
      // ---- Abandoned carts: the list, a reminder sent now, and a cart taken off the list.
      if (p === "/rc/list") {
        const site = scope.replace(/^site:/, ""); await ensure(env);
        const rows = (await env.DB.prepare("select ckey, email, name, phone, items, total, status, sent, sent_at, order_no, updated_at from carts where site = ? order by updated_at desc limit 300").bind(site).all()).results || [];
        const c = await siteContent(env, site).catch(() => null);
        return json({ on: recOn(c), mail: !!(env.RESEND_API_KEY && env.MAIL_FROM), rows: (rows as any[]).map((r) => ({ ...r, items: JSON.parse(r.items) })) });
      }
      if (p === "/rc/send" && req.method === "POST") {
        const b = (await req.json()) as any, site = scope.replace(/^site:/, ""); await ensure(env);
        const r: any = await env.DB.prepare("select * from carts where site = ? and ckey = ?").bind(site, String(b.key || "")).first(); if (!r) return err(404, "That cart isn't here any more.");
        if (r.status === "recovered") return err(409, "That shopper has already ordered.");
        const c = await siteContent(env, site).catch(() => null); if (!c) return err(409, "Publish the site first.");
        try { await recSend(env, site, c, r, new URL(req.url).origin); } catch (e: any) { return err(502, String(e?.message || e)); }
        await env.DB.prepare("update carts set sent = sent + 1, sent_at = ?, status = case when status = 'stop' then 'open' else status end where site = ? and ckey = ?").bind(new Date().toISOString(), site, r.ckey).run();
        return json({ ok: true });
      }
      if (p === "/rc/drop" && req.method === "POST") {
        const b = (await req.json()) as any, site = scope.replace(/^site:/, "");
        await env.DB.prepare("delete from carts where site = ? and ckey = ?").bind(site, String(b.key || "")).run(); return json({ ok: true });
      }
      // ---- Inventory: what is counted and how many are left; the owner sets, adds or stops counting; the log of changes.
      if (p === "/st/list") {
        const site = scope.replace(/^site:/, ""); await ensure(env);
        const rows = (await env.DB.prepare("select item, qty, low, updated_at from stock where site = ? order by item limit 3000").bind(site).all()).results || [];
        const log = (await env.DB.prepare("select item, delta, qty, why, ref, at from stock_log where site = ? order by id desc limit 200").bind(site).all()).results || [];
        const c = await siteContent(env, site).catch(() => null);
        return json({ on: invOn(c), items: c ? stockItems(c) : [], rows, log });
      }
      if (p === "/st/set" && req.method === "POST") {
        const site = scope.replace(/^site:/, ""), b = (await req.json()) as any, now = new Date().toISOString(), why = oneLine(String(b.why || "")).slice(0, 60); await ensure(env);
        const list = (Array.isArray(b.items) ? b.items : []).slice(0, 600); let n = 0;
        for (const it of list) {
          const item = String(it?.item || "").trim().slice(0, 200); if (!item) continue;
          if (it.off) { await env.DB.prepare("delete from stock where site = ? and item = ?").bind(site, item).run(); await env.DB.prepare("insert into stock_log (site, item, delta, qty, why, ref, at) values (?, ?, 0, 0, 'No longer counted', '', ?)").bind(site, item, now).run(); n++; continue; }
          const had: any = await env.DB.prepare("select qty, low from stock where site = ? and item = ?").bind(site, item).first();
          const int = (v: unknown) => Math.max(0, Math.min(1_000_000, Math.round(+(v as any) || 0)));
          const qty = it.add != null && isFinite(+it.add) ? int((+had?.qty || 0) + Math.round(+it.add)) : it.qty != null && isFinite(+it.qty) ? int(it.qty) : +had?.qty || 0, low = it.low != null && isFinite(+it.low) ? int(it.low) : +had?.low || 0;
          if (had && +had.qty === qty && +had.low === low) continue;
          await env.DB.prepare("insert into stock (site, item, qty, low, updated_at) values (?, ?, ?, ?, ?) on conflict (site, item) do update set qty = excluded.qty, low = excluded.low, updated_at = excluded.updated_at").bind(site, item, qty, low, now).run();
          if (!had || +had.qty !== qty) await env.DB.prepare("insert into stock_log (site, item, delta, qty, why, ref, at) values (?, ?, ?, ?, ?, ?, ?)").bind(site, item, qty - (+had?.qty || 0), qty, why || (had ? (it.add != null ? (+it.add >= 0 ? "Stock added" : "Stock taken off") : "Counted") : "Started counting"), String(email || "").slice(0, 40), now).run();
          n++;
        }
        return json({ ok: true, changed: n });
      }
      // A shop order's shipment: the courier and its tracking number (and, with `ship`, the order is marked as sent and the customer told).
      if ((p === "/e/track" || p === "/e/track/live") && req.method === "POST") {
        const b = (await req.json()) as any, site = scope.replace(/^site:/, "");
        const row: any = await env.DB.prepare("select data, status from enquiries where id = ? and site = ?").bind(b.id, site).first(); if (!row) return err(404, "Not found.");
        const d = JSON.parse(row.data); if (!d.order_no) return err(400, "That isn't an order.");
        if (p === "/e/track/live") { const g = await shipLive(env, site, b.id, d, row.status, true); return json({ live: g.live ? { ...g.live, label: TRACK_STATES[g.live.st] || g.live.say } : null, why: g.why, status: g.status }); }
        const c = COURIERS[String(b.courier)] ? String(b.courier) : "other", awb = String(b.awb || "").trim().slice(0, 40), url = String(b.url || "").trim().slice(0, 400);
        if (awb && !/^[A-Za-z0-9][A-Za-z0-9 _-]{3,39}$/.test(awb)) return err(400, "That doesn't look like a tracking number.");
        if (url && !publicUrl(url)) return err(400, "The tracking link must be a public https:// address.");
        delete d._trk; delete d._trk_bad; delete d._trk_why;
        if (!awb && !url) delete d._track; else d._track = JSON.stringify({ c, awb, url, name: oneLine(String(b.name || "")).slice(0, 60), at: new Date().toISOString() });
        let status = row.status, said = "";
        if (b.ship && d._track && SHIP_OPEN.includes(status)) status = "out";
        if (b.ship && d._track && !d._ship_mail) { const opt = await getSetting(env, scope, "ship").catch(() => null); if (!opt?.quiet) { said = await shippedMail(env, site, d).catch((e: any) => "Not emailed: " + String(e?.message || e).slice(0, 200)); if (said) d._ship_mail = said; } }
        await env.DB.prepare("update enquiries set data = ?, status = ? where id = ? and site = ?").bind(JSON.stringify(d), status, b.id, site).run();
        return json({ ok: true, status, data: d, mail: said });
      }
      if ((p === "/e/status" || p === "/e/delete") && req.method === "POST") {
        const b = (await req.json()) as any; const site = scope.replace(/^site:/, "");
        if (p === "/e/status") { if (!["new", "read", "replied", "archived", "accepted", "preparing", "ready", "out", "done", "cancelled"].includes(b.status)) return err(400, "Unknown status.");
          // A cancelled order gives its items back to stock; one brought back from cancelled takes them again.
          const row: any = await env.DB.prepare("select data, status from enquiries where id = ? and site = ?").bind(b.id, site).first();
          let nd: string | null = null;
          if (row && (b.status === "cancelled") !== (row.status === "cancelled")) { try { const d = JSON.parse(row.data), tk = JSON.parse(String(d._stock || "[]")) as [string, number][];
            if (Array.isArray(tk) && tk.length) { if (b.status === "cancelled" && !d._stock_back) { await stockBack(env, site, tk, String(d.order_no || ""), "Order cancelled"); d._stock_back = "yes"; nd = JSON.stringify(d); }
              else if (b.status !== "cancelled" && d._stock_back) { const now = new Date().toISOString(); for (const [k, q] of tk) { const r: any = await env.DB.prepare("update stock set qty = max(0, qty - ?), updated_at = ? where site = ? and item = ? returning qty").bind(q, now, site, k).first(); if (r) await env.DB.prepare("insert into stock_log (site, item, delta, qty, why, ref, at) values (?, ?, ?, ?, 'Order brought back', ?, ?)").bind(site, k, -q, +r.qty || 0, String(d.order_no || "").slice(0, 40), now).run(); } delete d._stock_back; nd = JSON.stringify(d); } } } catch { /* an order without stock lines */ } }
          if (nd) await env.DB.prepare("update enquiries set status = ?, data = ? where id = ? and site = ?").bind(b.status, nd, b.id, site).run(); else await env.DB.prepare("update enquiries set status = ? where id = ? and site = ?").bind(b.status, b.id, site).run();
          // A status the site switched on emails the customer once (content.emails.status.<status>.on).
          if (row && row.status !== b.status && ["ready", "out", "done", "cancelled"].includes(b.status)) { try { const d = JSON.parse(nd || row.data), sent = String(d._smail || "").split(","); if (d.order_no && !sent.includes(b.status)) { const said = await orderMail(env, site, b.status, d); if (said) { d._smail = [...sent.filter(Boolean), b.status].join(","); d._omail = said; await env.DB.prepare("update enquiries set data = ? where id = ? and site = ?").bind(JSON.stringify(d), b.id, site).run(); } } } catch { /* the status is saved; the email is a courtesy */ } } }
        else await env.DB.prepare("delete from enquiries where id = ? and site = ?").bind(b.id, site).run();
        return json({ ok: true });
      }
      return err(404, "Not found.");
    } catch (e: any) {
      return err(500, e?.message || "Something went wrong.");
    }
  },
};
