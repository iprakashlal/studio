// Site Studio database for Cloudflare Workers (D1). Set up and updated from the Studio. Generated from worker/db-worker.ts.

// src/lib/maintallow.ts
var MAINT_SALT = "pz-maint:";
var hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
var maintHash = async (email) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(MAINT_SALT + email.trim().toLowerCase())));
var maintEmails = (v) => [...new Set((Array.isArray(v) ? v.join("\n") : String(v ?? "")).split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)))].slice(0, 50);
async function publicMaint(content) {
  const c = content;
  const m = c?.maintenance;
  if (!m || typeof m !== "object" || !("allow" in m)) return content;
  const list = maintEmails(m.allow), allowH = await Promise.all(list.map(maintHash));
  const { allow: _drop, ...rest } = m;
  return { ...c, maintenance: { ...rest, ...allowH.length ? { allowH } : {} } };
}

// src/lib/cfdbSchema.ts
var CFDB_TABLES = [
  // sign-in, files and what a site collects
  "create table if not exists members (scope text not null, email text not null, role text not null default 'owner', added_at text not null default (datetime('now')), name text not null default '', primary key (scope, email))",
  "create index if not exists members_email on members (email, scope)",
  "create table if not exists files (scope text not null, path text not null, sha text not null, size integer not null default 0, parts integer not null default 1, type text not null default '', updated_at text not null, primary key (scope, path))",
  "create table if not exists chunks (scope text not null, path text not null, n integer not null, data blob not null, primary key (scope, path, n))",
  "create table if not exists codes (email text primary key, hash text not null, expires integer not null, tries integer not null default 0, sent integer not null default 0)",
  "create table if not exists enquiries (id integer primary key autoincrement, site text not null, data text not null, page text not null default '', status text not null default 'new', created_at text not null)",
  "create index if not exists enquiries_site on enquiries (site, created_at)",
  "create table if not exists stock (site text not null, item text not null, qty integer not null default 0, low integer not null default 0, updated_at text not null, primary key (site, item))",
  "create table if not exists stock_log (id integer primary key autoincrement, site text not null, item text not null, delta integer not null, qty integer not null, why text not null default '', ref text not null default '', at text not null)",
  "create index if not exists stock_log_site on stock_log (site, id)",
  "create table if not exists carts (site text not null, ckey text not null, tok text not null, email text not null, name text not null default '', phone text not null default '', lines text not null default '[]', items text not null default '[]', total real not null default 0, cur text not null default '', back text not null default '', status text not null default 'open', sent integer not null default 0, sent_at text, order_no text not null default '', created_at text not null, updated_at text not null, primary key (site, ckey))",
  "create index if not exists carts_tok on carts (tok)",
  "create index if not exists carts_open on carts (status, updated_at)",
  "create table if not exists reviews (id integer primary key autoincrement, site text not null, item text not null, label text not null default '', name text not null, email text not null default '', rating integer not null, title text not null default '', body text not null, verified integer not null default 0, status text not null default 'pending', reply text not null default '', reply_at text, created_at text not null)",
  "create index if not exists reviews_item on reviews (site, item, status)",
  "create table if not exists pins (email text primary key, salt text not null, hash text not null, tries integer not null default 0, locked integer not null default 0, set_at text not null)",
  "create table if not exists pin_dev (email text not null, dev text not null, at integer not null, primary key (email, dev))",
  "create table if not exists workers (worker text primary key, scope text not null)",
  "create table if not exists repos (repo text primary key, scope text not null)",
  "create table if not exists approvals (token text primary key, scope text not null, project text not null, name text not null, template text not null, content text not null, note text not null default '', status text not null default 'open', decided_by text not null default '', decided_at text, created_by text not null default '', created_at text not null)",
  "create index if not exists approvals_project on approvals (scope, project, created_at)",
  // A project's preview link: the draft as last saved, at a private address that can be turned off or replaced.
  "create table if not exists previews (token text primary key, scope text not null, project text not null, name text not null, template text not null, content text not null, live integer not null default 1, created_by text not null default '', updated_at text not null)",
  "create unique index if not exists previews_project on previews (scope, project)",
  "create table if not exists approval_notes (id integer primary key autoincrement, token text not null, who text not null, body text not null, page text not null default '', kind text not null default 'comment', created_at text not null)",
  "create index if not exists approval_notes_token on approval_notes (token, id)",
  "create table if not exists settings (scope text not null, name text not null, value text not null, updated_at text not null, primary key (scope, name))",
  "create table if not exists customers (site text not null, ckey text not null, name text not null default '', phone text not null default '', email text not null default '', verified integer not null default 0, orders integer not null default 0, spent real not null default 0, points integer not null default 0, first_at text not null, last_at text not null, primary key (site, ckey))",
  "create table if not exists points (id integer primary key autoincrement, site text not null, ckey text not null, delta integer not null, why text not null default '', order_no text not null default '', at text not null)",
  "create index if not exists points_site_key on points (site, ckey, id)",
  // what a signed-in customer keeps about themselves beyond their name and contacts (their saved addresses)
  "create table if not exists profiles (site text not null, ckey text not null, data text not null default '{}', primary key (site, ckey))",
  "create table if not exists otps (k text primary key, hash text not null, expires integer not null, tries integer not null default 0, sent integer not null default 0)",
  "create table if not exists design_queries (id integer primary key autoincrement, studio text not null, name text not null default '', kind text not null default '', person text not null default '', phone text not null default '', email text not null default '', note text not null default '', answers text not null default '{}', copy text not null default '{}', logo text not null default '', pdf_name text not null default '', pdf text not null default '', status text not null default 'new', mail text not null default '', created_at text not null)",
  "create index if not exists design_queries_studio on design_queries (studio, id)",
  "create table if not exists design_drafts (studio text not null, id text not null, email text not null, name text not null default '', kind text not null default '', theme_id text not null default '', theme_name text not null default '', summary text not null default '', answers text not null default '{}', copy text not null default '{}', logo text not null default '', created_at text not null, updated_at text not null, primary key (studio, id))",
  "create index if not exists design_drafts_studio on design_drafts (studio, updated_at)",
  // DIY tracking: each submission's number (DIY_0001, counted per Studio), whose it is, and where it has got to (data: project,
  // approved, plan, payment, domain…). Kept after the submission becomes a project, so the customer can still follow it.
  "create table if not exists diy_track (studio text not null, num integer not null, qid integer not null default 0, email text not null, name text not null default '', kind text not null default '', data text not null default '{}', created_at text not null, updated_at text not null, primary key (studio, num))",
  "create index if not exists diy_track_q on diy_track (studio, qid)",
  // DIY website addresses (name.picaffectz.com): each served by forwarding to the site's own workers.dev address. "off" while
  // the website has its own domain connected (it comes back if the domain is removed); deleted with the project.
  "create table if not exists subdomains (host text primary key, studio text not null, num integer not null default 0, site text not null default '', target text not null, state text not null default 'on', created_at text not null)",
  "create index if not exists subdomains_order on subdomains (studio, num)",
  // The customer's change requests on a site Picaffectz edits for them (at most 3), and the Studio's replies.
  "create table if not exists diy_notes (id integer primary key autoincrement, studio text not null, num integer not null, who text not null default 'customer', body text not null, at text not null)",
  "create index if not exists diy_notes_num on diy_notes (studio, num, id)",
  // Sites with a database of their own (a D1 database "pcz-site-<site>" bound to this Worker as SITE_<site>): its content,
  // photos, orders, customers and visits live there. "copying" while being moved in, "ready" once the site uses it.
  "create table if not exists site_dbs (site text primary key, state text not null, at text not null)",
  "create table if not exists design_pics (studio text not null, ref integer not null, slot text not null, idx integer not null, data text not null, primary key (studio, ref, slot, idx))",
  "create table if not exists dq_rate (k text primary key, n integer not null, exp integer not null)",
  "create table if not exists payments (rz_order text primary key, site text not null, order_no text not null, amount integer not null, status text not null default 'created', created_at text not null)",
  "create index if not exists payments_site on payments (site, created_at)",
  // Customer Insights: the Studio's note on a customer's payment, whether it is taken off the list, and its refund (JSON: id, amount, status, at, by).
  "create table if not exists pay_records (studio text not null, ref text not null, note text not null default '', hidden integer not null default 0, refund text not null default '', updated_at text not null, updated_by text not null default '', primary key (studio, ref))",
  // Role Management: what each role may do in a Studio or on a site's admin page (privs: JSON of switches; a role with no row has its standard privileges),
  // and whose each project is (a project with no row belongs to the Studio's Administrators).
  "create table if not exists role_mgmt (scope text not null, role text not null, privs text not null default '{}', updated_at text not null, updated_by text not null default '', primary key (scope, role))",
  // A business's client area: what a signed-in customer and the business share with each other (a file kept in the
  // site's files under clients/<id>/, or a link), each with its own thread of comments (cleaned rich text).
  "create table if not exists client_docs (id integer primary key autoincrement, site text not null, ckey text not null, who text not null default 'customer', kind text not null default 'link', name text not null default '', url text not null default '', size integer not null default 0, order_no text not null default '', by_name text not null default '', at text not null)",
  "create index if not exists client_docs_site on client_docs (site, ckey, id)",
  "create table if not exists client_notes (id integer primary key autoincrement, site text not null, doc integer not null, who text not null default 'customer', by_name text not null default '', body text not null, at text not null)",
  "create index if not exists client_notes_doc on client_notes (site, doc, id)",
  // A site's provider access: the Studio's own people on a website's admin page. They sign in like its other people, but
  // the site's own people never see them in Role Management (only the Studio's people do).
  "create table if not exists studio_access (scope text not null, email text not null, primary key (scope, email))",
  "create table if not exists project_owners (scope text not null, project text not null, email text not null, at text not null, primary key (scope, project))",
  "create index if not exists project_owners_email on project_owners (scope, email)",
  // A GitHub Pages site whose admin page signs in by email through this database: which repository the site's people may change (with the kept GitHub token).
  "create table if not exists site_repos (site text primary key, repo text not null, studio text not null default '', at text not null)",
  // Photo searches (Unsplash or Pexels, with the owner's own key), kept 30 days so a theme's photos don't spend the hourly limit again.
  "create table if not exists photo_cache (k text primary key, v text not null, at integer not null)",
  // Built-in analytics: one row per page view a published site reports (only when its visitor allows analytics). No cookie and no
  // address is kept: vh is a hash of the visitor's address and browser with the day and this database's secret, so it counts
  // a visitor once a day and can't be followed from one day to the next. Rows older than about 13 months are removed.
  "create table if not exists hits (site text not null, day text not null, ts integer not null, path text not null default '/', ref text not null default '', src text not null default '', dev text not null default '', cc text not null default '', vh text not null default '')",
  "create index if not exists hits_site_day on hits (site, day)",
  // live analytics: the views newer than a moment, read without scanning the day
  "create index if not exists hits_site_ts on hits (site, ts)",
  // What visitors do on a page (built-in analytics): products seen in lists (imp) and added to the cart (cart), taps on call,
  // WhatsApp and email links, forms sent, links out (out). key: the product, number or site; pv: the page view it happened on.
  "create table if not exists events (site text not null, day text not null, ts integer not null, kind text not null, key text not null default '', vh text not null default '', pv text not null default '')",
  "create index if not exists events_site_day on events (site, day, kind)",
  // Analytics: the addresses (an owner's own computers) whose visits aren't counted, per site ("diy:<studio>" for the DIY Studio page). A JSON list.
  "create table if not exists an_ignore (site text primary key, ips text not null default '[]', updated_at text not null default '')",
  // Database Management: an expiry date set on a record (any collection); it's deleted once the date passes. rid is the
  // row's rowid in the database that holds it (a site's own database for its tables); grp/col/site say where it is.
  "create table if not exists db_expiry (grp text not null, col text not null, site text not null default '', rid integer not null, exp text not null, sid text not null, primary key (grp, col, site, rid))"
];
var CFDB_SCHEMA = CFDB_TABLES.join(";\n") + ";";
var CFDB_UPGRADES = [
  // hits: the page view's own id (pv), how long it was looked at (dur, seconds) and how far down it was read (depth, %).
  { name: "hits.engaged", probe: "select pv, dur, depth from hits limit 1", steps: [
    "alter table hits add column pv text not null default ''",
    "alter table hits add column dur integer not null default 0",
    "alter table hits add column depth integer not null default 0",
    "create index if not exists hits_pv on hits (site, pv)"
  ] },
  // members.name: the person's name, shown before their email in Role Management.
  { name: "photo_cache", probe: "select k from photo_cache limit 1", steps: ["create table if not exists photo_cache (k text primary key, v text not null, at integer not null)"] },
  { name: "members.name", probe: "select name from members limit 1", steps: ["alter table members add column name text not null default ''"] },
  { name: "enquiries.ref", probe: "select ref from enquiries limit 1", steps: [
    "alter table enquiries add column ref text generated always as (case when json_valid(data) then coalesce(nullif(json_extract(data, '$.order_no'), ''), nullif(json_extract(data, '$.reg_no'), ''), '') else '' end) virtual",
    "create index if not exists enquiries_ref on enquiries (site, ref)"
  ] }
];
var CFDB_VERSION = 215;
var CFDB_WORKER_NAME = "picaffectz-db";
var SITE_DB_PREFIX = "pcz-site-";
var siteDbName = (site) => SITE_DB_PREFIX + site;
var siteDbBinding = (site) => "SITE_" + site.replace(/-/g, "_");
var SITE_TABLES = { files: "scope", chunks: "scope", enquiries: "site", stock: "site", stock_log: "site", carts: "site", reviews: "site", customers: "site", points: "site", profiles: "site", hits: "site", events: "site", payments: "site", client_docs: "site", client_notes: "site" };
var MEDIA_BINDING = "MEDIA";
var isSiteMedia = (scope, path) => /^site:[a-z0-9][a-z0-9-]*$/.test(scope) && /^assets\/(?!data\/)/.test(path) && /\.(png|jpe?g|webp|gif|avif|svg|ico|bmp|mp4|webm|mov|m4v|ogv|mp3|wav|ogg|m4a|pdf|woff2?|ttf|otf)$/i.test(path);
var mediaKey = (scope, path) => "sites/" + scope.slice(5) + "/" + path;

// src/lib/invoicecfg.ts
var GST_RATES = [5, 12, 18, 28];
var line = (v, n) => typeof v === "string" ? v.replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, n) : "";
var lines = (v, n) => typeof v === "string" ? v.replace(/[<>\u0000-\u0009\u000b-\u001f]/g, "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 4).join("\n").slice(0, n) : "";
function cleanInvoice(x) {
  if (!x || typeof x !== "object") return void 0;
  const o = {};
  const name = line(x.name, 80), address = lines(x.address, 240), contact = line(x.contact, 120), note = lines(x.note, 300);
  if (name) o.name = name;
  if (address) o.address = address;
  if (contact) o.contact = contact;
  if (note) o.note = note;
  if (x.gst === true) o.gst = true;
  const gstin = line(x.gstin, 15).toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (gstin) o.gstin = gstin;
  if (GST_RATES.includes(+x.rate)) o.rate = +x.rate;
  if (x.igst === true) o.igst = true;
  const prefix = line(x.prefix, 12).replace(/[^\w/-]/g, "");
  if (prefix) o.prefix = prefix;
  if (x.style === "classic" || x.style === "modern") o.style = x.style;
  if (typeof x.color === "string" && /^#[0-9a-f]{6}$/i.test(x.color)) o.color = x.color.toLowerCase();
  return Object.keys(o).length ? o : void 0;
}

// src/lib/diyplans.ts
var DIY_PRICES = {
  self: { portfolio: 500, store: 1e3, restaurant: 1e3, business: 1e3, events: 500 },
  studio: { portfolio: 1e3, store: 1500, restaurant: 1500, business: 1500, events: 1e3 }
};
var DIY_NOTES_MAX = 3;
var DIY_PKGS = ["basic", "pro", "ultimate"];
var DIY_PKG_NAME = { basic: "Basic", pro: "Pro", ultimate: "Ultimate" };
var DIY_PKG_PRICES = {
  basic: { portfolio: 0, store: 0, restaurant: 0, business: 0, events: 0 },
  pro: { portfolio: 300, store: 500, restaurant: 500, business: 500, events: 300 },
  ultimate: { portfolio: 700, store: 1e3, restaurant: 1e3, business: 1e3, events: 700 }
};
var DIY_PKG_THEMES = { basic: 1, pro: 3, ultimate: 7 };
var pkgThemes = (v, p) => {
  const n = v?.themes?.[p];
  return n === 0 || n === 1 || n === 3 || n === 7 ? n : DIY_PKG_THEMES[p];
};
var DIY_KINDS = ["portfolio", "store", "restaurant", "business", "events"];
function cleanDiyPrices(x) {
  if (!x || typeof x !== "object") return void 0;
  const o = {};
  for (const plan of ["self", "studio"]) for (const k of DIY_KINDS) {
    const v = Math.round(+x?.[plan]?.[k]);
    if (Number.isFinite(v) && v >= 1 && v <= 1e6) (o[plan] ||= {})[k] = v;
  }
  for (const p of DIY_PKGS) for (const k of DIY_KINDS) {
    const raw = x?.pkg?.[p]?.[k];
    if (raw === void 0 || raw === null || raw === "") continue;
    const v = Math.round(+raw);
    if (Number.isFinite(v) && v >= 0 && v <= 1e6) ((o.pkg ||= {})[p] ||= {})[k] = v;
  }
  return Object.keys(o).length ? o : void 0;
}
var COUPON_PCTS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
var couponCode = (v) => {
  const c = String(v ?? "").trim().toUpperCase().replace(/[\s-]/g, "");
  return /^[A-Z0-9]{3,20}$/.test(c) ? c : "";
};
function cleanDiyCoupons(x) {
  if (!Array.isArray(x)) return void 0;
  const out = [];
  for (const r of x) {
    const code = couponCode(r?.code), pct = Math.round(+r?.pct);
    if (code && COUPON_PCTS.includes(pct) && !out.some((o) => o.code === code)) out.push({ code, pct });
    if (out.length >= 50) break;
  }
  return out.length ? out : void 0;
}
var couponOff = (total, pct) => {
  const off = pct >= 100 ? total : Math.max(0, Math.min(total - 1, Math.round(total * pct / 100)));
  return { off, pay: total - off };
};
var diyPrice = (plan, kind, own) => own?.[plan]?.[kind] || DIY_PRICES[plan]?.[kind] || 0;
var diyPkgPrice = (p, kind, own) => {
  const v = own?.pkg?.[p]?.[kind];
  return typeof v === "number" ? v : DIY_PKG_PRICES[p]?.[kind] ?? 0;
};
var isPkg = (x) => x === "basic" || x === "pro" || x === "ultimate";

// src/lib/diylook.ts
var DIY_WORDS = {
  welcome: ["Welcome message", "Welcome \u{1F44B} I'm the {brand} design assistant. Answer a few quick questions and your website takes shape as we go. It's only a preview."],
  typeOwn: ["Line above the first answer box", "or type your own"],
  writing: ["While the text is being written", "Writing a short line about each of your topics\u2026"],
  readyTitle: ["Heading when the preview is ready", "Your preview is ready"],
  readyText: ["Text under that heading", "It isn't published. Connect with us to finish it together: your own photos, your address on the web, payment and any extra features."],
  viewBtn: ["Button: open the preview", "View my preview"],
  connectBtn: ["Button: get in touch", "Connect with Picaffectz"],
  anotherBtn: ["Button: start a new design", "Design another"],
  footnote: ["Small line under the buttons", "Preview only. Nothing is published or charged."],
  previewBtn: ["Header button: preview", "Preview"],
  restartBtn: ["Header button: start again", "Start again"],
  skipBtn: ["Button: skip a question", "Skip"],
  stBasic: ["Steps strip: 1st stage", "Basic info"],
  stLook: ["Steps strip: 2nd stage", "Look"],
  stDetails: ["Steps strip: 3rd stage", "Details"],
  stContact: ["Steps strip: 4th stage", "Contact"],
  stPreview: ["Steps strip: last stage", "Preview"]
};
var DIY_FONTS = ["Manrope", "Inter", "DM Sans", "Plus Jakarta Sans", "Figtree", "Outfit", "Sora", "Space Grotesk", "Work Sans", "Nunito Sans", "Poppins", "IBM Plex Sans", "Bricolage Grotesque", "Syne", "Unbounded", "Fraunces", "Playfair Display", "DM Serif Display", "Lora", "Source Serif 4"];
var DIY_BUBBLES = [["", "Soft (standard)"], ["round", "Rounded pill"], ["square", "Square"], ["tail", "Speech bubble with a tail"], ["outline", "Outlined"], ["glass", "Frosted glass"], ["minimal", "Minimal (assistant as plain text)"], ["bar", "Card with an accent bar"], ["crayon", "Crayon drawing"], ["sketch", "Pen sketch"], ["tech", "Technical drawing"]];
var HEX = /^#[0-9a-f]{6}$/i;
var PIC = /^(data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+|https:\/\/[^\s<>"']{3,400})$/;
var tx = (v, n) => typeof v === "string" ? v.replace(/[<>]/g, "").trim().slice(0, n) : "";
var num = (v, lo, hi) => Number.isFinite(+v) && v !== "" && v != null && +v >= lo ? Math.min(hi, Math.round(+v)) : void 0;
function cleanDiyLook(x) {
  const o = {};
  if (!x || typeof x !== "object") return o;
  if (x.ui && typeof x.ui === "object") {
    const s = x.ui, u = {};
    if (s.mode === "light" || s.mode === "dark") u.mode = s.mode;
    if (typeof s.accent === "string" && HEX.test(s.accent)) u.accent = s.accent.toLowerCase();
    if (typeof s.header === "string" && HEX.test(s.header)) u.header = s.header.toLowerCase();
    if (typeof s.btn === "string" && HEX.test(s.btn)) u.btn = s.btn.toLowerCase();
    if (typeof s.field === "string" && HEX.test(s.field)) u.field = s.field.toLowerCase();
    if (typeof s.chip === "string" && HEX.test(s.chip)) u.chip = s.chip.toLowerCase();
    if (DIY_BUBBLES.some(([k]) => k && k === s.bubble)) u.bubble = s.bubble;
    for (const k of ["frame", "steps", "aura", "glowBub", "glowField", "glowBtn"]) if (s[k] === true) u[k] = true;
    if (typeof s.glow2 === "string" && HEX.test(s.glow2)) u.glow2 = s.glow2.toLowerCase();
    if (s.glowSpeed === "slow" || s.glowSpeed === "fast") u.glowSpeed = s.glowSpeed;
    if (DIY_FONTS.includes(s.font)) u.font = s.font;
    if (DIY_FONTS.includes(s.head)) u.head = s.head;
    if (s.radius === "sharp" || s.radius === "round") u.radius = s.radius;
    if (typeof s.preset === "string" && /^[a-z]{2,20}$/.test(s.preset)) u.preset = s.preset;
    if (s.width === "narrow" || s.width === "wide") u.width = s.width;
    if (s.flow === "focus") u.flow = "focus";
    if (s.pal === true) {
      u.pal = true;
      if (typeof s.palette === "string" && /^[a-z]{2,20}$/.test(s.palette)) u.palette = s.palette;
    }
    if (typeof s.logo === "string" && s.logo.length <= 14e4 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s.logo)) u.logo = s.logo;
    if (tx(s.name, 40)) u.name = tx(s.name, 40);
    if (tx(s.tag, 60)) u.tag = tx(s.tag, 60);
    if (Object.keys(u).length) o.ui = u;
  }
  if (x.words && typeof x.words === "object") {
    const w = {};
    for (const k of Object.keys(DIY_WORDS)) {
      const v = tx(x.words[k], 400);
      if (v && v !== DIY_WORDS[k][1]) w[k] = v;
    }
    if (Object.keys(w).length) o.words = w;
  }
  if (x.qorder && typeof x.qorder === "object") {
    const q = {};
    for (const g of ["basics", "portfolio", "store", "business", "restaurant", "events"]) {
      const l = Array.isArray(x.qorder[g]) ? [...new Set(x.qorder[g].filter((id) => typeof id === "string" && /^[a-z]{1,20}$/.test(id)))].slice(0, 80) : [];
      if (l.length) q[g] = l;
    }
    if (Object.keys(q).length) o.qorder = q;
  }
  if (x.bg && typeof x.bg === "object") {
    const s = x.bg, b = {}, pic = (v) => typeof v === "string" && v.length <= 14e4 && PIC.test(v) ? v : "";
    if (s.on === true) b.on = true;
    if (["image", "slides", "video", "anim", "pattern", "exploded"].includes(s.kind)) b.kind = s.kind;
    if (typeof s.color === "string" && HEX.test(s.color)) b.color = s.color.toLowerCase();
    if (pic(s.image)) b.image = pic(s.image);
    if (Array.isArray(s.slides)) {
      const l = s.slides.map(pic).filter(Boolean).slice(0, 4);
      if (l.length) b.slides = l;
    }
    if (num(s.slideSecs, 2, 12)) b.slideSecs = num(s.slideSecs, 2, 12);
    if (s.slideFx === "zoom" || s.slideFx === "slide") b.slideFx = s.slideFx;
    if (typeof s.videoUrl === "string" && /^https:\/\/[^\s<>"']{6,300}$/.test(s.videoUrl.trim())) b.videoUrl = s.videoUrl.trim();
    if (s.videoOnce === true) b.videoOnce = true;
    if (s.videoControls === true) b.videoControls = true;
    if (typeof s.anim === "string" && /^[a-z0-9-]{1,24}$/.test(s.anim)) b.anim = s.anim;
    if (s.animSpeed === "slow" || s.animSpeed === "lively") b.animSpeed = s.animSpeed;
    if (num(s.animStrength, 20, 100)) b.animStrength = num(s.animStrength, 20, 100);
    if (typeof s.pattern === "string" && /^[a-z0-9-]{1,24}$/.test(s.pattern)) b.pattern = s.pattern;
    if (num(s.blur, 1, 30)) b.blur = num(s.blur, 1, 30);
    if (s.shade === "dark" || s.shade === "light") b.shade = s.shade;
    if (num(s.dim, 5, 90)) b.dim = num(s.dim, 5, 90);
    if (s.text === "light" || s.text === "dark" || s.text === "custom") b.text = s.text;
    if (typeof s.textColor === "string" && HEX.test(s.textColor)) b.textColor = s.textColor.toLowerCase();
    if (DIY_FONTS.includes(s.font)) b.font = s.font;
    if (s.fontFor === "head") b.fontFor = "head";
    if (["bold", "light", "italic", "bolditalic", "upper", "spaced"].includes(s.fontStyle)) b.fontStyle = s.fontStyle;
    if (Object.keys(b).length) o.bg = b;
  }
  return o;
}

// src/lib/feeds.ts
function feedSettings(c) {
  const f = c?.feeds && typeof c.feeds === "object" ? c.feeds : {}, tx2 = (v, n) => typeof v === "string" ? v.replace(/[<>]/g, "").trim().slice(0, n) : "";
  return { on: f.on === true, brand: tx2(f.brand, 70), condition: ["new", "refurbished", "used"].includes(f.condition) ? f.condition : "new", googleCategory: tx2(f.googleCategory, 200), country: /^[A-Z]{2}$/.test(String(f.country || "")) ? f.country : "IN", currency: /^[A-Z]{3}$/.test(String(f.currency || "")) ? f.currency : "", outOfStock: f.hideSoldOut !== true };
}
var feedsFor = (template) => template === "store" || template === "restaurant";
var SYMBOL = { "\u20B9": "INR", "$": "USD", "\u20AC": "EUR", "\xA3": "GBP", "\xA5": "JPY", "AED": "AED", "\u062F.\u0625": "AED", "S$": "SGD", "A$": "AUD", "C$": "CAD", "Rs": "INR", "Rs.": "INR" };
var num2 = (v) => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
};
var slugify = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
var plain = (s, n = 5e3) => String(s ?? "").replace(/<[^>]*>/g, " ").replace(/[*_#`>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
function feedItems(template, c, base, assets = base) {
  const s = feedSettings(c), brand = s.brand || plain(c?.brand?.name || c?.seo?.title, 70) || "Our shop";
  const pic = (p) => {
    const u = typeof p === "string" ? p : p && typeof p === "object" ? p.src || p.url || "" : "";
    return !u || u.startsWith("data:") ? "" : /^https?:\/\//.test(u) ? u : assets + u.replace(/^\/+/, "");
  };
  const out = [];
  if (template === "store") {
    const cur = s.currency || (/^[A-Z]{3}$/.test(c?.settings?.currency || "") ? c.settings.currency : "INR");
    const cats = new Map((Array.isArray(c?.categories) ? c.categories : []).map((x) => [String(x?.id), plain(x?.name, 120)]));
    for (const p of Array.isArray(c?.products) ? c.products : []) {
      if (!p || p.hidden === true || p.sample === true) continue;
      const slug2 = p.slug || slugify(p.name) || p.id, kinds = p.kindsOn && Array.isArray(p.kinds) ? p.kinds.map((k) => num2(k?.price)).filter(Boolean) : [];
      const price = kinds.length ? Math.min(...kinds) : num2(p.price), was = num2(p.compareAt);
      if (!price || !plain(p.name)) continue;
      const out0 = p.stock === "out" || p.stock === 0 || p.stock === "0";
      if (out0 && !s.outOfStock) continue;
      const imgs = (Array.isArray(p.images) ? p.images : [p.image]).map(pic).filter(Boolean);
      out.push({
        id: String(p.id || slug2),
        title: plain(p.name, 150),
        description: plain(p.description || p.short || p.name),
        link: base + "product.html?p=" + encodeURIComponent(slug2),
        image: imgs[0] || "",
        images: imgs.slice(1, 10),
        price: was > price ? was : price,
        sale: was > price ? price : void 0,
        currency: cur,
        available: !out0,
        brand,
        condition: s.condition || "new",
        category: cats.get(String(p.category)) || plain(p.category, 120),
        googleCategory: s.googleCategory || ""
      });
    }
  } else if (template === "restaurant") {
    const sym = String(c?.food?.currency || "").trim(), cur = s.currency || SYMBOL[sym] || (/^[A-Z]{3}$/.test(sym) ? sym : "INR");
    const link = base + (c?.ordering?.on ? "order.html" : "");
    for (const cat of Array.isArray(c?.food?.categories) ? c.food.categories : []) {
      for (const d of Array.isArray(cat?.items) ? cat.items : []) {
        if (!d || !plain(d.name)) continue;
        const vs = Array.isArray(d.variants) ? d.variants.map((v) => num2(v?.price)).filter(Boolean) : [], price = vs.length ? Math.min(...vs) : num2(d.price);
        if (!price) continue;
        if (d.soldOut && !s.outOfStock) continue;
        const id = slugify(cat.name) + "-" + slugify(d.name), img = pic(d.image) || pic(cat.image);
        out.push({
          id,
          title: plain(d.name, 150),
          description: plain([d.desc, d.diet === "veg" ? "Vegetarian." : d.diet === "vegan" ? "Vegan." : "", d.allergens ? "Contains: " + d.allergens + "." : ""].filter(Boolean).join(" ")) || plain(d.name),
          link: link + "#" + id,
          image: img,
          images: [],
          price,
          currency: cur,
          available: !d.soldOut,
          brand,
          condition: "new",
          category: plain(cat.name, 120),
          googleCategory: s.googleCategory || "Food, Beverages & Tobacco > Food Items"
        });
      }
    }
  }
  return out;
}
var esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
var money = (n, cur) => `${n.toFixed(2)} ${cur}`;
function googleFeed(items, c, base) {
  const s = feedSettings(c), ship = c?.settings && typeof c.settings === "object" ? c.settings : {}, fee = Number(ship.shippingFee);
  const title = plain(c?.brand?.name || c?.seo?.title, 150) || "Products";
  const rows = items.map((i) => [
    `<g:id>${esc(i.id)}</g:id>`,
    `<g:title>${esc(i.title)}</g:title>`,
    `<g:description>${esc(i.description)}</g:description>`,
    `<g:link>${esc(i.link)}</g:link>`,
    i.image ? `<g:image_link>${esc(i.image)}</g:image_link>` : "",
    ...i.images.map((x) => `<g:additional_image_link>${esc(x)}</g:additional_image_link>`),
    `<g:availability>${i.available ? "in_stock" : "out_of_stock"}</g:availability>`,
    `<g:price>${money(i.price, i.currency)}</g:price>`,
    i.sale ? `<g:sale_price>${money(i.sale, i.currency)}</g:sale_price>` : "",
    `<g:brand>${esc(i.brand)}</g:brand>`,
    `<g:condition>${i.condition}</g:condition>`,
    `<g:identifier_exists>no</g:identifier_exists>`,
    i.category ? `<g:product_type>${esc(i.category)}</g:product_type>` : "",
    i.googleCategory ? `<g:google_product_category>${esc(i.googleCategory)}</g:google_product_category>` : "",
    Number.isFinite(fee) && fee >= 0 && ship.shippingFee !== void 0 ? `<g:shipping><g:country>${s.country}</g:country><g:price>${money(Number(ship.freeShippingOver) > 0 && i.price >= Number(ship.freeShippingOver) ? 0 : fee, i.currency)}</g:price></g:shipping>` : ""
  ].filter(Boolean).join("")).map((r) => `<item>${r}</item>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>${esc(title)}</title><link>${esc(base)}</link><description>${esc(title)} products</description>
${rows.join("\n")}
</channel></rss>
`;
}
function metaFeed(items) {
  const cols = ["id", "title", "description", "availability", "condition", "price", "sale_price", "link", "image_link", "additional_image_link", "brand", "product_type", "google_product_category"];
  const q = (v) => /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  const rows = items.map((i) => [i.id, i.title, i.description, i.available ? "in stock" : "out of stock", i.condition, money(i.price, i.currency), i.sale ? money(i.sale, i.currency) : "", i.link, i.image, i.images.join(","), i.brand, i.category, i.googleCategory].map((v) => q(String(v ?? ""))).join(","));
  return [cols.join(","), ...rows].join("\n") + "\n";
}

// src/lib/head.ts
function siteBase(c, fallback = "") {
  const u = String(c?.seo?.siteUrl || fallback || "").trim();
  return /^https?:\/\/[^\s"<>]+$/i.test(u) ? u.replace(/\/?$/, "/") : "";
}

// src/lib/roles.ts
var ROLES = [
  { id: "owner", label: "Administrator", hint: "Everything, including Role Management. Sees everyone's projects." },
  { id: "member", label: "Manager", hint: "Runs their own projects and publishes them." },
  { id: "developer", label: "Developer", hint: "Builds and publishes their own projects, including to GitHub." },
  { id: "tester", label: "Tester (QA)", hint: "Works on their own projects to try things; doesn't publish." },
  { id: "demo", label: "Demo", hint: "A saved sandbox of their own that can never be published." }
];
var isCustomRole = (r) => /^c-[a-z0-9][a-z0-9-]{0,39}$/.test(String(r || ""));
var isAdminRole = (r) => r === "owner" || r === "partner";
var ROLE_IDS = ROLES.map((r) => r.id);
var PRIVS = [
  { key: "publishCf", label: "Publish to Cloudflare or another host", group: "Publishing", where: "both", hint: "Every way of publishing except GitHub." },
  { key: "publishGh", label: "Publish to GitHub", group: "Publishing", where: "both" },
  { key: "export", label: "Export or import a ZIP", group: "Publishing", where: "studio" },
  { key: "new", label: "Create projects", group: "Projects", where: "studio" },
  { key: "duplicate", label: "Duplicate projects", group: "Projects", where: "studio" },
  { key: "delete", label: "Delete projects", group: "Projects", where: "studio" },
  { key: "themes", label: "Themes gallery", group: "Features", where: "studio" },
  { key: "analytics", label: "Analytics (visits to the sites)", group: "Features", where: "studio" },
  { key: "design", label: "DIY Studio and its submissions", group: "Features", where: "studio" },
  { key: "approve", label: "Share for approval", group: "Features", where: "studio" },
  { key: "festival", label: "Festival overlay", group: "Features", where: "studio" },
  { key: "shared", label: "Change shared Studio settings", group: "Settings", where: "studio", hint: "Customize, DIY Studio settings, Themes and Menus. Hostings, sign-in, updates and Role Management stay with Administrators." },
  { key: "diyset", label: "DIY Studio settings", group: "Settings", where: "studio", hint: "Settings \u2192 DIY Studio: its look, questions, prices and payments." },
  { key: "hostings", label: "Hostings", group: "Settings", where: "studio", hint: "Settings \u2192 Hostings: hosting accounts, the Cloudflare accounts kept for publishing, and where each site is hosted." },
  { key: "migration", label: "Migration", group: "Settings", where: "studio", hint: "Settings \u2192 Migration: moving the Studio and its sites between accounts." },
  { key: "dbm", label: "Database Management", group: "Settings", where: "studio", hint: "Settings \u2192 Database Management: every record in the Studio's database, including deleting records." },
  { key: "roles", label: "Role Management", group: "Settings", where: "studio", hint: "Add and remove people and change what roles can do. Never makes or changes Administrators, or changes its own role." },
  { key: "payments", label: "Customer Insights", group: "Settings", where: "studio", hint: "The Customer Insights menu in the header: see customers' payments, add notes, take finished ones off the list, and refund." },
  { key: "edit", label: "Edit and save the site's content", group: "This site", where: "site" },
  { key: "orders", label: "Orders, enquiries and customers", group: "This site", where: "site" },
  { key: "settings", label: "Backup and advanced setup panels", group: "This site", where: "site" }
];
var ALL = () => Object.fromEntries(PRIVS.map((p) => [p.key, true]));
var only = (...on) => Object.fromEntries(PRIVS.map((p) => [p.key, on.includes(p.key)]));
var DEFAULT_PRIVS = {
  owner: ALL(),
  partner: ALL(),
  member: only("publishCf", "publishGh", "export", "new", "duplicate", "delete", "themes", "analytics", "design", "approve", "festival", "edit", "orders", "settings"),
  developer: only("publishCf", "publishGh", "export", "new", "duplicate", "delete", "themes", "analytics", "design", "festival", "edit", "settings"),
  tester: only("export", "new", "duplicate", "themes", "design", "festival", "edit", "orders"),
  demo: only("new", "themes", "edit")
};
var NEVER = { demo: ["publishCf", "publishGh", "export", "shared", "approve"] };
function privsOf(role, saved) {
  if (isAdminRole(role)) return ALL();
  const base = DEFAULT_PRIVS[String(role)] || only(), out = { ...base };
  if (saved && typeof saved === "object") {
    for (const p of PRIVS) if (typeof saved[p.key] === "boolean") out[p.key] = saved[p.key];
  }
  for (const k of NEVER[String(role)] || []) out[k] = false;
  return out;
}
function cleanPrivs(role, x) {
  const o = {};
  for (const p of PRIVS) if (typeof x?.[p.key] === "boolean") o[p.key] = (NEVER[role] || []).includes(p.key) ? false : x[p.key];
  return o;
}
var userKey = (email) => String(email || "").trim().toLowerCase().replace(/@/g, "_at_").replace(/[^a-z0-9._-]/g, "_").slice(0, 120);
function fileRule(path, myKey, shared) {
  const p = String(path || "");
  if (p === "studio.json") return { read: "strip", write: false };
  if (p.startsWith("users/")) {
    const mine = p.startsWith("users/" + myKey + "/");
    return { read: mine, write: mine };
  }
  const m = /^projects\/([^/]+)\//.exec(p);
  if (m) return { read: false, write: false, project: m[1] };
  return { read: true, write: shared };
}

// src/lib/mailtpl.ts
var ORDER_VARS = [["name", "the customer's name"], ["order", "the order number"], ["total", "the order's total"], ["site", "your site's name"], ["when", "delivery or pickup time"]];
var ORDER_SAMPLE = { name: "Asha Verma", order: "#1042", total: "\u20B91,480", site: "Your site", when: "Delivery, today 7:30 pm", items: "\u2022 2 \xD7 Sample item one\n\u2022 1 \xD7 Sample item two", courier: "Delhivery", tracking: "DL123456789IN", tracklink: "https://example.com/track/DL123456789IN" };
var DETAILS_SAMPLE = "Name: Asha Verma\nEmail: asha@example.com\nPhone: 98765 43210\nMessage: Hello, I'd like to know more.";
var status = (label, head, was, foot) => ({ label, vars: ORDER_VARS, blocks: [["items", "the list of items"]], subject: `Your order {order} ${was}`, std: `# ${head}

Hi {name}, your order {order} from {site} ${was}.${foot ? `

{muted:${foot}}` : ""}`, sample: ORDER_SAMPLE });
var MAIL_KINDS = {
  signin: {
    label: "Sign-in code email",
    vars: [["site", "your site's name"], ["email", "the address signing in"]],
    blocks: [["code", "the 6-digit code, large"]],
    subject: "Your sign-in code",
    std: "# Your sign-in code\n\nEnter this code to sign in to {site}:\n\n{code}\n\n{muted:It works for 10 minutes. If you didn't ask for it, ignore this email.}",
    sample: { site: "Your site", email: "you@example.com", code: "482 913" }
  },
  order: {
    label: "Order confirmation to the customer",
    vars: ORDER_VARS,
    blocks: [["items", "the list of items"]],
    subject: "Thanks for your order {order}",
    std: "# We've got your order\n\nHi {name},\n\nThanks for your order {order} from {site}. We've received it and will get it ready soon.\n\nOrder total: **{total}**\n\n{muted:Your order}\n\n{items}\n\n{muted:Questions? Just reply to this email.}",
    sample: ORDER_SAMPLE
  },
  orderOwner: {
    label: "New-order email to you",
    vars: [["name", "the customer's name"], ["order", "the order number"], ["total", "the order's total"], ["site", "your site's name"], ["email", "the customer's email"]],
    blocks: [["details", "everything the customer filled in"]],
    subject: "New order {order} ({total}) from {name}",
    std: "New order **{order}** on the {site} website.\n\n{details}\n\n{muted:It is also saved under Purchased orders in the site's admin page.}",
    sample: { ...ORDER_SAMPLE, email: "asha@example.com", details: "Name: Asha Verma\nPhone: 98765 43210\nOrder: #1042\nTotal: \u20B91,480\nItems: 2 \xD7 Sample item one, 1 \xD7 Sample item two" }
  },
  shipped: {
    label: "Shipped email",
    vars: [...ORDER_VARS, ["courier", "the courier's name"], ["tracking", "the tracking number"], ["tracklink", "the tracking page's address"]],
    blocks: [["items", "the list of items"]],
    subject: "Your order {order} has shipped",
    std: "# Your order is on its way\n\nHi {name}, your order {order} from {site} has shipped with {courier}.\n\nTracking number: `{tracking}`\n\n[[Track your parcel]]({tracklink})\n\n{muted:Thank you for shopping with us.}",
    sample: ORDER_SAMPLE
  },
  "status.ready": status("Order ready email", "Your order is ready", "is ready", "Thank you!"),
  "status.out": status("Out for delivery email", "On its way to you", "is out for delivery", "Thank you!"),
  "status.done": status("Order complete email", "Order complete", "is complete", "Thank you for choosing us."),
  "status.cancelled": status("Order cancelled email", "Order cancelled", "was cancelled", "If you didn't ask for this, just reply to this email."),
  enquiry: {
    label: "Enquiry email to you",
    vars: [["name", "the visitor's name"], ["email", "the visitor's email"], ["site", "your site's name"], ["page", "the page the form was on"]],
    blocks: [["details", "everything the visitor filled in"]],
    subject: "New enquiry from {name}",
    std: "New enquiry from the {site} website.\n\n{details}\n\n{muted:It is also saved under Enquiries in the site's admin page.}",
    sample: { name: "Asha Verma", email: "asha@example.com", site: "Your site", page: "Contact", details: DETAILS_SAMPLE }
  },
  reply: {
    label: "Thank-you email to the visitor",
    vars: [["name", "the visitor's name"], ["site", "your site's name"]],
    blocks: [["details", "a copy of what they sent"]],
    subject: "Thank you for contacting {site}",
    std: "Hi {name},\n\nThank you for your message. We have received it and will get back to you soon.\n\n{site}",
    sample: { name: "Asha Verma", email: "asha@example.com", site: "Your site", page: "Contact", details: DETAILS_SAMPLE }
  },
  // ---- The Studio's own emails (Settings → Project defaults → Studio), kept in the Studio's public/emails.json.
  studioSignin: {
    label: "Studio sign-in code",
    vars: [["studio", "your Studio's name"], ["email", "the address signing in"]],
    blocks: [["code", "the 6-digit code, large"]],
    subject: "Your sign-in code",
    std: "# Your sign-in code\n\nEnter this code to sign in to {studio}:\n\n{code}\n\n{muted:It works for 10 minutes. If you didn't ask for it, ignore this email.}",
    sample: { studio: "Picaffectz Studio", email: "you@example.com", code: "482 913" }
  },
  diyCode: {
    label: "DIY Studio: email code",
    vars: [["studio", "your Studio's name"], ["email", "the visitor's email"], ["code", "the code, as words (for the subject)"]],
    blocks: [["code", "the 6-digit code, large"]],
    subject: "{code} is your code for {studio}",
    std: "Your code to confirm this email address for {studio}:\n\n{code}\n\n{muted:It works for 10 minutes. If you didn't ask for it, ignore this email.}",
    sample: { studio: "Picaffectz", email: "asha@example.com", code: "482 913" }
  },
  diyRequest: {
    label: "New website request (to you)",
    vars: [["person", "the visitor's name"], ["email", "the visitor's email"], ["phone", "the visitor's phone"], ["name", "the website's name"], ["type", "the kind of website"], ["studio", "your Studio's name"]],
    blocks: [["details", "everything the visitor sent"]],
    subject: "New website request: {name} ({type})",
    std: "**{person}** designed a website on your DIY Studio page and wants to take it forward.\n\n{details}\n\n{muted:Open Projects \u2192 DIY Studio Query in your Studio to see the preview.}",
    sample: { person: "Asha Verma", email: "asha@example.com", phone: "98765 43210", name: "Asha's Bakery", type: "Restaurant & caf\xE9", studio: "Picaffectz", details: "Name: Asha Verma\nPhone: 98765 43210\nEmail: asha@example.com\nType: Restaurant & caf\xE9\nWebsite name: Asha's Bakery\nCity: Pune\nNote: Can we add online orders?" }
  },
  review: {
    label: "Design approval or comment",
    vars: [["who", "who answered"], ["action", "approved / asked for changes to / commented on"], ["project", "the project's name"], ["studio", "your Studio's name"]],
    blocks: [["note", "what they wrote"]],
    subject: "{who} {action} {project}",
    std: "# {who} {action} {project}\n\n{note}\n\n{muted:Open the project in your Studio \u2192 Share for approval to read it and reply.}",
    sample: { who: "Asha Verma", action: "asked for changes to", project: "Asha's Bakery", studio: "Picaffectz", note: "Please make the logo bigger and use our green." }
  },
  // ---- DIY Studio emails (Settings → Project defaults → DIY): to the customer and to you.
  diyReceipt: {
    label: "Request received",
    vars: [["person", "the customer's name"], ["name", "the website's name"], ["code", "the request number, like DIY_0012"], ["num", "the request number's digits"], ["type", "the kind of website"], ["studio", "your Studio's name"], ["link", "the tracking page's address"]],
    blocks: [["track", "a \u201CTrack my website\u201D button"]],
    subject: "Your website request {code}: {name}",
    std: "Hi {person},\n\nThank you for designing **{name}** with {studio}. We have your request.\n\nYour request number: **{code}**\n\n{track}\n\n{muted:You can also open the DIY page, press Track my web and enter {num} with this email address. You'll see your design and where it has got to.}",
    sample: { person: "Asha Verma", name: "Asha's Bakery", code: "DIY_0012", num: "12", type: "Restaurant & caf\xE9", studio: "Picaffectz", link: "https://example.com/track", track: "Track my website" }
  },
  diyPaid: {
    label: "Payment received",
    vars: [["name", "the website's name"], ["code", "the request number"], ["amount", "what they paid"], ["what", "what happens from now on"], ["studio", "your Studio's name"], ["admin", "the site's admin page address (Self edit)"], ["link", "the tracking page's address"]],
    blocks: [["admin", "a line with their admin page (Self edit only)"], ["track", "an \u201COpen your tracking page\u201D link"]],
    subject: "Payment received for {code}: {name}",
    std: "Thank you! We received **{amount}** for **{name}** ({code}). From now on {what}.\n\n{admin}\n\n{track}",
    sample: { name: "Asha's Bakery", code: "DIY_0012", amount: "\u20B94,999", what: "you edit it yourself", studio: "Picaffectz", admin: "https://example.com/admin", link: "https://example.com/track", track: "Open your tracking page", adminline: "" }
  },
  diyOnline: {
    label: "Website is online",
    vars: [["name", "the website's name"], ["code", "the request number"], ["url", "the website's address"], ["admin", "the admin page's address"], ["studio", "your Studio's name"]],
    blocks: [["adminnote", "how to edit it from the admin page"]],
    subject: "Your website is online: {name}",
    std: "Your website **{name}** is online at [{url}]({url}).\n\n{adminnote}\n\n\u2014 {studio}",
    sample: { name: "Asha's Bakery", code: "DIY_0012", url: "https://ashas.example.com", admin: "https://ashas.example.com/admin", studio: "Picaffectz", adminnote: "Edit it from your admin page: https://ashas.example.com/admin (sign in with this email)." }
  },
  diyApproved: {
    label: "Website approved",
    vars: [["name", "the website's name"], ["code", "the request number"], ["url", "the website's address"], ["studio", "your Studio's name"], ["link", "the tracking page's address"]],
    blocks: [["next", "what to do next"], ["track", "a button to the tracking page"]],
    subject: "{code}: your website is approved",
    std: "Good news: **{name}** is built and approved ({url}).\n\n{next}\n\n{track}",
    sample: { name: "Asha's Bakery", code: "DIY_0012", url: "https://ashas.example.com", studio: "Picaffectz", link: "https://example.com/track", next: "One last step: choose who edits it from now on, you or Picaffectz, on your tracking page.", track: "Choose and finish" }
  },
  diyReply: {
    label: "A reply about the website",
    vars: [["name", "the website's name"], ["code", "the request number"], ["studio", "your Studio's name"], ["link", "the tracking page's address"]],
    blocks: [["note", "what you wrote to them"], ["track", "an \u201COpen your tracking page\u201D link"]],
    subject: "{code}: a reply about your website",
    std: "About **{name}**:\n\n{note}\n\n{track}",
    sample: { name: "Asha's Bakery", code: "DIY_0012", studio: "Picaffectz", link: "https://example.com/track", note: "We have changed the opening hours as you asked.", track: "Open your tracking page" }
  },
  diyPaidOwner: {
    label: "Payment received (to you)",
    vars: [["name", "the website's name"], ["code", "the request number"], ["amount", "what they paid"], ["gateway", "the payment gateway"], ["plan", "Self edit, Assist or a switch"], ["email", "the customer's email"], ["payment", "the payment id"], ["result", "what the payment means"]],
    blocks: [],
    subject: "{code} paid: {amount} ({plan})",
    std: "**{name}** ({code}) paid **{amount}** through {gateway}: {result}\n\n{muted:{email} \xB7 payment {payment}}",
    sample: { name: "Asha's Bakery", code: "DIY_0012", amount: "\u20B94,999", gateway: "Razorpay", plan: "Self edit", email: "asha@example.com", payment: "pay_Abc123", result: "the customer edits it themselves." }
  },
  diyMore: {
    label: "More change requests bought (to you)",
    vars: [["name", "the website's name"], ["code", "the request number"], ["amount", "what they paid"], ["gateway", "the payment gateway"], ["count", "how many change requests"]],
    blocks: [],
    subject: "{code} bought {count} more change requests: {amount}",
    std: "**{name}** ({code}) paid **{amount}** through {gateway} for {count} more change requests.",
    sample: { name: "Asha's Bakery", code: "DIY_0012", amount: "\u20B9999", gateway: "Razorpay", count: "3" }
  },
  diyOnlineOwner: {
    label: "Website went online by itself (to you)",
    vars: [["name", "the website's name"], ["code", "the request number"], ["url", "the website's address"]],
    blocks: [],
    subject: "{code} is online by itself: {name}",
    std: "**{name}** ({code}, self edit) was built and published by itself at [{url}]({url}). It's now a project in your Studio.",
    sample: { name: "Asha's Bakery", code: "DIY_0012", url: "https://ashas.example.com" }
  },
  diyReleased: {
    label: "Submitted for release (to you)",
    vars: [["name", "the website's name"], ["code", "the request number"], ["email", "the customer's email"], ["url", "the website's address"]],
    blocks: [],
    subject: "{code} submitted for release: {name}",
    std: "{name} ({code}, {email}) submitted their website for release: {url}",
    sample: { name: "Asha's Bakery", code: "DIY_0012", email: "asha@example.com", url: "https://ashas.example.com" }
  },
  diyChange: {
    label: "Change request (to you)",
    vars: [["name", "the website's name"], ["code", "the request number"], ["email", "the customer's email"], ["n", "which request this is"], ["max", "how many they may send"], ["left", "how many are left"], ["files", "how many files came with it"]],
    blocks: [["note", "what they asked for"]],
    subject: "{code}: change request {n} of {max} ({name})",
    std: "**{name}** ({code}, {email}) asks:\n\n{note}\n\n{muted:{left} requests left. Reply from the project: Publish & tools \u2192 DIY settings.}",
    sample: { name: "Asha's Bakery", code: "DIY_0012", email: "asha@example.com", n: "1", max: "3", left: "2", files: "0", note: "Please change the phone number on the contact page." }
  },
  diyContent: {
    label: "Content sent (to you)",
    vars: [["name", "the website's name"], ["code", "the request number"], ["email", "the customer's email"], ["files", "how many files"], ["names", "the file names"], ["days", "how long the files are kept"]],
    blocks: [["note", "their notes"]],
    subject: "{code}: sent their content ({name})",
    std: "**{name}** ({code}, {email}) sent their content for the website: {files} files ({names}). The files are kept for {days} days.\n\n{note}\n\n{muted:See it on the project's card in your Studio: Client details.}",
    sample: { name: "Asha's Bakery", code: "DIY_0012", email: "asha@example.com", files: "2", names: "menu.pdf, logo.png", days: "30", note: "Here is everything for the site." }
  },
  diyRefund: {
    label: "Refund made (to you)",
    vars: [["staff", "who made the refund"], ["amount", "the amount refunded"], ["customer", "the customer's name"], ["code", "the request number"], ["what", "what the payment was for"], ["gateway", "the payment gateway"], ["refundId", "the gateway's refund id"], ["status", "the refund's status"]],
    blocks: [],
    subject: "{code} refunded {amount} through {gateway}",
    std: "{staff} refunded **{amount}** of {customer}'s payment ({code}, {what}) through {gateway}. Refund id: {refundId} ({status}). It goes back to where the money came from, usually within 5\u20137 working days.",
    sample: { staff: "you@example.com", amount: "\u20B94,999", customer: "Asha Verma", code: "DIY_0012", what: "Self edit", gateway: "Razorpay", refundId: "rfnd_Abc123", status: "processed" }
  },
  diyWaiting: {
    label: "Waiting for the hosting account (to you)",
    vars: [["name", "the website's name"], ["code", "the request number"]],
    blocks: [],
    subject: "{code} is waiting: self-edit account not connected",
    std: "{name} ({code}) is paid for self edit, but it can't be put online by itself: the Studio's database keeps no token for the self-edit websites' Cloudflare account (Client Shared Picaffectz). Keep that account's token in Settings \u2192 Hostings \u2192 Publish from any device; the customer's tracking page then finishes it.",
    sample: { name: "Asha's Bakery", code: "DIY_0012" }
  }
};
var dP = (t) => `<p style="margin:0 0 18px;font-size:18px;line-height:1.55;color:#444">${t}</p>`;
var dM = (t) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.5;color:#777">${t}</p>`;
var dPill = (t, size = 40, gap = 12) => `<div style="background:#3b3a78;color:#e8e8e8;border-radius:10px;text-align:center;padding:26px 12px;margin:22px 0;font:700 ${size}px/1.1 Consolas,Menlo,ui-monospace,monospace;letter-spacing:${gap}px">${t}</div>`;
var dFrame = (heading, ...parts) => `<!doctype html>
<html><body style="margin:0;padding:0;background:#dfdfdf">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#dfdfdf;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#e4e4e4;border-radius:16px;overflow:hidden;font-family:'Segoe UI',system-ui,Arial,sans-serif;color:#222">
<tr><td style="padding:36px 44px 0"><div style="text-align:center">{logo}</div><div style="margin-top:18px;font-size:20px;font-weight:700">{studio}</div></td></tr>
<tr><td style="padding:14px 44px 36px"><h1 style="margin:18px 0 14px;font-size:30px;line-height:1.2;font-weight:700">${heading}</h1>
${parts.join("\n")}
</td></tr>
<tr><td style="background:#3d78b4;padding:26px 24px;text-align:center;color:#e6eefa;font-size:16px;line-height:1.55">Sent automatically by {studio} \u2022 Powered by Picaffectz Studio<br>Please do not reply to this email</td></tr>
</table></td></tr></table></body></html>`;
var DIY_LAYOUT = {
  diyCode: dFrame("Confirm your email", dP("Enter this code to confirm this email address for <b>{studio}</b>:"), dPill("{code}"), dM("It works for 10 minutes. If you didn't ask for it, ignore this email.")),
  diyReceipt: dFrame("We have your request", dP("Hi {person}, thank you for designing <b>{name}</b> with {studio}. We have your request."), dM("Your request number"), dPill("{code}", 34, 4), "{track}", dM("You can also open the DIY page, press Track my web and enter {num} with this email address. You'll see your design and where it has got to.")),
  diyPaid: dFrame("Payment received", dP("Thank you! We received <b>{amount}</b> for <b>{name}</b> ({code}). From now on {what}."), "{admin}", "{track}"),
  diyOnline: dFrame("Your website is online", dP('<b>{name}</b> is online at <a href="{url}" style="color:#2b5fae">{url}</a>.'), "{adminnote}", dM("\u2014 {studio}")),
  diyApproved: dFrame("Your website is approved", dP("Good news: <b>{name}</b> is built and approved ({url})."), "{next}", "{track}"),
  diyReply: dFrame("A reply about your website", dP("About <b>{name}</b>:"), "{note}", "{track}"),
  diyRequest: dFrame("New website request", dP("<b>{person}</b> designed a website on your DIY Studio page and wants to take it forward."), "{details}", dM("Open Projects \u2192 DIY Studio Query in your Studio to see the preview.")),
  diyPaidOwner: dFrame("Payment received", dP("<b>{name}</b> ({code}) paid <b>{amount}</b> through {gateway}: {result}"), dM("{email} \xB7 payment {payment}")),
  diyMore: dFrame("More change requests bought", dP("<b>{name}</b> ({code}) paid <b>{amount}</b> through {gateway} for {count} more change requests.")),
  diyOnlineOwner: dFrame("A website went online by itself", dP(`<b>{name}</b> ({code}, self edit) was built and published by itself at <a href="{url}" style="color:#2b5fae">{url}</a>. It's now a project in your Studio.`)),
  diyReleased: dFrame("Submitted for release", dP('<b>{name}</b> ({code}, {email}) submitted their website for release: <a href="{url}" style="color:#2b5fae">{url}</a>')),
  diyChange: dFrame("Change request {n} of {max}", dP("<b>{name}</b> ({code}, {email}) asks:"), "{note}", dM("{left} requests left. Reply from the project: Publish &amp; tools \u2192 DIY settings.")),
  diyContent: dFrame("Content received", dP("<b>{name}</b> ({code}, {email}) sent their content for the website: {files} files ({names}). The files are kept for {days} days."), "{note}", dM("See it on the project's card in your Studio: Client details.")),
  diyRefund: dFrame("Refund made", dP("{staff} refunded <b>{amount}</b> of {customer}'s payment ({code}, {what}) through {gateway}."), dM("Refund id: {refundId} ({status}). It goes back to where the money came from, usually within 5\u20137 working days.")),
  diyWaiting: dFrame("Waiting for the hosting account", dP("<b>{name}</b> ({code}) is paid for self edit, but it can't be put online by itself: the Studio's database keeps no token for the self-edit websites' Cloudflare account (Client Shared Picaffectz)."), dM("Keep that account's token in Settings \u2192 Hostings \u2192 Publish from any device; the customer's tracking page then finishes it."))
};
for (const [k, std] of Object.entries(DIY_LAYOUT)) {
  const K = MAIL_KINDS[k];
  K.std = std;
  K.diy = true;
  K.blocks = [...K.blocks.filter(([b]) => b !== "logo"), ["logo", "your Studio's logo"]];
}
var MAIL_TPL_MAX = 6e4;
var esc2 = (x) => String(x).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
var URL2 = '((?:https?:\\/\\/|mailto:)[^\\s)<>"]+)';
function inline(h) {
  return h.replace(/`([^`\n]+)`/g, '<code style="font:13px ui-monospace,Menlo,Consolas,monospace;background:#f1f2f5;border-radius:4px;padding:1px 5px">$1</code>').replace(new RegExp("\\[\\[([^\\]\\n]+)\\]\\]\\(" + URL2 + "\\)", "g"), '<a href="$2" style="display:inline-block;background:#111;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:600">$1</a>').replace(new RegExp("\\[([^\\]\\n]+)\\]\\(" + URL2 + "\\)", "g"), '<a href="$2" style="color:#2456d6">$1</a>').replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>").replace(/__([^_\n]+)__/g, "<u>$1</u>").replace(/~~([^~\n]+)~~/g, "<s>$1</s>").replace(/==([^=\n]+)==/g, '<mark style="background:#fff3a3;padding:0 2px">$1</mark>').replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<i>$2</i>").replace(/\{(small|muted|big):([^{}]*)\}/g, (_m, k, t) => `<span style="${k === "big" ? "font-size:19px;font-weight:600" : k === "small" ? "font-size:13px" : "font-size:13px;color:#667"}">${t}</span>`);
}
function sampleBlock(text) {
  const rows = text.split("\n").map((l) => {
    const i = l.indexOf(": ");
    return i > 0 ? `<tr><td style="padding:6px 14px 6px 0;color:#667;vertical-align:top;white-space:nowrap">${esc2(l.slice(0, i))}</td><td style="padding:6px 0">${esc2(l.slice(i + 2))}</td></tr>` : "";
  }).join("");
  return rows ? `<table style="border-collapse:collapse;margin:0 0 14px">${rows}</table>` : `<p style="margin:0 0 12px">${esc2(text).replace(/\n/g, "<br>")}</p>`;
}
var codeBlock = (code) => `<p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:0 0 14px">${esc2(code)}</p>`;
var logoImg = (src) => src ? `<img src="${esc2(src)}" alt="" width="64" style="display:block;margin:0 auto;width:64px;max-width:64px;height:auto;border:0">` : "";
var LOGO_SAMPLE = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M14 6l24 8v28l-24-8z" fill="#3b3a78"/><path d="M28 24l24 6v28L28 50z" fill="#3d78b4"/></svg>');
function sampleBlocks(kind, logo) {
  const K = MAIL_KINDS[kind], o = {};
  if (!K) return o;
  for (const [b] of K.blocks) o[b] = b === "code" ? codeBlock(K.sample.code || "000 000") : b === "logo" ? logoImg(logo || LOGO_SAMPLE) : b === "track" ? `<p style="margin:0 0 18px"><a href="#" style="display:inline-block;background:#3b3a78;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:8px">${esc2(K.sample.track || "Open")}</a></p>` : sampleBlock(K.sample[b] || "");
  return o;
}
function mailMarkup(src, vars, blocks = {}) {
  const fillLine = (s) => esc2(s).replace(/\{(\w+)\}/g, (m, k) => k in vars ? esc2(vars[k]).replace(/\n/g, "<br>") : m);
  const out = [];
  let para = [], list = [];
  const flush = () => {
    if (para.length) {
      out.push(`<p style="margin:0 0 12px">${para.join("<br>")}</p>`);
      para = [];
    }
    if (list.length) {
      out.push(`<ul style="margin:0 0 12px;padding-left:20px;list-style:disc">${list.map((x) => `<li style="margin:0 0 4px">${x}</li>`).join("")}</ul>`);
      list = [];
    }
  };
  for (const raw of String(src || "").slice(0, MAIL_TPL_MAX).replace(/\r/g, "").split("\n")) {
    const l = raw.trim();
    let m;
    if (!l) {
      flush();
      continue;
    }
    if ((m = /^\{(\w+)\}$/.exec(l)) && m[1] in blocks) {
      flush();
      out.push(blocks[m[1]]);
      continue;
    }
    if (/^-{3,}$/.test(l)) {
      flush();
      out.push('<hr style="border:0;border-top:1px solid #dde0e6;margin:16px 0">');
      continue;
    }
    if (m = /^(#{1,3})\s+(.+)$/.exec(l)) {
      flush();
      const n = m[1].length;
      out.push(`<h${n + 1} style="margin:0 0 12px;font-size:${n === 1 ? 20 : n === 2 ? 17 : 15}px">${inline(fillLine(m[2]))}</h${n + 1}>`);
      continue;
    }
    if (m = /^>\s?(.*)$/.exec(l)) {
      flush();
      out.push(`<blockquote style="margin:0 0 12px;padding:2px 0 2px 12px;border-left:3px solid #c9ced8;color:#445">${inline(fillLine(m[1]))}</blockquote>`);
      continue;
    }
    if (m = /^[-•]\s+(.+)$/.exec(l)) {
      if (para.length) flush();
      list.push(inline(fillLine(m[1])));
      continue;
    }
    if (list.length) flush();
    para.push(inline(fillLine(l)));
  }
  flush();
  return out.join("");
}
function tplOf(emails, kind) {
  let o = emails;
  for (const k of kind.split(".")) o = o && typeof o === "object" ? o[k] : void 0;
  return o && typeof o === "object" && typeof o.tpl === "string" && o.tpl.trim() ? o.tpl.slice(0, MAIL_TPL_MAX) : "";
}
var mailIsHtml = (src) => /^\s*<(!doctype\b|!--|[a-z][a-z0-9]*[\s>\/])/i.test(String(src || ""));
function mailHtml(src, vars, blocks = {}) {
  return String(src || "").slice(0, MAIL_TPL_MAX).replace(/<script\b[\s\S]*?(<\/script\s*>|$)/gi, "").replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/(href|src|action)\s*=\s*(["']?)\s*javascript:[^"'\s>]*/gi, "$1=$2#").replace(/\{(\w+)\}/g, (m, k) => k !== "code" && k in blocks ? blocks[k] : k in vars ? esc2(vars[k]).replace(/\n/g, "<br>") : m);
}
function mailEmail(src, vars, blocks, wrap) {
  if (!mailIsHtml(src)) return wrap(mailMarkup(src, vars, blocks));
  const h = mailHtml(src, vars, blocks);
  return /<(html|body)\b/i.test(h) ? h : wrap(h);
}

// src/lib/lookdigest.ts
var hex2 = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
var NAMED = { white: "#ffffff", black: "#000000" };
function hsl(h, s, l) {
  s /= 100;
  l /= 100;
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return "#" + hex2(f(0) * 255) + hex2(f(8) * 255) + hex2(f(4) * 255);
}
function cssColor(v) {
  v = v.trim().toLowerCase();
  let m;
  if (NAMED[v]) return NAMED[v];
  if (m = /^#([0-9a-f]{3,8})$/.exec(v)) {
    const h = m[1];
    if (h.length === 3 || h.length === 4) return "#" + h.slice(0, 3).split("").map((c) => c + c).join("");
    if (h.length === 6 || h.length === 8) return "#" + h.slice(0, 6);
    return "";
  }
  if (m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/.exec(v)) {
    const a = m[4] == null ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return a < 0.6 ? "" : "#" + hex2(+m[1]) + hex2(+m[2]) + hex2(+m[3]);
  }
  if (m = /^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%(?:[\s,/]+([\d.]+%?))?\s*\)$/.exec(v)) {
    const a = m[4] == null ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return a < 0.6 ? "" : hsl(+m[1], +m[2], +m[3]);
  }
  return "";
}
var GENERIC = /^(inherit|initial|unset|serif|sans-serif|monospace|system-ui|ui-sans-serif|ui-serif|ui-monospace|cursive|fantasy|-apple-system|blinkmacsystemfont|segoe ui|arial|helvetica|helvetica neue|roboto|var\(.*\)|emoji|math)$/i;
var ICON = /icon|awesome|glyph|symbol|material|swiper|slick|dashicons|elementor|eicons/i;
function family(v) {
  for (const part of v.split(",")) {
    const n = part.trim().replace(/^["']|["']$/g, "").replace(/!important/i, "").trim();
    if (n && !GENERIC.test(n) && !ICON.test(n) && n.length < 40) return n;
  }
  return "";
}
var count = (m, k, n = 1) => m.set(k, (m.get(k) || 0) + n);
var top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
function digestPage(html, css) {
  html = String(html || "").slice(0, 3e6);
  css = String(css || "").slice(0, 3e6);
  const inline2 = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n");
  const attrs = [...html.matchAll(/\sstyle\s*=\s*"([^"]{0,600})"/gi)].map((m) => m[1]).join(";\n");
  const all = (css + "\n" + inline2).replace(/\/\*[\s\S]*?\*\//g, ""), sheet = all + "\n" + attrs;
  const vars = /* @__PURE__ */ new Map();
  for (const m of all.matchAll(/(--[\w-]+)\s*:\s*([^;}{]+)[;}]/g)) {
    const c = cssColor(m[2]);
    if (c && !vars.has(m[1])) vars.set(m[1], c);
  }
  const resolve = (v) => {
    const m = /var\(\s*(--[\w-]+)/.exec(v);
    return m ? vars.get(m[1]) || "" : cssColor(v.replace(/!important/i, "").trim().split(/\s+(?![^(]*\))/)[0] || "");
  };
  const colors = /* @__PURE__ */ new Map();
  for (const m of sheet.matchAll(/#[0-9a-f]{3,8}\b|rgba?\([^)]{5,40}\)|hsla?\([^)]{5,40}\)/gi)) {
    const c = cssColor(m[0]);
    if (c) count(colors, c);
  }
  const fonts = /* @__PURE__ */ new Map(), radii = /* @__PURE__ */ new Map();
  let bg = "", text = "", headFont = "", bodyFont = "", centered = 0, upper = 0;
  for (const m of all.matchAll(/([^{}]{1,300})\{([^{}]{1,4000})\}/g)) {
    const sel = m[1].trim().toLowerCase(), body = m[2];
    const isRoot = /(^|[\s,])(body|html|:root)(\s*[,{]|$)/.test(sel + "{"), isHead = /(^|[\s,>])h[12]\b|\.hero|\.title|\.heading|\.display/.test(sel);
    const ff = /font-family\s*:\s*([^;}]+)/i.exec(body);
    if (ff) {
      const f = family(ff[1].includes("var(") ? "" : ff[1]);
      if (f) {
        count(fonts, f);
        if (isHead && !headFont) headFont = f;
        if (isRoot && !bodyFont) bodyFont = f;
      }
    }
    if (isRoot) {
      const b = /background(?:-color)?\s*:\s*([^;}]+)/i.exec(body), c = /(?:^|[;\s])color\s*:\s*([^;}]+)/i.exec(body);
      if (b && !bg) bg = resolve(b[1]);
      if (c && !text) text = resolve(c[1]);
    }
    for (const r of body.matchAll(/border-radius\s*:\s*([\d.]+)(px|rem|em)\b/gi)) {
      const px = Math.round(parseFloat(r[1]) * (r[2] === "px" ? 1 : 16));
      if (px >= 0 && px <= 60) count(radii, px);
    }
    if (isHead && /text-align\s*:\s*center/i.test(body)) centered++;
    if (isHead && /text-transform\s*:\s*uppercase/i.test(body)) upper++;
  }
  for (const m of html.matchAll(/fonts\.googleapis\.com\/css2?\?([^"'>\s]+)/gi)) for (const f of m[1].matchAll(/family=([^&:@"']+)/g)) {
    const n = decodeURIComponent(f[1].replace(/\+/g, " ")).trim();
    if (n && !ICON.test(n)) count(fonts, n, 5);
  }
  if (!headFont || !bodyFont) for (const m of all.matchAll(/--[\w-]*(font|ff|family)[\w-]*\s*:\s*([^;}]+)[;}]/gi)) {
    const f = family(m[2]);
    if (!f) continue;
    count(fonts, f, 2);
    if (/head|display|title/i.test(m[0]) && !headFont) headFont = f;
    else if (/body|base|text|sans|primary/i.test(m[0]) && !bodyFont) bodyFont = f;
  }
  if (!bg) bg = vars.get("--bg") || vars.get("--background") || vars.get("--color-bg") || vars.get("--color-background") || vars.get("--body-bg") || "";
  if (!text) text = vars.get("--text") || vars.get("--color-text") || vars.get("--foreground") || vars.get("--body-color") || "";
  const src = html + "\n" + all, libs = [];
  const has = (k, re) => {
    if (re.test(src)) libs.push(k);
  };
  has("smooth", /\blenis\b|locomotive-scroll|smooth-scrollbar|ScrollSmoother|data-scroll-container/i);
  has("reveal", /\bgsap\b|ScrollTrigger|\baos\b|data-aos|split-?type|splitting|\bwow\.js|scrollreveal|data-sal\b|framer-motion/i);
  has("cursor", /custom-cursor|cursor-(dot|follower|ring|inner|outer)|\.cursor[\s{.,]|mouse-follower|cursor\s*:\s*none/i);
  has("tilt", /vanilla-tilt|data-tilt|tilt\.js|atropos/i);
  has("loader", /preloader|page-loader|loading-screen|\bpace\.js|barba|swup/i);
  has("marquee", /marquee|ticker/i);
  has("parallax", /parallax|rellax|data-speed/i);
  has("slider", /swiper|slick|splide|flickity|owl-carousel|embla/i);
  has("3d", /three(\.module)?(\.min)?\.js|\bTHREE\.|spline|babylon/i);
  const bodyAt = html.search(/<body/i), first = html.slice(Math.max(0, bodyAt), Math.max(0, bodyAt) + 9e3);
  const heroImage = /<(img|video|picture|canvas|model-viewer)\b/i.test(first.replace(/<header[\s\S]*?<\/header>|<nav[\s\S]*?<\/nav>/gi, ""));
  return { colors: top(colors, 40), ...bg ? { bg } : {}, ...text ? { text } : {}, fonts: top(fonts, 12), ...headFont ? { headFont } : {}, ...bodyFont ? { bodyFont } : {}, radii: top(radii, 8).map(([r]) => r), libs, centered: centered > 0, heroImage, uppercase: upper > 0 };
}
function sheetLinks(html, base) {
  const out = [];
  for (const m of String(html).matchAll(/<link\b[^>]*>/gi)) {
    if (!/rel\s*=\s*["']?[^"'>]*stylesheet/i.test(m[0])) continue;
    const h = /href\s*=\s*["']([^"']+)["']/i.exec(m[0]);
    if (!h) continue;
    try {
      const u = new URL(h[1].replace(/&amp;/g, "&"), base);
      if (u.protocol === "https:" && !/fonts\.googleapis\.com/.test(u.host) && !out.includes(u.href)) out.push(u.href);
    } catch {
    }
  }
  return out;
}

// src/lib/social.ts
var SOCIAL_KINDS = {
  instagram: ["Instagram", /(^|\.)(instagram\.com|instagr\.am)$/],
  facebook: ["Facebook", /(^|\.)(facebook\.com|fb\.com|fb\.me)$/],
  x: ["X (Twitter)", /(^|\.)(x\.com|twitter\.com)$/],
  linkedin: ["LinkedIn", /(^|\.)linkedin\.com$/],
  youtube: ["YouTube", /(^|\.)(youtube\.com|youtu\.be)$/],
  whatsapp: ["WhatsApp", /(^|\.)(wa\.me|whatsapp\.com)$/],
  telegram: ["Telegram", /(^|\.)(t\.me|telegram\.me)$/],
  threads: ["Threads", /(^|\.)threads\.(net|com)$/],
  pinterest: ["Pinterest", /(^|\.)(pinterest\.[a-z.]+|pin\.it)$/],
  snapchat: ["Snapchat", /(^|\.)snapchat\.com$/],
  tiktok: ["TikTok", /(^|\.)tiktok\.com$/],
  github: ["GitHub", /(^|\.)github\.com$/],
  behance: ["Behance", /(^|\.)behance\.net$/],
  dribbble: ["Dribbble", /(^|\.)dribbble\.com$/],
  medium: ["Medium", /(^|\.)medium\.com$/],
  maps: ["Google Maps", /(^|\.)(maps\.app\.goo\.gl|goo\.gl|g\.page|maps\.google\.[a-z.]+)$/],
  indiamart: ["IndiaMART", /(^|\.)indiamart\.com$/],
  justdial: ["Justdial", /(^|\.)(justdial\.com|jsdl\.in)$/],
  email: ["Email", null],
  phone: ["Phone", null],
  website: ["Website", null],
  other: ["Other link", null]
};
function socialKind(url) {
  let u;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(url) ? url : "https://" + url);
  } catch {
    return "";
  }
  if (u.protocol === "mailto:") return "email";
  if (u.protocol === "tel:") return "phone";
  if (u.protocol !== "https:" && u.protocol !== "http:") return "";
  const host = u.hostname.toLowerCase();
  if (host === "google.com" || host === "www.google.com") return /^\/maps/.test(u.pathname) ? "maps" : "website";
  for (const [k, [, re]] of Object.entries(SOCIAL_KINDS)) if (re && re.test(host)) return k;
  return /\.[a-z]{2,}$/.test(host) ? "website" : "";
}
var tidy = (u) => u.replace(/[)\].,;:!?'"›»]+$/, "").replace(/^http:\/\//i, "https://");
function socialFromText(text) {
  const t = String(text || "").replace(/­/g, ""), out = /* @__PURE__ */ new Map();
  const add = (kind, url) => {
    if (kind && !out.has(kind)) out.set(kind, { kind, url, label: "" });
  };
  for (const m of t.matchAll(/(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s<>()"']*)?/gi)) {
    const raw = tidy(m[0]), kind = socialKind(raw);
    if (!kind || kind === "website" || kind === "email" || kind === "phone") continue;
    let u;
    try {
      u = new URL(/^https?:/i.test(raw) ? raw : "https://" + raw);
    } catch {
      continue;
    }
    if (u.pathname.replace(/\/+$/, "") === "" && !u.search && kind !== "maps") continue;
    add(kind, u.href.replace(/^http:/, "https:"));
  }
  const HANDLE = [
    [/instagram|insta\b|\big\b/i, "instagram", (h) => `https://www.instagram.com/${h}`],
    [/facebook|\bfb\b/i, "facebook", (h) => `https://www.facebook.com/${h}`],
    [/twitter|\bx\b/i, "x", (h) => `https://x.com/${h}`],
    [/telegram/i, "telegram", (h) => `https://t.me/${h}`],
    [/youtube/i, "youtube", (h) => `https://www.youtube.com/@${h}`],
    [/threads/i, "threads", (h) => `https://www.threads.net/@${h}`],
    [/github/i, "github", (h) => `https://github.com/${h}`],
    [/snapchat/i, "snapchat", (h) => `https://www.snapchat.com/add/${h}`]
  ];
  for (const m of t.matchAll(/([A-Za-z]{1,10})\s*(?:[:\-–|]|\bat\b|\bon\b)?\s*@([A-Za-z0-9._]{2,40})(?![\w.]*@|\.[a-z]{2,}\b)/g)) for (const [re, kind, make] of HANDLE) if (re.test(m[1])) {
    add(kind, make(m[2].replace(/\.$/, "")));
    break;
  }
  const wa = /whats\s*app[^\d+\n]{0,20}(\+?\d[\d\s-]{8,16}\d)/i.exec(t);
  if (wa) {
    const d = wa[1].replace(/\D/g, "");
    if (d.length >= 10) add("whatsapp", `https://wa.me/${d.length === 10 ? "91" + d : d}`);
  }
  return [...out.values()];
}

// src/themes/uistyles.ts
var UI_STYLES = [
  { key: "hero", name: "Hero-Centric", tag: "Hero-Centric" },
  { key: "bento", name: "Bento Grid", tag: "Bento Grid" },
  { key: "split", name: "Split-Screen", tag: "Split-Screen" },
  { key: "broken", name: "Asymmetrical / Broken Grid", tag: "Broken Grid" },
  { key: "column", name: "Single-Column / Editorial", tag: "Single-Column" },
  { key: "fpat", name: "F-Pattern", tag: "F-Pattern" },
  { key: "zpat", name: "Z-Pattern", tag: "Z-Pattern" },
  { key: "cards", name: "Card-Based Grid", tag: "Card Grid" },
  { key: "masonry", name: "Masonry Grid", tag: "Masonry" },
  { key: "sidebar", name: "Sidebar + Workspace", tag: "Sidebar" },
  { key: "immersive", name: "Full-Bleed / Immersive + Minimal", tag: "Immersive" },
  { key: "swiss", name: "Swiss / International Typographic", tag: "Swiss Style" },
  { key: "brutal", name: "Neubrutalism", tag: "Neubrutalism" },
  { key: "glass", name: "Glassmorphism", tag: "Glassmorphism" },
  { key: "clay", name: "Claymorphism", tag: "Claymorphism" },
  { key: "cyber", name: "Dark Mode / Cyber-Tech", tag: "Cyber-Tech" },
  { key: "kinetic", name: "Kinetic Typography", tag: "Kinetic Type" },
  { key: "scrolly", name: "Scrollytelling", tag: "Scrollytelling" },
  { key: "retro", name: "Retro / Y2K / Pixel UI", tag: "Retro Y2K" },
  { key: "organic", name: "Organic / Editorial Serif", tag: "Organic Serif" }
];
var UI_KEYS = UI_STYLES.map((s) => s.key);
var UI_TAGS = UI_STYLES.map((s) => s.tag);
var B = (layouts, navs, buttons, cards, heading, shead, pattern, bands, width, radius) => ({ layouts: layouts.split(" "), navs: navs.split(" "), buttons: buttons.split(" "), cards, heading, shead, pattern, bands, width, radius: radius.split(" ").map(Number) });
var BUILD = {
  hero: B("center", "bar float glass", "pill rounded", "flat", "normal", "center", "none", "none", "wide", "12 18 24"),
  bento: B("split center", "float bar", "rounded pill", "flat", "normal", "label", "none", "none", "wide", "16 20 24"),
  split: B("split", "bar line", "rounded sharp", "outline", "normal", "label", "none", "soft", "wide", "6 10 14"),
  broken: B("split", "bar line", "sharp rounded", "outline", "upper", "number", "dots", "soft", "wide", "0 4"),
  column: B("editorial", "line bar", "underline outline", "lined", "serif", "line", "none", "lines", "narrow", "0 2"),
  fpat: B("split", "bar line", "rounded sharp", "outline", "normal", "line", "none", "lines", "normal", "6 8"),
  zpat: B("split", "bar float", "rounded pill", "elevated", "normal", "label", "none", "soft", "normal", "10 14 18"),
  cards: B("split center", "float bar", "rounded pill", "elevated", "normal", "label", "none", "none", "normal", "14 18 22"),
  masonry: B("split center", "bar float", "pill rounded", "outline", "normal", "center", "none", "soft", "wide", "12 16 20"),
  sidebar: B("split", "dark", "rounded", "outline", "normal", "label", "none", "soft", "normal", "10 14"),
  immersive: B("split", "bar", "outline pill", "flat", "light", "center", "none", "none", "wide", "0 4 8"),
  swiss: B("split", "line bar", "sharp", "lined", "normal", "line", "none", "lines", "wide", "0"),
  brutal: B("split center", "bar line", "sharp", "outline", "upper", "label", "none", "tint", "normal", "4 6 8"),
  glass: B("center split", "glass float", "pill", "glass", "normal", "center", "mesh", "none", "normal", "18 22 26"),
  clay: B("split center", "float bar", "pill", "elevated", "normal", "center", "none", "none", "normal", "28 32 36"),
  cyber: B("center split", "bar", "sharp", "outline", "upper", "number", "grid", "none", "wide", "2 4"),
  kinetic: B("center", "bar line", "sharp pill", "outline", "upper", "number", "none", "lines", "wide", "0 4"),
  scrolly: B("center", "bar float", "pill rounded", "flat", "light", "center", "none", "none", "normal", "14 20"),
  retro: B("split center", "bar", "sharp", "outline", "normal", "label", "dots", "none", "normal", "0"),
  organic: B("split flip", "bar float", "pill", "outline", "serif", "label", "none", "soft", "normal", "22 28 34")
};

// src/themes/indian.ts
var INDIAN_LOOKS = [
  { key: "haldi-blockprint", biz: "Textile", name: "Haldi Block Print", blurb: "Jaipur hand-block buti on cream, indigo type and a turmeric glow.", colors: "#FBF3E2 #FFFAF0 #2B2A5C #2A2340 #6E6380 #E8D9BC #2F3A8F #E8A317 #C2452D", display: "Rozha One", body: "Mukta", radius: 10, pattern: "blockprint", tags: ["Warm", "Craft", "Classy"], evt: "Art Exhibition", words: "hand block print textile jaipur" },
  { key: "madhubani", biz: "Handicrafts", name: "Madhubani", blurb: "Mithila fish and double-line borders in vermilion, leaf green and saffron.", colors: "#FFF8EC #FFFFFF #1E1A17 #1E1A17 #6B5E52 #EAD9C2 #C62A2A #1F7A4D #F2B705", display: "Yatra One", body: "Hind", radius: 6, pattern: "madhubani", tags: ["Playful", "Craft", "Bold"], evt: "Arts Festival", words: "madhubani painting art" },
  { key: "warli", biz: "Design", name: "Warli Earth", blurb: "Rice-paste Warli dancers on red earth, written in a hand-drawn face.", colors: "#5A2418 #6C2D1F #3C150D #FBEFE3 #E0BFA8 #84412E #F6EBDD #E9A23B #C8D5B9", display: "Kalam", body: "Mukta", radius: 4, pattern: "warli", tags: ["Warm", "Craft", "Nature"], evt: "Cultural Festival", words: "warli tribal art painting" },
  { key: "kolam", biz: "Interiors", name: "Kolam Morning", blurb: "Rice-flour kolam dots and loops on a doorstep white, kumkum and leaf green.", colors: "#F4F1EA #FFFFFF #24312B #1F2A24 #5E6B63 #DDD7C8 #B33A3A #2E7D5B #E2A93B", display: "Eczar", body: "Hind", radius: 12, pattern: "kolam", tags: ["Calm", "Classy"], evt: "Religious Festival", words: "kolam rangoli doorstep" },
  { key: "peacock-paisley", biz: "Boutique", name: "Peacock Paisley", blurb: "Buta paisleys on peacock teal at dusk, with brass and blue.", colors: "#0B2A33 #10363F #061A20 #EAF6F3 #9EC2BE #1E4C55 #1FBFA8 #E3B341 #3A6EE8", display: "Martel", body: "Mukta", radius: 16, pattern: "paisley", tags: ["Elegant", "Luxury"], evt: "Fashion Show", words: "peacock feather paisley silk" },
  { key: "mughal-jaali", biz: "Hotel", name: "Mughal Jaali", blurb: "Marble-white jaali lattice, emerald and old gold: a quiet Mughal court.", colors: "#F7F4EE #FFFFFF #1F3B34 #1D2A27 #5F6E69 #E2DCCF #0F6B57 #B8860B #8C2F39", display: "Cormorant Garamond", body: "Mukta", radius: 2, pattern: "jaali", tags: ["Elegant", "Luxury", "Classy"], evt: "Reception", words: "mughal architecture jaali marble" },
  { key: "temple-gold", biz: "Jewellery", name: "Temple Gold", blurb: "Gopuram arches in gold leaf on deep kumkum maroon.", colors: "#2A0E10 #3A1518 #170607 #FBEBD3 #D7B79A #5A2A26 #E0A526 #E86A33 #F4D58D", display: "Rozha One", body: "Martel", radius: 6, pattern: "temple", tags: ["Luxury", "Bold", "Warm"], evt: "Dance Performance", words: "south indian temple gold" },
  { key: "truck-art", biz: "Transport", name: "Truck Art", blurb: "Highway truck-art chevrons and flowers, loud, cheerful and hand-painted.", colors: "#FFF6DA #FFFFFF #12204A #14193A #5B5F7A #F0DFA6 #E5243B #0E8A6E #2643C9", display: "Baloo 2", body: "Mukta", radius: 14, pattern: "truckart", tags: ["Playful", "Bold", "Retro"], evt: "Street Food Fair", words: "indian truck art colourful painted" },
  { key: "indigo-dabu", biz: "Textile", name: "Indigo Dabu", blurb: "Mud-resist dabu print: cream buti on night indigo, with a rust thread.", colors: "#14213D #1B2B4E #0A1226 #EEF1F8 #A7B2CB #2A3C66 #F2E8D5 #E58E4C #8FB5FF", display: "Eczar", body: "Hind", radius: 8, pattern: "blockprint", tags: ["Calm", "Craft", "Elegant"], evt: "Book Launch", words: "indigo dabu block print fabric" },
  { key: "kerala-kasavu", biz: "Travel", name: "Kerala Kasavu", blurb: "Off-white kasavu with a gold border, temple arches and banana-leaf green.", colors: "#FBF7EC #FFFFFF #1E2A1E #1F2620 #5D665E #E8DFC6 #9C7414 #2F6B3A #C0392B", display: "Martel", body: "Mukta", radius: 10, pattern: "temple", tags: ["Calm", "Classy", "Nature"], evt: "Engagement", words: "kerala kasavu saree backwaters" },
  { key: "pichwai-lotus", biz: "Spa", name: "Pichwai Lotus", blurb: "Pichwai lotus pink and cow-dust gold on a deep pond green.", colors: "#0F2B26 #153730 #081A16 #F4EFE4 #B9C9BF #24493F #F29CB7 #E8B04B #7FD1B9", display: "Yatra One", body: "Hind", radius: 18, pattern: "blockprint", tags: ["Elegant", "Nature", "Calm"], evt: "Gallery Opening", words: "pichwai painting lotus" },
  { key: "rani-bandhani", biz: "Boutique", name: "Rani Bandhani", blurb: "Tie-dye bandhani dots in rani pink, marigold and a violet edge.", colors: "#FFF1F4 #FFFFFF #3B0A24 #2E0A1E #7A4A60 #F5D3DD #C2185B #F39C12 #6A1B9A", display: "Rozha One", body: "Mukta", radius: 20, pattern: "bandhani", tags: ["Playful", "Bold", "Warm"], evt: "Bridal Shower", words: "bandhani tie dye fabric rajasthan" },
  // ---- festive sets
  { key: "diwali", biz: "Retail", name: "Diwali Night", festive: true, blurb: "Diyas and rangoli on a night sky: marigold gold, firework orange and rani pink.", colors: "#120B24 #1C1235 #0A0616 #FFF3DC #C9B89A #33255A #FFB938 #FF6B3D #E84A8A", display: "Yatra One", body: "Mukta", radius: 14, pattern: "kolam", tags: ["Warm", "Bold"], evt: "Religious Festival", words: "diwali diya lights" },
  { key: "holi", biz: "Events", name: "Holi Colours", festive: true, blurb: "Gulal pink, sky blue and haldi yellow thrown on white, with bandhani dots.", colors: "#FFFBF5 #FFFFFF #2B1442 #24123A #6A5A7E #F1E3F0 #E6007E #00A6D6 #FFC300", display: "Baloo 2", body: "Hind", radius: 22, pattern: "bandhani", tags: ["Playful", "Bold"], evt: "Festival", words: "holi colours powder festival" },
  { key: "eid", biz: "Catering", name: "Eid Moonlight", festive: true, blurb: "A crescent gold on emerald night, under a jaali lattice.", colors: "#0B2620 #10322B #061612 #F2F6EE #A9C1B7 #1E4A40 #E7C46A #7FD8BE #F2F6EE", display: "Cormorant Garamond", body: "Mukta", radius: 12, pattern: "jaali", tags: ["Elegant", "Calm"], evt: "Religious Festival", words: "eid lanterns crescent moon" },
  { key: "onam", biz: "Florist", name: "Onam Pookalam", festive: true, blurb: "A pookalam of marigold and thumba white, with banana-leaf green.", colors: "#FBF6E6 #FFFFFF #1F3A1A #1F2A1C #5E6A55 #EAE0BF #D9480F #2F7D32 #F2B705", display: "Eczar", body: "Mukta", radius: 16, pattern: "blockprint", tags: ["Warm", "Nature"], evt: "Cultural Festival", words: "onam pookalam flower carpet" },
  { key: "pongal", biz: "Agriculture", name: "Pongal Harvest", festive: true, blurb: "Sugarcane green, jaggery gold and a doorstep kolam for the harvest.", colors: "#FFF8E7 #FFFFFF #2E2212 #2A2014 #6E604A #EFDFB8 #1E7F3C #E58A00 #E0503A", display: "Eczar", body: "Hind", radius: 12, pattern: "kolam", tags: ["Warm", "Nature"], evt: "Food Festival", words: "pongal harvest sugarcane kolam" },
  { key: "shaadi", biz: "Wedding", name: "Shaadi Red & Gold", festive: true, blurb: "A wedding in sindoor red and zari gold, with mehendi paisleys.", colors: "#4A0A12 #5C1018 #2A0509 #FFF0D9 #E6C3A5 #7A2230 #F2C14E #FF8C69 #FCE7B2", display: "Rozha One", body: "Martel", radius: 8, pattern: "paisley", tags: ["Luxury", "Elegant"], evt: "Wedding", words: "indian wedding marigold mandap" },
  { key: "navratri", biz: "Events", name: "Navratri Garba", festive: true, blurb: "Nine nights of garba: dancers in a ring, chaniya-choli pink, orange and blue.", colors: "#FFF4E0 #FFFFFF #30124A #2A1240 #6C5A7A #F2DDB5 #D81B60 #FB8C00 #1E88E5", display: "Baloo 2", body: "Mukta", radius: 18, pattern: "warli", tags: ["Playful", "Bold"], evt: "Dance Performance", words: "navratri garba dance" }
];

// src/lib/photowords.ts
var BIZ = {
  Clinic: "doctor clinic consultation",
  Doctor: "doctor patient consultation",
  Health: "healthcare clinic",
  Hospital: "hospital doctors",
  Dental: "dentist dental clinic",
  Dentist: "dentist dental clinic",
  Pharmacy: "pharmacy pharmacist medicines",
  Dietitian: "healthy meal nutrition",
  Nutrition: "healthy food nutrition",
  PCOS: "healthy woman wellness",
  Ayurveda: "ayurveda herbs therapy",
  Gym: "gym workout",
  Fitness: "fitness training",
  Trainer: "personal trainer workout",
  "Health-Club": "health club gym pool",
  Coach: "fitness coach training",
  "Weight-Loss": "healthy lifestyle workout",
  Sports: "sports training athletes",
  Bodybuilding: "bodybuilding weights gym",
  Wellness: "wellness spa relaxing",
  Yoga: "yoga practice",
  Meditation: "meditation calm",
  Spa: "spa massage",
  Salon: "hair salon",
  Restaurant: "restaurant dining",
  Caf\u00E9: "cafe coffee",
  Bakery: "bakery bread pastries",
  Catering: "catering buffet food",
  Dairy: "dairy farm milk",
  Agriculture: "farm vegetables harvest",
  Retail: "retail store shopping",
  Boutique: "fashion boutique clothes",
  Grocery: "grocery store vegetables",
  Jewellery: "gold jewellery",
  Electronics: "electronics store gadgets",
  Furniture: "furniture living room",
  Florist: "flower shop bouquet",
  Handicrafts: "handicrafts artisan",
  Textile: "textile fabric weaving",
  Printing: "printing press",
  Hotel: "hotel room",
  Hospitality: "hotel lobby hospitality",
  Travel: "travel landscape",
  School: "school classroom children",
  Coaching: "students studying classroom",
  Tutoring: "tutor student studying",
  Education: "students learning",
  Consulting: "business meeting office",
  Corporate: "corporate office team",
  Legal: "lawyer law office",
  Finance: "financial planning",
  Accounting: "accountant office",
  Insurance: "family insurance",
  Marketing: "marketing team laptop",
  Agency: "creative agency team",
  Design: "design studio",
  Photography: "photographer camera",
  Studio: "creative studio",
  Creative: "creative studio team",
  Freelancer: "freelancer laptop workspace",
  Blogger: "blogger writing laptop",
  Creator: "content creator camera",
  Gaming: "gaming setup",
  Music: "music recording studio",
  Software: "software developers office",
  SaaS: "team laptop dashboard",
  IT: "it support technician",
  Tech: "technology office",
  RealEstate: "modern home exterior",
  Property: "apartment building",
  Construction: "construction site",
  Interiors: "interior design living room",
  Manufacturing: "factory manufacturing",
  Industry: "industrial engineering",
  Factory: "factory production line",
  Automobile: "car showroom",
  Repair: "technician repair",
  Logistics: "logistics warehouse",
  Transport: "transport trucks",
  Events: "event celebration",
  Wedding: "indian wedding",
  Cleaning: "home cleaning",
  Laundry: "laundry clothes",
  Petcare: "dog grooming pets",
  NGO: "volunteers community"
};
var REST = {
  Indian: "indian food",
  Italian: "italian pasta pizza",
  "Fine dining": "fine dining plated",
  Bistro: "bistro restaurant",
  Asian: "asian food dim sum",
  Seafood: "seafood dish",
  Caf\u00E9: "cafe coffee",
  Vegan: "vegan bowl",
  Grill: "grilled meat barbecue",
  Bakery: "bakery bread pastries",
  Dessert: "desserts cake",
  "Street food": "indian street food",
  Bar: "cocktail bar",
  Brewery: "craft beer brewery",
  "Cloud kitchen": "food delivery meal",
  Family: "family dinner restaurant"
};
var PORT = { YouTuber: "youtuber filming camera", Influencer: "influencer lifestyle", Model: "fashion model portrait", Sports: "athlete training", Education: "teacher classroom", Trading: "stock market trading screens" };
var SHOP = { Craft: "handmade ceramics", Homemade: "homemade pickles jars", Products: "lifestyle products flat lay" };
var EVT = { Wedding: "indian wedding", Reception: "wedding reception", Engagement: "engagement ceremony", "Blood Donation Camp": "blood donation", "IT Seminar": "technology seminar", "LAN Party": "gaming tournament", "Esports Tournament": "esports gaming", "Open Mic Night": "open mic stage", "Fun Run": "fun run race", "Annual General Meeting": "business meeting", "All-Hands Meeting": "company meeting", "Civic Town Hall": "town hall meeting", "Public Hearing": "public meeting" };
var THEME_WORDS = { "pz-subscribe": "youtuber filming camera setup", "pz-studio-stream": "streaming studio microphone lights", "pz-vlog-life": "vlogger camera travel beach", "pz-play-button": "youtube creator recording video", "pz-creator-cut": "video editing timeline monitor", "pz-gamer-rig": "gaming pc setup rgb", "pz-thumbnail": "graphic designer laptop colourful", "pz-channel-one": "filmmaker camera street", "pz-reel-rush": "smartphone filming reels", "pz-livestream": "live stream host camera", "pz-tech-tuber": "tech gadgets review desk", "pz-glow-feed": "skincare beauty products", "pz-insta-muse": "instagram lifestyle photo", "pz-collab-club": "influencer brand collaboration", "pz-brand-deck": "creator laptop planning", "pz-lifestyle-lens": "lifestyle home cozy", "pz-trend-setter": "street style fashion", "pz-social-spark": "social media creator phone", "pz-aesthetic": "aesthetic flat lay neutral", "pz-creator-kit": "creator kit camera microphone", "pz-fluence": "influencer travel lifestyle", "pz-story-frame": "storytelling smartphone photography", "pz-runway": "runway fashion show", "pz-portfolio-noir": "black and white fashion portrait", "pz-catwalk": "catwalk model fashion", "pz-lookbook": "lookbook fashion shoot", "pz-muse-studio": "studio portrait model", "pz-editorial-model": "editorial fashion photoshoot", "pz-headshot": "actor headshot portrait", "pz-vogue-light": "summer fashion model outdoor", "pz-agency-card": "model comp card fashion", "pz-silhouette": "fitness model sportswear", "pz-polaroid-muse": "polaroid model beach", "pz-athlete-pro": "athlete training track", "pz-trackside": "sprinter running track", "pz-pitch-perfect": "football player pitch", "pz-court-vision": "basketball court player", "pz-gym-rat": "powerlifting gym barbell", "pz-champion": "badminton player court", "pz-marathon": "marathon runners road", "pz-fight-night": "boxer boxing gloves ring", "pz-team-captain": "cricket batsman stadium", "pz-scoreboard": "sports analytics stadium", "pz-podium": "swimmer pool race", "pz-faculty": "professor lecture hall", "pz-scholar-cv": "researcher laboratory", "pz-lecturer": "lecturer classroom teaching", "pz-research-lab": "science laboratory microscope", "pz-tutor-profile": "tutor student studying", "pz-mentor": "mentor student conversation", "pz-campus-portfolio": "university campus student", "pz-syllabus": "school teacher classroom", "pz-thesis": "student writing thesis library", "pz-coach-teach": "coach teaching children sports", "pz-academic-ink": "books writing desk library", "pz-bulk-trader": "grain sacks warehouse", "pz-wholesale-hub": "wholesale warehouse shelves", "pz-export-house": "textile export warehouse", "pz-commodity-co": "commodity grain market", "pz-merchant-row": "fabric shop rolls", "pz-import-lane": "shipping containers port", "pz-distributor": "delivery truck distribution", "pz-stockroom": "stockroom shelves boxes", "pz-trade-desk": "trade office desk", "pz-cargo-mart": "cargo ship containers", "pz-supply-chain": "supply chain logistics", "pz-dealers-den": "hardware tools store", "pz-bazaar-trade": "spice bazaar market", "pz-mandi-direct": "vegetable mandi market", "pz-handmade-studio": "handmade crafts studio", "pz-clay-and-kiln": "pottery wheel clay", "pz-woven": "handloom weaving", "pz-pottery-row": "ceramic pottery glaze", "pz-artisan-market": "kutch embroidery textile", "pz-leatherworks": "leather craft workshop", "pz-candle-craft": "handmade candles", "pz-wood-and-whittle": "woodworking carving", "pz-jewel-bench": "silver jewellery making", "pz-paper-and-ink": "handmade paper stationery", "pz-batik-house": "batik fabric dyeing", "pz-macrame-hall": "macrame wall hanging", "pz-craft-fair": "craft fair stalls", "pz-loom-room": "loom weaving shawl", "pz-grandmas-pantry": "homemade pantry jars", "pz-home-kitchen": "home cooked indian meal", "pz-pickle-jar": "indian pickle jar", "pz-cake-corner": "custom birthday cake", "pz-mithai-ghar": "indian sweets mithai", "pz-masala-box": "indian spices masala", "pz-jam-jar": "fruit jam jars", "pz-bake-at-home": "homemade bread baking", "pz-tiffin-treats": "indian tiffin lunch box", "pz-sweet-home": "homemade desserts", "pz-achaar-co": "achaar pickle indian", "pz-farm-fresh": "fresh farm vegetables", "pz-cookie-jar": "homemade cookies jar", "pz-ghar-ka-khana": "indian home food thali", "pz-shopfront": "retail shopfront", "pz-gadget-store": "gadgets electronics store", "pz-fashion-rack": "clothing rack fashion store", "pz-daily-deals": "online shopping deals", "pz-boutique-one": "boutique festive clothing", "pz-cart-rush": "ecommerce packages shipping", "pz-fresh-arrivals": "new arrivals store display", "pz-electro-mart": "electronics appliances store", "pz-sneaker-drop": "sneakers collection", "pz-beauty-aisle": "beauty products shelf", "pz-home-goods": "home goods kitchen", "pz-kids-corner": "kids toys store", "pz-gift-shop": "gift shop hampers", "pz-flash-sale": "sale shopping bags" };
for (const s of INDIAN_LOOKS) THEME_WORDS[(s.festive ? "fest-" : "in-") + s.key] = s.words;
var PACK_WORDS = { "p-coffee": "coffee cup cafe", "p-food": "plated food dish", "p-indian": "indian food thali", "p-bakes": "bakery pastries", "p-flowers": "flowers close up", "p-plants": "green plants leaves", "p-nature": "nature landscape", "p-ocean": "ocean beach waves", "p-city": "city street night", "p-india": "india travel colorful", "p-texture": "abstract texture", "p-colour": "colorful abstract paint", "p-tech": "technology gadgets desk", "p-workspace": "minimal workspace desk", "p-fashion": "fashion clothing", "p-beauty": "skincare beauty", "p-fitness": "fitness workout", "p-sport": "sports action", "p-music": "music instruments", "p-art": "art studio painting", "p-craft": "handmade crafts", "p-home": "interior design home", "p-travel": "travel adventure", "p-wedding": "indian wedding decor", "v-coffee": "coffee pouring", "v-cooking": "cooking food kitchen", "v-nature": "nature forest leaves", "v-ocean": "ocean waves", "v-sky": "clouds timelapse sky", "v-city": "city night timelapse", "v-ink": "ink in water", "v-light": "bokeh lights", "v-abstract": "abstract motion background", "v-fire": "candle flame", "v-rain": "rain drops window", "v-tech": "technology digital", "v-fitness": "workout gym", "v-flowers": "flowers blooming" };
var EVT_TYPES = new Set("Conference|Summit|Seminar|Symposium|Trade Show|Expo|Exhibition|Product Launch|Networking Event|Mixer|Corporate Retreat|Offsite|Town Hall|All-Hands Meeting|Annual General Meeting|Award Ceremony|Gala Dinner|Press Conference|Media Briefing|Workshop|Bootcamp|Training Session|Webinar|Panel Discussion|Fireside Chat|Lecture|Keynote|Hackathon|Ideathon|Case Competition|Job Fair|Career Expo|Concert|Live Music Gig|Festival|Music Festival|Arts Festival|Film Festival|Literature Festival|Theater|Musical|Dance Performance|Opera|Comedy Show|Open Mic Night|Art Exhibition|Gallery Opening|Film Screening|Premiere|Book Launch|Author Reading|Fashion Show|Wedding|Reception|Engagement|Birthday Party|Anniversary Party|Baby Shower|Bridal Shower|Reunion|Holiday Party|Seasonal Party|Graduation Party|Tournament|Championship|League Match|Marathon|Fun Run|Cycling Race|Fitness Class|Wellness Retreat|Esports Tournament|LAN Party|Watch Party|Fundraiser|Charity Auction|Benefit Gala|Community Meetup|Club Gathering|Volunteer Drive|Blood Donation Camp|Farmers Market|Pop-Up Market|Flea Market|Parade|Cultural Festival|Religious Festival|Public Hearing|Civic Town Hall|Food Festival|Street Food Fair|Tasting Event|Pop-Up Dining|Supper Club|Cooking Class|Culinary Demo|IT Seminar".split("|"));
function photoKeyWords(key) {
  const i = key.indexOf(":"), kind = key.slice(0, i), type = key.slice(i + 1);
  if (i < 1 || !type) return "";
  if (kind === "pack") return Object.prototype.hasOwnProperty.call(PACK_WORDS, type) ? PACK_WORDS[type] : "";
  if (type.startsWith("@")) return (kind === "portfolio" || kind === "store") && Object.prototype.hasOwnProperty.call(THEME_WORDS, type.slice(1)) ? THEME_WORDS[type.slice(1)] : "";
  if (kind === "events") return EVT_TYPES.has(type) ? EVT[type] || type.toLowerCase() : "";
  const m = kind === "business" ? BIZ : kind === "restaurant" ? REST : kind === "portfolio" ? PORT : kind === "store" ? SHOP : null;
  return m && Object.prototype.hasOwnProperty.call(m, type) && m[type] || "";
}

// src/lib/tracking.ts
var COURIERS = {
  bluedart: ["Blue Dart", "https://www.bluedart.com/trackdartresultthirdparty?trackFor=0&trackNo={awb}"],
  delhivery: ["Delhivery", "https://www.delhivery.com/track-v2/package/{awb}"],
  dtdc: ["DTDC", "https://www.dtdc.in/trace.asp"],
  xpressbees: ["Xpressbees", "https://www.xpressbees.com/shipment/tracking?awbNo={awb}"],
  ecom: ["Ecom Express", "https://ecomexpress.in/tracking/?awb_field={awb}"],
  ekart: ["Ekart", "https://ekartlogistics.com/shipmenttrack/{awb}"],
  indiapost: ["India Post", "https://www.indiapost.gov.in/_layouts/15/dop.portal.tracking/trackconsignment.aspx"],
  shadowfax: ["Shadowfax", "https://tracker.shadowfax.in/#/track/{awb}"],
  amazon: ["Amazon Shipping", "https://track.amazon.in/tracking/{awb}"],
  professional: ["The Professional Couriers", "https://www.tpcindia.com/track-info.aspx?id={awb}"],
  trackon: ["Trackon", "https://trackon.in/"],
  maruti: ["Shree Maruti Courier", "https://www.shreemaruti.com/track-your-shipment/"],
  tirupati: ["Shree Tirupati Courier", "https://www.shreetirupaticourier.net/"],
  gati: ["Gati", "https://www.gati.com/track-by-docket/"],
  safexpress: ["Safexpress", "https://www.safexpress.com/"],
  tci: ["TCI Express", "https://www.tciexpress.in/"],
  vxpress: ["V-Xpress", "https://www.vxpress.in/track/"],
  smartr: ["Smartr Logistics", "https://smartr.in/tracking.html"],
  fedex: ["FedEx", "https://www.fedex.com/fedextrack/?trknbr={awb}"],
  dhl: ["DHL Express", "https://www.dhl.com/in-en/home/tracking.html?tracking-id={awb}"],
  aramex: ["Aramex", "https://www.aramex.com/in/en/track/results?ShipmentNumber={awb}"],
  ups: ["UPS", "https://www.ups.com/track?tracknum={awb}"],
  shiprocket: ["Shiprocket", "https://shiprocket.co/tracking/{awb}"],
  nimbuspost: ["NimbusPost", "https://ship.nimbuspost.com/shipping/tracking/{awb}"],
  ithink: ["iThink Logistics", "https://www.ithinklogistics.com/track-order/"],
  shipmozo: ["Shipmozo", "https://www.shipmozo.com/track-order/"],
  shipyaari: ["Shipyaari", "https://www.shipyaari.com/tracking"],
  other: ["Another courier", ""]
};
var courierName = (c) => (COURIERS[c] || COURIERS.other)[0];
var courierLink = (c, awb) => {
  const u = (COURIERS[c] || ["", ""])[1];
  return u ? u.replace("{awb}", encodeURIComponent(awb)) : "";
};
var TRACKERS = {
  bluedart: { name: "Blue Dart", kind: "courier", needs: ["key", "secret", "user", "account"] },
  delhivery: { name: "Delhivery", kind: "courier", needs: ["key"] },
  dtdc: { name: "DTDC", kind: "courier", needs: ["key"] },
  xpressbees: { name: "Xpressbees", kind: "courier", needs: ["user", "secret"] },
  ecom: { name: "Ecom Express", kind: "courier", needs: ["user", "secret"] },
  shiprocket: { name: "Shiprocket", kind: "agg", needs: ["user", "secret"] },
  nimbuspost: { name: "NimbusPost", kind: "agg", needs: ["user", "secret"] },
  ithink: { name: "iThink Logistics", kind: "agg", needs: ["key", "secret"] },
  clickpost: { name: "ClickPost", kind: "multi", needs: ["user", "key"] },
  aftership: { name: "AfterShip", kind: "multi", needs: ["key"] },
  trackingmore: { name: "TrackingMore", kind: "multi", needs: ["key"] },
  ship24: { name: "Ship24", kind: "multi", needs: ["key"] },
  track17: { name: "17TRACK", kind: "multi", needs: ["key"] },
  custom: { name: "Another tracking API", kind: "custom", needs: ["url"] }
};
var TRACKER_FIELDS = { secret: ["key", "secret"], text: ["user", "account", "url", "hdr", "codes"], flags: ["on"] };
var trackerReady = (id, z) => !!(z && z.on && TRACKERS[id] && TRACKERS[id].needs.every((k) => String(z[k] || "").trim()));
var TRACK_STATES = { booked: "Booked", picked: "Picked up", transit: "In transit", out: "Out for delivery", delivered: "Delivered", failed: "Delivery attempted", returned: "Returning to the shop", unknown: "Waiting for the first scan" };
var S = (v, n = 200) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
function trackState(text) {
  const t = String(text || "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").toLowerCase();
  if (/\brto\b|return(ed|ing)? to (origin|shipper|sender|seller)|returned|reverse|undelivered.*return/.test(t)) return "returned";
  if (/not delivered|undelivered|un delivered|delivery (failed|attempt|exception)|attempt(ed)?\b|failed|refused|rejected|consignee (not|un)|address (issue|incomplete|not found)|exception|on hold|held/.test(t)) return "failed";
  if (/out for delivery|\bofd\b|with delivery (agent|boy|executive)|dispatched for delivery/.test(t)) return "out";
  if (/\bdelivered\b|delivery (done|complete|successful)|shipment delivered|\bdlvd\b/.test(t)) return "delivered";
  if (/in transit|intransit|transit|arriv|depart|reached|received at|bagg|connected|forwarded|dispatched|shipped|hub|facility|sorting|linehaul|on the way|en route|customs|manifested to/.test(t)) return "transit";
  if (/pick(ed)? ?up|pickup (done|complete)|collected|shipment picked|inscan|in scan|soft data|accepted at/.test(t)) return "picked";
  if (/manifest|booked|created|label|info received|information received|pending|not yet|awaiting|ready (to|for) (ship|pickup)|order placed|data received/.test(t)) return "booked";
  return "";
}
function when(a, b) {
  let s = S(a, 60), t = S(b, 20);
  if (!s) return "";
  if (/^\d{10}$/.test(s)) return new Date(+s * 1e3).toISOString();
  if (/^\d{13}$/.test(s)) return (/* @__PURE__ */ new Date(+s)).toISOString();
  if (/^\d{8}$/.test(s)) s = `${s.slice(4)}-${s.slice(2, 4)}-${s.slice(0, 2)}`;
  let m = /^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4})(.*)$/.exec(s);
  if (m) s = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}${m[4]}`;
  if (/^\d{4}$/.test(t)) t = t.slice(0, 2) + ":" + t.slice(2);
  if (t && !/[T ]\d{1,2}:\d{2}/.test(s)) s += " " + t;
  m = /^(\d{4}-\d{2}-\d{2})[T ](\d{1,2}:\d{2}(?::\d{2})?)(?:\.\d+)?\s*(am|pm)?$/i.exec(s);
  if (m) {
    let [h, mi, se] = m[2].split(":");
    if (m[3]) {
      let n = +h % 12;
      if (/pm/i.test(m[3])) n += 12;
      h = String(n);
    }
    const d2 = /* @__PURE__ */ new Date(`${m[1]}T${h.padStart(2, "0")}:${mi}:${se || "00"}+05:30`);
    if (!isNaN(+d2)) return d2.toISOString();
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(s);
  return isNaN(+d) ? S(a, 40) + (t ? " " + t : "") : d.toISOString();
}
function day(a) {
  let s = S(a, 60);
  if (!s) return "";
  let m = /^(\d{4}-\d{2}-\d{2})/.exec(s);
  if (m) return m[1];
  if (/^\d{8}$/.test(s)) return `${s.slice(4)}-${s.slice(2, 4)}-${s.slice(0, 2)}`;
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(s);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  const d = /* @__PURE__ */ new Date(s.replace(/-/g, " ") + " UTC");
  return isNaN(+d) ? "" : d.toISOString().slice(0, 10);
}
var DATE_KEY = /date|time|stamp|_at$|^at$|when|occur/i;
var TEXT_KEY = /status|activity|remark|message|description|detail|action|scan$|^scan|event|instruction|desc/i;
var PLACE_KEY = /location|city|place|origin|hub|centre|center|branch|office/i;
function findScans(j) {
  let best = [], n = 0;
  const walk = (v, depth) => {
    if (!v || typeof v !== "object" || depth > 7 || ++n > 4e3) return;
    if (Array.isArray(v)) {
      const rows = v.map((x) => x && typeof x === "object" && !Array.isArray(x) && Object.keys(x).length === 1 && typeof Object.values(x)[0] === "object" ? Object.values(x)[0] : x).filter((x) => x && typeof x === "object" && !Array.isArray(x));
      if (rows.length && rows.every((r) => Object.keys(r).some((k) => DATE_KEY.test(k)) && Object.keys(r).some((k) => TEXT_KEY.test(k))) && rows.length > best.length) best = rows;
      v.forEach((x) => walk(x, depth + 1));
    } else Object.values(v).forEach((x) => walk(x, depth + 1));
  };
  walk(j, 0);
  const pick = (r, re, not) => {
    for (const k of Object.keys(r)) if (re.test(k) && !(not && not.test(k)) && r[k] != null && typeof r[k] !== "object" && String(r[k]).trim()) return r[k];
    return "";
  };
  return best.map((r) => {
    const dk = Object.keys(r).filter((k) => DATE_KEY.test(k) && r[k] != null && typeof r[k] !== "object"), d = dk.find((k) => /date|stamp|_at$|^at$|when|occur/i.test(k)) || dk[0], tm = dk.find((k) => k !== d && /time/i.test(k));
    return { at: when(d ? r[d] : "", tm ? r[tm] : ""), text: S(pick(r, TEXT_KEY, /code|id$|type$|date|time/i) || pick(r, TEXT_KEY, /date|time/i)), place: S(pick(r, PLACE_KEY), 80) };
  }).filter((e) => e.text);
}
function norm(p) {
  let ev = (p.ev || []).filter((e) => e && e.text).map((e) => ({ at: S(e.at, 40), text: S(e.text), place: S(e.place, 80) }));
  if (!ev.length && p.raw) ev = findScans(p.raw);
  const t = (e) => {
    const d = Date.parse(e.at);
    return isNaN(d) ? 0 : d;
  };
  if (ev.length > 1 && ev.every((e) => t(e))) ev.sort((a, b) => t(b) - t(a));
  else if (ev.length > 1 && t(ev[0]) && t(ev[ev.length - 1]) && t(ev[0]) < t(ev[ev.length - 1])) ev.reverse();
  const say = S(p.say, 120) || (ev[0] ? ev[0].text : ""), st = trackState(say) || (ev[0] ? trackState(ev[0].text) : "") || (ev.length ? "transit" : "unknown");
  const link = S(p.link, 400);
  return { st, say: say || TRACK_STATES[st], eta: st === "delivered" ? "" : day(p.eta), link: /^https:\/\//.test(link) ? link : "", ev: ev.slice(0, 40) };
}
var TrackError = class extends Error {
};
async function ask(url, init = {}, as = "json") {
  const c = new AbortController(), timer = setTimeout(() => c.abort(), 12e3);
  let r;
  try {
    r = await fetch(url, { ...init, signal: c.signal, redirect: "follow" });
  } catch (e) {
    throw new TrackError(e?.name === "AbortError" ? "The tracking service took too long to answer." : "The tracking service couldn't be reached.");
  } finally {
    clearTimeout(timer);
  }
  const text = (await r.text()).slice(0, 4e5);
  if (as === "text") {
    if (!r.ok) throw new TrackError(`The tracking service answered ${r.status}.`);
    return text;
  }
  let j = null;
  try {
    j = JSON.parse(text);
  } catch {
  }
  if (!r.ok) throw new TrackError(r.status === 401 || r.status === 403 ? "The tracking service refused the keys. Check them under Courier tracking." : r.status === 404 ? "The tracking service doesn't know that tracking number yet." : r.status === 429 ? "The tracking service is asking us to slow down. Try again in a few minutes." : `The tracking service answered ${r.status}${j && (j.message || j.error) ? ": " + S(typeof (j.message || j.error) === "string" ? j.message || j.error : JSON.stringify(j.message || j.error), 160) : ""}.`);
  if (j == null) throw new TrackError("The tracking service sent an answer that couldn't be read.");
  return j;
}
var post = (body, headers = {}) => ({ method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", ...headers }, body: JSON.stringify(body) });
var E = encodeURIComponent;
var arr = (v) => Array.isArray(v) ? v : v && typeof v === "object" ? [v] : [];
var SLUGS = {
  aftership: { bluedart: "bluedart", delhivery: "delhivery", dtdc: "dtdc", xpressbees: "xpressbees", ecom: "ecom-express", ekart: "ekart", indiapost: "india-post", shadowfax: "shadowfax", gati: "gati-kwe", professional: "professional-couriers", trackon: "trackon", fedex: "fedex", dhl: "dhl", aramex: "aramex", ups: "ups", shiprocket: "shiprocket", safexpress: "safexpress", amazon: "amazon-logistics-in" },
  trackingmore: { bluedart: "bluedart", delhivery: "delhivery", dtdc: "dtdc", xpressbees: "xpressbees", ecom: "ecom-express", ekart: "ekart", indiapost: "india-post", shadowfax: "shadowfax", gati: "gati-kwe", professional: "professional-couriers", trackon: "trackon", fedex: "fedex", dhl: "dhl", aramex: "aramex", ups: "ups", shiprocket: "shiprocket", safexpress: "safexpress", maruti: "shree-maruti", tirupati: "shree-tirupati", smartr: "smartr-logistics" },
  clickpost: { bluedart: "5", delhivery: "4", dtdc: "9", xpressbees: "6", ecom: "3", ekart: "24", indiapost: "22", shadowfax: "11", fedex: "1", aramex: "2", gati: "16" }
};
function slug(id, z, courier) {
  for (const part of String(z.codes || "").split(/[,\n;]+/)) {
    const [k, v] = part.split("=").map((x) => x.trim());
    if (k && v && k.toLowerCase() === courier) return v;
  }
  return (SLUGS[id] || {})[courier] || "";
}
var ASK = {
  // Blue Dart (API gateway): a sign-in token from the client ID and secret, then the tracking query with the
  // account's login ID and tracking licence key.
  bluedart: async (z, awb) => {
    const base = "https://apigateway.bluedart.com/in/transportation";
    const tok = await ask(base + "/token/v1/login", { headers: { ClientID: z.key, clientSecret: z.secret, Accept: "application/json" } });
    const jwt = tok.JWTToken || tok.jwtToken || tok.token;
    if (!jwt) throw new TrackError("Blue Dart didn't accept the client ID and secret.");
    const j = await ask(`${base}/tracking/v1/shipment?handler=tnt&loginid=${E(z.user)}&numbers=${E(awb)}&format=json&lickey=${E(z.account)}&scan=1&action=custawbquery&verno=1&awb=awb`, { headers: { JWTToken: jwt, Accept: "application/json" } });
    const s = arr(j?.ShipmentData?.Shipment)[0] || arr(j?.ShipmentData)[0] || {};
    if (s.Status && /incorrect|invalid|not found|no (data|record)/i.test(String(s.Status)) && !s.Scans) throw new TrackError("Blue Dart doesn't know that waybill number yet.");
    return norm({ say: s.Status, eta: s.ExpectedDelivery || s.ExpectedDeliveryDate, raw: j, ev: arr(s.Scans).map((x) => x.ScanDetail || x).flatMap(arr).map((d) => ({ at: when(d.ScanDate, d.ScanTime), text: d.Scan, place: d.ScannedLocation })) });
  },
  delhivery: async (z, awb) => {
    const j = await ask(`https://track.delhivery.com/api/v1/packages/json/?waybill=${E(awb)}`, { headers: { Authorization: "Token " + z.key, Accept: "application/json" } });
    const s = arr(j?.ShipmentData)[0]?.Shipment;
    if (!s) throw new TrackError(S(j?.Error || j?.rmk, 160) || "Delhivery doesn't know that waybill number yet.");
    return norm({ say: s.Status?.Status, eta: s.ExpectedDeliveryDate || s.PromisedDeliveryDate, raw: j, ev: arr(s.Scans).map((x) => x.ScanDetail || x).map((d) => ({ at: when(d.ScanDateTime || d.StatusDateTime), text: d.Instructions && d.Instructions !== d.Scan ? `${d.Scan}: ${d.Instructions}` : d.Scan, place: d.ScannedLocation })) });
  },
  dtdc: async (z, awb) => {
    const j = await ask(z.url && /^https:\/\//.test(z.url) ? z.url : "https://blktracksvc.dtdc.com/dtdc-api/rest/JSONCnTrk/getTrackDetails", post({ trkType: "cnno", strcnno: awb, addtnlDtl: "Y" }, { "X-Access-Token": z.key }));
    if (j?.statusFlag === false || j?.status && /fail/i.test(String(j.status)) && !j.trackDetails) throw new TrackError(S(j?.errorDetails?.[0]?.value || j?.message, 160) || "DTDC doesn't know that consignment number yet.");
    const h = j?.trackHeader || {};
    return norm({ say: h.strStatus, eta: h.strExpectedDeliveryDate || h.strRevExpectedDeliveryDate, raw: j, ev: arr(j?.trackDetails).map((d) => ({ at: when(d.strActionDate, d.strActionTime), text: d.strAction + (d.sTrRemarks || d.strRemarks ? ": " + (d.sTrRemarks || d.strRemarks) : ""), place: d.strOrigin || d.strDestination })) });
  },
  // Xpressbees and NimbusPost run the same API: sign in with the account's email and password, then ask.
  xpressbees: (z, awb) => beesLike("https://shipment.xpressbees.com/api", "/shipments2/track/", z, awb, "Xpressbees"),
  nimbuspost: (z, awb) => beesLike("https://api.nimbuspost.com/v1", "/shipments/track/", z, awb, "NimbusPost"),
  ecom: async (z, awb) => {
    const x = await ask(`https://plapi.ecomexpress.in/track_me/api/mawbd/?awb=${E(awb)}&username=${E(z.user)}&password=${E(z.secret)}`, {}, "text");
    const field = (src, name) => {
      const m = new RegExp(`<field[^>]*name="${name}"[^>]*>([^<]*)</field>`, "i").exec(src);
      return m ? m[1].replace(/&amp;/g, "&").trim() : "";
    };
    const scans = [...x.matchAll(/<object[^>]*model="scan_stages"[^>]*>([\s\S]*?)<\/object>/gi)].map((m) => ({ at: when(field(m[1], "updated_on")), text: field(m[1], "status") || field(m[1], "reason_code"), place: field(m[1], "location_city") || field(m[1], "scan_location") || field(m[1], "location") }));
    const say = field(x, "status") || field(x, "tracking_status");
    if (!say && !scans.length) throw new TrackError(/auth|unauthori|invalid/i.test(x.slice(0, 400)) ? "Ecom Express refused the username and password." : "Ecom Express doesn't know that AWB number yet.");
    return norm({ say, eta: field(x, "expected_date"), ev: scans });
  },
  shiprocket: async (z, awb) => {
    const tok = (await ask("https://apiv2.shiprocket.in/v1/external/auth/login", post({ email: z.user, password: z.secret }))).token;
    if (!tok) throw new TrackError("Shiprocket didn't accept the API user's email and password.");
    const j = await ask(`https://apiv2.shiprocket.in/v1/external/courier/track/awb/${E(awb)}`, { headers: { Authorization: "Bearer " + tok, Accept: "application/json" } });
    const d = j?.tracking_data || {};
    if (d.track_status === 0 && !arr(d.shipment_track_activities).length && !arr(d.shipment_track).length) throw new TrackError(S(d.error, 160) || "Shiprocket has no scans for that AWB number yet.");
    return norm({ say: arr(d.shipment_track)[0]?.current_status, eta: d.etd || arr(d.shipment_track)[0]?.edd, link: d.track_url, raw: j, ev: arr(d.shipment_track_activities).map((a) => ({ at: when(a.date), text: a["sr-status-label"] && a["sr-status-label"] !== "NA" ? a["sr-status-label"] : a.activity, place: a.location })) });
  },
  ithink: async (z, awb) => {
    const j = await ask("https://api.ithinklogistics.com/api_v3/order/track.json", post({ data: { awb_number_list: awb, access_token: z.key, secret_key: z.secret } }));
    const d = j?.data?.[awb] || Object.values(j?.data || {})[0];
    if (!d || d.message && !d.scan_details && !d.current_status) throw new TrackError(S(d?.message || j?.html_message || j?.message, 160) || "iThink Logistics doesn't know that AWB number yet.");
    return norm({ say: d.current_status, eta: d.expected_delivery_date, raw: j, ev: arr(d.scan_details).map((s) => ({ at: when(s.status_date_time || s.scan_date_time), text: s.status_remark && s.status_remark !== s.status ? `${s.status}: ${s.status_remark}` : s.status, place: s.status_location || s.scan_location })) });
  },
  clickpost: async (z, awb, courier) => {
    const cp = slug("clickpost", z, courier) || S(z.account, 12);
    if (!cp) throw new TrackError(`ClickPost needs its carrier number for this courier. Add it under Courier tracking \u2192 ClickPost \u2192 courier codes (for example ${courier}=5).`);
    const j = await ask(`https://api.clickpost.in/api/v2/track-order/?username=${E(z.user)}&key=${E(z.key)}&waybill=${E(awb)}&cp_id=${E(cp)}`);
    const r = j?.result?.[awb] || Object.values(j?.result || {})[0];
    if (!r || r.valid === false) throw new TrackError(S(j?.meta?.message, 160) || "ClickPost doesn't know that AWB number yet.");
    const one = (s) => ({ at: when(s.timestamp || s.created_at), text: s.clickpost_status_description || s.remark || s.status, place: s.location });
    return norm({ say: r.latest_status?.clickpost_status_description || r.latest_status?.remark, eta: r.additional?.courier_partner_edd, raw: j, ev: arr(r.scans).map(one) });
  },
  aftership: async (z, awb, courier) => {
    const H = { "as-api-key": z.key, Accept: "application/json" }, base = "https://api.aftership.com/tracking/2025-07/trackings", sl = slug("aftership", z, courier);
    const find = async () => arr((await ask(`${base}?tracking_numbers=${E(awb)}`, { headers: H }))?.data?.trackings)[0];
    let t = await find();
    if (!t) {
      await ask(base, post({ tracking_number: awb, ...sl ? { slug: sl } : {} }, H)).catch((e) => {
        if (!/already/i.test(String(e?.message))) throw e;
      });
      t = await find();
    }
    if (!t) throw new TrackError("AfterShip has started following that parcel. Its scans show here in a few minutes.");
    return norm({ say: t.subtag_message || t.tag, eta: t.courier_estimated_delivery_date?.estimated_delivery_date || t.aftership_estimated_delivery_date?.estimated_delivery_date || t.expected_delivery, link: t.courier_tracking_link, raw: t, ev: arr(t.checkpoints).map((c) => ({ at: when(c.checkpoint_time), text: c.message || c.subtag_message, place: c.location || [c.city, c.state].filter(Boolean).join(", ") })) });
  },
  trackingmore: async (z, awb, courier) => {
    const H = { "Tracking-Api-Key": z.key, Accept: "application/json" }, base = "https://api.trackingmore.com/v4/trackings", sl = slug("trackingmore", z, courier);
    const find = async () => arr((await ask(`${base}/get?tracking_numbers=${E(awb)}`, { headers: H }))?.data)[0];
    let t = await find();
    if (!t) {
      if (!sl) throw new TrackError("TrackingMore needs its code for this courier. Add it under Courier tracking \u2192 TrackingMore \u2192 courier codes.");
      await ask(base + "/create", post({ tracking_number: awb, courier_code: sl }, H)).catch((e) => {
        if (!/exist/i.test(String(e?.message))) throw e;
      });
      t = await find();
    }
    if (!t) throw new TrackError("TrackingMore has started following that parcel. Its scans show here in a few minutes.");
    const info = [...arr(t.destination_info?.trackinfo), ...arr(t.origin_info?.trackinfo)];
    return norm({ say: t.latest_event || t.delivery_status, eta: t.scheduled_delivery_date, raw: t, ev: info.map((c) => ({ at: when(c.checkpoint_date), text: c.tracking_detail, place: c.location })) });
  },
  ship24: async (z, awb) => {
    const j = await ask("https://api.ship24.com/public/v1/trackers/track", post({ trackingNumber: awb }, { Authorization: "Bearer " + z.key }));
    const t = arr(j?.data?.trackings)[0];
    if (!t) throw new TrackError("Ship24 doesn't know that tracking number yet.");
    return norm({ say: arr(t.events)[0]?.status || t.shipment?.statusMilestone, eta: t.shipment?.delivery?.estimatedDeliveryDate, raw: t, ev: arr(t.events).map((e) => ({ at: when(e.occurrenceDatetime || e.datetime), text: e.status, place: e.location })) });
  },
  track17: async (z, awb) => {
    const H = { "17token": z.key }, base = "https://api.17track.net/track/v2.2";
    const get = async () => arr((await ask(base + "/gettrackinfo", post([{ number: awb }], H)))?.data?.accepted)[0];
    let t = await get();
    if (!t) {
      await ask(base + "/register", post([{ number: awb }], H));
      t = await get();
    }
    const info = t?.track_info;
    if (!info) throw new TrackError("17TRACK has started following that parcel. Its scans show here in a few minutes.");
    return norm({ say: info.latest_event?.description || info.latest_status?.status, eta: info.time_metrics?.estimated_delivery_date?.to, raw: info, ev: arr(info.tracking?.providers).flatMap((p) => arr(p.events)).map((e) => ({ at: when(e.time_iso || e.time_utc), text: e.description, place: e.location })) });
  },
  // The shop's own choice: any address that answers with JSON. {awb} and {courier} in the address are filled in; an
  // optional header ("Name: value") carries the key. The scans are found wherever they sit in the answer.
  custom: async (z, awb, courier) => {
    const url = String(z.url || "").replace(/\{awb\}/g, E(awb)).replace(/\{courier\}/g, E(courier));
    if (!/^https:\/\//.test(url)) throw new TrackError("The tracking address must start with https://.");
    const headers = { Accept: "application/json" }, h = /^([\w-]{1,60})\s*:\s*(.*)$/.exec(String(z.hdr || "").trim());
    if (h) headers[h[1]] = h[2].replace(/\{key\}/g, String(z.key || ""));
    else if (z.key) headers.Authorization = "Bearer " + z.key;
    const j = await ask(url, { headers });
    const deep = (re) => {
      let out = "";
      const walk = (v, d) => {
        if (out || !v || typeof v !== "object" || d > 4) return;
        for (const [k, x] of Object.entries(v)) {
          if (out) return;
          if (re.test(k) && x != null && typeof x !== "object" && String(x).trim()) out = String(x);
          else if (x && typeof x === "object" && !Array.isArray(x)) walk(x, d + 1);
        }
      };
      walk(j, 0);
      return out;
    };
    const live = norm({ say: deep(/^(current_?status|latest_?status|status|shipment_?status|state)$/i), eta: deep(/^(edd|eta|etd|expected_?delivery(_?date)?|estimated_?delivery(_?date)?)$/i), link: deep(/^(track(ing)?_?(url|link))$/i), raw: j });
    if (live.st === "unknown" && !live.ev.length) throw new TrackError("That address answered, but no status or scans could be found in its answer.");
    return live;
  }
};
async function beesLike(base, path, z, awb, name) {
  const lg = await ask(base + "/users/login", post({ email: z.user, password: z.secret })), tok = typeof lg?.data === "string" ? lg.data : lg?.data?.token || lg?.token;
  if (!tok) throw new TrackError(`${name} didn't accept the email and password.`);
  const j = await ask(base + path + E(awb), { headers: { Authorization: "Bearer " + tok, Accept: "application/json" } });
  const d = j?.data;
  if (!d || j.status === false) throw new TrackError(S(j?.message, 160) || `${name} doesn't know that AWB number yet.`);
  return norm({ say: d.status, eta: d.edd || d.expected_delivery_date, raw: j, ev: arr(d.history).map((h) => ({ at: when(h.event_time), text: h.message || h.status_code, place: h.location })) });
}
function pickTracker(saved, courier) {
  const ok = (id) => trackerReady(id, saved[id]);
  if (TRACKERS[courier] && ok(courier)) return courier;
  for (const kind of ["multi", "custom"]) for (const id of Object.keys(TRACKERS)) if (TRACKERS[id].kind === kind && ok(id)) return id;
  const aggs = Object.keys(TRACKERS).filter((id) => TRACKERS[id].kind === "agg" && ok(id));
  return aggs.length === 1 ? aggs[0] : "";
}
async function trackLive(id, z, awb, courier) {
  const f = ASK[id];
  if (!f) throw new TrackError("Unknown tracking service.");
  const n = String(awb || "").trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9 _-]{3,39}$/.test(n)) throw new TrackError("That doesn't look like a tracking number.");
  try {
    return await f(z, n, courier);
  } catch (e) {
    if (e instanceof TrackError) throw e;
    throw new TrackError("The tracking service's answer couldn't be read.");
  }
}

// worker/db-worker.ts
var V = CFDB_VERSION;
var CHUNK = 9e5;
var enc = new TextEncoder();
var dec = new TextDecoder();
function otherToken(env, account) {
  if (!/^[\w-]{1,64}$/.test(account)) return "";
  try {
    return String(JSON.parse(env["CFX_" + account.replace(/-/g, "_")] || "null")?.t || "");
  } catch {
    return "";
  }
}
var cfxSubs = /* @__PURE__ */ new Map();
function otherAccounts(env) {
  const out = [];
  for (const k of Object.keys(env)) if (k.startsWith("CFX_")) {
    try {
      const j = JSON.parse(env[k]);
      if (j?.t) out.push({ id: k.slice(4), name: String(j.n || "").slice(0, 80) });
    } catch {
    }
  }
  return out;
}
var ORIGIN = "";
var SCHEMA = CFDB_SCHEMA;
var cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, x-sha", "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS", "Access-Control-Max-Age": "86400", "Access-Control-Expose-Headers": "x-sha, x-updated" };
var json = (o, status2 = 200) => new Response(JSON.stringify(o), { status: status2, headers: { ...cors, "Content-Type": "application/json" } });
var err = (status2, error) => json({ error }, status2);
var b64u = (b) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
var unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
var hex3 = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function hmac(secret, data) {
  if (!secret) throw new Error("This database Worker has no SECRET, so it can't sign anyone in. Run Database update in the Studio (Settings \u2192 Updates) with this account's Cloudflare token connected: it adds one.");
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(data)));
}
var emailOk = (e) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(e);
var scopeOk = (s) => /^(studio|site):[a-z0-9][a-z0-9-]{0,59}$/.test(s);
var pathOk = (p) => !!p && p.length < 400 && !p.includes("..") && !p.startsWith("/") && /^[\w\-./ ()@+,]+$/.test(p);
var TYPES = { json: "application/json", html: "text/html; charset=utf-8", css: "text/css", js: "text/javascript", md: "text/markdown", txt: "text/plain", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", avif: "image/avif", pdf: "application/pdf", ico: "image/x-icon", mp4: "video/mp4", webm: "video/webm" };
var typeOf = (p) => TYPES[(p.split(".").pop() || "").toLowerCase()] || "application/octet-stream";
var publicPath = (p) => p === "content.json" || p === "cms/site.json" || p.startsWith("assets/");
async function sessionFor(env, email) {
  const body = b64u(enc.encode(JSON.stringify({ e: email, x: Date.now() + 30 * 864e5 })));
  return body + "." + b64u(await hmac(env.SECRET, "s:" + body));
}
async function who(env, req) {
  const t = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const [body, sig] = t.split(".");
  if (!body || !sig) return null;
  if (b64u(await hmac(env.SECRET, "s:" + body)) !== sig) return null;
  try {
    const o = JSON.parse(new TextDecoder().decode(unb64u(body)));
    return o.x > Date.now() && emailOk(o.e) ? o.e : null;
  } catch {
    return null;
  }
}
var pinOn = async (env) => !!(await getSetting(env, "_db", "pin").catch(() => null))?.on;
var pinWeak = (pin) => /^(\d)\1+$/.test(pin) || "0123456789".includes(pin) || "9876543210".includes(pin) || ["1212", "2580", "0852", "121212", "123123", "112233"].includes(pin);
var pinHash = async (env, email, salt, pin) => b64u(await hmac(env.SECRET, "pin:" + email + ":" + salt + ":" + pin));
var devHash = async (env, dev) => b64u(await hmac(env.SECRET, "dev:" + dev));
async function pinDevice(env, email) {
  const dev = b64u(crypto.getRandomValues(new Uint8Array(24)));
  await env.DB.prepare("insert into pin_dev (email, dev, at) values (?, ?, ?)").bind(email, await devHash(env, dev), Date.now()).run();
  await env.DB.prepare("delete from pin_dev where email = ? and dev not in (select dev from pin_dev where email = ? order by at desc limit 8)").bind(email, email).run();
  return dev;
}
var isDbOwner = async (env, e) => !!await env.DB.prepare("select 1 from members where email = ? and role = 'owner' and scope like 'studio:%' limit 1").bind(e).first() || !await env.DB.prepare("select 1 from members where scope like 'studio:%' limit 1").first() && !!await env.DB.prepare("select 1 from members where email = ? and role = 'owner' limit 1").bind(e).first();
async function gsCfg(env) {
  return await getSetting(env, "_db", "google") || {};
}
async function gsOrigin(env, origin) {
  if (!/^https:\/\/[a-z0-9.-]{1,200}(:\d{1,5})?$/i.test(origin)) return;
  const g = await gsCfg(env), list = g.origins || [];
  if (list.includes(origin)) return;
  await putSetting(env, "_db", "google", { ...g, origins: [...list, origin].slice(-60) });
}
var gsKeys = null;
async function gsEmail(idToken, aud, nonce) {
  try {
    const [h, b, sg] = idToken.split(".");
    if (!h || !b || !sg) return "";
    const head = JSON.parse(dec.decode(unb64u(h))), c = JSON.parse(dec.decode(unb64u(b)));
    if (head.alg !== "RS256") return "";
    if (!gsKeys || Date.now() - gsKeys.at > 36e5 || !gsKeys.keys.some((k) => k.kid === head.kid)) {
      const r = await fetch("https://www.googleapis.com/oauth2/v3/certs");
      if (!r.ok) return "";
      gsKeys = { at: Date.now(), keys: (await r.json()).keys || [] };
    }
    const jwk = gsKeys.keys.find((k) => k.kid === head.kid);
    if (!jwk) return "";
    const key = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, unb64u(sg), enc.encode(h + "." + b))) return "";
    if (c.iss !== "https://accounts.google.com" && c.iss !== "accounts.google.com" || c.aud !== aud || !(+c.exp * 1e3 > Date.now()) || c.nonce !== nonce) return "";
    if (c.email_verified !== true && c.email_verified !== "true") return "";
    const email = String(c.email || "").trim().toLowerCase();
    return emailOk(email) ? email : "";
  } catch {
    return "";
  }
}
function gsPage(title, text, finish = false) {
  const esc3 = (x) => x.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  const script = finish ? `<script>(function(){var q=new URLSearchParams(location.hash.slice(1)),h=document.getElementById("h"),p=document.getElementById("p");try{history.replaceState(null,"",location.pathname)}catch(e){}
function say(a,b){h.textContent=a;p.textContent=b}
if(q.get("error")||!q.get("id_token")){say("Not signed in",q.get("error")==="access_denied"?"You closed Google's sign-in. You can close this window.":"Google didn't finish the sign-in. Close this window and try again.");return}
fetch("/auth/google/finish",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id_token:q.get("id_token"),state:q.get("state")})}).then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})}).then(function(x){if(x.ok){say("Signed in","You can close this window and go back.");setTimeout(function(){try{window.close()}catch(e){}},400)}else say("Not signed in",(x.j&&x.j.error)||"Something went wrong. Close this window and try again.")}).catch(function(){say("Not signed in","Couldn't reach the sign-in. Close this window and try again.")})})();</script>` : "";
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>Sign in</title><style>body{font:16px/1.6 system-ui,sans-serif;max-width:420px;margin:18vh auto;padding:0 20px;color:#1d2433;text-align:center}p{color:#5b6475}</style><h1 id="h">${esc3(title)}</h1><p id="p">${esc3(text)}</p>${script}`, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Frame-Options": "DENY" } });
}
var roleOf = async (env, scope, email) => email ? (await env.DB.prepare("select role from members where scope = ? and email = ?").bind(scope, email).first())?.role || null : null;
async function privsFor(env, scope, role) {
  if (isAdminRole(role)) return privsOf(role);
  let saved = null;
  try {
    const r = await env.DB.prepare("select privs from role_mgmt where scope = ? and role = ?").bind(scope, String(role)).first();
    if (r) saved = JSON.parse(r.privs);
  } catch {
  }
  return privsOf(role, saved);
}
async function fileMay(env, scope, email, path, shared, write) {
  const r = fileRule(path, userKey(email), shared);
  if (!r.project) return write ? r.write : r.read;
  const own = await env.DB.prepare("select email from project_owners where scope = ? and project = ?").bind(scope, r.project).first().catch(() => null);
  if (own) return own.email === email;
  if (!write) return false;
  const pre = "projects/" + r.project + "/";
  if (await env.DB.prepare("select 1 from files where scope = ? and substr(path, 1, ?) = ? limit 1").bind(scope, pre.length, pre).first()) return false;
  await env.DB.prepare("insert into project_owners (scope, project, email, at) values (?, ?, ?, ?) on conflict (scope, project) do nothing").bind(scope, r.project, email, (/* @__PURE__ */ new Date()).toISOString()).run();
  const now = await env.DB.prepare("select email from project_owners where scope = ? and project = ?").bind(scope, r.project).first();
  return now?.email === email;
}
async function readFile(env, scope, path) {
  const f = await env.DB.prepare("select sha, size, parts, type, updated_at from files where scope = ? and path = ?").bind(scope, path).first();
  if (!f) return null;
  if (+f.parts === 0) {
    const o2 = env.MEDIA ? await env.MEDIA.get(mediaKey(scope, path)) : null;
    return o2 ? { ...f, bytes: new Uint8Array(await o2.arrayBuffer()) } : null;
  }
  const rows = (await env.DB.prepare("select data from chunks where scope = ? and path = ? order by n").bind(scope, path).all()).results || [];
  const parts = rows.map((r) => new Uint8Array(r.data));
  const out = new Uint8Array(parts.reduce((a, b) => a + b.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return { ...f, bytes: out };
}
async function sha1(b) {
  return hex3(await crypto.subtle.digest("SHA-1", b));
}
var diySelfSites = /* @__PURE__ */ new Map();
async function isDiySelfSite(env, site) {
  const c = diySelfSites.get(site);
  if (c && Date.now() - c.at < 3e5) return c.v;
  let v = false;
  try {
    v = !!await env.DB.prepare("select 1 from diy_track where json_extract(data, '$.plan') = 'self' and json_extract(data, '$.auto.site') = ? limit 1").bind(site).first();
  } catch {
  }
  diySelfSites.set(site, { v, at: Date.now() });
  return v;
}
var DIY_HERE = "This is a self-edit website: its data is kept only in its own database on its Cloudflare account, never in the Studio's database.";
async function writeFile(env, scope, path, bytes, sha) {
  if (scope.startsWith("site:") && await isDiySelfSite(env, scope.slice(5))) throw Object.assign(new Error(DIY_HERE), { status: 403 });
  const s = sha || "c" + await sha1(bytes);
  const upsert = "insert into files (scope, path, sha, size, parts, type, updated_at) values (?, ?, ?, ?, ?, ?, ?) on conflict (scope, path) do update set sha = excluded.sha, size = excluded.size, parts = excluded.parts, type = excluded.type, updated_at = excluded.updated_at";
  if (env.MEDIA && isSiteMedia(scope, path)) {
    let put = false;
    try {
      put = !!await env.MEDIA.put(mediaKey(scope, path), bytes, { httpMetadata: { contentType: typeOf(path) } });
    } catch {
    }
    if (put) {
      await env.DB.batch([env.DB.prepare("delete from chunks where scope = ? and path = ?").bind(scope, path), env.DB.prepare(upsert).bind(scope, path, s, bytes.length, 0, typeOf(path), (/* @__PURE__ */ new Date()).toISOString())]);
      return s;
    }
  }
  const n = Math.max(1, Math.ceil(bytes.length / CHUNK));
  const st = [env.DB.prepare("delete from chunks where scope = ? and path = ?").bind(scope, path)];
  for (let i = 0; i < n; i++) st.push(env.DB.prepare("insert into chunks (scope, path, n, data) values (?, ?, ?, ?)").bind(scope, path, i, bytes.slice(i * CHUNK, (i + 1) * CHUNK)));
  st.push(env.DB.prepare("insert into files (scope, path, sha, size, parts, type, updated_at) values (?, ?, ?, ?, ?, ?, ?) on conflict (scope, path) do update set sha = excluded.sha, size = excluded.size, parts = excluded.parts, type = excluded.type, updated_at = excluded.updated_at").bind(scope, path, s, bytes.length, n, typeOf(path), (/* @__PURE__ */ new Date()).toISOString()));
  await env.DB.batch(st);
  return s;
}
async function mediaDrop(env, scope, paths) {
  if (!env.MEDIA) return;
  const keys = paths.filter((x) => isSiteMedia(scope, x)).map((x) => mediaKey(scope, x));
  for (let i = 0; i < keys.length; i += 500) await env.MEDIA.delete(keys.slice(i, i + 500)).catch(() => {
  });
}
async function mediaDropSite(env, scope) {
  if (!env.MEDIA || !scope.startsWith("site:")) return;
  try {
    for (let cur, i = 0; i < 50; i++) {
      const l = await env.MEDIA.list({ prefix: mediaKey(scope, ""), cursor: cur, limit: 500 });
      const keys = (l.objects || []).map((o) => o.key);
      if (keys.length) await env.MEDIA.delete(keys);
      if (!l.truncated) break;
      cur = l.cursor;
    }
  } catch {
  }
}
async function mediaServe(env, req, f, scope, path, cors2) {
  const size = +f.size || 0, head = { ...cors2, "Content-Type": f.type || typeOf(path), "Cache-Control": "public, max-age=31536000, immutable", "x-sha": String(f.sha || ""), "x-updated": String(f.updated_at || ""), "Accept-Ranges": "bytes" };
  const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("Range") || "");
  if (rg && (rg[1] || rg[2])) {
    const from = rg[1] ? +rg[1] : Math.max(0, size - +rg[2]), to = rg[1] && rg[2] ? Math.min(+rg[2], size - 1) : size - 1;
    if (from >= size || from > to) return new Response(null, { status: 416, headers: { ...cors2, "Content-Range": `bytes */${size}` } });
    const o2 = await env.MEDIA.get(mediaKey(scope, path), { range: { offset: from, length: to - from + 1 } });
    if (!o2) return err(404, "Not found.");
    return new Response(o2.body, { status: 206, headers: { ...head, "Content-Range": `bytes ${from}-${to}/${size}`, "Content-Length": String(to - from + 1) } });
  }
  const o = await env.MEDIA.get(mediaKey(scope, path));
  if (!o) return err(404, "Not found.");
  return new Response(o.body, { headers: { ...head, "Content-Length": String(size) } });
}
var acctMediaSeen = /* @__PURE__ */ new Map();
async function acctMedia(cfa, account) {
  const c = acctMediaSeen.get(account);
  if (c && Date.now() - c.at < 3e5) return c.b;
  let b = "";
  try {
    const st = await cfa(`/workers/scripts/${CFDB_WORKER_NAME}/settings`);
    b = String((Array.isArray(st?.bindings) ? st.bindings : []).find((x) => x?.type === "r2_bucket" && x?.name === MEDIA_BINDING)?.bucket_name || "");
  } catch {
  }
  acctMediaSeen.set(account, { b, at: Date.now() });
  return b;
}
var r2Obj = (account, tok, bucket, key, init = {}) => fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/r2/buckets/${encodeURIComponent(bucket)}/objects/${key.split("/").map(encodeURIComponent).join("/")}`, { ...init, headers: { Authorization: "Bearer " + tok, ...init.headers || {} } });
var cleanFrom = (x) => {
  const t = oneLine(String(x ?? "")).slice(0, 160);
  return /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(t) || /^[^<>@,;]{1,80}<[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+>$/.test(t) ? t : "";
};
function fromOf(E2, kind) {
  let o = E2;
  for (const k of kind.split(".")) o = o && typeof o === "object" ? o[k] : void 0;
  return o && typeof o === "object" ? cleanFrom(o.from) : "";
}
async function sendMail(env, to, subject, html, replyTo, from) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) throw new Error("Email isn't set up on this database (Resend).");
  const src = env.MAIL_SRC || "this database's own Resend key (an earlier setup; set the Studio's Resend in Settings \u2192 Project defaults \u2192 Studio \u2192 Email (Resend))";
  const send = (f) => fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ from: f, to: Array.isArray(to) ? to : [to], subject, html, ...replyTo ? { reply_to: replyTo } : {} }) });
  const mine = cleanFrom(from);
  let r = await send(mine || env.MAIL_FROM);
  if (!r.ok && mine && mine !== env.MAIL_FROM && r.status >= 400 && r.status < 500) r = await send(env.MAIL_FROM);
  if (!r.ok) throw new Error("Resend didn't accept the email (" + r.status + "): " + (await r.text()).slice(0, 200) + ` \xB7 The sender \u201C${env.MAIL_FROM}\u201D comes from ${src}. Change it there, or verify its domain in Resend.`);
}
var EMAIL_RE = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
var hesc = (x) => String(x).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
var oneLine = (x) => String(x).replace(/[\r\n]+/g, " ").trim();
var fill = (t, vars) => String(t).replace(/\{(\w+)\}/g, (m, k) => k in vars ? vars[k] : m);
var paras = (t, style = "margin:0 0 12px") => String(t).trim().split(/\n\s*\n/).filter((p) => p.trim()).map((p) => `<p style="${style}">${hesc(p.trim()).replace(/\n/g, "<br>")}</p>`).join("");
var WRAP = (inner) => `<div style="font:15px/1.55 system-ui,Segoe UI,Arial,sans-serif;color:#111;max-width:560px">${inner}</div>`;
async function studioMails(env, id) {
  try {
    const f = await readFile(env, "studio:" + id, "public/emails.json");
    const o = f ? JSON.parse(new TextDecoder().decode(f.bytes)) || {} : {};
    Object.defineProperty(o, "__id", { value: id, enumerable: false });
    return o;
  } catch {
    return {};
  }
}
function studioMail(E2, key, vars, blocks, std) {
  const T = E2 && typeof E2[key] === "object" ? E2[key] : {}, tp = tplOf(E2 || {}, key);
  const subject = T.subject ? oneLine(fill(String(T.subject), vars)).slice(0, 150) || std.subject : std.subject;
  const withLogo = { logo: E2?.logo && E2.__id && ORIGIN ? logoImg(`${ORIGIN}/brandlogo?s=${E2.__id}`) : "", ...blocks }, K = MAIL_KINDS[key];
  return { subject, html: tp ? mailEmail(tp, vars, withLogo, WRAP) : K?.diy ? mailEmail(K.std, vars, withLogo, WRAP) : std.html, from: cleanFrom(T.from) || cleanFrom(E2?.fromDefault) };
}
async function dmail(env, id, key, vars, blocks, std) {
  const E2 = await studioMails(env, id).catch(() => null);
  return studioMail(E2, key, { studio: oneLine(String(E2?.name || "")) || "our studio", ...vars }, blocks, std);
}
var dlink = (url, label, btn = true) => url ? `<p style="margin:0 0 12px">${btn ? `<a href="${hesc(url)}" style="display:inline-block;background:#3b3a78;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:8px">${hesc(label)}</a>` : `<a href="${hesc(url)}" style="color:#2b5fae">${hesc(label)}</a>`}</p>` : "";
async function siteContent(env, site) {
  const f = await readFile(env, "site:" + site, "content.json");
  if (!f) return null;
  try {
    return JSON.parse(new TextDecoder().decode(f.bytes));
  } catch {
    return null;
  }
}
var contentKept = /* @__PURE__ */ new Map();
async function siteContentKept(env, site) {
  const m = await env.DB.prepare("select sha from files where scope = ? and path = ?").bind("site:" + site, "content.json").first();
  if (!m) return null;
  const k = contentKept.get(site);
  if (k && k.sha === String(m.sha)) return k.c;
  const c = await siteContent(env, site);
  if (c) {
    if (contentKept.size > 200) contentKept.clear();
    contentKept.set(site, { sha: String(m.sha), c });
  }
  return c;
}
var siteName = (c, site) => oneLine(String(c?.brand?.name || c?.brand?.logoText || site));
async function notifyEnquiry(env, site, data, page) {
  env = await siteMail(env, site);
  const c = await siteContent(env, site);
  if (!c) return "";
  const F = c?.contact?.form || {}, E2 = c?.emails && typeof c.emails === "object" ? c.emails : {};
  const wantOwner = !!data.order_no && isBiz(c) || F.notify === true || F.notifyAsk !== 1, wantReply = E2.reply?.on === true && EMAIL_RE.test(data.email || "");
  if (!wantOwner && !wantReply) return "";
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) return wantOwner ? "Not emailed: email (Resend) isn't set up on this site's database." : "";
  const since = new Date(Date.now() - 36e5).toISOString();
  const n = await env.DB.prepare("select count(*) n from enquiries where site = ? and created_at > ?").bind(site, since).first();
  if ((n?.n || 0) > 40) return wantOwner ? "Not emailed: more than 40 enquiries in an hour, so emails are paused." : "";
  const name = siteName(c, site);
  const addrs = (x) => [...new Set(String(x || "").split(/[,;\s]+/).map((y) => y.trim().toLowerCase()).filter((y) => EMAIL_RE.test(y)))].slice(0, 3);
  let owners = addrs(F.notifyTo);
  if (!owners.length) owners = addrs(c?.contact?.email);
  if (!owners.length && wantOwner) owners = addrs(((await env.DB.prepare("select email from members where scope = ? order by role = 'owner' desc limit 3").bind("site:" + site).all()).results || []).map((r) => r.email).join(","));
  let said = wantOwner && !owners.length ? "Not emailed: no address to send to. Fill in \u201CSend to\u201D under Enquiry form." : "";
  const vars = { name: oneLine(data.name || ""), site: name, page: page || "", email: oneLine(data.email || "") };
  const label = (k) => k.replace(/[-_]+/g, " ").replace(/^./, (ch) => ch.toUpperCase());
  const rows = Object.entries(data).filter(([k]) => k !== "consent" && k !== "okey" && k !== "pay_state" && k !== "rz_order" && k !== "pay_gw" && k !== "cart" && k !== "_items" && !(k === "message" && data.order_no) && !k.startsWith("_")).map(([k, v]) => `<tr><td style="padding:6px 14px 6px 0;color:#667;vertical-align:top;white-space:nowrap">${hesc(label(k))}</td><td style="padding:6px 0;white-space:pre-wrap">${hesc(v)}</td></tr>`).join("");
  const table = `<table style="border-collapse:collapse;margin:0 0 14px">${rows}</table>`;
  const jobs = [];
  if (wantOwner && owners.length) {
    const OO = E2.orderOwner && typeof E2.orderOwner === "object" ? E2.orderOwner : {}, ov = { ...vars, name: vars.name || "your website", order: oneLine(String(data.order_no || "")), total: oneLine(String(data.total || "")) };
    const subject = data.order_no ? oneLine(fill(String(OO.subject || "New order {order}{totalbit} from {name}"), { ...ov, totalbit: data.total ? " (" + data.total + ")" : "" })).slice(0, 150) || "New order" : oneLine(fill(String(F.notifySubject || (data.reg_no ? "New registration from {name} (" + data.reg_no + ")" : "New enquiry from {name}")), { ...vars, name: vars.name || "your website" })).slice(0, 150) || "New enquiry";
    const intro = data.order_no ? fill(String(OO.intro || "New order {order} on the {site} website."), ov) : fill(String(E2.enquiry?.intro || (data.reg_no ? "New registration on the {site} website." : "New enquiry from the {site} website.")), vars);
    const foot = (data.order_no ? fill(String(OO.footer || "It is also saved under Purchased orders in the site's admin page."), ov) : fill(String(E2.enquiry?.footer || "It is also saved under Enquiries in the site's admin page."), vars)) + (EMAIL_RE.test(data.email || "") ? " Reply to this email to answer the visitor." : "");
    const oTpl = tplOf(E2, data.order_no ? "orderOwner" : "enquiry");
    jobs.push(sendMail(env, owners, subject, oTpl ? mailEmail(oTpl, data.order_no ? ov : vars, { details: table }, WRAP) : WRAP(paras(intro) + table + paras(foot, "margin:0 0 8px;color:#667;font-size:13px")), EMAIL_RE.test(data.email || "") ? data.email : void 0, fromOf(E2, data.order_no ? "orderOwner" : "enquiry")).then(() => {
      said = "Emailed to " + owners.join(", ") + ".";
    }, (e) => {
      said = "Not emailed: " + String(e?.message || e).slice(0, 300);
    }));
  }
  if (wantReply) {
    const mine = await env.DB.prepare("select count(*) n from enquiries where site = ? and created_at > ? and instr(lower(data), ?) > 0").bind(site, since, JSON.stringify(String(data.email).toLowerCase())).first();
    if ((mine?.n || 0) <= 3) {
      const v2 = { ...vars, name: vars.name || "there" };
      const subject = oneLine(fill(String(E2.reply.subject || "Thank you for contacting {site}"), v2)).slice(0, 150) || "Thank you";
      const body = fill(String(E2.reply.message || "Hi {name},\n\nThank you for your message. We have received it and will get back to you soon.\n\n{site}"), v2);
      const copy = E2.reply.copy === true ? `<p style="margin:14px 0 6px;color:#667;font-size:13px">${hesc(String(E2.reply.copyLabel || "What you sent us"))}</p>${table}` : "";
      const rTpl = tplOf(E2, "reply");
      jobs.push(sendMail(env, String(data.email).trim(), subject, rTpl ? mailEmail(rTpl, v2, { details: table }, WRAP) : WRAP(paras(body) + copy), owners[0] || (EMAIL_RE.test(c?.contact?.email || "") ? c.contact.email : void 0), fromOf(E2, "reply")));
    }
  }
  await Promise.allSettled(jobs);
  return said;
}
var ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "\u2019", lsquo: "\u2018", rdquo: "\u201D", ldquo: "\u201C", ndash: "\u2013", mdash: "\u2014", hellip: "\u2026" };
var unent = (t) => t.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => e[0] === "#" ? String.fromCodePoint(parseInt(e[1] === "x" || e[1] === "X" ? e.slice(2) : e.slice(1), e[1] === "x" || e[1] === "X" ? 16 : 10) || 32) : ENT[e.toLowerCase()] ?? m);
function noBlocks(html, tags) {
  return html.replace(new RegExp(`<(${tags})\\b[\\s\\S]*?<\\/\\1\\s*>`, "gi"), " ").replace(new RegExp(`<(${tags})\\b[^>]*>[\\s\\S]*$`, "i"), " ").replace(/<!--[\s\S]*?-->/g, " ").replace(/<!--[\s\S]*$/, " ");
}
var codeLike = (l) => /\{[^{}]*:[^{}]*\}|var\(--|!important|;\s*\}|^\s*[.#@][\w-]+[^.!?]*\{|\bfunction\s*\(|=>\s*\{|"\w+":\s*["{\[]/.test(l);
function outlineOf(html) {
  const h = noBlocks(html, "script|style|noscript|svg|template|iframe");
  const clean = (x) => unent(x.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  const out = [];
  const t = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(h);
  if (t) out.push("TITLE: " + clean(t[1]));
  const d = /<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i.exec(h) || /<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i.exec(h);
  if (d) out.push("DESCRIPTION: " + clean(d[1]));
  const re = /<(h[1-4]|li|p|dt|dd|blockquote|figcaption)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  const seen = /* @__PURE__ */ new Set();
  while (m = re.exec(h)) {
    const x = clean(m[2]);
    if (x.length < 3 || seen.has(x)) continue;
    seen.add(x);
    const tag = m[1].toLowerCase();
    out.push(tag[0] === "h" ? "\n" + tag.toUpperCase() + ": " + x : tag === "li" ? "- " + x : x);
  }
  return out.join("\n").slice(0, 9e3);
}
var words = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
function copiedBits(o, src, n = 6) {
  const grams = /* @__PURE__ */ new Set();
  const w = words(src);
  for (let i = 0; i + n <= w.length; i++) grams.add(w.slice(i, i + n).join(" "));
  const hit = [];
  const walk = (v, path) => {
    if (typeof v === "string") {
      const x = words(v);
      for (let i = 0; i + n <= x.length; i++) if (grams.has(x.slice(i, i + n).join(" "))) {
        hit.push(path);
        return;
      }
    } else if (Array.isArray(v)) v.forEach((y, i) => walk(y, path + "." + i));
    else if (v && typeof v === "object") for (const k of Object.keys(v)) walk(v[k], path ? path + "." + k : k);
  };
  walk(o, "");
  return hit;
}
var BRIEF_KEYS = "brand_tagline, hero_eyebrow, hero_title, hero_text, hero_cta, about_title, about_text, mission, vision, values (4 \xD7 {title, text}), services_title, services_intro, services (up to 6 \xD7 {title, text}), process (4 \xD7 {title, text}), faq (up to 6 \xD7 {q, a}), banner_title, banner_text, cta_title, cta_text, seo_title, seo_description, footer_text";
var GOOGLE_HOSTS = /^(?:[\w-]+\.)*(?:google\.[a-z.]{2,6}|goo\.gl|g\.co|g\.page)$/i;
async function placesCall(key, url, body, mask) {
  const r = await fetch(url, { method: body ? "POST" : "GET", headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": mask, ...body ? { "Content-Type": "application/json" } : {} }, body: body ? JSON.stringify(body) : void 0 });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const m = String(j?.error?.message || r.status), st = String(j?.error?.status || "");
    if (/API key not valid|API_KEY_INVALID/i.test(m)) throw new Error("Google says that API key isn't valid. Check you copied all of it.");
    if (st === "PERMISSION_DENIED" || /not been used|disabled|not authorized/i.test(m)) throw new Error('Turn on "Places API (New)" for this key in Google Cloud (APIs & Services \u2192 Library), then try again.');
    if (r.status === 429) throw new Error("Google's limit for this key was reached. Try again later.");
    throw new Error("Google answered: " + m);
  }
  return j;
}
async function googleReviews(q) {
  const key = String(q.key || "").trim(), raw = String(q.link || "").trim().slice(0, 600);
  if (!/^AIza[\w-]{30,}$/.test(key)) return { error: "Paste a Google Maps Platform API key (it starts with AIza)." };
  if (!raw) return { error: "Paste the business's Google Maps link, or its name and city." };
  let id = "", text = "", ll = null;
  try {
    if (/^https?:\/\//i.test(raw)) {
      let u = new URL(raw);
      if (!GOOGLE_HOSTS.test(u.hostname)) return { error: "That isn't a Google Maps link. Open the business on Google Maps, press Share, and copy the link." };
      if (!/google\./i.test(u.hostname)) {
        const r = await fetch(u.href, { redirect: "follow", headers: { "User-Agent": "Mozilla/5.0" } });
        u = new URL(r.url);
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
      const s = await placesCall(key, "https://places.googleapis.com/v1/places:searchText", { textQuery: text, maxResultCount: 1, ...ll ? { locationBias: { circle: { center: ll, radius: 500 } } } : {} }, "places.id");
      id = s?.places?.[0]?.id || "";
      if (!id) return { error: `Google found no place for "${text}". Try the name with its area and city.` };
    }
    const d = await placesCall(key, `https://places.googleapis.com/v1/places/${encodeURIComponent(id)}`, null, "id,displayName,formattedAddress,rating,userRatingCount,reviews,googleMapsUri");
    const S2 = (v, n) => String(v ?? "").trim().slice(0, n);
    return {
      place: { id: d.id, name: S2(d.displayName?.text, 120), address: S2(d.formattedAddress, 200), rating: +d.rating || 0, count: +d.userRatingCount || 0, url: S2(d.googleMapsUri, 300) },
      reviews: (d.reviews || []).map((r) => ({ rating: +r.rating || 0, text: S2(r.text?.text || r.originalText?.text, 1500), author: S2(r.authorAttribution?.displayName, 80), authorUrl: S2(r.authorAttribution?.uri, 300), when: S2(r.relativePublishTimeDescription, 40), time: S2(r.publishTime, 40) })).filter((r) => r.text && r.author)
    };
  } catch (e) {
    return { error: e?.message || String(e) };
  }
}
var VISION = ["@cf/meta/llama-4-scout-17b-16e-instruct", "@cf/meta/llama-3.2-11b-vision-instruct"];
async function readImage(env, dataUri) {
  const ask2 = "Transcribe ALL the text in this product pamphlet image exactly as printed: product names, prices, specifications, features, model numbers, contact details. Keep tables as 'label: value' lines. Output only the text.";
  let last;
  for (const model of VISION) {
    try {
      if (model.includes("3.2")) await env.AI.run(model, { prompt: "agree" }).catch(() => null);
      const r = await env.AI.run(model, { messages: [{ role: "user", content: [{ type: "text", text: ask2 }, { type: "image_url", image_url: { url: dataUri } }] }], max_tokens: 2048 });
      const t = String(r?.response ?? "").trim();
      if (t) return t;
    } catch (e) {
      last = e;
    }
  }
  throw last || new Error("Couldn't read the image.");
}
function productsIn(v, depth = 0) {
  if (typeof v === "string") {
    const t = v.replace(/```(?:json)?/gi, "");
    for (const m of [/\{[\s\S]*/, /\[[\s\S]*/]) {
      const x = m.exec(t.trim());
      if (x) {
        const o = parseLoose(x[0].replace(/\s*```?\s*$/, ""));
        if (o) return productsIn(o, depth);
      }
    }
    return [];
  }
  if (Array.isArray(v)) return v.filter((x) => x && typeof x === "object");
  if (!v || typeof v !== "object" || depth > 3) return [];
  if (Array.isArray(v.products)) return productsIn(v.products);
  if (v.name || v.product_name || v.model || v.title) return [v];
  for (const k of Object.keys(v)) {
    const x = productsIn(v[k], depth + 1);
    if (x.length) return x;
  }
  return [];
}
function parseLoose(t) {
  try {
    return JSON.parse(t);
  } catch {
  }
  for (let end = t.length; end > 0; end = t.lastIndexOf("}", end - 1)) {
    const full = end === t.length, head = full ? t : t.slice(0, end + 1);
    let st = [], inStr = false;
    for (let i = 0; i < head.length; i++) {
      const c = head[i];
      if (inStr) {
        if (c === "\\") i++;
        else if (c === '"') inStr = false;
      } else if (c === '"') inStr = true;
      else if (c === "{" || c === "[") st.push(c === "{" ? "}" : "]");
      else if (c === "}" || c === "]") st.pop();
    }
    if (inStr && !full) continue;
    try {
      return JSON.parse(head.replace(/[,:]\s*$/, "") + (inStr ? '"' : "") + st.reverse().join(""));
    } catch {
    }
    if (end < t.length - 2e4) break;
  }
  return null;
}
var specList = (v) => Array.isArray(v) ? v : v && typeof v === "object" ? Object.entries(v).map(([label, value]) => ({ label, value: String(value) })) : [];
function fromText(all) {
  const lines2 = all.split(/\n/).map((l) => l.replace(/^[-•*#>\s]+|\s+$/g, "").replace(/\*\*/g, "")).filter((l) => l && !/^--- PAGE/.test(l));
  const model = /\b[A-Z]{1,6}[- ]?\d{2,5}[A-Z]?\b/;
  let name = "", at = -1;
  for (let i = 0; i < lines2.length && !name; i++) {
    const l = lines2[i];
    if (l.length > 60 || !model.test(l) || /:|\|/.test(l)) continue;
    at = i;
    const prev = lines2[i - 1] || "";
    name = (/^[A-Z][A-Z0-9&.\- ]{1,24}$/.test(prev) && !model.test(prev) && !l.toUpperCase().includes(prev.toUpperCase()) ? prev + " " : "") + l;
  }
  if (!name) name = lines2.find((l) => l.length >= 3 && l.length <= 50 && /^[A-Z0-9][A-Z0-9&.\- ]+$/.test(l)) || "";
  if (!name) return [];
  const specs = [];
  for (const l of lines2) {
    const m = /^([A-Za-z][^:|]{1,60}?)\s*[:|]\s*([^|]{1,120}?)\s*\|?$/.exec(l);
    if (m && !/https?$/i.test(m[1]) && !/phone|email|call|www/i.test(m[1])) specs.push({ label: m[1].trim(), value: m[2].trim() });
  }
  const summary = lines2.filter((l) => l.length > 70 && /[a-z]/.test(l) && !/:/.test(l)).sort((a, b) => b.length - a.length)[0] || "";
  const fi = lines2.findIndex((l) => /^key\s*features|^features/i.test(l)), features = [];
  if (fi >= 0) for (const l of lines2.slice(fi + 1)) {
    if (/:|\|/.test(l) || l.length > 90 || !/[a-z]/.test(l) || features.length >= 8) break;
    if (l.length > 3) features.push(l);
  }
  const next = lines2[at + 1] || "", kind = /welder|machine|system|series|inverter|pump|motor|printer|unit/i;
  const cat = at >= 0 && next.length < 50 && !/:/.test(next) && /^[A-Z]/.test(next) && next.split(" ").length >= 2 ? next : lines2.find((l) => l.length < 50 && kind.test(l) && l !== name) || "";
  const category = cat.replace(/\s*[-–]\s*premium$/i, "").toLowerCase().replace(/^./, (c) => c.toUpperCase()).replace(/\b(saw|mig|tig|mma|igbt|ac|dc)\b/gi, (w) => w.toUpperCase());
  return [{ name: name.replace(/\s+/g, " "), category, summary, features, specs, details: "", price: "", page: 1 }];
}
var PRODUCT_KEYS = `{"products":[{"name":"","category":"","summary":"one or two sentences","price":"exactly as printed, or empty","features":["short points"],"details":"a fuller description in paragraphs","specs":[{"label":"","value":""}],"page":1}]}`;
async function readPamphlet(env, q) {
  const pages = [];
  const text = String(q.text || "").slice(0, 6e4);
  if (text.trim()) pages.push(text);
  const imgs = (Array.isArray(q.images) ? q.images : []).slice(0, 8);
  try {
    for (const im of imgs) {
      const uri = String(im?.data || "");
      if (!/^data:image\/(jpeg|png|webp);base64,/.test(uri) || uri.length > 45e5) continue;
      pages.push(`--- PAGE ${+im.page || pages.length + 1} ---
` + await readImage(env, uri));
    }
  } catch (e) {
    return { error: /neuron|quota|limit|429/i.test(String(e?.message || e)) ? "Today's free AI allowance is used up. Try again tomorrow." : "Couldn't read the pamphlet's pictures: " + (e?.message || e) };
  }
  const all = pages.join("\n\n").slice(0, 24e3);
  if (words(all).length < 12) return { error: "Couldn't find any text in that pamphlet. Try a clearer photo or the original PDF." };
  const sys = `You turn a business's own product pamphlet into catalogue entries. Return ONLY JSON shaped like ${PRODUCT_KEYS}. One entry per distinct product or model. Rules: use only what the pamphlet says; never invent prices, numbers, ratings, certifications or features; copy prices, model numbers and specification values exactly as printed; leave a field empty ("" or []) when the pamphlet doesn't say; category is a short group name the pamphlet suggests (or ""); summary is one or two plain sentences; features are short points; specs are label/value pairs from tables or lists; page is the page number (from the --- PAGE n --- markers) where the product appears, or 1. Skip company contact details, terms and general marketing text.`;
  const model = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
  const user = (q.hint ? "Note from the owner: " + String(q.hint).slice(0, 500) + "\n\n" : "") + "PAMPHLET TEXT:\n" + all;
  const S2 = (v, n = 2e3) => typeof v === "string" || typeof v === "number" ? String(v).trim().slice(0, n) : "";
  const clean = (list) => list.map((p) => ({
    name: S2(p?.name ?? p?.product_name ?? p?.productName ?? p?.product ?? p?.model ?? p?.title, 120),
    category: S2(p?.category, 60),
    summary: S2(p?.summary ?? p?.description, 400),
    price: S2(p?.price, 60),
    features: (Array.isArray(p?.features) ? p.features : []).map((x) => S2(x, 160)).filter(Boolean).slice(0, 12),
    details: S2(p?.details, 3e3),
    specs: specList(p?.specs ?? p?.specifications).map((x) => ({ label: S2(x?.label, 80), value: S2(x?.value, 200) })).filter((x) => x.label || x.value).slice(0, 30),
    page: Math.max(1, Math.min(99, parseInt(p?.page, 10) || 1))
  })).filter((p) => p.name).slice(0, 60);
  let products = [], guessed = false;
  for (const json2 of [true, false]) {
    let r;
    try {
      r = await env.AI.run(model, { messages: [{ role: "system", content: sys }, { role: "user", content: user }], max_tokens: json2 ? 4e3 : 6e3, temperature: 0.1, ...json2 ? { response_format: { type: "json_object" } } : {} });
    } catch (e) {
      if (/neuron|quota|limit|429/i.test(String(e?.message || e))) return { error: "Today's free AI allowance is used up. Try again tomorrow." };
      if (!json2) break;
      continue;
    }
    products = clean(productsIn(r?.response ?? r));
    if (products.length) break;
  }
  if (!products.length) {
    products = clean(fromText(all));
    guessed = products.length > 0;
  }
  if (!products.length) return { error: 'No products were found in that pamphlet. Add a note naming the product (for example "one product: MZ 1250 welder") and try again.' };
  return { products, read: words(all).length, social: socialFromText(all), ...guessed ? { guessed: true } : {} };
}
async function translateTexts(env, q) {
  const to = oneLine(String(q.to || "")).slice(0, 40), from = oneLine(String(q.from || "English")).slice(0, 40);
  const texts = (Array.isArray(q.texts) ? q.texts : []).slice(0, 30).map((x) => String(x ?? "").slice(0, 1500));
  if (!/^[\p{L} ()-]{2,40}$/u.test(to) || !texts.length) return { error: "Choose a language and some text." };
  const sys = `You translate the text of a small business website from ${from} into ${to}, written in ${to}'s own script. Rules: translate naturally, the way a good ${to} website for Indian customers reads, not word for word; keep brand and product names, people's names, numbers, prices, units, emails, web addresses and emoji exactly as they are; keep every line break and every marker exactly where it is (**bold**, ==highlight==, __underline__, {accent:\u2026}, list dashes, #, | table bars, HTML tags, {placeholders} in curly brackets); short labels stay short; never add notes or explanations. You receive a JSON object {"texts": {"1": "\u2026", "2": "\u2026"}} and answer with only a JSON object {"t": {"1": "\u2026", "2": "\u2026"}} with the same numbers, each holding the translation of the text with that number.`;
  let failed = "";
  const ask2 = async (idx) => {
    const got = /* @__PURE__ */ new Map();
    try {
      const r = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", { messages: [{ role: "system", content: sys }, { role: "user", content: JSON.stringify({ texts: Object.fromEntries(idx.map((i) => [String(i + 1), texts[i]])) }) }], max_tokens: 6e3, temperature: 0.2, response_format: { type: "json_object" } });
      const raw = typeof r?.response === "string" ? r.response : JSON.stringify(r?.response ?? r);
      let j = null;
      try {
        j = JSON.parse(raw);
      } catch {
        try {
          const m = /\{[\s\S]*\}/.exec(raw);
          j = m ? JSON.parse(m[0]) : null;
        } catch {
          j = null;
        }
      }
      if (!j) for (const m of raw.matchAll(/"(\d+)"\s*:\s*"((?:[^"\\]|\\.)*)"/g)) {
        try {
          const v = JSON.parse('"' + m[2] + '"');
          if (typeof v === "string" && v.trim() && idx.includes(+m[1] - 1)) got.set(+m[1] - 1, v.slice(0, 4e3));
        } catch {
        }
      }
      const t = j?.t;
      if (Array.isArray(t)) {
        if (t.length === idx.length) t.forEach((x, k) => {
          if (typeof x === "string" && x.trim()) got.set(idx[k], x.slice(0, 4e3));
        });
      } else if (t && typeof t === "object") for (const i of idx) {
        const x = t[String(i + 1)];
        if (typeof x === "string" && x.trim()) got.set(i, x.slice(0, 4e3));
      }
    } catch (e) {
      failed = String(e?.message || e);
    }
    return got;
  };
  const all = texts.map((_, i) => i), half = Math.ceil(all.length / 2);
  const first = await Promise.all((all.length > 6 ? [all.slice(0, half), all.slice(half)] : [all]).map(ask2));
  const done = /* @__PURE__ */ new Map();
  for (const m of first) for (const [k, v] of m) done.set(k, v);
  const missing = all.filter((i) => !done.has(i));
  if (missing.length) for (const [k, v] of await ask2(missing)) done.set(k, v);
  if (!done.size && failed) return { error: /neuron|quota|limit|429|capacity/i.test(failed) ? "Today's free AI allowance on this Cloudflare account is used up. Press Translate again after it resets (midnight UTC), or type translations in." : "The translator didn't answer (" + failed.slice(0, 120) + ")." };
  return { t: all.map((i) => done.get(i) ?? null) };
}
var VIEWS_V = "v1";
var SITE_OF = "substr(scope, 6)";
var STUDIO_OF = "substr(scope, 8)";
var VIEWS = {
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
    union all select 'admin', ${SITE_OF}, email, role, added_at from members where scope like 'site:%' order by site, what, name`
};
async function ensureViews(env) {
  try {
    const have = new Set(((await env.DB.prepare("select name from sqlite_master where type = 'view' and sql like ?").bind(`%/*${VIEWS_V}*/%`).all()).results || []).map((r) => r.name));
    const todo = Object.keys(VIEWS).filter((n) => !have.has(n));
    if (!todo.length) return;
    await env.DB.batch(todo.flatMap((n) => [env.DB.prepare(`drop view if exists ${n}`), env.DB.prepare(`create view ${n} as /*${VIEWS_V}*/ ${VIEWS[n]}`)]));
  } catch {
  }
}
var upgraded = {};
var upgradeTried = {};
async function upgradedTo(env, name) {
  if (upgraded[name]) return true;
  if (upgradeTried[name]) return false;
  upgradeTried[name] = true;
  const u = CFDB_UPGRADES.find((x) => x.name === name);
  if (!u) return false;
  const D = env.RAW || env.DB;
  const there = async () => {
    try {
      await D.prepare(u.probe).first();
      return true;
    } catch {
      return false;
    }
  };
  if (!await there()) {
    try {
      await D.batch(u.steps.map((s) => D.prepare(s)));
    } catch {
    }
    if (!await there()) return false;
  }
  return upgraded[name] = true;
}
async function byRef(env, no, old) {
  return await upgradedTo(env, "enquiries.ref") ? ["ref = ?", no] : old;
}
var ROUTED_RE = new RegExp("\\b(?:from|into|update|join)\\s+(" + Object.keys(SITE_TABLES).join("|") + ")\\b", "i");
var siteReady = { at: 0, set: /* @__PURE__ */ new Set() };
async function readySites(env, fresh = false) {
  if (!fresh && Date.now() - siteReady.at < 15e3) return siteReady.set;
  const set = /* @__PURE__ */ new Set();
  try {
    for (const r of (await env.RAW.prepare("select site from site_dbs where state = 'ready'").all()).results || []) if (env[siteDbBinding(String(r.site))]) set.add(String(r.site));
  } catch {
  }
  siteReady = { at: Date.now(), set };
  return set;
}
var siteInit = /* @__PURE__ */ new Set();
async function siteDbOf(env, site) {
  const d = env[siteDbBinding(site)];
  if (!d) return null;
  if (!siteInit.has(site)) {
    try {
      await d.batch(CFDB_TABLES.map((q) => d.prepare(q)));
    } catch (e) {
      if (await siteDbGone(env, d, e)) return null;
      throw e;
    }
    for (const u of CFDB_UPGRADES) {
      let ok = true;
      try {
        await d.prepare(u.probe).first();
      } catch {
        ok = false;
      }
      if (!ok) await d.batch(u.steps.map((q) => d.prepare(q))).catch(() => {
      });
    }
    siteInit.add(site);
  }
  return d;
}
async function pickDb(env, sql, args, ctx) {
  if (/^\s*(create|drop|alter|pragma)\b/i.test(sql) || !ROUTED_RE.test(sql)) return env.RAW;
  const ready = await readySites(env);
  if (!ready.size) return env.RAW;
  let site = "";
  for (const a of args) if (typeof a === "string") {
    if (a.startsWith("site:")) {
      site = a.slice(5);
      break;
    }
    if (a.startsWith("studio:") || a.startsWith("diy:")) return env.RAW;
  }
  if (!site) {
    for (const a of args) if (typeof a === "string" && ready.has(a)) {
      site = a;
      break;
    }
  }
  if (!site) site = ctx.find((x) => ready.has(x)) || "";
  return site && ready.has(site) ? await siteDbOf(env, site) || env.RAW : env.RAW;
}
var GONE_RE = /has been deleted|database not found|no such database/i;
async function siteDbGone(env, d, e) {
  if (d === env.RAW || !GONE_RE.test(String(e?.message || e))) return false;
  const site = [...siteReady.set].find((x) => env[siteDbBinding(x)] === d);
  if (!site) return false;
  await env.RAW.prepare("update site_dbs set state = 'gone' where site = ?").bind(site).run().catch(() => {
  });
  siteReady = { at: 0, set: /* @__PURE__ */ new Set() };
  siteInit.delete(site);
  return true;
}
function routedDb(env, ctx) {
  const on = async (sql, args, f) => {
    let d;
    try {
      d = await pickDb(env, sql, args, ctx);
      return await f(d.prepare(sql).bind(...args));
    } catch (e) {
      if (d && await siteDbGone(env, d, e)) return f(env.RAW.prepare(sql).bind(...args));
      throw e;
    }
  };
  const stmt = (sql, args = []) => ({
    sql,
    args,
    bind: (...a) => stmt(sql, a),
    first: () => on(sql, args, (q) => q.first()),
    all: () => on(sql, args, (q) => q.all()),
    run: () => on(sql, args, (q) => q.run())
  });
  return {
    prepare: (sql) => stmt(sql),
    // A batch runs together on each database it touches (almost always one).
    batch: async (list) => {
      const dbs = await Promise.all(list.map((x) => pickDb(env, x.sql, x.args, ctx)));
      const out = new Array(list.length), groups = /* @__PURE__ */ new Map();
      dbs.forEach((d, i) => {
        const g = groups.get(d) || [];
        g.push(i);
        groups.set(d, g);
      });
      const run1 = async (d, idx) => await d.batch(idx.map((i) => d.prepare(list[i].sql).bind(...list[i].args))) || [];
      for (const [d, idx] of groups) {
        let r;
        try {
          r = await run1(d, idx);
        } catch (e) {
          if (!await siteDbGone(env, d, e)) throw e;
          r = await run1(env.RAW, idx);
        }
        idx.forEach((i, j) => out[i] = r[j]);
      }
      return out;
    }
  };
}
function remoteQ(cfa, site) {
  let own;
  const raw = async (id, sql, params = []) => (await cfa(`/d1/database/${id}/query`, { method: "POST", body: JSON.stringify({ sql, params }) }))?.[0]?.results || [];
  return async (mainId, sql, params = []) => {
    if (!/^\s*(create|drop|alter)\b/i.test(sql) && ROUTED_RE.test(sql)) {
      if (own === void 0) {
        own = null;
        try {
          if ((await raw(mainId, "select state from site_dbs where site = ?", [site]))[0]?.state === "ready") own = String((await cfa(`/d1/database?name=${encodeURIComponent(siteDbName(site))}`) || []).find((d) => d.name === siteDbName(site))?.uuid || "") || null;
        } catch {
        }
      }
      if (own) return raw(own, sql, params);
    }
    return raw(mainId, sql, params);
  };
}
async function allDbs(env) {
  const out = [env.RAW || env.DB];
  for (const s of await readySites(env)) {
    const d = await siteDbOf(env, s).catch(() => null);
    if (d) out.push(d);
  }
  return out;
}
async function siteDbAdmin(env, site, p, req) {
  await ensure(env);
  const now = (/* @__PURE__ */ new Date()).toISOString(), bound = !!env[siteDbBinding(site)];
  const state = async () => await env.RAW.prepare("select state, at from site_dbs where site = ?").bind(site).first() || null;
  if (p === "/sdb" && req.method === "GET") return json({ site, bound, ...await state() || { state: "" } });
  const b = await req.json().catch(() => ({}));
  if (!bound) return err(409, "This site's own database isn't connected to the database Worker yet.");
  if (p === "/sdb/state") {
    const st = b.state === "ready" || b.state === "copying" ? b.state : "";
    if (!st) return err(400, "Which state?");
    await siteDbOf(env, site);
    await env.RAW.prepare("insert into site_dbs (site, state, at) values (?, ?, ?) on conflict (site) do update set state = excluded.state, at = excluded.at").bind(site, st, now).run();
    await readySites(env, true);
    return json({ ok: true, site, state: st });
  }
  if (p === "/sdb/copy") {
    const t = String(b.table || ""), col = SITE_TABLES[t];
    if (!col) return err(400, "Which table?");
    const key = col === "scope" ? "site:" + site : site, after = Math.max(0, Math.floor(+b.after || 0)), n = t === "chunks" ? 8 : t === "files" ? 100 : 200;
    const rows = (await env.RAW.prepare(`select rowid as _rid, * from ${t} where ${col} = ? and rowid > ? order by rowid limit ?`).bind(key, after, n).all()).results || [];
    const d = await siteDbOf(env, site);
    if (rows.length) {
      const cols = Object.keys(rows[0]).filter((c) => c !== "_rid" && !(t === "enquiries" && c === "ref"));
      await d.batch(rows.map((r) => d.prepare(`insert or ignore into ${t} (${cols.join(", ")}) values (${cols.map(() => "?").join(", ")})`).bind(...cols.map((c) => r[c]))));
    }
    return json({ copied: rows.length, next: rows.length === n ? rows[rows.length - 1]._rid : null });
  }
  if (p === "/sdb/clean") {
    if ((await state())?.state !== "ready") return err(409, "Switch the site to its own database first.");
    const t = String(b.table || ""), col = SITE_TABLES[t];
    if (!col) return err(400, "Which table?");
    const key = col === "scope" ? "site:" + site : site;
    const r = await env.RAW.prepare(`delete from ${t} where rowid in (select rowid from ${t} where ${col} = ? limit 500)`).bind(key).run();
    const left = await env.RAW.prepare(`select count(*) n from ${t} where ${col} = ?`).bind(key).first();
    return json({ left: +left?.n || 0, removed: r?.meta?.changes ?? null });
  }
  return err(404, "Not found.");
}
var ensured = false;
async function ensure(env) {
  if (ensured) return;
  await env.DB.batch(CFDB_TABLES.map((sql) => env.DB.prepare(sql)));
  ensured = true;
  await ensureViews(env);
}
var SETTINGS = {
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
  sms: { secret: ["key"], text: ["provider", "tpl", "varName", "sender", "sid", "from", "text", "cc", "phones", "chan", "email"], flags: ["on", "login", "orderOtp"] }
};
for (const id of Object.keys(TRACKERS)) SETTINGS["tk_" + id] = TRACKER_FIELDS;
SETTINGS.ship = { secret: [], text: [], flags: ["manual", "quiet"] };
SETTINGS.mail = { secret: ["key"], text: ["from"], flags: ["on"] };
SETTINGS.prefs = { secret: [], text: ["json"], flags: [] };
SETTINGS.ig = { secret: ["token"], text: ["at"], flags: ["on"] };
async function aesKey(env) {
  return crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", enc.encode("settings:" + env.SECRET)), "AES-GCM", false, ["encrypt", "decrypt"]);
}
async function adoptMail(env, scope) {
  const r = await env.DB.prepare("select value from settings where scope = ? and name = 'mail!pending'").bind(scope).first();
  if (!r) return;
  let v = null;
  try {
    v = JSON.parse(String(r.value));
  } catch {
  }
  await env.DB.prepare("delete from settings where scope = ? and name = 'mail!pending'").bind(scope).run();
  if (v && /^re_\S{8,}$/.test(String(v.key || "")) && /^[^<>\s@]+@[^<>\s@]+\.[^<>\s@]+$|<[^<>\s@]+@[^<>\s@]+\.[^<>\s@]+>$/.test(String(v.from || "").trim())) await putSetting(env, scope, "mail", { on: true, key: String(v.key), from: String(v.from).trim(), ...v.copied ? { copied: true } : {} });
}
var PD_SEC = { mail: "mail", wa: "msg", sms: "msg", rz: "pay", cf: "pay", pe: "pay", st: "pay", pp: "pay" };
var PD_KIND = /^(portfolio|business|store|restaurant|events)$/;
var pdSeen = /* @__PURE__ */ new Map();
async function pdFollow(env, site) {
  const k = site, hit = pdSeen.get(k);
  if (hit && Date.now() - hit.at < 15e3) return hit.f;
  const c = await siteContent(env, site).catch(() => null), D = c?.studioDefaults;
  const f = D && typeof D.kind === "string" && Array.isArray(D.on) ? { kind: D.kind, on: D.on.map(String), off: c?.defaultsOff && typeof c.defaultsOff === "object" ? c.defaultsOff : {} } : null;
  if (pdSeen.size > 200) pdSeen.clear();
  pdSeen.set(k, { at: Date.now(), f });
  return f;
}
async function getSetting(env, scope, name) {
  const sec = PD_SEC[name];
  if (sec && scope.startsWith("site:")) {
    const f = await pdFollow(env, scope.slice(5)).catch(() => null);
    if (f && PD_KIND.test(f.kind) && f.on.includes(sec) && f.off[sec] !== true) {
      const r = await env.DB.prepare("select scope from settings where scope like ? and name = ? order by updated_at desc limit 1").bind("pd:" + f.kind + ":studio:%", name).first().catch(() => null);
      if (r?.scope) {
        const d = await getOwnSetting(env, r.scope, name);
        if (d) return d;
      }
    }
  }
  return getOwnSetting(env, scope, name);
}
async function getOwnSetting(env, scope, name) {
  await ensure(env);
  if (name === "mail" && scope.startsWith("site:")) await adoptMail(env, scope).catch(() => {
  });
  const r = await env.DB.prepare("select value from settings where scope = ? and name = ?").bind(scope, name).first();
  if (!r) return null;
  try {
    const b = unb64u(r.value);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, await aesKey(env), b.slice(12))));
  } catch {
    return null;
  }
}
async function putSetting(env, scope, name, value) {
  await ensure(env);
  if (value == null) {
    await env.DB.prepare("delete from settings where scope = ? and name = ?").bind(scope, name).run();
    return;
  }
  const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(env), enc.encode(JSON.stringify(value))));
  const all = new Uint8Array(12 + ct.length);
  all.set(iv);
  all.set(ct, 12);
  let s = "";
  for (let i = 0; i < all.length; i += 8e3) s += String.fromCharCode(...all.subarray(i, i + 8e3));
  await env.DB.prepare("insert into settings (scope, name, value, updated_at) values (?, ?, ?, ?) on conflict (scope, name) do update set value = excluded.value, updated_at = excluded.updated_at").bind(scope, name, btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), (/* @__PURE__ */ new Date()).toISOString()).run();
}
var trackOf = (d) => {
  try {
    const t = JSON.parse(String(d?._track || ""));
    return t && (t.awb || t.url) ? t : null;
  } catch {
    return null;
  }
};
var trackShown = (t) => t ? { c: String(t.c || "other"), name: t.c === "other" || !COURIERS[t.c] ? String(t.name || "Courier") : courierName(t.c), awb: String(t.awb || ""), link: /^https:\/\//.test(String(t.url || "")) ? String(t.url) : courierLink(t.c, String(t.awb || "")) } : null;
async function shipSaved(env, site) {
  await ensure(env);
  const o = {};
  for (const r of (await env.DB.prepare("select name from settings where scope = ? and name like 'tk!_%' escape '!'").bind("site:" + site).all()).results || []) {
    const id = String(r.name).slice(3);
    if (TRACKERS[id]) {
      const z = await getSetting(env, "site:" + site, r.name).catch(() => null);
      if (z) o[id] = z;
    }
  }
  return o;
}
var SHIP_OPEN = ["new", "read", "accepted", "preparing", "ready"];
async function shipLive(env, site, rowId, d, status2, force = false) {
  const t = trackOf(d);
  if (!t || !t.awb) return { live: null, why: "", status: status2 };
  let had = null;
  try {
    had = JSON.parse(String(d._trk || ""));
  } catch {
  }
  if (had && (had.st === "delivered" || !force && Date.now() - (+had.t || 0) < 20 * 6e4)) return { live: had, why: "", status: status2 };
  if (!force && !had && +d._trk_bad > Date.now() - 5 * 6e4) return { live: null, why: String(d._trk_why || ""), status: status2 };
  const saved = await shipSaved(env, site), id = pickTracker(saved, String(t.c || ""));
  if (!id) return { live: had, why: Object.keys(saved).length ? "No tracking connection covers this courier." : "", status: status2 };
  let live;
  try {
    live = await trackLive(id, saved[id], String(t.awb), String(t.c || ""));
  } catch (e) {
    const why = e instanceof TrackError ? e.message : "The tracking service couldn't be read.";
    if (!had) await env.DB.prepare("update enquiries set data = ? where id = ? and site = ?").bind(JSON.stringify({ ...d, _trk_bad: String(Date.now()), _trk_why: why }), rowId, site).run().catch(() => {
    });
    return { live: had, why, status: status2 };
  }
  const keep = { ...live, ev: live.ev.slice(0, 25), t: Date.now(), via: id }, nd = { ...d, _trk: JSON.stringify(keep) };
  delete nd._trk_bad;
  delete nd._trk_why;
  const opt = await getSetting(env, "site:" + site, "ship").catch(() => null);
  let next = status2;
  if (!opt?.manual) {
    if (live.st === "delivered" && [...SHIP_OPEN, "out"].includes(status2)) next = "done";
    else if (["picked", "transit", "out"].includes(live.st) && SHIP_OPEN.includes(status2)) next = "out";
  }
  await env.DB.prepare("update enquiries set data = ?, status = ? where id = ? and site = ?").bind(JSON.stringify(nd), next, rowId, site).run();
  return { live: keep, why: "", status: next };
}
var ORDER_DEF = {
  placed: { subject: "Thanks for your order {order}", heading: "We've got your order", message: "Hi {name},\n\nThanks for your order {order} from {site}. We've received it and will get it ready soon.\n\nOrder total: {total}", footer: "Questions? Just reply to this email." },
  shipped: { subject: "Your order {order} has shipped", heading: "Your order is on its way", message: "Hi {name}, your order {order} from {site} has shipped with {courier}.{trackline}", footer: "Thank you for shopping with us." },
  ready: { subject: "Your order {order} is ready", heading: "Your order is ready", message: "Hi {name}, your order {order} from {site} is ready.", footer: "Thank you!" },
  out: { subject: "Your order {order} is out for delivery", heading: "On its way to you", message: "Hi {name}, your order {order} from {site} is out for delivery.", footer: "Thank you!" },
  done: { subject: "Your order {order} is complete", heading: "Order complete", message: "Hi {name}, your order {order} from {site} is complete. We hope you enjoy it!", footer: "Thank you for choosing us." },
  cancelled: { subject: "Your order {order} was cancelled", heading: "Order cancelled", message: "Hi {name}, your order {order} from {site} has been cancelled. If you didn't ask for this, just reply to this email.", footer: "" }
};
var itemsText = (d) => {
  try {
    const a = JSON.parse(String(d?._items || "[]"));
    return Array.isArray(a) ? a.slice(0, 40).map((x) => `\u2022 ${Math.max(1, +x.q || 1)} \xD7 ${oneLine(String(x.n || ""))}`).join("\n") : "";
  } catch {
    return "";
  }
};
async function orderMail(env, site, kind, d, c0) {
  env = await siteMail(env, site);
  const to = emailKey(d?.email);
  if (!to || !env.RESEND_API_KEY || !env.MAIL_FROM) return "";
  const c = c0 || await siteContent(env, site).catch(() => null), E2 = c?.emails && typeof c.emails === "object" ? c.emails : {};
  const T = kind === "placed" ? E2.order : kind === "shipped" ? E2.shipped : E2.status?.[kind];
  if (kind !== "shipped" && (isBiz(c) && kind === "placed" ? T?.on === false : T?.on !== true)) return "";
  const def = ORDER_DEF[kind];
  if (!def) return "";
  const t = kind === "shipped" ? trackShown(trackOf(d)) : null;
  if (kind === "shipped" && !t) return "";
  const name = siteName(c, site);
  const vars = { name: oneLine(String(d.name || "")) || "there", order: oneLine(String(d.order_no || "")), total: oneLine(String(d.total || "")), site: name, shop: name, when: oneLine([d.mode, d.when].filter(Boolean).join(", ")), items: itemsText(d), courier: t ? t.name : "", tracking: t?.awb || "", trackline: t?.awb ? "\nTracking number: " + t.awb : "" };
  const subject = oneLine(fill(String(T?.subject || def.subject), vars)).slice(0, 150) || "Your order";
  const body = fill(String(T?.message || def.message), vars), heading = oneLine(fill(String(T?.heading || def.heading), vars));
  const foot = fill(String(T?.footer ?? def.footer) || (T && "footer" in T ? "" : def.footer), vars);
  const showItems = kind !== "shipped" && T?.items !== false && vars.items;
  const btn = t?.link ? `<p style="margin:0 0 12px"><a href="${hesc(t.link)}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px">${hesc(oneLine(String(T?.button || "Track your parcel")))}</a></p>` : "";
  const list = showItems ? `<p style="margin:0 0 6px;color:#667;font-size:13px">${hesc(String(T?.itemsLabel || "Your order"))}</p>${paras(vars.items, "margin:0 0 12px")}` : "";
  const reply = emailKey(c?.contact?.email) || void 0;
  const tpl = tplOf(E2, kind === "placed" ? "order" : kind === "shipped" ? "shipped" : "status." + kind);
  await sendMail(env, to, subject, tpl ? mailEmail(tpl, { ...vars, tracklink: t?.link || "" }, { items: vars.items ? paras(vars.items, "margin:0 0 12px") : "" }, WRAP) : WRAP(`<h2 style="margin:0 0 12px;font-size:20px">${hesc(heading)}</h2>${paras(body)}${list}${btn}${foot ? paras(foot, "margin:0 0 8px;color:#667;font-size:13px") : ""}`), reply, fromOf(E2, kind === "placed" ? "order" : kind === "shipped" ? "shipped" : "status." + kind));
  return kind === "shipped" ? "Shipping email sent to " + to : "Order email (" + kind + ") sent to " + to;
}
async function shippedMail(env, site, d) {
  return orderMail(env, site, "shipped", d);
}
async function siteMail(env, site) {
  if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(site)) return env;
  const m = await getOwnSetting(env, "site:" + site, "mail").catch(() => null);
  if (m?.on && m.key && m.from && !(m.copied && env.MAIL_STUDIO)) return { ...env, RESEND_API_KEY: String(m.key), MAIL_FROM: String(m.from), MAIL_SRC: m.copied ? "the Studio's email, copied into this site's database by an earlier build" : "this project's own Resend (its Email (Resend) settings \u2192 Custom)" };
  const f = await pdFollow(env, site).catch(() => null);
  if (f && PD_KIND.test(f.kind) && f.on.includes("mail") && f.off.mail !== true) {
    const r = await env.DB.prepare("select scope from settings where scope like ? and name = 'mail' order by updated_at desc limit 1").bind("pd:" + f.kind + ":studio:%").first().catch(() => null);
    const d = r?.scope ? await getOwnSetting(env, String(r.scope), "mail").catch(() => null) : null;
    if (d?.on && d.key && d.from) return { ...env, RESEND_API_KEY: String(d.key), MAIL_FROM: String(d.from), MAIL_SRC: "the Resend set for this website type (Settings \u2192 Project defaults \u2192 its type \u2192 Email (Resend) \u2192 Custom)" };
  }
  return env;
}
var dayOf = (t) => new Date(t).toISOString().slice(0, 10);
var BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|monitor|curl|wget|python|httpclient|facebookexternalhit|whatsapp/i;
var aclip = (v, n) => String(v ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, n);
async function siteKnown(env, site) {
  return !!(await env.DB.prepare("select 1 x from files where scope = ? and path = 'content.json'").bind("site:" + site).first() || await env.DB.prepare("select 1 x from site_repos where site = ?").bind(site).first());
}
async function anTarget(env, b, check = true) {
  if (b.diy !== void 0) {
    const id = String(b.diy || "");
    if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(id)) return "";
    if (check && !await env.DB.prepare("select 1 x from files where scope = ? and path = 'studio.json'").bind("studio:" + id).first()) return "";
    return "diy:" + id;
  }
  const site = String(b.site || "");
  if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(site)) return "";
  return !check || await siteKnown(env, site) ? site : "";
}
var visitorHash = async (env, req, site, day2) => b64u(await hmac(env.SECRET, "v:" + site + ":" + day2 + ":" + (req.headers.get("CF-Connecting-IP") || req.headers.get("X-Forwarded-For") || "") + ":" + (req.headers.get("User-Agent") || ""))).slice(0, 16);
var AN_IGNORE_SQL = "create table if not exists an_ignore (site text primary key, ips text not null default '[]', updated_at text not null default '')";
var ipOf = (req) => (req.headers.get("CF-Connecting-IP") || "").trim().toLowerCase();
function ipKey(ip) {
  const v = String(ip || "").trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(v)) return v.split(".").every((n) => +n <= 255) ? v : "";
  if (!/^[0-9a-f:]{2,39}$/.test(v) || !v.includes(":")) return "";
  const [head, tail = ""] = v.split("::"), h = head ? head.split(":") : [], t = v.includes("::") ? tail ? tail.split(":") : [] : [];
  if (h.length + t.length > 8 || !v.includes("::") && h.length !== 8) return "";
  const all = [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t].map((x) => (x || "0").replace(/^0+(?=.)/, ""));
  return all.slice(0, 4).join(":") + "::/64";
}
var cleanIps = (list) => [...new Set((Array.isArray(list) ? list : []).map((x) => String(x || "").trim().toLowerCase().replace(/^\[|\]$/g, "")).filter((x) => ipKey(x)))].slice(0, 25);
var anIgnoreCache = /* @__PURE__ */ new Map();
async function anIgnored(env, req, site) {
  const k = ipKey(ipOf(req));
  if (!k) return false;
  let c = anIgnoreCache.get(site);
  if (!c || Date.now() - c.at > 6e4) {
    let ips = [];
    try {
      const r = await (env.RAW || env.DB).prepare("select ips from an_ignore where site = ?").bind(site).first();
      ips = cleanIps(JSON.parse(r?.ips || "[]"));
    } catch {
    }
    c = { at: Date.now(), keys: new Set(ips.map(ipKey)) };
    anIgnoreCache.set(site, c);
  }
  return c.keys.has(k);
}
async function anHousekeeping(q, target, op, b, me) {
  const day2 = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? String(v) : "";
  if (op === "ignore-get" || op === "ignore-set") {
    await q(AN_IGNORE_SQL, []);
    if (op === "ignore-set") {
      const ips2 = cleanIps(b.ips);
      await q("insert into an_ignore (site, ips, updated_at) values (?, ?, ?) on conflict (site) do update set ips = excluded.ips, updated_at = excluded.updated_at", [target, JSON.stringify(ips2), (/* @__PURE__ */ new Date()).toISOString()]);
      anIgnoreCache.delete(target);
    }
    let ips = [];
    try {
      ips = cleanIps(JSON.parse((await q("select ips from an_ignore where site = ?", [target]))[0]?.ips || "[]"));
    } catch {
    }
    return { ips, me };
  }
  if (op === "reset") {
    const from = day2(b.from), to = day2(b.to), ranged = !!(from && to);
    if ((b.from || b.to) && !ranged) throw Object.assign(new Error("Give both dates, like 2026-01-31."), { status: 400 });
    if (ranged && from > to) throw Object.assign(new Error("The first date is after the last one."), { status: 400 });
    const tz = Math.max(-840, Math.min(840, Math.round(+b.tz || 0))), t0 = Date.parse(from + "T00:00:00Z") - tz * 6e4, t1 = Date.parse(to + "T00:00:00Z") + 864e5 - tz * 6e4;
    const w = ranged ? " and day >= ? and day <= ? and ts >= ? and ts < ?" : "", a = ranged ? [target, dayOf(t0), dayOf(t1), t0, t1] : [target];
    const views = +((await q("select count(*) n from hits where site = ?" + w, a))[0]?.n || 0), events = +((await q("select count(*) n from events where site = ?" + w, a).catch(() => [{ n: 0 }]))[0]?.n || 0);
    await q("delete from hits where site = ?" + w, a);
    await q("delete from events where site = ?" + w, a).catch(() => []);
    return { ok: true, views, events, ...ranged ? { from, to } : {} };
  }
  throw Object.assign(new Error("Unknown operation."), { status: 400 });
}
var none = () => new Response(null, { status: 204, headers: cors });
var pvOk = (v) => /^[a-z0-9]{4,16}$/.test(String(v || "")) ? String(v) : "";
async function recordHit(env, req) {
  const ua = req.headers.get("User-Agent") || "";
  if (BOT.test(ua)) return none();
  let b = {};
  try {
    b = JSON.parse(await req.text());
  } catch {
    return none();
  }
  await ensure(env);
  const site = await anTarget(env, b);
  if (!site) return none();
  if (await anIgnored(env, req, site)) return none();
  const now = Date.now(), day2 = dayOf(now), vh = await visitorHash(env, req, site, day2);
  let path = aclip(b.path, 200) || "/";
  if (!path.startsWith("/")) path = "/" + path;
  const recent = await env.DB.prepare("select 1 x from hits where site = ? and day = ? and vh = ? and path = ? and ts > ? limit 1").bind(site, day2, vh, path, now - 6e4).first();
  if (recent) return none();
  let ref = "";
  try {
    const h = new URL(String(b.ref || "")).hostname.replace(/^www\./, "");
    if (h && h !== String(b.host || "").replace(/^www\./, "")) ref = h.slice(0, 100);
  } catch {
  }
  const dev = ["mobile", "tablet", "desktop"].includes(b.dev) ? b.dev : /Mobi|Android|iPhone/i.test(ua) ? "mobile" : "desktop";
  const cc = aclip(req.cf?.country || req.headers.get("CF-IPCountry") || "", 2).toUpperCase().replace(/[^A-Z]/g, "");
  const src = aclip(b.src, 60).toLowerCase(), pv = pvOk(b.pv);
  if (await upgradedTo(env, "hits.engaged")) await env.DB.prepare("insert into hits (site, day, ts, path, ref, src, dev, cc, vh, pv) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(site, day2, now, path, ref, src, dev, cc, vh, pv).run();
  else await env.DB.prepare("insert into hits (site, day, ts, path, ref, src, dev, cc, vh) values (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(site, day2, now, path, ref, src, dev, cc, vh).run();
  if (Math.random() < 2e-3) {
    const old = dayOf(now - 400 * 864e5), D = env.RAW ? routedDb(env, [site]) : env.DB;
    await D.prepare("delete from hits where day < ?").bind(old).run().catch(() => {
    });
    await D.prepare("delete from events where day < ?").bind(old).run().catch(() => {
    });
  }
  return none();
}
function liveStream(env, site, since) {
  const { readable, writable } = new TransformStream();
  const w = writable.getWriter(), send = (o) => w.write(enc.encode(JSON.stringify(o) + "\n"));
  (async () => {
    const start = Date.now(), end = start + 5e4;
    let cur = since > start - 36e5 && since <= start ? since : start - 6e4, pulse = 0, beat = start;
    const q = async (sql, args) => (await env.DB.prepare(sql).bind(...args).all()).results || [];
    try {
      while (Date.now() < end) {
        const now = Date.now();
        if (now - pulse >= 1e4) {
          pulse = now;
          const a = (await q("select count(distinct vh) n, count(*) v from hits where site = ? and day >= ? and ts > ?", [site, dayOf(now - 3e5), now - 3e5]))[0] || {};
          const h = (await q("select count(*) v from hits where site = ? and day >= ? and ts > ?", [site, dayOf(now - 18e5), now - 18e5]))[0] || {};
          await send({ now, cur, active: +a.n || 0, views5: +a.v || 0, views30: +h.v || 0 });
          beat = now;
        }
        const rows = await q("select ts, path, cc, dev, ref, src from hits where site = ? and day >= ? and ts > ? order by ts limit 100", [site, dayOf(cur), cur]);
        if (rows.length) {
          cur = +rows[rows.length - 1].ts;
          await send({ now: Date.now(), hits: rows });
          beat = now;
        } else if (now - beat >= 15e3) {
          await send({ beat: now, now });
          beat = now;
        }
        await new Promise((ok) => setTimeout(ok, 1e3));
      }
      await send({ end: Date.now(), cur });
    } catch {
    }
    try {
      await w.close();
    } catch {
    }
  })();
  return new Response(readable, { headers: { ...cors, "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
}
async function recordEnd(env, req) {
  let b = {};
  try {
    b = JSON.parse(await req.text());
  } catch {
    return none();
  }
  const site = await anTarget(env, b, false), pv = pvOk(b.pv);
  if (!site || !pv) return none();
  const sec = Math.max(0, Math.min(3600, Math.round(+b.sec || 0))), depth = Math.max(0, Math.min(100, Math.round(+b.depth || 0)));
  await ensure(env);
  if (!await upgradedTo(env, "hits.engaged")) return none();
  await env.DB.prepare("update hits set dur = max(dur, ?), depth = max(depth, ?) where site = ? and pv = ? and ts > ?").bind(sec, depth, site, pv, Date.now() - 2 * 864e5).run();
  return none();
}
var EV_KINDS = [
  "imp",
  "cart",
  "call",
  "whatsapp",
  "email",
  "form",
  "out",
  /* DIY Studio: how far a visitor got, and the type of website chosen */
  "step",
  "kind"
];
async function recordEvents(env, req) {
  if (BOT.test(req.headers.get("User-Agent") || "")) return none();
  let b = {};
  try {
    b = JSON.parse(await req.text());
  } catch {
    return none();
  }
  const pv = pvOk(b.pv), list = Array.isArray(b.ev) ? b.ev.slice(0, 30) : [];
  if (!pv || !list.length) return none();
  await ensure(env);
  const site = await anTarget(env, b);
  if (!site) return none();
  if (await anIgnored(env, req, site)) return none();
  const now = Date.now(), day2 = dayOf(now), vh = await visitorHash(env, req, site, day2);
  const rows = list.map((e) => ({ k: String(e?.k || ""), key: aclip(e?.key, 120) })).filter((e) => EV_KINDS.includes(e.k));
  if (rows.length) await env.DB.batch(rows.map((e) => env.DB.prepare("insert into events (site, day, ts, kind, key, vh, pv) values (?, ?, ?, ?, ?, ?, ?)").bind(site, day2, now, e.k, e.key, vh, pv)));
  return none();
}
var moneyOf = (v) => {
  const n = parseFloat(String(v ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
async function siteStats(q, site, o) {
  const now = Date.now(), D = /^\d{4}-\d{2}-\d{2}$/;
  let from, to;
  if (o.from && o.to && D.test(o.from) && D.test(o.to) && o.from <= o.to) {
    from = o.from;
    to = o.to;
  } else {
    const days = Math.max(1, Math.min(366, Math.round(o.days || 30)));
    to = dayOf(now);
    from = dayOf(now - (days - 1) * 864e5);
  }
  const span = Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1, prevTo = dayOf(Date.parse(from) - 864e5), prevFrom = dayOf(Date.parse(from) - span * 864e5);
  const n = Math.max(5, Math.min(100, Math.round(o.top || 15))), tz = Math.max(-720, Math.min(840, Math.round(o.tz || 0)));
  const W = "from hits where site = ? and day >= ? and day <= ?", A = [site, from, to];
  const safe = async (sql, args) => {
    try {
      return await q(sql, args);
    } catch {
      return [];
    }
  };
  const top2 = async (col, extra = "") => (await q(`select ${col} k, count(*) v, count(distinct day || vh) u ${W} ${extra} group by ${col} order by v desc limit ${n}`, A)).map((r) => ({ k: String(r.k ?? ""), v: +r.v, u: +r.u }));
  const sums = async (f, t2) => (await safe(`select count(*) v, count(distinct day || vh) u, coalesce(sum(dur), 0) d, sum(case when dur > 0 then 1 else 0 end) dn, coalesce(avg(case when dur > 0 then depth end), 0) dp from hits where site = ? and day >= ? and day <= ?`, [site, f, t2]))[0] || (await q(`select count(*) v, count(distinct day || vh) u, 0 d, 0 dn, 0 dp from hits where site = ? and day >= ? and day <= ?`, [site, f, t2]))[0];
  const bounce = async (f, t2) => +((await safe("select count(*) b from (select day, vh, count(*) c, max(dur) m from hits where site = ? and day >= ? and day <= ? group by day, vh) where c = 1 and m < 10", [site, f, t2]))[0]?.b || 0);
  const t = await sums(from, to), p = await sums(prevFrom, prevTo);
  const [live] = await q("select count(distinct vh) n from hits where site = ? and ts > ?", [site, now - 5 * 6e4]);
  const daily = (await safe(`select day, count(*) v, count(distinct vh) u, coalesce(sum(dur), 0) d ${W} group by day order by day`, A)).map((r) => ({ day: String(r.day), v: +r.v, u: +r.u, d: +r.d }));
  const pages = (await safe(`select path k, count(*) v, count(distinct day || vh) u, coalesce(avg(case when dur > 0 then dur end), 0) t, coalesce(avg(case when dur > 0 then depth end), 0) dp ${W} group by path order by v desc limit ${n}`, A)).map((r) => ({ k: String(r.k), v: +r.v, u: +r.u, t: Math.round(+r.t), dp: Math.round(+r.dp) }));
  const edge = async (dir) => (await safe(`select path k, count(*) v from (select path, row_number() over (partition by day, vh order by ts ${dir}) rn ${W}) where rn = 1 group by path order by v desc limit ${n}`, A)).map((r) => ({ k: String(r.k), v: +r.v, u: +r.v }));
  const hours = Array(24).fill(0), week = Array(7).fill(0);
  for (const r of await safe(`select cast(strftime('%H', ts / 1000 + ? * 60, 'unixepoch') as integer) h, cast(strftime('%w', ts / 1000 + ? * 60, 'unixepoch') as integer) w, count(*) v ${W} group by h, w`, [tz, tz, ...A])) {
    hours[+r.h] += +r.v;
    week[+r.w] += +r.v;
  }
  const P = /* @__PURE__ */ new Map(), pr = (k) => {
    let x = P.get(k);
    if (!x) P.set(k, x = { k, imp: 0, v: 0, t: 0, cart: 0 });
    return x;
  };
  for (const r of await safe("select key, kind, count(*) c from events where site = ? and day >= ? and day <= ? and kind in ('imp', 'cart') and key != '' group by key, kind", A)) {
    const x = pr(String(r.key));
    if (r.kind === "imp") x.imp = +r.c;
    else x.cart = +r.c;
  }
  for (const r of await safe(`select substr(path, instr(path, '?p=') + 3) k, count(*) v, coalesce(avg(case when dur > 0 then dur end), 0) t ${W} and path like '%product.html?p=%' group by k`, A)) {
    let k = String(r.k);
    try {
      k = decodeURIComponent(k);
    } catch {
    }
    const x = pr(k);
    x.v += +r.v;
    x.t = Math.round(+r.t);
  }
  const products = [...P.values()].sort((a, b) => b.v - a.v || b.imp - a.imp || b.cart - a.cart).slice(0, n);
  const actions = {};
  for (const r of await safe("select kind, count(*) c from events where site = ? and day >= ? and day <= ? and kind not in ('imp', 'step', 'kind') group by kind", A)) actions[String(r.kind)] = +r.c;
  const outs = (await safe(`select key k, count(*) v from events where site = ? and day >= ? and day <= ? and kind = 'out' group by key order by v desc limit ${n}`, A)).map((r) => ({ k: String(r.k), v: +r.v, u: +r.v }));
  let orders = 0, revenue = 0, enquiries = 0, pOrders = 0, pRevenue = 0, regs = 0, regRevenue = 0, pRegs = 0;
  for (const r of await safe("select data, created_at from enquiries where site = ? and created_at >= ? and created_at < ? and status != 'cancelled' limit 20000", [site, prevFrom, dayOf(Date.parse(to) + 864e5)])) {
    let d = {};
    try {
      d = JSON.parse(r.data);
    } catch {
    }
    const cur = String(r.created_at) >= from;
    if (d?.order_no) {
      if (cur) {
        orders++;
        revenue += moneyOf(d.total);
      } else {
        pOrders++;
        pRevenue += moneyOf(d.total);
      }
    } else if (d?.reg_no) {
      if (cur) {
        regs++;
        regRevenue += moneyOf(d.total);
      } else pRegs++;
    } else if (cur) enquiries++;
  }
  return {
    days: span,
    from,
    to,
    views: +t?.v || 0,
    visitors: +t?.u || 0,
    prevViews: +p?.v || 0,
    prevVisitors: +p?.u || 0,
    live: +live?.n || 0,
    time: +t?.d || 0,
    timed: +t?.dn || 0,
    prevTime: +p?.d || 0,
    depth: Math.round(+t?.dp || 0),
    bounces: await bounce(from, to),
    prevBounces: await bounce(prevFrom, prevTo),
    orders,
    revenue: Math.round(revenue),
    enquiries,
    regs,
    regRevenue: Math.round(regRevenue),
    prevRegs: pRegs,
    prevOrders: pOrders,
    prevRevenue: Math.round(pRevenue),
    daily,
    hours,
    week,
    pages,
    entries: await edge("asc"),
    exits: await edge("desc"),
    refs: await top2("ref", "and ref != ''"),
    sources: await top2("src", "and src != ''"),
    devices: await top2("dev"),
    countries: await top2("cc", "and cc != ''"),
    products,
    actions,
    outs
  };
}
async function diyStats(q, sid, st) {
  const safe = async (sql, args) => {
    try {
      return await q(sql, args);
    } catch {
      return [];
    }
  };
  const key = "diy:" + sid, A = [key, st.from, st.to], end = dayOf(Date.parse(st.to) + 864e5), prevFrom = dayOf(Date.parse(st.from) - st.days * 864e5);
  const steps = {};
  for (const r of await safe("select key, count(distinct day || vh) u from events where site = ? and day >= ? and day <= ? and kind = 'step' group by key", A)) steps[String(r.key)] = +r.u;
  const kinds = (await safe("select key k, count(distinct day || vh) u from events where site = ? and day >= ? and day <= ? and kind = 'kind' and key != '' group by key order by u desc limit 20", A)).map((r) => ({ k: String(r.k), v: +r.u, u: +r.u }));
  const [rq] = await safe("select sum(case when created_at >= ? then 1 else 0 end) c, sum(case when created_at < ? then 1 else 0 end) p from design_queries where studio = ? and created_at >= ? and created_at < ?", [st.from, st.from, sid, prevFrom, end]);
  const reqKinds = (await safe("select kind k, count(*) v from design_queries where studio = ? and created_at >= ? and created_at < ? group by kind order by v desc", [sid, st.from, end])).map((r) => ({ k: String(r.k || "other"), v: +r.v, u: +r.v }));
  const [dr] = await safe("select count(*) c from design_drafts where studio = ? and created_at >= ? and created_at < ?", [sid, st.from, end]);
  const requests = +rq?.c || 0;
  return { enquiries: requests, diy: { steps, kinds, requests, prevRequests: +rq?.p || 0, reqKinds, drafts: +dr?.c || 0 } };
}
var pdMail = { at: 0, v: null };
var STUDIO_MAIL_SRC = "the Studio's Resend (Settings \u2192 Project defaults \u2192 Studio \u2192 Email (Resend))";
async function studioMailRead(env) {
  const ok = (m) => m?.key && m.from ? { key: String(m.key), from: String(m.from) } : null;
  const D = env.RAW || env.DB;
  const one = await D.prepare("select scope from settings where scope like 'pd:studio:studio:%' and name = 'mail' order by updated_at desc limit 1").first().catch(() => null);
  if (one?.scope) return ok(await getOwnSetting(env, String(one.scope), "mail"));
  const adoptOwn = async () => {
    if (!env.RESEND_API_KEY || !env.MAIL_FROM || env.STUDIO_MAIL) return null;
    const st = await D.prepare("select scope from files where path = 'studio.json' and scope like 'studio:%' order by scope limit 1").first().catch(() => null);
    if (!st?.scope) return null;
    const v = { key: String(env.RESEND_API_KEY), from: String(env.MAIL_FROM) };
    await putSetting(env, "pd:studio:" + st.scope, "mail", { on: true, ...v });
    return v;
  };
  if (env.MAIL_PD !== "1") {
    const v = await adoptOwn();
    if (v) return v;
  }
  const rows = (await D.prepare("select scope from settings where scope like 'pd:%:studio:%' and name = 'mail' order by updated_at desc").all().catch(() => null))?.results || [];
  for (const r of rows) {
    const m = await getOwnSetting(env, String(r.scope), "mail"), v = m?.on ? ok(m) : null;
    if (!v) continue;
    const central = "pd:studio:" + String(r.scope).split(":").slice(2).join(":");
    await putSetting(env, central, "mail", { on: true, key: v.key, from: v.from });
    for (const x of rows) {
      const y = await getOwnSetting(env, String(x.scope), "mail");
      if (y && String(y.key) === v.key && String(y.from) === v.from) await putSetting(env, String(x.scope), "mail", null);
    }
    return v;
  }
  return adoptOwn();
}
async function withStudioMail(env) {
  if (Date.now() - pdMail.at > 6e4) {
    pdMail = { at: Date.now(), v: null };
    try {
      pdMail.v = await studioMailRead(env);
    } catch {
    }
  }
  if (pdMail.v) return { ...env, RESEND_API_KEY: pdMail.v.key, MAIL_FROM: pdMail.v.from, MAIL_SRC: STUDIO_MAIL_SRC, MAIL_STUDIO: "central" };
  try {
    const m = JSON.parse(String(env.STUDIO_MAIL || "null"));
    if (m?.key && m.from) return { ...env, RESEND_API_KEY: String(m.key), MAIL_FROM: String(m.from), MAIL_SRC: STUDIO_MAIL_SRC + ", shared with this Cloudflare account by the Studio's database", MAIL_STUDIO: "shared" };
  } catch {
  }
  return env;
}
var pushedMail = /* @__PURE__ */ new Map();
async function pushStudioMail(env, only2) {
  const out = { shared: [], failed: [] };
  const m = await withStudioMail(env);
  if (m.MAIL_STUDIO !== "central") return out;
  const text = JSON.stringify({ key: m.RESEND_API_KEY, from: m.MAIL_FROM });
  for (const a of otherAccounts(env)) {
    if (a.id === env.CF_ACCOUNT || only2 && a.id !== only2) continue;
    const tok = otherToken(env, a.id);
    if (!tok) continue;
    const was = pushedMail.get(a.id);
    if (was && was.text === text && Date.now() - was.at < 6e5) {
      out.shared.push(a.name || a.id);
      continue;
    }
    try {
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${a.id}/workers/scripts/${CFDB_WORKER_NAME}/secrets`, { method: "PUT", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify({ name: "STUDIO_MAIL", text, type: "secret_text" }) });
      if (r.status === 404) continue;
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.success) throw new Error(String(j?.errors?.[0]?.message || r.status));
      pushedMail.set(a.id, { text, at: Date.now() });
      out.shared.push(a.name || a.id);
    } catch {
      out.failed.push(a.name || a.id);
    }
  }
  return out;
}
function maskSetting(name, v) {
  const S2 = SETTINGS[name], o = {};
  if (!v) return null;
  for (const k of S2.text) o[k] = String(v[k] ?? "");
  for (const k of S2.flags) o[k] = !!v[k];
  for (const k of S2.secret) o[k] = !!v[k];
  return o;
}
async function anySetting(env, name) {
  await ensure(env);
  const r = await env.DB.prepare("select scope from settings where name = ? order by updated_at desc limit 1").bind(name).first();
  return r ? getSetting(env, r.scope, name) : null;
}
function customAI(c) {
  const base = String(c.base || "").trim().replace(/\/+$/, "").replace(/\/chat\/completions$/, "");
  return {
    run: async (_model, o) => {
      if (!o?.messages) return { response: "" };
      const vision = o.messages.some((m2) => Array.isArray(m2.content));
      const send = (fmt) => fetch(base + "/chat/completions", {
        signal: AbortSignal.timeout(4e4),
        method: "POST",
        headers: { Authorization: "Bearer " + c.key, "Content-Type": "application/json" },
        body: JSON.stringify({ model: vision && c.vision || c.model, messages: o.messages, ...o.max_tokens ? { max_tokens: Math.min(o.max_tokens, 8e3) } : {}, ...o.temperature != null ? { temperature: o.temperature } : {}, ...fmt && o.response_format ? { response_format: o.response_format } : {} })
      });
      let r;
      try {
        r = await send(true);
      } catch (e) {
        throw new Error(e?.name === "TimeoutError" || e?.name === "AbortError" ? "Your AI API took too long to answer (40 s). Check the model name, or try a faster model." : String(e?.message || e));
      }
      if (r.status === 400 && o.response_format) r = await send(false);
      if (!r.ok) {
        const t = (await r.text()).replace(/\s+/g, " ").slice(0, 240);
        throw new Error(r.status === 401 || r.status === 403 ? `Your AI API refused the key (${r.status}). Check it under Settings \u2192 AI.` : r.status === 429 ? "Your AI API says its limit is reached (429)." : `Your AI API answered ${r.status}: ${t}`);
      }
      const j = await r.json().catch(() => null), m = j?.choices?.[0]?.message?.content;
      return { response: typeof m === "string" ? m : Array.isArray(m) ? m.map((x) => x?.text || "").join("") : "" };
    }
  };
}
var waNum = (v, cc = "91") => {
  let d = String(v ?? "").replace(/\D/g, "");
  if (d.length === 10) d = (String(cc || "91").replace(/\D/g, "") || "91") + d;
  return d.length >= 11 && d.length <= 15 ? d : "";
};
var waText = (s, n = 300) => String(s ?? "").replace(/[\r\n\t]+/g, " ").replace(/ {4,}/g, "   ").trim().slice(0, n) || "-";
async function waSend(c, to, tpl, params, otp) {
  const comps = [{ type: "body", parameters: params.map((t) => ({ type: "text", text: waText(t) })) }];
  if (otp) comps.push({ type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: otp }] });
  const r = await fetch(`https://graph.facebook.com/v23.0/${encodeURIComponent(String(c.phoneId).trim())}/messages`, {
    method: "POST",
    headers: { Authorization: "Bearer " + c.token, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "template", template: { name: String(tpl).trim(), language: { code: String(c.lang || "en").trim() || "en" }, components: comps } })
  });
  if (!r.ok) throw new Error(`WhatsApp didn't accept the message (${r.status}): ` + (await r.text()).replace(/\s+/g, " ").slice(0, 200));
}
var GRAPH = "https://graph.facebook.com/v23.0";
async function graph(token, path, init) {
  const r = await fetch(GRAPH + path, { method: init?.method || "GET", headers: { Authorization: "Bearer " + token, ...init?.body ? { "Content-Type": "application/json" } : {} }, ...init?.body ? { body: JSON.stringify(init.body) } : {} });
  const j = await r.json().catch(() => null);
  if (!r.ok) {
    const e = new Error(String(j?.error?.error_user_msg || j?.error?.message || `Meta answered ${r.status}.`).slice(0, 300));
    e.status = r.status;
    e.code = j?.error?.code;
    throw e;
  }
  return j;
}
async function waFind(token, hint = "") {
  const ids = /* @__PURE__ */ new Set();
  let why = "", refused = false, said = "", scopes = null;
  let raw = "", named = 0, firms = 0;
  const note = (e) => {
    const m = String(e?.message || "").trim();
    if (m) raw = m;
    if (m && !/^Meta answered 404|nonexisting field|Unsupported get request|does not exist/i.test(m)) said = m;
  };
  if (/^\d{6,20}$/.test(hint)) ids.add(hint);
  try {
    const d = await graph(token, "/debug_token?input_token=" + encodeURIComponent(token));
    for (const g of d?.data?.granular_scopes || []) if (/^(whatsapp_business_(management|messaging)|business_management)$/.test(g?.scope)) for (const t of g.target_ids || []) ids.add(String(t));
    if (Array.isArray(d?.data?.scopes)) scopes = d.data.scopes.map(String);
    if (d?.data?.is_valid === false) why = "Meta says this token isn't valid (it may have expired).";
  } catch (e) {
    if (e?.status === 401 || e?.code === 190) {
      refused = true;
      why = "Meta refused the token. Check that you copied all of it and that it hasn't expired.";
    }
  }
  named = ids.size - (/^\d{6,20}$/.test(hint) ? 1 : 0);
  const wabas = [], seen = /* @__PURE__ */ new Set();
  const account = async (id) => {
    if (seen.has(id)) return true;
    const ph = await graph(token, `/${id}/phone_numbers?fields=id,display_phone_number,verified_name&limit=20`).catch((e) => {
      note(e);
      throw e;
    }), tp = await graph(token, `/${id}/message_templates?fields=name,status,category,language&limit=200`).catch(() => ({ data: [] }));
    seen.add(id);
    wabas.push({ id, phones: (ph?.data || []).map((x) => ({ id: String(x.id), number: String(x.display_phone_number || ""), name: String(x.verified_name || "") })), templates: (tp?.data || []).map((x) => ({ name: String(x.name), status: String(x.status || ""), category: String(x.category || ""), language: String(x.language || "") })) });
    return true;
  };
  const lone = [];
  if (!ids.size && !refused) {
    const b = await graph(token, "/me/businesses?fields=id&limit=10").catch((e) => {
      note(e);
      return null;
    });
    for (const x of b?.data || []) if (x?.id) {
      ids.add(String(x.id));
      firms++;
    }
  }
  for (const id of refused ? [] : [...ids].slice(0, 8)) {
    if (await account(id).catch(() => false)) continue;
    let got = false;
    for (const edge of ["owned_whatsapp_business_accounts", "client_whatsapp_business_accounts"]) {
      const r = await graph(token, `/${id}/${edge}?fields=id&limit=5`).catch(() => null);
      for (const w of r?.data || []) if (await account(String(w.id)).catch(() => false)) got = true;
    }
    if (got) continue;
    const one = await graph(token, `/${id}?fields=id,display_phone_number,verified_name`).catch(() => null);
    if (one?.display_phone_number) lone.push({ id: String(one.id || id), number: String(one.display_phone_number), name: String(one.verified_name || "") });
  }
  if (!wabas.length && lone.length) wabas.push({ id: "", phones: lone, templates: [] });
  if (!wabas.length && !why && scopes) {
    const need = ["whatsapp_business_management", "whatsapp_business_messaging"].filter((x) => !scopes.includes(x));
    if (need.length) why = `This token was made without the permission${need.length > 1 ? "s" : ""} ${need.join(" and ")}. In Business settings \u2192 System users, press Generate new token, tick whatsapp_business_management and whatsapp_business_messaging in the list of permissions, and paste the new token here.`;
  }
  if (!wabas.length && !why && hint && /^\d{6,20}$/.test(hint)) why = `Meta would not open ${hint} with this token${said || raw ? `: \u201C${(said || raw).slice(0, 220)}\u201D` : ""}. That usually means the number pasted is not the WhatsApp Business Account ID, or the token was made without whatsapp_business_management. On the app's WhatsApp \u2192 API Setup page (Step 1. Try it out), copy the \u201CWhatsApp Business Account ID\u201D, or paste the \u201CPhone number ID\u201D shown beside it instead: either one works here.`;
  else if (!wabas.length && !why && hint) why = "The ID pasted should be digits only: the WhatsApp Business Account ID, or the Phone number ID, from the app's WhatsApp \u2192 API Setup page.";
  const tail = !wabas.length && !why ? ` (Looked at: ${named} asset${named === 1 ? "" : "s"} named by the token, ${firms} business${firms === 1 ? "" : "es"} it belongs to.${said ? ` Meta said: \u201C${said.slice(0, 200)}\u201D.` : ""})` : "";
  return { wabas, ...wabas.length ? {} : { why: why || "The token works, but Meta didn't show a WhatsApp account for it. Give the system user Full control of your WhatsApp account (Business settings \u2192 System users \u2192 Assign assets \u2192 WhatsApp accounts), generate a new token, and press Connect again. Or paste the WhatsApp Business Account ID, or the Phone number ID, below (both are on the app's WhatsApp \u2192 API Setup page)." + tail } };
}
var WA_TPL = {
  otp: (language) => ({ name: "signin_code", language, category: "authentication", components: [{ type: "body", add_security_recommendation: true }, { type: "footer", code_expiration_minutes: 10 }, { type: "buttons", buttons: [{ type: "otp", otp_type: "copy_code" }] }] }),
  order: (language) => ({ name: "order_alert", language, category: "utility", components: [{ type: "body", text: "New order {{1}} from {{2}}. To pay {{3}}. {{4}}", example: { body_text: [["ORD-1118-1234", "Asha Rao", "Rs 376", "Delivery, today 7:30 pm"]] } }] }),
  enquiry: (language) => ({ name: "enquiry_alert", language, category: "utility", components: [{ type: "body", text: "New enquiry from {{1}} ({{2}}): {{3}}", example: { body_text: [["Asha Rao", "9876543210", "Do you take group bookings on Sunday?"]] } }] })
};
var waReady = (c) => !!(c && c.on && c.token && String(c.phoneId || "").trim());
var smsReady = (z) => !!(z && z.on && z.key && (z.provider === "twilio" ? String(z.sid || "").trim() && String(z.from || "").trim() : z.provider === "mcentral" ? String(z.sid || "").trim() : String(z.tpl || "").trim()));
var smsOwnCode = (z) => z?.provider !== "mcentral";
var MC = "https://cpaas.messagecentral.com";
async function mcToken(z) {
  const q = new URLSearchParams({ customerId: String(z.sid).trim(), key: btoa(String(z.key)), scope: "NEW" });
  if (String(z.email || "").trim()) {
    q.set("email", String(z.email).trim());
    q.set("country", "IN");
  }
  const r = await fetch(`${MC}/auth/v1/authentication/token?${q}`, { headers: { accept: "*/*" } });
  let j = null;
  try {
    j = await r.json();
  } catch {
  }
  if (!r.ok || !j?.token) throw new Error(`Message Central didn't accept the sign-in (${r.status}). Check the Customer ID and password.`);
  return String(j.token);
}
var mcParts = (z, to) => {
  const cc = String(z.cc || "91").replace(/\D/g, "") || "91";
  return to.startsWith(cc) ? { countryCode: cc, mobileNumber: to.slice(cc.length) } : { countryCode: cc, mobileNumber: to };
};
async function mcCheck(z, to, ref, code) {
  const q = new URLSearchParams({ ...mcParts(z, to), verificationId: ref, customerId: String(z.sid).trim(), code });
  const r = await fetch(`${MC}/verification/v3/validateOtp?${q}`, { headers: { accept: "*/*", authToken: await mcToken(z) } });
  let j = null;
  try {
    j = await r.json();
  } catch {
  }
  return r.ok && j?.data?.verificationStatus === "VERIFICATION_COMPLETED";
}
async function smsSend(z, to, code, brand) {
  if (z.provider === "mcentral") {
    const q = new URLSearchParams({ ...mcParts(z, to), customerId: String(z.sid).trim(), flowType: "SMS", otpLength: "6" });
    const r2 = await fetch(`${MC}/verification/v3/send?${q}`, { method: "POST", headers: { accept: "*/*", authToken: await mcToken(z) } });
    let j2 = null;
    try {
      j2 = await r2.json();
    } catch {
    }
    const ref = String(j2?.data?.verificationId ?? "");
    if (!r2.ok || !ref) throw new Error(`Message Central didn't send the code (${r2.status})${j2?.message ? ": " + String(j2.message).slice(0, 200) : ""}`);
    return ref;
  }
  if (z.provider === "sent") {
    const v2 = String(z.varName || "code").trim() || "code", chan = ["sms", "whatsapp", "rcs", "sent"].includes(z.chan) ? z.chan : "sms";
    const r2 = await fetch("https://api.sent.dm/v3/messages", { method: "POST", headers: { "x-api-key": z.key, "Content-Type": "application/json" }, body: JSON.stringify({ to: ["+" + to], template: { id: String(z.tpl).trim(), parameters: { [v2]: code } }, channel: [chan] }) });
    let j2 = null;
    try {
      j2 = await r2.json();
    } catch {
    }
    if (!r2.ok || j2?.success === false) throw new Error(`Sent didn't accept the message (${r2.status})${j2?.error?.message ? ": " + String(j2.error.message).slice(0, 200) : ""}`);
    return;
  }
  if (z.provider === "twilio") {
    const body = (String(z.text || "").trim() || "{code} is your verification code for {site}.").replace(/\{code\}/g, code).replace(/\{site\}/g, brand).slice(0, 300), from = String(z.from).trim();
    const f = new URLSearchParams({ To: "+" + to, Body: body });
    f.set(/^MG[0-9a-f]{32}$/i.test(from) ? "MessagingServiceSid" : "From", from);
    const r2 = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(String(z.sid).trim())}/Messages.json`, { method: "POST", headers: { Authorization: "Basic " + btoa(String(z.sid).trim() + ":" + z.key), "Content-Type": "application/x-www-form-urlencoded" }, body: f.toString() });
    if (!r2.ok) {
      let m = "";
      try {
        m = String((await r2.json())?.message || "");
      } catch {
      }
      throw new Error(`Twilio didn't accept the message (${r2.status})${m ? ": " + m.slice(0, 200) : ""}`);
    }
    return;
  }
  const v = String(z.varName || "var1").trim() || "var1", rec = { mobiles: to, [v]: code, [v.toUpperCase()]: code, [v.toLowerCase()]: code }, tpl = String(z.tpl).trim();
  const r = await fetch("https://control.msg91.com/api/v5/flow/", { method: "POST", headers: { authkey: z.key, "Content-Type": "application/json", accept: "application/json" }, body: JSON.stringify({ template_id: tpl, flow_id: tpl, ...String(z.sender || "").trim() ? { sender: String(z.sender).trim() } : {}, short_url: "0", recipients: [rec] }) });
  let j = null;
  try {
    j = await r.json();
  } catch {
  }
  if (!r.ok || !j || j.type !== "success") throw new Error(`MSG91 didn't accept the message (${r.status})${j?.message ? ": " + String(j.message).slice(0, 200) : ""}`);
}
function msgPolicy(c) {
  const m = c?.cms?.msg || {}, of = (v) => ({ wa: v == null || v === "" || v === "wa" || v === "both", sms: v == null || v === "" || v === "sms" || v === "both" });
  return { login: of(m.login), checkout: of(m.checkout) };
}
async function codeWays(env, site, c) {
  const [w, z, sc] = await Promise.all([getSetting(env, "site:" + site, "wa").catch(() => null), getSetting(env, "site:" + site, "sms").catch(() => null), c === void 0 ? siteContent(env, site).catch(() => null) : c]), pol = msgPolicy(sc).checkout;
  const wa = pol.wa && waReady(w) && !!String(w.tplOtp || "").trim(), sms = pol.sms && smsReady(z);
  const asked = !!(isRest(sc) ? sc?.ordering?.verifyPhone : sc?.checkout?.verifyPhone);
  return { w, z, wa, sms, any: wa || sms, need: wa && !!w.orderOtp || sms && !!z.orderOtp || (wa || sms) && asked, cc: String(w?.cc || z?.cc || "91") };
}
var waPhoneOf = (lines2, email) => {
  for (const l of String(lines2 || "").split(/\n/)) {
    const i = l.indexOf("=");
    if (i > 0 && l.slice(0, i).trim().toLowerCase() === email) return l.slice(i + 1).trim();
  }
  return "";
};
async function waAlert(env, site, data) {
  const c = await getSetting(env, "site:" + site, "wa");
  if (!waReady(c)) return "";
  const order = !!data.order_no, tpl = String((order ? c.orderAlert && c.tplOrder : c.enquiryAlert && c.tplEnquiry) || "").trim();
  if (!tpl) return "";
  const to = [...new Set(String(c.to || "").split(/[,;\n]+/).map((x) => waNum(x, c.cc)).filter(Boolean))].slice(0, 3);
  if (!to.length) return "Not sent on WhatsApp: no number to send to.";
  const since = new Date(Date.now() - 36e5).toISOString(), n = await env.DB.prepare("select count(*) n from enquiries where site = ? and created_at > ?").bind(site, since).first();
  if ((n?.n || 0) > 60) return "Not sent on WhatsApp: more than 60 in an hour, so messages are paused.";
  const params = order ? [data.order_no, data.name || "-", data.total || "-", [data.mode, data.when].filter(Boolean).join(", ") || "-"] : [data.name || "-", data.phone || data.email || "-", data.message || [data.type, data.date, data.time, data.guests && data.guests + " guests"].filter(Boolean).join(", ") || "-"];
  try {
    for (const t of to) await waSend(c, t, tpl, params);
    return "Sent on WhatsApp.";
  } catch (e) {
    return "Not sent on WhatsApp: " + String(e?.message || e).slice(0, 240);
  }
}
var rslug = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "item";
var rnum = (p) => {
  const n = parseFloat(String(p ?? "").replace(/[^\d.]/g, ""));
  return isFinite(n) ? n : NaN;
};
var loyOf = (c) => {
  const L = c?.loyalty || {};
  return { on: !!L.on, earn: Math.max(0, +L.earn || 0), worth: Math.max(0, +L.worth || 0), min: Math.max(0, Math.floor(+L.min || 0)), maxPct: Math.max(0, Math.min(100, L.maxPct == null || L.maxPct === "" ? 50 : +L.maxPct || 0)) };
};
function pointsFor(c, want, bal, amount) {
  const L = loyOf(c), ask2 = Math.min(Math.floor(+want || 0), Math.floor(bal || 0));
  if (!L.on || !(L.worth > 0) || ask2 <= 0 || ask2 < L.min || !(amount > 0)) return { points: 0, off: 0 };
  const points = Math.max(0, Math.min(ask2, Math.floor(amount * L.maxPct / 100 / L.worth)));
  return { points, off: Math.round(points * L.worth * 100) / 100 };
}
function restBill(c, q) {
  const o = c?.ordering || {};
  if (!o.on) return { error: "Online ordering is switched off." };
  const mode = String(q?.mode || ""), modes = o.modes || {};
  if (!["delivery", "pickup", "dinein"].includes(mode) || !modes[mode]) return { error: "That way of ordering isn't offered." };
  const dishes = /* @__PURE__ */ new Map();
  for (const k of c?.food?.categories || []) {
    if (!k || !String(k.name || "").trim()) continue;
    for (const d of k.items || []) if (d && String(d.name || "").trim() && !d.noOrder && !d.soldOut) dishes.set(rslug(k.name) + "/" + rslug(d.name), d);
  }
  let sub = 0;
  const units = [];
  const lines2 = Array.isArray(q?.items) ? q.items.slice(0, 60) : [];
  if (!lines2.length) return { error: "The cart is empty." };
  for (const l of lines2) {
    const d = dishes.get(String(l?.id || ""));
    if (!d) return { error: "A dish in the cart is no longer on the menu. Refresh the page." };
    const V2 = rchoices(d), qty = Math.max(1, Math.min(50, Math.floor(+l.qty || 0)));
    let unit = V2.length ? Number((V2.find((v) => v.label === String(l.variant)) || { price: NaN }).price) : rnum(d.price);
    if (isNaN(unit)) return { error: "A dish in the cart changed. Refresh the page." };
    const opts = /* @__PURE__ */ new Map();
    for (const g of d.addons || []) for (const s of g && g.options || []) {
      const t = String(s || ""), i = t.lastIndexOf("="), label = (i > 0 ? t.slice(0, i) : t).trim(), pr = i > 0 ? rnum(t.slice(i + 1)) : 0;
      if (label) opts.set(label, isNaN(pr) ? 0 : pr);
    }
    for (const a of Array.isArray(l.addons) ? l.addons.slice(0, 20) : []) {
      if (!opts.has(String(a))) return { error: "An extra in the cart changed. Refresh the page." };
      unit += opts.get(String(a));
    }
    sub += unit * qty;
    units.push(Math.round(unit * 100) / 100);
  }
  const cp = (o.coupons || []).find((x) => x && x.on !== false && +x.value > 0 && String(x.code || "").trim().toUpperCase() === String(q.coupon || "").trim().toUpperCase() && String(q.coupon || "").trim());
  let disc = 0;
  if (cp && sub >= (+cp.min || 0)) disc = Math.min(sub, cp.kind === "flat" ? +cp.value : Math.min(sub * +cp.value / 100, +cp.max > 0 ? +cp.max : Infinity));
  disc = Math.round(disc * 100) / 100;
  const pack = mode === "dinein" ? 0 : Math.max(0, +o.packing || 0);
  let fee = null, okArea = true;
  if (mode === "delivery") {
    const L = String(o.areas || "").split(/\n/).map((x) => x.trim()).filter(Boolean);
    if (L.length) {
      okArea = false;
      const pin = String(q.pin || "").replace(/\D/g, ""), area = String(q.area || "").trim().toLowerCase();
      for (const l of L) {
        const i = l.lastIndexOf("="), key = (i > 0 ? l.slice(0, i) : l).trim().toLowerCase(), f = i > 0 ? rnum(l.slice(i + 1)) : NaN;
        if (!key) continue;
        if (/^\d{4,}$/.test(key) ? key === pin : !!area && (area.includes(key) || key.includes(area))) {
          okArea = true;
          fee = isNaN(f) ? null : f;
          break;
        }
      }
    }
  }
  if (!okArea) return { error: "We don't deliver to that address." };
  const free = +o.freeAbove > 0 && sub - disc >= +o.freeAbove, del = mode !== "delivery" ? 0 : free ? 0 : Math.max(0, fee != null ? fee : +o.deliveryFee || 0);
  const pt = pointsFor(c, q.points, +q._bal || 0, sub - disc);
  const base = sub - disc - pt.off + pack, pct = Math.max(0, +o.taxPercent || 0), tax = o.taxIncluded || !pct ? 0 : Math.round(base * pct) / 100;
  const tip = o.tips !== false && mode !== "pickup" ? Math.max(0, Math.min(5e3, +q.tip || 0)) : 0;
  const raw = base + tax + del + tip, total = o.roundOff === false ? Math.round(raw * 100) / 100 : Math.round(raw);
  if (mode !== "dinein" && sub < Math.max(0, +o.minOrder || 0)) return { error: "The order is below the minimum." };
  const r2 = (n) => Math.round(n * 100) / 100;
  return { total, points: pt.points, pointsOff: pt.off, net: Math.round((sub - disc - pt.off) * 100) / 100, units, parts: { sub: r2(sub), disc: r2(disc + pt.off), pack: r2(pack), del: r2(del), tax: r2(tax), pct, tip: r2(tip), incl: !!o.taxIncluded } };
}
var POS_URL = "https://pponlineordercb.petpooja.com/save_order";
var posReady = (z) => !!(z && z.on && z.secret && z.token && z.appKey && z.restId);
function posItems(c, q) {
  const dishes = /* @__PURE__ */ new Map();
  for (const k of c?.food?.categories || []) {
    if (!k || !String(k.name || "").trim()) continue;
    for (const d of k.items || []) if (d && String(d.name || "").trim()) dishes.set(rslug(k.name) + "/" + rslug(d.name), d);
  }
  const items = [];
  let sub = 0;
  for (const l of Array.isArray(q?.items) ? q.items.slice(0, 60) : []) {
    const d = dishes.get(String(l?.id || ""));
    if (!d) return { error: "a dish that is no longer on the menu" };
    const V2 = rchoices(d), v = V2.length ? V2.find((x) => x.label === String(l.variant)) : null, qty = Math.max(1, Math.min(50, Math.floor(+l.qty || 0)));
    if (V2.length && !v) return { error: `a size or variety of \u201C${String(d.name).slice(0, 60)}\u201D that is no longer on the menu` };
    const id = String(d.posId || "").trim(), vid = v ? String(v.posId || "").trim() : "";
    if (!id) return { error: `\u201C${String(d.name).slice(0, 60)}\u201D has no Petpooja item ID` };
    let unit = v ? rnum(v.price) : rnum(d.price);
    if (isNaN(unit)) return { error: "a dish whose price changed" };
    const opts = /* @__PURE__ */ new Map();
    for (const g of d.addons || []) for (const o of g && g.options || []) {
      const t = String(o || ""), i = t.lastIndexOf("="), label = (i > 0 ? t.slice(0, i) : t).trim(), pr = i > 0 ? rnum(t.slice(i + 1)) : 0;
      if (label) opts.set(label, isNaN(pr) ? 0 : pr);
    }
    const extras = (Array.isArray(l.addons) ? l.addons.slice(0, 20) : []).map(String).filter((a) => opts.has(a));
    for (const a of extras) unit += opts.get(a);
    sub += unit * qty;
    items.push({ id, name: String(d.name).slice(0, 120), gst_liability: "restaurant", item_tax: [], item_discount: "", price: unit.toFixed(2), final_price: unit.toFixed(2), quantity: String(qty), description: extras.length ? "Extras: " + extras.join(", ") : "", variation_name: v ? String(v.label) : "", variation_id: vid, AddonItem: { details: [] } });
  }
  return items.length ? { items, sub } : { error: "an empty cart" };
}
function orderItems(c0, cart) {
  const c = shopOf(c0);
  const out = [], lines2 = Array.isArray(cart?.items) ? cart.items.slice(0, 40) : [], pic = (v) => typeof v?.path === "string" && !/^[a-z]+:|^\/\//i.test(v.path) ? v.path.slice(0, 200) : "";
  if (isRest(c)) {
    const dishes = /* @__PURE__ */ new Map();
    for (const k of c?.food?.categories || []) for (const d of k?.items || []) if (d && String(d.name || "").trim()) dishes.set(rslug(k.name) + "/" + rslug(d.name), d);
    for (const l of lines2) {
      const d = dishes.get(String(l?.id || ""));
      if (d) out.push({ n: (oneLine(String(d.name)) + (l.variant ? " \xB7 " + oneLine(String(l.variant)) : "")).slice(0, 90), q: Math.max(1, Math.floor(+l.qty || 1)), i: pic(d.image) });
    }
  } else {
    const P = new Map((Array.isArray(c?.products) ? c.products : []).filter((x) => x && x.id).map((x) => [String(x.id), x]));
    for (const l of lines2) {
      const p = P.get(String(l?.id || ""));
      if (p) out.push({ n: (oneLine(String(p.name)) + (l.opt ? " \xB7 " + oneLine(String(l.opt)) : "")).slice(0, 90), q: Math.max(1, Math.floor(+l.qty || 1)), i: pic(Array.isArray(p.images) ? p.images[0] : null) });
    }
  }
  return out;
}
var invOn = (c) => !!c?.inventory?.on;
var cleanFavs = (v) => [...new Set((Array.isArray(v) ? v : []).map((x) => String(x || "").trim().slice(0, 140)).filter(Boolean))].slice(0, 200);
var stockKey = (id, opt) => {
  const a = String(id || "").trim().slice(0, 130), b = oneLine(String(opt || "")).toLowerCase().slice(0, 60);
  return b ? a + "|" + b : a;
};
function stockItems(c) {
  const out = [];
  if (isRest(c)) {
    for (const k of c?.food?.categories || []) for (const d of k?.items || []) {
      if (!d || !String(d.name || "").trim()) continue;
      const id = rslug(k.name) + "/" + rslug(d.name), nm = oneLine(String(d.name)).slice(0, 90);
      out.push({ item: id, name: nm, group: oneLine(String(k.name || "")).slice(0, 60), opt: false });
      for (const v of Array.isArray(d.variants) ? d.variants : []) if (v && String(v.label || "").trim()) out.push({ item: stockKey(id, v.label), name: nm + " \xB7 " + oneLine(String(v.label)).slice(0, 40), group: "", opt: true });
    }
  } else {
    const cats = new Map((Array.isArray(c?.categories) ? c.categories : []).map((x) => [String(x?.id || ""), oneLine(String(x?.name || ""))]));
    for (const p of Array.isArray(c?.products) ? c.products : []) {
      if (!p || !p.id) continue;
      const nm = oneLine(String(p.name || "")).slice(0, 90);
      out.push({ item: String(p.id), name: nm, group: cats.get(String(p.category || "")) || "", opt: false });
      for (const o of [...p.kindsOn && Array.isArray(p.kinds) ? p.kinds : [], ...Array.isArray(p.options) ? p.options : []]) {
        const l = oneLine(String(typeof o === "string" ? o : o?.label || o?.name || ""));
        if (l) out.push({ item: stockKey(p.id, l), name: nm + " \xB7 " + l.slice(0, 40), group: "", opt: true });
      }
    }
  }
  return out.slice(0, 1500);
}
async function stockNeed(env, site, c, cart) {
  await ensure(env);
  const lines2 = (Array.isArray(cart?.items) ? cart.items.slice(0, 40) : []).map((l) => ({ base: stockKey(l?.id), own: [String(l?.opt || l?.variant || ""), ...String(l?.opt || "").split(" \xB7 ")].filter((x, i, a) => x.trim() && a.indexOf(x) === i).map((x) => stockKey(l?.id, x)), q: Math.max(1, Math.min(999, Math.floor(+l?.qty || 1))) })).filter((l) => l.base);
  const need = /* @__PURE__ */ new Map(), rows = /* @__PURE__ */ new Map();
  if (!lines2.length) return { need, rows };
  const keys = [...new Set(lines2.flatMap((l) => [l.base, ...l.own]))];
  for (const r of (await env.DB.prepare(`select item, qty, low from stock where site = ? and item in (${keys.map(() => "?").join(",")})`).bind(site, ...keys).all()).results || []) rows.set(String(r.item), { qty: +r.qty || 0, low: +r.low || 0 });
  const names = new Map(stockItems(c).map((x) => [x.item, x.name]));
  for (const l of lines2) {
    const k = l.own.find((x) => rows.has(x)) || (rows.has(l.base) ? l.base : "");
    if (!k) continue;
    const had = need.get(k);
    need.set(k, { q: (had?.q || 0) + l.q, name: names.get(k) || names.get(l.base) || "that item" });
  }
  return { need, rows };
}
var stockSorry = (name, left) => left > 0 ? `Sorry, only ${left} left of ${name}. Change the quantity in your cart and try again.` : `Sorry, ${name} has just sold out. Remove it from your cart to go on.`;
async function stockCheck(env, site, c, cart) {
  const { need, rows } = await stockNeed(env, site, c, cart);
  for (const [k, n] of need) {
    const left = rows.get(k).qty;
    if (left < n.q) return stockSorry(n.name, Math.max(0, left));
  }
  return "";
}
async function stockTake(env, site, c, cart, ref, force = false) {
  const { need, rows } = await stockNeed(env, site, c, cart), now = (/* @__PURE__ */ new Date()).toISOString(), taken = [], low = [];
  let short = "";
  for (const [k, n] of need) {
    const r = await env.DB.prepare("update stock set qty = qty - ?, updated_at = ? where site = ? and item = ? and qty >= ?").bind(n.q, now, site, k, n.q).run();
    if (r?.meta?.changes) {
      taken.push([k, n.q]);
      continue;
    }
    const left = Math.max(0, +(await env.DB.prepare("select qty from stock where site = ? and item = ?").bind(site, k).first())?.qty || 0);
    short = short || stockSorry(n.name, left);
    if (!force) {
      await stockBack(env, site, taken, ref, "Order not placed");
      return { taken: [], short, low: [] };
    }
    if (left > 0) {
      await env.DB.prepare("update stock set qty = 0, updated_at = ? where site = ? and item = ?").bind(now, site, k).run();
      taken.push([k, left]);
    }
  }
  if (!taken.length) return { taken, short, low };
  const after = /* @__PURE__ */ new Map();
  for (const r of (await env.DB.prepare(`select item, qty from stock where site = ? and item in (${taken.map(() => "?").join(",")})`).bind(site, ...taken.map((t) => t[0])).all()).results || []) after.set(String(r.item), +r.qty || 0);
  await env.DB.batch(taken.map(([k, q]) => env.DB.prepare("insert into stock_log (site, item, delta, qty, why, ref, at) values (?, ?, ?, ?, 'Order', ?, ?)").bind(site, k, -q, after.get(k) ?? 0, ref.slice(0, 40), now)));
  for (const [k, q] of taken) {
    const a = after.get(k) ?? 0, lw = rows.get(k)?.low || 0;
    if (a <= lw && a + q > lw || a === 0 && q > 0) low.push({ name: need.get(k).name, qty: a });
  }
  return { taken, short, low };
}
async function stockBack(env, site, taken, ref, why) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  for (const [k, q] of taken) {
    if (!(q > 0)) continue;
    const r = await env.DB.prepare("update stock set qty = qty + ?, updated_at = ? where site = ? and item = ? returning qty").bind(q, now, site, k).first();
    if (r) await env.DB.prepare("insert into stock_log (site, item, delta, qty, why, ref, at) values (?, ?, ?, ?, ?, ?, ?)").bind(site, k, q, +r.qty || 0, why.slice(0, 60), ref.slice(0, 40), now).run();
  }
}
async function stockLowMail(env, site, c, low) {
  env = await siteMail(env, site);
  if (!low.length || c?.inventory?.alert === false || !env.RESEND_API_KEY || !env.MAIL_FROM) return;
  const addrs = (v) => String(v || "").split(/[,;\s]+/).map((x) => x.trim()).filter((x) => EMAIL_RE.test(x)).slice(0, 5);
  let to = addrs(c?.inventory?.alertTo);
  if (!to.length) to = addrs(c?.contact?.form?.notifyTo);
  if (!to.length) to = addrs(c?.contact?.email);
  if (!to.length) to = addrs(((await env.DB.prepare("select email from members where scope = ? order by role = 'owner' desc limit 3").bind("site:" + site).all()).results || []).map((r) => r.email).join(","));
  if (!to.length) return;
  const out = low.filter((x) => x.qty <= 0), few = low.filter((x) => x.qty > 0);
  await sendMail(env, to, `${out.length ? "Sold out: " + out.map((x) => x.name).join(", ") : "Running low: " + few.map((x) => x.name).join(", ")}`.slice(0, 150), WRAP(`<h2 style="margin:0 0 12px;font-size:20px">Stock at ${hesc(siteName(c, site))}</h2>${out.length ? paras("Sold out:\n" + out.map((x) => "\u2022 " + x.name).join("\n")) : ""}${few.length ? paras("Running low:\n" + few.map((x) => `\u2022 ${x.name}: ${x.qty} left`).join("\n")) : ""}${paras("Add stock under Inventory in your site's admin page.", "margin:0 0 8px;color:#667;font-size:13px")}`));
}
var recOn = (c) => !!c?.recovery?.on;
var recKey = (email) => email.trim().toLowerCase();
var recMoney = (c, n) => {
  const cur = siteCur(c);
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: cur, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
  } catch {
    return cur + " " + n;
  }
};
var recTok = () => {
  const a = new Uint8Array(16);
  crypto.getRandomValues(a);
  return [...a].map((x) => x.toString(16).padStart(2, "0")).join("");
};
async function recSend(env, site, c, row, origin) {
  env = await siteMail(env, site);
  const R = c?.recovery || {}, shop = siteName(c, site), items = (() => {
    try {
      return JSON.parse(row.items);
    } catch {
      return [];
    }
  })();
  const base = String(R.url || "").trim().replace(/[?#].*$/, ""), back = /^https:\/\//.test(base) ? base : String(row.back || "");
  if (!/^https:\/\//.test(back)) throw new Error("No shop address to link to.");
  const link = back + "?rc=" + row.tok, stop = origin + "/cart/" + site + "/" + row.tok + "/stop";
  const list = items.slice(0, 12).map((x) => `\u2022 ${x.n}${x.q > 1 ? " \xD7 " + x.q : ""}`).join("\n") + (items.length > 12 ? `
\u2022 and ${items.length - 12} more` : "");
  const vars = { name: oneLine(row.name).split(" ")[0] || "there", items: list, total: recMoney(c, +row.total || 0), shop, offer: oneLine(String(R.offer || "")) };
  const subject = oneLine(fill(String(R.subject || "You left something in your cart at {shop}"), vars)).slice(0, 150);
  const text = fill(String(R.body || "Hi {name},\n\nYou left these in your cart at {shop}:\n\n{items}\n\nTotal: {total}\n\n{offer}"), vars).replace(/\n{3,}/g, "\n\n");
  const html = WRAP(`${paras(text)}<p style="margin:18px 0"><a href="${hesc(link)}" style="background:#111;color:#fff;padding:11px 20px;border-radius:8px;text-decoration:none;display:inline-block">${hesc(String(R.button || "Back to my cart"))}</a></p><p style="margin:0;color:#889;font-size:12px">Don't want these reminders? <a href="${hesc(stop)}" style="color:#889">Stop them</a>.</p>`);
  await sendMail(env, row.email, subject, html, void 0);
}
var recLast = 0;
async function recSweep(env, origin, force = false) {
  if (env.RAW && !env.__one) {
    if (!force && Date.now() - recLast < (env.REC_GAP ?? 24e4)) return 0;
    recLast = Date.now();
    let n = 0;
    for (const d of await allDbs(env)) n += await recSweep({ ...env, DB: d, __one: true }, origin, true).catch(() => 0);
    return n;
  }
  const now = Date.now();
  if (!force && now - recLast < (env.REC_GAP ?? 24e4)) return 0;
  recLast = now;
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) return 0;
  const rows = (await env.DB.prepare("select * from carts where status = 'open' and sent < 2 and email != '' and updated_at < ? and updated_at > ? order by updated_at limit 60").bind(new Date(now - 18e5).toISOString(), new Date(now - 7 * 864e5).toISOString()).all()).results || [];
  const cache = /* @__PURE__ */ new Map(), day2 = /* @__PURE__ */ new Map();
  let sent = 0;
  for (const r of rows) {
    if (sent >= 20) break;
    if (!cache.has(r.site)) cache.set(r.site, await siteContent(env, r.site).catch(() => null));
    const c = cache.get(r.site), R = c?.recovery;
    if (!recOn(c) || R.auto === false) continue;
    const after = Math.max(0.5, Math.min(72, +R.after || 1)) * 36e5, again = R.again === 0 || R.again === "0" ? 0 : Math.max(2, Math.min(240, +R.again || 24)) * 36e5;
    const last = Date.parse(r.sent ? r.sent_at : r.updated_at) || 0;
    if (now - last < (r.sent ? again : after) || r.sent && !again) continue;
    if (!day2.has(r.site)) day2.set(r.site, +((await env.DB.prepare("select count(*) n from carts where site = ? and sent_at > ?").bind(r.site, new Date(now - 864e5).toISOString()).first())?.n || 0));
    if ((day2.get(r.site) || 0) >= 50) continue;
    try {
      await recSend(env, r.site, c, r, origin);
    } catch {
      await env.DB.prepare("update carts set sent = 2, sent_at = ? where site = ? and ckey = ?").bind((/* @__PURE__ */ new Date()).toISOString(), r.site, r.ckey).run();
      continue;
    }
    await env.DB.prepare("update carts set sent = sent + 1, sent_at = ? where site = ? and ckey = ?").bind((/* @__PURE__ */ new Date()).toISOString(), r.site, r.ckey).run();
    day2.set(r.site, (day2.get(r.site) || 0) + 1);
    sent++;
  }
  if (Math.random() < 0.02) await env.DB.prepare("delete from carts where updated_at < ?").bind(new Date(now - 45 * 864e5).toISOString()).run().catch(() => {
  });
  return sent;
}
var revOn = (c) => !!c?.reviews?.on;
var revName = (n) => {
  const w = oneLine(n).split(" ").filter(Boolean);
  return w.length > 1 ? w[0] + " " + w[w.length - 1][0].toUpperCase() + "." : w[0] || "Customer";
};
var revShown = (r) => ({ id: r.id, name: revName(r.name), rating: r.rating, title: r.title, body: r.body, verified: !!r.verified, reply: r.reply || "", at: String(r.created_at).slice(0, 10) });
async function ownerTo(env, site, c, pref) {
  const addrs = (v) => String(v || "").split(/[,;\s]+/).map((x) => x.trim()).filter((x) => EMAIL_RE.test(x)).slice(0, 5);
  let to = addrs(pref);
  if (!to.length) to = addrs(c?.contact?.form?.notifyTo);
  if (!to.length) to = addrs(c?.contact?.email);
  if (!to.length) to = addrs(((await env.DB.prepare("select email from members where scope = ? order by role = 'owner' desc limit 3").bind("site:" + site).all()).results || []).map((r) => r.email).join(","));
  return to;
}
var cleanDob = (v) => /^(19|20)\d\d-\d\d-\d\d$/.test(String(v ?? "")) ? String(v) : "";
var cleanGender = (v) => ["female", "male", "other"].includes(String(v ?? "")) ? String(v) : "";
var cleanAddr = (a) => {
  const t = (v, n = 120) => oneLine(String(v ?? "")).replace(/\s+/g, " ").slice(0, n);
  return { label: t(a?.label, 30), line1: t(a?.line1), line2: t(a?.line2), city: t(a?.city, 60), pin: t(a?.pin, 12), state: t(a?.state, 60) };
};
var CUST_DAYS = 30;
var custPass = async (env, site, key, exp) => exp + "." + b64u(await hmac(env.SECRET, "cust:" + site + ":" + key + ":" + exp));
async function custOk(env, site, key, pass) {
  const [exp, sig] = String(pass || "").split(".");
  return !!key && +exp > Date.now() && sig === b64u(await hmac(env.SECRET, "cust:" + site + ":" + key + ":" + exp));
}
var DOC_MAX = 10 * 1024 * 1024;
var DOC_EXT = /\.(pdf|png|jpe?g|webp|gif|docx?|xlsx?|pptx?|csv|txt|zip)$/i;
function cleanRich(html) {
  const ok = /* @__PURE__ */ new Set(["b", "strong", "i", "em", "u", "s", "strike", "p", "br", "ul", "ol", "li", "h3", "h4", "blockquote", "code", "pre", "a", "div"]);
  let s = String(html ?? "").slice(0, 4e4).replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|iframe|object|embed|svg|math|template)\b[\s\S]*?(<\/\1\s*>|$)/gi, "");
  s = s.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g, (m, tag, rest) => {
    const t = tag.toLowerCase(), close = m.startsWith("</");
    if (!ok.has(t)) return "";
    const name = t === "div" ? "p" : t;
    if (close) return name === "br" ? "" : `</${name}>`;
    if (name === "a") {
      const h = /\shref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(rest), url = (h ? h[1] ?? h[2] ?? h[3] ?? "" : "").trim();
      return /^(https?:\/\/|mailto:)[^\s"'<>]{1,600}$/i.test(url) ? `<a href="${url.replace(/"/g, "%22")}" target="_blank" rel="noopener noreferrer nofollow">` : "<a>";
    }
    return `<${name}>`;
  });
  return s.replace(/<a>([\s\S]*?)<\/a>/g, "$1").replace(/(<p>\s*<\/p>)+/g, "").trim().slice(0, 2e4);
}
var docsOn = (c) => !!c?.account?.on && c?.account?.docs?.on === true;
async function clientDocs(env, site, me, b) {
  const op = String(b.op || "list"), now = (/* @__PURE__ */ new Date()).toISOString(), ckey = me.ckey, scope = "site:" + site;
  const own = async (id) => await env.DB.prepare("select id, who, kind, name, url from client_docs where site = ? and ckey = ? and id = ?").bind(site, ckey, Math.floor(+id || 0)).first();
  const note = async (doc, body) => {
    const h = cleanRich(body);
    if (h.replace(/<[^>]+>/g, "").trim()) await env.DB.prepare("insert into client_notes (site, doc, who, by_name, body, at) values (?, ?, ?, ?, ?, ?)").bind(site, doc, me.who, me.name, h, now).run();
    return !!h;
  };
  if (op === "add") {
    const n = await env.DB.prepare("select count(*) n from client_docs where site = ? and ckey = ?").bind(site, ckey).first();
    if ((n?.n || 0) >= 200) return err(400, "This space is full (200 items). Remove one you no longer need.");
    const kind = b.kind === "file" ? "file" : "link", order = oneLine(String(b.order || "")).slice(0, 40);
    let name = oneLine(String(b.name || "")).replace(/[\\/]+/g, " ").slice(0, 120), url = "", bytes = null;
    if (kind === "link") {
      url = String(b.url || "").trim();
      if (!/^https?:\/\/[^\s"'<>]{3,600}$/i.test(url)) return err(400, "Paste a link that starts with https://");
      name = name || url.replace(/^https?:\/\//i, "").slice(0, 80);
    } else {
      if (!name || !DOC_EXT.test(name)) return err(400, "That kind of file can't be shared here. Use a PDF, a picture, a Word, Excel or PowerPoint file, a CSV, a text file or a ZIP.");
      try {
        bytes = Uint8Array.from(atob(String(b.b64 || "")), (ch) => ch.charCodeAt(0));
      } catch {
        return err(400, "That file didn't arrive whole. Try again.");
      }
      if (!bytes.length) return err(400, "That file is empty.");
      if (bytes.length > DOC_MAX) return err(400, "That file is over 10 MB. Share a link to it instead.");
    }
    const r = await env.DB.prepare("insert into client_docs (site, ckey, who, kind, name, url, size, order_no, by_name, at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) returning id").bind(site, ckey, me.who, kind, name, url, bytes ? bytes.length : 0, order, me.name, now).first();
    const id = +r?.id;
    if (!id) return err(500, "That couldn't be saved. Try again.");
    if (bytes) {
      try {
        await writeFile(env, scope, `clients/${id}/${name.replace(/[^\w\-. ()]+/g, "_")}`, bytes);
      } catch (e) {
        await env.DB.prepare("delete from client_docs where site = ? and id = ?").bind(site, id).run();
        return err(e?.status || 500, e?.message || "That file couldn't be saved.");
      }
    }
    if (b.note) await note(id, b.note);
  } else if (op === "note") {
    const d = await own(b.doc);
    if (!d) return err(404, "That item isn't here any more.");
    if (!await note(d.id, b.body)) return err(400, "Write a comment first.");
  } else if (op === "get") {
    const d = await own(b.doc);
    if (!d || d.kind !== "file") return err(404, "That file isn't here any more.");
    const f = await readFile(env, scope, `clients/${d.id}/${String(d.name).replace(/[^\w\-. ()]+/g, "_")}`);
    if (!f) return err(404, "That file isn't here any more.");
    let bin = "";
    for (let i = 0; i < f.bytes.length; i += 32768) bin += String.fromCharCode(...f.bytes.subarray(i, i + 32768));
    return json({ ok: true, name: d.name, type: typeOf(d.name), b64: btoa(bin) });
  } else if (op === "remove") {
    const d = await own(b.doc);
    if (!d) return err(404, "That item isn't here any more.");
    if (me.who !== "business" && d.who !== me.who) return err(403, "Only what you shared can be removed by you.");
    const path = `clients/${d.id}/${String(d.name).replace(/[^\w\-. ()]+/g, "_")}`;
    await env.DB.batch([env.DB.prepare("delete from client_notes where site = ? and doc = ?").bind(site, d.id), env.DB.prepare("delete from client_docs where site = ? and id = ?").bind(site, d.id), env.DB.prepare("delete from chunks where scope = ? and path = ?").bind(scope, path), env.DB.prepare("delete from files where scope = ? and path = ?").bind(scope, path)]);
  } else if (op !== "list") return err(400, "Unknown request.");
  const docs = (await env.DB.prepare("select id, who, kind, name, url, size, order_no, by_name, at from client_docs where site = ? and ckey = ? order by id desc limit 200").bind(site, ckey).all()).results || [];
  const notes = docs.length ? (await env.DB.prepare(`select doc, who, by_name, body, at from client_notes where site = ? and doc in (${docs.map(() => "?").join(",")}) order by id`).bind(site, ...docs.map((d) => d.id)).all()).results || [] : [];
  return json({ ok: true, docs: docs.map((d) => ({ id: d.id, who: d.who, kind: d.kind, name: d.name, url: d.kind === "link" ? d.url : "", size: d.size, order: d.order_no, by: d.by_name, at: d.at, notes: notes.filter((n) => n.doc === d.id).map((n) => ({ who: n.who, by: n.by_name, body: n.body, at: n.at })) })) });
}
function acctOf(env, c, cw) {
  const a = c?.account;
  if (!a?.on) return null;
  const by = a.by === "email" || a.by === "either" ? a.by : "phone", via = [cw.wa ? "wa" : "", cw.sms ? "sms" : ""].filter(Boolean);
  const phone = by === "email" ? [] : via, email = by !== "phone" && !!(env.RESEND_API_KEY && env.MAIL_FROM);
  return phone.length || email ? { by, phone, email } : null;
}
async function custWho(env, site, A, cc, phone, email, pass) {
  if (!A || !pass) return { key: "", kind: "" };
  const pk = A.phone.length ? waNum(phone, cc) : "", ek = A.email ? emailKey(email) : "";
  if (pk && await custOk(env, site, pk, pass)) return { key: pk, kind: "phone" };
  if (ek && await custOk(env, site, ek, pass)) return { key: ek, kind: "email" };
  return { key: "", kind: "" };
}
async function pointsBal(env, site, phone, token, more) {
  if (more?.acct) {
    const sc = await siteContent(env, site).catch(() => null), cw = await codeWays(env, site, sc), who2 = await custWho(env, site, acctOf(env, sc, cw), cw.cc, phone, more.email, more.acct);
    if (who2.key) {
      const r2 = await env.DB.prepare("select points from customers where site = ? and ckey = ?").bind(site, who2.key).first();
      return { key: who2.key, bal: Math.max(0, +r2?.points || 0), ok: true };
    }
  }
  const cc = (await getSetting(env, "site:" + site, "wa").catch(() => null))?.cc || (await getSetting(env, "site:" + site, "sms").catch(() => null))?.cc, num3 = waNum(phone, cc), [exp, sig] = String(token || "").split(".");
  if (!num3 || !(+exp > Date.now()) || sig !== b64u(await hmac(env.SECRET, "otp:" + site + ":" + num3 + ":" + exp))) return { key: num3, bal: 0, ok: false };
  const r = await env.DB.prepare("select points from customers where site = ? and ckey = ?").bind(site, num3).first();
  return { key: num3, bal: Math.max(0, +r?.points || 0), ok: true };
}
async function custOrder(env, site, c, data, cart, who2 = "") {
  const w = { cc: (await getSetting(env, "site:" + site, "wa").catch(() => null))?.cc || (await getSetting(env, "site:" + site, "sms").catch(() => null))?.cc };
  const key = who2 || waNum(data.phone, w?.cc) || String(data.email || "").trim().toLowerCase().slice(0, 120);
  if (!key) return "";
  if (await env.DB.prepare("select 1 from points where site = ? and order_no = ? limit 1").bind(site, data.order_no).first()) return "";
  const L = loyOf(c), verified = data._phone || who2 ? 1 : 0, now = (/* @__PURE__ */ new Date()).toISOString();
  let net = NaN, used = 0, off = 0;
  if (cart && typeof cart === "object") {
    if (isRest(c)) {
      const bal = verified ? Math.max(0, +(await env.DB.prepare("select points from customers where site = ? and ckey = ?").bind(site, key).first())?.points || 0) : 0;
      const b = restBill(c, { ...cart, _bal: bal });
      if (!("error" in b)) {
        net = b.net ?? b.total;
        used = b.points || 0;
        off = b.pointsOff || 0;
      }
    } else if (Array.isArray(shopOf(c)?.products)) {
      const bal = verified ? Math.max(0, +(await env.DB.prepare("select points from customers where site = ? and ckey = ?").bind(site, key).first())?.points || 0) : 0;
      const b = shopBill(shopOf(c), { ...cart, _bal: bal });
      if (!("error" in b)) {
        net = b.net ?? b.total;
        used = b.points || 0;
        off = b.pointsOff || 0;
      }
    }
  }
  if (isNaN(net)) net = rnum(data.total);
  const spent = isNaN(net) ? 0 : net, earned = L.on && L.earn > 0 ? Math.floor(spent / 100 * L.earn) : 0;
  await env.DB.prepare("insert into customers (site, ckey, name, phone, email, verified, orders, spent, points, first_at, last_at) values (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?) on conflict (site, ckey) do update set name = case when excluded.name <> '' then excluded.name else name end, phone = case when excluded.phone <> '' then excluded.phone else phone end, email = case when excluded.email <> '' then excluded.email else email end, verified = max(verified, excluded.verified), orders = orders + 1, spent = spent + excluded.spent, points = max(0, points + excluded.points), last_at = excluded.last_at").bind(site, key, oneLine(String(data.name || "")).slice(0, 100), String(data.phone || "").slice(0, 24), String(data.email || "").trim().slice(0, 120), verified, spent, earned - used, now, now).run();
  const st = [];
  if (used) st.push(env.DB.prepare("insert into points (site, ckey, delta, why, order_no, at) values (?, ?, ?, ?, ?, ?)").bind(site, key, -used, "Spent on an order", data.order_no, now));
  st.push(env.DB.prepare("insert into points (site, ckey, delta, why, order_no, at) values (?, ?, ?, ?, ?, ?)").bind(site, key, earned, "Earned on an order", data.order_no, now));
  await env.DB.batch(st);
  const cur = siteCur(c);
  return L.on ? [used ? `Spent ${used} point${used === 1 ? "" : "s"} (${pgMoney(cur, Math.round(off * 100))} off)` : "", earned ? `Earned ${earned} point${earned === 1 ? "" : "s"}` : ""].filter(Boolean).join(". ") : "";
}
async function posSend(env, site, z, c, q, data, origin) {
  const it = posItems(c, q);
  if ("error" in it) return "Not sent to Petpooja: " + it.error + ".";
  const bill = restBill(c, q);
  if ("error" in bill) return "Not sent to Petpooja: " + bill.error;
  const o = c.ordering || {}, mode = String(q.mode), now = new Date(Date.now() + 330 * 6e4).toISOString().replace("T", " ").slice(0, 19);
  const cp = (o.coupons || []).find((x) => x && x.on !== false && +x.value > 0 && String(x.code || "").trim().toUpperCase() === String(q.coupon || "").trim().toUpperCase() && String(q.coupon || "").trim());
  let disc = 0;
  if (cp && it.sub >= (+cp.min || 0)) disc = Math.min(it.sub, cp.kind === "flat" ? +cp.value : Math.min(it.sub * +cp.value / 100, +cp.max > 0 ? +cp.max : Infinity));
  disc = Math.round(disc * 100) / 100;
  disc = Math.round((disc + (bill.pointsOff || 0)) * 100) / 100;
  const pack = mode === "dinein" ? 0 : Math.max(0, +o.packing || 0), pct = Math.max(0, +o.taxPercent || 0), tax = o.taxIncluded || !pct ? 0 : Math.round((it.sub - disc + pack) * pct) / 100;
  const tip = o.tips !== false && mode !== "pickup" ? Math.max(0, Math.min(5e3, +q.tip || 0)) : 0, del = Math.max(0, Math.round((bill.total - (it.sub - disc + pack + tax + tip)) * 100) / 100);
  const paid = data._paid === "yes", key = b64u(await hmac(env.SECRET, "pos:" + site)).slice(0, 32);
  const body = { app_key: z.appKey, app_secret: z.secret, access_token: z.token, orderinfo: { OrderInfo: {
    Restaurant: { details: { res_name: siteName(c, site), address: oneLine(String(c?.contact?.address || "")).slice(0, 300), contact_information: String(c?.contact?.phone || "").slice(0, 40), restID: z.restId } },
    Customer: { details: { email: String(data.email || ""), name: String(data.name || "Guest").slice(0, 100), address: String(data.address || "").slice(0, 400), phone: String(data.phone || "").replace(/[^\d+]/g, "").slice(0, 16), latitude: "", longitude: "" } },
    Order: { details: {
      orderID: data.order_no,
      preorder_date: now.slice(0, 10),
      preorder_time: now.slice(11),
      service_charge: "0",
      sc_tax_amount: "0",
      delivery_charges: String(del),
      dc_tax_amount: "0",
      dc_gst_details: [],
      packing_charges: String(pack),
      pc_tax_amount: "0",
      pc_gst_details: [],
      order_type: mode === "delivery" ? "H" : mode === "pickup" ? "P" : "D",
      ondc_bap: "",
      advanced_order: "N",
      urgent_order: false,
      urgent_time: 20,
      payment_type: paid ? "ONLINE" : "COD",
      table_no: String(data.table || ""),
      no_of_persons: "0",
      discount_total: String(disc),
      tax_total: String(tax),
      discount_type: "F",
      total: String(bill.total),
      description: oneLine(String(data.notes || "")).slice(0, 300) + (tip ? ` (tip ${tip})` : ""),
      created_on: now,
      enable_delivery: 1,
      min_prep_time: Math.max(0, Math.round(+o.prepMinutes || 20)),
      callback_url: origin + "/hook/pos/" + site + "?k=" + key,
      collect_cash: paid ? "0" : String(bill.total),
      otp: ""
    } },
    OrderItem: { details: it.items },
    Tax: { details: tax ? [{ id: String(o.posTaxId || ""), title: "GST", type: "P", price: String(pct), tax: String(tax), restaurant_liable_amt: String(tax) }] : [] },
    Discount: { details: disc ? [{ id: "", title: cp ? String(cp.code) : "Discount", type: "F", price: String(disc) }] : [] }
  }, udid: "", device_type: "Web" } };
  try {
    const u = /^https:\/\/[\w.-]+\.petpooja\.com\//.test(String(z.url || "")) ? String(z.url) : POS_URL;
    const r = await fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), j = await r.json().catch(() => null);
    if (r.ok && j && String(j.success) === "1") return "Sent to Petpooja" + (j.orderID ? " (its order " + String(j.orderID).slice(0, 40) + ")" : "") + ".";
    return "Not sent to Petpooja: " + oneLine(String(j && (j.message || j.error) || "it answered " + r.status)).slice(0, 200);
  } catch {
    return "Not sent to Petpooja: it couldn't be reached.";
  }
}
var POS_STATUS = { "-1": "cancelled", "1": "accepted", "2": "accepted", "3": "accepted", "4": "out", "5": "ready", "10": "done" };
function rchoices(d) {
  const ok = (v) => v && String(v.label || "").trim() && !isNaN(rnum(v.price));
  const S2 = (d.variants || []).filter(ok), K = d.kindsOn ? (Array.isArray(d.kinds) ? d.kinds : []).filter(ok) : [];
  if (!K.length) return (d.variants || []).filter((v) => v && v.label && !isNaN(rnum(v.price))).map((v) => ({ label: String(v.label), price: rnum(v.price), posId: String(v.posId || "").trim() }));
  const s0 = S2.length ? rnum(S2[0].price) : 0, t = (v) => String(v.label).trim();
  return S2.length ? K.flatMap((k) => S2.map((v) => ({ label: t(k) + " \xB7 " + t(v), price: rnum(k.price) + rnum(v.price) - s0, posId: String(k.posId || v.posId || "").trim() }))) : K.map((k) => ({ label: t(k), price: rnum(k.price), posId: String(k.posId || "").trim() }));
}
function kindPrice(p, opt) {
  const K = p?.kindsOn ? (Array.isArray(p.kinds) ? p.kinds : []).filter((k2) => k2 && String(k2.label || "").trim() && isFinite(Number(k2.price)) && Number(k2.price) >= 0) : [];
  if (!K.length) return Number(p?.price);
  const first = String(opt ?? "").split(" \xB7 ")[0].trim(), k = K.find((x) => String(x.label).trim() === first);
  return k ? Number(k.price) : NaN;
}
var bslug = (v) => String(v || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "item";
var isBiz = (c) => !!c?.shop?.on && !Array.isArray(c?.products) && !isRest(c);
function bizItems(c) {
  const out = [];
  const take = (L, pre, nameOf, idOf) => {
    const seen = /* @__PURE__ */ new Set();
    for (const x of Array.isArray(L) ? L : []) {
      if (!x || !String(nameOf(x) || "").trim()) continue;
      let id = bslug(idOf(x)), n = 2;
      while (seen.has(id)) id = bslug(idOf(x)) + "-" + n++;
      seen.add(id);
      const pr = Number(x?.sell?.price);
      if (x?.sell?.on && isFinite(pr) && pr >= 0) out.push({ id: pre + id, name: oneLine(String(nameOf(x))).slice(0, 120), price: pr, img: Array.isArray(x.images) ? x.images[0] : x.image || null });
    }
  };
  take(c?.products?.items, "p-", (x) => x.name, (x) => x.id || x.name);
  take(c?.services?.items, "s-", (x) => x.title, (x) => x.id || x.title);
  take(c?.pricing?.plans, "k-", (x) => x.name, (x) => x.id || x.name);
  return out;
}
var shopOf = (c) => isBiz(c) ? { ...c, products: bizItems(c).map((x) => ({ id: x.id, name: x.name, price: x.price, images: x.img ? [x.img] : [] })), settings: { currency: String(c.shop.currency || "INR").toUpperCase(), taxPercent: +c.shop.taxPercent || 0, taxIncluded: c.shop.taxIncluded !== false, maxQty: +c.shop.maxQty || 10 }, shipping: {} } : c;
function couponOffShop(c, code, sub) {
  const want = String(code || "").trim().toUpperCase();
  if (!want || !(sub > 0)) return 0;
  const cp = (Array.isArray(c?.coupons) ? c.coupons : []).find((x) => x && x.on !== false && +x.value > 0 && String(x.code || "").trim().toUpperCase() === want);
  if (!cp || sub < (+cp.min || 0)) return 0;
  const d = Math.min(sub, cp.kind === "flat" ? +cp.value : Math.min(sub * +cp.value / 100, +cp.max > 0 ? +cp.max : Infinity));
  return Math.round(d * 100) / 100;
}
function shopBill(c, q) {
  const S2 = c?.settings || {}, P = new Map((Array.isArray(c?.products) ? c.products : []).filter((p) => p && p.id).map((p) => [String(p.id), p]));
  const lines2 = Array.isArray(q?.items) ? q.items.slice(0, 100) : [];
  if (!lines2.length) return { error: "The cart is empty." };
  const max = Math.max(1, Number(S2.maxQty) || 10);
  let sub = 0;
  for (const l of lines2) {
    const p = P.get(String(l?.id || "")), price = kindPrice(p, l?.opt);
    if (!p || p.stock === "out" || !isFinite(price) || price < 0) return { error: "Something in the cart is no longer sold. Refresh the page." };
    sub += price * Math.max(1, Math.min(max, Math.floor(+l.qty || 0)));
  }
  const H = c?.shipping || {}, num3 = (v) => v === "" || v == null || isNaN(Number(v)) ? null : Math.max(0, Number(v));
  const pin = String(q?.pin || "").replace(/\D/g, "");
  let fee = null, freeOver = null;
  if (H.on && pin.length >= 4) {
    const hit = (list) => String(list || "").split(/[\s,;]+/).filter(Boolean).some((t) => {
      const r = /^(\d{4,6})-(\d{4,6})$/.exec(t);
      if (r) return pin.length === r[1].length && +pin >= +r[1] && +pin <= +r[2];
      return /^\d{2,6}$/.test(t) && (t.length === pin.length ? t === pin : pin.startsWith(t));
    });
    const z = (Array.isArray(H.zones) ? H.zones : []).find((x) => x && x.on !== false && hit(x.pins));
    if (z) {
      fee = num3(z.fee);
      freeOver = num3(z.freeOver);
    } else if (H.rest === "no") return { error: "We don't deliver to that PIN code." };
    else fee = num3(H.restFee);
  }
  const disc = couponOffShop(c, q?.coupon, sub);
  const over = freeOver != null ? freeOver : Number(S2.freeShippingOver), free = over > 0 && sub - disc >= over;
  const pt = pointsFor(c, q.points, +q._bal || 0, sub - disc);
  const ship = free ? 0 : fee != null ? fee : Number(S2.shippingFee) || 0, pct = Number(S2.taxPercent) || 0, taxAdd = pct && !S2.taxIncluded ? Math.round((sub - disc - pt.off) * pct) / 100 : 0;
  return { total: Math.round((sub - disc - pt.off + ship + taxAdd) * 100) / 100, points: pt.points, pointsOff: pt.off, net: Math.round((sub - disc - pt.off) * 100) / 100 };
}
var PG = { rz: { name: "Razorpay", key: "razorpay", inr: true }, cf: { name: "Cashfree", key: "cashfree", inr: true }, pe: { name: "PhonePe", key: "phonepe", inr: true }, st: { name: "Stripe", key: "stripe" }, pp: { name: "PayPal", key: "paypal" } };
var PG_CUR = ["INR", "USD", "EUR", "GBP", "AUD", "CAD", "SGD", "AED", "NZD", "CHF"];
var pgReady = (g, z) => !!z && !!(g === "rz" ? z.on && z.secret && z.keyId : g === "cf" ? z.secret && z.appId : g === "pe" ? z.secret && z.clientId : g === "st" ? z.secret : g === "pp" ? z.secret && z.clientId : false);
var isRest = (c) => !!(c?.ordering && c?.food);
var emailCheckOn = (env, c) => !!(env.RESEND_API_KEY && env.MAIL_FROM) && !!(isRest(c) ? c?.ordering?.verifyEmail : c?.checkout?.verifyEmail);
var emailKey = (v) => {
  const e = String(v || "").trim().toLowerCase().slice(0, 120);
  return EMAIL_RE.test(e) ? e : "";
};
var pgOn = (c, g) => !!(isRest(c) ? c.ordering?.pay?.[PG[g].key] : c?.payments?.[PG[g].key]?.enabled);
function siteCur(c) {
  if (isBiz(c)) return String(c.shop.currency || "INR").toUpperCase();
  if (isRest(c)) {
    const s = String(c.food.currency || "\u20B9").trim();
    return { "\u20B9": "INR", Rs: "INR", "Rs.": "INR", $: "USD", "\u20AC": "EUR", "\xA3": "GBP" }[s] || (/^[A-Z]{3}$/.test(s) ? s : "");
  }
  return String(c?.settings?.currency || "").toUpperCase();
}
var pgMoney = (cur, minor) => (cur === "INR" ? "\u20B9" : cur + " ") + (minor / 100).toFixed(2).replace(/\.00$/, "");
var PgError = class extends Error {
  constructor(m, keys = false) {
    super(m);
    this.keys = keys;
  }
};
var pgFail = (g, r) => new PgError(r.status === 401 || r.status === 403 ? `${PG[g].name} refused this site's keys. The owner needs to check them.` : `${PG[g].name} couldn't start the payment just now. Please try again, or choose another way to pay.`, r.status === 401 || r.status === 403);
var cfHost = (z) => z.test ? "https://sandbox.cashfree.com" : "https://api.cashfree.com";
var cfHead = (z) => ({ "x-client-id": z.appId, "x-client-secret": z.secret, "x-api-version": "2023-08-01", "Content-Type": "application/json", Accept: "application/json" });
var peHost = (z) => z.test ? "https://api-preprod.phonepe.com/apis/pg-sandbox" : "https://api.phonepe.com/apis/pg";
async function peToken(z) {
  const r = await fetch(z.test ? "https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token" : "https://api.phonepe.com/apis/identity-manager/v1/oauth/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: z.clientId, client_version: String(z.version || "1"), client_secret: z.secret, grant_type: "client_credentials" }).toString() });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j?.access_token) throw pgFail("pe", r.ok ? new Response(null, { status: 401 }) : r);
  return String(j.access_token);
}
var ppHost = (z) => z.test ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com";
async function ppToken(z) {
  const r = await fetch(ppHost(z) + "/v1/oauth2/token", { method: "POST", headers: { Authorization: "Basic " + btoa(z.clientId + ":" + z.secret), "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials" });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j?.access_token) throw pgFail("pp", r.ok ? new Response(null, { status: 401 }) : r);
  return String(j.access_token);
}
async function pgStart(g, z, o) {
  const ok = o.back + "&r=", email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.cust.email) ? o.cust.email : "";
  if (g === "rz") {
    const r = await fetch("https://api.razorpay.com/v1/orders", { method: "POST", headers: { Authorization: "Basic " + btoa(z.keyId + ":" + z.secret), "Content-Type": "application/json" }, body: JSON.stringify({ amount: o.amount, currency: o.cur, receipt: o.no, notes: { order_no: o.no } }) });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j?.id) throw pgFail(g, r);
    return { ref: String(j.id), out: { key: z.keyId, order_id: j.id } };
  }
  if (g === "cf") {
    const phone = o.cust.phone.replace(/\D/g, "").slice(-10);
    if (phone.length < 10) throw new PgError("Cashfree needs a 10-digit mobile number. Add it and try again.");
    const r = await fetch(cfHost(z) + "/pg/orders", { method: "POST", headers: cfHead(z), body: JSON.stringify({ order_id: o.id, order_amount: +(o.amount / 100).toFixed(2), order_currency: o.cur, customer_details: { customer_id: "c" + phone, customer_phone: phone, ...o.cust.name ? { customer_name: o.cust.name.slice(0, 100) } : {}, ...email ? { customer_email: email } : {} }, order_meta: { return_url: ok + "cf:" + o.id }, order_note: "Order " + o.no }) });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j?.payment_session_id) throw pgFail(g, r);
    return { ref: "cf:" + o.id, out: { session: String(j.payment_session_id), mode: z.test ? "sandbox" : "production" } };
  }
  if (g === "pe") {
    const t = await peToken(z);
    const r = await fetch(peHost(z) + "/checkout/v2/pay", { method: "POST", headers: { Authorization: "O-Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify({ merchantOrderId: o.id, amount: o.amount, paymentFlow: { type: "PG_CHECKOUT", message: "Order " + o.no, merchantUrls: { redirectUrl: ok + "pe:" + o.id } } }) });
    const j = await r.json().catch(() => null);
    if (!r.ok || !/^https:\/\//.test(String(j?.redirectUrl || ""))) throw pgFail(g, r);
    return { ref: "pe:" + o.id, out: { go: String(j.redirectUrl) } };
  }
  if (g === "st") {
    const f = new URLSearchParams({ mode: "payment", success_url: o.back, cancel_url: o.back + "&x=1", client_reference_id: o.no, "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": o.cur.toLowerCase(), "line_items[0][price_data][unit_amount]": String(o.amount), "line_items[0][price_data][product_data][name]": `Order ${o.no}, ${o.name}`.slice(0, 200), ...email ? { customer_email: email } : {} });
    const r = await fetch("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers: { Authorization: "Bearer " + z.secret, "Content-Type": "application/x-www-form-urlencoded" }, body: f.toString() });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j?.id || !/^https:\/\//.test(String(j.url || ""))) throw pgFail(g, r);
    return { ref: "st:" + j.id, out: { go: String(j.url) } };
  }
  if (g === "pp") {
    const t = await ppToken(z);
    const r = await fetch(ppHost(z) + "/v2/checkout/orders", { method: "POST", headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify({ intent: "CAPTURE", purchase_units: [{ reference_id: o.no, description: ("Order " + o.no).slice(0, 120), amount: { currency_code: o.cur, value: (o.amount / 100).toFixed(2) } }], payment_source: { paypal: { experience_context: { brand_name: o.name.slice(0, 120), user_action: "PAY_NOW", shipping_preference: "NO_SHIPPING", return_url: o.back, cancel_url: o.back + "&x=1" } } } }) });
    const j = await r.json().catch(() => null), go = String((j?.links || []).find((l) => l && (l.rel === "payer-action" || l.rel === "approve"))?.href || "");
    if (!r.ok || !j?.id || !/^https:\/\//.test(go)) throw pgFail(g, r);
    return { ref: "pp:" + j.id, out: { go } };
  }
  throw new PgError("Unknown way to pay.");
}
async function pgCheck(g, z, id, amount, cur) {
  const near = (v) => Math.abs(Math.round(Number(v)) - amount) <= 1;
  if (g === "cf") {
    const r = await fetch(cfHost(z) + "/pg/orders/" + encodeURIComponent(id), { headers: cfHead(z) }), j = await r.json().catch(() => null);
    if (!r.ok || !j) throw new Error("cf " + r.status);
    return { paid: j.order_status === "PAID" && near(Number(j.order_amount) * 100) && String(j.order_currency || cur) === cur, id: String(j.cf_order_id || id) };
  }
  if (g === "pe") {
    const r = await fetch(peHost(z) + "/checkout/v2/order/" + encodeURIComponent(id) + "/status", { headers: { Authorization: "O-Bearer " + await peToken(z), "Content-Type": "application/json" } }), j = await r.json().catch(() => null);
    if (!r.ok || !j) throw new Error("pe " + r.status);
    return { paid: j.state === "COMPLETED" && near(j.amount), id: String(j.orderId || id) };
  }
  if (g === "st") {
    const r = await fetch("https://api.stripe.com/v1/checkout/sessions/" + encodeURIComponent(id), { headers: { Authorization: "Bearer " + z.secret } }), j = await r.json().catch(() => null);
    if (!r.ok || !j) throw new Error("st " + r.status);
    return { paid: j.payment_status === "paid" && near(j.amount_total) && String(j.currency || "").toUpperCase() === cur, id: String(j.payment_intent || id) };
  }
  if (g === "pp") {
    const t = await ppToken(z), h = { Authorization: "Bearer " + t, "Content-Type": "application/json" };
    let r = await fetch(ppHost(z) + "/v2/checkout/orders/" + encodeURIComponent(id) + "/capture", { method: "POST", headers: h, body: "{}" }), j = await r.json().catch(() => null);
    if (!r.ok) {
      r = await fetch(ppHost(z) + "/v2/checkout/orders/" + encodeURIComponent(id), { headers: h });
      j = await r.json().catch(() => null);
      if (!r.ok || !j) throw new Error("pp " + r.status);
    }
    const cap = j?.purchase_units?.[0]?.payments?.captures?.[0];
    return { paid: j.status === "COMPLETED" && !!cap && cap.status === "COMPLETED" && near(Number(cap.amount?.value) * 100) && String(cap.amount?.currency_code) === cur, id: String(cap?.id || id) };
  }
  return { paid: false, id };
}
var isEvt = (c) => !!(c?.register && typeof c.register === "object" && c?.event && typeof c.event === "object");
var EVT_REG = {
  tickets: { label: "Tickets", tix: true, qty: true },
  delegate: { label: "Delegate registration", tix: true, qty: true },
  rsvp: { label: "RSVP" },
  team: { label: "Team registration", tix: true },
  stall: { label: "Stall booking", tix: true, qty: true },
  entry: { label: "Participant entry", tix: true },
  seat: { label: "Seat reservation", tix: true, qty: true },
  enrol: { label: "Enrolment", tix: true },
  donate: { label: "Donation", amount: true },
  volunteer: { label: "Volunteer sign-up" },
  media: { label: "Press accreditation" }
};
var evtKind = (c) => {
  const k = String(c?.register?.kind || "");
  return EVT_REG[k] ? k : EVT_REG[String(c?.theme?.regKind || "")] ? String(c.theme.regKind) : "tickets";
};
var evtOpen = (c) => {
  const R = c?.register || {};
  if (R.enabled === false) return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(R.closes || ""));
  return !(m && Date.now() > Date.UTC(+m[1], +m[2] - 1, +m[3]) + 36 * 36e5);
};
var evtTickets = (c) => (Array.isArray(c?.register?.tickets) ? c.register.tickets : []).filter((t) => t && String(t.name || "").trim());
function evtBill(c, q) {
  if (!isEvt(c)) return { error: "This site doesn't take registrations." };
  if (!evtOpen(c)) return { error: oneLine(String(c.register.closedText || "Registration is closed.")).slice(0, 200) };
  const kind = evtKind(c), K = EVT_REG[kind], T = evtTickets(c), max = Math.max(1, Math.min(50, Math.floor(+c.register.maxPer || 10)));
  if (K.amount) {
    const a = Math.round((+q?.amount || 0) * 100) / 100;
    if (!(a >= 1) || a > 1e7) return { error: "Enter an amount." };
    return { total: a, count: 1, kind, lines: [{ name: K.label, qty: 1, price: a }] };
  }
  const lines2 = [];
  let total = 0, count2 = 0;
  if (K.tix && T.length) {
    const seen = /* @__PURE__ */ new Set();
    for (const l of Array.isArray(q?.lines) ? q.lines.slice(0, 20) : []) {
      const i = Math.floor(+l?.i), t = T[i], qty = Math.floor(+l?.qty || 0);
      if (!t || seen.has(i) || qty < 1) continue;
      seen.add(i);
      const nm = oneLine(String(t.name)).slice(0, 80);
      if (t.soldOut) return { error: `${nm} is sold out.` };
      if (qty > (K.qty ? max : 1)) return { error: `You can book up to ${K.qty ? max : 1} of ${nm}.` };
      const price = Math.max(0, +t.price || 0);
      lines2.push({ name: nm, qty, price });
      total += price * qty;
      count2 += qty;
    }
    if (!lines2.length || !K.qty && lines2.length > 1) return { error: "Choose an option first." };
  }
  return { total: Math.round(total * 100) / 100, count: count2 || 1, kind, lines: lines2 };
}
async function evtSold(env, site) {
  const out = {};
  const rows = (await env.DB.prepare(`select data from enquiries where site = ? and status != 'cancelled' and instr(data, '"_lines"') > 0 order by id desc limit 5000`).bind(site).all()).results || [];
  for (const r of rows) {
    try {
      for (const l of JSON.parse(JSON.parse(r.data)._lines || "[]")) if (l && l.name) out[String(l.name)] = (out[String(l.name)] || 0) + Math.max(0, Math.floor(+l.qty || 0));
    } catch {
    }
  }
  return out;
}
async function evtLeft(env, site, c) {
  const lim = evtTickets(c).filter((t) => Math.floor(+t.limit || 0) > 0);
  if (!lim.length) return {};
  const sold = await evtSold(env, site), out = {};
  for (const t of lim) {
    const nm = oneLine(String(t.name)).slice(0, 80);
    out[nm] = Math.max(0, Math.floor(+t.limit) - (sold[nm] || 0));
  }
  return out;
}
async function evtFull(env, site, c, bill) {
  const left = await evtLeft(env, site, c);
  for (const l of bill.lines) if (l.name in left && l.qty > left[l.name]) return left[l.name] > 0 ? `Only ${left[l.name]} left of ${l.name}. Choose fewer and try again.` : `${l.name} is sold out.`;
  return "";
}
var evtWhen = (c) => {
  const E2 = c?.event || {};
  return oneLine(String(E2.dateText || [E2.date, E2.time].filter(Boolean).join(", ")));
};
async function regMail(env, site, c, d) {
  if (c?.register?.confirmMail === false) return "";
  env = await siteMail(env, site);
  if (!env.RESEND_API_KEY || !env.MAIL_FROM || !EMAIL_RE.test(d.email || "")) return "";
  const name = siteName(c, site), where = oneLine([c?.event?.venue, c?.event?.city].filter(Boolean).join(", "));
  const lines2 = [`Registration number: ${d.reg_no}`, evtWhen(c) && `When: ${evtWhen(c)}`, where && `Where: ${where}`, d.tickets && `You chose: ${d.tickets}`, d.total && `Total: ${d.total}${d._paid === "yes" ? " (paid)" : d.payment ? ` (${d.payment})` : ""}`].filter(Boolean).join("\n");
  try {
    await sendMail(env, d.email, `Your registration for ${name}: ${d.reg_no}`.slice(0, 150), WRAP(`<h2 style="margin:0 0 12px;font-size:20px">You're registered for ${hesc(name)}</h2>${paras(`Hello ${oneLine(d.name || "")},

${oneLine(String(c?.register?.success || "Your registration is received."))}`)}${paras(lines2)}${paras("Keep this email: the registration number is your reference.", "margin:0;color:#555;font-size:13px")}`), EMAIL_RE.test(String(c?.contact?.email || "")) ? String(c.contact.email) : void 0);
    return "Confirmation emailed.";
  } catch (e) {
    return "Confirmation not emailed: " + String(e?.message || e).slice(0, 200);
  }
}
function picturesOf(html, base) {
  const out = [], seen = /* @__PURE__ */ new Set();
  const add = (raw, alt = "") => {
    const v = raw.replace(/&amp;/g, "&").trim();
    if (!v || /^data:/i.test(v)) return;
    let u;
    try {
      u = new URL(v, base);
    } catch {
      return;
    }
    if (u.protocol !== "https:" || !publicUrl(u.href) || /\.(svg|ico)(\?|$)/i.test(u.pathname) || /(sprite|pixel|spacer|blank|1x1|tracking|favicon)/i.test(u.pathname)) return;
    const key = u.origin + u.pathname;
    if (seen.has(key) || out.length >= 60) return;
    seen.add(key);
    out.push({ url: u.href, alt: alt.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim().slice(0, 120) });
  };
  const attr = (tag, name) => {
    const m = new RegExp("\\s" + name + `\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
    return m ? m[1] ?? m[2] ?? m[3] ?? "" : "";
  };
  const biggest = (srcset) => srcset.split(",").map((x) => x.trim().split(/\s+/)).filter((x) => x[0]).sort((a, b) => (parseFloat(b[1]) || 0) - (parseFloat(a[1]) || 0))[0]?.[0] || "";
  const og = /<meta[^>]+property=["']og:image["'][^>]*>/i.exec(html);
  if (og) add(attr(og[0], "content"), "Share image");
  for (const m of html.matchAll(/<(img|source)\b[^>]*>/gi)) {
    const t = m[0], alt = attr(t, "alt");
    const set = attr(t, "data-srcset") || attr(t, "srcset");
    add(set && biggest(set) || attr(t, "data-src") || attr(t, "data-lazy-src") || attr(t, "data-original") || attr(t, "src"), alt);
  }
  for (const m of html.matchAll(/style\s*=\s*["'][^"']*background(?:-image)?\s*:[^"']*url\(\s*(?:&quot;|["'])?([^"')&]+)/gi)) add(m[1]);
  return out;
}
function pagePics(html, base) {
  const out = [], seen = /* @__PURE__ */ new Set();
  const h = noBlocks(html, "script|style|noscript|template");
  const attr = (tag, name) => {
    const m = new RegExp("\\s" + name + `\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
    return m ? m[1] ?? m[2] ?? m[3] ?? "" : "";
  };
  const txt = (s) => unent(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim().slice(0, 120);
  const biggest = (srcset) => srcset.split(",").map((x) => x.trim().split(/\s+/)).filter((x) => x[0]).sort((a, b) => (parseFloat(b[1]) || 0) - (parseFloat(a[1]) || 0))[0]?.[0] || "";
  const add = (raw, alt, near, kind, w) => {
    const v = raw.replace(/&amp;/g, "&").trim();
    if (!v || /^data:/i.test(v)) return;
    let u;
    try {
      u = new URL(v, base);
    } catch {
      return;
    }
    if (u.protocol !== "https:" || !publicUrl(u.href) || /\.(svg|ico|gif)(\?|$)/i.test(u.pathname) || /(sprite|pixel|spacer|blank|1x1|tracking|favicon)/i.test(u.pathname)) return;
    const key = u.origin + u.pathname;
    if (seen.has(key) || out.length >= 40) return;
    seen.add(key);
    out.push({ url: u.href, alt: txt(alt), near, kind, w });
  };
  const og = /<meta[^>]+property=["']og:image["'][^>]*>/i.exec(html);
  if (og) add(attr(og[0], "content"), "", "", "share", 0);
  const head = /<header\b[\s\S]*?<\/header>/i.exec(h), headAt = head ? [head.index, head.index + head[0].length] : [-1, -1];
  let logo = false;
  for (const m of h.matchAll(/<img\b[^>]*>/gi)) {
    const t = m[0], at = m.index || 0, alt = attr(t, "alt") || attr(t, "title"), set = attr(t, "data-srcset") || attr(t, "srcset");
    const src = set && biggest(set) || attr(t, "data-src") || attr(t, "data-lazy-src") || attr(t, "data-original") || attr(t, "src");
    const aft = h.slice(at + t.length, at + t.length + 600).split(/<img\b/i)[0], bef = h.slice(Math.max(0, at - 700), at).split(/<img\b[^>]*>/i).pop() || "";
    const closes = (s) => (s.match(/<\/(div|li|article|section|figure|td)>/gi) || []).length;
    const cap = /<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i.exec(aft), ha = /<(h[2-6])\b[^>]*>([\s\S]*?)<\/\1>/i.exec(aft), hb = [...bef.matchAll(/<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/gi)].pop();
    const ca = ha ? closes(aft.slice(0, ha.index)) : 9, cb = hb ? closes(bef.slice((hb.index || 0) + hb[0].length)) : 9;
    const near = cap ? txt(cap[1]) : ha && ca <= 1 && ca <= cb ? txt(ha[2]) : hb && cb <= 1 ? txt(hb[2]) : hb && !/^h[1-2]$/i.test(hb[1]) && cb <= 2 ? txt(hb[2]) : "";
    const named = /logo/i.test(alt + " " + attr(t, "class") + " " + attr(t, "id") + " " + src), inHead = at >= headAt[0] && at < headAt[1];
    const kind = !logo && (named || inHead) ? "logo" : "";
    if (kind) logo = true;
    add(src, alt, kind ? "" : near, kind, parseInt(attr(t, "width"), 10) || 0);
  }
  return out;
}
function publicUrl(url) {
  if (!/^https:\/\/[^\s/]+\.[^\s]+$/i.test(url)) return null;
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase();
  return /^(localhost|[\d.]+|\[.*\])$/.test(host) || /\.(local|internal|localhost)$/.test(host) ? null : u;
}
async function lookAt(url) {
  const u = publicUrl(url.trim());
  if (!u) return { error: "Enter the page's public address (https://\u2026)." };
  const get = async (x, accept) => {
    const r = await fetch(x, { headers: { "User-Agent": "Mozilla/5.0 (site-studio reference reader)", Accept: accept }, redirect: "follow" });
    if (!r.ok) throw new Error(String(r.status));
    return (await r.text()).slice(0, 15e5);
  };
  let html = "";
  try {
    html = await get(u.href, "text/html");
  } catch (e) {
    return { error: /^\d+$/.test(String(e?.message)) ? `That page answered ${e.message}.` : "Couldn't open that address." };
  }
  let css = "";
  for (const link of sheetLinks(html, u.href).slice(0, 5)) {
    if (!publicUrl(link) || css.length > 25e5) continue;
    try {
      css += "\n" + await get(link, "text/css");
    } catch {
    }
  }
  return { digest: digestPage(html, css) };
}
async function writeSite(env, q) {
  const brand = String(q.brand || "").trim().slice(0, 80), notes = String(q.notes || "").slice(0, 1500), kind = String(q.kind || "business");
  if (!brand) return { error: "Enter your brand name." };
  let src = String(q.text || "").slice(0, 2e4);
  if (!src.trim()) {
    const url = String(q.url || "").trim();
    if (!/^https:\/\/[^\s/]+\.[^\s]+$/i.test(url)) return { error: "Enter the site's address (https://\u2026)." };
    const host = new URL(url).hostname.toLowerCase();
    if (/^(localhost|[\d.]+|\[.*\])$/.test(host) || /\.(local|internal|localhost)$/.test(host)) return { error: "Use the site's public address." };
    let r;
    try {
      r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (site-studio reference reader)", Accept: "text/html" }, redirect: "follow" });
    } catch {
      return { error: "Couldn't open that address." };
    }
    if (!r.ok) return { error: `That site answered ${r.status}.` };
    const html = (await r.text()).slice(0, 3e6);
    src = outlineOf(html);
  }
  if (words(src).length < 40) return { error: "That page has almost no text to read (it may build its text with JavaScript). Paste the page's text into the box instead.", thin: true };
  const sys = `You write website copy for small businesses. You are given a REFERENCE website's outline only to understand what kind of business it is and which topics a site like it covers. Write completely NEW, original copy for a different business named "${brand}". Rules: never reuse the reference's sentences, phrases, slogans or distinctive wording; never mention the reference business, its name, people, clients, prices, numbers, years, awards or locations; do not invent facts (no years, statistics, client names, awards, certifications, prices or testimonials); keep claims general and honest; use the name ${brand} naturally; plain, warm, professional English; short sentences. Site type: ${kind}. Return ONLY a JSON object with these keys: ${BRIEF_KEYS}. Every value is a string or an array as described; use "" when a key doesn't fit.`;
  const user = `${notes ? "About " + brand + " (from the owner, use this): " + notes + "\n\n" : ""}REFERENCE OUTLINE (for topics only, do not copy):
${src.slice(0, 7e3)}`;
  const model = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
  const ask2 = async (messages) => {
    const r = await env.AI.run(model, { messages, max_tokens: 3e3, temperature: 0.8, response_format: { type: "json_object" } });
    const t = typeof r?.response === "string" ? r.response : JSON.stringify(r?.response ?? r);
    try {
      return JSON.parse(t);
    } catch {
      const m = /\{[\s\S]*\}/.exec(t);
      if (m) return JSON.parse(m[0]);
      throw new Error("The writer returned something unreadable. Try again.");
    }
  };
  let brief;
  try {
    brief = await ask2([{ role: "system", content: sys }, { role: "user", content: user }]);
  } catch (e) {
    return { error: /neuron|quota|limit|429/i.test(String(e?.message || e)) ? "Today's free AI allowance is used up. Try again tomorrow." : "Couldn't write the text: " + (e?.message || e) };
  }
  let flagged = copiedBits(brief, src);
  if (flagged.length) {
    try {
      const again = await ask2([
        { role: "system", content: sys },
        { role: "user", content: user },
        { role: "assistant", content: JSON.stringify(brief) },
        { role: "user", content: `These fields reuse wording from the reference: ${flagged.join(", ")}. Rewrite them in completely different words (keep the rest). Return the whole JSON again.` }
      ]);
      if (again && typeof again === "object") {
        brief = again;
        flagged = copiedBits(brief, src);
      }
    } catch {
    }
  }
  return { brief, flagged, words: words(src).length };
}
var DQ_KINDS = ["portfolio", "store", "business", "restaurant", "events"];
var DQ_LABEL = { portfolio: "Personal website", store: "Online shop", business: "Business website", restaurant: "Restaurant or caf\xE9", events: "Event website" };
var studioId = (x) => /^[a-z0-9][a-z0-9-]{0,59}$/.test(x) ? x : "";
async function studioOwnsSite(env, email, site) {
  const rows = (await env.DB.prepare("select scope, role from members where email = ? and scope like 'studio:%'").bind(email).all().catch(() => ({ results: [] }))).results || [];
  for (const r of rows) {
    if (!isAdminRole(String(r.role))) continue;
    const idx = await studioIndex(env, String(r.scope).slice(7)).catch(() => null);
    if ((idx?.projects || []).some((x) => x?.host?.cf?.site === site || x?.id === site)) return true;
  }
  return false;
}
async function studioAdminOf(env, email, site) {
  const rows = (await env.DB.prepare("select scope, role from members where email = ? and scope like 'studio:%'").bind(email).all().catch(() => ({ results: [] }))).results || [];
  for (const r of rows) {
    if (!isAdminRole(String(r.role))) continue;
    const id = String(r.scope).slice(7), idx = await studioIndex(env, id).catch(() => null);
    if ((idx?.projects || []).some((x) => x?.host?.cf?.site === site || x?.id === site)) return id;
  }
  return "";
}
async function studioAccess(env, scope) {
  if (!scope.startsWith("site:")) return /* @__PURE__ */ new Set();
  try {
    return new Set(((await env.DB.prepare("select email from studio_access where scope = ?").bind(scope).all()).results || []).map((r) => String(r.email)));
  } catch {
    return /* @__PURE__ */ new Set();
  }
}
async function markStudioAccess(env, scope, emails) {
  for (const e of emails) await env.DB.prepare("insert into studio_access (scope, email) select ?1, ?2 where exists (select 1 from members where scope = ?1 and email = ?2) on conflict (scope, email) do nothing").bind(scope, e).run().catch(() => {
  });
}
async function hiddenFrom(env, scope, email) {
  if (!scope.startsWith("site:")) return { hide: /* @__PURE__ */ new Set(), all: /* @__PURE__ */ new Set() };
  let all = await studioAccess(env, scope);
  if (!all.has(email)) {
    const sid = await studioAdminOf(env, email, scope.slice(5)).catch(() => "");
    if (sid) {
      await markStudioAccess(env, scope, await studioOwners(env, sid));
      all = await studioAccess(env, scope);
    }
  }
  return { hide: all.has(email) ? /* @__PURE__ */ new Set() : all, all };
}
async function studioIndex(env, id) {
  const f = await readFile(env, "studio:" + id, "studio.json");
  if (!f) return null;
  try {
    return JSON.parse(new TextDecoder().decode(f.bytes));
  } catch {
    return null;
  }
}
async function dqRate(env, key, max, secs) {
  await ensure(env);
  const now = Date.now();
  const r = await env.DB.prepare("select n, exp from dq_rate where k = ?").bind(key).first();
  if (!r || r.exp < now) {
    await env.DB.prepare("insert or replace into dq_rate (k, n, exp) values (?, 1, ?)").bind(key, now + secs * 1e3).run();
    return true;
  }
  if (r.n >= max) return false;
  await env.DB.prepare("update dq_rate set n = n + 1 where k = ?").bind(key).run();
  return true;
}
var clip = (x, n) => String(x ?? "").replace(/\u0000/g, "").trim().slice(0, n);
function dqStrings(o, keys, len) {
  const out = {};
  for (const [k, v] of Object.entries(o && typeof o === "object" ? o : {}).slice(0, keys)) if (/^[a-z]{1,20}$/.test(k) && typeof v === "string") out[k] = v.slice(0, len);
  return out;
}
function dqCopy(c) {
  const out = {};
  if (!c || typeof c !== "object") return out;
  for (const k of ["tagline", "hero_text", "about_text", "services_text", "work_text", "cta_text"]) if (typeof c[k] === "string" && c[k].trim()) out[k] = c[k].trim().slice(0, 900);
  if (Array.isArray(c.items)) out.items = c.items.slice(0, 12).filter((i) => i && typeof i.name === "string").map((i) => ({ name: clip(i.name, 120), text: clip(i.text, 260) }));
  if (Array.isArray(c.faq)) out.faq = c.faq.slice(0, 6).filter((i) => i && typeof i.q === "string" && typeof i.a === "string").map((i) => ({ q: clip(i.q, 160), a: clip(i.a, 420) }));
  return out;
}
var b64Of = (bytes) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
};
async function dqDesignPub(d) {
  const out = { on: d?.on !== false };
  if (!d || typeof d !== "object") return out;
  const HEX2 = /^#[0-9a-f]{6}$/i, KEY = /^[A-Za-z]{1,20}$/;
  if (typeof d.pick === "boolean") out.pick = d.pick;
  if (d.dna && typeof d.dna === "object") {
    const a = {}, al = d.dna.allow && typeof d.dna.allow === "object" ? d.dna.allow : {};
    for (const k of ["head", "cards", "flow", "pics", "rhythm", "edge", "mark"]) if (Array.isArray(al[k])) {
      const l = al[k].filter((v) => typeof v === "string" && /^[a-z]{2,12}$/.test(v)).slice(0, 8);
      if (l.length) a[k] = l;
    }
    out.dna = { on: d.dna.on !== false, unique: d.dna.unique !== false, ...Object.keys(a).length ? { allow: a } : {} };
  }
  if (typeof d.domain === "string" && /^(?=.{4,100}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(d.domain.trim().toLowerCase())) out.domain = d.domain.trim().toLowerCase();
  if (d.gallery && typeof d.gallery === "object") {
    const g = d.gallery, o = {}, tx2 = (v, n) => typeof v === "string" ? v.replace(/[<>]/g, "").trim().slice(0, n) : "";
    if (typeof g.domain === "string" && /^(?=.{4,100}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(g.domain.trim().toLowerCase())) o.domain = g.domain.trim().toLowerCase();
    if (tx2(g.link, 24)) o.link = tx2(g.link, 24);
    if (g.count === "total" || g.count === "off") o.count = g.count;
    if (Array.isArray(g.types)) {
      const l = ["business", "restaurant", "portfolio", "store", "events"].filter((k) => g.types.includes(k));
      if (l.length && l.length < 4) o.types = l;
    }
    if (g.tags === false) o.tags = false;
    if (tx2(g.title, 80)) o.title = tx2(g.title, 80);
    if (tx2(g.intro, 400)) o.intro = tx2(g.intro, 400);
    if (Array.isArray(g.reserved)) {
      const l = [...new Set(g.reserved.filter((v) => typeof v === "string" && /^[\w-]{1,60}$/.test(v)))].slice(0, 3e3);
      if (l.length) o.reserved = l;
    }
    if (Object.keys(o).length) out.gallery = o;
  }
  if (d.themes && typeof d.themes === "object") {
    const th = {};
    for (const kind of ["business", "restaurant", "portfolio", "store", "events"]) if (Array.isArray(d.themes[kind])) th[kind] = d.themes[kind].filter((v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(v)).slice(0, 400);
    out.themes = th;
  }
  if (d.images && typeof d.images === "object") {
    const im = {};
    if (d.images.on === true) im.on = true;
    if (["photo", "illustration", "3d", "flat"].includes(d.images.style)) im.style = d.images.style;
    if (d.images.source === "engine" || d.images.source === "unsplash") im.source = d.images.source;
    if (Object.keys(im).length) out.images = im;
  }
  if (d.help === false) out.help = false;
  if (d.phoneNotice === false) out.phoneNotice = false;
  if (d.track && typeof d.track === "object" && d.track.off === true) out.track = { off: true, ...typeof d.track.text === "string" && d.track.text.trim() ? { text: d.track.text.replace(/[<>]/g, "").trim().slice(0, 400) } : {}, ...maintEmails(d.track.allow).length ? { allowH: await Promise.all(maintEmails(d.track.allow).map(maintHash)) } : {} };
  if (d.refs && typeof d.refs === "object") {
    const o = {};
    for (const k of ["business", "restaurant", "portfolio", "store", "events"]) {
      const r = d.refs[k];
      if (!r || typeof r !== "object") continue;
      const c = {};
      for (const e of ["txt", "xlsx", "docx"]) if (typeof r[e] === "string" && r[e].trim()) c[e] = r[e].replace(/[<>"\\/]/g, "").trim().slice(0, 100);
      if (typeof r.note === "string" && r.note.trim()) c.note = r.note.replace(/[<>]/g, "").trim().slice(0, 300);
      if (Number.isFinite(+r.v) && +r.v > 0) c.v = Math.round(+r.v);
      if (Object.keys(c).length) o[k] = c;
    }
    if (Object.keys(o).length) out.refs = o;
  }
  if (d.kinds && typeof d.kinds === "object") {
    const ks = {};
    for (const k of ["business", "restaurant", "portfolio", "store", "events"]) {
      const r = d.kinds[k];
      if (!r || typeof r !== "object" || r.off !== true) continue;
      const t = typeof r.text === "string" ? r.text.replace(/[<>]/g, "").trim().slice(0, 80) : "";
      ks[k] = { off: true, ...t ? { text: t } : {} };
    }
    if (Object.keys(ks).length) out.kinds = ks;
  }
  if (d.notice && typeof d.notice === "object") {
    const n = {};
    if (d.notice.on === false) n.on = false;
    const t = typeof d.notice.text === "string" ? d.notice.text.replace(/[<>]/g, "").trim().slice(0, 400) : "";
    if (t) n.text = t;
    if (Object.keys(n).length) out.notice = n;
  }
  if (d.chat && typeof d.chat === "object") {
    const c = {}, hex4 = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : "";
    for (const k of ["you", "bot", "page"]) if (hex4(d.chat[k])) c[k] = hex4(d.chat[k]);
    const im = d.chat.image;
    if (typeof im === "string" && im.length <= 1e5 && /^(data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+|https:\/\/[^\s<>"']{3,400})$/.test(im)) c.image = im;
    if (Number.isFinite(+d.chat.dim) && +d.chat.dim > 0) c.dim = Math.min(80, Math.round(+d.chat.dim));
    if (Object.keys(c).length) out.chat = c;
  }
  if (d.carousel && typeof d.carousel === "object") {
    const c = {};
    for (const kind of ["business", "restaurant", "portfolio", "store", "events"]) if (d.carousel[kind] === "custom") c[kind] = "custom";
    if (Object.keys(c).length) out.carousel = c;
  }
  Object.assign(out, cleanDiyLook(d));
  if (d.questions && typeof d.questions === "object") {
    const q = {}, tx2 = (v, n) => typeof v === "string" ? v.replace(/[<>]/g, "").trim().slice(0, n) : "";
    for (const g of ["basics", "business", "restaurant", "portfolio", "store", "events"]) {
      const src = d.questions[g];
      if (!src || typeof src !== "object") continue;
      const rules = {};
      for (const id of Object.keys(src).slice(0, 80)) {
        if (!/^[a-z]{1,20}$/.test(id)) continue;
        const r = src[id] || {}, o = {};
        if (r.h === true) o.h = true;
        if (tx2(r.t, 300)) o.t = tx2(r.t, 300);
        if (tx2(r.p, 300)) o.p = tx2(r.p, 300);
        if (Object.keys(o).length) rules[id] = o;
      }
      if (Object.keys(rules).length) q[g] = rules;
    }
    if (Object.keys(q).length) out.questions = q;
  }
  if (d.look && typeof d.look === "object") {
    const look = {};
    for (const kind of ["business", "restaurant", "portfolio", "store", "events"]) {
      const src = d.look[kind];
      if (!src || typeof src !== "object") continue;
      const rules = {};
      for (const key of Object.keys(src).slice(0, 30)) {
        const r = src[key];
        if (!KEY.test(key) || !r || typeof r !== "object") continue;
        const o = {};
        if (typeof r.d === "string") o.d = clip(r.d, 30);
        if (Array.isArray(r.a)) o.a = r.a.filter((v) => typeof v === "string").slice(0, 60).map((v) => clip(v, 30));
        if (r.h === true) o.h = true;
        rules[key] = o;
      }
      look[kind] = rules;
    }
    out.look = look;
  }
  const size = () => JSON.stringify(out).length, MAX = 6e5;
  for (const drop of [() => {
    if (out.bg?.slides) delete out.bg.slides;
  }, () => {
    if (out.bg?.image) delete out.bg.image;
  }, () => {
    if (out.chat?.image) delete out.chat.image;
  }, () => {
    if (out.ui?.logo) delete out.ui.logo;
  }]) {
    if (size() <= MAX) break;
    drop();
  }
  return size() > MAX ? { on: out.on } : out;
}
async function dqBrand(env, id) {
  const idx = await studioIndex(env, id);
  if (!idx) return null;
  const b = idx.brand && typeof idx.brand.name === "string" ? idx.brand : { name: "Picaffectz Studio" };
  let logo = "";
  if (typeof b.logo === "string" && pathOk(b.logo)) {
    const f = await readFile(env, "studio:" + id, b.logo);
    if (f && f.bytes.length <= 15e4) logo = `data:${f.type || "image/png"};base64,${b64Of(f.bytes)}`;
  }
  return { name: clip(b.name, 80), logo, v: +b.v || 0, tint: /^#[0-9a-f]{6}$/i.test(b.tint || "") ? b.tint : "", mode: b.mode === "light" ? "light" : "dark", anim: clip(b.anim, 20), layout: clip(b.layout, 20), design: await dqDesignPub(idx?.prefs?.design) };
}
async function dqOtp(env, id, req, send) {
  await ensure(env);
  if (!await env.DB.prepare("select 1 from members where scope = ? limit 1").bind("studio:" + id).first()) return err(404, "Not found.");
  let b;
  try {
    b = JSON.parse((await req.text()).slice(0, 2e3) || "{}");
  } catch {
    return err(400, "Couldn't read the request.");
  }
  const em = emailKey(b.email);
  if (!em) return err(400, "Enter a valid email address.");
  const k = "dq:" + id + ":" + em, now = Date.now();
  if (send) {
    const ip = req.headers.get("cf-connecting-ip") || "x";
    if (!await dqRate(env, "dqotp:" + id, 60, 3600) || !await dqRate(env, "dqotpip:" + ip, 8, 3600)) return err(429, "Too many codes were asked for. Please try again later.");
    const prev = await env.DB.prepare("select sent from otps where k = ?").bind(k).first();
    if (prev && now - prev.sent < 45e3) return err(429, "A code was just sent. Wait a minute before asking for another.");
    const code = String(1e5 + crypto.getRandomValues(new Uint32Array(1))[0] % 9e5);
    await env.DB.prepare("insert into otps (k, hash, expires, tries, sent) values (?, ?, ?, 0, ?) on conflict (k) do update set hash = excluded.hash, expires = excluded.expires, tries = 0, sent = excluded.sent").bind(k, b64u(await hmac(env.SECRET, k + ":" + code)), now + 10 * 6e4, now).run();
    const name = oneLine(String((await studioIndex(env, id))?.brand?.name || "")).slice(0, 60) || "Picaffectz";
    const M = studioMail(await studioMails(env, id), "diyCode", { studio: name, email: em, code }, { code: codeBlock(code) }, { subject: `${code} is your code for ${name}`, html: `<p>Your code to confirm this email address for ${hesc(name)}:</p><p style="font-size:28px;font-weight:700;letter-spacing:4px">${code}</p><p>It works for 10 minutes. If you didn't ask for it, ignore this email.</p>` });
    try {
      await sendMail(env, em, M.subject, M.html, void 0, M.from);
    } catch {
      const exp2 = now + 8 * 36e5;
      return json({ ok: false, skip: exp2 + "." + b64u(await hmac(env.SECRET, "dqskip:" + id + ":" + em + ":" + exp2)) });
    }
    return json({ ok: true });
  }
  const c = await env.DB.prepare("select hash, expires, tries from otps where k = ?").bind(k).first();
  if (!c || c.expires < now) return err(403, "The code has expired. Ask for a new one.");
  if (c.tries >= 5) return err(429, "Too many tries. Ask for a new code.");
  if (c.hash !== b64u(await hmac(env.SECRET, k + ":" + String(b.code || "").trim()))) {
    await env.DB.prepare("update otps set tries = tries + 1 where k = ?").bind(k).run();
    return err(403, "That code isn't right.");
  }
  await env.DB.prepare("update otps set expires = 0 where k = ?").bind(k).run();
  const exp = now + 8 * 36e5;
  return json({ ok: true, token: exp + "." + b64u(await hmac(env.SECRET, "dqotp:" + id + ":" + em + ":" + exp)) });
}
async function dqPass(env, id, email, otp, skip) {
  const em = emailKey(email), [oexp, osig] = String(otp || "").split("."), [sexp, ssig] = String(skip || "").split(".");
  if (!em) return "";
  if (+oexp > Date.now() && osig === b64u(await hmac(env.SECRET, "dqotp:" + id + ":" + em + ":" + oexp))) return "otp";
  if (+sexp > Date.now() && ssig === b64u(await hmac(env.SECRET, "dqskip:" + id + ":" + em + ":" + sexp))) return "skip";
  return "";
}
async function dqDraft(env, id, req) {
  await ensure(env);
  const raw = await req.text();
  if (raw.length > 4e5) return err(413, "That is too big.");
  let q;
  try {
    q = JSON.parse(raw || "{}");
  } catch {
    return err(400, "Couldn't read the request.");
  }
  if (!await env.DB.prepare("select 1 from members where scope = ? limit 1").bind("studio:" + id).first()) return err(404, "Not found.");
  const ip = req.headers.get("cf-connecting-ip") || "x";
  if (!await dqRate(env, "dqdr:" + id, 1500, 3600) || !await dqRate(env, "dqdrip:" + ip, 300, 3600)) return err(429, "Too many requests just now.");
  const email = clip(q.email, 120);
  if (!EMAIL_RE.test(email)) return err(400, "Confirm your email first.");
  if (!await dqPass(env, id, email, q.otp, q.skip)) return err(403, "Please confirm your email address with the code we send you.");
  const did = String(q.id || "").replace(/[^a-z0-9_-]/gi, "").slice(0, 40);
  if (!did) return err(400, "Which design?");
  const answers = dqStrings(q.answers, 110, 3e3), copy = dqCopy(q.copy);
  if (typeof q.answers?.doctext === "string" && q.answers.doctext.trim()) answers.doctext = q.answers.doctext.slice(0, 12e3);
  if (typeof q.answers?.docsec === "string" && q.answers.docsec.length <= 9e3) {
    try {
      if (JSON.parse(q.answers.docsec)) answers.docsec = q.answers.docsec;
    } catch {
    }
  }
  if (answers.doclink && !/^https?:\/\//i.test(answers.doclink)) delete answers.doclink;
  const logo = typeof q.logo === "string" && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(q.logo) && q.logo.length <= 6e4 ? q.logo : "";
  const kind = DQ_KINDS.includes(q.kind) ? q.kind : "", now = (/* @__PURE__ */ new Date()).toISOString();
  if (await env.DB.prepare("select 1 from design_queries where studio = ? and json_extract(answers, '$.draftid') = ? limit 1").bind(id, did).first()) return json({ ok: true, sent: true });
  await env.DB.prepare("insert into design_drafts (studio, id, email, name, kind, theme_id, theme_name, summary, answers, copy, logo, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) on conflict (studio, id) do update set email = excluded.email, name = excluded.name, kind = excluded.kind, theme_id = excluded.theme_id, theme_name = excluded.theme_name, summary = excluded.summary, answers = excluded.answers, copy = excluded.copy, logo = excluded.logo, updated_at = excluded.updated_at where design_drafts.email = excluded.email").bind(id, did, email, clip(q.name, 120), kind, clip(q.themeId, 60), clip(q.themeName, 80), clip(q.summary, 300), JSON.stringify(answers), JSON.stringify(copy), logo, now, now).run();
  await env.DB.prepare("delete from design_drafts where studio = ? and updated_at < ?").bind(id, new Date(Date.now() - 90 * 864e5).toISOString()).run().catch(() => {
  });
  return json({ ok: true });
}
var diyCode = (n) => "DIY_" + String(n).padStart(4, "0");
var diyKey = async (env, id, num3, email) => b64u(await hmac(env.SECRET, "dqtr:" + id + ":" + num3 + ":" + email.toLowerCase())).slice(0, 24);
async function diyNumber(env, id, qid, email, name, kind, at) {
  const r = await env.DB.prepare("insert into diy_track (studio, num, qid, email, name, kind, created_at, updated_at) select ?, coalesce(max(num), 0) + 1, ?, ?, ?, ?, ?, ? from diy_track where studio = ? returning num").bind(id, qid, email.toLowerCase(), name, kind, at, at, id).first();
  return +r?.num || 0;
}
async function diyBackfill(env, id) {
  const rows = (await env.DB.prepare("select id, email, name, kind, created_at from design_queries q where studio = ? and not exists (select 1 from diy_track t where t.studio = q.studio and t.qid = q.id) order by id limit 500").bind(id).all()).results || [];
  for (const r of rows) await diyNumber(env, id, r.id, String(r.email || ""), String(r.name || ""), String(r.kind || ""), String(r.created_at || (/* @__PURE__ */ new Date()).toISOString()));
}
var diyData = (r) => {
  try {
    const d = JSON.parse(r?.data || "{}");
    return d && typeof d === "object" ? d : {};
  } catch {
    return {};
  }
};
async function diySet(env, id, num3, patch) {
  const r = await env.DB.prepare("select data from diy_track where studio = ? and num = ?").bind(id, num3).first();
  if (!r) return null;
  const d = { ...diyData(r), ...patch };
  for (const k of Object.keys(d)) if (d[k] === null) delete d[k];
  await env.DB.prepare("update diy_track set data = ?, updated_at = ? where studio = ? and num = ?").bind(JSON.stringify(d), (/* @__PURE__ */ new Date()).toISOString(), id, num3).run();
  if (["site", "plan", "paidAt", "approvedAt", "declinedAt", "service", "account", "url", "auto"].some((k) => k in patch)) await diyGrant(env, d).catch(() => {
  });
  if (("site" in patch || "service" in patch || "account" in patch) && d.site && d.service) {
    const acct = String(d.account || env.CF_ACCOUNT || ""), S2 = "site:" + String(d.site), key = acct === env.CF_ACCOUNT ? String(d.service) : `${acct}/${d.service}@${S2}`;
    await env.DB.prepare("insert or ignore into workers (worker, scope) values (?, ?)").bind(key, S2).run().catch(() => {
    });
  }
  return d;
}
async function diyGrant(env, d) {
  const site = String(d.site || ""), db = String(d.auto?.ownDb || ""), acct = String(d.account || "");
  const allowed = !d.declinedAt && (d.plan === "self" && !!d.paidAt || !!d.approvedAt);
  if (!site) return { ok: false, msg: "Not linked to its website yet: publish it to Cloudflare, or open this once it's online." };
  if (!allowed) return { ok: false, msg: d.declinedAt ? "Closed (declined)." : "Not yet: it opens with a paid Self edit plan, or when you switch Approved on." };
  if (!db) return { ok: true, msg: "Ready (the website's data is in the Studio's database)." };
  if (!acct) return { ok: false, msg: "Its Cloudflare account isn't recorded on the order. Publish it once from the Studio." };
  const token = otherToken(env, acct) || (acct === env.CF_ACCOUNT ? env.CF_TOKEN || "" : "");
  if (!token) return { ok: false, msg: "No Cloudflare key is kept for its account (Settings \u2192 Hostings)." };
  const val = JSON.stringify({ ok: true, num: +d.num || 0, service: String(d.service || ""), account: acct, url: String(d.url || "") });
  const q = "insert into settings (scope, name, value, updated_at) values (?, 'diy', ?, ?) on conflict (scope, name) do update set value = json_set(excluded.value, '$.domain', json(json_extract(settings.value, '$.domain'))), updated_at = excluded.updated_at";
  const w = await fetch(`https://api.cloudflare.com/client/v4/accounts/${acct}/d1/database/${db}/query`, { method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: JSON.stringify({ sql: q, params: ["site:" + site, val, (/* @__PURE__ */ new Date()).toISOString()] }) }).then((x) => x.json()).catch((e) => ({ errors: [{ message: String(e?.message || e) }] }));
  if (!w?.success) return { ok: false, msg: "Couldn't write to the website's own database: " + String(w?.errors?.[0]?.message || "no answer") };
  if (acct !== env.CF_ACCOUNT) {
    const sec = "CFX_" + acct.replace(/-/g, "_"), base = `https://api.cloudflare.com/client/v4/accounts/${acct}/workers/scripts/${CFDB_WORKER_NAME}/secrets`, H = { Authorization: "Bearer " + token };
    const have = await fetch(base, { headers: H }).then((x) => x.json()).catch(() => null);
    if (!have?.success) return { ok: false, msg: "Couldn't reach its account's database Worker: " + String(have?.errors?.[0]?.message || "no answer") };
    if (!(have.result || []).some((x) => x?.name === sec)) {
      const n = (() => {
        try {
          return String(JSON.parse(env[sec] || "null")?.n || "");
        } catch {
          return "";
        }
      })();
      const put = await fetch(base, { method: "PUT", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify({ name: sec, text: JSON.stringify({ t: token, n }), type: "secret_text" }) }).then((x) => x.json()).catch(() => null);
      if (!put?.success) return { ok: false, msg: "Couldn't give its account's database Worker the Cloudflare key: " + String(put?.errors?.[0]?.message || "no answer") };
    }
  }
  const api = String(d.auto?.api || "");
  if (/^https:\/\//.test(api)) {
    const v = +(await fetch(api.replace(/\/?$/, "/") + "?t=" + Date.now()).then((x) => x.json()).catch(() => null))?.v || 0;
    if (v < 185) return { ok: false, msg: v ? `Its database Worker (${api.replace(/^https:\/\//, "")}) is on version ${v}; it needs ${CFDB_VERSION}. Run Settings \u2192 Updates \u2192 Update everything.` : `Its database Worker (${api.replace(/^https:\/\//, "")}) didn't answer.` };
  }
  return { ok: true, msg: "Ready." };
}
var diyLink = (origin, num3, k) => `${origin.replace(/\/+$/, "")}/#/design?track=${String(num3).padStart(4, "0")}&k=${k}`;
var httpsOrigin = (req) => {
  const o = req.headers.get("origin") || "";
  return /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(o) ? o : "";
};
async function diyAlive(env, id, t, idx) {
  const d = diyData(t);
  if (d.declinedAt) return false;
  if (d.project) {
    const has = (x) => !!x && Array.isArray(x.projects) && x.projects.some((p) => p && p.id === d.project);
    if (!idx || has(idx)) return true;
    const spaces = (await env.DB.prepare("select path from files where scope = ? and path like 'users/%/studio.json'").bind("studio:" + id).all().catch(() => ({ results: [] }))).results || [];
    for (const r of spaces) {
      const f = await readFile(env, "studio:" + id, String(r.path)).catch(() => null);
      if (!f) continue;
      try {
        if (has(JSON.parse(new TextDecoder().decode(f.bytes)))) return true;
      } catch {
      }
    }
    return false;
  }
  if (!t.qid) return false;
  return !!await env.DB.prepare("select 1 from design_queries where studio = ? and id = ?").bind(id, t.qid).first().catch(() => ({ 1: 1 }));
}
async function diyTrack(env, id, req) {
  await ensure(env);
  const ip = req.headers.get("cf-connecting-ip") || "x";
  const fails = await env.DB.prepare("select n, exp from dq_rate where k = ?").bind("dqtf:" + ip).first().catch(() => null);
  if (fails && fails.exp > Date.now() && fails.n >= 20) return err(429, "Too many wrong tries just now. Please wait a little and try again.");
  const q = await req.json().catch(() => ({})), num3 = Math.floor(+String(q.num ?? "").replace(/^DIY_?/i, "")) || 0;
  if (!num3) return err(400, "Enter your DIY number.");
  const t = await env.DB.prepare("select * from diy_track where studio = ? and num = ?").bind(id, num3).first();
  const email = emailKey(q.email), k = String(q.k || "");
  const ok = !!t && (email ? email === String(t.email).toLowerCase() : !!k && k === await diyKey(env, id, num3, String(t.email)));
  if (!ok) await dqRate(env, "dqtf:" + ip, 1e9, 3600);
  if (!ok) return err(404, "We couldn't find that. Check the number and the email you used.");
  const idx0 = await studioIndex(env, id).catch(() => null);
  {
    const dd = diyData(t), gone = dd.declinedAt || (!await diyAlive(env, id, t, idx0) ? String(t.updated_at || t.created_at || (/* @__PURE__ */ new Date()).toISOString()) : "");
    if (gone) {
      if (email) return err(404, "We couldn't find that. Check the number and the email you used.");
      let next = null;
      {
        const rest = [];
        for (const o2 of (await env.DB.prepare("select num, qid, email, data, created_at, updated_at from diy_track where studio = ? and lower(email) = ? and num <> ? order by num").bind(id, String(t.email).toLowerCase(), num3).all().catch(() => ({ results: [] }))).results || []) if (await diyAlive(env, id, o2, idx0)) rest.push(o2);
        const o = rest.find((x) => +x.num > num3) || rest[0];
        if (o) next = { num: +o.num, code: diyCode(+o.num), k: await diyKey(env, id, +o.num, String(o.email)) };
      }
      return json({ num: num3, code: diyCode(num3), k, declined: gone, ...next ? { next } : {}, studio: oneLine(String((await studioMails(env, id).catch(() => null))?.name || "")) || null });
    }
  }
  const d = await diyExpire(env, id, num3, diyData(t)), sub = t.qid ? await env.DB.prepare("select answers, copy, logo, note from design_queries where studio = ? and id = ?").bind(id, t.qid).first() : null;
  const pics = {};
  if (sub) for (const x of (await env.DB.prepare("select slot, data from design_pics where studio = ? and ref = ? order by slot, idx").bind(id, t.qid).all().catch(() => ({ results: [] }))).results || []) (pics[x.slot] ||= []).push(x.data);
  const E2 = await studioMails(env, id).catch(() => null), idx = await studioIndex(env, id).catch(() => null);
  const own = await diyPrices(env, id);
  const gws = [];
  for (const g of Object.keys(PG)) if (pgReady(g, await getOwnSetting(env, "studio:" + id, g).catch(() => null))) gws.push(g);
  if (d.deployedAt && !d.declinedAt && workersDevHost(d.url) && await subZone(env, id) && !await env.DB.prepare("select 1 from subdomains where studio = ? and num = ?").bind(id, num3).first().catch(() => null) && await subEnsure(env, id, num3).catch(() => "") && d.auto?.subNote) await diySet(env, id, num3, { auto: { ...d.auto, subNote: "" } }).catch(() => null);
  const pretty = d.deployedAt ? await subUrl(env, id, num3, "").catch(() => "") : "", shownUrl = d.deployedAt ? await diyAddr(env, id, num3, d).catch(() => "") : "";
  const orders = [];
  for (const o of (await env.DB.prepare("select num, qid, name, kind, created_at, email, data from diy_track where studio = ? and lower(email) = ? order by num").bind(id, String(t.email).toLowerCase()).all().catch(() => ({ results: [] }))).results || []) {
    if (+o.num !== num3 && !await diyAlive(env, id, o, idx0)) continue;
    orders.push({ num: +o.num, code: diyCode(+o.num), name: String(o.name || ""), kind: String(o.kind || ""), at: o.created_at, k: await diyKey(env, id, +o.num, String(o.email)) });
  }
  return json({
    ...orders.length > 1 ? { orders } : {},
    code: diyCode(num3),
    num: num3,
    name: t.name,
    kind: t.kind,
    at: t.created_at,
    k: await diyKey(env, id, num3, String(t.email)),
    studio: oneLine(String(E2?.name || idx?.brand?.name || "")),
    confirmed: d.confirmedAt || null,
    deployed: d.deployedAt || null,
    approved: d.approvedAt && !(d.upgradedAt && String(d.approvedAt) <= String(d.upgradedAt)) ? d.approvedAt : null,
    url: d.deployedAt && /^https:\/\//.test(String(d.url || "")) ? shownUrl || pretty || d.url : null,
    prices: { self: diyPrice("self", t.kind, own), studio: diyPrice("studio", t.kind, own) },
    gws,
    // (only whether the Studio has coupon codes: the codes themselves never leave the database)
    coupons: !!cleanDiyCoupons(idx?.prefs?.design?.coupons),
    // The add-on packages (Settings → DIY payments for the price; Project defaults → Site admin Features for the themes).
    pkgs: (() => {
      const af = idx?.pdefs?.[t.kind]?.adminfeat, v = af?.on === false ? null : af?.v;
      return DIY_PKGS.map((p) => ({ id: p, price: diyPkgPrice(p, t.kind, own), themes: pkgThemes(v, p) }));
    })(),
    pkg: d.paidAt && isPkg(d.pkg) ? d.pkg : null,
    // The Studio's "Powered by" badge (Project defaults → Studio → Badge): a self-edit website is built by the tracking
    // page, outside the Studio, so it takes the badge's look with it (nothing secret: text, link, size, colours, icon).
    ...idx?.badge && typeof idx.badge === "object" ? { badge: idx.badge } : {},
    // A paid self-edit website is built by the tracking page: it takes the package's settings with it.
    ...d.paidAt && d.plan === "self" && isPkg(d.pkg) ? { pkgDef: (() => {
      const af = idx?.pdefs?.[t.kind]?.adminfeat;
      return af?.on === false ? null : af?.v || {};
    })() } : {},
    plan: d.paidAt ? d.plan : null,
    paid: d.paidAt ? { at: d.paidAt, amount: d.paid?.amount || 0, gw: d.paid?.gw || "", ...d.paid?.coupon?.code ? { coupon: { code: String(d.paid.coupon.code), pct: +d.paid.coupon.pct || 0, full: +d.paid.coupon.full || 0 } } : {} } : null,
    // Purchase details (and the bill): each payment, with the bill's look from Project defaults → DIY → Invoice.
    ...d.paidAt && d.paid ? (() => {
      const plan = (d.paid.upgrade ? "Self edit" : d.plan === "self" ? "Self edit" : "Assist") + " plan" + (isPkg(d.pkg) ? " \xB7 " + DIY_PKG_NAME[d.pkg] + " package" : "") + " \u2014 " + (DQ_LABEL[String(t.kind)] || "Website");
      const extra = [...d.paid.upgrade ? [{ ...d.paid.upgrade, what: "Switch to Assist" }] : [], ...Array.isArray(d.paid.more) ? d.paid.more.map((m) => ({ ...m, what: "More change requests" })) : []];
      const how = (g) => PG[g] ? PG[g].name : g === "studio" ? "Paid to the studio directly" : "";
      const first = { what: plan, amount: Math.max(0, (+d.paid.amount || 0) - extra.reduce((a, x) => a + (+x.amount || 0), 0)), at: String(d.paidAt), how: how(String(d.paid.gw || "")) };
      return { purchases: [first, ...extra.map((x) => ({ what: String(x.what), amount: +x.amount || 0, at: String(x.at || d.paidAt), how: how(String(x.gw || "")) }))], invoice: cleanInvoice(idx?.prefs?.design?.invoice) || null, billTo: { name: String(t.name || ""), email: String(t.email || "") } };
    })() : {},
    released: d.releasedAt || null,
    declined: d.declinedAt || null,
    waived: !!d.payWaived && !d.paidAt,
    ...d.payWaived && !d.paidAt && isPkg(d.payWaived.pkg) ? { waivedPkg: d.payWaived.pkg } : {},
    brief: briefOut(d),
    choiceAt: d.choiceAt || null,
    upgradedAt: d.upgradedAt || null,
    // Self edit, paid: switching to Assist costs the difference.
    ...d.paidAt && d.plan === "self" ? { upgrade: Math.max(0, diyPrice("studio", t.kind, own) - diyPrice("self", t.kind, own)) } : {},
    choice: d.choice === "studio" || d.choice === "self" ? d.choice : null,
    auto: d.auto && typeof d.auto === "object" ? { state: String(d.auto.state || ""), pct: +d.auto.pct || 0, step: String(d.auto.step || "").slice(0, 120), err: String(d.auto.err || "").slice(0, 300) } : null,
    ...d.paidAt && d.plan === "self" && /^https:\/\//.test(String(d.admin || "")) ? { admin: subMove(String(d.admin), pretty) } : {},
    ...d.paidAt && d.plan === "self" && d.domain?.status === "connected" ? { domain: String(d.domain.name) } : {},
    ...d.paidAt ? await diyExtras(env, id, t, d) : {},
    ...sub ? { design: { answers: JSON.parse(sub.answers || "{}"), copy: JSON.parse(sub.copy || "{}"), ...sub.logo ? { logo: sub.logo } : {}, ...Object.keys(pics).length ? { pics } : {} } } : {}
  });
}
async function diyByKey(env, id, q) {
  const num3 = Math.floor(+String(q?.num ?? "").replace(/^DIY_?/i, "")) || 0;
  if (!num3) return null;
  const t = await env.DB.prepare("select * from diy_track where studio = ? and num = ?").bind(id, num3).first();
  return t && String(q?.k || "") === await diyKey(env, id, num3, String(t.email)) ? t : null;
}
async function diyPrices(env, id) {
  const idx = await studioIndex(env, id).catch(() => null);
  return cleanDiyPrices(idx?.prefs?.design?.prices);
}
async function diyCoupon(env, id, code) {
  const c = couponCode(code);
  if (!c) return null;
  const idx = await studioIndex(env, id).catch(() => null);
  return (cleanDiyCoupons(idx?.prefs?.design?.coupons) || []).find((x) => x.code === c) || null;
}
async function diyCouponCheck(env, id, req) {
  await ensure(env);
  const q = await req.json().catch(() => ({})), t = await diyByKey(env, id, q);
  if (!t) return err(404, "We couldn't find that. Open your tracking page again.");
  const d = diyData(t);
  if (d.paidAt) return err(409, "This is already paid.");
  if (q.plan !== "self" && q.plan !== "studio") return err(400, "Choose how your website is edited first.");
  const cp = await diyCoupon(env, id, q.code);
  if (!cp) return err(404, "That coupon code isn't valid.");
  const pkg = isPkg(q.pkg) ? q.pkg : "basic", pr = await diyPrices(env, id), full = diyPrice(q.plan, t.kind, pr) + diyPkgPrice(pkg, t.kind, pr);
  if (!(full > 0)) return err(400, "There's no price for this website type.");
  return json({ ok: true, code: cp.code, pct: cp.pct, full, ...couponOff(full, cp.pct) });
}
var inr = (rupees) => "\u20B9" + rupees.toLocaleString("en-IN");
async function diyMail(env, id, toOwners, toCustomer) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) return;
  try {
    if (toOwners) {
      const owners = ((await env.DB.prepare("select email from members where scope = ? and role in ('owner', 'partner') order by role = 'owner' desc limit 3").bind("studio:" + id).all()).results || []).map((r) => r.email);
      if (owners.length) await sendMail(env, owners, toOwners.subject, toOwners.html, void 0, toOwners.from);
    }
    if (toCustomer && EMAIL_RE.test(toCustomer.to)) await sendMail(env, toCustomer.to, toCustomer.subject, toCustomer.html, void 0, toCustomer.from);
  } catch {
  }
}
async function diyPayStart(env, id, req) {
  await ensure(env);
  const q = await req.json().catch(() => ({})), t = await diyByKey(env, id, q);
  if (!t) return err(404, "We couldn't find that. Open your tracking page again.");
  const d = diyData(t), up = q.plan === "upgrade", more = q.plan === "more";
  if (d.declinedAt) return err(410, "This project has been declined.");
  if (q.gw === "waived") {
    if (!d.payWaived || d.paidAt || q.plan !== "self" && q.plan !== "studio") return err(409, "Choose a plan and pay with one of the ways shown.");
    await diyStudioPaid(env, id, t, q.plan, "payment received", isPkg(d.payWaived?.pkg) ? d.payWaived.pkg : isPkg(q.pkg) ? q.pkg : "basic");
    return json({ ok: true, done: true });
  }
  if (more) {
    if (!d.paidAt) return err(409, "Choose how your website is edited and pay first.");
    const used = await env.DB.prepare("select count(*) n from diy_notes where studio = ? and num = ? and who = 'customer'").bind(id, t.num).first();
    if ((used?.n || 0) < diyMax(d)) return err(409, "You still have change requests left.");
  }
  if (!more && (up ? !(d.paidAt && d.plan === "self") : !!d.paidAt)) return err(409, up ? "Only a paid self-edit website can switch to Assist." : "This is already paid.");
  const plan = up ? "studio" : more ? d.plan === "self" ? "self" : "studio" : q.plan === "self" || q.plan === "studio" ? q.plan : "";
  if (!plan) return err(400, "Choose how your website is edited.");
  const pkg = isPkg(q.pkg) ? q.pkg : "basic";
  const pr = await diyPrices(env, id), full = more ? DIY_MORE.price : up ? diyPrice("studio", t.kind, pr) - diyPrice("self", t.kind, pr) : diyPrice(plan, t.kind, pr) + diyPkgPrice(pkg, t.kind, pr);
  if (!(full > 0)) return err(400, up ? "There's nothing more to pay for Assist." : "There's no price for this website type.");
  let cp = null, rupees = full;
  if (q.coupon && !more && !up) {
    const c = await diyCoupon(env, id, q.coupon);
    if (!c) return err(404, "That coupon code isn't valid.");
    const o = couponOff(full, c.pct);
    cp = { code: c.code, pct: c.pct, off: o.off, full };
    rupees = o.pay;
    if (rupees <= 0) {
      const dn = await diyStudioPaid(env, id, t, plan, `coupon ${c.code}`, pkg, { amount: 0, gw: "coupon", coupon: cp });
      await diyMail(env, id, { subject: `${diyCode(t.num)} used coupon ${c.code} (100% off): nothing to pay`.slice(0, 150), html: WRAP(`<p style="margin:0"><b>${hesc(t.name)}</b> (${diyCode(t.num)}) used coupon <b>${hesc(c.code)}</b>: 100% off ${inr(full)}, so nothing was paid. Plan: ${plan === "self" ? "Self edit" : "Assist"}${isPkg(dn?.pkg) ? `, ${DIY_PKG_NAME[dn.pkg]} package` : ""}.</p>`) }, null);
      return json({ ok: true, done: true, coupon: cp });
    }
  }
  const g = String(q.gw || "");
  if (!PG[g]) return err(400, "Choose a way to pay.");
  const z = await getOwnSetting(env, "studio:" + id, g).catch(() => null);
  if (!pgReady(g, z)) return err(404, "That way to pay isn't set up.");
  if (!PG[g].inr && !PG_CUR.includes("INR")) return err(400, `${PG[g].name} can't take rupees here.`);
  const n = await env.DB.prepare("select count(*) n from payments where site = ? and created_at > ?").bind("diy:" + id, new Date(Date.now() - 36e5).toISOString()).first();
  if ((n?.n || 0) >= 100) return err(429, "Too many payments were started. Please try again in a while.");
  const code = diyCode(t.num), no = code.replace("_", "-") + "-" + (more ? "M" + Date.now() % 1e5 : up ? "U" : plan === "self" ? "S" : "P"), amount = rupees * 100;
  let back = "";
  if (g !== "rz") {
    let b = null;
    try {
      b = new URL(String(q.back || ""));
    } catch {
    }
    if (!b || b.protocol !== "https:" && b.hostname !== "127.0.0.1" && b.hostname !== "localhost") return err(400, "Where should the payment come back to?");
    back = b.origin + b.pathname + "?diytrack=" + String(t.num).padStart(4, "0") + "&k=" + String(q.k) + "&paid=" + g;
  }
  const id2 = no + "-" + Array.from(crypto.getRandomValues(new Uint8Array(5)), (x) => x.toString(16).padStart(2, "0")).join("");
  const sub = t.qid ? await env.DB.prepare("select person, phone from design_queries where studio = ? and id = ?").bind(id, t.qid).first().catch(() => null) : null;
  const E2 = await studioMails(env, id).catch(() => null), sn = oneLine(String(E2?.name || "")) || "Website";
  let made;
  try {
    made = await pgStart(g, z, { no, id: id2, amount, cur: "INR", back, name: sn, cust: { name: oneLine(String(sub?.person || "")).slice(0, 100), email: String(t.email), phone: String(sub?.phone || q.phone || "").slice(0, 30) } });
  } catch (e) {
    return err(e instanceof PgError && !e.keys && /needs a/.test(e.message) ? 400 : 502, e instanceof PgError ? e.message : `${PG[g].name} couldn't start the payment just now. Please try again.`);
  }
  await env.DB.prepare("insert into payments (rz_order, site, order_no, amount, status, created_at) values (?, ?, ?, ?, 'created', ?)").bind(made.ref, "diy:" + id, code + ":" + (more ? "more" : up ? "upgrade" : plan + ":" + pkg + (cp ? `:${cp.code}-${cp.pct}-${cp.full}` : "")), amount, (/* @__PURE__ */ new Date()).toISOString()).run();
  return json({ ...made.out, ref: made.ref, amount, currency: "INR", name: sn, plan, ...more || up ? {} : { pkg }, ...cp ? { coupon: cp } : {} });
}
async function diyPayDone(env, id, req) {
  await ensure(env);
  const q = await req.json().catch(() => ({})), t = await diyByKey(env, id, q);
  if (!t) return err(404, "We couldn't find that. Open your tracking page again.");
  const ref = String(q.ref || ""), row = await env.DB.prepare("select order_no, amount, status from payments where rz_order = ? and site = ?").bind(ref, "diy:" + id).first();
  {
    const d1 = diyData(t), on = String(row?.order_no || "");
    if (d1.paidAt && !(on === diyCode(t.num) + ":upgrade" && d1.plan === "self") && !(on === diyCode(t.num) + ":more" && row?.status !== "paid")) return json({ ok: true, again: true });
  }
  if (!row || !String(row.order_no).startsWith(diyCode(t.num) + ":")) return err(400, "The payment couldn't be confirmed. If money left your account, contact us with your DIY number.");
  const kindOf = String(row.order_no).split(":")[1], paidPkg = String(row.order_no).split(":")[2], up = kindOf === "upgrade", moreReq = kindOf === "more", d0 = diyData(t);
  const cpm = /^([A-Z0-9]{3,20})-(\d{2,3})-(\d{1,8})$/.exec(String(row.order_no).split(":")[3] || ""), paidCp = cpm ? { code: cpm[1], pct: +cpm[2], full: +cpm[3], off: +cpm[3] - row.amount / 100 } : null;
  if (moreReq ? row.status === "paid" : up ? d0.plan === "studio" : !!d0.paidAt) return json({ ok: true, again: true });
  const plan = up ? "studio" : moreReq ? d0.plan === "self" ? "self" : "studio" : kindOf, g = ref.startsWith("cf:") ? "cf" : ref.startsWith("pe:") ? "pe" : ref.startsWith("st:") ? "st" : ref.startsWith("pp:") ? "pp" : "rz";
  const z = await getOwnSetting(env, "studio:" + id, g).catch(() => null);
  if (!z) return err(400, "The payment couldn't be confirmed just now.");
  let pid = "";
  if (g === "rz") {
    const want = z.secret ? hex3((await hmac(z.secret, ref + "|" + String(q.rz_payment || ""))).buffer) : "";
    if (!want || want !== String(q.rz_sig || "")) return err(400, "The payment couldn't be confirmed. If money left your account, contact us with your DIY number.");
    pid = String(q.rz_payment || "").slice(0, 60);
  } else {
    let got;
    try {
      got = await pgCheck(g, z, ref.slice(3), row.amount, "INR");
    } catch {
      return err(502, `We couldn't reach ${PG[g].name} to confirm the payment. Please try again in a moment.`);
    }
    if (!got.paid) return err(402, "The payment hasn't gone through. If money left your account, it is usually returned by the bank; or try again.");
    pid = got.id.slice(0, 60);
  }
  await env.DB.prepare("update payments set status = 'paid' where rz_order = ?").bind(ref).run();
  if (moreReq) {
    const dm = await diySet(env, id, t.num, { extraReq: (+d0.extraReq || 0) + DIY_MORE.requests, paid: { ...d0.paid || {}, amount: (+d0.paid?.amount || 0) + row.amount / 100, more: [...Array.isArray(d0.paid?.more) ? d0.paid.more : [], { amount: row.amount / 100, gw: g, ref, pid, at: (/* @__PURE__ */ new Date()).toISOString() }] } }) || {};
    await diyMarkProjectPaid(env, id, t.num, dm).catch(() => {
    });
    await diyMail(env, id, await dmail(env, id, "diyMore", { name: String(t.name), code: diyCode(t.num), amount: inr(row.amount / 100), gateway: PG[g].name, count: String(DIY_MORE.requests) }, {}, { subject: `${diyCode(t.num)} bought ${DIY_MORE.requests} more change requests: ${inr(row.amount / 100)}`.slice(0, 150), html: WRAP(`<p style="margin:0"><b>${hesc(t.name)}</b> (${diyCode(t.num)}) paid <b>${inr(row.amount / 100)}</b> through ${PG[g].name} for ${DIY_MORE.requests} more change requests.</p>`) }), null);
    return json({ ok: true, plan, more: true });
  }
  const at = (/* @__PURE__ */ new Date()).toISOString(), d = await diySet(env, id, t.num, up ? { plan, choice: "studio", upgradedAt: at, approvedAt: null, approvedBy: null, releasedAt: null, paid: { ...d0.paid || {}, amount: (+d0.paid?.amount || 0) + row.amount / 100, upgrade: { amount: row.amount / 100, gw: g, ref, pid, at } } } : { plan, choice: plan, choiceAt: d0.choiceAt || at, paidAt: at, ...isPkg(paidPkg) ? { pkg: paidPkg } : {}, paid: { amount: row.amount / 100, gw: g, ref, pid, ...paidCp ? { coupon: paidCp } : {} } }) || {};
  if (plan === "studio") await diyEnsurePreview(env, id, t, d).catch(() => {
  });
  await diyMarkProjectPaid(env, id, t.num, d).catch(() => {
  });
  if (plan === "self" && !up && !d.deployedAt) await diySet(env, id, t.num, { auto: { state: "queued", pct: 0, step: "Waiting to start", at } });
  if (plan === "self" && /^[a-z0-9][a-z0-9-]{0,59}$/.test(String(d.site || ""))) await env.DB.prepare("insert into members (scope, email, role) values (?, ?, 'owner') on conflict (scope, email) do update set role = 'owner'").bind("site:" + d.site, String(t.email).toLowerCase()).run().catch(() => {
  });
  const code = diyCode(t.num), E2 = await studioMails(env, id).catch(() => null), sn = oneLine(String(E2?.name || "")) || "our studio", amt = inr(row.amount / 100) + (paidCp && !up ? ` (coupon ${paidCp.code}: ${paidCp.pct}% off ${inr(paidCp.full)})` : "");
  const link = d.origin ? diyLink(d.origin, t.num, String(q.k)) : "", what = plan === "self" ? "you edit it yourself" : `${sn} Assist makes the changes for you`;
  await diyMail(
    env,
    id,
    await dmail(env, id, "diyPaidOwner", { name: String(t.name), code, amount: amt, gateway: PG[g].name, plan: up ? "switched from Self edit to Assist" : (plan === "self" ? "Self edit" : "Assist") + (isPkg(d.pkg) ? `, ${DIY_PKG_NAME[d.pkg]} package` : ""), email: String(t.email), payment: pid || "", result: plan === "self" ? "the customer edits it themselves. They are now an Administrator of the site's admin page." : "you make the changes. They can send up to 3 change requests from their tracking page." }, {}, { subject: `${code} paid: ${amt} (${up ? "switched from Self edit to Assist" : plan === "self" ? "Self edit" : "Assist"})`.slice(0, 150), html: WRAP(`<p style="margin:0 0 12px"><b>${hesc(t.name)}</b> (${code}) paid <b>${amt}</b> through ${PG[g].name}: ${plan === "self" ? "the customer edits it themselves. They are now an Administrator of the site's admin page." : "you make the changes. They can send up to 3 change requests from their tracking page."}</p><p style="margin:0;color:#555">${hesc(String(t.email))}${pid ? " \xB7 payment " + hesc(pid) : ""}</p>`) }),
    { to: String(t.email), ...await dmail(env, id, "diyPaid", { name: String(t.name), code, amount: amt, what: String(what), studio: sn, admin: plan === "self" && d.admin ? String(d.admin) : "", link: link || "" }, { admin: plan === "self" && d.admin ? dlink(String(d.admin), "Your admin page: " + String(d.admin) + ". Sign in there with this email address.", false) : "", track: dlink(link || "", "Open your tracking page") }, { subject: `Payment received for ${code}: ${t.name}`.slice(0, 150), html: WRAP(`<p style="margin:0 0 12px">Thank you! We received <b>${amt}</b> for <b>${hesc(t.name)}</b> (${code}). From now on ${what}.</p>${plan === "self" && d.admin ? `<p style="margin:0 0 12px">Your admin page: <a href="${hesc(d.admin)}">${hesc(d.admin)}</a>. Sign in there with this email address.</p>` : ""}${link ? `<p style="margin:0"><a href="${hesc(link)}">Open your tracking page</a></p>` : ""}`) }) }
  );
  return json({ ok: true, plan });
}
async function pgRefund(g, z, ref, pid, amount, cur, rid) {
  const fail = async (r) => {
    const j = await r.json().catch(() => null);
    const m = String(j?.error?.description || j?.message || j?.error?.message || j?.details?.[0]?.description || j?.error || "").slice(0, 200);
    return new Error(`${PG[g].name} didn't make the refund${m ? ": " + m : ` (error ${r.status})`}.`);
  };
  if (g === "rz") {
    if (!/^pay_/.test(pid)) throw new Error("This Razorpay payment has no payment id kept, so it can't be refunded from here. Refund it in the Razorpay Dashboard.");
    const r = await fetch("https://api.razorpay.com/v1/payments/" + encodeURIComponent(pid) + "/refund", { method: "POST", headers: { Authorization: "Basic " + btoa(z.keyId + ":" + z.secret), "Content-Type": "application/json" }, body: JSON.stringify({ amount, receipt: rid, notes: { ref } }) });
    if (!r.ok) throw await fail(r);
    const j = await r.json();
    return { id: String(j.id || ""), status: String(j.status || "pending") };
  }
  if (g === "cf") {
    const r = await fetch(cfHost(z) + "/pg/orders/" + encodeURIComponent(ref.slice(3)) + "/refunds", { method: "POST", headers: cfHead(z), body: JSON.stringify({ refund_amount: +(amount / 100).toFixed(2), refund_id: rid, refund_note: "Refund from the Studio" }) });
    if (!r.ok) throw await fail(r);
    const j = await r.json();
    return { id: String(j.cf_refund_id || j.refund_id || rid), status: String(j.refund_status || "PENDING").toLowerCase() };
  }
  if (g === "pe") {
    const r = await fetch(peHost(z) + "/payments/v2/refund", { method: "POST", headers: { Authorization: "O-Bearer " + await peToken(z), "Content-Type": "application/json" }, body: JSON.stringify({ merchantRefundId: rid, originalMerchantOrderId: ref.slice(3), amount }) });
    if (!r.ok) throw await fail(r);
    const j = await r.json();
    return { id: String(j.refundId || rid), status: String(j.state || "PENDING").toLowerCase() };
  }
  if (g === "st") {
    if (!/^pi_/.test(pid)) throw new Error("This Stripe payment has no payment id kept, so it can't be refunded from here. Refund it in the Stripe Dashboard.");
    const r = await fetch("https://api.stripe.com/v1/refunds", { method: "POST", headers: { Authorization: "Bearer " + z.secret, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": rid }, body: new URLSearchParams({ payment_intent: pid, amount: String(amount) }).toString() });
    if (!r.ok) throw await fail(r);
    const j = await r.json();
    return { id: String(j.id || ""), status: String(j.status || "pending") };
  }
  if (g === "pp") {
    if (!pid) throw new Error("This PayPal payment has no capture id kept, so it can't be refunded from here. Refund it in PayPal.");
    const r = await fetch(ppHost(z) + "/v2/payments/captures/" + encodeURIComponent(pid) + "/refund", { method: "POST", headers: { Authorization: "Bearer " + await ppToken(z), "Content-Type": "application/json", "PayPal-Request-Id": rid }, body: JSON.stringify({ amount: { value: (amount / 100).toFixed(2), currency_code: cur } }) });
    if (!r.ok) throw await fail(r);
    const j = await r.json();
    return { id: String(j.id || ""), status: String(j.status || "pending").toLowerCase() };
  }
  throw new Error("This payment wasn't made online, so there's nothing to refund through a gateway.");
}
async function payRecords(env, id) {
  const idx = await studioIndex(env, id).catch(() => null), projects = Array.isArray(idx?.projects) ? idx.projects : [];
  const pays = /* @__PURE__ */ new Map();
  for (const r of (await env.DB.prepare("select rz_order, order_no, amount, status, created_at from payments where site = ?").bind("diy:" + id).all()).results || []) pays.set(String(r.rz_order), r);
  const meta = /* @__PURE__ */ new Map();
  for (const r of (await env.DB.prepare("select ref, note, hidden, refund from pay_records where studio = ?").bind(id).all().catch(() => ({ results: [] }))).results || []) meta.set(String(r.ref), r);
  const out = [];
  for (const t of (await env.DB.prepare("select num, email, name, kind, data from diy_track where studio = ? order by num desc").bind(id).all()).results || []) {
    const d = diyData(t);
    if (!d.paidAt || !d.paid) continue;
    const proj = d.project ? projects.find((x) => x.id === d.project) : projects.find((x) => x?.diy?.num === t.num);
    const done = !!(d.releasedAt || d.plan === "self" && (d.deployedAt || d.auto?.state === "done"));
    const state = d.project && !proj ? "deleted" : done ? "completed" : "active";
    const first = { amount: 0, gw: String(d.paid.gw || ""), ref: String(d.paid.ref || ""), pid: String(d.paid.pid || ""), at: String(d.paidAt), what: d.paid.upgrade ? "Self edit" : d.plan === "self" ? "Self edit" : "Assist" };
    const extra = [...d.paid.upgrade ? [{ ...d.paid.upgrade, what: "Switch to Assist" }] : [], ...Array.isArray(d.paid.more) ? d.paid.more.map((m) => ({ ...m, what: "More change requests" })) : []];
    first.amount = first.ref && pays.get(first.ref) ? +pays.get(first.ref).amount / 100 : Math.max(0, (+d.paid.amount || 0) - extra.reduce((a, x) => a + (+x.amount || 0), 0));
    for (const e of [first, ...extra]) {
      const ref = String(e.ref || (e.gw === "studio" ? "studio:" + t.num : ""));
      if (!ref) continue;
      const m = meta.get(ref);
      if (m?.hidden) continue;
      let refund = null;
      try {
        refund = m?.refund ? JSON.parse(m.refund) : null;
      } catch {
        refund = null;
      }
      const online = !!PG[String(e.gw)] && +e.amount > 0;
      out.push({ ref, num: t.num, code: diyCode(t.num), customer: String(t.name || ""), email: String(t.email || ""), kind: String(t.kind || ""), what: String(e.what), plan: d.plan === "self" ? "Self edit" : "Assist", gw: String(e.gw || ""), gwName: e.gw === "studio" ? "Marked paid in the Studio" : PG[String(e.gw)]?.name || String(e.gw || ""), pid: String(e.pid || ""), amount: +e.amount || 0, cur: "INR", at: String(e.at || d.paidAt), project: String(proj?.id || d.project || ""), projectName: String(proj?.name || t.name || ""), projectState: state, note: String(m?.note || ""), refund, canDelete: state !== "active", canRefund: online && (!refund || refund.status === "failed") });
    }
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}
async function payRecordOp(env, id, email, b) {
  await ensure(env);
  const op = String(b?.op || ""), ref = String(b?.ref || "").slice(0, 120), now = (/* @__PURE__ */ new Date()).toISOString();
  if (op === "list") return json({ rows: await payRecords(env, id) });
  const rec = (await payRecords(env, id)).find((r) => r.ref === ref);
  if (!rec) return err(404, "That payment isn't on the list any more.");
  const keep = async (set) => {
    await env.DB.prepare("insert into pay_records (studio, ref, updated_at, updated_by) values (?, ?, ?, ?) on conflict (studio, ref) do nothing").bind(id, ref, now, email).run();
    for (const [k, v] of Object.entries(set)) await env.DB.prepare(`update pay_records set ${k} = ?, updated_at = ?, updated_by = ? where studio = ? and ref = ?`).bind(v, now, email, id, ref).run();
  };
  if (op === "note") {
    await keep({ note: String(b.note || "").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").slice(0, 2e3) });
    return json({ ok: true });
  }
  if (op === "delete") {
    if (!rec.canDelete) return err(409, "A payment can be taken off the list only once its project is finished or deleted.");
    await keep({ hidden: 1 });
    return json({ ok: true });
  }
  if (op === "refund") {
    if (!rec.canRefund) return err(409, rec.refund ? "This payment is already refunded (or a refund is on its way)." : "This payment wasn't made online, so it can't be refunded from here.");
    const minor = Math.round(rec.amount * 100), want = b.amount != null ? Math.round(+b.amount * 100) : minor;
    if (!(want > 0) || want > minor) return err(400, `Refund between \u20B91 and ${inr(rec.amount)}.`);
    await env.DB.prepare("insert into pay_records (studio, ref, updated_at, updated_by) values (?, ?, ?, ?) on conflict (studio, ref) do nothing").bind(id, ref, now, email).run();
    const claim = await env.DB.prepare(`update pay_records set refund = ?, updated_at = ?, updated_by = ? where studio = ? and ref = ? and (refund = '' or refund like '%"status":"failed"%')`).bind(JSON.stringify({ status: "requesting", at: now, by: email }), now, email, id, ref).run();
    if (!claim?.meta?.changes) return err(409, "A refund for this payment has already been asked for.");
    const z = await getOwnSetting(env, "studio:" + id, rec.gw).catch(() => null);
    const rid = ("rf_" + ref.replace(/[^\w-]/g, "")).slice(0, 40);
    try {
      if (!z) throw new Error(`${PG[rec.gw]?.name || "The gateway"} isn't connected to the Studio any more, so the refund can't be made from here.`);
      const r = await pgRefund(rec.gw, z, ref, rec.pid, want, rec.cur, rid);
      const refund = { id: r.id, status: r.status, amount: want / 100, full: want === minor, at: now, by: email };
      await keep({ refund: JSON.stringify(refund) });
      await diyMail(env, id, await dmail(env, id, "diyRefund", { staff: String(email), amount: inr(want / 100), customer: String(rec.customer), code: String(rec.code), what: String(rec.what), gateway: String(rec.gwName), refundId: String(r.id || ""), status: String(r.status || "") }, {}, { subject: `${rec.code} refunded ${inr(want / 100)} through ${rec.gwName}`.slice(0, 150), html: WRAP(`<p style="margin:0">${hesc(email)} refunded <b>${inr(want / 100)}</b> of ${hesc(rec.customer)}'s payment (${rec.code}, ${hesc(rec.what)}) through ${hesc(rec.gwName)}. Refund id: ${hesc(r.id)} (${hesc(r.status)}). It goes back to where the money came from, usually within 5\u20137 working days.</p>`) }), null);
      return json({ ok: true, refund });
    } catch (e) {
      const msg = String(e?.message || e).slice(0, 300);
      await keep({ refund: JSON.stringify({ status: "failed", err: msg, at: now, by: email }) });
      return err(502, msg);
    }
  }
  return err(400, "Unknown request.");
}
var cpNote = (d) => {
  const c = d?.paid?.coupon;
  return c?.code ? `, coupon ${c.code}: ${c.pct}% off \u20B9${(+c.full || 0).toLocaleString("en-IN")}` : "";
};
var diyPayNote = (d) => d?.paidAt ? { state: "paid", diy: true, note: d.paid?.gw === "coupon" ? `Nothing to pay: coupon ${d.paid?.coupon?.code || ""} (100% off \u20B9${(+d.paid?.coupon?.full || 0).toLocaleString("en-IN")}) on ${String(d.paidAt).slice(0, 10)} (DIY, ${d.plan === "self" ? "self edit" : "Assist"})` : d.paid?.gw === "studio" && !+d.paid?.amount ? `Marked paid by the Studio on ${String(d.paidAt).slice(0, 10)} (DIY, ${d.plan === "self" ? "self edit" : "Assist"}, no online payment)` : `Paid \u20B9${(+d.paid?.amount || 0).toLocaleString("en-IN")} through ${d.paid?.gw === "studio" ? "the Studio" : PG[String(d.paid?.gw || "rz")]?.name || "online payment"} on ${String(d.paidAt).slice(0, 10)} (DIY, ${d.plan === "self" ? "self edit" : d.upgradedAt ? "self edit, then Assist" : "Assist"}${cpNote(d)})` } : void 0;
async function diyMarkProjectPaid(env, id, num3, d) {
  const idx = await studioIndex(env, id);
  if (!idx || !Array.isArray(idx.projects)) return;
  const p = idx.projects.find((x) => d.project && x.id === d.project || x?.diy?.num === num3);
  if (!p) return;
  p.pay = diyPayNote(d);
  p.diy = { ...p.diy || { num: num3 }, plan: d.plan, ...isPkg(d.pkg) ? { pkg: d.pkg } : {} };
  p.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  await writeFile(env, "studio:" + id, "studio.json", new TextEncoder().encode(JSON.stringify(idx, null, 2)));
}
async function diySelfAccount(env, id, d) {
  const tok = (a) => otherToken(env, a) || (a && a === env.CF_ACCOUNT ? env.CF_TOKEN || "" : "");
  if (d?.account && tok(String(d.account))) return { acct: String(d.account), token: tok(String(d.account)), main: d.account === env.CF_ACCOUNT, name: "" };
  const idx = await studioIndex(env, id).catch(() => null), want = idx?.prefs?.design?.selfAcc;
  const pick = (want && /^[\w-]{1,64}$/.test(String(want.id || "")) ? { id: String(want.id), name: String(want.name || "") } : null) || otherAccounts(env).find((a) => /client\s*shared\s*picaffectz/i.test(a.name)) || null;
  if (!pick) return null;
  const t = tok(pick.id);
  return t ? { acct: pick.id, token: t, main: pick.id === env.CF_ACCOUNT, name: pick.name } : null;
}
async function cfxDbCall(env, b) {
  const site = String(b.site || ""), op = String(b.op || "");
  let a = String(b.account || "");
  const wantSub = /^https:\/\/picaffectz-db\.([a-z0-9-]+)\.workers\.dev/i.exec(String(b.api || ""))?.[1]?.toLowerCase();
  if (wantSub) {
    const kept = [...new Set([a, ...otherAccounts(env).map((x) => x.id), ...env.CF_TOKEN && env.CF_ACCOUNT ? [env.CF_ACCOUNT] : []].filter((x) => /^[\w-]{1,64}$/.test(x)))];
    for (const acc of kept) {
      const tk = otherToken(env, acc) || (acc === env.CF_ACCOUNT ? env.CF_TOKEN || "" : "");
      if (!tk) continue;
      let sub = cfxSubs.get(acc);
      if (sub === void 0) {
        try {
          const r = await fetch("https://api.cloudflare.com/client/v4/accounts/" + acc + "/workers/subdomain", { headers: { Authorization: "Bearer " + tk } });
          sub = String((await r.json().catch(() => null))?.result?.subdomain || "").toLowerCase();
        } catch {
          sub = "";
        }
        cfxSubs.set(acc, sub);
      }
      if (sub === wantSub) {
        a = acc;
        break;
      }
    }
  }
  if (!/^[\w-]{1,64}$/.test(a) || !/^[a-z0-9][a-z0-9-]{0,62}$/.test(site)) return err(400, "Which site?");
  const tok = otherToken(env, a) || (a === env.CF_ACCOUNT ? env.CF_TOKEN || "" : "");
  if (!tok) return err(409, "That Cloudflare account isn't kept here yet: add it in Settings \u2192 Sites and hosting accounts.");
  const cfa = async (path2, init = {}) => {
    const r = await fetch("https://api.cloudflare.com/client/v4/accounts/" + a + path2, { ...init, headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" } });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j?.success) {
      const code = +j?.errors?.[0]?.code || 0, msg = String(j?.errors?.[0]?.message || "Cloudflare answered " + r.status);
      if (code === 1e4 || code === 9109 || /Authentication error|Invalid API Token/i.test(msg)) {
        let n = "";
        try {
          n = String(JSON.parse(env["CFX_" + a.replace(/-/g, "_")] || "null")?.n || "");
        } catch {
        }
        const e2 = new Error(`Cloudflare refused the token the Studio keeps for ${n || "that account"} (it was deleted, rolled or has run out). Renew it: Settings \u2192 Hostings \u2192 Cloudflare connection \u2192 Connect another account, pick ${n || "that account"} and press Allow (or Replace token under Cloudflare accounts).`);
        e2.cf = true;
        e2.authGone = true;
        throw e2;
      }
      const e = new Error(msg);
      e.cf = true;
      throw e;
    }
    return j.result;
  };
  if (op === "mailcopy") {
    const m = await withStudioMail(env);
    if (m.MAIL_STUDIO !== "central") return err(409, "The Studio has no email to share yet: fill in Settings \u2192 Project defaults \u2192 Studio \u2192 Email (Resend).");
    if (a === env.CF_ACCOUNT) return json({ ok: true, main: true });
    const sh = await pushStudioMail(env, a);
    if (!sh.shared.length) return err(502, "The Studio's email couldn't be given to that account's database. Run Update the database for that account, then try again.");
    return json({ ok: true });
  }
  let dbId = String(b.db || "");
  const rq = remoteQ(cfa, site), q = (sql, params = []) => rq(dbId, sql, params);
  const bytesOf = (v) => Array.isArray(v) ? new Uint8Array(v) : typeof v === "string" ? Uint8Array.from(atob(v), (c) => c.charCodeAt(0)) : v && Array.isArray(v.data) ? new Uint8Array(v.data) : new Uint8Array(0);
  const hex4 = (u) => {
    let s = "";
    for (let i = 0; i < u.length; i++) s += (u[i] < 16 ? "0" : "") + u[i].toString(16);
    return s;
  };
  const b64 = (u) => {
    let s = "";
    for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
    return btoa(s);
  };
  const S2 = "site:" + site, path = String(b.path || "");
  try {
    if (!/^[\w-]{1,64}$/.test(dbId)) {
      const list = await cfa(`/d1/database?name=${encodeURIComponent(CFDB_WORKER_NAME)}`) || [];
      dbId = String(list.find((d) => d.name === CFDB_WORKER_NAME)?.uuid || "");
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
        const bucket = await acctMedia(cfa, a), r = bucket ? await r2Obj(a, tok, bucket, mediaKey(S2, path)).catch(() => null) : null;
        if (!r || !r.ok) return err(502, "That file is in the account's media storage (R2) and couldn't be read from there" + (r ? " (" + r.status + ")" : "") + ". The token kept for that account needs R2 read and write permission.");
        return json({ db: dbId, file: { b64: b64(new Uint8Array(await r.arrayBuffer())), sha: f.sha, type: f.type, updated_at: f.updated_at } });
      }
      const parts = (await q("select data from chunks where scope = ? and path = ? order by n", [S2, path])).map((r) => bytesOf(r.data));
      const all = new Uint8Array(parts.reduce((x, y) => x + y.length, 0));
      let o = 0;
      for (const x of parts) {
        all.set(x, o);
        o += x.length;
      }
      return json({ db: dbId, file: { b64: b64(all), sha: f.sha, type: f.type, updated_at: f.updated_at } });
    }
    if (op === "put") {
      if (!pathOk(path)) return err(400, "Bad file name.");
      const bytes = bytesOf(String(b.b64 || ""));
      if (b.sha) {
        const cur = (await q("select sha from files where scope = ? and path = ?", [S2, path]))[0];
        if (cur && cur.sha !== String(b.sha)) return err(409, "The file changed since it was loaded.");
      }
      const s = "c" + await sha1(bytes);
      if (isSiteMedia(S2, path)) {
        const bucket = await acctMedia(cfa, a);
        const r = bucket ? await r2Obj(a, tok, bucket, mediaKey(S2, path), { method: "PUT", body: bytes, headers: { "Content-Type": typeOf(path) } }).catch(() => null) : null;
        if (r && r.ok) {
          await q("insert into files (scope, path, sha, size, parts, type, updated_at) values (?, ?, ?, ?, ?, ?, ?) on conflict (scope, path) do update set sha = excluded.sha, size = excluded.size, parts = excluded.parts, type = excluded.type, updated_at = excluded.updated_at", [S2, path, s, bytes.length, 0, typeOf(path), (/* @__PURE__ */ new Date()).toISOString()]);
          await q("delete from chunks where scope = ? and path = ?", [S2, path]);
          return json({ db: dbId, sha: s, media: true });
        }
      }
      let size = 7e5, n = Math.max(1, Math.ceil(bytes.length / size)), lit = false;
      const putChunk = async (i) => {
        const part = bytes.slice(i * size, (i + 1) * size);
        if (lit) await q(`insert into chunks (scope, path, n, data) values (?, ?, ?, X'${hex4(part)}') on conflict (scope, path, n) do update set data = excluded.data`, [S2, path, i]);
        else await q("insert into chunks (scope, path, n, data) values (?, ?, ?, unhex(?)) on conflict (scope, path, n) do update set data = excluded.data", [S2, path, i, hex4(part)]);
      };
      try {
        for (let i = 0; i < n; i++) await putChunk(i);
      } catch (e) {
        if (!/unhex|no such function/i.test(String(e?.message))) throw e;
        lit = true;
        size = 4e4;
        n = Math.max(1, Math.ceil(bytes.length / size));
        for (let i = 0; i < n; i++) await putChunk(i);
      }
      await q("insert into files (scope, path, sha, size, parts, type, updated_at) values (?, ?, ?, ?, ?, ?, ?) on conflict (scope, path) do update set sha = excluded.sha, size = excluded.size, parts = excluded.parts, type = excluded.type, updated_at = excluded.updated_at", [S2, path, s, bytes.length, n, typeOf(path), (/* @__PURE__ */ new Date()).toISOString()]);
      await q("delete from chunks where scope = ? and path = ? and n >= ?", [S2, path, n]);
      return json({ db: dbId, sha: s });
    }
    if (op === "enq") {
      const sub = String(b.sub || "list");
      if (sub === "list") return json({ db: dbId, rows: (await q("select id, site, data, page, status, created_at from enquiries where site = ? order by created_at desc limit 500", [site])).map((r) => {
        let d = {};
        try {
          d = JSON.parse(r.data);
        } catch {
        }
        return { ...r, data: d };
      }) });
      const id = Number(b.id);
      if (!Number.isInteger(id)) return err(400, "Which enquiry?");
      if (sub === "paid") {
        const rw = (await q("select data from enquiries where id = ? and site = ?", [id, site]))[0];
        if (!rw) return err(404, "Not found.");
        const d = JSON.parse(rw.data);
        if (!d.order_no) return err(400, "That isn't an order.");
        if (b.paid) d._paid = "yes";
        else delete d._paid;
        await q("update enquiries set data = ? where id = ? and site = ?", [JSON.stringify(d), id, site]);
        return json({ db: dbId, ok: true });
      }
      if (sub === "status") {
        const st = String(b.status || "");
        if (!["new", "read", "replied", "archived", "accepted", "preparing", "ready", "out", "done", "cancelled"].includes(st)) return err(400, "Unknown status.");
        await q("update enquiries set status = ? where id = ? and site = ?", [st, id, site]);
        return json({ db: dbId, ok: true });
      }
      if (sub === "delete") {
        await q("delete from enquiries where id = ? and site = ?", [id, site]);
        return json({ db: dbId, ok: true });
      }
      return err(400, "Unknown operation.");
    }
    if (op === "an") {
      try {
        return json({ db: dbId, ...await anHousekeeping(q, site, String(b.sub || ""), b, String(b._me || "")) });
      } catch (e) {
        if (e?.status) return err(e.status, e.message);
        throw e;
      }
    }
    if (op === "stats") return json({ db: dbId, stats: await siteStats(q, site, { days: +b.days || 30, from: b.from, to: b.to, tz: +b.tz || 0, top: +b.top || 15 }) });
    if (op === "live") {
      const now = Date.now(), since = +b.since > now - 36e5 && +b.since <= now ? +b.since : now - 6e4;
      const hits = await q("select ts, path, cc, dev, ref, src from hits where site = ? and day >= ? and ts > ? order by ts limit 100", [site, dayOf(since), since]);
      const a2 = (await q("select count(distinct vh) n, count(*) v from hits where site = ? and day >= ? and ts > ?", [site, dayOf(now - 3e5), now - 3e5]))[0] || {};
      const h = (await q("select count(*) v from hits where site = ? and day >= ? and ts > ?", [site, dayOf(now - 18e5), now - 18e5]))[0] || {};
      return json({ db: dbId, hits, now, cur: hits.length ? +hits[hits.length - 1].ts : since, active: +a2.n || 0, views5: +a2.v || 0, views30: +h.v || 0 });
    }
    if (op === "mem") {
      const sub = String(b.sub || "list");
      if (b._studio) {
        try {
          for (const o of await studioOwners(env, String(b._studio))) await q("insert into studio_access (scope, email) select ?1, ?2 where exists (select 1 from members where scope = ?1 and email = ?2) on conflict (scope, email) do nothing", [S2, o]);
        } catch {
        }
      }
      if (sub === "list") {
        let prov = [];
        try {
          prov = (await q("select email from studio_access where scope = ?", [S2])).map((r) => String(r.email));
        } catch {
        }
        return json({ db: dbId, rows: (await q("select email, role from members where scope = ? order by email", [S2])).map((r) => prov.includes(String(r.email)) ? { ...r, studio: true } : r) });
      }
      const e = String(b.email || "").trim().toLowerCase();
      if (!emailOk(e)) return err(400, "Enter a valid email.");
      if (sub === "add") {
        await q("insert into members (scope, email, role) values (?, ?, 'owner') on conflict (scope, email) do nothing", [S2, e]);
        return json({ db: dbId, ok: true });
      }
      if (sub === "remove") {
        await q("delete from members where scope = ? and email = ?", [S2, e]);
        await q("delete from studio_access where scope = ? and email = ?", [S2, e]).catch(() => {
        });
        return json({ db: dbId, ok: true });
      }
      return err(400, "Unknown operation.");
    }
    if (op === "mail") {
      if (!/^re_\S{8,}$/.test(String(b.key || ""))) return err(400, "That doesn't look like a Resend API key (it starts with re_).");
      const from = String(b.from || "").trim();
      if (!/^[^<>\s@]+@[^<>\s@]+\.[^<>\s@]+$|<[^<>\s@]+@[^<>\s@]+\.[^<>\s@]+>$/.test(from)) return err(400, "Enter a sender like Name <hello@your-domain.com>.");
      await q("create table if not exists settings (scope text not null, name text not null, value text not null, updated_at text not null, primary key (scope, name))");
      await q("insert into settings (scope, name, value, updated_at) values (?, 'mail!pending', ?, ?) on conflict (scope, name) do update set value = excluded.value, updated_at = excluded.updated_at", [S2, JSON.stringify({ key: String(b.key), from }), (/* @__PURE__ */ new Date()).toISOString()]);
      return json({ db: dbId, ok: true });
    }
    if (op === "pdmail") {
      const m = await withStudioMail(env);
      if (m.MAIL_STUDIO !== "central") return err(409, "The Studio has no email to share yet: fill in Settings \u2192 Project defaults \u2192 Studio \u2192 Email (Resend).");
      if (a !== env.CF_ACCOUNT) await pushStudioMail(env, a);
      await q("create table if not exists settings (scope text not null, name text not null, value text not null, updated_at text not null, primary key (scope, name))");
      const own = (await q("select 1 from settings where scope = ? and name = 'mail'", [S2])).length > 0, copied = (await q("select 1 from settings where scope = ? and name = 'mail!copied'", [S2])).length > 0;
      if (own && !copied) return json({ db: dbId, ok: true, had: true });
      let ver = 0;
      try {
        ver = +(await (await fetch(String(b.api || "").replace(/\/+$/, "") + "/?t=" + Date.now())).json())?.v || 0;
      } catch {
      }
      if (a === env.CF_ACCOUNT || ver >= 175) {
        await q("delete from settings where scope = ? and name in ('mail', 'mail!copied', 'mail!pending')", [S2]).catch(() => {
        });
        return json({ db: dbId, ok: true });
      }
      await q("insert into settings (scope, name, value, updated_at) values (?, 'mail!pending', ?, ?) on conflict (scope, name) do update set value = excluded.value, updated_at = excluded.updated_at", [S2, JSON.stringify({ key: m.RESEND_API_KEY, from: m.MAIL_FROM, copied: true }), (/* @__PURE__ */ new Date()).toISOString()]);
      await q("insert into settings (scope, name, value, updated_at) values (?, 'mail!copied', '1', ?) on conflict (scope, name) do update set updated_at = excluded.updated_at", [S2, (/* @__PURE__ */ new Date()).toISOString()]);
      return json({ db: dbId, ok: true });
    }
    if (op === "sdb") {
      const st = String(b.state || "");
      await q("create table if not exists site_dbs (site text primary key, state text not null, at text not null)");
      if (st === "ready") await q("insert into site_dbs (site, state, at) values (?, 'ready', ?) on conflict (site) do update set state = excluded.state, at = excluded.at", [site, (/* @__PURE__ */ new Date()).toISOString()]);
      return json({ db: dbId, ok: true, state: (await q("select state from site_dbs where site = ?", [site]))[0]?.state || "" });
    }
    if (op === "purge") {
      const n = {};
      const run = async (qq, t, col) => {
        try {
          await qq(`delete from ${t} where ${col} = ?`, [col === "scope" ? S2 : site]);
          n[t] = (n[t] || 0) + 1;
        } catch {
        }
      };
      try {
        const bucket = await acctMedia(cfa, a);
        if (bucket) for (const r of await q("select path from files where scope = ? and parts = 0 limit 2000", [S2])) await r2Obj(a, tok, bucket, mediaKey(S2, String(r.path)), { method: "DELETE" }).catch(() => null);
      } catch {
      }
      for (const [t, col] of Object.entries(SITE_TABLES)) await run(q, t, col);
      for (const t of ["members", "settings", "role_mgmt", "workers", "repos"]) await run(q, t, "scope");
      for (const t of ["site_repos", "site_dbs"]) await run(q, t, "site");
      const rq2 = remoteQ(cfa, site), q2 = (sql, params = []) => rq2(dbId, sql, params);
      for (const [t, col] of Object.entries(SITE_TABLES)) await run(q2, t, col);
      return json({ db: dbId, ok: true, tables: n });
    }
    if (op === "delete") {
      const list = (Array.isArray(b.paths) ? b.paths : []).filter(pathOk).slice(0, 200);
      for (const x of list) {
        await q("delete from chunks where scope = ? and path = ?", [S2, x]);
        await q("delete from files where scope = ? and path = ?", [S2, x]);
      }
      {
        const media = list.filter((x) => isSiteMedia(S2, x)), bucket = media.length ? await acctMedia(cfa, a) : "";
        if (bucket) for (const x of media) await r2Obj(a, tok, bucket, mediaKey(S2, x), { method: "DELETE" }).catch(() => null);
      }
      return json({ db: dbId, n: list.length });
    }
    return err(400, "Unknown operation.");
  } catch (e) {
    return err(502, "Couldn't reach the site's database on its Cloudflare account: " + (e?.message || e));
  }
}
async function studioOwners(env, id) {
  const rows = (await env.DB.prepare("select email, role from members where scope = ?").bind("studio:" + id).all()).results || [];
  const pick = (f) => rows.filter((r) => f(String(r.role)) && emailOk(String(r.email))).map((r) => String(r.email).toLowerCase());
  const own = pick((r) => r === "owner");
  return own.length ? own : pick(isAdminRole);
}
async function diyAcctDb(env, id, t, d, A) {
  const site = String(d.auto?.site || ""), name = siteDbName(site), bind = siteDbBinding(site), S2 = "site:" + site;
  const cfa = async (path, init = {}) => {
    const r = await fetch("https://api.cloudflare.com/client/v4/accounts/" + A.acct + path, { ...init, headers: { Authorization: "Bearer " + A.token, ...init.headers || {} } });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j?.success) throw new Error(j?.errors?.[0]?.message || "Cloudflare answered " + r.status);
    return j.result;
  };
  const sql = (db, q, params = []) => cfa(`/d1/database/${db}/query`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sql: q, params }) });
  const upToDate = async (db) => {
    await sql(db, CFDB_SCHEMA);
    for (const u of CFDB_UPGRADES) {
      let ok = true;
      try {
        await sql(db, u.probe);
      } catch {
        ok = false;
      }
      if (!ok) await sql(db, u.steps.join(";\n") + ";").catch(() => {
      });
    }
  };
  const lit = (v) => "'" + v.replace(/'/g, "''") + "'";
  let api = "", st = null, list = [], mainId = "", old = "";
  try {
    const sub = String((await cfa("/workers/subdomain"))?.subdomain || "").toLowerCase();
    if (!sub) throw new Error("that account has no workers.dev address");
    api = `https://${CFDB_WORKER_NAME}.${sub}.workers.dev`;
    st = await cfa(`/workers/scripts/${CFDB_WORKER_NAME}/settings`).catch(() => null);
    if (!st) throw new Error("the Studio's database isn't set up on that account yet (Settings \u2192 Hostings \u2192 Update the database, for that account)");
    list = await cfa("/d1/database?per_page=100") || [];
    const mainDb = list.find((x) => x.name === CFDB_WORKER_NAME);
    if (!mainDb) throw new Error("the Studio's database isn't on that account");
    mainId = String(mainDb.uuid);
    await upToDate(mainId);
    const emails = /* @__PURE__ */ new Set([String(t.email).toLowerCase()]);
    for (const e of await studioOwners(env, id)) emails.add(e);
    await sql(mainId, [...emails].filter(emailOk).map((e) => `insert into members (scope, email, role) values (${lit(S2)}, ${lit(e)}, 'owner') on conflict (scope, email) do nothing`).join(";\n") + ";");
    {
      const cust = String(t.email).toLowerCase(), prov = (await studioOwners(env, id)).filter((e) => emailOk(e) && e !== cust);
      if (prov.length) await sql(mainId, prov.map((e) => `insert into studio_access (scope, email) values (${lit(S2)}, ${lit(e)}) on conflict (scope, email) do nothing`).join(";\n") + ";").catch(() => {
      });
    }
    const m = await withStudioMail(env);
    if (m.MAIL_STUDIO === "central") {
      for (const [n, text] of [["STUDIO_MAIL", JSON.stringify({ key: m.RESEND_API_KEY, from: m.MAIL_FROM })]])
        await cfa(`/workers/scripts/${CFDB_WORKER_NAME}/secrets`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: n, text, type: "secret_text" }) }).catch(() => {
        });
    } else old = "The Studio's Resend isn't filled in yet (Settings \u2192 Project defaults \u2192 Studio \u2192 Email (Resend)), so the website can't email sign-in codes. ";
    const hv = await fetch(api + "/?t=" + Date.now(), { cache: "no-store" }).then((r) => r.json()).catch(() => null);
    if (hv && +hv.v < V) old += `That account's database service is an older version (v${hv.v}, the Studio is v${V}): run Update the database for that account.`;
  } catch (e) {
    const why = String(e?.message || e).slice(0, 240);
    await diySet(env, id, t.num, { auto: { ...d.auto || {}, dbNote: "The website couldn't be set up on " + A.acct + ": " + why } }).catch(() => {
    });
    return err(502, "The website couldn't be set up on its account: " + why);
  }
  try {
    let own = list.find((x) => x.name === name);
    if (!own) {
      try {
        own = await cfa("/d1/database", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
      } catch (e) {
        throw new Error(/limit|maximum|exceed/i.test(String(e?.message)) ? "that Cloudflare account can't hold another database (the free plan allows 10)" : String(e?.message || e));
      }
    }
    const have = Array.isArray(st?.bindings) ? st.bindings : [];
    let need = have.filter((b) => /^SITE_/.test(String(b?.name))).length;
    if (!have.some((b) => b?.name === bind)) {
      const keep = have.map((b) => b?.type === "secret_text" || b?.type === "secret_key" ? { type: "inherit", name: b.name } : b);
      const fd = new FormData();
      fd.append("settings", new Blob([JSON.stringify({ bindings: [...keep, { type: "d1", name: bind, id: own.uuid }] })], { type: "application/json" }));
      await cfa(`/workers/scripts/${CFDB_WORKER_NAME}/settings`, { method: "PATCH", body: fd });
      need++;
    }
    await upToDate(String(own.uuid));
    await sql(mainId, "create table if not exists site_dbs (site text primary key, state text not null, at text not null)");
    await sql(mainId, "insert into site_dbs (site, state, at) values (?, 'ready', ?) on conflict (site) do update set state = excluded.state, at = excluded.at", [site, (/* @__PURE__ */ new Date()).toISOString()]);
    await diySet(env, id, t.num, { auto: { ...d.auto || {}, ownDb: String(own.uuid), api, need, dbNote: old } });
    return json({ ok: true, bound: false, own: true, api, account: A.acct });
  } catch (e) {
    const why = String(e?.message || e).slice(0, 240);
    await diySet(env, id, t.num, { auto: { ...d.auto || {}, api, dbNote: (old ? old + " " : "") + "Its own database couldn't be made on " + A.acct + ": " + why } }).catch(() => {
    });
    return err(502, "The website's own database couldn't be made: " + why);
  }
}
async function diyAuto(env, id, req) {
  await ensure(env);
  const q = await req.json().catch(() => ({})), t = await diyByKey(env, id, q);
  if (!t) return err(404, "We couldn't find that. Open your tracking page again.");
  const d = diyData(t), op = String(q.op || "");
  if (!(d.paidAt && d.plan === "self")) return err(409, "This website isn't on the self-edit plan yet.");
  const A = await diySelfAccount(env, id, d);
  if (A?.main) {
    await diySet(env, id, t.num, { auto: { ...d.auto || {}, state: "waiting", err: "We're finishing your website's setup. It will go online shortly.", dbNote: "Self-edit websites are only made on Client Shared Picaffectz, never on the Studio's own account: pick that account in Settings \u2192 Project defaults (DIY self edit account)." } }).catch(() => {
    });
    return err(409, "Your website is paid and queued. We're finishing its setup and it will go online shortly.");
  }
  if (!A) {
    if (d.auto?.state !== "waiting") {
      await diySet(env, id, t.num, { auto: { ...d.auto || {}, state: "waiting", err: "We're finishing your website's setup. It will go online shortly." } });
      await diyMail(env, id, await dmail(env, id, "diyWaiting", { name: String(t.name), code: diyCode(t.num) }, {}, { subject: `${diyCode(t.num)} is waiting: self-edit account not connected`, html: WRAP(`<p style="margin:0">${hesc(t.name)} (${diyCode(t.num)}) is paid for self edit, but it can't be put online by itself: the Studio's database keeps no token for the self-edit websites' Cloudflare account (Client Shared Picaffectz). Keep that account's token in Settings \u2192 Hostings \u2192 Publish from any device; the customer's tracking page then finishes it.</p>`) }), null);
    }
    return err(409, "Your website is paid and queued. We're finishing its setup and it will go online shortly.");
  }
  const now = (/* @__PURE__ */ new Date()).toISOString(), email = String(t.email).toLowerCase(), api = new URL(req.url).origin;
  if (op === "start") {
    let site = String(d.auto?.site || "");
    if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(site)) {
      const base = (String(t.name || "site").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32) || "site").replace(/^-/, "");
      for (let i = 0; i < 50; i++) {
        const c = i ? base + "-" + (i + 1) : base;
        const used = await env.DB.prepare("select 1 from members where scope = ? limit 1").bind("site:" + c).first() || await env.DB.prepare("select 1 from workers where worker = ? or worker like ? limit 1").bind(c, "%/" + c + "@%").first();
        if (!used) {
          site = c;
          break;
        }
      }
      if (!site) return err(409, "Couldn't find a free name for the website.");
    }
    await env.DB.prepare("insert into members (scope, email, role) values (?, ?, 'owner') on conflict (scope, email) do update set role = 'owner'").bind("site:" + site, email).run();
    for (const e of await studioOwners(env, id)) await env.DB.prepare("insert into members (scope, email, role) values (?, ?, 'owner') on conflict (scope, email) do nothing").bind("site:" + site, e).run();
    await markStudioAccess(env, "site:" + site, (await studioOwners(env, id)).filter((e) => e !== email));
    await env.DB.prepare("insert into workers (worker, scope) values (?, ?) on conflict (worker) do update set scope = excluded.scope").bind(A.main ? site : A.acct + "/" + site + "@site:" + site, "site:" + site).run();
    await diySet(env, id, t.num, { site, account: A.acct, service: site, auto: { state: "building", pct: Math.max(2, +d.auto?.pct || 0), step: "Starting", site, at: d.auto?.at || now } });
    return json({ ok: true, site, worker: site, account: A.acct, main: A.main, api, email, token: await sessionFor(env, email) });
  }
  if (op === "db") {
    const site = String(d.auto?.site || "");
    if (!site) return err(409, "Start first.");
    if (!A.main) return diyAcctDb(env, id, t, d, A);
    const cfx = async (path, init = {}) => {
      const r = await fetch("https://api.cloudflare.com/client/v4/accounts/" + env.CF_ACCOUNT + path, { ...init, headers: { Authorization: "Bearer " + env.CF_TOKEN, ...init.headers || {} } });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.success) throw new Error(j?.errors?.[0]?.message || "Cloudflare answered " + r.status);
      return j.result;
    };
    try {
      if (env[siteDbBinding(site)]) return json({ ok: true, bound: true });
      const name = siteDbName(site);
      let db = (await cfx(`/d1/database?name=${encodeURIComponent(name)}`) || []).find((x) => x.name === name);
      if (!db) db = await cfx("/d1/database", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
      const st = await cfx(`/workers/scripts/${CFDB_WORKER_NAME}/settings`);
      const keep = (Array.isArray(st?.bindings) ? st.bindings : []).filter((b) => b?.name !== siteDbBinding(site)).map((b) => b?.type === "secret_text" || b?.type === "secret_key" ? { type: "inherit", name: b.name } : b);
      const fd = new FormData();
      fd.append("settings", new Blob([JSON.stringify({ bindings: [...keep, { type: "d1", name: siteDbBinding(site), id: db.uuid }] })], { type: "application/json" }));
      await cfx(`/workers/scripts/${CFDB_WORKER_NAME}/settings`, { method: "PATCH", body: fd });
      await diySet(env, id, t.num, { auto: { ...d.auto || {}, ownDb: db.uuid } });
      return json({ ok: true, bound: false });
    } catch (e) {
      return err(502, "The website's own database couldn't be made: " + String(e?.message || e).slice(0, 200));
    }
  }
  if (op === "dbstate") {
    if (!A.main) {
      const api2 = String(d.auto?.api || ""), need = +d.auto?.need || 0;
      if (!api2) return json({ bound: false });
      const h = await fetch(api2 + "/?t=" + Date.now(), { cache: "no-store" }).then((r) => r.json()).catch(() => null);
      return json({ bound: (+h?.sites || 0) >= need });
    }
    return json({ bound: !!env[siteDbBinding(String(d.auto?.site || ""))] });
  }
  if (op === "bridge") {
    const site = String(d.auto?.site || ""), b = q.b && typeof q.b === "object" ? q.b : {};
    if (A.main || !site || !d.auto?.api) return err(409, "Not on another account.");
    if (!d.auto?.ownDb) return err(409, "Its own database isn't made yet.");
    if (!["list", "meta", "get", "put", "delete"].includes(String(b.op))) return err(403, "Not allowed.");
    return cfxDbCall(env, { ...b, account: A.acct, site, api: String(d.auto.api) });
  }
  if (op === "dbready") {
    if (!A.main) {
      await diySet(env, id, t.num, { auto: { ...d.auto || {}, db: "own" } });
      return json({ ok: true });
    }
    const site = String(d.auto?.site || "");
    if (!site || !env[siteDbBinding(site)]) return err(409, "Not connected yet.");
    await siteDbOf(env, site);
    await env.RAW.prepare("insert into site_dbs (site, state, at) values (?, 'ready', ?) on conflict (site) do update set state = 'ready', at = excluded.at").bind(site, now).run();
    return json({ ok: true });
  }
  if (op === "dbnote") {
    const note = String(q.note || "").slice(0, 300) || "Its own database wasn't ready in time.";
    await diySet(env, id, t.num, { auto: { ...d.auto || {}, dbNote: d.auto?.dbNote || note } });
    return json({ ok: true });
  }
  if (op === "progress") {
    if (d.auto?.state === "done") return json({ ok: true });
    await diySet(env, id, t.num, { auto: { ...d.auto || {}, state: "building", pct: Math.max(0, Math.min(99, Math.round(+q.pct || 0))), step: String(q.step || "").slice(0, 120), err: "" } });
    return json({ ok: true });
  }
  if (op === "fail") {
    await diySet(env, id, t.num, { auto: { ...d.auto || {}, state: "failed", err: String(q.err || "").slice(0, 300) } });
    return json({ ok: true });
  }
  if (op === "done") {
    const site = String(d.auto?.site || ""), url = String(q.url || ""), admin = String(q.admin || "");
    if (!site || !/^https:\/\//.test(url)) return err(400, "Not finished yet.");
    if (!d.auto?.ownDb || !/^https:\/\//.test(String(d.auto?.api || ""))) return err(409, "Its own database isn't made yet.");
    const content = q.content && typeof q.content === "object" ? q.content : null;
    const raw = content ? JSON.stringify(content) : "";
    if (raw.length > 8e6) return err(413, "The website's content is too large.");
    await diySet(env, id, t.num, { url }).catch(() => null);
    let subWhy = "";
    let sub = await subEnsure(env, id, t.num, (w) => {
      subWhy = w;
    }).catch((e) => {
      subWhy = "error: " + String(e?.message || e).slice(0, 160);
      return "";
    }), shown = sub ? `https://${sub}/` : url;
    let pid = String(d.project || "");
    const idx = await studioIndex(env, id).catch(() => null);
    if (idx && !pid) {
      pid = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      const meta = { id: pid, name: String(t.name || site).slice(0, 120), template: String(t.kind), category: idx.categories?.[0]?.id || "", client: String(t.name || "").slice(0, 120), notes: "Made by itself from " + diyCode(t.num) + " (self edit)", status: "published", createdAt: now, updatedAt: now, contentAt: now, version: 1, summary: String(q.summary || "").slice(0, 300), exports: [{ at: now, version: 1, kind: "cloudflare", note: "DIY self edit", target: site }], diy: { num: t.num, plan: "self" }, host: { kind: "cloudflare", siteId: site, siteName: site, url: shown, account: A.acct, cf: { api: String(d.auto?.api || ""), site } }, pay: diyPayNote(d) };
      idx.projects = [meta, ...Array.isArray(idx.projects) ? idx.projects : []];
      await writeFile(env, "studio:" + id, "studio.json", new TextEncoder().encode(JSON.stringify(idx, null, 2)));
    }
    if (t.qid) await env.DB.prepare("update design_queries set status = 'done' where studio = ? and id = ?").bind(id, t.qid).run().catch(() => {
    });
    const dd = await diySet(env, id, t.num, { project: pid || null, confirmedAt: d.confirmedAt || now, deployedAt: d.deployedAt || now, approvedAt: d.approvedAt || now, url, ...admin ? { admin } : {}, auto: { ...d.auto || {}, state: "done", pct: 100, step: "Online", err: "" } }) || {};
    if (!sub) {
      sub = await subEnsure(env, id, t.num, (w) => {
        subWhy = w;
      }).catch((e) => {
        subWhy = "error: " + String(e?.message || e).slice(0, 160);
        return "";
      });
      if (sub) shown = `https://${sub}/`;
      else if (subWhy && subWhy !== "addresses are off" && subWhy !== "own domain connected") await diySet(env, id, t.num, { auto: { ...dd.auto || {}, subNote: subWhy } }).catch(() => null);
    }
    const code = diyCode(t.num), E2 = await studioMails(env, id).catch(() => null), sn = oneLine(String(E2?.name || "")) || "our studio";
    await diyMail(
      env,
      id,
      await dmail(env, id, "diyOnlineOwner", { name: String(t.name), code, url: String(shown) }, {}, { subject: `${code} is online by itself: ${t.name}`.slice(0, 150), html: WRAP(`<p style="margin:0 0 12px"><b>${hesc(t.name)}</b> (${code}, self edit) was built and published by itself at <a href="${hesc(shown)}">${hesc(shown)}</a>. It's now a project in your Studio.</p>`) }),
      { to: String(t.email), ...await dmail(env, id, "diyOnline", { name: String(t.name), code, url: String(shown), admin: dd.admin ? subMove(String(dd.admin), sub ? shown : "") : "", studio: sn }, { adminnote: dd.admin ? `<p style="margin:0 0 12px">Edit it from your admin page: <a href="${hesc(subMove(String(dd.admin), sub ? shown : ""))}">${hesc(subMove(String(dd.admin), sub ? shown : ""))}</a> (sign in with this email). You can connect your own domain there, under Settings \u2192 Your domain.</p>` : "" }, { subject: `Your website is online: ${t.name}`.slice(0, 150), html: WRAP(`<p style="margin:0 0 12px">Your website <b>${hesc(t.name)}</b> is online at <a href="${hesc(shown)}">${hesc(shown)}</a>.</p>${dd.admin ? `<p style="margin:0 0 12px">Edit it from your admin page: <a href="${hesc(subMove(String(dd.admin), sub ? shown : ""))}">${hesc(subMove(String(dd.admin), sub ? shown : ""))}</a> (sign in with this email). You can connect your own domain there, under Settings \u2192 Your domain.</p>` : ""}<p style="margin:0">\u2014 ${hesc(sn)}</p>`) }) }
    ).catch(() => {
    });
    return json({ ok: true, project: pid });
  }
  return err(400, "Unknown step.");
}
async function diyChoose(env, id, req) {
  await ensure(env);
  const q = await req.json().catch(() => ({})), t = await diyByKey(env, id, q);
  if (!t) return err(404, "We couldn't find that. Open your tracking page again.");
  if (q.op === "release") {
    const d = diyData(t), ok = d.paidAt && d.plan === "studio" && d.approvedAt && !(d.upgradedAt && String(d.approvedAt) <= String(d.upgradedAt));
    if (!ok) return err(409, "Your website isn't ready for release yet.");
    if (d.releasedAt) return json({ ok: true, again: true });
    const at = (/* @__PURE__ */ new Date()).toISOString();
    await diySet(env, id, t.num, { releasedAt: at });
    await diyMail(env, id, await dmail(env, id, "diyReleased", { name: String(t.name), code: diyCode(t.num), email: String(t.email), url: d.url ? String(d.url) : "" }, {}, { subject: `${diyCode(t.num)} submitted for release: ${t.name}`.slice(0, 150), html: WRAP(`<p style="margin:0">${hesc(t.name)} (${diyCode(t.num)}, ${hesc(String(t.email))}) submitted their website for release${d.url ? `: <a href="${hesc(d.url)}">${hesc(d.url)}</a>` : ""}.</p>`) }), null);
    return json({ ok: true, released: at });
  }
  const c = q.choice === "studio" || q.choice === "self" ? q.choice : null;
  if (!c) return err(400, "Choose one.");
  if (diyData(t).paidAt) return err(409, "This is already decided.");
  await diySet(env, id, t.num, { choice: c, choiceAt: (/* @__PURE__ */ new Date()).toISOString() });
  return json({ ok: true, choice: c });
}
async function diyNote(env, id, req) {
  await ensure(env);
  const q = await req.json().catch(() => ({})), t = await diyByKey(env, id, q);
  if (!t) return err(404, "We couldn't find that. Open your tracking page again.");
  const d = diyData(t);
  if (d.declinedAt) return err(410, "This project has been declined.");
  if (!d.paidAt) return err(409, "Change requests start once you have paid.");
  const body = String(q.body || "").replace(/\u0000/g, "").trim().slice(0, 2e3);
  if (body.length < 3) return err(400, "Write what you'd like changed.");
  if (d.declinedAt) return err(410, "This project has been declined.");
  const n = await env.DB.prepare("select count(*) n from diy_notes where studio = ? and num = ? and who = 'customer'").bind(id, t.num).first(), max = diyMax(d);
  if ((n?.n || 0) >= max) return err(409, `You've used all ${max} change requests. You can get ${DIY_MORE.requests} more on your tracking page.`);
  const got = diyFilesIn(q.files, 3);
  if (typeof got === "string") return err(400, got);
  const ins = await env.DB.prepare("insert into diy_notes (studio, num, who, body, at) values (?, ?, 'customer', ?, ?) returning id").bind(id, t.num, body, (/* @__PURE__ */ new Date()).toISOString()).first();
  if (got.length && ins?.id) {
    const exp = new Date(Date.now() + DIY_FILE_DAYS * 864e5).toISOString();
    for (let i = 0; i < got.length; i++) await writeFile(env, "diy:" + id, `note/${t.num}/${ins.id}/${i}`, got[i].bytes);
    const fresh = diyData(await env.DB.prepare("select data from diy_track where studio = ? and num = ?").bind(id, t.num).first());
    await diySet(env, id, t.num, { noteFiles: { ...fresh.noteFiles || {}, [ins.id]: got.map((f) => ({ name: f.name, size: f.bytes.length, type: f.type, kind: "other", exp })) } });
  }
  const left = max - (n?.n || 0) - 1;
  await diyMail(env, id, await dmail(env, id, "diyChange", { name: String(t.name), code: diyCode(t.num), email: String(t.email), n: String((n?.n || 0) + 1), max: String(max), left: String(left), files: String(got.length) }, { note: `<blockquote style="margin:0 0 12px;padding:8px 12px;border-left:3px solid #2b50e6;background:#f5f7ff">${hesc(body).replace(/\n/g, "<br>")}</blockquote>` }, { subject: `${diyCode(t.num)}: change request ${(n?.n || 0) + 1} of ${max} (${t.name})${got.length ? ` with ${got.length} file${got.length === 1 ? "" : "s"}` : ""}`.slice(0, 150), html: WRAP(`<p style="margin:0 0 10px"><b>${hesc(t.name)}</b> (${diyCode(t.num)}, ${hesc(String(t.email))}) asks:</p><blockquote style="margin:0 0 12px;padding:8px 12px;border-left:3px solid #2b50e6;background:#f5f7ff">${hesc(body).replace(/\n/g, "<br>")}</blockquote><p style="margin:0;color:#555">${left} request${left === 1 ? "" : "s"} left. Reply from the project: Publish & tools \u2192 DIY settings.</p>`) }), null);
  return json({ ok: true, left });
}
var DIY_BRIEF = { files: 6, each: 8e6, total: 2e7 };
var DIY_FILE_DAYS = 3;
var DIY_MORE = { price: 999, requests: 3 };
var diyMax = (d) => DIY_NOTES_MAX + (+d?.extraReq || 0);
function diyFilesIn(list, max) {
  const files = (Array.isArray(list) ? list : []).slice(0, max + 1);
  if (files.length > max) return `Send at most ${max} files.`;
  const got = [];
  let total = 0;
  for (const f of files) {
    let bytes;
    try {
      bytes = Uint8Array.from(atob(String(f?.data || "")), (c) => c.charCodeAt(0));
    } catch {
      return "A file couldn't be read. Choose it again.";
    }
    const name = oneLine(String(f?.name || "file")).replace(/[\\/:*?"<>|]+/g, "_").slice(0, 120) || "file";
    if (!bytes.length) return `\u201C${name}\u201D is empty.`;
    if (bytes.length > DIY_BRIEF.each) return `\u201C${name}\u201D is larger than ${DIY_BRIEF.each / 1e6} MB.`;
    total += bytes.length;
    if (total > DIY_BRIEF.total) return `The files come to more than ${DIY_BRIEF.total / 1e6} MB together.`;
    got.push({ name, type: String(f?.type || "").slice(0, 100), kind: f?.kind === "sheet" ? "sheet" : "other", bytes });
  }
  return got;
}
var delPrefix = async (env, scope, pre) => {
  for (const tb of ["chunks", "files"]) await env.DB.prepare(`delete from ${tb} where scope = ? and substr(path, 1, ?) = ?`).bind(scope, pre.length, pre).run();
};
async function diyExpire(env, id, num3, d) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  let changed = false;
  const old = (f) => !f.gone && f.exp && String(f.exp) <= now;
  if (Array.isArray(d.brief?.files) && d.brief.files.some(old)) {
    for (let i = 0; i < d.brief.files.length; i++) if (old(d.brief.files[i])) {
      await delPrefix(env, "diy:" + id, `brief/${num3}/${i}`);
      d.brief.files[i] = { ...d.brief.files[i], gone: true };
    }
    changed = true;
  }
  for (const [nid, list] of Object.entries(d.noteFiles || {})) if (list.some(old)) {
    for (let i = 0; i < list.length; i++) if (old(list[i])) {
      await delPrefix(env, "diy:" + id, `note/${num3}/${nid}/${i}`);
      list[i] = { ...list[i], gone: true };
    }
    changed = true;
  }
  return changed ? await diySet(env, id, num3, { brief: d.brief, noteFiles: d.noteFiles }) || d : d;
}
var fileMeta = (f) => ({ name: String(f.name || "file"), size: +f.size || 0, type: String(f.type || ""), kind: f.kind === "sheet" ? "sheet" : "other", exp: String(f.exp || ""), gone: !!f.gone });
var b64of = (b) => {
  let s = "";
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  return btoa(s);
};
var briefOut = (d) => d?.brief?.at ? { at: String(d.brief.at), body: String(d.brief.body || ""), files: (Array.isArray(d.brief.files) ? d.brief.files : []).map(fileMeta) } : null;
async function diyBrief(env, id, req) {
  await ensure(env);
  const q = await req.json().catch(() => ({})), t = await diyByKey(env, id, q);
  if (!t) return err(404, "We couldn't find that. Open your tracking page again.");
  const d = diyData(t);
  if (!d.confirmedAt && !(d.paidAt && d.plan === "studio")) return err(409, "We haven't confirmed your design yet. You can send your details once we have.");
  if (d.plan === "self" || !d.plan && d.choice === "self") return err(409, "You're editing this website yourself, so there's nothing to send us.");
  if (d.declinedAt) return err(410, "This project has been declined.");
  if (d.brief?.at) return err(409, "Your content is already with us and can't be changed. To send more documents, attach them to a change request.");
  const body = String(q.body || "").replace(/\u0000/g, "").trim().slice(0, 2e4);
  const got = diyFilesIn(q.files, DIY_BRIEF.files);
  if (typeof got === "string") return err(400, got);
  if (!got.some((f) => f.kind === "sheet")) return err(400, "Add your website details document (the filled-in details sheet).");
  const scope = "diy:" + id, pre = `brief/${t.num}/`, at = (/* @__PURE__ */ new Date()).toISOString(), exp = new Date(Date.now() + DIY_FILE_DAYS * 864e5).toISOString();
  await delPrefix(env, scope, pre);
  for (let i = 0; i < got.length; i++) await writeFile(env, scope, pre + i, got[i].bytes);
  const meta = got.map((f) => ({ name: f.name, size: f.bytes.length, type: f.type, kind: f.kind, exp }));
  await diySet(env, id, t.num, { brief: { at, body, files: meta } });
  const code = diyCode(t.num);
  await diyMail(env, id, await dmail(env, id, "diyContent", { name: String(t.name), code, email: String(t.email), files: String(meta.length), names: meta.map((f) => f.name).join(", "), days: String(DIY_FILE_DAYS) }, { note: body ? `<blockquote style="margin:0 0 12px;padding:8px 12px;border-left:3px solid #2b50e6;background:#f5f7ff;white-space:pre-wrap">${hesc(body.slice(0, 3e3))}</blockquote>` : "" }, { subject: `${code}: sent their content (${t.name})`.slice(0, 150), html: WRAP(`<p style="margin:0 0 10px"><b>${hesc(t.name)}</b> (${code}, ${hesc(String(t.email))}) sent their content for the website: ${meta.length} file${meta.length === 1 ? "" : "s"} (${meta.map((f) => hesc(f.name)).join(", ")}). The files are kept for ${DIY_FILE_DAYS} days.</p>${body ? `<blockquote style="margin:0 0 12px;padding:8px 12px;border-left:3px solid #2b50e6;background:#f5f7ff;white-space:pre-wrap">${hesc(body.slice(0, 3e3))}</blockquote>` : ""}<p style="margin:0;color:#555">See it on the project's card in your Studio: Client details.</p>`) }), null);
  return json({ ok: true, brief: briefOut({ brief: { at, body, files: meta } }) });
}
var DBM = {
  studio: [
    { id: "members", label: "People", table: "members", where: "scope = ?", arg: "studio", cols: ["email", "role", "added_at"], search: ["email", "role"], edit: ["role"], add: ["email", "role"], order: "added_at desc" },
    { id: "owners", label: "Project owners", table: "project_owners", where: "scope = ?", arg: "studio", cols: ["project", "email", "at"], search: ["project", "email"], edit: ["email"], order: "at desc" },
    { id: "roles", label: "Roles", table: "role_mgmt", where: "scope = ?", arg: "studio", cols: ["role", "updated_at", "updated_by"], search: ["role"], order: "updated_at desc" },
    { id: "files", label: "Files", table: "files", where: "scope = ?", arg: "studio", cols: ["path", "size", "type", "updated_at"], search: ["path", "type"], order: "updated_at desc", files: true },
    { id: "settings", label: "Settings", table: "settings", where: "scope = ?", arg: "studio", cols: ["name", "value", "updated_at"], search: ["name"], edit: ["value"], add: ["name", "value"], order: "updated_at desc", long: ["value"] },
    { id: "approvals", label: "Approvals", table: "approvals", where: "scope = ?", arg: "studio", cols: ["name", "project", "status", "note", "created_at"], search: ["name", "project", "status"], edit: ["status", "note"], order: "created_at desc" },
    { id: "previews", label: "Preview links", table: "previews", where: "scope = ?", arg: "studio", cols: ["name", "project", "live", "updated_at"], search: ["name", "project"], edit: ["live"], order: "updated_at desc" }
  ],
  diy: [
    { id: "submissions", label: "Submissions", table: "design_queries", where: "studio = ?", arg: "studioId", cols: ["id", "name", "kind", "person", "email", "phone", "status", "created_at"], search: ["name", "kind", "person", "email", "phone"], edit: ["name", "person", "email", "phone", "status"], order: "id desc" },
    { id: "tracking", label: "Tracking (DIY numbers)", table: "diy_track", where: "studio = ?", arg: "studioId", cols: ["num", "name", "email", "kind", "data", "updated_at"], search: ["name", "email", "kind"], edit: ["name", "email"], order: "num desc", long: ["data"] },
    { id: "requests", label: "Change requests", table: "diy_notes", where: "studio = ?", arg: "studioId", cols: ["num", "who", "body", "at"], search: ["body", "who"], edit: ["body"], order: "id desc" },
    { id: "drafts", label: "Drafts", table: "design_drafts", where: "studio = ?", arg: "studioId", cols: ["name", "email", "kind", "theme_name", "created_at"], search: ["name", "email", "kind"], order: "created_at desc" },
    { id: "pictures", label: "Pictures", table: "design_pics", where: "studio = ?", arg: "studioId", cols: ["ref", "slot", "idx"], search: ["slot"], order: "ref desc" },
    { id: "documents", label: "Documents", table: "files", where: "scope = ?", arg: "diy", cols: ["path", "size", "type", "updated_at"], search: ["path"], order: "updated_at desc", files: true },
    { id: "payments", label: "Payments", table: "payments", where: "site = ?", arg: "diy", cols: ["order_no", "amount", "status", "created_at"], search: ["order_no", "status"], edit: ["status"], order: "created_at desc" }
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
    { id: "events", label: "Events (analytics)", table: "events", where: "site = ?", arg: "site", cols: ["day", "kind", "key"], search: ["kind", "key", "day"], order: "ts desc" }
  ]
};
var dbmArg = (c, sid, site) => c.arg === "studio" ? "studio:" + sid : c.arg === "diy" ? "diy:" + sid : c.arg === "studioId" ? sid : c.arg === "site" ? site : "site:" + site;
async function dbmDelete(env, grp, c, sid, site, rids) {
  const a = dbmArg(c, sid, site);
  let n = 0;
  for (const rid of rids) {
    if (c.files) {
      const f = await env.DB.prepare(`select scope, path from files where rowid = ? and ${c.where}`).bind(rid, a).first();
      if (f) {
        await env.DB.prepare("delete from chunks where scope = ? and path = ?").bind(f.scope, f.path).run();
        await mediaDrop(env, String(f.scope), [String(f.path)]);
      }
    }
    const r = await env.DB.prepare(`delete from ${c.table} where rowid = ? and ${c.where}`).bind(rid, a).run();
    n += +r?.meta?.changes || 0;
    await env.RAW.prepare("delete from db_expiry where grp = ? and col = ? and site = ? and rid = ?").bind(grp, c.id, site, rid).run().catch(() => {
    });
  }
  return n;
}
async function dbmSweep(env, sid) {
  const due = (await env.RAW.prepare("select grp, col, site, rid from db_expiry where sid = ? and exp <= ? limit 200").bind(sid, (/* @__PURE__ */ new Date()).toISOString()).all().catch(() => ({ results: [] }))).results || [];
  for (const e of due) {
    const c = DBM[e.grp]?.find((x) => x.id === e.col);
    if (c) await dbmDelete(env, e.grp, c, sid, e.site, [+e.rid]).catch(() => {
    });
    else await env.RAW.prepare("delete from db_expiry where grp = ? and col = ? and site = ? and rid = ?").bind(e.grp, e.col, e.site, e.rid).run();
  }
  return due.length;
}
async function dbManage(env, sid, email, b) {
  await ensure(env);
  const swept = await dbmSweep(env, sid);
  const grp = String(b.grp || "");
  if (!DBM[grp]) return err(400, "Which part?");
  const site = grp === "site" ? String(b.site || "") : "";
  if (grp === "site") {
    if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(site)) return err(400, "Which site?");
    const mine = await studioOwnsSite(env, email, site) || !!await env.DB.prepare("select 1 from members where scope = ? and email = ? and role in ('owner', 'partner')").bind("site:" + site, email).first();
    if (!mine) return err(403, "That site isn't one this Studio publishes.");
  }
  const op = String(b.op || "");
  if (op === "counts") {
    const out = {};
    for (const c2 of DBM[grp]) {
      const r = await env.DB.prepare(`select count(*) n from ${c2.table} where ${c2.where}`).bind(dbmArg(c2, sid, site)).first().catch(() => null);
      out[c2.id] = r ? +r.n : -1;
    }
    return json({ counts: out, swept, cols: DBM[grp].map((c2) => ({ id: c2.id, label: c2.label, cols: c2.cols, edit: c2.edit || [], add: c2.add || [], long: c2.long || [] })) });
  }
  const c = DBM[grp].find((x) => x.id === String(b.col || ""));
  if (!c) return err(400, "Which kind of record?");
  const a = dbmArg(c, sid, site), rids = (Array.isArray(b.rids) ? b.rids : []).map((x) => Math.floor(+x)).filter((x) => x > 0).slice(0, 500);
  if (op === "list") {
    const qs = String(b.q || "").trim().slice(0, 100), off = Math.max(0, Math.floor(+b.offset || 0));
    const sw = qs ? " and (" + c.search.map((x) => `cast(${x} as text) like ?`).join(" or ") + ")" : "", sa = qs ? c.search.map(() => `%${qs}%`) : [];
    const total = await env.DB.prepare(`select count(*) n from ${c.table} where ${c.where}${sw}`).bind(a, ...sa).first();
    const rows = (await env.DB.prepare(`select rowid as _rid, ${c.cols.join(", ")} from ${c.table} where ${c.where}${sw} order by ${c.order} limit 50 offset ?`).bind(a, ...sa, off).all()).results || [];
    const ex = /* @__PURE__ */ new Map();
    if (rows.length) for (const e of (await env.RAW.prepare(`select rid, exp from db_expiry where grp = ? and col = ? and site = ? and rid in (${rows.map(() => "?").join(",")})`).bind(grp, c.id, site, ...rows.map((r) => r._rid)).all().catch(() => ({ results: [] }))).results || []) ex.set(+e.rid, String(e.exp));
    return json({ total: +total?.n || 0, rows: rows.map((r) => {
      const o = { _rid: r._rid, _exp: ex.get(+r._rid) || null };
      for (const k of c.cols) {
        const v = r[k];
        o[k] = typeof v === "string" && v.length > 400 ? v.slice(0, 400) + "\u2026" : v;
      }
      return o;
    }) });
  }
  if (op === "get") {
    const r = rids[0] && (c.edit || []).length ? await env.DB.prepare(`select ${(c.edit || []).join(", ")} from ${c.table} where rowid = ? and ${c.where}`).bind(rids[0], a).first() : null;
    return r ? json({ row: r }) : err(404, "That record isn't there any more.");
  }
  if (op === "delete") {
    if (!rids.length) return err(400, "Choose what to delete.");
    if (c.table === "members") {
      const me = (await env.DB.prepare(`select rowid r from members where ${c.where} and email = ?`).bind(a, email).all()).results || [];
      if (me.some((m) => rids.includes(+m.r))) return err(409, "You can't remove yourself here.");
    }
    return json({ ok: true, deleted: await dbmDelete(env, grp, c, sid, site, rids) });
  }
  if (op === "update") {
    const rid = rids[0], set = b.set && typeof b.set === "object" ? b.set : {}, keys = Object.keys(set).filter((k) => (c.edit || []).includes(k));
    if (!rid || !keys.length) return err(400, "Nothing to change.");
    if (c.table === "members" && keys.includes("role") && !/^[a-z][a-z0-9_-]{1,30}$/.test(String(set.role))) return err(400, "That isn't a role.");
    const r = await env.DB.prepare(`update ${c.table} set ${keys.map((k) => `${k} = ?`).join(", ")} where rowid = ? and ${c.where}`).bind(...keys.map((k) => typeof set[k] === "number" ? set[k] : String(set[k] ?? "").slice(0, 1e5)), rid, a).run();
    return json({ ok: true, changed: +r?.meta?.changes || 0 });
  }
  if (op === "add") {
    const v = b.values && typeof b.values === "object" ? b.values : {}, keys = (c.add || []).filter((k) => String(v[k] ?? "").trim() !== "");
    if (!c.add?.length) return err(400, "Records of this kind can't be added here.");
    if (keys.length !== c.add.length) return err(400, `Fill in ${c.add.join(", ")}.`);
    const now = (/* @__PURE__ */ new Date()).toISOString(), scopeCol = c.where.split(" ")[0];
    const extra = c.table === "settings" || c.table === "stock" ? { updated_at: now } : c.table === "members" ? {} : {};
    if (c.table === "members") v.email = String(v.email).trim().toLowerCase();
    const cols = [scopeCol, ...keys, ...Object.keys(extra)], vals = [a, ...keys.map((k) => ["qty", "low"].includes(k) ? Math.floor(+v[k] || 0) : String(v[k]).slice(0, 1e5)), ...Object.values(extra)];
    await env.DB.prepare(`insert or replace into ${c.table} (${cols.join(", ")}) values (${cols.map(() => "?").join(", ")})`).bind(...vals).run();
    return json({ ok: true });
  }
  if (op === "expire") {
    if (!rids.length) return err(400, "Choose the records.");
    const exp = b.exp ? new Date(String(b.exp)) : null;
    if (exp && isNaN(+exp)) return err(400, "That isn't a date.");
    for (const rid of rids) {
      if (exp) await env.RAW.prepare("insert or replace into db_expiry (grp, col, site, rid, exp, sid) values (?, ?, ?, ?, ?, ?)").bind(grp, c.id, site, rid, exp.toISOString(), sid).run();
      else await env.RAW.prepare("delete from db_expiry where grp = ? and col = ? and site = ? and rid = ?").bind(grp, c.id, site, rid).run();
    }
    return json({ ok: true });
  }
  return err(400, "Unknown action.");
}
async function diyStudioPaid(env, sid, t, plan, by, pkg, paid) {
  const d0 = diyData(t), at = (/* @__PURE__ */ new Date()).toISOString();
  const d = await diySet(env, sid, t.num, { plan, choice: plan, choiceAt: d0.choiceAt || at, paidAt: at, ...pkg ? { pkg } : {}, paid: paid ? { ...paid, by } : { amount: 0, gw: "studio", by } }) || {};
  if (plan === "studio") await diyEnsurePreview(env, sid, t, d).catch(() => {
  });
  await diyMarkProjectPaid(env, sid, t.num, d).catch(() => {
  });
  if (plan === "self") {
    if (!d.deployedAt) await diySet(env, sid, t.num, { auto: { state: "queued", pct: 0, step: "Waiting to start", at } });
    if (/^[a-z0-9][a-z0-9-]{0,59}$/.test(String(d.site || ""))) await env.DB.prepare("insert into members (scope, email, role) values (?, ?, 'owner') on conflict (scope, email) do update set role = 'owner'").bind("site:" + d.site, String(t.email).toLowerCase()).run().catch(() => {
    });
  }
  return d;
}
async function diyExtras(env, id, t, d) {
  const notes = ((await env.DB.prepare("select id, who, body, at from diy_notes where studio = ? and num = ? order by id").bind(id, t.num).all()).results || []).map((x) => ({ ...x, files: ((d.noteFiles || {})[x.id] || []).map(fileMeta) }));
  const pv = d.project ? await env.DB.prepare("select token, live from previews where scope = ? and project = ?").bind("studio:" + id, String(d.project)).first().catch(() => null) : null;
  const left = Math.max(0, diyMax(d) - notes.filter((x) => x.who === "customer").length);
  return { notes, left, max: diyMax(d), ...left === 0 ? { more: DIY_MORE } : {}, preview: pv && pv.live ? String(pv.token) : null };
}
async function diyEnsurePreview(env, id, t, d) {
  if (!d.project) return;
  const scope = "studio:" + id;
  if (await env.DB.prepare("select 1 from previews where scope = ? and project = ?").bind(scope, String(d.project)).first()) return;
  const f = await readFile(env, scope, `projects/${d.project}/content.json`).catch(() => null);
  if (!f) return;
  const token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, "0")).join("");
  await env.DB.prepare("insert into previews (token, scope, project, name, template, content, live, created_by, updated_at) values (?, ?, ?, ?, ?, ?, 1, 'diy', ?)").bind(token, scope, String(d.project), String(t.name || "Website"), String(t.kind || ""), new TextDecoder().decode(f.bytes), (/* @__PURE__ */ new Date()).toISOString()).run().catch(() => {
  });
}
var DOMAIN_RE = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
var CC_SLD = /\.(co|com|net|org|gov|edu|ac|ind|gen|firm|res|ltd|plc|me|biz)\.[a-z]{2}$/;
var wholeDomain = (d) => {
  const parts = d.split(".");
  return parts.length === 2 || parts.length === 3 && CC_SLD.test(d);
};
async function cfApi(token, method, path, body) {
  const r = await fetch("https://api.cloudflare.com/client/v4" + path, { method, headers: { Authorization: "Bearer " + token, ...body ? { "Content-Type": "application/json" } : {} }, body: body ? JSON.stringify(body) : void 0 });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j?.success) {
    const e = new Error(String(j?.errors?.[0]?.message || `Cloudflare answered ${r.status}`));
    e.status = r.status;
    e.code = j?.errors?.[0]?.code || 0;
    throw e;
  }
  return j.result;
}
var SUB_RESERVED = /* @__PURE__ */ new Set(["www", "studio", "api", "admin", "app", "apps", "mail", "email", "webmail", "smtp", "imap", "pop", "ftp", "ns1", "ns2", "dns", "mx", "dev", "test", "staging", "beta", "demo", "blog", "shop", "store", "help", "support", "docs", "cdn", "static", "assets", "img", "images", "media", "m", "status", "db", "cf", "dash", "dashboard", "login", "signin", "account", "accounts", "my", "pay", "payments", "billing", "secure", "diy", "track", "picaffectz"]);
async function subZone(env, id) {
  const r = await env.DB.prepare("select value from settings where scope = ? and name = 'subzone'").bind("studio:" + id).first().catch(() => null);
  try {
    const z = r ? JSON.parse(String(r.value || "{}")) : null;
    return z && /^[a-z0-9.-]+\.[a-z]{2,}$/.test(String(z.zone || "")) ? z : null;
  } catch {
    return null;
  }
}
var subSlug = (s) => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "") || "site";
var workersDevHost = (url) => {
  try {
    const h = new URL(String(url || "")).hostname;
    return /\.workers\.dev$/.test(h) ? h : "";
  } catch {
    return "";
  }
};
async function subEnsure(env, id, num3, why) {
  const z = await subZone(env, id);
  if (!z || !num3) {
    why?.(!z ? "addresses are off" : "no number");
    return "";
  }
  const t = await env.DB.prepare("select * from diy_track where studio = ? and num = ?").bind(id, num3).first().catch(() => null);
  const had = await env.DB.prepare("select host, state from subdomains where studio = ? and num = ?").bind(id, num3).first().catch(() => null);
  if (!t || !await diyAlive(env, id, t, await studioIndex(env, id).catch(() => null))) {
    why?.(!t ? "order not found" : "order counted as deleted");
    if (had) await subDrop(env, id, num3);
    return "";
  }
  const d = diyData(t), target = workersDevHost(d.url);
  if (!target) {
    why?.("not on a workers.dev address: " + String(d.url || "none").slice(0, 120));
    return had?.state === "on" ? String(had.host) : "";
  }
  const state = d.domain && typeof d.domain === "object" && d.domain.status === "connected" ? "off" : "on";
  let host = String(had?.host || "");
  if (host) await env.DB.prepare("update subdomains set target = ?, site = ?, state = ? where host = ?").bind(target, String(d.site || ""), state, host).run();
  else {
    const base = subSlug(String(t.name || d.site || ""));
    for (let i = 1; i < 60 && !host; i++) {
      const name = i === 1 ? base : `${base.slice(0, 36)}-${i}`, cand = `${name}.${z.zone}`;
      if (SUB_RESERVED.has(name)) continue;
      const r = await env.DB.prepare("insert into subdomains (host, studio, num, site, target, state, created_at) values (?, ?, ?, ?, ?, ?, ?) on conflict (host) do nothing returning host").bind(cand, id, num3, String(d.site || ""), target, state, (/* @__PURE__ */ new Date()).toISOString()).first().catch(() => null);
      if (r?.host) host = cand;
    }
  }
  if (host) SUB_CACHE.delete(host);
  else why?.("no free name");
  if (host && state !== "on") why?.("own domain connected");
  return host && state === "on" ? host : "";
}
async function subDrop(env, id, num3) {
  for (const r of (await env.DB.prepare("select host from subdomains where studio = ? and num = ?").bind(id, num3).all().catch(() => ({ results: [] }))).results || []) SUB_CACHE.delete(String(r.host));
  await env.DB.prepare("delete from subdomains where studio = ? and num = ?").bind(id, num3).run().catch(() => {
  });
}
async function subFindProject(env, id, pid) {
  const has = (x) => Array.isArray(x?.projects) ? x.projects.find((p) => p && p.id === pid) : null;
  const idx = await studioIndex(env, id).catch(() => null);
  const hit = has(idx);
  if (hit) return hit;
  for (const r of (await env.DB.prepare("select path from files where scope = ? and path like 'users/%/studio.json'").bind("studio:" + id).all().catch(() => ({ results: [] }))).results || []) {
    const f = await readFile(env, "studio:" + id, String(r.path)).catch(() => null);
    if (!f) continue;
    try {
      const h = has(JSON.parse(new TextDecoder().decode(f.bytes)));
      if (h) return h;
    } catch {
    }
  }
  return null;
}
async function subProject(env, id, pid, o = {}) {
  const z = await subZone(env, id);
  if (!z || !/^[\w-]{1,80}$/.test(pid)) return { host: "", state: "" };
  const key = "project:" + pid, had = await env.DB.prepare("select host, state from subdomains where studio = ? and num = 0 and site = ?").bind(id, key).first().catch(() => null);
  const p = await subFindProject(env, id, pid);
  if (!p || p.diy) {
    if (had) {
      await env.DB.prepare("delete from subdomains where host = ?").bind(had.host).run().catch(() => {
      });
      SUB_CACHE.delete(String(had.host));
    }
    return { host: "", state: "" };
  }
  const target = p.host?.kind === "cloudflare" ? workersDevHost(p.host?.url) : "";
  if (!target) return { host: had?.host || "", state: had?.state || "" };
  const chose = o.on === false ? "no" : o.on === true ? "" : had?.state === "no" ? "no" : "";
  const state = chose || (p.host?.domain ? "off" : "on");
  let host = String(had?.host || "");
  const want = o.name ? subSlug(o.name) : "";
  if (host && want && host !== `${want}.${z.zone}`) {
    await env.DB.prepare("delete from subdomains where host = ?").bind(host).run().catch(() => {
    });
    SUB_CACHE.delete(host);
    host = "";
  }
  if (host) await env.DB.prepare("update subdomains set target = ?, state = ? where host = ?").bind(target, state, host).run();
  else {
    const base = want || subSlug(String(p.name || pid));
    for (let i = 1; i < 60 && !host; i++) {
      const name = i === 1 ? base : `${base.slice(0, 36)}-${i}`, cand = `${name}.${z.zone}`;
      if (SUB_RESERVED.has(name)) continue;
      const r = await env.DB.prepare("insert into subdomains (host, studio, num, site, target, state, created_at) values (?, ?, 0, ?, ?, ?, ?) on conflict (host) do nothing returning host").bind(cand, id, key, target, state, (/* @__PURE__ */ new Date()).toISOString()).first().catch(() => null);
      if (r?.host) host = cand;
    }
  }
  if (host) SUB_CACHE.delete(host);
  return { host, state };
}
async function subUrl(env, id, num3, fallback) {
  if (!await subZone(env, id)) return fallback;
  const r = await env.DB.prepare("select host from subdomains where studio = ? and num = ? and state = 'on'").bind(id, num3).first().catch(() => null);
  return r?.host ? `https://${r.host}/` : fallback;
}
async function diyAddr(env, id, num3, d, own = true) {
  if (own && d?.domain && typeof d.domain === "object" && d.domain.status === "connected" && d.domain.name) return `https://www.${d.domain.name}/`;
  return subUrl(env, id, num3, /^https:\/\//.test(String(d?.url || "")) ? String(d.url) : "");
}
var subMove = (link, pretty) => {
  if (!pretty || !link) return link;
  try {
    const a = new URL(link), b = new URL(pretty);
    if (!/\.workers\.dev$/.test(a.hostname)) return link;
    a.protocol = b.protocol;
    a.host = b.host;
    return a.toString();
  } catch {
    return link;
  }
};
async function subBySite(env, site) {
  for (const r of (await env.DB.prepare("select studio, num from subdomains where site = ?").bind(site).all().catch(() => ({ results: [] }))).results || []) await subEnsure(env, String(r.studio), +r.num).catch(() => "");
}
var SUB_CACHE = /* @__PURE__ */ new Map();
var SUB_ZONES = null;
async function subServe(env, req, u) {
  const host = u.hostname.toLowerCase();
  if (!SUB_ZONES || Date.now() - SUB_ZONES.at > 6e4) {
    const rows = (await env.DB.prepare("select value from settings where name = 'subzone'").all().catch(() => ({ results: [] }))).results || [];
    SUB_ZONES = { list: rows.map((r2) => {
      try {
        return String(JSON.parse(String(r2.value || "{}")).zone || "");
      } catch {
        return "";
      }
    }).filter(Boolean), at: Date.now() };
  }
  if (!SUB_ZONES.list.some((z) => host.endsWith("." + z))) return null;
  let hit = SUB_CACHE.get(host);
  if (!hit || Date.now() - hit.at > 6e4) {
    const r2 = await env.DB.prepare("select target, state from subdomains where host = ?").bind(host).first().catch(() => null);
    hit = { target: String(r2?.target || ""), on: r2?.state === "on", at: Date.now() };
    SUB_CACHE.set(host, hit);
  }
  if (!hit.target || !hit.on) return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Website not found</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.5 system-ui,sans-serif;background:#0d1220;color:#dfe4ee;text-align:center;padding:24px}h1{font-size:24px;margin:0 0 8px}p{margin:0;color:#9aa4b8}</style></head><body><main><h1>There's no website here</h1><p>${hesc(host)} isn't in use. If you followed a link, check it with whoever shared it.</p></main></body></html>`, { status: 404, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  const to = new URL(req.url);
  to.protocol = "https:";
  to.hostname = hit.target;
  to.port = "";
  const h = new Headers(req.headers);
  h.delete("host");
  h.set("x-forwarded-host", host);
  h.set("x-forwarded-proto", "https");
  const r = await fetch(to.toString(), { method: req.method, headers: h, body: req.method === "GET" || req.method === "HEAD" ? void 0 : req.body, redirect: "manual" });
  const out = new Headers(r.headers), loc = out.get("location");
  if (loc) out.set("location", loc.split("//" + hit.target).join("//" + host));
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: out });
}
async function subSetup(env, id, req) {
  const z = await subZone(env, id);
  const count2 = async () => +(await env.DB.prepare("select count(*) as n from subdomains where studio = ? and state = 'on'").bind(id).first().catch(() => null))?.n || 0;
  if (req.method === "GET") return json({ zone: z?.zone || "", on: !!z, at: z?.at || null, sites: z ? await count2() : 0, token: !!env.CF_TOKEN });
  const b = await req.json().catch(() => ({})), token = env.CF_TOKEN || "";
  if (!token) return err(409, "This database has no Cloudflare token for its own account (CF_TOKEN), so it can't set up the addresses.");
  const why = (e) => err(502, e?.status === 403 || e?.code === 1e4 || e?.code === 9109 ? "The Cloudflare token this database keeps can't change that domain. Give it Zone \u2192 DNS: Edit and Zone \u2192 Workers Routes: Edit for the domain, then try again." : "Cloudflare said: " + String(e?.message || e).slice(0, 200));
  try {
    if (b.off) {
      if (z?.zoneId) {
        if (z.route) await cfApi(token, "DELETE", `/zones/${z.zoneId}/workers/routes/${z.route}`).catch(() => null);
        if (z.dns) await cfApi(token, "DELETE", `/zones/${z.zoneId}/dns_records/${z.dns}`).catch(() => null);
      }
      await env.DB.prepare("delete from settings where scope = ? and name = 'subzone'").bind("studio:" + id).run();
      SUB_ZONES = null;
      SUB_CACHE.clear();
      return json({ ok: true, on: false });
    }
    const zone = String(b.zone || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^\*\./, "").replace(/\.$/, "");
    if (!DOMAIN_RE.test(zone)) return err(400, "Type the domain like picaffectz.com.");
    const zs = await cfApi(token, "GET", `/zones?name=${encodeURIComponent(zone)}`);
    const zr = zs?.[0];
    if (!zr?.id) return err(404, `${zone} isn't on this database's Cloudflare account. Use a domain that is.`);
    const recs = await cfApi(token, "GET", `/zones/${zr.id}/dns_records?per_page=1000`);
    const wild = (recs || []).find((r) => r.name === "*." + zone);
    let dns = "";
    if (wild && !String(wild.comment || "").startsWith("DIY website addresses")) return err(409, `${zone} already has a wildcard record (*.${zone}). Remove it in Cloudflare first, or use another domain.`);
    if (wild) dns = wild.id;
    else dns = (await cfApi(token, "POST", `/zones/${zr.id}/dns_records`, { type: "AAAA", name: "*", content: "100::", proxied: true, ttl: 1, comment: "DIY website addresses (Picaffectz Studio)" })).id;
    const routes = await cfApi(token, "GET", `/zones/${zr.id}/workers/routes`) || [];
    const has = new Set(routes.map((r) => String(r.pattern)));
    const kept = [];
    for (const n of [...new Set((recs || []).map((r) => String(r.name)))]) {
      if (n === zone || n.startsWith("*") || !n.endsWith("." + zone)) continue;
      kept.push(n);
      if (!has.has(`${n}/*`)) await cfApi(token, "POST", `/zones/${zr.id}/workers/routes`, { pattern: `${n}/*` });
    }
    const pat = `*.${zone}/*`, mine = routes.find((r) => r.pattern === pat);
    if (mine && mine.script && mine.script !== CFDB_WORKER_NAME) return err(409, `${pat} already sends to another Worker (${mine.script}). Remove that route in Cloudflare first.`);
    const route = mine ? mine.id : (await cfApi(token, "POST", `/zones/${zr.id}/workers/routes`, { pattern: pat, script: CFDB_WORKER_NAME })).id;
    const v = { zone, zoneId: zr.id, route, dns, at: (/* @__PURE__ */ new Date()).toISOString() };
    await env.DB.prepare("insert into settings (scope, name, value, updated_at) values (?, 'subzone', ?, ?) on conflict (scope, name) do update set value = excluded.value, updated_at = excluded.updated_at").bind("studio:" + id, JSON.stringify(v), v.at).run();
    SUB_ZONES = null;
    let made = 0;
    for (const r of (await env.DB.prepare("select num from diy_track where studio = ?").bind(id).all().catch(() => ({ results: [] }))).results || []) if (await subEnsure(env, id, +r.num).catch(() => "")) made++;
    const projs = [], seenP = /* @__PURE__ */ new Set(), addP = (x) => {
      for (const p of Array.isArray(x?.projects) ? x.projects : []) if (p?.id && !p.diy && p.host?.kind === "cloudflare" && !seenP.has(p.id)) {
        seenP.add(p.id);
        projs.push(p);
      }
    };
    addP(await studioIndex(env, id).catch(() => null));
    for (const r of (await env.DB.prepare("select path from files where scope = ? and path like 'users/%/studio.json'").bind("studio:" + id).all().catch(() => ({ results: [] }))).results || []) {
      const f = await readFile(env, "studio:" + id, String(r.path)).catch(() => null);
      if (f) try {
        addP(JSON.parse(new TextDecoder().decode(f.bytes)));
      } catch {
      }
    }
    for (const p of projs) if ((await subProject(env, id, String(p.id)).catch(() => ({ state: "" }))).state === "on") made++;
    return json({ ok: true, on: true, zone, sites: made, kept });
  } catch (e) {
    return why(e);
  }
}
async function diyDomain(env, site, p, req) {
  await ensure(env);
  const t = await env.DB.prepare("select * from diy_track where json_extract(data, '$.site') = ? and json_extract(data, '$.declinedAt') is null and ((json_extract(data, '$.plan') = 'self' and json_extract(data, '$.paidAt') is not null) or json_extract(data, '$.approvedAt') is not null) order by num desc limit 1").bind(site).first().catch(() => null);
  const note = t ? null : await env.DB.prepare("select value from settings where scope = ? and name = 'diy'").bind("site:" + site).first().catch(() => null);
  let nd = null;
  try {
    nd = note ? JSON.parse(String(note.value || "{}")) : null;
  } catch {
    nd = null;
  }
  if (!t && nd?.ok) return diyDomainOn(env, site, p, req, { ...nd, domain: nd.domain || null }, async (v) => {
    const cur = await env.DB.prepare("select value from settings where scope = ? and name = 'diy'").bind("site:" + site).first().catch(() => null);
    let o = {};
    try {
      o = JSON.parse(String(cur?.value || "{}"));
    } catch {
      o = {};
    }
    if (v) o.domain = v;
    else delete o.domain;
    await env.DB.prepare("update settings set value = ?, updated_at = ? where scope = ? and name = 'diy'").bind(JSON.stringify(o), (/* @__PURE__ */ new Date()).toISOString(), "site:" + site).run();
    const ord = await env.DB.prepare("select studio, num, data from diy_track where json_extract(data, '$.site') = ?").bind(site).first().catch(() => null);
    if (ord) {
      await diySet(env, String(ord.studio), +ord.num, { domain: v || null }).catch(() => null);
      await subEnsure(env, String(ord.studio), +ord.num).catch(() => "");
    } else await subBySite(env, site).catch(() => {
    });
  });
  if (!t && nd && !nd.ok) return json({ eligible: false, why: "assist" });
  if (!t) {
    const n = Math.floor(+(new URL(req.url).searchParams.get("num") || 0));
    let why = "none";
    if (n > 0) {
      const rows = (await env.DB.prepare("select * from diy_track where num = ?").bind(n).all().catch(() => null))?.results || [];
      const ds = rows.map((r) => diyData(r)), mine = ds.find((x) => x.site === site) || ds.find((x) => !x.site) || ds[0];
      if (mine) why = mine.site && mine.site !== site ? "other" : mine.declinedAt ? "declined" : mine.approvedAt || mine.paidAt && mine.plan === "self" ? "unlinked" : !mine.paidAt ? "unpaid" : "assist";
    }
    return json({ eligible: false, why });
  }
  const td = diyData(t);
  return diyDomainOn(env, site, p, req, { ...td, url: await diyAddr(env, String(t.studio), +t.num, td, false).catch(() => td.url) || td.url }, async (v) => {
    await diySet(env, t.studio, t.num, { domain: v });
    await subEnsure(env, String(t.studio), +t.num).catch(() => "");
  });
}
async function diyDomainKey(env, id, req) {
  await ensure(env);
  const q = await req.json().catch(() => ({})), t = await diyByKey(env, id, q);
  if (!t) return err(404, "We couldn't find your website. Open your tracking page again.");
  const d = diyData(t), op = ["add", "check", "remove"].includes(q.op) ? String(q.op) : "";
  if (d.declinedAt) return json({ eligible: false, why: "declined" });
  if (!(d.plan === "self" && d.paidAt || d.approvedAt)) return json({ eligible: false, why: d.paidAt ? "assist" : "unpaid" });
  if (!d.service || !(d.site || d.url)) return json({ eligible: false, why: "unlinked" });
  const inner = new Request("https://x/dqd" + (op ? "/" + op : ""), { method: op ? "POST" : "GET", ...op ? { body: JSON.stringify({ domain: q.domain }) } : {} });
  return diyDomainOn(env, String(d.site || ""), "/dqd" + (op ? "/" + op : ""), inner, { ...d, url: await diyAddr(env, id, +t.num, d, false).catch(() => d.url) || d.url }, async (v) => {
    await diySet(env, id, +t.num, { domain: v });
    await subEnsure(env, id, +t.num).catch(() => "");
  });
}
async function diyDomainOn(env, _site, p, req, d, keep) {
  const acct = String(d.account || env.CF_ACCOUNT || ""), token = otherToken(env, acct) || (acct && acct === env.CF_ACCOUNT ? env.CF_TOKEN || "" : "");
  const dom = d.domain && typeof d.domain === "object" ? d.domain : null;
  const say = (x = dom) => json({ eligible: true, ready: !!token && !!d.service, domain: x || null, url: d.url || "" });
  if (p === "/dqd" && req.method === "GET") return say();
  if (!token || !d.service) return err(409, "Connecting a domain isn't available for this website yet. Ask us to switch it on.");
  const set = async (v) => {
    await keep(v);
    return say(v);
  };
  const attach = async (name, zoneId) => {
    for (const hn of [name, "www." + name]) await cfApi(token, "PUT", `/accounts/${acct}/workers/domains`, { environment: "production", hostname: hn, service: d.service, zone_id: zoneId });
    return set({ name, zoneId, status: "connected", at: (/* @__PURE__ */ new Date()).toISOString() });
  };
  try {
    if (p === "/dqd/add" && req.method === "POST") {
      if (dom?.status === "connected") return err(409, "Remove the domain you have first.");
      const b = await req.json().catch(() => ({})), name = String(b.domain || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "").replace(/\.$/, "");
      if (!DOMAIN_RE.test(name)) return err(400, "That doesn't look like a domain. Type it like example.com.");
      if (!wholeDomain(name)) return err(400, "Use your main domain, like example.com (www is added by itself).");
      const have = await cfApi(token, "GET", `/zones?name=${encodeURIComponent(name)}`);
      if (have?.length && have[0].id !== dom?.zoneId) return err(409, "That domain is already set up with us for another website. Contact us if it's yours.");
      if (dom?.status === "pending" && dom.zoneId && dom.name !== name) await cfApi(token, "DELETE", `/zones/${dom.zoneId}`).catch(() => null);
      const z = have?.[0] || await cfApi(token, "POST", "/zones", { name, account: { id: acct }, type: "full", jump_start: true });
      if (z.status === "active") return attach(name, z.id);
      return set({ name, zoneId: z.id, ns: z.name_servers || [], registrar: String(z.original_registrar || "").slice(0, 80), was: (z.original_name_servers || []).slice(0, 4), status: "pending", at: (/* @__PURE__ */ new Date()).toISOString() });
    }
    if (p === "/dqd/check" && req.method === "POST") {
      if (!dom?.zoneId || dom.status !== "pending") return say();
      await cfApi(token, "PUT", `/zones/${dom.zoneId}/activation_check`).catch(() => null);
      const z = await cfApi(token, "GET", `/zones/${dom.zoneId}`);
      return z.status === "active" ? attach(dom.name, dom.zoneId) : say({ ...dom, checked: (/* @__PURE__ */ new Date()).toISOString() });
    }
    if (p === "/dqd/remove" && req.method === "POST") {
      if (dom?.status === "pending" && dom.zoneId) await cfApi(token, "DELETE", `/zones/${dom.zoneId}`).catch(() => null);
      if (dom?.status === "connected") {
        for (const x of await cfApi(token, "GET", `/accounts/${acct}/workers/domains?service=${encodeURIComponent(d.service)}`) || []) if (x.hostname === dom.name || x.hostname === "www." + dom.name) await cfApi(token, "DELETE", `/accounts/${acct}/workers/domains/${x.id}`);
      }
      return set(null);
    }
  } catch (e) {
    return err(502, e?.status === 403 || e?.code === 1e4 ? "Our Cloudflare account doesn't allow adding domains right now. Contact us." : "Cloudflare said: " + String(e?.message || e).slice(0, 200));
  }
  return err(404, "Not found.");
}
async function dqSubmit(env, id, req, ctx) {
  await ensure(env);
  const raw = await req.text();
  if (raw.length > 32e5) return err(413, "That is too big. Use smaller pictures or a smaller PDF.");
  let q;
  try {
    q = JSON.parse(raw || "{}");
  } catch {
    return err(400, "Couldn't read the request.");
  }
  if (q.website) return json({ ok: true });
  if (!await env.DB.prepare("select 1 from members where scope = ? limit 1").bind("studio:" + id).first()) return err(404, "Not found.");
  const ip = req.headers.get("cf-connecting-ip") || "x";
  if (!await dqRate(env, "dq:" + id, 30, 3600) || !await dqRate(env, "dqip:" + ip, 6, 3600)) return err(429, "Too many requests just now. Please try again in a little while.");
  const kind = DQ_KINDS.includes(q.kind) ? q.kind : "", person = clip(q.person, 80), phone = clip(q.phone, 30), email = clip(q.email, 120), note = clip(q.note, 1e3), name = clip(q.name, 120);
  if (!kind || !name) return err(400, "Something is missing from the design. Please start again.");
  if (!person) return err(400, "Please tell us your name.");
  if (!EMAIL_RE.test(email)) return err(400, email ? "That email address doesn't look right." : "Please give your email address.");
  const em = emailKey(email), [oexp, osig] = String(q.otp || "").split("."), [sexp, ssig] = String(q.skip || "").split(".");
  const okOtp = !!em && +oexp > Date.now() && osig === b64u(await hmac(env.SECRET, "dqotp:" + id + ":" + em + ":" + oexp));
  const okSkip = !okOtp && !!em && +sexp > Date.now() && ssig === b64u(await hmac(env.SECRET, "dqskip:" + id + ":" + em + ":" + sexp));
  const byMember = !okOtp && !okSkip && !!await roleOf(env, "studio:" + id, await who(env, req));
  if (!okOtp && !okSkip && !byMember) return err(403, "Please confirm your email address with the code we send you.");
  const answers = dqStrings(q.answers, 110, 3e3), copy = dqCopy(q.copy);
  const draftId = String(q.draft || "").replace(/[^a-z0-9_-]/gi, "").slice(0, 40);
  if (draftId) answers.draftid = draftId;
  answers.emailverified = okOtp ? "yes" : byMember ? "studio" : "no";
  if (typeof q.answers?.doctext === "string" && q.answers.doctext.trim()) answers.doctext = q.answers.doctext.slice(0, 12e3);
  if (typeof q.answers?.docsec === "string" && q.answers.docsec.length <= 9e3) {
    try {
      if (JSON.parse(q.answers.docsec)) answers.docsec = q.answers.docsec;
    } catch {
    }
  }
  if (answers.doclink && !/^https?:\/\//i.test(answers.doclink)) delete answers.doclink;
  let logo = "";
  if (typeof q.logo === "string" && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(q.logo) && q.logo.length <= 16e4) logo = q.logo;
  let pdf = "", pdfName = "";
  if (q.pdf && typeof q.pdf.b64 === "string") {
    if (!/^JVBER/.test(q.pdf.b64) || q.pdf.b64.length > 17e5 || !/^[A-Za-z0-9+/=]+$/.test(q.pdf.b64)) return err(400, "The menu must be a PDF under 1.2 MB.");
    pdf = q.pdf.b64;
    pdfName = clip(q.pdf.name, 100) || "menu.pdf";
  }
  const made = await env.DB.prepare("insert into design_queries (studio, name, kind, person, phone, email, note, answers, copy, logo, pdf_name, pdf, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) returning id").bind(id, name, kind, person, phone, email, note, JSON.stringify(answers), JSON.stringify(copy), logo, pdfName, pdf, (/* @__PURE__ */ new Date()).toISOString()).first();
  if (made?.id && q.pics && typeof q.pics === "object") {
    const rows = [];
    let total = 0;
    for (const slot of ["photo", "banner", "bimage", "photos"]) for (const [i, d] of (Array.isArray(q.pics[slot]) ? q.pics[slot] : []).slice(0, 4).entries()) {
      if (typeof d === "string" && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(d) && d.length <= 19e4 && total + d.length <= 7e5) {
        total += d.length;
        rows.push([slot, i, d]);
      }
    }
    if (rows.length) await env.DB.batch(rows.map(([slot, i, d]) => env.DB.prepare("insert or replace into design_pics (studio, ref, slot, idx, data) values (?, ?, ?, ?, ?)").bind(id, made.id, slot, i, d))).catch(() => {
    });
  }
  if (draftId) await env.DB.prepare("delete from design_drafts where studio = ? and id = ?").bind(id, draftId).run().catch(() => {
  });
  if (made?.id) await diyBackfill(env, id).catch(() => {
  });
  const num3 = made?.id ? +((await env.DB.prepare("select num from diy_track where studio = ? and qid = ?").bind(id, made.id).first().catch(() => null))?.num || 0) : 0;
  const tk = num3 ? await diyKey(env, id, num3, email) : "", origin = httpsOrigin(req);
  if (num3 && origin) await diySet(env, id, num3, { origin }).catch(() => {
  });
  const mail = (async () => {
    let said = "";
    try {
      const owners = ((await env.DB.prepare("select email from members where scope = ? and role in ('owner', 'partner') order by role = 'owner' desc limit 3").bind("studio:" + id).all()).results || []).map((r) => r.email);
      if (!owners.length) said = "Not emailed: no owner address.";
      else if (!env.RESEND_API_KEY || !env.MAIL_FROM) said = "Not emailed: email (Resend) isn't set up on this database.";
      else {
        const rows = [["Name", person], ["Phone", phone], ["Email", email], ["Type", DQ_LABEL[kind]], ["Website name", name], ["What they do", answers.about || ""], ["City", answers.city || ""], ["Pages", answers.pages || ""], ["Feel", answers.style || ""], ["Colour", answers.colour || ""], ["Items", (answers.items || "").replace(/\n/g, ", ")], ["Visitors can", answers.goal || ""], ["Hours", answers.hours || ""], ["Address", answers.address || ""], ["Their document", answers.doc || ""], ["Document link", answers.doclink || ""], ["Chosen look", [answers.theme, answers.accent, answers.mode].filter(Boolean).join(" \xB7 ")], ["Note", note]];
        const table = `<table style="border-collapse:collapse;margin:0 0 14px">${rows.filter(([, v]) => v).map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#666;vertical-align:top">${hesc(k)}</td><td style="padding:4px 0">${hesc(v).replace(/\n/g, "<br>")}</td></tr>`).join("")}</table>`;
        const E2 = await studioMails(env, id), M = studioMail(E2, "diyRequest", { person, email, phone, name, type: DQ_LABEL[kind] || kind, studio: oneLine(String(E2?.name || "")) }, { details: table }, { subject: `New website request: ${name} (${DQ_LABEL[kind]})`.slice(0, 150), html: WRAP(`<p style="margin:0 0 12px"><b>${hesc(person)}</b> designed a website on your DIY Studio page and wants to take it forward.</p>${table}<p style="margin:0;color:#666">Open Projects \u2192 DIY Studio Query in your Studio to see the preview.${pdf ? " A menu PDF is attached to the request there." : ""}</p>`) });
        await sendMail(env, owners, M.subject, M.html, EMAIL_RE.test(email) ? email : void 0, M.from);
      }
    } catch (e) {
      said = "Not emailed: " + String(e?.message || e).slice(0, 200);
    }
    if (said && made?.id) await env.DB.prepare("update design_queries set mail = ? where id = ?").bind(said, made.id).run().catch(() => {
    });
    if (num3 && env.RESEND_API_KEY && env.MAIL_FROM) try {
      const E2 = await studioMails(env, id), sn = oneLine(String(E2?.name || "")) || "our studio", code = diyCode(num3), link = origin ? diyLink(origin, num3, tk) : "";
      const M = studioMail(E2, "diyReceipt", { person, name, code, num: String(num3), link, studio: sn, type: DQ_LABEL[kind] || kind }, { track: dlink(link, "Track my website") }, {
        subject: `Your website request ${code}: ${name}`.slice(0, 150),
        html: WRAP(`<p style="margin:0 0 12px">Hi ${hesc(person)},</p><p style="margin:0 0 12px">Thank you for designing <b>${hesc(name)}</b> with ${hesc(sn)}. We have your request.</p><p style="margin:0 0 6px;color:#555">Your request number</p><p style="margin:0 0 16px;font:700 26px/1.2 ui-monospace,Consolas,monospace;letter-spacing:.04em">${code}</p>` + (link ? `<p style="margin:0 0 16px"><a href="${hesc(link)}" style="display:inline-block;background:#2b50e6;color:#fff;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:8px">Track my website</a></p>` : "") + `<p style="margin:0 0 12px;color:#555">You can also open the DIY page, press <b>Track my web</b> and enter ${num3} with this email address. You'll see your design and where it has got to.</p>`)
      });
      await sendMail(env, email, M.subject, M.html, void 0, M.from);
    } catch {
    }
  })();
  if (ctx?.waitUntil) ctx.waitUntil(mail);
  else await mail;
  return json({ ok: true, ...num3 ? { num: num3, code: diyCode(num3), k: tk } : {} });
}
async function dqRead(env, id, req) {
  const ip = req.headers.get("cf-connecting-ip") || "x";
  if (!await dqRate(env, "dqrd:" + id, 60, 3600) || !await dqRate(env, "dqrdip:" + ip, 10, 3600)) return json({ error: "busy" });
  if (!await studioIndex(env, id)) return err(404, "Not found.");
  let q;
  try {
    q = JSON.parse((await req.text()).slice(0, 2e3) || "{}");
  } catch {
    return json({ error: "Couldn't read the request." });
  }
  const u = publicUrl(String(q.url || "").trim());
  if (!u) return json({ error: "That isn't a public web address (it must start with https://)." });
  let html = "";
  try {
    const r = await fetch(u.href, { headers: { "User-Agent": "Mozilla/5.0 (site-studio reference reader)", Accept: "text/html" }, redirect: "follow", signal: AbortSignal.timeout(8e3) });
    if (!r.ok) return json({ error: `That page answered ${r.status}.` });
    if (!/html|text\/plain/i.test(r.headers.get("content-type") || "")) return json({ error: "That address isn't a web page." });
    html = new TextDecoder().decode((await r.arrayBuffer()).slice(0, 2e6));
  } catch {
    return json({ error: "Couldn't open that address." });
  }
  const dec2 = (t) => t.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&(?:#39|rsquo|lsquo);/g, "'").replace(/&#(\d{2,5});/g, (_, n) => String.fromCharCode(+n));
  const meta = (re) => dec2((re.exec(html)?.[1] || "").trim());
  const title = clip(meta(/<title[^>]*>([\s\S]*?)<\/title>/i), 160);
  const site = clip(meta(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']*)["']/i) || meta(/<meta[^>]+content=["']([^"']*)["'][^>]+property=["']og:site_name["']/i), 100);
  const description = clip(meta(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) || meta(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']*)["']/i) || meta(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i), 300);
  const extra = [];
  for (const m of html.matchAll(/href=["']tel:([^"']+)["']/gi)) extra.push("Call " + dec2(m[1]).trim());
  for (const m of html.matchAll(/href=["']mailto:([^"'?]+)/gi)) extra.push("Email " + dec2(m[1]).trim());
  const ig = /instagram\.com\/([\w.]{2,30})/i.exec(html);
  if (ig && !/^(p|reel|explore|accounts)$/i.test(ig[1])) extra.push("Instagram https://instagram.com/" + ig[1]);
  const body = noBlocks(html, "script|style|noscript|svg|head|template").replace(/<\/(p|div|li|h[1-6]|tr|section|article|footer|header|td|ul|ol)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ");
  const lines2 = [];
  for (const raw of dec2(body).split("\n")) {
    const l = raw.replace(/\s+/g, " ").trim();
    if (l.length >= 2 && l !== lines2[lines2.length - 1] && !codeLike(l)) lines2.push(l);
    if (lines2.length >= 400) break;
  }
  const text = [.../* @__PURE__ */ new Set([...extra, ...lines2])].join("\n").slice(0, 12e3);
  if (!text && !title) return json({ error: "That page has no readable text (it may need JavaScript to show its content)." });
  let pics = [];
  try {
    pics = pagePics(html, u);
  } catch {
  }
  return json({ title, site, description, text, pics });
}
async function dqEngine(env, idx) {
  const mine = idx?.prefs?.design?.ai, g = idx?.ai?.engine;
  const choice = mine === "custom" || mine === "system" || mine === "cloudflare" ? mine : g === "custom" ? "custom" : g === "system" ? "system" : "cloudflare";
  let ai = null;
  if (choice === "custom") {
    const c = await anySetting(env, "ai");
    if (c?.on && c.key && c.model && publicUrl(String(c.base || "").trim())) ai = customAI(c);
  } else if (choice === "cloudflare" && env.AI) ai = env.AI;
  return { choice, ai };
}
var DQ_SEC = {
  services: [["title", 60], ["body", 220]],
  process: [["title", 60], ["body", 220]],
  highlights: [["title", 60], ["body", 220]],
  events: [["title", 60], ["body", 220]],
  values: [["title", 60], ["body", 220]],
  skills: [["title", 60], ["body", 220]],
  team: [["name", 50], ["role", 60], ["bio", 240]],
  testimonials: [["quote", 300], ["name", 50], ["role", 60], ["company", 60]],
  faq: [["q", 140], ["a", 400]],
  pricing: [["name", 40], ["price", 20], ["period", 30], ["blurb", 160]],
  stats: [["value", 20], ["label", 40]],
  work: [["title", 70], ["summary", 220], ["client", 60], ["result", 80]],
  offers: [["title", 60], ["body", 160], ["when", 40], ["price", 20]],
  experience: [["period", 30], ["title", 60], ["org", 60]],
  education: [["period", 30], ["title", 70], ["sub", 70]]
};
function dqSections(x) {
  const out = {};
  if (!x || typeof x !== "object") return out;
  for (const [k, fields] of Object.entries(DQ_SEC)) {
    if (!Array.isArray(x[k])) continue;
    const list = x[k].slice(0, 8).map((e) => {
      const o = {};
      for (const [f, n] of fields) o[f] = clip(e?.[f], n);
      if (k === "pricing") o.features = (Array.isArray(e?.features) ? e.features : []).slice(0, 7).map((v) => clip(v, 80)).filter(Boolean);
      if (k === "experience") o.bullets = (Array.isArray(e?.bullets) ? e.bullets : []).slice(0, 4).map((v) => clip(v, 160)).filter(Boolean);
      if (["services", "process", "highlights", "events", "values", "skills"].includes(k)) o.bullets = [];
      return o;
    }).filter((o) => fields.some(([f]) => k === "team" ? f === "name" && o[f] : o[fields[0][0]]));
    if (list.length) out[k] = list;
  }
  for (const k of ["clients", "languages"]) if (Array.isArray(x[k])) {
    const l = x[k].slice(0, 12).map((v) => clip(v, 40)).filter(Boolean);
    if (l.length) out[k] = l;
  }
  for (const k of ["mission", "vision"]) {
    const v = clip(x[k], 220);
    if (v) out[k] = v;
  }
  return out;
}
var igPics = (data) => (Array.isArray(data) ? data : []).map((m) => ({ img: String((m.media_type === "VIDEO" ? m.thumbnail_url : m.media_url) || ""), url: String(m.permalink || ""), caption: oneLine(String(m.caption || "")).slice(0, 160) })).filter((x) => /^https:\/\//.test(x.img));
async function igMediaFb(token, n, handle = "") {
  const G = "https://graph.facebook.com/", t = "access_token=" + encodeURIComponent(token), get = async (path) => {
    const r = await fetch(G + path + (path.includes("?") ? "&" : "?") + t, { signal: AbortSignal.timeout(15e3) });
    return { ok: r.ok, status: r.status, j: await r.json().catch(() => null) };
  };
  const said = (x) => x.j?.error?.message ? "Facebook said: " + String(x.j.error.message).slice(0, 220) : `Facebook answered ${x.status}.`;
  try {
    const F = "fields=name,instagram_business_account,connected_instagram_account", igOf = (p) => String(p?.instagram_business_account?.id || p?.connected_instagram_account?.id || "");
    let id = "", me = "", pages = [];
    const u = await get("me/assigned_instagram_accounts?fields=id,username&limit=20");
    if (u.ok) {
      const acc = (Array.isArray(u.j?.data) ? u.j.data : []).find((x) => x?.id);
      id = String(acc?.id || "");
      me = String(acc?.username || "").toLowerCase();
    }
    const a = id ? { ok: true, status: 200, j: null } : await get("me/accounts?" + F + "&limit=50");
    if (!id && a.ok) {
      pages = Array.isArray(a.j?.data) ? a.j.data : [];
      id = pages.map(igOf).find(Boolean) || "";
    }
    if (!id) {
      const b = await get("me?" + F);
      if (b.ok) id = igOf(b.j);
      else if (!a.ok) return { error: said(a) };
    }
    if (!/^\d+$/.test(id)) {
      const pr = await get("me/permissions"), have = pr.ok && Array.isArray(pr.j?.data) ? pr.j.data.filter((x) => x?.status === "granted").map((x) => String(x.permission)) : [];
      const lack = ["pages_show_list", "instagram_basic"].filter((x) => !have.includes(x));
      if (pr.ok && lack.length) return { error: `This Facebook token wasn't given the permission${lack.length > 1 ? "s" : ""} ${lack.join(" and ")}${have.length ? ` (it has: ${have.slice(0, 12).join(", ")})` : ""}. Easiest: in your Meta app open Instagram API \u2192 \u201CAPI setup with Unified login\u201D \u2192 \u201C2. Generate access tokens\u201D and press Generate token beside your Instagram account, then paste that token here. (A token from Graph API Explorer needs pages_show_list, instagram_basic and pages_read_engagement ticked.)` };
      if (!pages.length) return { error: "This Facebook token can't see any Facebook Page. When Meta asks which Pages the app may use, tick the Page your Instagram account is linked to (or choose all), then generate the token again. If the Page belongs to a business portfolio, also add the permission business_management." };
      return { error: `This Facebook token can see ${pages.length === 1 ? "the Page" : "the Pages"} ${pages.slice(0, 5).map((p) => "\u201C" + oneLine(String(p?.name || p?.id || "")).slice(0, 40) + "\u201D").join(", ")}, but no Instagram account is linked to ${pages.length === 1 ? "it" : "any of them"}. Link your Instagram account to the Page (the Page's Settings \u2192 Linked accounts \u2192 Instagram), make sure it is a Business or Creator account, then press Test again.` };
    }
    if (handle && !me) {
      const w = await get(id + "?fields=username");
      if (w.ok) me = String(w.j?.username || "").toLowerCase();
    }
    if (handle && handle.toLowerCase() !== me) {
      const d = await get(id + `?fields=business_discovery.username(${handle}){username,media.limit(${n}){caption,media_type,media_url,thumbnail_url,permalink}}`);
      if (d.ok) return { items: igPics(d.j?.business_discovery?.media?.data) };
      const msg = String(d.j?.error?.message || "");
      return { error: /username|user id|cannot find|does not exist|unsupported get/i.test(msg) || d.j?.error?.code === 110 ? `Instagram can't show @${handle}: the account has to exist, be public, and be a Business or Creator account (free to switch in the Instagram app).` : said(d) };
    }
    const m = await get(id + `/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink&limit=${n}`);
    return m.ok ? { items: igPics(m.j?.data) } : { error: said(m) };
  } catch {
    return { error: "Facebook didn't answer in time." };
  }
}
async function igMedia(token, n, handle = "", shared = false) {
  if (/^EAA/.test(token)) return igMediaFb(token, n, handle);
  if (shared) return { error: "The Studio's Instagram token is the kind that can only show its own account (it starts with IGAA). A token that starts with EAA is needed to show other accounts by their handle." };
  try {
    const r = await fetch(`https://graph.instagram.com/me/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink&limit=${n}&access_token=${encodeURIComponent(token)}`, { signal: AbortSignal.timeout(15e3) });
    const j = await r.json().catch(() => null);
    if (!r.ok) return { error: j?.error?.message ? "Instagram said: " + String(j.error.message).slice(0, 200) : `Instagram answered ${r.status}.` };
    return { items: igPics(j?.data) };
  } catch {
    return { error: "Instagram didn't answer in time." };
  }
}
async function igRenew(env, scope, c) {
  if (/^EAA/.test(String(c.token)) || Date.now() - (+c.at || 0) < 30 * 864e5) return;
  try {
    const r = await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(String(c.token))}`, { signal: AbortSignal.timeout(15e3) });
    const j = await r.json().catch(() => null);
    await putSetting(env, scope, "ig", r.ok && j?.access_token ? { ...c, token: String(j.access_token), at: String(Date.now()) } : { ...c, at: String(Date.now() - 29 * 864e5) });
  } catch {
  }
}
function pinFeed(src) {
  const m = String(src || "").trim().replace(/^@/, "").replace(/^https?:\/\/(?:[a-z]{2,3}\.)?pinterest\.[a-z.]{2,6}\//i, "").replace(/[?#].*$/, "").split("/").filter(Boolean);
  if (!m.length || m.length > 2 || m.some((x) => !/^[\w.%-]{1,80}$/.test(x))) return null;
  return "https://www.pinterest.com/" + m[0] + (m[1] ? "/" + m[1] + ".rss" : "/feed.rss");
}
var unXml = (t) => t.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, "&");
function pinParse(xml, n) {
  const out = [];
  for (const it of xml.match(/<item\b[\s\S]*?<\/item>/g) || []) {
    const tag = (k) => unXml((it.match(new RegExp("<" + k + "\\b[^>]*>([\\s\\S]*?)</" + k + ">")) || [])[1] || "").trim();
    const img = (tag("description").match(/<img[^>]+src=["']([^"']+)["']/i) || [])[1] || "", url = tag("link");
    if (!/^https:\/\/i\.pinimg\.com\//.test(img) || !/^https:\/\/([a-z]{2,3}\.)?pinterest\.[a-z.]{2,6}\//.test(url)) continue;
    out.push({ img: img.replace(/\/\d{2,4}x\//, "/564x/"), url, caption: oneLine(tag("title").replace(/<[^>]+>/g, "")).slice(0, 160) });
    if (out.length >= n) break;
  }
  return out;
}
async function pinMedia(src, n) {
  const feed = pinFeed(src);
  if (!feed) return { error: "That doesn't look like a Pinterest profile or board. Write it as name or name/board, or paste its address." };
  try {
    const r = await fetch(feed, { signal: AbortSignal.timeout(15e3), headers: { "User-Agent": "Mozilla/5.0 (compatible; PicaffectzStudio/1.0; +https://picaffectz.com)", Accept: "application/rss+xml, application/xml;q=0.9, text/xml;q=0.8" } });
    if (r.status === 404) return { error: "Pinterest has no public profile or board at that address." };
    if (!r.ok) return { error: `Pinterest answered ${r.status}.` };
    const items = pinParse(await r.text(), n);
    return items.length ? { items } : { error: "Pinterest's feed for that profile or board has no pins with pictures (a secret board has no feed)." };
  } catch {
    return { error: "Pinterest didn't answer in time." };
  }
}
var igHandle = (v) => {
  const h = String(v || "").trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/[/?#].*$/, "");
  return /^[A-Za-z0-9._]{1,30}$/.test(h) ? h : "";
};
async function studioIg(env) {
  const r = await env.DB.prepare("select scope from settings where name = 'ig' and scope like 'studio:%' order by updated_at desc limit 1").first().catch(() => null);
  const c = r ? await getSetting(env, r.scope, "ig").catch(() => null) : null;
  return c?.on && c.token ? c : null;
}
async function igBucket(env, site) {
  const scope = "site:" + site;
  const known = await env.DB.prepare("select 1 x from members where scope = ? limit 1").bind(scope).first().catch(() => null) || await env.DB.prepare("select 1 x from files where scope = ? limit 1").bind(scope).first().catch(() => null);
  return known ? { scope, found: 12, missed: 40 } : { scope: "wall:others", found: 150, missed: 300 };
}
async function igTries(env, scope) {
  const cur = await getSetting(env, scope, "igh").catch(() => null), now = Date.now();
  return (Array.isArray(cur?.l) ? cur.l : []).filter((x) => Array.isArray(x) && now - +x[1] < 864e5);
}
async function igHandleOk(env, site, handle) {
  const h = handle.toLowerCase(), B2 = await igBucket(env, site), list = await igTries(env, B2.scope);
  if (list.some((x) => x[0] === h && x[2] === 1)) return true;
  return list.filter((x) => x[2] === 1).length < B2.found && list.filter((x) => x[2] !== 1).length < B2.missed;
}
async function igHandleNote(env, site, handle, found) {
  const h = handle.toLowerCase(), B2 = await igBucket(env, site), list = await igTries(env, B2.scope);
  if (list.some((x) => x[0] === h && x[2] === 1 === found)) return;
  await putSetting(env, B2.scope, "igh", { l: [...list.filter((x) => x[0] !== h), [h, Date.now(), found ? 1 : 0]].slice(-500) }).catch(() => {
  });
}
async function wallFeed(env, site, src, pin, n, handle = "") {
  if (src === "pinterest") return pinMedia(pin, n);
  const scope = "site:" + site, c = await getSetting(env, scope, "ig").catch(() => null);
  if (c?.on && c.token) {
    await igRenew(env, scope, c);
    return igMedia(String((await getSetting(env, scope, "ig").catch(() => null) || c).token), n, handle);
  }
  const s = await studioIg(env);
  if (!s) return { error: "Instagram isn't connected yet: neither for this site nor for the Studio." };
  if (!handle) return { error: "Give the wall your Instagram handle (Social photo wall \u2192 Your handle)." };
  if (!await igHandleOk(env, site, handle)) return { error: "Too many different Instagram accounts have been asked for today. Try again tomorrow." };
  const r = await igMedia(String(s.token), n, handle, true);
  await igHandleNote(env, site, handle, !!r.items);
  return r;
}
async function unsplashFind(key, words2, n) {
  try {
    const r = await fetch(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(words2)}&per_page=${Math.max(1, Math.min(30, n))}&orientation=landscape&content_filter=high`, { signal: AbortSignal.timeout(15e3), headers: { Authorization: "Client-ID " + key, "Accept-Version": "v1" } });
    if (r.status === 401) return { error: "Unsplash didn't accept the access key. Check it under Settings \u2192 AI \u2192 Pictures drawn by AI." };
    if (r.status === 403 || r.status === 429) return { error: "Unsplash's hourly limit for this key is used up (50 searches an hour until Unsplash approves the app). Please try again later." };
    const j = await r.json().catch(() => null);
    if (!r.ok) return { error: `Unsplash answered ${r.status}${j?.errors?.[0] ? ": " + String(j.errors[0]).slice(0, 140) : ""}` };
    const photos = (j?.results || []).filter((x) => x?.urls?.regular).map((x) => ({ url: x.urls.raw ? String(x.urls.raw) + "&w=1600&q=70&fm=webp&fit=max" : String(x.urls.regular), thumb: x.urls.raw ? String(x.urls.raw) + "&w=480&q=60&fm=webp&fit=max" : String(x.urls.small || x.urls.regular), alt: String(x.alt_description || x.description || "").slice(0, 160), src: "unsplash", by: String(x.user?.name || "").slice(0, 80), link: String(x.user?.links?.html || ""), page: String(x.links?.html || ""), dl: String(x.links?.download_location || "") }));
    return photos.length ? { photos } : { error: "Unsplash has no photo for those words. Try simpler words." };
  } catch {
    return { error: "Unsplash didn't answer in time. Please try again." };
  }
}
async function pexelsFind(key, words2, n) {
  try {
    const r = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(words2)}&per_page=${Math.max(1, Math.min(30, n))}&orientation=landscape`, { signal: AbortSignal.timeout(15e3), headers: { Authorization: key } });
    if (r.status === 401 || r.status === 403) return { error: "Pexels didn't accept the API key. Check it under Settings \u2192 AI \u2192 Photos." };
    if (r.status === 429) return { error: "Pexels' hourly limit for this key is used up. Please try again later." };
    const j = await r.json().catch(() => null);
    if (!r.ok) return { error: `Pexels answered ${r.status}` };
    const photos = (j?.photos || []).filter((x) => x?.src?.original).map((x) => {
      const o = String(x.src.original).split("?")[0];
      return { url: o + "?auto=compress&cs=tinysrgb&w=1600", thumb: o + "?auto=compress&cs=tinysrgb&w=480", by: String(x.photographer || "").slice(0, 80), link: String(x.photographer_url || ""), page: String(x.url || ""), alt: String(x.alt || "").slice(0, 160), src: "pexels" };
    });
    return photos.length ? { photos } : { error: "Pexels has no photo for those words. Try simpler words." };
  } catch {
    return { error: "Pexels didn't answer in time. Please try again." };
  }
}
async function packVideos(env, words2) {
  const px = await anySetting(env, "px");
  if (!px?.key) return { error: "Video packs need a free Pexels key under Settings \u2192 AI \u2192 Photos." };
  const k = `pexels-video|${words2.toLowerCase()}`, cached = await upgradedTo(env, "photo_cache") ? await env.DB.prepare("select v, at from photo_cache where k = ?").bind(k).first() : null;
  if (cached && Date.now() - +cached.at < 30 * 864e5) {
    try {
      return { videos: JSON.parse(cached.v) };
    } catch {
    }
  }
  try {
    const r = await fetch(`https://api.pexels.com/videos/search?query=${encodeURIComponent(words2)}&per_page=12&size=small`, { signal: AbortSignal.timeout(15e3), headers: { Authorization: String(px.key) } });
    if (r.status === 401 || r.status === 403) return { error: "Pexels didn't accept the API key. Check it under Settings \u2192 AI \u2192 Photos." };
    if (r.status === 429) return { error: "Pexels' hourly limit for this key is used up. Please try again later." };
    const j = await r.json().catch(() => null);
    if (!r.ok) return { error: `Pexels answered ${r.status}` };
    const videos = (j?.videos || []).filter((v) => (v?.duration || 0) <= 30).map((v) => {
      const files = (v.video_files || []).filter((f) => f?.file_type === "video/mp4" && /^https:\/\//.test(String(f.link || "")) && (f.width || 0) >= 360).sort((a, b) => Math.abs((a.width || 0) - 640) - Math.abs((b.width || 0) - 640));
      return files[0] ? { url: String(files[0].link), poster: String(v.image || ""), by: String(v.user?.name || ""), link: String(v.url || ""), kind: "video" } : null;
    }).filter(Boolean).slice(0, 8);
    if (!videos.length) return { error: "Pexels has no clip for those words." };
    if (await upgradedTo(env, "photo_cache")) await env.DB.prepare("insert into photo_cache (k, v, at) values (?, ?, ?) on conflict (k) do update set v = excluded.v, at = excluded.at").bind(k, JSON.stringify(videos), Date.now()).run().catch(() => {
    });
    return { videos };
  } catch {
    return { error: "Pexels didn't answer in time. Please try again." };
  }
}
async function themePhotos(env, words2, n) {
  const un = await anySetting(env, "un"), px = await anySetting(env, "px");
  const src = un?.key ? "unsplash" : px?.key ? "pexels" : "";
  if (!src) return { error: "No photo key is saved yet. Add a free Unsplash or Pexels key under Settings \u2192 AI \u2192 Photos." };
  const k = `${src}|${n}|${words2.toLowerCase()}`, cached = await upgradedTo(env, "photo_cache") ? await env.DB.prepare("select v, at from photo_cache where k = ?").bind(k).first() : null;
  if (cached && Date.now() - +cached.at < 30 * 864e5) {
    try {
      return { photos: JSON.parse(cached.v), source: src };
    } catch {
    }
  }
  const r = src === "unsplash" ? await unsplashFind(String(un.key), words2, Math.min(n, 30)) : await pexelsFind(String(px.key), words2, n);
  if (r.photos && await upgradedTo(env, "photo_cache")) await env.DB.prepare("insert into photo_cache (k, v, at) values (?, ?, ?) on conflict (k) do update set v = excluded.v, at = excluded.at").bind(k, JSON.stringify(r.photos), Date.now()).run().catch(() => {
  });
  return { ...r, source: src };
}
async function dqPhotoUsed(env, id, req) {
  if (!await dqRate(env, "dqun2:" + id, 400, 3600)) return json({ ok: true });
  let q;
  try {
    q = JSON.parse((await req.text()).slice(0, 2e3) || "{}");
  } catch {
    return json({ ok: true });
  }
  const dl = String(q.dl || ""), c = await anySetting(env, "un");
  if (c?.key && /^https:\/\/api\.unsplash\.com\/photos\/[\w-]{3,40}\/download(\?[\w=&%.-]{0,400})?$/.test(dl)) await fetch(dl, { signal: AbortSignal.timeout(8e3), headers: { Authorization: "Client-ID " + c.key, "Accept-Version": "v1" } }).catch(() => {
  });
  return json({ ok: true });
}
async function dqImage(env, id, req) {
  const ip = req.headers.get("cf-connecting-ip") || "x";
  if (!await dqRate(env, "dqimg:" + id, 120, 3600) || !await dqRate(env, "dqimgip:" + ip, 16, 3600)) return json({ engine: "system", error: "busy" });
  const idx = await studioIndex(env, id);
  if (!idx) return err(404, "Not found.");
  let body;
  try {
    body = JSON.parse((await req.text()).slice(0, 2e3) || "{}");
  } catch {
    return err(400, "Couldn't read the request.");
  }
  return drawPicture(env, idx, body);
}
async function drawPicture(env, idx, body) {
  const d = idx?.prefs?.design;
  if (d?.images?.source === "unsplash") {
    const b = body || {};
    const words2 = clip(b.words || b.prompt, 120);
    if (words2.length < 2) return err(400, "Describe the picture first.");
    const c = await anySetting(env, "un");
    if (!c?.key) return json({ engine: "unsplash", error: "No Unsplash access key is saved yet. Add it under Settings \u2192 AI \u2192 Pictures drawn by AI." });
    return json({ engine: "unsplash", ...await unsplashFind(String(c.key), words2, +b.n || 4) });
  }
  const { choice, ai } = await dqEngine(env, idx);
  if (choice !== "cloudflare" && choice !== "custom" || !ai) return json({ engine: "system" });
  const q = body || {};
  const prompt = clip(q.prompt, 400);
  if (prompt.length < 3) return err(400, "Describe the picture first.");
  if (choice === "custom") {
    try {
      const c = await anySetting(env, "ai"), base = String(c?.base || "").trim().replace(/\/+$/, "").replace(/\/chat\/completions$/, "");
      const model = String(c?.image || "").trim() || (/api\.openai\.com/.test(base) ? "dall-e-3" : /generativelanguage\.googleapis\.com/.test(base) ? "gemini-2.5-flash-image" : "");
      if (!model) return json({ engine: "custom", error: "No picture model is set. Add one under Settings \u2192 AI (for example dall-e-3 or gemini-2.5-flash-image)." });
      if (/generativelanguage\.googleapis\.com/.test(base) && !/imagen/i.test(model)) {
        const g = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model.replace(/^models\//, ""))}:generateContent`, { signal: AbortSignal.timeout(6e4), method: "POST", headers: { "x-goog-api-key": c.key, "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ parts: [{ text: "Draw this picture: " + prompt }] }], generationConfig: { responseModalities: ["IMAGE", "TEXT"] } }) });
        const gj = await g.json().catch(() => null);
        if (!g.ok) return json({ engine: "custom", error: `Google answered ${g.status}: ` + String(gj?.error?.message || "").slice(0, 160) });
        const part = (gj?.candidates?.[0]?.content?.parts || []).find((x2) => x2?.inlineData?.data || x2?.inline_data?.data), gi = part?.inlineData?.data || part?.inline_data?.data;
        if (typeof gi !== "string" || gi.length < 100) return json({ engine: "custom", error: "Google returned no picture (the words may have been filtered, or this model doesn't draw)." });
        return json({ engine: "custom", image: gi });
      }
      if (/generativelanguage\.googleapis\.com/.test(base) && !/^imagen/i.test(model)) {
        const g = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model.replace(/^models\//, ""))}:generateContent`, { method: "POST", signal: AbortSignal.timeout(6e4), headers: { "x-goog-api-key": c.key, "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ["IMAGE"] } }) });
        if (!g.ok) {
          const t = (await g.text()).replace(/\s+/g, " ");
          const m = /"message":\s*"([^"]{1,200})/.exec(t);
          return json({ engine: "custom", error: `Gemini answered ${g.status}${m ? ": " + m[1] : ""}` });
        }
        const gj = await g.json().catch(() => null), parts = gj?.candidates?.[0]?.content?.parts || [], inl = parts.map((x2) => x2?.inlineData || x2?.inline_data).find((x2) => x2?.data);
        if (!inl) return json({ engine: "custom", error: "Gemini returned no picture. That model may not draw pictures; try gemini-2.5-flash-image." });
        return json({ engine: "custom", image: inl.data });
      }
      const send = (fmt) => fetch(base + "/images/generations", { signal: AbortSignal.timeout(6e4), method: "POST", headers: { Authorization: "Bearer " + c.key, "Content-Type": "application/json" }, body: JSON.stringify({ model, prompt, n: 1, ...fmt ? { response_format: "b64_json" } : {} }) });
      let r = await send(true);
      if (r.status === 400) r = await send(false);
      if (!r.ok) {
        const t = (await r.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 140);
        return json({ engine: choice, error: `Your AI API answered ${r.status} for the picture model "${model}"${t ? ": " + t : ""}` });
      }
      const j = await r.json().catch(() => null), x = j?.data?.[0];
      let img = typeof x?.b64_json === "string" ? x.b64_json : "";
      if (!img && typeof x?.url === "string" && publicUrl(x.url)) {
        const b = new Uint8Array(await (await fetch(x.url)).arrayBuffer());
        let s = "";
        for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
        img = btoa(s);
      }
      if (img.length < 100) return json({ engine: choice, error: "empty" });
      return json({ engine: "custom", image: img });
    } catch (e) {
      return json({ engine: choice, error: String(e?.message || e).slice(0, 160) });
    }
  }
  try {
    const r = await ai.run("@cf/black-forest-labs/flux-1-schnell", { prompt, steps: 4 });
    const img = typeof r?.image === "string" ? r.image : "";
    if (img.length < 100) return json({ engine: choice, error: "empty" });
    return json({ engine: "cloudflare", image: img });
  } catch (e) {
    return json({ engine: choice, error: String(e?.message || e).slice(0, 160) });
  }
}
async function dqUnderstand(env, id, req) {
  const ip = req.headers.get("cf-connecting-ip") || "x";
  if (!await dqRate(env, "dqun:" + id, 80, 3600) || !await dqRate(env, "dqunip:" + ip, 12, 3600)) return json({ engine: "system", error: "busy" });
  const idx = await studioIndex(env, id);
  if (!idx) return err(404, "Not found.");
  const { choice, ai } = await dqEngine(env, idx);
  if (!ai) return json({ engine: "system" });
  let q;
  try {
    q = JSON.parse((await req.text()).slice(0, 2e4) || "{}");
  } catch {
    return err(400, "Couldn't read the request.");
  }
  const kind = DQ_KINDS.includes(q.kind) ? q.kind : "business", text = clip(q.text, 9e3);
  if (text.length < 30) return json({ engine: "system" });
  const sys = `You read the text of a ${DQ_LABEL[kind].toLowerCase()}'s document or web page and pick out facts for a website. Use ONLY facts written in the text. Never invent anything. Leave out what isn't there. Reply with JSON only: {"name": short name (max 45 chars), "about": what they do in one short line (max 100 chars), "city": city or area, "story": 1-2 plain sentences about them (max 300 chars), "usp": what makes them special (max 160 chars), "items": up to 8 short names of the ${kind === "store" ? "products" : kind === "restaurant" ? "dishes" : kind === "portfolio" ? "skills" : "services"} they offer, "phone": phone number, "email": email address, "hours": opening hours in one line, "address": street address, "social": Instagram address, "sections": {each of these only when the text has it: "services": [{"title","body"}], "team": [{"name","role","bio"}], "testimonials": [{"quote","name","role","company"}], "faq": [{"q","a"}], "pricing": [{"name","price","period","blurb","features":[]}], "process": [{"title","body"}], "stats": [{"value","label"}], "clients": [names], "work": [{"title","summary","client","result"}], "highlights": [{"title","body"}], "offers": [{"title","body","when","price"}], "events": [{"title","body"}], "experience": [{"period","title","org","bullets":[]}], "education": [{"period","title","sub"}], "languages": [names], "mission": text, "vision": text, "values": [{"title","body"}]}}. Copy the wording of the text; keep every entry short. Use plain words.`;
  try {
    const r = await ai.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", { messages: [{ role: "system", content: sys }, { role: "user", content: text }], max_tokens: 2200, temperature: 0.1, response_format: { type: "json_object" } });
    const t = typeof r?.response === "string" ? r.response : JSON.stringify(r?.response ?? r);
    let j;
    try {
      j = JSON.parse(t);
    } catch {
      const m = /\{[\s\S]*\}/.exec(t);
      j = m ? JSON.parse(m[0]) : null;
    }
    if (!j || typeof j !== "object") return json({ engine: "system", error: "unreadable" });
    const f = {};
    for (const [k, n] of [["name", 60], ["about", 110], ["city", 60], ["story", 400], ["usp", 200], ["phone", 30], ["email", 80], ["hours", 90], ["address", 140], ["social", 120]]) {
      const v = clip(j[k], n);
      if (v) f[k] = v;
    }
    const items = (Array.isArray(j.items) ? j.items : []).map((x) => clip(x, 60)).filter(Boolean).slice(0, 8);
    if (items.length) f.items = items;
    const sections = dqSections(j.sections);
    if (Object.keys(sections).length) f.sections = sections;
    return json({ engine: choice, fields: f });
  } catch (e) {
    return json({ engine: "system", error: String(e?.message || e).slice(0, 160) });
  }
}
async function dqWrite(env, id, req) {
  const ip = req.headers.get("cf-connecting-ip") || "x";
  if (!await dqRate(env, "dqai:" + id, 80, 3600) || !await dqRate(env, "dqaiip:" + ip, 12, 3600)) return json({ engine: "system", error: "busy" });
  const idx = await studioIndex(env, id);
  if (!idx) return err(404, "Not found.");
  const { choice, ai } = await dqEngine(env, idx);
  if (!ai) return json({ engine: "system" });
  let q;
  try {
    q = JSON.parse((await req.text()).slice(0, 2e4) || "{}");
  } catch {
    return err(400, "Couldn't read the request.");
  }
  const kind = DQ_KINDS.includes(q.kind) ? q.kind : "business", brand = clip(q.brand, 80);
  if (!brand) return err(400, "Missing name.");
  const items = (Array.isArray(q.items) ? q.items : []).slice(0, 8).map((x) => clip(x, 100)).filter(Boolean);
  const facts = [["About", clip(q.about, 200)], ["City", clip(q.city, 60)], ["Their story", clip(q.story, 900)], ["What makes them special", clip(q.usp, 400)], ["From their own document (use only facts found here)", clip(q.doc, 3e3)]].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join("\n");
  const noun = kind === "store" ? "products" : kind === "restaurant" ? "dishes" : kind === "portfolio" ? "skills" : "services";
  const sys = `You write short, friendly website text in plain words for a small ${DQ_LABEL[kind].toLowerCase()}. Use ONLY what the owner told you. Never invent facts: no years, numbers, prices, awards, client names, addresses or claims. Keep every line short and simple. Return JSON only: {"tagline": at most 8 words, "hero_text": at most 30 words, "about_text": four to five short lines (about 60 words in all), built only from their About, services and what makes them special (a story they wrote is shown as it is, separately), "services_text": four to five short lines (about 55 words) that sum up what they offer, built only from their services, About and what makes them special, "work_text": four to five short lines (about 55 words) that sum up the projects they delivered, built only from the projects listed (empty text if none are listed), "cta_text": at most 14 words, "items": [{"name": the ${noun.slice(0, -1)} exactly as given, "text": one sentence of at most 18 words describing it, using their About line, story and what makes them special where they fit, without inventing facts}] in the same order, "faq": [{"q": question, "a": answer}] three general questions a customer might ask, answered without inventing facts}.`;
  const work = (Array.isArray(q.work) ? q.work : []).slice(0, 6).map((x) => clip(x, 160)).filter(Boolean);
  const user = `Name: ${brand}
${facts}
${noun}: ${items.join("; ") || "(none given)"}${work.length ? `
Projects delivered: ${work.join("; ")}` : ""}`;
  try {
    const r = await ai.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", { messages: [{ role: "system", content: sys }, { role: "user", content: user }], max_tokens: 1600, temperature: 0.7, response_format: { type: "json_object" } });
    const t = typeof r?.response === "string" ? r.response : JSON.stringify(r?.response ?? r);
    let j;
    try {
      j = JSON.parse(t);
    } catch {
      const m = /\{[\s\S]*\}/.exec(t);
      j = m ? JSON.parse(m[0]) : null;
    }
    const copy = dqCopy(j);
    if (!Object.keys(copy).length) return json({ engine: "system", error: "unreadable" });
    return json({ engine: choice, copy });
  } catch (e) {
    return json({ engine: "system", error: String(e?.message || e).slice(0, 160) });
  }
}
var db_worker_default = {
  async fetch(req, env, ctx) {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const u = new URL(req.url), p = u.pathname.replace(/\/+$/, "") || "/";
    ORIGIN = u.origin;
    if (!u.hostname.endsWith(".workers.dev")) {
      try {
        const s = await subServe(env, req, u);
        if (s) return s;
      } catch (e) {
        return new Response("This website can't be reached just now. Please try again in a moment.", { status: 502, headers: { "content-type": "text/plain; charset=utf-8" } });
      }
    }
    try {
      if (!env.RAW) {
        const sc = u.searchParams.get("scope") || "", ctxSites = [...sc.startsWith("site:") ? [sc.slice(5)] : [], ...p.split("/").slice(2).filter((x) => /^[a-z0-9][a-z0-9-]{0,59}$/.test(x))];
        env = { ...env, RAW: env.DB, DB: routedDb({ ...env, RAW: env.DB }, ctxSites) };
      }
      env = await withStudioMail(env);
      if (p === "/brandlogo" && req.method === "GET") {
        const sid = u.searchParams.get("s") || "", m = /^data:(image\/(?:png|jpe?g|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(String((await studioMails(env, /^[a-z0-9][a-z0-9-]{0,59}$/.test(sid) ? sid : "-")).logo || ""));
        if (!m) return new Response("Not found", { status: 404, headers: cors });
        const bin = atob(m[2]), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new Response(bytes, { headers: { ...cors, "Content-Type": m[1], "Cache-Control": "public, max-age=86400" } });
      }
      if (p === "/") return json({ ok: true, service: "site-studio-db", v: V, media: !!env.MEDIA, sites: Object.keys(env).filter((k) => /^SITE_/.test(k)).length, mail: !!(env.RESEND_API_KEY && env.MAIL_FROM), ...env.MAIL_STUDIO ? { mailPd: true, mailStudio: env.MAIL_STUDIO } : {}, ...env.CF_TOKEN && env.CF_ACCOUNT ? { deploy: true, account: env.CF_ACCOUNT } : {}, ...env.GH_TOKEN ? { gh: true } : {}, ...env.SECRET ? {} : { noSecret: true }, ...env.AI ? { ai: true, pamphlet: 2 } : {}, reviews: true, analytics: 2, dq: 1, look: 1, outline: 1, pictures: 1, connect: 2, translate: 4, approvals: 1, accounts: 2, cfx: 4, cfa: 1, google: 1, studioPages: 1, del: 1, enqMail: 3, ...otherAccounts(env).length ? { more: otherAccounts(env).length } : {} });
      if (/^\/wall\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "GET") {
        const src = u.searchParams.get("src") === "pinterest" ? "pinterest" : "instagram", pin = String(u.searchParams.get("pin") || "").slice(0, 200), n = Math.max(3, Math.min(24, +(u.searchParams.get("n") || 12) || 12)), handle = src === "instagram" ? igHandle(u.searchParams.get("h")) : "";
        const key = new Request(u.origin + p + "?src=" + src + "&pin=" + encodeURIComponent(pin) + "&n=" + n + "&h=" + handle.toLowerCase()), store = globalThis.caches?.default;
        const hit = store ? await store.match(key).catch(() => null) : null;
        if (hit) return hit;
        const r = await wallFeed(env, p.split("/")[2], src, pin, n, handle);
        const res = new Response(JSON.stringify(r.items ? { items: r.items } : { items: [], error: r.error }), { headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "public, max-age=" + (r.items ? 1800 : 120) } });
        if (store) {
          const put = store.put(key, res.clone()).catch(() => {
          });
          if (ctx?.waitUntil) ctx.waitUntil(put);
          else await put;
        }
        return res;
      }
      if (p.startsWith("/ai/") && u.searchParams.get("engine") === "custom") {
        const c = await anySetting(env, "ai");
        if (!c?.on || !c.key || !c.model || !publicUrl(String(c.base || "").trim())) return json({ error: "Your own AI API isn't set up yet. Fill it in under Settings \u2192 AI." });
        env = { ...env, AI: customAI(c) };
      }
      if (p === "/auth/code" && req.method === "POST") {
        const { email: raw, site: forSite, studio: forStudio } = await req.json();
        const email2 = String(raw || "").trim().toLowerCase();
        if (!emailOk(email2)) return err(400, "Enter a valid email.");
        const known = await env.DB.prepare("select 1 from members where email = ? limit 1").bind(email2).first();
        if (!known) return err(403, `${email2} isn't a member here. Ask the owner to add you.`);
        const prev = await env.DB.prepare("select sent from codes where email = ?").bind(email2).first();
        if (prev && Date.now() - prev.sent < 45e3) return err(429, "A code was just sent. Wait a minute before asking for another.");
        const code = String(1e5 + crypto.getRandomValues(new Uint32Array(1))[0] % 9e5);
        await env.DB.prepare("insert into codes (email, hash, expires, tries, sent) values (?, ?, ?, 0, ?) on conflict (email) do update set hash = excluded.hash, expires = excluded.expires, tries = 0, sent = excluded.sent").bind(email2, b64u(await hmac(env.SECRET, "c:" + email2 + ":" + code)), Date.now() + 10 * 6e4, Date.now()).run();
        let subject = "Your sign-in code", intro = `Enter this code to sign in${env.NAME ? " to " + env.NAME : ""}:`, footer = "It works for 10 minutes. If you didn't ask for it, ignore this email.", heading = "Your sign-in code";
        let mailEnv = env, custom = "", fromAs = "";
        if (typeof forSite === "string" && /^[a-z0-9][a-z0-9-]{0,59}$/.test(forSite) && await env.DB.prepare("select 1 from members where email = ? and scope = ? limit 1").bind(email2, "site:" + forSite).first()) {
          mailEnv = await siteMail(env, forSite);
          const c = await siteContent(env, forSite).catch(() => null), T = c?.emails?.signin;
          if (c) intro = `Enter this code to sign in to ${siteName(c, forSite)}:`;
          if (T && typeof T === "object") {
            fromAs = cleanFrom(T.from);
            const vars = { site: siteName(c, forSite), email: email2 };
            if (T.subject) {
              subject = oneLine(fill(String(T.subject), vars)).slice(0, 150) || subject;
              heading = subject;
            }
            if (T.intro) intro = fill(String(T.intro), vars);
            if (T.footer) footer = fill(String(T.footer), vars);
            const tp = tplOf(c.emails, "signin");
            if (tp && /\{code\}/.test(tp)) custom = mailEmail(tp, { ...vars, code }, { code: codeBlock(code) }, WRAP);
          }
        } else if (typeof forStudio === "string" && /^[a-z0-9][a-z0-9-]{0,59}$/.test(forStudio) && await env.DB.prepare("select 1 from members where email = ? and scope = ? limit 1").bind(email2, "studio:" + forStudio).first()) {
          let E2 = null;
          try {
            const f = await readFile(env, "studio:" + forStudio, "public/emails.json");
            if (f) E2 = JSON.parse(new TextDecoder().decode(f.bytes));
          } catch {
          }
          const T = E2?.signin;
          if (T && typeof T === "object") {
            fromAs = cleanFrom(T.from) || cleanFrom(E2.fromDefault);
            const nm = oneLine(String(E2.name || env.NAME || "the Studio")).slice(0, 80), vars = { studio: nm, site: nm, email: email2 };
            if (T.subject) {
              subject = oneLine(fill(String(T.subject), vars)).slice(0, 150) || subject;
              heading = subject;
            }
            if (T.intro) intro = fill(String(T.intro), vars);
            if (T.footer) footer = fill(String(T.footer), vars);
            const tp = tplOf(E2, "signin");
            if (tp && /\{code\}/.test(tp)) custom = mailEmail(tp, { ...vars, code }, { code: codeBlock(code) }, WRAP);
          }
        }
        let onWa = false, onSms = false;
        const waScope = typeof forSite === "string" && /^[a-z0-9][a-z0-9-]{0,59}$/.test(forSite) ? "site:" + forSite : typeof forStudio === "string" && /^[a-z0-9][a-z0-9-]{0,59}$/.test(forStudio) ? "studio:" + forStudio : "";
        if (waScope && await env.DB.prepare("select 1 from members where email = ? and scope = ? limit 1").bind(email2, waScope).first()) {
          const w = await getSetting(env, waScope, "wa").catch(() => null), num3 = waReady(w) && w.login && String(w.tplOtp || "").trim() ? waNum(waPhoneOf(w.phones, email2), w.cc) : "";
          const pol = waScope.startsWith("site:") ? msgPolicy(await siteContent(env, waScope.slice(5)).catch(() => null)).login : { wa: true, sms: true };
          if (num3 && pol.wa) try {
            await waSend(w, num3, w.tplOtp, [code], code);
            onWa = true;
          } catch {
          }
          const z = await getSetting(env, waScope, "sms").catch(() => null), sn = pol.sms && smsReady(z) && smsOwnCode(z) && z.login ? waNum(waPhoneOf(z.phones, email2), z.cc) : "";
          if (sn) try {
            await smsSend(z, sn, code, env.NAME || "your account");
            onSms = true;
          } catch {
          }
        }
        try {
          await sendMail(mailEnv, email2, subject, custom ? custom : WRAP(`<h2 style="margin:0 0 12px;font-size:20px">${hesc(heading)}</h2>${paras(intro)}<p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:0 0 14px">${code}</p>${paras(footer, "margin:0 0 8px;color:#667;font-size:13px")}`), void 0, fromAs);
        } catch (e) {
          if (!onWa && !onSms) throw e;
        }
        return json({ ok: true, ...onWa ? { whatsapp: true } : {}, ...onSms ? { sms: true } : {} });
      }
      if (p === "/auth/verify" && req.method === "POST") {
        const b = await req.json();
        const email2 = String(b.email || "").trim().toLowerCase(), code = String(b.code || "").trim();
        const c = await env.DB.prepare("select hash, expires, tries from codes where email = ?").bind(email2).first();
        if (!c || c.expires < Date.now()) return err(403, "The code has expired. Ask for a new one.");
        if (c.tries >= 5) return err(429, "Too many tries. Ask for a new code.");
        if (b64u(await hmac(env.SECRET, "c:" + email2 + ":" + code)) !== c.hash) {
          await env.DB.prepare("update codes set tries = tries + 1 where email = ?").bind(email2).run();
          return err(403, "That code isn't right.");
        }
        await env.DB.prepare("delete from codes where email = ?").bind(email2).run();
        try {
          await gsOrigin(env, req.headers.get("origin") || "");
        } catch {
        }
        return json({ token: await sessionFor(env, email2), email: email2, ...await pinOn(env) ? { dev: await pinDevice(env, email2) } : {} });
      }
      if (p === "/auth/google" && req.method === "GET") {
        const g = await gsCfg(env);
        return json({ on: !!(g.on && g.clientId), clientId: g.clientId || "", redirect: u.origin + "/auth/google/cb" });
      }
      if (p === "/auth/google/set" && req.method === "POST") {
        const e = await who(env, req);
        if (!e) return err(401, "Sign in first.");
        const owner = await env.DB.prepare("select 1 from members where email = ? and role = 'owner' and scope like 'studio:%' limit 1").bind(e).first() || !await env.DB.prepare("select 1 from members where scope like 'studio:%' limit 1").first() && await env.DB.prepare("select 1 from members where email = ? and role = 'owner' limit 1").bind(e).first();
        if (!owner) return err(403, "Only the owners can change how people sign in.");
        const b = await req.json(), clientId = String(b.clientId || "").trim();
        if (clientId && !/^[\w.-]{10,200}\.apps\.googleusercontent\.com$/.test(clientId)) return err(400, "That doesn't look like a Google client ID (it ends in .apps.googleusercontent.com).");
        const g = await gsCfg(env);
        await putSetting(env, "_db", "google", { ...g, clientId, on: !!b.on && !!clientId });
        try {
          await gsOrigin(env, req.headers.get("origin") || "");
        } catch {
        }
        return json({ ok: true, on: !!b.on && !!clientId, clientId });
      }
      if (p === "/auth/google/start" && req.method === "GET") {
        const g = await gsCfg(env), origin = String(u.searchParams.get("origin") || ""), nonce = String(u.searchParams.get("nonce") || "");
        if (!g.on || !g.clientId) return gsPage("Sign in with Google isn't switched on here.", "Use your email and a code instead.");
        if (!/^[A-Za-z0-9_-]{32,128}$/.test(nonce)) return gsPage("That sign-in link is incomplete.", "Go back and press Sign in with Google again.");
        if (!(g.origins || []).includes(origin)) return gsPage("Sign in with a code once first.", "Sign in with Google works on an address after someone has signed in there with an email code.");
        const body = b64u(enc.encode(JSON.stringify({ o: origin, n: nonce, x: Date.now() + 10 * 6e4 }))), state = body + "." + b64u(await hmac(env.SECRET, "g:" + body));
        return Response.redirect("https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ client_id: g.clientId, redirect_uri: u.origin + "/auth/google/cb", response_type: "id_token", scope: "openid email", nonce, state, prompt: "select_account" }), 302);
      }
      if (p === "/auth/google/cb" && req.method === "GET") return gsPage("Signing you in\u2026", "One moment.", true);
      if (p === "/auth/google/finish" && req.method === "POST") {
        const b = await req.json().catch(() => ({})), [body, sig] = String(b.state || "").split(".");
        if (!body || !sig || b64u(await hmac(env.SECRET, "g:" + body)) !== sig) return err(400, "That sign-in didn't start here. Go back and press Sign in with Google again.");
        let st = null;
        try {
          st = JSON.parse(dec.decode(unb64u(body)));
        } catch {
        }
        if (!st || st.x < Date.now()) return err(400, "That took too long. Go back and press Sign in with Google again.");
        const g = await gsCfg(env);
        if (!g.on || !g.clientId) return err(403, "Sign in with Google isn't switched on here.");
        const email2 = await gsEmail(String(b.id_token || ""), g.clientId, st.n);
        if (!email2) return err(403, "Google's answer couldn't be checked. Go back and try again.");
        if (!await env.DB.prepare("select 1 from members where email = ? limit 1").bind(email2).first()) return err(403, `${email2} isn't a member here. Ask the owner to add you, then sign in again.`);
        await putSetting(env, "_gs", b64u(await hmac(env.SECRET, "gn:" + st.n)), { token: await sessionFor(env, email2), email: email2, o: st.o, x: Date.now() + 2 * 6e4 });
        return json({ ok: true, email: email2 });
      }
      if (p === "/auth/google/poll" && req.method === "POST") {
        const b = await req.json().catch(() => ({})), nonce = String(b.nonce || "");
        if (!/^[A-Za-z0-9_-]{32,128}$/.test(nonce)) return err(400, "Not a sign-in.");
        const key = b64u(await hmac(env.SECRET, "gn:" + nonce)), r = await getSetting(env, "_gs", key);
        if (!r) return json({ wait: true });
        await putSetting(env, "_gs", key, null);
        if (r.x < Date.now() || r.o !== (req.headers.get("origin") || "")) return err(403, "That sign-in can't be used here. Press Sign in with Google again.");
        return json({ token: r.token, email: r.email });
      }
      if (p === "/auth/pin" && req.method === "GET") {
        const e = await who(env, req), on = await pinOn(env);
        return json({ on, ...e ? { has: !!await env.DB.prepare("select 1 from pins where email = ?").bind(e).first() } : {} });
      }
      if (p === "/auth/pin/set-on" && req.method === "POST") {
        const e = await who(env, req);
        if (!e) return err(401, "Sign in first.");
        if (!await isDbOwner(env, e)) return err(403, "Only the owners can change how people sign in.");
        const b = await req.json().catch(() => ({}));
        await putSetting(env, "_db", "pin", { on: !!b.on });
        return json({ ok: true, on: !!b.on });
      }
      if (p === "/auth/pin/save" && req.method === "POST") {
        const e = await who(env, req);
        if (!e) return err(401, "Sign in first.");
        if (!await pinOn(env)) return err(403, "PIN sign-in isn't switched on.");
        const b = await req.json().catch(() => ({})), pin = String(b.pin || "");
        if (!/^\d{4,6}$/.test(pin)) return err(400, "A PIN is 4 to 6 digits.");
        if (pinWeak(pin)) return err(400, "That PIN is too easy to guess (like 1234 or 1111). Choose another.");
        const salt = b64u(crypto.getRandomValues(new Uint8Array(12)));
        await env.DB.prepare("insert into pins (email, salt, hash, tries, locked, set_at) values (?, ?, ?, 0, 0, ?) on conflict (email) do update set salt = excluded.salt, hash = excluded.hash, tries = 0, locked = 0, set_at = excluded.set_at").bind(e, salt, await pinHash(env, e, salt, pin), (/* @__PURE__ */ new Date()).toISOString()).run();
        return json({ ok: true, dev: await pinDevice(env, e) });
      }
      if (p === "/auth/pin/device" && req.method === "POST") {
        const e = await who(env, req);
        if (!e) return err(401, "Sign in first.");
        if (!await pinOn(env) || !await env.DB.prepare("select 1 from pins where email = ?").bind(e).first()) return err(404, "No PIN.");
        return json({ ok: true, dev: await pinDevice(env, e) });
      }
      if (p === "/auth/pin/remove" && req.method === "POST") {
        const e = await who(env, req);
        if (!e) return err(401, "Sign in first.");
        await env.DB.batch([env.DB.prepare("delete from pins where email = ?").bind(e), env.DB.prepare("delete from pin_dev where email = ?").bind(e)]);
        return json({ ok: true });
      }
      if (p === "/auth/pin/login" && req.method === "POST") {
        const b = await req.json().catch(() => ({})), email2 = String(b.email || "").trim().toLowerCase(), pin = String(b.pin || ""), dev = String(b.dev || "");
        const no = () => err(403, "That PIN isn't right, or this device hasn't signed in with a code yet. Use an emailed code instead.");
        if (!await pinOn(env)) return err(403, "PIN sign-in isn't switched on.");
        if (!emailOk(email2) || !/^\d{4,6}$/.test(pin) || !/^[\w-]{20,60}$/.test(dev)) return no();
        const row = await env.DB.prepare("select salt, hash, locked from pins where email = ?").bind(email2).first();
        const dv = row && await env.DB.prepare("select 1 from pin_dev where email = ? and dev = ?").bind(email2, await devHash(env, dev)).first();
        if (!row || !dv) return no();
        if (row.locked > Date.now()) return err(429, `Too many wrong PINs. PIN sign-in is paused for ${Math.ceil((row.locked - Date.now()) / 6e4)} minutes; use an emailed code instead.`);
        if (await pinHash(env, email2, row.salt, pin) !== row.hash) {
          const r = await env.DB.prepare("update pins set tries = tries + 1 where email = ? returning tries").bind(email2).first(), left = 5 - (r?.tries || 5);
          if (left <= 0) {
            await env.DB.prepare("update pins set tries = 0, locked = ? where email = ?").bind(Date.now() + 15 * 6e4, email2).run();
            return err(429, "Too many wrong PINs. PIN sign-in is paused for 15 minutes; use an emailed code instead.");
          }
          return err(403, `That PIN isn't right. ${left} ${left === 1 ? "try" : "tries"} left.`);
        }
        if (!await env.DB.prepare("select 1 from members where email = ? limit 1").bind(email2).first()) return no();
        await env.DB.prepare("update pins set tries = 0, locked = 0 where email = ?").bind(email2).run();
        return json({ token: await sessionFor(env, email2), email: email2 });
      }
      if (p === "/me") {
        const e = await who(env, req);
        if (!e) return err(401, "Sign in first.");
        const rows = (await env.DB.prepare("select scope, role from members where email = ?").bind(e).all()).results || [];
        return json({ email: e, scopes: rows });
      }
      if (p === "/a/hit" && req.method === "POST") return recordHit(env, req);
      if (p === "/a/end" && req.method === "POST") return recordEnd(env, req);
      if (p === "/a/ev" && req.method === "POST") return recordEvents(env, req);
      if (p.startsWith("/feed/") && req.method === "GET") {
        const [, , site, file] = p.split("/");
        if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(site) || !["google.xml", "meta.csv"].includes(file)) return err(404, "Not found.");
        await ensure(env);
        const f = await readFile(env, "site:" + site, "content.json");
        if (!f) return err(404, "Not found.");
        let c = null;
        try {
          c = JSON.parse(new TextDecoder().decode(f.bytes));
        } catch {
          return err(404, "Not found.");
        }
        const info = await readFile(env, "site:" + site, "cms/site.json");
        let tpl = "";
        try {
          tpl = info ? String(JSON.parse(new TextDecoder().decode(info.bytes)).template || "") : "";
        } catch {
        }
        if (!tpl) tpl = Array.isArray(c?.products) ? "store" : c?.food ? "restaurant" : "";
        const qb = u.searchParams.get("base") || "", base = siteBase(c, /^https:\/\/[^\s"<>]{3,300}$/.test(qb) ? qb : "");
        if (!feedsFor(tpl) || !feedSettings(c).on || !base) return err(404, "This site's product feed is off.");
        const items = feedItems(tpl, c, base, `${u.origin}/p/${encodeURIComponent(site)}/`);
        const body = file === "google.xml" ? googleFeed(items, c, base) : metaFeed(items);
        return new Response(body, { headers: { ...cors, "Content-Type": file === "google.xml" ? "application/xml; charset=utf-8" : "text/csv; charset=utf-8", "Cache-Control": "public, max-age=900", "X-Robots-Tag": "noindex" } });
      }
      if (p.startsWith("/p/") && req.method === "GET") {
        const [, , site, ...rest] = p.split("/");
        const path2 = decodeURIComponent(rest.join("/"));
        if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(site) || !pathOk(path2) || !publicPath(path2)) return err(404, "Not found.");
        if (env.MEDIA && isSiteMedia("site:" + site, path2)) {
          const m = await env.DB.prepare("select sha, size, parts, type, updated_at from files where scope = ? and path = ?").bind("site:" + site, path2).first();
          if (m && +m.parts === 0) return mediaServe(env, req, m, "site:" + site, path2, cors);
        }
        const f = await readFile(env, "site:" + site, path2);
        if (!f) return err(404, "Not found.");
        const head = { ...cors, "Content-Type": f.type || typeOf(path2), "Cache-Control": path2.startsWith("assets/") && !path2.startsWith("assets/data/") ? "public, max-age=31536000, immutable" : "no-store", "x-sha": f.sha, "x-updated": f.updated_at, "Accept-Ranges": "bytes" };
        const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("Range") || ""), size = f.bytes.length;
        if (rg && (rg[1] || rg[2])) {
          const from = rg[1] ? +rg[1] : Math.max(0, size - +rg[2]), to = rg[1] && rg[2] ? Math.min(+rg[2], size - 1) : size - 1;
          if (from >= size || from > to) return new Response(null, { status: 416, headers: { ...cors, "Content-Range": `bytes */${size}` } });
          return new Response(f.bytes.slice(from, to + 1), { status: 206, headers: { ...head, "Content-Range": `bytes ${from}-${to}/${size}` } });
        }
        if (path2 === "content.json") {
          try {
            const c = JSON.parse(new TextDecoder().decode(f.bytes));
            if (c?.maintenance && "allow" in c.maintenance) return new Response(JSON.stringify(await publicMaint(c)), { headers: { ...head, "x-sha": "" } });
          } catch {
          }
        }
        return new Response(f.bytes, { headers: head });
      }
      if (p.startsWith("/sp/") && req.method === "GET") {
        const id = p.split("/")[2] || "";
        if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(id)) return err(404, "Not found.");
        const f = await readFile(env, "studio:" + id, "public/pages.json");
        if (!f) return err(404, "Not found.");
        return new Response(f.bytes, { headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
      }
      if (p.startsWith("/pv/") && !u.searchParams.has("scope") && req.method === "GET") {
        const [, , token, sub, ...rest] = p.split("/");
        if (!/^[a-f0-9]{32}$/.test(token || "")) return err(404, "Not found.");
        await ensure(env);
        const a = await env.DB.prepare("select scope, project, name, template, live, updated_at" + (sub ? "" : ", content") + " from previews where token = ?").bind(token).first();
        const nx = { "X-Robots-Tag": "noindex, nofollow" };
        if (!a) return new Response(JSON.stringify({ error: "This preview link isn't valid any more. Ask for the new one." }), { status: 404, headers: { ...cors, ...nx, "Content-Type": "application/json" } });
        if (!a.live) return new Response(JSON.stringify({ error: "This preview link is turned off." }), { status: 410, headers: { ...cors, ...nx, "Content-Type": "application/json" } });
        if (sub === "f") {
          const path2 = decodeURIComponent(rest.join("/"));
          if (!pathOk(path2) || !path2.startsWith("assets/")) return err(404, "Not found.");
          const f = await readFile(env, a.scope, `projects/${a.project}/${path2}`);
          if (!f) return err(404, "Not found.");
          return new Response(f.bytes, { headers: { ...cors, ...nx, "Content-Type": f.type || "application/octet-stream", "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" } });
        }
        if (sub) return err(404, "Not found.");
        let content = {};
        try {
          content = JSON.parse(a.content);
        } catch {
        }
        return new Response(JSON.stringify({ name: a.name, template: a.template, updated_at: a.updated_at, content }), { headers: { ...cors, ...nx, "Content-Type": "application/json", "Cache-Control": "no-store" } });
      }
      if (p.startsWith("/rv/") && !u.searchParams.has("scope")) {
        const [, , token, sub, ...rest] = p.split("/");
        if (!/^[a-f0-9]{32}$/.test(token || "")) return err(404, "Not found.");
        const a = await env.DB.prepare("select token, scope, project, name, template, note, status, decided_by, decided_at, created_by, created_at" + (sub ? "" : ", content") + " from approvals where token = ?").bind(token).first();
        if (!a) return err(404, "Not found.");
        if (a.status === "closed") return err(410, "This review link has been closed. Ask for a new one.");
        if (sub === "f" && req.method === "GET") {
          const path2 = decodeURIComponent(rest.join("/"));
          if (!pathOk(path2) || !path2.startsWith("assets/")) return err(404, "Not found.");
          const f = await readFile(env, a.scope, `projects/${a.project}/${path2}`);
          if (!f) return err(404, "Not found.");
          return new Response(f.bytes, { headers: { ...cors, "Content-Type": f.type || "application/octet-stream", "Cache-Control": "private, max-age=600", "X-Content-Type-Options": "nosniff" } });
        }
        const notes = async () => (await env.DB.prepare("select id, who, body, page, kind, created_at from approval_notes where token = ? order by id limit 300").bind(token).all()).results || [];
        if (!sub && req.method === "GET") {
          let content = {};
          try {
            content = JSON.parse(a.content);
          } catch {
          }
          return json({ name: a.name, template: a.template, note: a.note, status: a.status, decided_by: a.decided_by, decided_at: a.decided_at, created_at: a.created_at, content, notes: await notes() });
        }
        if ((sub === "note" || sub === "decide") && req.method === "POST") {
          const b = await req.json().catch(() => ({}));
          const whoIs = oneLine(String(b.who || "")).slice(0, 80), body = String(b.body || "").trim().slice(0, 2e3), now = (/* @__PURE__ */ new Date()).toISOString();
          if (!whoIs) return err(400, "Enter your name.");
          const hour = new Date(Date.now() - 36e5).toISOString();
          const n = await env.DB.prepare("select count(*) n, sum(case when created_at > ? then 1 else 0 end) h from approval_notes where token = ?").bind(hour, token).first();
          if ((n?.n || 0) >= 300 || (n?.h || 0) >= 40) return err(429, "Too many notes on this link for now. Try again later.");
          let kind = "comment", status2 = a.status;
          if (sub === "decide") {
            if (b.decision !== "approved" && b.decision !== "changes") return err(400, "Choose approve or request changes.");
            if (b.decision === "changes" && !body) return err(400, "Say what should change.");
            kind = b.decision;
            status2 = b.decision;
            await env.DB.prepare("update approvals set status = ?, decided_by = ?, decided_at = ? where token = ?").bind(status2, whoIs, now, token).run();
          } else if (!body) return err(400, "Write your comment.");
          await env.DB.prepare("insert into approval_notes (token, who, body, page, kind, created_at) values (?, ?, ?, ?, ?, ?)").bind(token, whoIs, body, oneLine(String(b.page || "")).slice(0, 120), kind, now).run();
          const mail = (async () => {
            if (!env.RESEND_API_KEY || !env.MAIL_FROM || !EMAIL_RE.test(a.created_by || "")) return;
            const what = kind === "approved" ? "approved" : kind === "changes" ? "asked for changes to" : "commented on";
            const E2 = String(a.scope || "").startsWith("studio:") ? await studioMails(env, String(a.scope).slice(7)) : {};
            const M = studioMail(E2, "review", { who: whoIs, action: what, project: oneLine(a.name), studio: oneLine(String(E2?.name || "")) }, { note: body ? paras(body) : "" }, { subject: `${whoIs} ${what} ${oneLine(a.name)}`.slice(0, 150), html: WRAP(`<h2 style="margin:0 0 12px;font-size:20px">${hesc(whoIs)} ${what} ${hesc(a.name)}</h2>${body ? paras(body) : ""}${paras("Open the project in your Studio \u2192 Share for approval to read it and reply.", "margin:0 0 8px;color:#667;font-size:13px")}`) });
            await sendMail(env, a.created_by, M.subject, M.html, void 0, M.from);
          })().catch((e) => {
            if (env.DEBUG) console.log("approval mail:", e?.message);
          });
          if (ctx?.waitUntil) ctx.waitUntil(mail);
          else await mail;
          return json({ ok: true, status: status2, notes: await notes() });
        }
        return err(404, "Not found.");
      }
      if (/^\/site\/[a-z0-9][a-z0-9-]{0,59}\/can$/.test(p) && req.method === "GET") {
        const site = p.split("/")[2], w = await getSetting(env, "site:" + site, "wa").catch(() => null), z = await getSetting(env, "site:" + site, "rz").catch(() => null);
        const pg = [];
        for (const g of ["cf", "pe", "st", "pp"]) if (pgReady(g, await getSetting(env, "site:" + site, g).catch(() => null))) pg.push(g);
        const sc = await siteContent(env, site).catch(() => null), cw = await codeWays(env, site, sc), canCode = cw.any;
        return json({ otp: cw.need, pts: canCode && loyOf(sc).on, via: [cw.wa ? "wa" : "", cw.sms ? "sms" : ""].filter(Boolean), em: emailCheckOn(env, sc), acct: acctOf(env, sc, cw), rz: z?.on && z.secret && z.keyId ? String(z.keyId) : "", pg });
      }
      if (/^\/points\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const site = p.split("/")[2], b = await req.json(), L = loyOf(await siteContent(env, site));
        if (!L.on) return err(404, "Not found.");
        const v = await pointsBal(env, site, b.phone, b.otp, { email: b.email, acct: b.acct });
        if (!v.ok) return err(403, "Verify your mobile number first.");
        return json({ points: v.bal, worth: L.worth, min: L.min, maxPct: L.maxPct, earn: L.earn });
      }
      if (/^\/acct\/(in|me|save|favs|docs)\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const site = p.split("/")[3], b = await req.json(), sc = await siteContentKept(env, site).catch(() => null), cw = await codeWays(env, site, sc), A = acctOf(env, sc, cw);
        if (!A) return err(404, "Not found.");
        if (p.startsWith("/acct/in/")) {
          let key2 = "", kind = "";
          if (A.phone.length && b.phone) {
            const num3 = waNum(b.phone, cw.cc), [exp2, sig] = String(b.otp || "").split(".");
            if (num3 && +exp2 > Date.now() && sig === b64u(await hmac(env.SECRET, "otp:" + site + ":" + num3 + ":" + exp2))) {
              key2 = num3;
              kind = "phone";
            }
          } else if (A.email && b.email) {
            const em = emailKey(b.email), [exp2, sig] = String(b.eotp || "").split(".");
            if (em && +exp2 > Date.now() && sig === b64u(await hmac(env.SECRET, "eotp:" + site + ":" + em + ":" + exp2))) {
              key2 = em;
              kind = "email";
            }
          }
          if (!key2) return err(403, "That code has expired. Ask for a new one.");
          const exp = Date.now() + CUST_DAYS * 864e5;
          return json({ ok: true, key: key2, kind, pass: await custPass(env, site, key2, exp) });
        }
        const key = String(b.key || "");
        if (!await custOk(env, site, key, b.pass)) return err(401, "Please sign in again.");
        const byMail = key.includes("@");
        if (p.startsWith("/acct/docs/")) {
          if (!docsOn(sc)) return err(404, "Not found.");
          const cr = await env.DB.prepare("select name from customers where site = ? and ckey = ?").bind(site, key).first();
          return clientDocs(env, site, { who: "customer", ckey: key, name: oneLine(String(cr?.name || "")).slice(0, 100) || key }, b);
        }
        if (p.startsWith("/acct/favs/")) {
          const favs = cleanFavs(b.favs);
          let kept = {};
          try {
            kept = JSON.parse(String((await env.DB.prepare("select data from profiles where site = ? and ckey = ?").bind(site, key).first())?.data || "{}")) || {};
          } catch {
          }
          await env.DB.prepare("insert into profiles (site, ckey, data) values (?, ?, ?) on conflict (site, ckey) do update set data = excluded.data").bind(site, key, JSON.stringify({ ...kept, favs })).run();
          return json({ ok: true, favs });
        }
        if (p.startsWith("/acct/save/")) {
          const name = oneLine(String(b.name || "")).replace(/\s+/g, " ").slice(0, 100), phone = byMail ? String(b.phone || "").replace(/[^\d+ ()-]/g, "").slice(0, 24) : "", email2 = byMail ? "" : emailKey(b.email);
          if (!byMail && String(b.email || "").trim() && !email2) return err(400, "Enter a valid email address.");
          if (byMail && phone && phone.replace(/\D/g, "").length < 8) return err(400, "Enter a mobile number with at least 8 digits.");
          const addrs = (Array.isArray(b.addresses) ? b.addresses : []).slice(0, 6).map(cleanAddr).filter((a) => a.line1 || a.city || a.pin), now = (/* @__PURE__ */ new Date()).toISOString();
          let kept = {};
          try {
            kept = JSON.parse(String((await env.DB.prepare("select data from profiles where site = ? and ckey = ?").bind(site, key).first())?.data || "{}")) || {};
          } catch {
          }
          const dob = "dob" in b ? /^(19|20)\d\d-\d\d-\d\d$/.test(String(b.dob)) && String(b.dob) <= now.slice(0, 10) ? String(b.dob) : "" : cleanDob(kept.dob), gender = "gender" in b ? cleanGender(b.gender) : cleanGender(kept.gender);
          await env.DB.batch([
            env.DB.prepare("insert into customers (site, ckey, name, phone, email, verified, orders, spent, points, first_at, last_at) values (?, ?, ?, ?, ?, 1, 0, 0, 0, ?, ?) on conflict (site, ckey) do update set name = excluded.name, phone = case when ? = 1 then excluded.phone else phone end, email = case when ? = 1 then email else excluded.email end, verified = 1").bind(site, key, name, byMail ? phone : "+" + key, byMail ? key : email2, now, now, byMail ? 1 : 0, byMail ? 1 : 0),
            env.DB.prepare("insert into profiles (site, ckey, data) values (?, ?, ?) on conflict (site, ckey) do update set data = excluded.data").bind(site, key, JSON.stringify({ addresses: addrs, dob, gender, favs: cleanFavs(kept.favs) }))
          ]);
          return json({ ok: true, profile: { name, phone: byMail ? phone : "+" + key, email: byMail ? key : email2, addresses: addrs, dob, gender } });
        }
        const [row, pfRow, noRows] = await Promise.all([
          env.DB.prepare("select name, phone, email, orders, spent, points, first_at from customers where site = ? and ckey = ?").bind(site, key).first(),
          env.DB.prepare("select data from profiles where site = ? and ckey = ?").bind(site, key).first().catch(() => null),
          env.DB.prepare("select order_no, max(at) t from points where site = ? and ckey = ? and order_no <> '' group by order_no order by t desc limit 25").bind(site, key).all()
        ]);
        let addresses = [], pf = {};
        try {
          pf = JSON.parse(String(pfRow?.data || "{}")) || {};
          addresses = (pf.addresses || []).slice(0, 6).map(cleanAddr);
        } catch {
        }
        const nos = (noRows?.results || []).map((r) => String(r.order_no));
        let found = null;
        if (!nos.length && byMail) {
          found = [];
          for (const r of (await env.DB.prepare(`select data, status, created_at from enquiries where site = ? and instr(lower(data), ?) > 0 and instr(data, '"order_no"') > 0 order by id desc limit 25`).bind(site, `"email":${JSON.stringify(key)}`).all()).results || []) {
            try {
              const d = JSON.parse(r.data);
              if (d?.order_no && String(d.email || "").trim().toLowerCase() === key) {
                nos.push(String(d.order_no));
                found.push(r);
              }
            } catch {
            }
          }
        }
        const orders = [];
        if (nos.length) {
          let rows = found || [];
          if (!found) {
            const by = await Promise.all(nos.map((n) => byRef(env, n, ["instr(data, ?) > 0", `"order_no":${JSON.stringify(n)}`])));
            rows = (await env.DB.prepare(`select data, status, created_at from enquiries where site = ? and (${by.map((x) => x[0]).join(" or ")}) order by created_at desc limit 40`).bind(site, ...by.map((x) => x[1])).all()).results || [];
          }
          for (const r of rows) {
            let d = null;
            try {
              d = JSON.parse(r.data);
            } catch {
              continue;
            }
            if (!nos.includes(String(d.order_no))) continue;
            let items = [];
            try {
              items = JSON.parse(String(d._items || "[]")).slice(0, 40);
            } catch {
            }
            orders.push({ no: String(d.order_no), at: r.created_at, total: String(d.total || ""), status: String(r.status || "new"), mode: String(d.mode || ""), paid: d._paid === "yes", pay: String(d.payment || d.pay || ""), address: String(d.address || ""), name: String(d.name || ""), points: String(d._points || ""), ...d._bill ? (() => {
              try {
                return { bill: JSON.parse(String(d._bill)) };
              } catch {
                return {};
              }
            })() : {}, ...trackOf(d) ? { track: trackShown(trackOf(d)) } : {}, items, text: String(d.items || d.order || d.message || "").slice(0, 2e3) });
          }
        }
        const L = loyOf(sc);
        return json({ ok: true, name: row?.name || "", phone: byMail ? row?.phone || "" : "+" + key, email: byMail ? key : row?.email || "", addresses, favs: cleanFavs(pf.favs), dob: cleanDob(pf.dob), gender: cleanGender(pf.gender), count: Math.max(+row?.orders || 0, orders.length), points: Math.max(0, +row?.points || 0), loyalty: L.on ? { worth: L.worth, min: L.min, maxPct: L.maxPct } : null, orders });
      }
      if (/^\/eotp\/(send|check)\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const site = p.split("/")[3], b = await req.json(), sc = await siteContent(env, site).catch(() => null);
        if (!emailCheckOn(env, sc) && !acctOf(env, sc, { wa: false, sms: false })?.email) return err(404, "Not found.");
        const em = emailKey(b.email);
        if (!em) return err(400, "Enter a valid email address.");
        const k = "e:" + site + ":" + em, now = Date.now();
        if (p.startsWith("/eotp/send/")) {
          const prev = await env.DB.prepare("select sent from otps where k = ?").bind(k).first();
          if (prev && now - prev.sent < 45e3) return err(429, "A code was just sent. Wait a minute before asking for another.");
          const n = await env.DB.prepare("select count(*) n from otps where k like ? and sent > ?").bind("e:" + site + ":%", now - 36e5).first();
          if ((n?.n || 0) >= 150) return err(429, "Too many codes were asked for. Please try again later.");
          const code = String(1e5 + crypto.getRandomValues(new Uint32Array(1))[0] % 9e5), name = oneLine(String(sc?.brand?.name || "")).slice(0, 60) || "your order";
          await env.DB.prepare("insert into otps (k, hash, expires, tries, sent) values (?, ?, ?, 0, ?) on conflict (k) do update set hash = excluded.hash, expires = excluded.expires, tries = 0, sent = excluded.sent").bind(k, b64u(await hmac(env.SECRET, k + ":" + code)), now + 10 * 6e4, now).run();
          try {
            await sendMail(await siteMail(env, site), em, `${code} is your code for ${name}`, `<p>Your code to confirm this email address for ${hesc(name)}:</p><p style="font-size:28px;font-weight:700;letter-spacing:4px">${code}</p><p>It works for 10 minutes. If you didn't ask for it, ignore this email.</p>`);
          } catch {
            const exp2 = now + 45 * 6e4;
            return json({ ok: false, skip: exp2 + "." + b64u(await hmac(env.SECRET, "eskip:" + site + ":" + em + ":" + exp2)) });
          }
          return json({ ok: true });
        }
        const c = await env.DB.prepare("select hash, expires, tries from otps where k = ?").bind(k).first();
        if (!c || c.expires < now) return err(403, "The code has expired. Ask for a new one.");
        if (c.tries >= 5) return err(429, "Too many tries. Ask for a new code.");
        if (c.hash !== b64u(await hmac(env.SECRET, k + ":" + String(b.code || "").trim()))) {
          await env.DB.prepare("update otps set tries = tries + 1 where k = ?").bind(k).run();
          return err(403, "That code isn't right.");
        }
        await env.DB.prepare("update otps set expires = 0 where k = ?").bind(k).run();
        const exp = now + 45 * 6e4;
        return json({ ok: true, token: exp + "." + b64u(await hmac(env.SECRET, "eotp:" + site + ":" + em + ":" + exp)) });
      }
      if (/^\/otp\/(send|check)\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const site = p.split("/")[3], b = await req.json(), sc = await siteContent(env, site).catch(() => null), cw = await codeWays(env, site, sc), w = cw.w;
        if (!(cw.any && (cw.need || loyOf(sc).on || acctOf(env, sc, cw)?.phone.length))) return err(404, "Not found.");
        const via = b.via === "sms" && cw.sms ? "sms" : b.via === "wa" && cw.wa ? "wa" : cw.wa ? "wa" : "sms";
        const num3 = waNum(b.phone, cw.cc);
        if (!num3) return err(400, "Enter your mobile number with its country code.");
        const k = "o:" + site + ":" + num3, now = Date.now();
        if (p.startsWith("/otp/send/")) {
          const prev = await env.DB.prepare("select sent from otps where k = ?").bind(k).first();
          if (prev && now - prev.sent < 45e3) return err(429, "A code was just sent. Wait a minute before asking for another.");
          const n = await env.DB.prepare("select count(*) n from otps where k like ? and sent > ?").bind("o:" + site + ":%", now - 36e5).first();
          if ((n?.n || 0) >= 80) return err(429, "Too many codes were asked for. Please try again later, or call us.");
          const code = String(1e5 + crypto.getRandomValues(new Uint32Array(1))[0] % 9e5);
          await env.DB.prepare("insert into otps (k, hash, expires, tries, sent) values (?, ?, ?, 0, ?) on conflict (k) do update set hash = excluded.hash, expires = excluded.expires, tries = 0, sent = excluded.sent").bind(k, b64u(await hmac(env.SECRET, k + ":" + code)), now + 10 * 6e4, now).run();
          try {
            if (via === "sms") {
              const ref = await smsSend(cw.z, num3, code, siteName(sc, site));
              if (ref) await env.DB.prepare("update otps set hash = ? where k = ?").bind("ref:" + ref, k).run();
            } else await waSend(w, num3, w.tplOtp, [code], code);
          } catch {
            return err(502, `We couldn't send the code ${via === "sms" ? "by SMS" : "on WhatsApp"} just now. Check the number${cw.wa && cw.sms ? ", try the other way" : ""}, or call us to order.`);
          }
          return json({ ok: true, via });
        }
        const c = await env.DB.prepare("select hash, expires, tries from otps where k = ?").bind(k).first();
        if (!c || c.expires < now) return err(403, "The code has expired. Ask for a new one.");
        if (c.tries >= 5) return err(429, "Too many tries. Ask for a new code.");
        const typed = String(b.code || "").trim(), right = String(c.hash).startsWith("ref:") ? /^\d{4,8}$/.test(typed) && !!cw.z && await mcCheck(cw.z, num3, String(c.hash).slice(4), typed).catch(() => false) : c.hash === b64u(await hmac(env.SECRET, k + ":" + typed));
        if (!right) {
          await env.DB.prepare("update otps set tries = tries + 1 where k = ?").bind(k).run();
          return err(403, "That code isn't right.");
        }
        await env.DB.prepare("update otps set expires = 0 where k = ?").bind(k).run();
        const exp = now + 45 * 6e4;
        return json({ ok: true, token: exp + "." + b64u(await hmac(env.SECRET, "otp:" + site + ":" + num3 + ":" + exp)) + (via === "sms" ? ".s" : "") });
      }
      if (/^\/hook\/pos\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const site = p.split("/")[3], key = b64u(await hmac(env.SECRET, "pos:" + site)).slice(0, 32);
        if (u.searchParams.get("k") !== key) return err(403, "Not allowed.");
        const z = await getSetting(env, "site:" + site, "pos").catch(() => null);
        if (!posReady(z)) return err(404, "Not set up.");
        const b = await req.json().catch(() => ({})), no = String(b.orderID || b.clientOrderID || ""), st = POS_STATUS[String(b.status)];
        if (String(b.restID || "") !== String(z.restId) || !/^[A-Z0-9][A-Z0-9-]{3,29}$/.test(no) || !st) return json({ success: false, message: "Unknown order or status." }, 400);
        const by = await byRef(env, no, ["data like ?", `%"order_no":"${no}"%`]);
        const rows = (await env.DB.prepare(`select id, data, status from enquiries where site = ? and ${by[0]} order by id desc limit 5`).bind(site, by[1]).all()).results || [];
        const row = rows.find((r) => {
          try {
            return JSON.parse(r.data).order_no === no;
          } catch {
            return false;
          }
        });
        if (!row) return json({ success: false, message: "Order not found." }, 404);
        const d = JSON.parse(row.data);
        d._pos = "Petpooja: " + { accepted: "accepted", ready: "food ready", out: "dispatched", done: "delivered", cancelled: "cancelled" }[st] + (b.cancel_reason ? " (" + oneLine(String(b.cancel_reason)).slice(0, 120) + ")" : "") + (b.rider_name ? `, rider ${oneLine(String(b.rider_name)).slice(0, 60)} ${String(b.rider_phone_number || "").replace(/[^\d+ ]/g, "").slice(0, 20)}` : "");
        if (+b.minimum_prep_time > 0) d._pos_prep = String(Math.round(+b.minimum_prep_time));
        await env.DB.prepare("update enquiries set status = ?, data = ? where id = ?").bind(st, JSON.stringify(d), row.id).run();
        return json({ success: true, message: "Order status updated." });
      }
      if (/^\/pay\/(rz|cf|pe|st|pp)\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const g = p.split("/")[2], site = p.split("/")[3], z = await getSetting(env, "site:" + site, g);
        if (!pgReady(g, z)) return err(404, "Online payment isn't set up for this site.");
        const q = await req.json(), no = String(q.order_no || "");
        if (!/^[A-Z0-9][A-Z0-9-]{3,29}$/.test(no)) return err(400, "Which order?");
        const c = await siteContent(env, site), rest = isRest(c);
        if (g !== "rz" && !pgOn(c, g)) return err(404, "That way to pay isn't switched on for this site.");
        q._bal = +q.points > 0 ? (await pointsBal(env, site, q.phone, q.otp, { email: q.email, acct: q.acct })).bal : 0;
        const bill = rest ? restBill(c, q) : Array.isArray(shopOf(c)?.products) ? shopBill(shopOf(c), q) : { error: "This site doesn't take orders." };
        if ("error" in bill) return err(409, bill.error);
        if (invOn(c)) {
          const sorry = await stockCheck(env, site, c, { items: q.items });
          if (sorry) return err(409, sorry);
        }
        if (Math.abs(bill.total - (+q.total || 0)) > 0.5) return err(409, rest ? "The menu or its prices changed while you were ordering. Refresh the page and check your cart." : "Prices or delivery charges changed while you were ordering. Refresh the page and check your cart.");
        const n = await env.DB.prepare("select count(*) n from payments where site = ? and created_at > ?").bind(site, new Date(Date.now() - 36e5).toISOString()).first();
        if ((n?.n || 0) >= 200) return err(429, "Too many payments were started. Please try again in a while.");
        const amount = Math.round(bill.total * 100), cur = siteCur(c);
        if (PG[g].inr ? cur !== "INR" || amount < 100 : !PG_CUR.includes(cur) || amount < 100) return err(400, PG[g].inr ? `${PG[g].name} works for totals in rupees of \u20B91 or more.` : `${PG[g].name} can't take this site's currency here.`);
        let back = "";
        if (g !== "rz") {
          let b = null;
          try {
            b = new URL(String(q.back || ""));
          } catch {
          }
          if (!b || !/^https?:$/.test(b.protocol)) return err(400, "Where should the payment come back to?");
          back = b.origin + b.pathname + "?paid=" + g + "&o=" + encodeURIComponent(no);
        }
        const cust = { name: oneLine(String(q.name || "")).slice(0, 100), email: String(q.email || "").trim().slice(0, 200), phone: String(q.phone || "").slice(0, 30) };
        const id = no + "-" + Array.from(crypto.getRandomValues(new Uint8Array(5)), (x) => x.toString(16).padStart(2, "0")).join("");
        let made;
        try {
          made = await pgStart(g, z, { no, id, amount, cur, back, name: siteName(c, site), cust });
        } catch (e) {
          return err(e instanceof PgError && !e.keys && /needs a/.test(e.message) ? 400 : 502, e instanceof PgError ? e.message : `${PG[g].name} couldn't start the payment just now. Please try again, or choose another way to pay.`);
        }
        await env.DB.prepare("insert into payments (rz_order, site, order_no, amount, status, created_at) values (?, ?, ?, ?, 'created', ?)").bind(made.ref, site, no, amount, (/* @__PURE__ */ new Date()).toISOString()).run();
        return json({ ...made.out, ref: made.ref, amount, currency: cur, name: siteName(c, site) });
      }
      if (/^\/reg\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "GET") {
        const site = p.split("/")[2];
        await ensure(env);
        const c = await siteContent(env, site).catch(() => null);
        if (!isEvt(c)) return err(404, "Not found.");
        const pay = [];
        for (const g of Object.keys(PG)) if (pgOn(c, g) && pgReady(g, await getSetting(env, "site:" + site, g).catch(() => null))) pay.push(g);
        return new Response(JSON.stringify({ open: evtOpen(c), pay, left: await evtLeft(env, site, c) }), { headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
      }
      if (/^\/reg\/pay\/(rz|cf|pe|st|pp)\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const g = p.split("/")[3], site = p.split("/")[4], z = await getSetting(env, "site:" + site, g).catch(() => null);
        if (!pgReady(g, z)) return err(404, "Online payment isn't set up for this site.");
        const q = await req.json().catch(() => ({})), no = String(q.reg_no || "");
        if (!/^REG-[A-Z0-9]{6}$/.test(no)) return err(400, "Which registration?");
        const c = await siteContent(env, site);
        if (!isEvt(c) || !pgOn(c, g)) return err(404, "That way to pay isn't switched on for this site.");
        const bill = evtBill(c, q);
        if ("error" in bill) return err(409, bill.error);
        if (!(bill.total > 0)) return err(400, "There is nothing to pay for this registration.");
        {
          const full = await evtFull(env, site, c, bill);
          if (full) return err(409, full);
        }
        const n = await env.DB.prepare("select count(*) n from payments where site = ? and created_at > ?").bind(site, new Date(Date.now() - 36e5).toISOString()).first();
        if ((n?.n || 0) >= 200) return err(429, "Too many payments were started. Please try again in a while.");
        const amount = Math.round(bill.total * 100), cur = siteCur(c);
        if (PG[g].inr ? cur !== "INR" || amount < 100 : !PG_CUR.includes(cur) || amount < 100) return err(400, PG[g].inr ? `${PG[g].name} works for totals in rupees of \u20B91 or more.` : `${PG[g].name} can't take this site's currency here.`);
        let back = "";
        if (g !== "rz") {
          let b = null;
          try {
            b = new URL(String(q.back || ""));
          } catch {
          }
          if (!b || !/^https?:$/.test(b.protocol)) return err(400, "Where should the payment come back to?");
          back = b.origin + b.pathname + "?paid=" + g + "&o=" + encodeURIComponent(no);
        }
        const cust = { name: oneLine(String(q.name || "")).slice(0, 100), email: String(q.email || "").trim().slice(0, 200), phone: String(q.phone || "").slice(0, 30) };
        const id = no + "-" + Array.from(crypto.getRandomValues(new Uint8Array(5)), (x) => x.toString(16).padStart(2, "0")).join("");
        let made;
        try {
          made = await pgStart(g, z, { no, id, amount, cur, back, name: siteName(c, site), cust });
        } catch (e) {
          return err(e instanceof PgError && !e.keys && /needs a/.test(e.message) ? 400 : 502, e instanceof PgError ? e.message : `${PG[g].name} couldn't start the payment just now. Please try again, or choose another way to pay.`);
        }
        await env.DB.prepare("insert into payments (rz_order, site, order_no, amount, status, created_at) values (?, ?, ?, ?, 'created', ?)").bind(made.ref, site, no, amount, (/* @__PURE__ */ new Date()).toISOString()).run();
        return json({ ...made.out, ref: made.ref, amount, currency: cur, name: siteName(c, site) });
      }
      if (/^\/reg\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const site = p.split("/")[2];
        await ensure(env);
        const raw = await req.text();
        if (raw.length > 2e4) return err(413, "Too long.");
        let q;
        try {
          q = JSON.parse(raw || "{}");
        } catch {
          return err(400, "Couldn't read the registration.");
        }
        if (q.website || q.took != null && Number(q.took) < 1500 && !q.pay) return json({ ok: true });
        const data = {};
        for (const [k, v] of Object.entries(q.data || {}).slice(0, 34)) if (/^[a-z0-9][\w-]{0,39}$/i.test(k) && v != null && String(v).trim()) data[k] = String(v).slice(0, 3e3);
        const no = String(data.reg_no || "");
        if (!/^REG-[A-Z0-9]{6}$/.test(no)) return err(400, "The registration has no number. Refresh the page and try again.");
        if (!oneLine(data.name || "") || !EMAIL_RE.test(String(data.email || "").trim())) return err(400, "Please give your name and a valid email address.");
        const c = await siteContent(env, site).catch(() => null);
        if (!isEvt(c)) return err(404, "This site doesn't take registrations.");
        const by = await byRef(env, no, ["instr(data, ?) > 0", `"reg_no":"${no}"`]);
        if (await env.DB.prepare(`select 1 x from enquiries where site = ? and ${by[0]} limit 1`).bind(site, by[1]).first()) return json({ ok: true, again: true });
        const bill = evtBill(c, q.cart || {});
        if ("error" in bill) return err(409, bill.error);
        const hour = new Date(Date.now() - 36e5).toISOString();
        if (+((await env.DB.prepare("select count(*) n from enquiries where site = ? and created_at > ?").bind(site, hour).first())?.n || 0) >= 600) return err(429, "Too many registrations just now. Please try again in a few minutes.");
        const amount = Math.round(bill.total * 100), cur = siteCur(c), P = q.pay && typeof q.pay === "object" ? q.pay : null;
        for (const k of ["tickets", "count", "total", "payment", "pay_gw", "type"]) delete data[k];
        data.type = EVT_REG[bill.kind].label;
        if (bill.lines.length) {
          data.tickets = bill.lines.map((l) => (EVT_REG[bill.kind].qty || l.qty > 1 ? l.qty + " \xD7 " : "") + l.name).join(", ");
          data.count = String(bill.count);
          data._lines = JSON.stringify(bill.lines.map((l) => ({ name: l.name, qty: l.qty })));
        }
        if (amount > 0) {
          data.total = pgMoney(cur || "INR", amount);
          if (P && P.rz_order) {
            const z = await getSetting(env, "site:" + site, "rz").catch(() => null);
            const row = z?.secret ? await env.DB.prepare("select order_no, amount from payments where rz_order = ? and site = ?").bind(String(P.rz_order), site).first() : null;
            const want = row ? hex3((await hmac(z.secret, P.rz_order + "|" + P.rz_payment)).buffer) : "";
            if (!row || row.order_no !== no || row.amount !== amount || !want || want !== String(P.rz_sig || "")) return err(400, "The payment couldn't be confirmed. If money left your account, contact us with your registration number " + no + ".");
            await env.DB.prepare("update payments set status = 'paid' where rz_order = ?").bind(String(P.rz_order)).run();
            data._paid = "yes";
            data._paid_by = `Razorpay, ${pgMoney(cur, amount)}, ${String(P.rz_payment).slice(0, 40)}`;
            data.payment = "Paid online";
            data.pay_gw = "Razorpay";
          } else if (P && P.gw) {
            const g = String(P.gw), ref = String(P.ref || ""), z = PG[g] && g !== "rz" && ref.startsWith(g + ":") ? await getSetting(env, "site:" + site, g).catch(() => null) : null;
            const row = pgReady(g, z) ? await env.DB.prepare("select order_no, amount, status from payments where rz_order = ? and site = ?").bind(ref, site).first() : null;
            if (!row || row.order_no !== no || row.amount !== amount) return err(400, "The payment couldn't be confirmed. If money left your account, contact us with your registration number " + no + ".");
            let got;
            try {
              got = await pgCheck(g, z, ref.slice(3), row.amount, cur);
            } catch {
              return err(502, `We couldn't reach ${PG[g].name} to confirm the payment. Please try again in a moment.`);
            }
            if (!got.paid) return err(402, "The payment wasn't completed, so you aren't registered yet. You can try again.");
            await env.DB.prepare("update payments set status = 'paid' where rz_order = ?").bind(ref).run();
            data._paid = "yes";
            data._paid_by = `${PG[g].name}, ${pgMoney(cur, amount)}, ${got.id.slice(0, 60)}`;
            data.payment = "Paid online";
            data.pay_gw = PG[g].name;
          } else {
            let online = false;
            if (c.register.payLater === false) {
              for (const g of Object.keys(PG)) if (pgOn(c, g) && pgReady(g, await getSetting(env, "site:" + site, g).catch(() => null))) {
                online = true;
                break;
              }
            }
            if (online) return err(402, "Please pay online to complete your registration.");
            data.payment = oneLine(String(c.register.payLaterLabel || "Pay at the venue")).slice(0, 120);
          }
        }
        {
          const full = await evtFull(env, site, c, bill);
          if (full) {
            if (data._paid !== "yes") return err(409, full);
            data._full = "Paid after the places ran out: " + full;
          }
        }
        const page = String(q.page || "").slice(0, 200), made = await env.DB.prepare("insert into enquiries (site, data, page, created_at) values (?, ?, ?, ?) returning id").bind(site, JSON.stringify(data), page, (/* @__PURE__ */ new Date()).toISOString()).first();
        const rowId = made?.id, mail = Promise.all([notifyEnquiry(env, site, data, page).catch((e) => "Not emailed: " + String(e?.message || e).slice(0, 300)), waAlert(env, site, data).catch(() => ""), regMail(env, site, c, data).catch(() => "")]).then(([said, wa, rm]) => (said || wa || rm) && rowId ? env.DB.prepare("update enquiries set data = ? where id = ? and site = ?").bind(JSON.stringify({ ...data, ...said ? { _mail: said } : {}, ...wa ? { _wa: wa } : {}, ...rm ? { _rmail: rm } : {} }), rowId, site).run() : null).catch(() => {
        });
        if (ctx?.waitUntil) ctx.waitUntil(mail);
        else await mail;
        return json({ ok: true, paid: data._paid === "yes" });
      }
      if (p.startsWith("/order/") && req.method === "GET") {
        const [, , site, no] = p.split("/"), k = u.searchParams.get("k") || "";
        if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(site || "") || !/^[A-Z0-9][A-Z0-9-]{3,29}$/.test(no || "") || !/^[a-f0-9]{16,64}$/.test(k)) return err(404, "Not found.");
        const by = await byRef(env, no, ["data like ?", `%"order_no":"${no}"%`]);
        const rows = (await env.DB.prepare(`select status, data from enquiries where site = ? and ${by[0]} order by id desc limit 5`).bind(site, by[1]).all()).results || [];
        const hit = rows.find((r) => {
          try {
            const d = JSON.parse(r.data);
            return d.order_no === no && d.okey === k;
          } catch {
            return false;
          }
        });
        if (!hit) return err(404, "Not found.");
        let paid = "", track = null;
        try {
          const hd = JSON.parse(hit.data);
          paid = String(hd._paid || "");
          track = trackShown(trackOf(hd));
        } catch {
        }
        return json({ status: hit.status, paid, ...track ? { track } : {} });
      }
      if (/^\/rev\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "GET") {
        const site = p.split("/")[2], item = (u.searchParams.get("item") || "").slice(0, 200);
        await ensure(env);
        const hdr = { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" };
        if (!item) {
          const s = {};
          for (const r of (await env.DB.prepare("select item, avg(rating) a, count(*) n from reviews where site = ? and status = 'live' group by item limit 3000").bind(site).all()).results || []) s[String(r.item)] = [Math.round(+r.a * 10) / 10, +r.n];
          return new Response(JSON.stringify({ s }), { headers: hdr });
        }
        const rows = (await env.DB.prepare("select id, name, rating, title, body, verified, reply, created_at from reviews where site = ? and item = ? and status = 'live' order by id desc limit 60").bind(site, item).all()).results || [];
        const hist = [0, 0, 0, 0, 0];
        let sum = 0;
        for (const r of rows) {
          hist[Math.max(1, Math.min(5, r.rating)) - 1]++;
          sum += r.rating;
        }
        return new Response(JSON.stringify({ n: rows.length, a: rows.length ? Math.round(sum / rows.length * 10) / 10 : 0, hist, list: rows.slice(0, 30).map(revShown) }), { headers: hdr });
      }
      if (/^\/rev\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const site = p.split("/")[2], b = await req.json().catch(() => ({}));
        await ensure(env);
        const c = await siteContent(env, site).catch(() => null);
        if (!revOn(c)) return err(404, "Reviews aren't switched on for this site.");
        if (String(b.hp || "")) return json({ ok: true, status: "pending" });
        const it = stockItems(c).find((x) => !x.opt && x.item === String(b.item || ""));
        if (!it) return err(404, "We couldn't find that item.");
        const rating = Math.round(+b.rating), body = String(b.body || "").replace(/\r/g, "").trim().slice(0, 1500), name = oneLine(String(b.name || "")).slice(0, 60), title = oneLine(String(b.title || "")).slice(0, 100), email2 = String(b.email || "").trim().toLowerCase().slice(0, 120);
        if (!(rating >= 1 && rating <= 5)) return err(400, "Choose a star rating.");
        if (!name) return err(400, "Please give your name.");
        if (body.length < 3) return err(400, "Please write a few words about it.");
        if (email2 && !EMAIL_RE.test(email2)) return err(400, "That email address doesn't look right.");
        if (c.reviews.needEmail !== false && !email2) return err(400, "Please give your email address (it is never shown).");
        const hour = new Date(Date.now() - 36e5).toISOString();
        if (+((await env.DB.prepare("select count(*) n from reviews where site = ? and created_at > ?").bind(site, hour).first())?.n || 0) >= 40) return err(429, "Too many reviews just now. Please try again in a while.");
        if (email2 && await env.DB.prepare("select 1 x from reviews where site = ? and item = ? and email = ?").bind(site, it.item, email2).first()) return err(409, "You've already reviewed this.");
        let verified = 0;
        if (email2) {
          const nm = JSON.stringify(it.name.split(" \xB7 ")[0]).slice(1, -1);
          verified = await env.DB.prepare(`select 1 x from enquiries where site = ? and status != 'cancelled' and instr(data, '"order_no"') > 0 and instr(lower(data), ?) > 0 and instr(data, ?) > 0 limit 1`).bind(site, email2, nm).first() ? 1 : 0;
        }
        if (c.reviews.buyersOnly && !verified) return err(403, "Only people who have ordered this can review it. Use the email address you ordered with.");
        const live = c.reviews.auto === true || c.reviews.trustBuyers && verified;
        await env.DB.prepare("insert into reviews (site, item, label, name, email, rating, title, body, verified, status, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(site, it.item, it.name.slice(0, 120), name, email2, rating, title, body, verified, live ? "live" : "pending", (/* @__PURE__ */ new Date()).toISOString()).run();
        if (!live && c.reviews.alert !== false && (await siteMail(env, site)).RESEND_API_KEY && (await siteMail(env, site)).MAIL_FROM) {
          const to = await ownerTo(env, site, c, c.reviews.alertTo);
          if (to.length) {
            const mm = sendMail(await siteMail(env, site), to, `New review to approve: ${it.name}`.slice(0, 150), WRAP(`<h2 style="margin:0 0 12px;font-size:20px">New review for ${hesc(it.name)}</h2>${paras(`${"\u2605".repeat(rating)}${"\u2606".repeat(5 - rating)}  ${name}${verified ? " (verified buyer)" : ""}
${title ? title + "\n" : ""}
${body}`)}${paras("Approve or hide it under Reviews in your site's admin page.", "margin:0 0 8px;color:#667;font-size:13px")}`)).catch(() => {
            });
            if (ctx?.waitUntil) ctx.waitUntil(mm);
            else await mm;
          }
        }
        return json({ ok: true, status: live ? "live" : "pending" });
      }
      if (/^\/cart\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const site = p.split("/")[2], b = await req.json().catch(() => ({}));
        await ensure(env);
        const c = await siteContent(env, site).catch(() => null);
        if (!recOn(c)) return json({ ok: true, off: true });
        const email2 = String(b.email || "").trim().slice(0, 120);
        if (!EMAIL_RE.test(email2)) return json({ ok: true });
        const lines2 = Array.isArray(b.lines) ? b.lines.slice(0, 40) : [], key = recKey(email2);
        if (!lines2.length) {
          await env.DB.prepare("delete from carts where site = ? and ckey = ? and status = 'open'").bind(site, key).run();
          return json({ ok: true });
        }
        const items = (Array.isArray(b.items) ? b.items : []).slice(0, 40).map((x) => ({ n: oneLine(String(x?.n || "")).slice(0, 100), q: Math.max(1, Math.min(999, Math.round(+x?.q || 1))) })).filter((x) => x.n);
        const total = Math.max(0, Math.min(1e7, +b.total || 0)), now = (/* @__PURE__ */ new Date()).toISOString();
        let back = "";
        try {
          const u2 = new URL(String(b.back || ""));
          const o = req.headers.get("origin");
          if (u2.protocol === "https:" && (!o || o === u2.origin)) back = (u2.origin + u2.pathname).slice(0, 300);
        } catch {
        }
        const old = await env.DB.prepare("select status, lines, tok from carts where site = ? and ckey = ?").bind(site, key).first();
        if (old?.status === "stop") return json({ ok: true });
        const ls = JSON.stringify(lines2).slice(0, 12e3), same = old && old.lines === ls && old.status === "open";
        await env.DB.prepare("insert into carts (site, ckey, tok, email, name, phone, lines, items, total, cur, back, status, sent, order_no, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', 0, '', ?, ?) on conflict (site, ckey) do update set name = excluded.name, phone = excluded.phone, lines = excluded.lines, items = excluded.items, total = excluded.total, back = excluded.back, status = 'open', order_no = '', " + (same ? "" : "sent = 0, sent_at = null, ") + "updated_at = " + (same ? "carts.updated_at" : "excluded.updated_at")).bind(site, key, recTok(), email2.toLowerCase(), oneLine(String(b.name || "")).slice(0, 80), oneLine(String(b.phone || "")).slice(0, 30), ls, JSON.stringify(items).slice(0, 6e3), total, siteCur(c), back, now, now).run();
        const sw = recSweep(env, new URL(req.url).origin).catch(() => 0);
        if (ctx?.waitUntil) ctx.waitUntil(sw);
        else await sw;
        return json({ ok: true });
      }
      if (/^\/cart\/[a-z0-9][a-z0-9-]{0,59}\/[a-f0-9]{32}$/.test(p) && req.method === "GET") {
        const [, , site, tok] = p.split("/");
        await ensure(env);
        const r = await env.DB.prepare("select lines, status from carts where site = ? and tok = ?").bind(site, tok).first();
        if (!r || r.status === "recovered") return json({ lines: [] });
        return json({ lines: JSON.parse(r.lines) });
      }
      if (/^\/cart\/[a-z0-9][a-z0-9-]{0,59}\/[a-f0-9]{32}\/stop$/.test(p) && req.method === "GET") {
        const [, , site, tok] = p.split("/");
        await ensure(env);
        await env.DB.prepare("update carts set status = 'stop' where site = ? and tok = ? and status = 'open'").bind(site, tok).run();
        return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font:16px system-ui;max-width:420px;margin:15vh auto;padding:0 20px"><h2>No more reminders</h2><p>We won't email you about this cart again.</p>`, { headers: { "Content-Type": "text/html; charset=utf-8" } });
      }
      if (/^\/stock\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "GET") {
        const site = p.split("/")[2];
        await ensure(env);
        const s = {};
        for (const r of (await env.DB.prepare("select item, qty from stock where site = ? limit 3000").bind(site).all()).results || []) s[String(r.item)] = Math.max(0, Math.min(99, +r.qty || 0));
        {
          const sw = recSweep(env, new URL(req.url).origin).catch(() => 0);
          if (ctx?.waitUntil) ctx.waitUntil(sw);
        }
        return new Response(JSON.stringify({ s }), { headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
      }
      if (/^\/track\/[a-z0-9][a-z0-9-]{0,59}$/.test(p) && req.method === "POST") {
        const site = p.split("/")[2], b = await req.json().catch(() => ({})), no = String(b.no || "").trim().toUpperCase();
        if (!/^[A-Z0-9][A-Z0-9-]{3,29}$/.test(no)) return err(404, "We couldn't find that order. Check the order number.");
        const byKey = /^[a-f0-9]{16,64}$/.test(String(b.k || ""));
        if (!byKey) {
          const now = Date.now(), k = "trk:" + site + ":" + Math.floor(now / 36e5);
          const n = await env.DB.prepare("select tries from otps where k = ?").bind(k).first();
          if ((n?.tries || 0) >= 400) return err(429, "Too many lookups just now. Please try again later.");
          await env.DB.prepare("insert into otps (k, hash, expires, tries, sent) values (?, '', ?, 1, ?) on conflict (k) do update set tries = tries + 1").bind(k, now + 2 * 36e5, now).run();
        }
        const by = await byRef(env, no, ["data like ?", `%"order_no":"${no}"%`]);
        const rows = (await env.DB.prepare(`select id, status, data, created_at from enquiries where site = ? and ${by[0]} order by id desc limit 5`).bind(site, by[1]).all()).results || [];
        let cust = "";
        if (b.key && await custOk(env, site, String(b.key), b.pass)) cust = String(b.key);
        const same = (d, c) => {
          const e = emailKey(c);
          if (e) return e === emailKey(d.email);
          const a = String(c || "").replace(/\D/g, ""), z = String(d.phone || "").replace(/\D/g, "");
          return a.length >= 8 && z.length >= 8 && a.slice(-10) === z.slice(-10);
        };
        let hit = null, hd = null;
        for (const r of rows) {
          let d;
          try {
            d = JSON.parse(r.data);
          } catch {
            continue;
          }
          if (d.order_no !== no) continue;
          if (byKey && d.okey === b.k || cust && same(d, cust.includes("@") ? cust : "+" + cust) || b.contact && same(d, String(b.contact))) {
            hit = r;
            hd = d;
            break;
          }
        }
        if (!hit) return err(404, "We couldn't find that order. Check the order number and the mobile number or email you ordered with.");
        const got = await shipLive(env, site, hit.id, hd, hit.status).catch(() => ({ live: null, why: "", status: hit.status }));
        const L = got.live;
        return json({ no, at: hit.created_at, status: got.status, total: String(hd.total || ""), paid: hd._paid === "yes", track: trackShown(trackOf(hd)), live: L ? { st: L.st, label: TRACK_STATES[L.st] || L.say, say: L.say, eta: L.eta, link: L.link, ev: L.ev, at: L.t } : null });
      }
      if (p.startsWith("/sb/") && req.method === "GET") {
        const id = studioId(p.split("/")[2] || "");
        const b = id ? await dqBrand(env, id) : null;
        if (!b) return err(404, "Not found.");
        return new Response(JSON.stringify(b), { headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "public, max-age=60" } });
      }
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
      if (p.startsWith("/dq/photo-used/") && req.method === "POST") {
        const id = studioId(p.split("/")[3] || "");
        if (!id) return err(404, "Not found.");
        return dqPhotoUsed(env, id, req);
      }
      if (p.startsWith("/dq/kindphotos/") && req.method === "GET") {
        const id = studioId(p.split("/")[3] || "");
        if (!id) return err(404, "Not found.");
        const KIND_WORDS = { restaurant: "indian restaurant food", business: "small business india", events: "event india", store: "shop products india", portfolio: "creative workspace" };
        const k = String(u.searchParams.get("k") || ""), t = String(u.searchParams.get("t") || "").slice(0, 60), tw = t.startsWith(k + ":") ? photoKeyWords(t) : "", words2 = tw || KIND_WORDS[k];
        if (!words2) return err(400, "Unknown kind.");
        if (!await dqRate(env, "dqkp:" + id, 3e3, 3600)) return json({ photos: [] });
        const r = await themePhotos(env, words2, 12);
        return new Response(JSON.stringify({ photos: (r.photos || []).map((x) => ({ url: x.url, thumb: x.thumb, by: x.by, link: x.link, page: x.page, alt: x.alt, src: x.src })) }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=3600", ...cors } });
      }
      if (p.startsWith("/dq/packvideos/") && req.method === "GET") {
        const id = studioId(p.split("/")[3] || "");
        if (!id) return err(404, "Not found.");
        const t = String(u.searchParams.get("t") || "").slice(0, 60), words2 = t.startsWith("pack:v-") ? photoKeyWords(t) : "";
        if (!words2) return err(400, "Unknown pack.");
        if (!await dqRate(env, "dqpv:" + id, 600, 3600)) return json({ videos: [] });
        const r = await packVideos(env, words2);
        return new Response(JSON.stringify({ videos: r.videos || [], error: r.error || void 0 }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=3600", ...cors } });
      }
      if (p.startsWith("/dq/image/") && req.method === "POST") {
        const id = studioId(p.split("/")[3] || "");
        if (!id) return err(404, "Not found.");
        return dqImage(env, id, req);
      }
      if (p.startsWith("/dq/understand/") && req.method === "POST") {
        const id = studioId(p.split("/")[3] || "");
        if (!id) return err(404, "Not found.");
        return dqUnderstand(env, id, req);
      }
      if (p.startsWith("/dq/read/") && req.method === "POST") {
        const id = studioId(p.split("/")[3] || "");
        if (!id) return err(404, "Not found.");
        return dqRead(env, id, req);
      }
      if (/^\/dq\/otp\/(send|check)\/[a-z0-9-]+$/.test(p) && req.method === "POST") {
        const id = studioId(p.split("/")[4] || "");
        if (!id) return err(404, "Not found.");
        return dqOtp(env, id, req, p.startsWith("/dq/otp/send/"));
      }
      if (/^\/dqn\/[a-z0-9-]+$/.test(p) && req.method === "POST") {
        const id = studioId(p.split("/")[2] || "");
        if (!id) return err(404, "Not found.");
        const ip = req.headers.get("cf-connecting-ip") || "x";
        if (!await dqRate(env, "dqn:" + ip, 20, 3600)) return err(429, "Too many tries just now.");
        return diyNote(env, id, req);
      }
      if (/^\/dqm\/[a-z0-9-]+$/.test(p) && req.method === "POST") {
        const id = studioId(p.split("/")[2] || "");
        if (!id) return err(404, "Not found.");
        const ip = req.headers.get("cf-connecting-ip") || "x";
        if (!await dqRate(env, "dqm:" + ip, 300, 3600)) return err(429, "Too many tries just now. Please wait a little.");
        return diyDomainKey(env, id, req);
      }
      if (/^\/(dqa|dqc)\/[a-z0-9-]+$/.test(p) && req.method === "POST") {
        const id = studioId(p.split("/")[2] || "");
        if (!id) return err(404, "Not found.");
        const ip = req.headers.get("cf-connecting-ip") || "x";
        if (!await dqRate(env, "dqa:" + ip, p.startsWith("/dqa/") ? 3e3 : 400, 3600)) return err(429, "Too many tries just now. Please wait a little.");
        return p.startsWith("/dqa/") ? diyAuto(env, id, req) : diyChoose(env, id, req);
      }
      if (/^\/dqp\/[a-z0-9-]+(\/done|\/coupon)?$/.test(p) && req.method === "POST") {
        const id = studioId(p.split("/")[2] || "");
        if (!id) return err(404, "Not found.");
        const ip = req.headers.get("cf-connecting-ip") || "x";
        if (!await dqRate(env, "dqp:" + ip, 30, 3600)) return err(429, "Too many tries just now. Please wait a little.");
        if (p.endsWith("/coupon")) {
          if (!await dqRate(env, "dqc:" + ip, 12, 3600)) return err(429, "Too many codes tried just now. Please wait a little.");
          return diyCouponCheck(env, id, req);
        }
        return p.endsWith("/done") ? diyPayDone(env, id, req) : diyPayStart(env, id, req);
      }
      if (/^\/dqb\/[a-z0-9-]+$/.test(p) && req.method === "POST") {
        const id = studioId(p.split("/")[2] || "");
        if (!id) return err(404, "Not found.");
        const ip = req.headers.get("cf-connecting-ip") || "x";
        if (!await dqRate(env, "dqb:" + ip, 30, 3600)) return err(429, "Too many tries just now. Please wait a little.");
        return diyBrief(env, id, req);
      }
      if (/^\/dqt\/[a-z0-9-]+$/.test(p) && req.method === "POST") {
        const id = studioId(p.split("/")[2] || "");
        if (!id) return err(404, "Not found.");
        return diyTrack(env, id, req);
      }
      if (p.startsWith("/dq/draft/") && req.method === "POST") {
        const id = studioId(p.split("/")[3] || "");
        if (!id) return err(404, "Not found.");
        return dqDraft(env, id, req);
      }
      if (p.startsWith("/dq/write/") && req.method === "POST") {
        const id = studioId(p.split("/")[3] || "");
        if (!id) return err(404, "Not found.");
        return dqWrite(env, id, req);
      }
      if (/^\/dq\/[a-z0-9-]+$/.test(p) && !["/dq/addresses", "/dq/subproj", "/dq/subzone", "/dq/paysync", "/dq/list", "/dq/get", "/dq/status", "/dq/delete", "/dq/drafts", "/dq/draft-delete", "/dq/link", "/dq/track", "/dq/sync", "/dq/approve", "/dq/note", "/dq/briefs", "/dq/bfile", "/dq/markpaid", "/dq/waive", "/dq/decline"].includes(p) && req.method === "POST") {
        const id = studioId(p.split("/")[2]);
        if (!id) return err(404, "Not found.");
        return dqSubmit(env, id, req, ctx);
      }
      if (p.startsWith("/enquire/") && req.method === "POST") {
        const site = p.split("/")[2];
        if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(site)) return err(404, "Not found.");
        const raw = await req.text();
        if (raw.length > 2e4) return err(413, "Too long.");
        const q = JSON.parse(raw || "{}");
        if (q.website || q.took != null && Number(q.took) < 1500 && !(q.data && q.data.order_no)) return json({ ok: true });
        const data = {};
        for (const [k, v] of Object.entries(q.data || {}).slice(0, 25)) if (/^[a-z0-9][\w-]{0,39}$/i.test(k) && v != null && String(v).trim()) data[k] = String(v).slice(0, 5e3);
        if (!Object.keys(data).length) return err(400, "The form was empty.");
        let who2 = "";
        if (data.order_no) {
          const sc0 = await siteContent(env, site).catch(() => null), cw = await codeWays(env, site, sc0), A = acctOf(env, sc0, cw);
          const me = await custWho(env, site, A, cw.cc, data.phone, data.email, data.acct_token);
          delete data.acct_token;
          who2 = me.key;
          if (me.kind === "phone") data._phone = "Verified (signed in)";
          if (me.kind === "email") data._email = "Verified (signed in)";
          if (cw.any && me.kind !== "phone") {
            const num3 = waNum(data.phone, cw.cc), [exp, sig, how] = String(data.otp_token || "").split(".");
            const proved = !!num3 && +exp > Date.now() && sig === b64u(await hmac(env.SECRET, "otp:" + site + ":" + num3 + ":" + exp));
            if (proved) data._phone = how === "s" ? "Verified by SMS" : "Verified on WhatsApp";
            else if (cw.need) return err(403, "Please verify your mobile number first.");
          }
          delete data.otp_token;
          {
            const em = emailKey(data.email), tk = String(data.email_token || "");
            delete data.email_token;
            const skip = tk.startsWith("s:"), [exp, sig] = (skip ? tk.slice(2) : tk).split("."), good = !!em && +exp > Date.now() && sig === b64u(await hmac(env.SECRET, (skip ? "eskip:" : "eotp:") + site + ":" + em + ":" + exp));
            if (em && me.kind !== "email" && emailCheckOn(env, sc0)) {
              if (!good) return err(403, "Please verify your email address first.");
              data._email = skip ? "Not verified: the code could not be sent" : "Verified by a code";
            }
            if (A && !who2 && !(A.email && good && skip)) return err(403, "Please sign in before placing the order.");
          }
          if (data.rz_order || data.rz_payment || data.rz_sig) {
            const z = await getSetting(env, "site:" + site, "rz").catch(() => null);
            const row = z?.secret ? await env.DB.prepare("select order_no, amount from payments where rz_order = ? and site = ?").bind(String(data.rz_order || ""), site).first() : null;
            const want = row ? hex3((await hmac(z.secret, data.rz_order + "|" + data.rz_payment)).buffer) : "";
            if (!row || row.order_no !== data.order_no || !want || want !== String(data.rz_sig || "")) return err(400, "The payment couldn't be confirmed. If money left your account, contact us with your order number.");
            await env.DB.prepare("update payments set status = 'paid' where rz_order = ?").bind(data.rz_order).run();
            data._paid = "yes";
            data._paid_by = `Razorpay, \u20B9${(row.amount / 100).toFixed(2).replace(/\.00$/, "")}, ${String(data.rz_payment).slice(0, 40)}`;
            delete data.rz_sig;
          }
          if (data.pay_gw || data.pay_ref) {
            const g = String(data.pay_gw || ""), ref = String(data.pay_ref || ""), z = PG[g] && g !== "rz" && ref.startsWith(g + ":") ? await getSetting(env, "site:" + site, g).catch(() => null) : null;
            const row = pgReady(g, z) ? await env.DB.prepare("select order_no, amount, status from payments where rz_order = ? and site = ?").bind(ref, site).first() : null;
            if (!row || row.order_no !== data.order_no) return err(400, "The payment couldn't be confirmed. If money left your account, contact us with your order number.");
            if (row.status === "paid") return json({ ok: true, again: true });
            const cur = siteCur(await siteContent(env, site));
            let got;
            try {
              got = await pgCheck(g, z, ref.slice(3), row.amount, cur);
            } catch {
              return err(502, `We couldn't reach ${PG[g].name} to confirm the payment. Please try again in a moment.`);
            }
            if (!got.paid) return err(402, "The payment wasn't completed, so the order isn't placed yet. You can try again.");
            await env.DB.prepare("update payments set status = 'paid' where rz_order = ?").bind(ref).run();
            data._paid = "yes";
            data._paid_by = `${PG[g].name}, ${pgMoney(cur, row.amount)}, ${got.id.slice(0, 60)}`;
            data.pay_gw = PG[g].name;
            delete data.pay_ref;
          }
        }
        let lowNow = [], stockC = null;
        if (data.order_no && q.cart && typeof q.cart === "object") {
          stockC = await siteContent(env, site).catch(() => null);
          if (invOn(stockC)) {
            const paid = data._paid === "yes", tk = await stockTake(env, site, stockC, q.cart, String(data.order_no), paid);
            if (tk.short && !paid) return err(409, tk.short);
            if (tk.taken.length) data._stock = JSON.stringify(tk.taken);
            if (tk.short) data._stock_short = "Not enough stock when this paid order came in. " + tk.short.replace(/ (Change|Remove).*$/, "");
            lowNow = tk.low;
          }
        }
        if (data.order_no && q.cart && typeof q.cart === "object") q.cart._bal = data._phone && +q.cart.points > 0 ? Math.max(0, +(await env.DB.prepare("select points from customers where site = ? and ckey = ?").bind(site, waNum(data.phone, (await codeWays(env, site)).cc)).first())?.points || 0) : 0;
        if (data.order_no && q.cart && typeof q.cart === "object") {
          const pz = await getSetting(env, "site:" + site, "pos").catch(() => null);
          if (posReady(pz)) {
            const pc = await siteContent(env, site);
            if (isRest(pc)) data._pos = await posSend(env, site, pz, pc, q.cart, data, u.origin);
          }
        }
        if (data.order_no && q.cart) {
          try {
            const it = orderItems(await siteContent(env, site), q.cart);
            if (it.length) {
              const sc2 = await siteContent(env, site);
              if (isRest(sc2)) {
                const rb = restBill(sc2, q.cart);
                if (!("error" in rb) && rb.units && rb.units.length === it.length) {
                  it.forEach((x, i) => {
                    x.p = rb.units[i];
                  });
                  data._bill = JSON.stringify({ ...rb.parts, total: rb.total });
                }
              }
              data._items = JSON.stringify(it).slice(0, 6e3);
            }
          } catch {
          }
        }
        if (data.order_no) {
          const said = await custOrder(env, site, await siteContent(env, site), data, q.cart, who2).catch(() => "");
          if (said) data._points = said;
        }
        const made = await env.DB.prepare("insert into enquiries (site, data, page, created_at) values (?, ?, ?, ?) returning id").bind(site, JSON.stringify(data), String(q.page || "").slice(0, 200), (/* @__PURE__ */ new Date()).toISOString()).first();
        const rowId = made?.id;
        if (data.order_no && EMAIL_RE.test(String(data.email || ""))) await env.DB.prepare("update carts set status = 'recovered', order_no = ?, updated_at = ? where site = ? and ckey = ? and status != 'recovered'").bind(String(data.order_no).slice(0, 30), (/* @__PURE__ */ new Date()).toISOString(), site, recKey(String(data.email))).run().catch(() => {
        });
        if (lowNow.length) {
          const lm = stockLowMail(env, site, stockC, lowNow).catch(() => {
          });
          if (ctx?.waitUntil) ctx.waitUntil(lm);
          else await lm;
        }
        const mail = Promise.all([notifyEnquiry(env, site, data, String(q.page || "").slice(0, 200)).catch((e) => "Not emailed: " + String(e?.message || e).slice(0, 300)), waAlert(env, site, data).catch(() => ""), data.order_no ? orderMail(env, site, "placed", data).catch(() => "") : Promise.resolve("")]).then(([said, wa, om]) => (said || wa || om) && rowId ? env.DB.prepare("update enquiries set data = ? where id = ? and site = ?").bind(JSON.stringify({ ...data, ...said ? { _mail: said } : {}, ...wa ? { _wa: wa } : {}, ...om ? { _omail: om } : {} }), rowId, site).run() : null).catch(() => {
        });
        if (ctx?.waitUntil) ctx.waitUntil(mail);
        else await mail;
        return json({ ok: true });
      }
      if (p === "/reviews/google" && req.method === "POST") {
        const email2 = await who(env, req);
        if (!email2) return err(401, "Sign in first.");
        if (!await env.DB.prepare("select 1 from members where email = ? and role in ('owner', 'partner') limit 1").bind(email2).first()) return err(403, "Only owners can use this.");
        return json(await googleReviews(await req.json()));
      }
      if (p === "/ai/draw" && req.method === "POST") {
        const email2 = await who(env, req);
        if (!email2) return err(401, "Sign in first.");
        let b;
        try {
          b = JSON.parse((await req.text()).slice(0, 2e3) || "{}");
        } catch {
          return err(400, "Couldn't read the request.");
        }
        const site = String(b.site || "").slice(0, 80);
        const ok = await env.DB.prepare("select 1 from members where email = ? and (scope = ? or scope like 'studio:%') limit 1").bind(email2, "site:" + site).first();
        if (!ok) return err(403, "Only people who can edit this site can use this.");
        if (!await dqRate(env, "draw:" + email2, 60, 3600)) return json({ engine: "system", error: "busy" });
        const st = await env.DB.prepare("select scope from files where path = 'studio.json' and scope like 'studio:%' order by scope limit 1").first();
        const idx = st ? await studioIndex(env, String(st.scope).slice(7)) : null;
        if (!idx) return json({ engine: "system", error: "This database has no Studio to draw pictures with." });
        return drawPicture(env, idx, b);
      }
      if ((p === "/ai/photos" || p === "/ai/photo-used") && req.method === "POST") {
        const email2 = await who(env, req);
        if (!email2) return err(401, "Sign in first.");
        if (!await env.DB.prepare("select 1 from members where email = ? limit 1").bind(email2).first()) return err(403, "Only people in this Studio can use this.");
        const b = await req.json().catch(() => ({}));
        if (p === "/ai/photo-used") {
          const dl = String(b.dl || ""), c = await anySetting(env, "un");
          if (c?.key && /^https:\/\/api\.unsplash\.com\/photos\/[\w-]{3,40}\/download(\?[\w=&%.-]{0,400})?$/.test(dl)) await fetch(dl, { signal: AbortSignal.timeout(8e3), headers: { Authorization: "Client-ID " + c.key, "Accept-Version": "v1" } }).catch(() => {
          });
          return json({ ok: true });
        }
        const words2 = clip(b.words, 120);
        if (words2.length < 2) return err(400, "Say what the photos should show.");
        return json(await themePhotos(env, words2, Math.max(4, Math.min(24, +b.n || 12))));
      }
      if (p === "/ai/products" && req.method === "POST") {
        const email2 = await who(env, req);
        if (!email2) return err(401, "Sign in first.");
        if (!await env.DB.prepare("select 1 from members where email = ? and role in ('owner', 'partner') limit 1").bind(email2).first()) return err(403, "Only owners can use this.");
        if (!env.AI) return err(501, "Reading pamphlets needs the database updated once (from a device with the Cloudflare token).");
        return json(await readPamphlet(env, await req.json()));
      }
      if (p === "/ai/translate" && req.method === "POST") {
        const email2 = await who(env, req);
        if (!email2) return err(401, "Sign in first.");
        if (!await env.DB.prepare("select 1 from members where email = ? limit 1").bind(email2).first()) return err(403, "Only members can use this.");
        if (!env.AI) return json({ error: "Translating needs Workers AI on this database. Update the database once (Settings \u2192 Hostings)." });
        return json(await translateTexts(env, await req.json()));
      }
      if (p === "/ai/look" && req.method === "POST") {
        const email2 = await who(env, req);
        if (!email2) return err(401, "Sign in first.");
        if (!await env.DB.prepare("select 1 from members where email = ? limit 1").bind(email2).first()) return err(403, "Only members can use this.");
        return json(await lookAt(String((await req.json()).url || "")));
      }
      if (p === "/ai/outline" && req.method === "POST") {
        const email2 = await who(env, req);
        if (!email2) return err(401, "Sign in first.");
        if (!await env.DB.prepare("select 1 from members where email = ? and role in ('owner', 'partner') limit 1").bind(email2).first()) return err(403, "Only owners can use this.");
        const q = await req.json(), u2 = publicUrl(String(q?.url || "").trim());
        if (!u2) return json({ error: "Enter the site's public address (https://\u2026)." });
        let r2;
        try {
          r2 = await fetch(u2.href, { headers: { "User-Agent": "Mozilla/5.0 (site-studio reference reader)", Accept: "text/html" }, redirect: "follow" });
        } catch {
          return json({ error: "Couldn't open that address." });
        }
        if (!r2.ok) return json({ error: `That site answered ${r2.status}.` });
        return json({ text: outlineOf((await r2.text()).slice(0, 3e6)).slice(0, 2e4) });
      }
      if ((p === "/ai/pictures" || p === "/ai/picture") && req.method === "POST") {
        const email2 = await who(env, req);
        if (!email2) return err(401, "Sign in first.");
        if (!await env.DB.prepare("select 1 from members where email = ? and role in ('owner', 'partner') limit 1").bind(email2).first()) return err(403, "Only owners can use this.");
        const q = await req.json(), u2 = publicUrl(String(q?.url || "").trim());
        if (!u2) return json({ error: "Enter the site's public address (https://\u2026)." });
        let r2;
        try {
          r2 = await fetch(u2.href, { headers: { "User-Agent": "Mozilla/5.0 (site-studio reference reader)", Accept: p === "/ai/picture" ? "image/*" : "text/html" }, redirect: "follow" });
        } catch {
          return json({ error: "Couldn't open that address." });
        }
        if (!r2.ok) return json({ error: `That site answered ${r2.status}.` });
        if (p === "/ai/picture") {
          const type = (r2.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
          if (!/^image\/(jpeg|png|webp|gif|avif)$/.test(type)) return json({ error: "That address isn't a picture the site can use (JPG, PNG, WebP, GIF or AVIF)." });
          const buf = await r2.arrayBuffer();
          if (buf.byteLength > 20 * 1024 * 1024) return json({ error: "That picture is over 20 MB." });
          return new Response(buf, { headers: { ...cors, "Content-Type": type, "Cache-Control": "no-store" } });
        }
        return json({ pictures: picturesOf((await r2.text()).slice(0, 3e6), u2) });
      }
      if (p === "/ai/write" && req.method === "POST") {
        const email2 = await who(env, req);
        if (!email2) return err(401, "Sign in first.");
        if (!await env.DB.prepare("select 1 from members where email = ? and role in ('owner', 'partner') limit 1").bind(email2).first()) return err(403, "Only owners can use this.");
        if (!env.AI) return err(501, "Writing needs the database updated once (Settings \u2192 Hosting accounts, from a device with the Cloudflare token).");
        return json(await writeSite(env, await req.json()));
      }
      const email = await who(env, req);
      if (!email) return err(401, "Sign in first.");
      const scope = u.searchParams.get("scope") || "";
      if (!scopeOk(scope)) return err(400, "Unknown scope.");
      if (scope.startsWith("site:") && req.method !== "GET" && !["/cf", "/sdb/purge", "/f/delete", "/a/stats"].includes(p) && !p.startsWith("/f/get") && !p.startsWith("/f/meta") && !p.startsWith("/f/list") && await isDiySelfSite(env, scope.slice(5))) return err(403, DIY_HERE);
      let role = await roleOf(env, scope, email);
      if (!role && scope.startsWith("site:") && (p === "/a/stats" || p === "/a/live") && await studioOwnsSite(env, email, scope.slice(5))) role = "member";
      if (!role && scope.startsWith("site:") && p === "/sdb/purge" && await studioOwnsSite(env, email, scope.slice(5))) role = "owner";
      if (!role && scope.startsWith("site:") && (p === "/a/ignore" || p === "/a/reset") && await studioOwnsSite(env, email, scope.slice(5))) role = "owner";
      if (!role) return err(403, `${email} isn't a member of this ${scope.startsWith("site:") ? "site" : "Studio"}.`);
      const admin = isAdminRole(role), inStudio = scope.startsWith("studio:");
      let privCache = null;
      const can = async (k) => admin || !!(privCache ||= await privsFor(env, scope, role))[k];
      const rolesMgr = admin || inStudio && await can("roles");
      if (p === "/payrec" && req.method === "POST") {
        if (!inStudio || !await can("payments")) return err(403, "Your role can't see customer payments. Ask an Administrator (Role Management).");
        return payRecordOp(env, scope.slice(7), email, await req.json().catch(() => ({})));
      }
      if (p === "/dbm" && req.method === "POST") {
        if (!inStudio || !await can("dbm")) return err(403, "Your role can't manage the database. Ask an Administrator (Role Management).");
        return dbManage(env, scope.slice(7), email, await req.json().catch(() => ({})));
      }
      if (p === "/roles" && req.method === "GET") {
        const rows = rolesMgr ? (await env.DB.prepare("select role, privs, updated_at, updated_by from role_mgmt where scope = ?").bind(scope).all().catch(() => ({ results: [] }))).results || [] : [];
        const saved = {};
        for (const r of rows) {
          try {
            saved[r.role] = JSON.parse(r.privs);
          } catch {
          }
        }
        const roles = {};
        for (const r of ROLE_IDS) roles[r] = privsOf(r, saved[r]);
        const custom = Object.keys(saved).filter(isCustomRole).sort((a, b) => String(saved[a]._made || "").localeCompare(String(saved[b]._made || ""))).map((id) => {
          roles[id] = privsOf(id, saved[id]);
          return { id, label: String(saved[id]._label || id.slice(2)), hint: String(saved[id]._hint || "") };
        });
        let myLabel = "";
        if (isCustomRole(role)) {
          try {
            const r = await env.DB.prepare("select privs from role_mgmt where scope = ? and role = ?").bind(scope, role).first();
            myLabel = String(JSON.parse(r?.privs || "{}")._label || "");
          } catch {
          }
        }
        const ready = !!await env.DB.prepare("select 1 from sqlite_master where type = 'table' and name = 'role_mgmt'").first().catch(() => null);
        let myName = "";
        if (await upgradedTo(env, "members.name")) {
          try {
            const r = await env.DB.prepare("select name from members where scope = ? and email = ?").bind(scope, email).first();
            myName = String(r?.name || "");
          } catch {
          }
        }
        const hid = rolesMgr ? await hiddenFrom(env, scope, email) : { hide: /* @__PURE__ */ new Set(), all: /* @__PURE__ */ new Set() };
        return json({ me: { email, role, ...myLabel ? { label: myLabel } : {}, ...myName ? { name: myName } : {}, key: userKey(email), privs: await privsFor(env, scope, role) }, ready, ...rolesMgr ? { roles, custom, members: ((await env.DB.prepare(`select email, role, added_at${await upgradedTo(env, "members.name") ? ", name" : ""} from members where scope = ? order by email`).bind(scope).all()).results || []).filter((m) => !hid.hide.has(String(m.email))).map((m) => hid.all.has(String(m.email)) ? { ...m, studio: true } : m), owners: inStudio ? (await env.DB.prepare("select project, email from project_owners where scope = ?").bind(scope).all().catch(() => ({ results: [] }))).results || [] : [] } : {} });
      }
      if (p === "/roles" && req.method === "POST") {
        if (role !== "owner" && !rolesMgr) return err(403, "Only an Administrator can change Role Management.");
        const b = await req.json().catch(() => ({})), r = String(b.role || "");
        if (role !== "owner" && r === role) return err(403, "Only an Administrator can change what your own role may do.");
        const custom = isCustomRole(r);
        if (!ROLE_IDS.includes(r) && !custom || r === "owner") return err(400, "Choose a role other than Administrator: Administrators can always do everything.");
        let meta = {};
        if (custom) {
          const old = await env.DB.prepare("select privs from role_mgmt where scope = ? and role = ?").bind(scope, r).first();
          let was = {};
          try {
            was = JSON.parse(old?.privs || "{}");
          } catch {
          }
          if (b.create && old) return err(409, "There is already a role with that name.");
          if (!b.create && !old) return err(404, "That role isn't here any more.");
          const label = String(b.label ?? was._label ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 40), hint = String(b.hint ?? was._hint ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 160);
          if (!label) return err(400, "Give the role a name.");
          if (["administrator", "manager", "developer", "tester (qa)", "tester", "demo", "studio partner"].includes(label.toLowerCase())) return err(400, "That name is a built-in role's. Choose another.");
          const others = (await env.DB.prepare("select role, privs from role_mgmt where scope = ? and role like 'c-%' and role != ?").bind(scope, r).all()).results || [];
          if (others.some((o) => {
            try {
              return String(JSON.parse(o.privs)._label || "").toLowerCase() === label.toLowerCase();
            } catch {
              return false;
            }
          })) return err(409, "There is already a role with that name.");
          if (b.create && others.length >= 30) return err(400, "Up to 30 roles of your own.");
          meta = { _label: label, _hint: hint, _made: String(was._made || (/* @__PURE__ */ new Date()).toISOString()) };
          if (!b.privs) b.privs = was;
        }
        await env.DB.prepare("insert into role_mgmt (scope, role, privs, updated_at, updated_by) values (?, ?, ?, ?, ?) on conflict (scope, role) do update set privs = excluded.privs, updated_at = excluded.updated_at, updated_by = excluded.updated_by").bind(scope, r, JSON.stringify({ ...cleanPrivs(r, b.privs), ...meta }), (/* @__PURE__ */ new Date()).toISOString(), email).run();
        return json({ ok: true, privs: privsOf(r, cleanPrivs(r, b.privs)) });
      }
      if (p === "/roles/delete" && req.method === "POST") {
        if (role !== "owner" && !rolesMgr) return err(403, "Only an Administrator can change Role Management.");
        const b = await req.json().catch(() => ({})), r = String(b.role || ""), to = String(b.to || "member");
        if (!isCustomRole(r)) return err(400, "Only the roles you added can be removed.");
        if (to === r || !ROLE_IDS.includes(to) && !(isCustomRole(to) && await env.DB.prepare("select 1 x from role_mgmt where scope = ? and role = ?").bind(scope, to).first())) return err(400, "Choose the role the people who have it get instead.");
        await env.DB.batch([env.DB.prepare("update members set role = ? where scope = ? and role = ?").bind(to, scope, r), env.DB.prepare("delete from role_mgmt where scope = ? and role = ?").bind(scope, r)]);
        return json({ ok: true });
      }
      if (p === "/roles/project" && req.method === "POST") {
        if (role !== "owner" || !inStudio) return err(403, "Only an Administrator can hand a project to someone.");
        const b = await req.json().catch(() => ({})), pr = String(b.project || ""), to = String(b.email || "").trim().toLowerCase();
        if (!/^[\w-]{1,80}$/.test(pr)) return err(400, "Which project?");
        if (!to) await env.DB.prepare("delete from project_owners where scope = ? and project = ?").bind(scope, pr).run();
        else {
          if (!await roleOf(env, scope, to)) return err(400, to + " can't sign in to this Studio yet. Add them first.");
          await env.DB.prepare("insert into project_owners (scope, project, email, at) values (?, ?, ?, ?) on conflict (scope, project) do update set email = excluded.email, at = excluded.at").bind(scope, pr, to, (/* @__PURE__ */ new Date()).toISOString()).run();
        }
        return json({ ok: true });
      }
      if (p === "/mail/test" && req.method === "POST") {
        if (!scope.startsWith("site:")) return err(400, "Test emails are for a site's templates.");
        const b = await req.json().catch(() => ({})), kind = String(b.kind || ""), K = MAIL_KINDS[kind];
        if (!K) return err(400, "Unknown email.");
        const site = scope.slice(5), c = await siteContent(env, site).catch(() => null), vars = { ...K.sample, site: siteName(c, site), ...kind === "signin" ? { email } : {} };
        const tpl = String(typeof b.tpl === "string" && b.tpl.trim() ? b.tpl : K.std).slice(0, MAIL_TPL_MAX);
        const tk = "mailtest:" + email, hit = await env.DB.prepare("select tries, sent from codes where email = ?").bind(tk).first(), fresh = !hit || Date.now() - (hit.sent || 0) > 6e5;
        if (!fresh && hit.tries >= 10) return err(429, "That's 10 test emails in ten minutes. Wait a few minutes and try again.");
        await env.DB.prepare("insert into codes (email, hash, expires, tries, sent) values (?, '', 0, 1, ?) on conflict (email) do update set tries = ?, sent = ?").bind(tk, Date.now(), fresh ? 1 : hit.tries + 1, fresh ? Date.now() : hit.sent).run();
        const subject = "[Test] " + (oneLine(fill(String(b.subject || K.subject), vars)).slice(0, 140) || K.label);
        await sendMail(await siteMail(env, site), email, subject, mailEmail(tpl, vars, sampleBlocks(kind), WRAP), void 0, cleanFrom(b.from));
        return json({ ok: true, to: email });
      }
      if (p === "/set" || p === "/set/test" || p === "/set/wa" || p === "/set/sms") {
        if (role !== "owner") return err(403, "Only an owner can change connections.");
        const pdK = u.searchParams.get("pd") || "";
        if (pdK && (!PD_KIND.test(pdK) && pdK !== "studio" || !scope.startsWith("studio:"))) return err(400, "Unknown website type.");
        const sc = pdK ? "pd:" + pdK + ":" + scope : scope;
        if (p === "/set/sms" && req.method === "POST") {
          const b2 = await req.json(), z = await getOwnSetting(env, sc, "sms"), to = waNum(b2.to, z?.cc);
          if (!smsReady(z)) return json({ error: "Switch SMS on, fill in the boxes and press Save first." });
          if (!to) return json({ error: "Enter the mobile number to send the test to." });
          try {
            const own = !await smsSend(z, to, "123456", env.NAME || "your site");
            return json({ ok: true, own });
          } catch (e) {
            return json({ error: String(e?.message || e).slice(0, 300) });
          }
        }
        if (p === "/set/wa" && req.method === "POST") {
          const b2 = await req.json(), old2 = await getOwnSetting(env, sc, "wa") || {}, token = String(b2.token || "").trim() || String(old2.token || "");
          if (!token) return json({ error: "Paste the access token first." });
          if (b2.do === "find") {
            const f = await waFind(token, String(b2.waba || old2.waba || "").trim());
            if (f.wabas.length && String(b2.token || "").trim()) await putSetting(env, sc, "wa", { ...old2, token });
            return json(f);
          }
          if (b2.do === "templates") {
            const waba = String(b2.waba || old2.waba || "").trim();
            if (!/^\d{6,20}$/.test(waba)) return json({ error: "Which WhatsApp account? Press Connect first." });
            const lang = String(b2.lang || old2.lang || "en").trim() || "en", out = [];
            for (const k of (Array.isArray(b2.make) ? b2.make : []).filter((x) => WA_TPL[x]).slice(0, 3)) {
              const t = WA_TPL[k](lang);
              try {
                const r = await graph(token, `/${waba}/message_templates`, { method: "POST", body: t });
                out.push({ kind: k, name: t.name, status: String(r?.status || "PENDING") });
              } catch (e) {
                out.push({ kind: k, name: t.name, .../already exists|2388024/i.test(String(e?.message) + e?.code) ? { status: "EXISTS" } : { error: String(e?.message || e).slice(0, 240) } });
              }
            }
            return json({ made: out });
          }
          if (b2.do === "test") {
            const to = waNum(b2.to, old2.cc), tpl = String(b2.tpl || old2.tplOtp || "").trim(), phoneId = String(b2.phoneId || old2.phoneId || "").trim();
            if (!to) return json({ error: "Enter the WhatsApp number to send the test to." });
            if (!tpl || !phoneId) return json({ error: "Choose the number to send from and the template for codes first." });
            try {
              await waSend({ token, phoneId, lang: b2.lang || old2.lang }, to, tpl, ["123456"], "123456");
              return json({ ok: true });
            } catch (e) {
              return json({ error: String(e?.message || e).slice(0, 300) });
            }
          }
          return err(400, "Unknown step.");
        }
        if (p === "/set" && req.method === "GET") {
          const o = {};
          for (const n of Object.keys(SETTINGS)) o[n] = maskSetting(n, await getOwnSetting(env, sc, n));
          return json(o);
        }
        const b = await req.json(), name = String(b.name || ""), S2 = SETTINGS[name];
        if (p === "/set/test" && name === "pin") {
          const r = await pinMedia(String(b.pin || ""), 6);
          return r.items ? json({ ok: true, said: r.items.length + (r.items.length === 1 ? " pin" : " pins") }) : json({ error: r.error });
        }
        if (!S2) return err(400, "Unknown connection.");
        if (p === "/set/test" && name.startsWith("tk_")) {
          const id = name.slice(3), z = await getOwnSetting(env, sc, name);
          if (!trackerReady(id, { ...z, on: true })) return json({ error: "Fill in the boxes and press Save first." });
          try {
            const live = await trackLive(id, z, String(b.awb || ""), String(b.courier || (TRACKERS[id].kind === "courier" ? id : "other")));
            return json({ ok: true, live: { st: live.st, label: TRACK_STATES[live.st] || live.say, say: live.say, eta: live.eta, ev: live.ev.slice(0, 5), n: live.ev.length } });
          } catch (e) {
            return json({ error: e instanceof TrackError ? e.message : "The tracking service's answer couldn't be read." });
          }
        }
        if (p === "/set/test") {
          if (name === "px") {
            const c2 = await getOwnSetting(env, sc, "px");
            if (!c2?.key) return json({ error: "Save the API key first." });
            const r = await pexelsFind(String(c2.key), "coffee shop", 1);
            return r.photos ? json({ ok: true, said: `a photo by ${r.photos[0].by || "a Pexels photographer"}` }) : json({ error: r.error });
          }
          if (name === "un") {
            const c2 = await getOwnSetting(env, sc, "un");
            if (!c2?.key) return json({ error: "Save the access key first." });
            const r = await unsplashFind(String(c2.key), "coffee shop", 1);
            return r.photos ? json({ ok: true, said: `a photo by ${r.photos[0].by || "an Unsplash photographer"}` }) : json({ error: r.error });
          }
          if (name === "ig") {
            const c2 = await getOwnSetting(env, sc, "ig");
            if (!c2?.token) return json({ error: "Save the access token first." });
            const h = igHandle(b.handle);
            if (b.handle && !h) return json({ error: "That doesn't look like an Instagram handle." });
            const r = await igMedia(String(c2.token), 6, h, !!h && !/^EAA/.test(String(c2.token)));
            return r.items ? json({ ok: true, said: r.items.length + (r.items.length === 1 ? " post" : " posts") + (h ? " from @" + h : "") }) : json({ error: r.error });
          }
          if (name !== "ai") return err(400, "Nothing to test.");
          const c = await getOwnSetting(env, sc, "ai");
          if (!c?.key || !c.model || !publicUrl(String(c.base || "").trim())) return json({ error: "Fill in the address, the model and the key first." });
          try {
            const r = await customAI(c).run("", { messages: [{ role: "user", content: "Reply with the single word: ready" }], max_tokens: 20, temperature: 0 });
            return json({ ok: true, said: String(r.response || "").trim().slice(0, 80) });
          } catch (e) {
            return json({ error: String(e?.message || e).slice(0, 300) });
          }
        }
        if (pdK === "studio" && name !== "mail") return err(400, "Only the Studio's email is kept here.");
        if (b.value == null) {
          await putSetting(env, sc, name, null);
          if (name === "mail") pdMail.at = 0;
          return json({ ok: true });
        }
        if (name === "mail" && !sc.startsWith("site:") && !sc.startsWith("pd:")) return err(400, "Site email is set per site.");
        const old = await getOwnSetting(env, sc, name) || {}, v = {};
        for (const k of S2.text) v[k] = String(b.value[k] ?? old[k] ?? "").slice(0, 3e3).trim();
        for (const k of S2.flags) v[k] = b.value[k] == null ? !!old[k] : !!b.value[k];
        for (const k of S2.secret) v[k] = String(b.value[k] || "").trim().slice(0, 600) || old[k] || "";
        if (name === "mail") {
          if (pdK === "studio") {
            if (!v.key || !v.from) return err(400, "Fill in the Resend API key and the sender.");
            v.on = true;
          }
          if (v.from && !EMAIL_RE.test(v.from.replace(/^.*<([^<>]+)>\s*$/, "$1"))) return err(400, "The sender should look like Name <codes@your-domain.com>.");
          if (v.key && !/^re_\S{8,}$/.test(v.key)) return err(400, "A Resend API key starts with re_.");
        }
        if (name === "ai" && v.base && !publicUrl(v.base)) return err(400, "The API address must be a public https:// address.");
        if (name.startsWith("tk_") && v.url && !publicUrl(v.url.replace(/\{(awb|courier)\}/g, "x"))) return err(400, "The tracking address must be a public https:// address.");
        await putSetting(env, sc, name, v);
        if (name === "mail") await env.DB.prepare("delete from settings where scope = ? and name = 'mail!copied'").bind(sc).run().catch(() => {
        });
        if (name === "mail" && sc.startsWith("pd:")) pdMail.at = 0;
        if (name === "mail" && pdK === "studio") {
          const sh = await pushStudioMail(env).catch(() => ({ shared: [], failed: [] }));
          return json({ ok: true, value: maskSetting(name, v), ...sh });
        }
        return json({ ok: true, value: maskSetting(name, v) });
      }
      const limited = inStudio && !admin, sharedOk = limited ? await can("shared") || await can("diyset") || await can("hostings") : true;
      const siteEdit = scope.startsWith("site:") && !admin ? await can("edit") : true;
      if (p === "/f/list") {
        const pre = u.searchParams.get("prefix") || "";
        const rows = (await env.DB.prepare("select path from files where scope = ? and substr(path, 1, ?) = ? order by path").bind(scope, pre.length, pre).all()).results || [];
        let paths = rows.map((r) => r.path);
        if (limited) {
          const mine = new Set(((await env.DB.prepare("select project from project_owners where scope = ? and email = ?").bind(scope, email).all().catch(() => ({ results: [] }))).results || []).map((r) => r.project));
          paths = paths.filter((x) => {
            const r = fileRule(x, userKey(email), sharedOk);
            return r.project ? mine.has(r.project) : !!r.read;
          });
        }
        return json(paths);
      }
      const path = u.searchParams.get("path") || "";
      if (limited && (p === "/f/meta" || p === "/f/get")) {
        const ok = await fileMay(env, scope, email, path, sharedOk, false);
        if (!ok) return p === "/f/meta" ? json(null) : err(404, "Not found.");
        if (ok === "strip" && p === "/f/get") {
          const f = await readFile(env, scope, path);
          if (!f) return err(404, "Not found.");
          let o = {};
          try {
            o = JSON.parse(new TextDecoder().decode(f.bytes));
          } catch {
          }
          o.projects = [];
          delete o.prefs;
          return new Response(JSON.stringify(o), { headers: { ...cors, "Content-Type": "application/json", "x-sha": f.sha, "x-updated": f.updated_at } });
        }
      }
      if (limited && p === "/f/put" && !await fileMay(env, scope, email, path, sharedOk, true)) return err(403, path === "studio.json" ? "Only an Administrator can change this Studio-wide setting." : "Your role can't change this. Ask an Administrator (Settings \u2192 Role Management).");
      if (!siteEdit && (p === "/f/put" || p === "/f/delete")) return err(403, "Your role can't change this site's content. Ask its Administrator (Role Management).");
      if (p === "/f/meta") {
        const f = await env.DB.prepare("select sha, size, updated_at from files where scope = ? and path = ?").bind(scope, path).first();
        return json(f || null);
      }
      if (p === "/f/get") {
        const f = await readFile(env, scope, path);
        if (!f) return err(404, "Not found.");
        return new Response(f.bytes, { headers: { ...cors, "Content-Type": f.type || typeOf(path), "x-sha": f.sha, "x-updated": f.updated_at } });
      }
      if (p === "/f/put" && req.method === "PUT") {
        if (!pathOk(path)) return err(400, "Bad file name.");
        if (scope.startsWith("site:") && await isDiySelfSite(env, scope.slice(5))) return err(403, DIY_HERE);
        const want = u.searchParams.get("sha");
        if (want) {
          const cur = await env.DB.prepare("select sha from files where scope = ? and path = ?").bind(scope, path).first();
          if (cur && cur.sha !== want) return err(409, "The file changed since it was loaded.");
        }
        const sha = await writeFile(env, scope, path, new Uint8Array(await req.arrayBuffer()), req.headers.get("x-sha") || void 0);
        return json({ sha });
      }
      if (p === "/f/delete" && req.method === "POST") {
        const { paths } = await req.json();
        let list = (Array.isArray(paths) ? paths : []).filter(pathOk).slice(0, 500);
        if (limited) {
          const okd = [];
          const seen = {};
          for (const x of list) {
            const r = fileRule(x, userKey(email), sharedOk);
            const k = r.project ? "p:" + r.project : x;
            if (!(k in seen)) seen[k] = r.project ? !!await env.DB.prepare("select 1 from project_owners where scope = ? and project = ? and email = ?").bind(scope, r.project, email).first().catch(() => null) : r.write;
            if (seen[k]) okd.push(x);
          }
          if (okd.length !== list.length) return err(403, "Your role can't delete some of these files.");
          list = okd;
        }
        await env.DB.batch(list.flatMap((x) => [env.DB.prepare("delete from chunks where scope = ? and path = ?").bind(scope, x), env.DB.prepare("delete from files where scope = ? and path = ?").bind(scope, x)]));
        await mediaDrop(env, scope, list);
        return json({ ok: true, n: list.length });
      }
      if (p.startsWith("/cfx")) {
        if (!scope.startsWith("studio:")) return err(400, "Only for the Studio's own scope.");
        if (role !== "owner" && role !== "partner" && !await can("hostings")) return err(403, "Your role can't change the Studio's hosting accounts. Ask an Administrator (Role Management).");
        const keepSecret = async (name, text) => {
          if (!env.CF_TOKEN || !env.CF_ACCOUNT) return err(409, "Turn on Publish from any device first (Settings), so the database can keep tokens itself.");
          const base = `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT}/workers/scripts/${CFDB_WORKER_NAME}/secrets`;
          const r = text == null ? await fetch(base + "/" + name, { method: "DELETE", headers: { Authorization: "Bearer " + env.CF_TOKEN } }) : await fetch(base, { method: "PUT", headers: { Authorization: "Bearer " + env.CF_TOKEN, "Content-Type": "application/json" }, body: JSON.stringify({ name, text, type: "secret_text" }) });
          if (!r.ok && !(text == null && r.status === 404)) return err(502, "Cloudflare didn't keep it: " + ((await r.json().catch(() => null))?.errors?.[0]?.message || r.status));
          return null;
        };
        if (p === "/cfx" && req.method === "GET") return json({
          main: env.CF_TOKEN && env.CF_ACCOUNT ? env.CF_ACCOUNT : null,
          accounts: otherAccounts(env),
          // Sites every device can publish: "<worker>" on the main account, "<account>/<worker>" on another.
          workers: ((await env.DB.prepare("select worker from workers where scope = ? limit 500").bind(scope).all()).results || []).map((r) => String(r.worker).split("@")[0])
        });
        if (p === "/cfx/put" && req.method === "POST") {
          const b = await req.json(), token = String(b.token || "").trim();
          if (!/^[\w-]{20,200}$/.test(token)) return err(400, "Paste the account's Cloudflare API token.");
          const r = await fetch("https://api.cloudflare.com/client/v4/accounts?per_page=50", { headers: { Authorization: "Bearer " + token } });
          const list = (await r.json().catch(() => null))?.result || [];
          if (!r.ok || !list.length) return err(400, "Cloudflare didn't accept that token, or it can't see any account. Create it while signed in to that account.");
          const kept = [];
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
          const a = String((await req.json()).account || "");
          if (!/^[\w-]{1,64}$/.test(a)) return err(400, "Which account?");
          return await keepSecret("CFX_" + a.replace(/-/g, "_"), null) || json({ ok: true });
        }
        if (p === "/cfx/site" && req.method === "POST") {
          const b = await req.json(), a = String(b.account || ""), w = String(b.worker || "");
          if (!/^[\w-]{1,64}$/.test(a) || !/^[a-z0-9][a-z0-9-]{0,62}$/.test(w)) return err(400, "Which site?");
          const main = a === env.CF_ACCOUNT;
          if (!main && !otherToken(env, a)) return err(409, "That Cloudflare account isn't kept here yet: add it first.");
          await env.DB.prepare("insert into workers (worker, scope) values (?, ?) on conflict (worker) do update set scope = excluded.scope").bind(main ? w : a + "/" + w + "@" + scope, scope).run();
          const site = String(b.site || "");
          if (/^[a-z0-9][a-z0-9-]{0,62}$/.test(site)) await env.DB.prepare("insert into workers (worker, scope) values (?, ?) on conflict (worker) do update set scope = excluded.scope").bind(main ? w : a + "/" + w + "@site:" + site, "site:" + site).run();
          return json({ ok: true });
        }
        if (p === "/cfx/db" && req.method === "POST") {
          const bd = await req.json();
          if (bd?.op === "an" && bd.sub !== "ignore-get" && !admin) return err(403, "Only an Administrator can change this.");
          return cfxDbCall(env, { ...bd, _me: ipOf(req), _studio: inStudio && admin ? scope.slice(7) : "" });
        }
        if (p === "/cfx/import" && req.method === "POST") {
          const b = await req.json(), a = String(b.account || ""), site = String(b.site || ""), step = String(b.step || "start");
          if (!/^[\w-]{1,64}$/.test(a) || !/^[a-z0-9][a-z0-9-]{0,62}$/.test(site)) return err(400, "Which site?");
          const tok = otherToken(env, a);
          if (!tok) return err(409, "That Cloudflare account isn't kept here yet: add it first (Settings \u2192 Sites and hosting accounts).");
          const cfa = async (path2, init = {}) => {
            const r = await fetch("https://api.cloudflare.com/client/v4/accounts/" + a + path2, { ...init, headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" } });
            const j = await r.json().catch(() => null);
            if (!r.ok || !j?.success) throw new Error(j?.errors?.[0]?.message || "Cloudflare answered " + r.status);
            return j.result;
          };
          const q = remoteQ(cfa, site);
          const bytesOf = (v) => Array.isArray(v) ? new Uint8Array(v) : typeof v === "string" ? Uint8Array.from(atob(v), (c) => c.charCodeAt(0)) : v && Array.isArray(v.data) ? new Uint8Array(v.data) : new Uint8Array(0);
          const S2 = "site:" + site;
          try {
            if (step === "start") {
              const list = await cfa(`/d1/database?name=${encodeURIComponent(CFDB_WORKER_NAME)}`) || [];
              const dbId = String(list.find((d) => d.name === CFDB_WORKER_NAME)?.uuid || "");
              if (!dbId) return err(404, "No Studio database on that Cloudflare account.");
              const files = await q(dbId, "select path, sha, size, parts, type, updated_at from files where scope = ? order by path", [S2]);
              if (!files.some((f) => f.path === "content.json")) return err(404, `The site ${site} has no content in that database.`);
              const mem = await q(dbId, "select email, role from members where scope = ?", [S2]);
              for (const m of mem) if (emailOk(String(m.email || ""))) await env.DB.prepare("insert into members (scope, email, role) values (?, ?, ?) on conflict (scope, email) do nothing").bind(S2, String(m.email).toLowerCase(), ["owner", "member", "partner"].includes(m.role) ? m.role : "member").run();
              let enquiries = 0;
              if (!await env.DB.prepare("select 1 from enquiries where site = ? limit 1").bind(site).first()) {
                const rows = await q(dbId, "select data, page, status, created_at from enquiries where site = ? order by created_at limit 1000", [site]);
                for (const r of rows) await env.DB.prepare("insert into enquiries (site, data, page, status, created_at) values (?, ?, ?, ?, ?)").bind(site, String(r.data || "{}"), String(r.page || ""), String(r.status || "new"), String(r.created_at || (/* @__PURE__ */ new Date()).toISOString())).run();
                enquiries = rows.length;
              }
              return json({ db: dbId, files: files.map((f) => f.path), editors: mem.length, enquiries });
            }
            if (step === "file") {
              const dbId = String(b.db || ""), path2 = String(b.path || "");
              if (!/^[\w-]{1,64}$/.test(dbId) || !pathOk(path2)) return err(400, "Which file?");
              const f = (await q(dbId, "select sha, size, parts, type, updated_at from files where scope = ? and path = ?", [S2, path2]))[0];
              if (!f) return json({ ok: false, missing: path2 });
              if (+f.parts === 0) {
                const bucket = await acctMedia(cfa, a), r = bucket ? await r2Obj(a, tok, bucket, mediaKey(S2, path2)).catch(() => null) : null;
                if (!r || !r.ok) return json({ ok: false, missing: path2 });
                await writeFile(env, S2, path2, new Uint8Array(await r.arrayBuffer()), String(f.sha || "") || void 0);
                return json({ ok: true });
              }
              const chunks = await q(dbId, "select n, data from chunks where scope = ? and path = ? order by n", [S2, path2]);
              await env.DB.batch([
                env.DB.prepare("delete from chunks where scope = ? and path = ?").bind(S2, path2),
                env.DB.prepare("insert into files (scope, path, sha, size, parts, type, updated_at) values (?, ?, ?, ?, ?, ?, ?) on conflict (scope, path) do update set sha = excluded.sha, size = excluded.size, parts = excluded.parts, type = excluded.type, updated_at = excluded.updated_at").bind(S2, path2, String(f.sha), Number(f.size) || 0, chunks.length || 1, String(f.type || ""), String(f.updated_at || (/* @__PURE__ */ new Date()).toISOString())),
                ...chunks.map((c) => env.DB.prepare("insert into chunks (scope, path, n, data) values (?, ?, ?, ?)").bind(S2, path2, Number(c.n) || 0, bytesOf(c.data)))
              ]);
              return json({ ok: true });
            }
          } catch (e) {
            return err(502, "Couldn't read the other account's database: " + (e?.message || e));
          }
          return err(400, "Unknown step.");
        }
        return err(404, "Not found.");
      }
      if (p === "/cfa/accounts" || p === "/cfa") {
        if (!scope.startsWith("studio:")) return err(400, "Only for the Studio's own scope.");
        if (role !== "owner" && !await can("hostings")) return err(403, "Your role can't use the Studio's Cloudflare accounts. Ask an Administrator (Role Management).");
        const tokenFor = (a) => otherToken(env, a) || (a && a === env.CF_ACCOUNT ? env.CF_TOKEN || "" : "");
        if (p === "/cfa/accounts" && req.method === "GET") {
          const ids = [...env.CF_TOKEN && env.CF_ACCOUNT ? [env.CF_ACCOUNT] : [], ...otherAccounts(env).map((x) => x.id)];
          const out = [];
          for (const id of ids) {
            if (out.some((x) => x.id === id)) continue;
            let name = otherAccounts(env).find((x) => x.id === id)?.name || "";
            if (!name) {
              try {
                const r = await fetch("https://api.cloudflare.com/client/v4/accounts/" + id, { headers: { Authorization: "Bearer " + tokenFor(id) } });
                name = String((await r.json().catch(() => null))?.result?.name || "");
              } catch {
              }
            }
            out.push({ id, name: (name || "Cloudflare account " + id.slice(0, 6)).slice(0, 80) });
          }
          return json({ accounts: out, main: env.CF_TOKEN && env.CF_ACCOUNT ? env.CF_ACCOUNT : null });
        }
        if (p === "/cfa" && req.method === "POST") {
          const q = await req.json(), method = String(q.method || "GET").toUpperCase(), path2 = String(q.path || "");
          if (!/^\/[\w\-./?=&%:,]*$/.test(path2) || path2.includes("..") || !["GET", "POST", "PUT", "PATCH", "DELETE"].includes(method)) return err(400, "Not a Cloudflare call the Studio makes.");
          const r2List = method === "GET" ? /^\/accounts\/([\w-]{1,64})\/r2\/buckets(\?[\w=&]*)?$/.exec(path2) : null;
          const inAcc = r2List || /^\/accounts\/([\w-]{1,64})\/(workers|d1)\//.exec(path2), zone = /^\/zones(\/|\?|$)/.test(path2);
          if (!inAcc && !zone) return err(403, "The database only passes on calls about Workers, D1 and domains.");
          const A = inAcc ? inAcc[1] : /^[\w-]{1,64}$/.test(String(q.acct || "")) ? String(q.acct) : env.CF_ACCOUNT || "";
          const tok = tokenFor(A);
          if (!tok) return err(501, "The database keeps no Cloudflare token for the account " + (A ? A.slice(0, 8) + "\u2026" : "(none named)") + ". Paste that account's token once on a device (Settings \u2192 Hostings \u2192 Cloudflare connection \u2192 Paste a token instead) and press Turn on under Publish from any device.");
          const jwt = /^\/accounts\/[\w-]+\/workers\/assets\/upload/.test(path2) && /^[\w.~+/=-]{8,4096}$/.test(String(q.jwt || "")) ? String(q.jwt) : "";
          const body = q.body64 ? Uint8Array.from(atob(String(q.body64)), (c) => c.charCodeAt(0)) : q.body != null ? String(q.body) : void 0;
          const r = await fetch("https://api.cloudflare.com/client/v4" + path2, { method, headers: { Authorization: "Bearer " + (jwt || tok), ...q.contentType ? { "Content-Type": String(q.contentType) } : {} }, body: method === "GET" ? void 0 : body });
          return json({ status: r.status, body: await r.text() });
        }
        return err(404, "Not found.");
      }
      if (p === "/cf" && req.method === "POST") {
        if (!await can("publishCf")) return err(403, "Your role can't publish to Cloudflare. Ask an Administrator (Role Management).");
        const q = await req.json(), method = String(q.method || "GET").toUpperCase(), path2 = String(q.path || "");
        const A = (/^\/accounts\/([\w-]+)\//.exec(path2) || [])[1] || env.CF_ACCOUNT || "";
        const tokenOf = otherToken(env, A) || (A === env.CF_ACCOUNT ? env.CF_TOKEN : "");
        if (!tokenOf) return err(501, "This database can't publish there: no Cloudflare token for that account is kept here.");
        const main = A === env.CF_ACCOUNT;
        const ACC = "/accounts/" + A + "/workers";
        let worker = "", useJwt = false, m;
        if (method === "GET" && path2 === ACC + "/subdomain") {
        } else if (method === "POST" && path2 === ACC + "/assets/upload?base64=true") useJwt = true;
        else if ((m = path2.match(/^\/accounts\/([\w-]+)\/workers\/scripts\/([a-z0-9][a-z0-9-]{0,62})(\/settings|\/assets-upload-session|\/subdomain|\?force=true)?$/)) && m[1] === A && (method === "GET" && m[3] === "/settings" || method === "POST" && (m[3] === "/assets-upload-session" || m[3] === "/subdomain") || method === "PUT" && !m[3] || method === "DELETE" && m[3] === "?force=true")) worker = m[2];
        else return err(403, "Not something publishing needs.");
        const wkey = main ? worker : A + "/" + worker + "@" + scope, R = env.RAW;
        const ownSite = scope.startsWith("site:") && worker === scope.slice(5) && !!R && env.DB !== R;
        const reg = async (db) => !!db && !!await db.prepare("select 1 from workers where worker = ? and scope = ?").bind(wkey, scope).first().catch(() => null);
        const viaSite = async (db) => {
          if (!db || !inStudio || !worker) return false;
          const rows = (await (main ? db.prepare("select scope from workers where worker = ? and scope like 'site:%'").bind(worker) : db.prepare("select scope from workers where scope like 'site:%' and worker = ? || scope").bind(A + "/" + worker + "@")).all().catch(() => ({ results: [] }))).results || [];
          for (const r2 of rows) {
            const s = String(r2.scope || "");
            if (isAdminRole(String(await roleOf(env, s, email) || "")) || await studioOwnsSite(env, email, s.slice(5))) return true;
          }
          return false;
        };
        if (worker && !ownSite && !await reg(env.DB) && !(R && R !== env.DB && await reg(R)) && !await viaSite(env.DB) && !(R && R !== env.DB && await viaSite(R))) return err(403, `The Worker ${worker} isn't registered to ${scope}. Publish once from a device with the Cloudflare token.`);
        const body = q.body64 ? Uint8Array.from(atob(String(q.body64)), (c) => c.charCodeAt(0)) : q.body != null ? String(q.body) : void 0;
        if (method === "PUT") {
          const text = typeof body === "string" ? body : new TextDecoder().decode(body);
          const mm = /name="metadata"[^\r\n]*\r\n(?:[^\r\n]+\r\n)*\r\n(\{[\s\S]*?\})\r\n--/.exec(text);
          let meta = null;
          try {
            meta = mm ? JSON.parse(mm[1]) : null;
          } catch {
            meta = null;
          }
          if (!meta || !Array.isArray(meta.bindings) || meta.bindings.some((x) => x?.type !== "assets") || meta.keep_bindings) return err(403, "A site's Worker can only be given its own files.");
        }
        if (useJwt && !/^[\w.~+/=-]{8,4096}$/.test(String(q.jwt || ""))) return err(400, "Missing upload token.");
        const r = await fetch("https://api.cloudflare.com/client/v4" + path2, { method, headers: { Authorization: "Bearer " + (useJwt ? q.jwt : tokenOf), ...q.contentType ? { "Content-Type": String(q.contentType) } : {} }, body: method === "GET" ? void 0 : body });
        return json({ status: r.status, body: await r.text() });
      }
      if (p === "/gh/register" && req.method === "POST") {
        if (!inStudio || !admin) return err(403, "Only an Administrator can add a repository for publishing from any device.");
        if (!env.GH_TOKEN) return err(501, "This database keeps no GitHub token.");
        const b = await req.json().catch(() => ({})), repo = String(b.repo || "").toLowerCase();
        if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return err(400, "Which repository?");
        const other = await env.DB.prepare("select scope from repos where repo = ?").bind(repo).first();
        if (other && other.scope !== scope) return err(403, "This repository is kept for another Studio.");
        await env.DB.prepare("insert into repos (repo, scope) values (?, ?) on conflict (repo) do update set scope = excluded.scope").bind(repo, scope).run();
        const r = await fetch("https://api.github.com/repos/" + repo, { headers: { Authorization: "Bearer " + env.GH_TOKEN, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "site-studio-db" } }).catch(() => null);
        return json({ ok: true, github: r ? r.status : 0 });
      }
      if (p === "/site/people" && req.method === "GET") {
        if (!inStudio) return err(403, "Not a Studio.");
        const site = u.searchParams.get("site") || "";
        if (!/^[\w-]{3,80}$/.test(site)) return err(400, "Which site?");
        const had = await env.DB.prepare("select studio, repo from site_repos where site = ?").bind(site).first();
        if (!had || had.studio !== scope.slice(7)) return json({ linked: false, people: [] });
        const rows = (await env.DB.prepare("select email, role from members where scope = ? order by role = 'owner' desc, email").bind("site:" + site).all()).results || [];
        return json({ linked: true, repo: had.repo, people: rows.map((x) => ({ email: x.email, role: x.role })) });
      }
      if (p === "/site/link" && req.method === "POST") {
        if (!inStudio || !await can("publishGh")) return err(403, "Your role can't publish to GitHub. Ask an Administrator (Role Management).");
        if (!env.GH_TOKEN) return err(501, "This database keeps no GitHub token, so it can't save for the site's people. Turn on Publish from any device (Settings \u2192 Hostings).");
        const b = await req.json().catch(() => ({})), site = String(b.site || ""), repo = String(b.repo || "").toLowerCase();
        if (!/^[\w-]{3,80}$/.test(site) || !/^[\w.-]+\/[\w.-]+$/.test(repo)) return err(400, "Which site and repository?");
        const studio = scope.slice(7), had = await env.DB.prepare("select studio from site_repos where site = ?").bind(site).first();
        if (had && had.studio !== studio) return err(403, "This site is linked to another Studio.");
        const registered = !!await env.DB.prepare("select 1 from repos where repo = ? and scope = ?").bind(repo, scope).first();
        if (!admin && !registered) return err(403, "Only an Administrator can set up email sign-in for a repository this Studio hasn't published through its database yet.");
        const mine = !!had || registered || !await env.DB.prepare("select 1 from members where scope = ? limit 1").bind("site:" + site).first();
        if (!mine) return err(403, "This site already has its own people. An Administrator of the site can link it.");
        await env.DB.prepare("insert into site_repos (site, repo, studio, at) values (?, ?, ?, ?) on conflict (site) do update set repo = excluded.repo, at = excluded.at").bind(site, repo, studio, (/* @__PURE__ */ new Date()).toISOString()).run();
        const mails = [...new Set([email, ...Array.isArray(b.emails) ? b.emails : []].map((x) => String(x || "").trim().toLowerCase()).filter(emailOk))].slice(0, 20);
        for (const m of mails) await env.DB.prepare("insert into members (scope, email, role) values (?, ?, 'owner') on conflict (scope, email) do nothing").bind("site:" + site, m).run();
        return json({ ok: true, people: mails });
      }
      if (p === "/gh" && req.method === "POST") {
        if (!env.GH_TOKEN) return err(501, "This database can't reach GitHub: no GitHub token is kept here.");
        const forSite = scope.startsWith("site:");
        if (forSite ? !await can("edit") : !await can("publishGh")) return err(403, forSite ? "Your role can't change this site. Ask its Administrator (Role Management)." : "Your role can't publish to GitHub. Ask an Administrator (Role Management).");
        const q = await req.json(), repo = String(q.repo || "").toLowerCase(), path2 = String(q.path || ""), method = String(q.method || "GET").toUpperCase();
        if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || path2 && !/^\/[\w\-./%?=&,~]*$/.test(path2) || path2.includes("..") || !["GET", "PUT", "POST", "PATCH", "DELETE"].includes(method)) return err(400, "Not a GitHub call publishing needs.");
        if (forSite) {
          if (!await env.DB.prepare("select 1 from site_repos where site = ? and repo = ?").bind(scope.slice(5), repo).first().catch(() => null)) return err(403, "This site's repository isn't linked to its email sign-in. Publish the site again from the Studio.");
        } else if (!await env.DB.prepare("select 1 from repos where repo = ? and scope = ?").bind(repo, scope).first()) return err(403, `The repository ${repo} isn't registered to ${scope}. Turn on Publish from any device again from a Studio that has the GitHub token.`);
        const r = await fetch("https://api.github.com/repos/" + repo + path2, { method, headers: { Authorization: "Bearer " + env.GH_TOKEN, Accept: q.raw ? "application/vnd.github.raw+json" : "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "site-studio-db", ...q.body != null ? { "Content-Type": "application/json" } : {} }, body: method === "GET" ? void 0 : q.body != null ? String(q.body) : void 0 });
        const bytes = new Uint8Array(await r.arrayBuffer());
        let bin = "";
        for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
        return json({ status: r.status, b64: btoa(bin), type: r.headers.get("content-type") || "" });
      }
      if (p === "/m") {
        const hid = await hiddenFrom(env, scope, email);
        return json(((await env.DB.prepare("select email, role, added_at from members where scope = ? order by email").bind(scope).all()).results || []).filter((m) => !hid.hide.has(String(m.email))).map((m) => hid.all.has(String(m.email)) ? { ...m, studio: true } : m));
      }
      const PROVIDER = "That address already has access to this website as its provider, and can't be changed here.";
      const provider = async (e) => p.startsWith("/m/") && scope.startsWith("site:") && (await hiddenFrom(env, scope, email)).hide.has(e);
      if (p === "/m/add" && req.method === "POST") {
        if (role !== "owner" && role !== "partner" && !rolesMgr) return err(403, "Only an Administrator can add people or change their role.");
        const b = await req.json();
        const e = String(b.email || "").trim().toLowerCase();
        if (await provider(e)) return err(403, PROVIDER);
        if (!admin) {
          const was = await env.DB.prepare("select role from members where scope = ? and email = ?").bind(scope, e).first();
          if (isAdminRole(String(b.role || "")) || isAdminRole(String(was?.role || ""))) return err(403, "Only an Administrator can make or change Administrators.");
          if (e === email) return err(403, "Only an Administrator can change your own role.");
        }
        const r = [...ROLE_IDS, "partner"].includes(b.role) || isCustomRole(b.role) && await env.DB.prepare("select 1 x from role_mgmt where scope = ? and role = ?").bind(scope, String(b.role)).first() ? String(b.role) : "member";
        if (r !== "owner" && await roleOf(env, scope, e) === "owner" && (await env.DB.prepare("select count(*) n from members where scope = ? and role = 'owner'").bind(scope).first())?.n <= 1) return err(400, "This is the only Administrator. Make someone else an Administrator first.");
        if (!emailOk(e)) return err(400, "Enter a valid email.");
        await env.DB.prepare("insert into members (scope, email, role) values (?, ?, ?) on conflict (scope, email) do update set role = excluded.role").bind(scope, e, r).run();
        return json({ ok: true });
      }
      if (p === "/m/name" && req.method === "POST") {
        const b = await req.json().catch(() => ({})), e = String(b.email || "").trim().toLowerCase(), nm = String(b.name || "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
        if (e !== email && role !== "owner" && role !== "partner" && !rolesMgr) return err(403, "Only an Administrator can change other people's names.");
        if (await provider(e)) return err(403, PROVIDER);
        if (!await upgradedTo(env, "members.name")) return err(409, "Names need the database updated once: Settings \u2192 Hostings \u2192 Update the database.");
        const r = await env.DB.prepare("update members set name = ? where scope = ? and email = ?").bind(nm, scope, e).run();
        if (!r.meta?.changes) return err(404, "That person isn't in this list any more.");
        return json({ ok: true, name: nm });
      }
      if (p === "/m/remove" && req.method === "POST") {
        if (role !== "owner" && role !== "partner" && !rolesMgr) return err(403, "Only an Administrator can remove people.");
        const b = await req.json();
        if (await provider(String(b.email || "").toLowerCase())) return err(403, PROVIDER);
        if (!admin) {
          const was = await env.DB.prepare("select role from members where scope = ? and email = ?").bind(scope, String(b.email || "").toLowerCase()).first();
          if (isAdminRole(String(was?.role || ""))) return err(403, "Only an Administrator can remove an Administrator.");
        }
        await env.DB.prepare("delete from members where scope = ? and email = ?").bind(scope, String(b.email || "").toLowerCase()).run();
        await env.DB.prepare("delete from studio_access where scope = ? and email = ?").bind(scope, String(b.email || "").toLowerCase()).run().catch(() => {
        });
        return json({ ok: true });
      }
      if ((p === "/sdb" || p.startsWith("/sdb/")) && p !== "/sdb/purge") {
        if (!scope.startsWith("site:")) return err(400, "A site's own database is set per site.");
        if (role !== "owner") return err(403, "Only the site's Administrators can change where its data is kept.");
        return siteDbAdmin(env, scope.slice(5), p, req);
      }
      if (p === "/dqd" || p.startsWith("/dqd/")) {
        if (!scope.startsWith("site:")) return err(400, "Domains are a site's.");
        if (role !== "owner") return err(403, "Only the site's Administrator can connect a domain.");
        return diyDomain(env, scope.slice(5), p, req);
      }
      if (p.startsWith("/pv/")) {
        if (!scope.startsWith("studio:")) return err(400, "Preview links belong to a Studio.");
        await ensure(env);
        const b = req.method === "POST" ? await req.json().catch(() => ({})) : {};
        const project = String(b.project || u.searchParams.get("project") || "");
        if (!/^[\w-]{1,80}$/.test(project)) return err(400, "Which project?");
        const cur = await env.DB.prepare("select token, live, updated_at from previews where scope = ? and project = ?").bind(scope, project).first();
        const show = (r) => json(r ? { token: r.token, on: !!r.live, updated_at: r.updated_at } : null);
        if (p === "/pv/get") return show(cur);
        if (req.method !== "POST") return err(405, "Use POST.");
        if (role === "viewer") return err(403, "Viewers can't change preview links.");
        const newTok = () => [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, "0")).join("");
        const now = (/* @__PURE__ */ new Date()).toISOString();
        if (p === "/pv/save") {
          const content = JSON.stringify(b.content || {});
          if (content.length > 18e5) return err(413, "This project's content is too large for a preview link.");
          const name = oneLine(String(b.name || "Project")).slice(0, 120), template = String(b.template || "").slice(0, 40);
          if (cur) await env.DB.prepare("update previews set content = ?, name = ?, template = ?, updated_at = ? where token = ?").bind(content, name, template, now, cur.token).run();
          else await env.DB.prepare("insert into previews (token, scope, project, name, template, content, live, created_by, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(newTok(), scope, project, name, template, content, b.on === false ? 0 : 1, email, now).run();
          return show(await env.DB.prepare("select token, live, updated_at from previews where scope = ? and project = ?").bind(scope, project).first());
        }
        if (!cur) return err(404, "This project has no preview link yet.");
        if (p === "/pv/toggle") {
          await env.DB.prepare("update previews set live = ? where token = ?").bind(b.on ? 1 : 0, cur.token).run();
          return show({ ...cur, live: b.on ? 1 : 0 });
        }
        if (p === "/pv/renew") {
          const t = newTok();
          await env.DB.prepare("update previews set token = ? where token = ?").bind(t, cur.token).run();
          return show({ ...cur, token: t });
        }
        if (p === "/pv/delete") {
          await env.DB.prepare("delete from previews where token = ?").bind(cur.token).run();
          return json(null);
        }
        return err(404, "Not found.");
      }
      if (p.startsWith("/rv/")) {
        if (!scope.startsWith("studio:")) return err(400, "Sharing for approval belongs to a Studio.");
        const b = req.method === "POST" ? await req.json().catch(() => ({})) : {};
        const project = String(b.project || u.searchParams.get("project") || "");
        if (p === "/rv/new" && req.method === "POST") {
          if (role === "viewer") return err(403, "Viewers can't share for approval.");
          if (!/^[\w-]{1,80}$/.test(project)) return err(400, "Which project?");
          const content = JSON.stringify(b.content || {});
          if (content.length > 18e5) return err(413, "This project's content is too large to share this way.");
          const token = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, "0")).join("");
          await env.DB.prepare("insert into approvals (token, scope, project, name, template, content, note, created_by, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(token, scope, project, oneLine(String(b.name || "Project")).slice(0, 120), String(b.template || "").slice(0, 40), content, String(b.note || "").trim().slice(0, 2e3), email, (/* @__PURE__ */ new Date()).toISOString()).run();
          return json({ token });
        }
        if (p === "/rv/list") {
          const rows = (await env.DB.prepare("select token, name, note, status, decided_by, decided_at, created_by, created_at from approvals where scope = ? and project = ? order by created_at desc limit 20").bind(scope, project).all()).results || [];
          for (const r of rows) r.notes = (await env.DB.prepare("select id, who, body, page, kind, created_at from approval_notes where token = ? order by id limit 300").bind(r.token).all()).results || [];
          return json(rows);
        }
        if (p === "/rv/summary") {
          const rows = (await env.DB.prepare("select token, project, status, decided_by, decided_at, created_at from approvals where scope = ? and status != 'closed' order by created_at desc limit 400").bind(scope).all()).results || [];
          const summary = {}, byTok = {};
          for (const r of rows) if (!summary[r.project]) {
            summary[r.project] = byTok[r.token] = { token: r.token, status: r.status, decided_by: r.decided_by || "", decided_at: r.decided_at || null, created_at: r.created_at, comments: 0, waiting: false };
          }
          const toks = Object.keys(byTok);
          for (let i = 0; i < toks.length; i += 40) {
            const part = toks.slice(i, i + 40);
            const notes = (await env.DB.prepare(`select token, who, body, kind, created_at from approval_notes where token in (${part.map(() => "?").join(",")}) order by id`).bind(...part).all()).results || [];
            for (const n of notes) {
              const s = byTok[n.token];
              if (!s) continue;
              s.waiting = n.kind === "comment";
              if (n.kind !== "reply") {
                s.comments++;
                s.last = { who: n.who, body: String(n.body || "").slice(0, 240), kind: n.kind, created_at: n.created_at };
              }
            }
          }
          return json({ summary });
        }
        const tok = String(b.token || ""), own = await env.DB.prepare("select token from approvals where token = ? and scope = ?").bind(tok, scope).first();
        if (!own) return err(404, "That review link isn't in this Studio.");
        if (p === "/rv/reply" && req.method === "POST") {
          const body = String(b.body || "").trim().slice(0, 2e3);
          if (!body) return err(400, "Write your reply.");
          await env.DB.prepare("insert into approval_notes (token, who, body, page, kind, created_at) values (?, ?, ?, '', 'reply', ?)").bind(tok, oneLine(String(b.who || email)).slice(0, 80), body, (/* @__PURE__ */ new Date()).toISOString()).run();
          return json({ ok: true });
        }
        if (p === "/rv/close" && req.method === "POST") {
          await env.DB.prepare("update approvals set status = 'closed', content = '{}' where token = ?").bind(tok).run();
          return json({ ok: true });
        }
        if (p === "/rv/delete" && req.method === "POST") {
          await env.DB.batch([env.DB.prepare("delete from approval_notes where token = ?").bind(tok), env.DB.prepare("delete from approvals where token = ?").bind(tok)]);
          return json({ ok: true });
        }
        return err(404, "Not found.");
      }
      if (p === "/c/docs" && req.method === "POST") {
        const b = await req.json(), site = scope.replace(/^site:/, "");
        if (b.op === "who") {
          const rows = (await env.DB.prepare("select d.ckey, count(*) n, max(d.at) last, (select name from customers c where c.site = d.site and c.ckey = d.ckey) name from client_docs d where d.site = ? group by d.ckey order by last desc limit 500").bind(site).all()).results || [];
          return json({ ok: true, rows });
        }
        const ckey = String(b.key || "").trim().toLowerCase().slice(0, 120);
        if (!ckey) return err(400, "Choose a customer.");
        const mn = await env.DB.prepare("select name from members where scope = ? and email = ?").bind(scope, email).first().catch(() => null);
        return clientDocs(env, site, { who: "business", ckey, name: oneLine(String(mn?.name || "")).slice(0, 100) || "The team" }, b);
      }
      if (p === "/c/list") {
        const site = scope.replace(/^site:/, ""), find = String(u.searchParams.get("q") || "").trim().toLowerCase().slice(0, 60), like = "%" + find.replace(/[%_]/g, "") + "%";
        const page = Math.max(0, Math.floor(+(u.searchParams.get("page") || 0))), per = Math.max(1, Math.min(5e3, Math.floor(+(u.searchParams.get("per") || 20))));
        const where = find ? "site = ? and (lower(name) like ? or phone like ? or lower(email) like ? or ckey like ?)" : "site = ?", args = find ? [site, like, like, like, like] : [site];
        const tot = await env.DB.prepare(`select count(*) n, coalesce(sum(points), 0) pts, coalesce(sum(spent), 0) spent, coalesce(sum(orders), 0) orders from customers where ${where}`).bind(...args).first();
        const rows = (await env.DB.prepare(`select ckey, name, phone, email, verified, orders, spent, points, first_at, last_at from customers where ${where} order by last_at desc limit ? offset ?`).bind(...args, per, page * per).all()).results || [];
        return json({ rows, total: tot?.n || 0, points: tot?.pts || 0, spent: tot?.spent || 0, orders: tot?.orders || 0 });
      }
      if (p === "/c/points") {
        const site = scope.replace(/^site:/, ""), key = String(u.searchParams.get("key") || "");
        return json((await env.DB.prepare("select delta, why, order_no, at from points where site = ? and ckey = ? order by id desc limit 100").bind(site, key).all()).results || []);
      }
      if (p === "/c/rebuild" && req.method === "POST") {
        const b = await req.json().catch(() => ({})), site = scope.replace(/^site:/, ""), c = await siteContent(env, site).catch(() => null), L = loyOf(c);
        const cc = (await getSetting(env, "site:" + site, "wa").catch(() => null))?.cc || (await getSetting(env, "site:" + site, "sms").catch(() => null))?.cc;
        const rows = (await env.DB.prepare("select data, created_at from enquiries where site = ? order by created_at asc limit 5000").bind(site).all()).results || [];
        const done = new Set(((await env.DB.prepare("select distinct order_no from points where site = ? and order_no <> ''").bind(site).all()).results || []).map((r) => String(r.order_no)));
        let orders = 0;
        const who2 = /* @__PURE__ */ new Set(), st = [];
        for (const r of rows) {
          let d = null;
          try {
            d = JSON.parse(r.data);
          } catch {
          }
          const no = String(d?.order_no || "");
          if (!no || done.has(no)) continue;
          const key = waNum(d.phone, cc) || String(d.email || "").trim().toLowerCase().slice(0, 120);
          if (!key) continue;
          const n = rnum(d.total), spent = isNaN(n) ? 0 : n, earned = b.points && L.on && L.earn > 0 ? Math.floor(spent / 100 * L.earn) : 0, at = String(r.created_at || (/* @__PURE__ */ new Date()).toISOString());
          st.push(env.DB.prepare("insert into customers (site, ckey, name, phone, email, verified, orders, spent, points, first_at, last_at) values (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?) on conflict (site, ckey) do update set name = case when name = '' then excluded.name else name end, phone = case when phone = '' then excluded.phone else phone end, email = case when email = '' then excluded.email else email end, verified = max(verified, excluded.verified), orders = orders + 1, spent = spent + excluded.spent, points = points + excluded.points, first_at = min(first_at, excluded.first_at), last_at = max(last_at, excluded.last_at)").bind(site, key, oneLine(String(d.name || "")).slice(0, 100), String(d.phone || "").slice(0, 24), String(d.email || "").trim().slice(0, 120), d._phone ? 1 : 0, spent, earned, at, at));
          st.push(env.DB.prepare("insert into points (site, ckey, delta, why, order_no, at) values (?, ?, ?, ?, ?, ?)").bind(site, key, earned, earned ? "Earned on an earlier order" : "Earlier order counted in", no, at));
          done.add(no);
          who2.add(key);
          orders++;
        }
        for (let i = 0; i < st.length; i += 80) await env.DB.batch(st.slice(i, i + 80));
        return json({ ok: true, orders, customers: who2.size });
      }
      if ((p === "/c/adjust" || p === "/c/delete") && req.method === "POST") {
        const b = await req.json(), site = scope.replace(/^site:/, ""), key = String(b.key || "");
        const row = await env.DB.prepare("select points from customers where site = ? and ckey = ?").bind(site, key).first();
        if (!row) return err(404, "That customer isn't here any more.");
        if (p === "/c/delete") {
          await env.DB.batch([env.DB.prepare("delete from points where site = ? and ckey = ?").bind(site, key), env.DB.prepare("delete from customers where site = ? and ckey = ?").bind(site, key)]);
          return json({ ok: true });
        }
        const d = Math.round(+b.delta || 0);
        if (!d || Math.abs(d) > 1e6) return err(400, "How many points?");
        const next = Math.max(0, (+row.points || 0) + d), real = next - (+row.points || 0);
        await env.DB.batch([env.DB.prepare("update customers set points = ? where site = ? and ckey = ?").bind(next, site, key), env.DB.prepare("insert into points (site, ckey, delta, why, order_no, at) values (?, ?, ?, ?, '', ?)").bind(site, key, real, oneLine(String(b.why || "Changed by the owner")).slice(0, 120), (/* @__PURE__ */ new Date()).toISOString())]);
        return json({ ok: true, points: next });
      }
      if (p === "/dq/drafts" || p === "/dq/draft-delete") {
        if (!scope.startsWith("studio:")) return err(400, "Unknown scope.");
        await ensure(env);
        const sid = scope.slice(7);
        if (p === "/dq/drafts") {
          const rows = (await env.DB.prepare("select id, email, name, kind, theme_id, theme_name, summary, answers, copy, logo, created_at, updated_at from design_drafts where studio = ? order by updated_at desc limit 200").bind(sid).all()).results || [];
          return json(rows.map((r) => ({ id: r.id, email: r.email, name: r.name, kind: r.kind, themeId: r.theme_id, themeName: r.theme_name, summary: r.summary, answers: JSON.parse(r.answers || "{}"), copy: JSON.parse(r.copy || "{}"), ...r.logo ? { logo: r.logo } : {}, createdAt: r.created_at, updatedAt: r.updated_at })));
        }
        const b = await req.json().catch(() => ({}));
        await env.DB.prepare("delete from design_drafts where studio = ? and id = ?").bind(sid, String(b.id || "")).run();
        return json({ ok: true });
      }
      if (p === "/dq/addresses" || p === "/dq/subproj" || p === "/dq/subzone" || p === "/dq/list" || p === "/dq/get" || p === "/dq/status" || p === "/dq/delete" || p === "/dq/link" || p === "/dq/track" || p === "/dq/sync" || p === "/dq/approve" || p === "/dq/note" || p === "/dq/paysync" || p === "/dq/briefs" || p === "/dq/bfile" || p === "/dq/markpaid" || p === "/dq/waive" || p === "/dq/decline") {
        if (!scope.startsWith("studio:")) return err(400, "Unknown scope.");
        await ensure(env);
        const sid = scope.slice(7);
        if (p === "/dq/addresses") {
          const out = [], zoned = !!await subZone(env, sid);
          const haveSub = new Set(((await env.DB.prepare("select num from subdomains where studio = ?").bind(sid).all().catch(() => ({ results: [] }))).results || []).map((x) => +x.num));
          for (const r of (await env.DB.prepare("select num, data from diy_track where studio = ?").bind(sid).all().catch(() => ({ results: [] }))).results || []) {
            const d = diyData(r);
            if (!d.deployedAt || d.declinedAt || !/^https:\/\//.test(String(d.url || ""))) continue;
            if (zoned && !haveSub.has(+r.num) && await subEnsure(env, sid, +r.num).catch(() => "") && d.auto?.subNote) await diySet(env, sid, +r.num, { auto: { ...d.auto, subNote: "" } }).catch(() => null);
            out.push({ num: +r.num, site: String(d.site || ""), service: String(d.service || ""), url: await diyAddr(env, sid, +r.num, d) });
          }
          if (zoned) for (const r of (await env.DB.prepare("select host, site, state from subdomains where studio = ? and num = 0 and site like 'project:%'").bind(sid).all().catch(() => ({ results: [] }))).results || []) {
            const pr = await subFindProject(env, sid, String(r.site).slice(8)).catch(() => void 0);
            if (pr === null) {
              await env.DB.prepare("delete from subdomains where host = ?").bind(r.host).run().catch(() => {
              });
              SUB_CACHE.delete(String(r.host));
              continue;
            }
            if (r.state !== "on" || !pr?.host) continue;
            out.push({ num: 0, project: String(pr.id), site: String(pr.host.siteId || ""), service: String(pr.host.cf?.site || ""), url: `https://${r.host}/` });
          }
          return json(out);
        }
        if (p === "/dq/subproj") {
          const sb = req.method === "POST" ? await req.json().catch(() => ({})) : {}, pid = String((req.method === "GET" ? u.searchParams.get("project") : sb?.project) || "");
          if (!/^[\w-]{1,80}$/.test(pid)) return err(400, "Which project?");
          const z = await subZone(env, sid);
          if (!z) return json({ zone: "", host: "", state: "" });
          if (req.method === "GET") {
            const r2 = await env.DB.prepare("select host, state from subdomains where studio = ? and num = 0 and site = ?").bind(sid, "project:" + pid).first().catch(() => null);
            return json({ zone: z.zone, host: r2?.host || "", state: r2?.state || "", suggest: subSlug(String((await subFindProject(env, sid, pid).catch(() => null))?.name || "")) });
          }
          if (!await can("edit")) return err(403, "Your role can't change this. Ask an Administrator (Role Management).");
          const r = await subProject(env, sid, pid, { on: sb?.on === false ? false : sb?.on === true ? true : void 0, name: typeof sb?.name === "string" ? sb.name : void 0 });
          return json({ zone: z.zone, ...r });
        }
        if (p === "/dq/subzone") {
          if (req.method !== "GET" && !admin) return err(403, "Only an Administrator can set up website addresses.");
          return subSetup(env, sid, req);
        }
        if (p === "/dq/paysync") {
          const idx = await studioIndex(env, sid);
          if (!idx || !Array.isArray(idx.projects)) return json({ ok: true, n: 0 });
          let n = 0;
          for (const r of (await env.DB.prepare("select num, data from diy_track where studio = ?").bind(sid).all()).results || []) {
            const d = diyData(r);
            if (!d.paidAt) continue;
            const pr = idx.projects.find((x) => d.project && x.id === d.project || x?.diy?.num === +r.num);
            if (!pr || pr.pay?.diy && pr.diy?.plan === d.plan) continue;
            pr.pay = diyPayNote(d);
            pr.diy = { ...pr.diy || { num: +r.num }, plan: d.plan };
            n++;
          }
          if (n) await writeFile(env, "studio:" + sid, "studio.json", new TextEncoder().encode(JSON.stringify(idx, null, 2)));
          return json({ ok: true, n });
        }
        if (p === "/dq/briefs") {
          const out = [];
          const asks = /* @__PURE__ */ new Map(), last = /* @__PURE__ */ new Map();
          for (const r of (await env.DB.prepare("select num, count(*) n, max(at) at from diy_notes where studio = ? and who = 'customer' group by num").bind(sid).all()).results || []) asks.set(+r.num, { n: +r.n, at: String(r.at) });
          for (const r of (await env.DB.prepare("select num, who from diy_notes n where studio = ? and id = (select max(id) from diy_notes m where m.studio = n.studio and m.num = n.num)").bind(sid).all()).results || []) last.set(+r.num, String(r.who));
          for (const r of (await env.DB.prepare("select num, data from diy_track where studio = ?").bind(sid).all()).results || []) {
            const b2 = briefOut(await diyExpire(env, sid, +r.num, diyData(r))), q = asks.get(+r.num);
            if (b2 || q) out.push({ num: +r.num, at: [b2?.at || "", q?.at || ""].sort().pop() || "", files: b2?.files.length || 0, requests: q?.n || 0, pending: last.get(+r.num) === "customer" });
          }
          return json(out);
        }
        if (p === "/dq/bfile") {
          const num3 = Math.floor(+(u.searchParams.get("num") || 0)), i = Math.floor(+(u.searchParams.get("i") || -1)), nid = Math.floor(+(u.searchParams.get("n") || 0));
          const t = num3 ? await env.DB.prepare("select data from diy_track where studio = ? and num = ?").bind(sid, num3).first() : null;
          const dd = t ? await diyExpire(env, sid, num3, diyData(t)) : null;
          const list = nid ? ((dd?.noteFiles || {})[nid] || []).map(fileMeta) : briefOut(dd)?.files || [], f = list[i];
          if (!f || f.gone) return err(404, f?.gone ? `That file was deleted after ${DIY_FILE_DAYS} days.` : "That file isn't there any more.");
          const got = await readFile(env, "diy:" + sid, nid ? `note/${num3}/${nid}/${i}` : `brief/${num3}/${i}`);
          if (!got) return err(404, "That file isn't there any more.");
          return json({ name: f.name, type: f.type, data: b64of(got.bytes) });
        }
        if (p === "/dq/markpaid") {
          if (!await can("edit")) return err(403, "Your role can't change this. Ask an Administrator (Role Management).");
          const b2 = await req.json().catch(() => ({})), num3 = Math.floor(+b2.num || 0), plan = b2.plan === "self" ? "self" : "studio";
          const t = num3 ? await env.DB.prepare("select * from diy_track where studio = ? and num = ?").bind(sid, num3).first() : null;
          if (!t) return err(404, "Not found.");
          if (diyData(t).paidAt) return err(409, "It's already paid.");
          await diyStudioPaid(env, sid, t, plan, email, isPkg(b2.pkg) ? b2.pkg : void 0);
          return json({ ok: true, plan });
        }
        if (p === "/dq/waive" || p === "/dq/decline") {
          if (!await can("edit")) return err(403, "Your role can't change this. Ask an Administrator (Role Management).");
          const b2 = await req.json().catch(() => ({})), num3 = Math.floor(+b2.num || 0), on = b2.on !== false;
          const t = num3 ? await env.DB.prepare("select num from diy_track where studio = ? and num = ?").bind(sid, num3).first() : null;
          if (!t) return json({ ok: true, none: true });
          if (p === "/dq/decline" && on) {
            const row = await env.DB.prepare("select qid from diy_track where studio = ? and num = ?").bind(sid, num3).first();
            if (row?.qid) {
              await env.DB.prepare("delete from design_pics where studio = ? and ref = ?").bind(sid, row.qid).run().catch(() => {
              });
              await env.DB.prepare("delete from design_queries where studio = ? and id = ?").bind(sid, row.qid).run().catch(() => {
              });
            }
            await env.DB.prepare("delete from diy_notes where studio = ? and num = ?").bind(sid, num3).run().catch(() => {
            });
            for (const pre of [`brief/${num3}/`, `note/${num3}/`]) await delPrefix(env, "diy:" + sid, pre).catch(() => {
            });
            await env.DB.prepare("update diy_track set qid = 0, data = ?, updated_at = ? where studio = ? and num = ?").bind(JSON.stringify({ declinedAt: (/* @__PURE__ */ new Date()).toISOString() }), (/* @__PURE__ */ new Date()).toISOString(), sid, num3).run();
            await subDrop(env, sid, num3);
            return json({ ok: true, on, deleted: true });
          }
          await diySet(env, sid, num3, p === "/dq/waive" ? { payWaived: on ? { at: (/* @__PURE__ */ new Date()).toISOString(), by: email, ...isPkg(b2.pkg) ? { pkg: b2.pkg } : {} } : null } : { declinedAt: on ? (/* @__PURE__ */ new Date()).toISOString() : null });
          if (p === "/dq/decline") await subEnsure(env, sid, num3).catch(() => "");
          return json({ ok: true, on });
        }
        if (p === "/dq/list") {
          await diyBackfill(env, sid).catch(() => {
          });
          const rows = (await env.DB.prepare("select id, name, kind, person, phone, email, note, answers, copy, status, mail, pdf_name, (logo != '') as has_logo, exists (select 1 from design_pics p where p.studio = design_queries.studio and p.ref = design_queries.id) as has_pics, (select num from diy_track t where t.studio = design_queries.studio and t.qid = design_queries.id) as num, created_at from design_queries where studio = ? and status != 'project' order by id desc limit 300").bind(sid).all()).results || [];
          const pay = /* @__PURE__ */ new Map();
          for (const t of (await env.DB.prepare("select num, data from diy_track where studio = ?").bind(sid).all()).results || []) {
            const d = diyData(t);
            pay.set(+t.num, { waived: !!d.payWaived, paid: !!d.paidAt, plan: String(d.plan || "") });
          }
          return json(rows.map((r) => ({ ...r, answers: JSON.parse(r.answers || "{}"), copy: JSON.parse(r.copy || "{}"), has_logo: !!r.has_logo, has_pics: !!r.has_pics, ...r.num ? pay.get(+r.num) || {} : {} })));
        }
        const b = req.method === "POST" ? await req.json().catch(() => ({})) : {}, qid = Math.floor(+(b.id ?? u.searchParams.get("id")) || 0);
        if (!qid && p !== "/dq/track" && p !== "/dq/sync" && p !== "/dq/approve" && p !== "/dq/note") return err(400, "Which request?");
        if (p === "/dq/get") {
          const r = await env.DB.prepare("select logo, pdf_name, pdf from design_queries where studio = ? and id = ?").bind(sid, qid).first();
          if (!r) return err(404, "Not found.");
          const pics = {};
          for (const x of (await env.DB.prepare("select slot, data from design_pics where studio = ? and ref = ? order by slot, idx").bind(sid, qid).all().catch(() => ({ results: [] }))).results || []) (pics[x.slot] ||= []).push(x.data);
          return json({ ...r, pics });
        }
        if (p === "/dq/track" || p === "/dq/sync" || p === "/dq/approve") {
          const num3 = Math.floor(+(b.num ?? u.searchParams.get("num")) || 0), t = num3 ? await env.DB.prepare("select * from diy_track where studio = ? and num = ?").bind(sid, num3).first() : null;
          if (!t) return err(404, "This DIY submission isn't in the database any more.");
          const site = /^[a-z0-9][a-z0-9-]{0,59}$/.test(String(b.site || "")) ? String(b.site) : "", url = /^https:\/\/\S+$/.test(String(b.url || "")) ? String(b.url).slice(0, 300) : "";
          const svc = String(b.service || "").replace(/[^\w-]/g, "").slice(0, 63), acc = String(b.account || "").replace(/[^a-f0-9]/gi, "").slice(0, 40);
          const where = site ? { site, ...svc ? { service: svc } : {}, ...acc ? { account: acc } : {}, url, admin: /^https:\/\/\S+$/.test(String(b.admin || "")) ? String(b.admin).slice(0, 300) : "" } : {};
          let d = diyData(t);
          if (p !== "/dq/track" && !await can("edit")) return err(403, "Your role can't change this. Ask an Administrator (Role Management).");
          if (p === "/dq/sync" && site) d = await diySet(env, sid, num3, { ...where, deployedAt: d.deployedAt || (/* @__PURE__ */ new Date()).toISOString() }) || d;
          if (p === "/dq/sync" && site || p === "/dq/approve") await subEnsure(env, sid, num3).catch(() => "");
          if (p === "/dq/approve") {
            const on = !!b.on;
            if (on && !site && !d.site && !d.deployedAt && !url) return err(400, "Publish the website first.");
            d = await diySet(env, sid, num3, { ...where, ...!site && url && !d.url ? { url } : {}, ...(site || url) && !d.deployedAt ? { deployedAt: (/* @__PURE__ */ new Date()).toISOString() } : {}, approvedAt: on ? d.approvedAt && !(d.upgradedAt && String(d.approvedAt) <= String(d.upgradedAt)) ? d.approvedAt : (/* @__PURE__ */ new Date()).toISOString() : null, approvedBy: on ? email : null }) || d;
            if (on && b.tell !== false) {
              const origin = String(d.origin || (/^https:\/\/[a-z0-9.-]+$/i.test(String(b.origin || "")) ? b.origin : "")), link = origin ? diyLink(origin, num3, await diyKey(env, sid, num3, String(t.email))) : "";
              const E2 = await studioMails(env, sid).catch(() => null), sn = oneLine(String(E2?.name || "")) || "our studio";
              await diyMail(env, sid, null, { to: String(t.email), ...await dmail(env, sid, "diyApproved", { name: String(t.name), code: diyCode(num3), url: d.url ? String(d.url) : "", studio: sn, link: link || "" }, { next: d.paidAt ? `<p style="margin:0 0 12px">It's released: your website link now opens from your tracking page. ${hesc(sn)} Assist makes your changes from here.</p>` : `<p style="margin:0 0 12px">One last step: choose who edits it from now on, you or ${hesc(sn)}, on your tracking page.</p>`, track: dlink(link || "", d.paidAt ? "Open your tracking page" : "Choose and finish") }, { subject: `${diyCode(num3)}: your website is approved`, html: WRAP(`<p style="margin:0 0 12px">Good news: <b>${hesc(t.name)}</b> is built and approved${d.url ? ` (<a href="${hesc(d.url)}">${hesc(d.url)}</a>)` : ""}.</p>${d.paidAt ? `<p style="margin:0 0 12px">It's released: your website link now opens from your tracking page. ${hesc(sn)} Assist makes your changes from here.</p>` : `<p style="margin:0 0 12px">One last step: choose who edits it from now on, you or ${hesc(sn)}, on your tracking page.</p>`}${link ? `<p style="margin:0"><a href="${hesc(link)}" style="display:inline-block;background:#2b50e6;color:#fff;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:8px">${d.paidAt ? "Open your tracking page" : "Choose and finish"}</a></p>` : ""}`) }) });
            }
          }
          d = await diyExpire(env, sid, num3, d);
          const domainCheck = p !== "/dq/track" ? await diyGrant(env, d).catch((e) => ({ ok: false, msg: String(e?.message || e) })) : void 0;
          const notes = ((await env.DB.prepare("select id, who, body, at from diy_notes where studio = ? and num = ? order by id").bind(sid, num3).all()).results || []).map((x) => ({ ...x, files: ((d.noteFiles || {})[x.id] || []).map(fileMeta) }));
          const who2 = t.qid ? await env.DB.prepare("select person, phone, answers from design_queries where studio = ? and id = ?").bind(sid, t.qid).first().catch(() => null) : null;
          let city = "";
          try {
            city = String(JSON.parse(String(who2?.answers || "{}"))?.city || "").slice(0, 80);
          } catch {
          }
          return json({ ...domainCheck ? { domainCheck } : {}, code: diyCode(num3), num: num3, email: t.email, name: t.name, kind: t.kind, at: t.created_at, person: String(who2?.person || ""), phone: String(who2?.phone || ""), city, data: d, notes, prices: await (async () => {
            const own = await diyPrices(env, sid);
            return { self: diyPrice("self", t.kind, own), studio: diyPrice("studio", t.kind, own) };
          })() });
        }
        if (p === "/dq/note") {
          if (!await can("edit")) return err(403, "Your role can't reply. Ask an Administrator (Role Management).");
          const num3 = Math.floor(+b.num || 0), t = num3 ? await env.DB.prepare("select * from diy_track where studio = ? and num = ?").bind(sid, num3).first() : null;
          if (!t) return err(404, "Not found.");
          const body = String(b.body || "").trim().slice(0, 2e3);
          if (!body) return err(400, "Write a reply.");
          await env.DB.prepare("insert into diy_notes (studio, num, who, body, at) values (?, ?, 'studio', ?, ?)").bind(sid, num3, body, (/* @__PURE__ */ new Date()).toISOString()).run();
          const d = diyData(t), link = d.origin ? diyLink(d.origin, num3, await diyKey(env, sid, num3, String(t.email))) : "";
          await diyMail(env, sid, null, { to: String(t.email), ...await dmail(env, sid, "diyReply", { name: String(t.name), code: diyCode(num3), link: link || "" }, { note: `<blockquote style="margin:0 0 12px;padding:8px 12px;border-left:3px solid #2b50e6;background:#f5f7ff">${hesc(body).replace(/\n/g, "<br>")}</blockquote>`, track: dlink(link || "", "Open your tracking page") }, { subject: `${diyCode(num3)}: a reply about your website`, html: WRAP(`<p style="margin:0 0 10px">About <b>${hesc(t.name)}</b>:</p><blockquote style="margin:0 0 12px;padding:8px 12px;border-left:3px solid #2b50e6;background:#f5f7ff">${hesc(body).replace(/\n/g, "<br>")}</blockquote>${link ? `<p style="margin:0"><a href="${hesc(link)}">Open your tracking page</a></p>` : ""}`) }) });
          const notes = (await env.DB.prepare("select id, who, body, at from diy_notes where studio = ? and num = ? order by id").bind(sid, num3).all()).results || [];
          return json({ ok: true, notes });
        }
        if (p === "/dq/link") {
          if (!await can("edit")) return err(403, "Your role can't make projects. Ask an Administrator (Role Management).");
          const project = String(b.project || "");
          if (!/^[\w-]{1,80}$/.test(project)) return err(400, "Which project?");
          const t = await env.DB.prepare("select num, email, name from diy_track where studio = ? and qid = ?").bind(sid, qid).first();
          if (!t) return err(404, "Not found.");
          const at = (/* @__PURE__ */ new Date()).toISOString();
          await diySet(env, sid, t.num, { project, confirmedAt: at, confirmedBy: email });
          await env.DB.prepare("update design_queries set status = 'project' where studio = ? and id = ?").bind(sid, qid).run();
          return json({ ok: true, num: t.num, code: diyCode(t.num) });
        }
        if (p === "/dq/status") {
          if (!["new", "read", "done"].includes(b.status)) return err(400, "Unknown status.");
          await env.DB.prepare("update design_queries set status = ? where studio = ? and id = ?").bind(b.status, sid, qid).run();
          return json({ ok: true });
        }
        await env.DB.prepare("delete from design_pics where studio = ? and ref = ?").bind(sid, qid).run().catch(() => {
        });
        await env.DB.prepare("delete from design_queries where studio = ? and id = ?").bind(sid, qid).run();
        const gone = await env.DB.prepare("select num from diy_track where studio = ? and qid = ?").bind(sid, qid).first().catch(() => null);
        if (gone?.num) for (const pre of [`brief/${gone.num}/`, `note/${gone.num}/`]) await delPrefix(env, "diy:" + sid, pre).catch(() => {
        });
        if (gone?.num) await subDrop(env, sid, +gone.num);
        await env.DB.prepare("delete from diy_track where studio = ? and qid = ?").bind(sid, qid).run().catch(() => {
        });
        return json({ ok: true });
      }
      if (p === "/a/live" && (scope.startsWith("site:") || scope.startsWith("studio:") && u.searchParams.get("page") === "diy")) {
        await ensure(env);
        return liveStream(env, scope.startsWith("site:") ? scope.slice(5) : "diy:" + scope.slice(7), +(u.searchParams.get("since") || 0));
      }
      if ((p === "/a/ignore" || p === "/a/reset") && (scope.startsWith("site:") || scope.startsWith("studio:") && u.searchParams.get("page") === "diy")) {
        await ensure(env);
        const target = scope.startsWith("site:") ? scope.slice(5) : "diy:" + scope.slice(7), write = req.method === "POST";
        if (write && !isAdminRole(role)) return err(403, "Only an Administrator can change this.");
        const body = write ? await req.json().catch(() => ({})) : {};
        const D = env.RAW || env.DB;
        const q = async (sql, args) => {
          const d = /\ban_ignore\b/.test(sql) ? D : env.DB;
          return (await d.prepare(sql).bind(...args).all()).results || [];
        };
        try {
          return json(await anHousekeeping(q, target, p === "/a/reset" ? "reset" : write ? "ignore-set" : "ignore-get", body, ipOf(req)));
        } catch (e) {
          if (e?.status) return err(e.status, e.message);
          throw e;
        }
      }
      if (p === "/a/stats" && scope.startsWith("studio:") && u.searchParams.get("page") === "diy") {
        await ensure(env);
        await upgradedTo(env, "hits.engaged");
        const g = (k) => u.searchParams.get(k) || void 0, sid = scope.slice(7);
        const q = async (sql, args) => (await env.DB.prepare(sql).bind(...args).all()).results || [];
        const st = await siteStats(q, "diy:" + sid, { days: +(g("days") || 30), from: g("from"), to: g("to"), tz: +(g("tz") || 0), top: +(g("top") || 15) });
        return json({ ...st, ...await diyStats(q, sid, st) });
      }
      if (p === "/sdb/purge" && req.method === "POST" && scope.startsWith("site:")) {
        if (!isAdminRole(role)) return err(403, "Only the site's owners can delete its data.");
        await ensure(env);
        const site = scope.slice(5), n = {};
        const del = async (d, t, col) => {
          try {
            const r = await d.prepare(`delete from ${t} where ${col} = ?`).bind(col === "scope" ? scope : site).run();
            n[t] = (n[t] || 0) + (+r?.meta?.changes || 0);
          } catch {
          }
        };
        await mediaDropSite(env, scope);
        for (const [t, col] of Object.entries(SITE_TABLES)) {
          await del(env.DB, t, col);
          await del(env.RAW, t, col);
        }
        for (const t of ["members", "settings", "role_mgmt", "workers", "repos"]) await del(env.RAW, t, "scope");
        for (const t of ["site_repos", "site_dbs", "an_ignore"]) await del(env.RAW, t, "site");
        siteReady = { at: 0, set: /* @__PURE__ */ new Set() };
        return json({ ok: true, removed: n });
      }
      if (p === "/a/stats" && scope.startsWith("site:")) {
        await ensure(env);
        await upgradedTo(env, "hits.engaged");
        const g = (k) => u.searchParams.get(k) || void 0;
        return json(await siteStats(async (sql, args) => (await env.DB.prepare(sql).bind(...args).all()).results || [], scope.slice(5), { days: +(g("days") || 30), from: g("from"), to: g("to"), tz: +(g("tz") || 0), top: +(g("top") || 15) }));
      }
      if (p === "/e/list") {
        const site = scope.replace(/^site:/, "");
        const rows = (await env.DB.prepare("select id, site, data, page, status, created_at from enquiries where site = ? order by created_at desc limit 500").bind(site).all()).results || [];
        return json(rows.map((r) => ({ ...r, data: JSON.parse(r.data) })));
      }
      if (p === "/e/paid" && req.method === "POST") {
        const b = await req.json(), site = scope.replace(/^site:/, "");
        const row = await env.DB.prepare("select data from enquiries where id = ? and site = ?").bind(b.id, site).first();
        if (!row) return err(404, "Not found.");
        const d = JSON.parse(row.data);
        if (!d.order_no) return err(400, "That isn't an order.");
        if (b.paid) d._paid = "yes";
        else delete d._paid;
        await env.DB.prepare("update enquiries set data = ? where id = ? and site = ?").bind(JSON.stringify(d), b.id, site).run();
        return json({ ok: true });
      }
      if (p === "/rw/list") {
        const site = scope.replace(/^site:/, "");
        await ensure(env);
        const rows = (await env.DB.prepare("select id, item, label, name, email, rating, title, body, verified, status, reply, created_at from reviews where site = ? order by id desc limit 500").bind(site).all()).results || [];
        const c = await siteContent(env, site).catch(() => null);
        return json({ on: revOn(c), moderate: c?.reviews?.auto !== true, rows });
      }
      if (p === "/rw/set" && req.method === "POST") {
        const b = await req.json(), site = scope.replace(/^site:/, ""), id = +b.id;
        const r = await env.DB.prepare("select id from reviews where id = ? and site = ?").bind(id, site).first();
        if (!r) return err(404, "That review isn't here any more.");
        if (b.status != null) {
          if (!["live", "pending", "hidden"].includes(String(b.status))) return err(400, "Which state?");
          await env.DB.prepare("update reviews set status = ? where id = ? and site = ?").bind(String(b.status), id, site).run();
        }
        if (b.reply != null) {
          const t = String(b.reply).trim().slice(0, 800);
          await env.DB.prepare("update reviews set reply = ?, reply_at = ? where id = ? and site = ?").bind(t, t ? (/* @__PURE__ */ new Date()).toISOString() : null, id, site).run();
        }
        return json({ ok: true });
      }
      if (p === "/rw/del" && req.method === "POST") {
        const b = await req.json(), site = scope.replace(/^site:/, "");
        await env.DB.prepare("delete from reviews where id = ? and site = ?").bind(+b.id, site).run();
        return json({ ok: true });
      }
      if (p === "/rc/list") {
        const site = scope.replace(/^site:/, "");
        await ensure(env);
        const rows = (await env.DB.prepare("select ckey, email, name, phone, items, total, status, sent, sent_at, order_no, updated_at from carts where site = ? order by updated_at desc limit 300").bind(site).all()).results || [];
        const c = await siteContent(env, site).catch(() => null);
        return json({ on: recOn(c), mail: !!(env.RESEND_API_KEY && env.MAIL_FROM), rows: rows.map((r) => ({ ...r, items: JSON.parse(r.items) })) });
      }
      if (p === "/rc/send" && req.method === "POST") {
        const b = await req.json(), site = scope.replace(/^site:/, "");
        await ensure(env);
        const r = await env.DB.prepare("select * from carts where site = ? and ckey = ?").bind(site, String(b.key || "")).first();
        if (!r) return err(404, "That cart isn't here any more.");
        if (r.status === "recovered") return err(409, "That shopper has already ordered.");
        const c = await siteContent(env, site).catch(() => null);
        if (!c) return err(409, "Publish the site first.");
        try {
          await recSend(env, site, c, r, new URL(req.url).origin);
        } catch (e) {
          return err(502, String(e?.message || e));
        }
        await env.DB.prepare("update carts set sent = sent + 1, sent_at = ?, status = case when status = 'stop' then 'open' else status end where site = ? and ckey = ?").bind((/* @__PURE__ */ new Date()).toISOString(), site, r.ckey).run();
        return json({ ok: true });
      }
      if (p === "/rc/drop" && req.method === "POST") {
        const b = await req.json(), site = scope.replace(/^site:/, "");
        await env.DB.prepare("delete from carts where site = ? and ckey = ?").bind(site, String(b.key || "")).run();
        return json({ ok: true });
      }
      if (p === "/st/list") {
        const site = scope.replace(/^site:/, "");
        await ensure(env);
        const rows = (await env.DB.prepare("select item, qty, low, updated_at from stock where site = ? order by item limit 3000").bind(site).all()).results || [];
        const log = (await env.DB.prepare("select item, delta, qty, why, ref, at from stock_log where site = ? order by id desc limit 200").bind(site).all()).results || [];
        const c = await siteContent(env, site).catch(() => null);
        return json({ on: invOn(c), items: c ? stockItems(c) : [], rows, log });
      }
      if (p === "/st/set" && req.method === "POST") {
        const site = scope.replace(/^site:/, ""), b = await req.json(), now = (/* @__PURE__ */ new Date()).toISOString(), why = oneLine(String(b.why || "")).slice(0, 60);
        await ensure(env);
        const list = (Array.isArray(b.items) ? b.items : []).slice(0, 600);
        let n = 0;
        for (const it of list) {
          const item = String(it?.item || "").trim().slice(0, 200);
          if (!item) continue;
          if (it.off) {
            await env.DB.prepare("delete from stock where site = ? and item = ?").bind(site, item).run();
            await env.DB.prepare("insert into stock_log (site, item, delta, qty, why, ref, at) values (?, ?, 0, 0, 'No longer counted', '', ?)").bind(site, item, now).run();
            n++;
            continue;
          }
          const had = await env.DB.prepare("select qty, low from stock where site = ? and item = ?").bind(site, item).first();
          const int = (v) => Math.max(0, Math.min(1e6, Math.round(+v || 0)));
          const qty = it.add != null && isFinite(+it.add) ? int((+had?.qty || 0) + Math.round(+it.add)) : it.qty != null && isFinite(+it.qty) ? int(it.qty) : +had?.qty || 0, low = it.low != null && isFinite(+it.low) ? int(it.low) : +had?.low || 0;
          if (had && +had.qty === qty && +had.low === low) continue;
          await env.DB.prepare("insert into stock (site, item, qty, low, updated_at) values (?, ?, ?, ?, ?) on conflict (site, item) do update set qty = excluded.qty, low = excluded.low, updated_at = excluded.updated_at").bind(site, item, qty, low, now).run();
          if (!had || +had.qty !== qty) await env.DB.prepare("insert into stock_log (site, item, delta, qty, why, ref, at) values (?, ?, ?, ?, ?, ?, ?)").bind(site, item, qty - (+had?.qty || 0), qty, why || (had ? it.add != null ? +it.add >= 0 ? "Stock added" : "Stock taken off" : "Counted" : "Started counting"), String(email || "").slice(0, 40), now).run();
          n++;
        }
        return json({ ok: true, changed: n });
      }
      if ((p === "/e/track" || p === "/e/track/live") && req.method === "POST") {
        const b = await req.json(), site = scope.replace(/^site:/, "");
        const row = await env.DB.prepare("select data, status from enquiries where id = ? and site = ?").bind(b.id, site).first();
        if (!row) return err(404, "Not found.");
        const d = JSON.parse(row.data);
        if (!d.order_no) return err(400, "That isn't an order.");
        if (p === "/e/track/live") {
          const g = await shipLive(env, site, b.id, d, row.status, true);
          return json({ live: g.live ? { ...g.live, label: TRACK_STATES[g.live.st] || g.live.say } : null, why: g.why, status: g.status });
        }
        const c = COURIERS[String(b.courier)] ? String(b.courier) : "other", awb = String(b.awb || "").trim().slice(0, 40), url = String(b.url || "").trim().slice(0, 400);
        if (awb && !/^[A-Za-z0-9][A-Za-z0-9 _-]{3,39}$/.test(awb)) return err(400, "That doesn't look like a tracking number.");
        if (url && !publicUrl(url)) return err(400, "The tracking link must be a public https:// address.");
        delete d._trk;
        delete d._trk_bad;
        delete d._trk_why;
        if (!awb && !url) delete d._track;
        else d._track = JSON.stringify({ c, awb, url, name: oneLine(String(b.name || "")).slice(0, 60), at: (/* @__PURE__ */ new Date()).toISOString() });
        let status2 = row.status, said = "";
        if (b.ship && d._track && SHIP_OPEN.includes(status2)) status2 = "out";
        if (b.ship && d._track && !d._ship_mail) {
          const opt = await getSetting(env, scope, "ship").catch(() => null);
          if (!opt?.quiet) {
            said = await shippedMail(env, site, d).catch((e) => "Not emailed: " + String(e?.message || e).slice(0, 200));
            if (said) d._ship_mail = said;
          }
        }
        await env.DB.prepare("update enquiries set data = ?, status = ? where id = ? and site = ?").bind(JSON.stringify(d), status2, b.id, site).run();
        return json({ ok: true, status: status2, data: d, mail: said });
      }
      if ((p === "/e/status" || p === "/e/delete") && req.method === "POST") {
        const b = await req.json();
        const site = scope.replace(/^site:/, "");
        if (p === "/e/status") {
          if (!["new", "read", "replied", "archived", "accepted", "preparing", "ready", "out", "done", "cancelled"].includes(b.status)) return err(400, "Unknown status.");
          const row = await env.DB.prepare("select data, status from enquiries where id = ? and site = ?").bind(b.id, site).first();
          let nd = null;
          if (row && b.status === "cancelled" !== (row.status === "cancelled")) {
            try {
              const d = JSON.parse(row.data), tk = JSON.parse(String(d._stock || "[]"));
              if (Array.isArray(tk) && tk.length) {
                if (b.status === "cancelled" && !d._stock_back) {
                  await stockBack(env, site, tk, String(d.order_no || ""), "Order cancelled");
                  d._stock_back = "yes";
                  nd = JSON.stringify(d);
                } else if (b.status !== "cancelled" && d._stock_back) {
                  const now = (/* @__PURE__ */ new Date()).toISOString();
                  for (const [k, q] of tk) {
                    const r = await env.DB.prepare("update stock set qty = max(0, qty - ?), updated_at = ? where site = ? and item = ? returning qty").bind(q, now, site, k).first();
                    if (r) await env.DB.prepare("insert into stock_log (site, item, delta, qty, why, ref, at) values (?, ?, ?, ?, 'Order brought back', ?, ?)").bind(site, k, -q, +r.qty || 0, String(d.order_no || "").slice(0, 40), now).run();
                  }
                  delete d._stock_back;
                  nd = JSON.stringify(d);
                }
              }
            } catch {
            }
          }
          if (nd) await env.DB.prepare("update enquiries set status = ?, data = ? where id = ? and site = ?").bind(b.status, nd, b.id, site).run();
          else await env.DB.prepare("update enquiries set status = ? where id = ? and site = ?").bind(b.status, b.id, site).run();
          if (row && row.status !== b.status && ["ready", "out", "done", "cancelled"].includes(b.status)) {
            try {
              const d = JSON.parse(nd || row.data), sent = String(d._smail || "").split(",");
              if (d.order_no && !sent.includes(b.status)) {
                const said = await orderMail(env, site, b.status, d);
                if (said) {
                  d._smail = [...sent.filter(Boolean), b.status].join(",");
                  d._omail = said;
                  await env.DB.prepare("update enquiries set data = ? where id = ? and site = ?").bind(JSON.stringify(d), b.id, site).run();
                }
              }
            } catch {
            }
          }
        } else await env.DB.prepare("delete from enquiries where id = ? and site = ?").bind(b.id, site).run();
        return json({ ok: true });
      }
      return err(404, "Not found.");
    } catch (e) {
      return err(500, e?.message || "Something went wrong.");
    }
  }
};
export {
  SCHEMA,
  bizItems,
  cleanRich,
  codeLike,
  copiedBits,
  couponOffShop,
  db_worker_default as default,
  evtBill,
  loyOf,
  noBlocks,
  outlineOf,
  pagePics,
  pointsFor,
  posItems,
  restBill,
  shopBill
};
