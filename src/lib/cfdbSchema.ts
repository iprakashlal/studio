// D1 tables for the Site Studio database on Cloudflare. This is the one place they are defined: the Studio runs the whole list when it
// sets a database up, and the Worker runs it again when it starts (every statement is "if not exists", so repeating is harmless).
export const CFDB_TABLES: string[] = [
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
  "create table if not exists db_expiry (grp text not null, col text not null, site text not null default '', rid integer not null, exp text not null, sid text not null, primary key (grp, col, site, rid))",
];
export const CFDB_SCHEMA = CFDB_TABLES.join(";\n") + ";";
/** Changes to a table that already exists. Each is made once: the Worker first asks `probe`; only if that fails does it run `steps`
 *  (together, all or nothing). Until one is in place the Worker keeps working the way it did before it.
 *  - enquiries.ref: an order's or registration's number, read out of the saved JSON by the database itself (a generated column, so no
 *    row is rewritten and nothing that saves an enquiry changes), with an index, so one is found directly instead of by searching the text. */
export const CFDB_UPGRADES: { name: string; probe: string; steps: string[] }[] = [
  // hits: the page view's own id (pv), how long it was looked at (dur, seconds) and how far down it was read (depth, %).
  { name: "hits.engaged", probe: "select pv, dur, depth from hits limit 1", steps: [
    "alter table hits add column pv text not null default ''",
    "alter table hits add column dur integer not null default 0",
    "alter table hits add column depth integer not null default 0",
    "create index if not exists hits_pv on hits (site, pv)",
  ] },
  // members.name: the person's name, shown before their email in Role Management.
  { name: "photo_cache", probe: "select k from photo_cache limit 1", steps: ["create table if not exists photo_cache (k text primary key, v text not null, at integer not null)"] },
  { name: "members.name", probe: "select name from members limit 1", steps: ["alter table members add column name text not null default ''"] },
  { name: "enquiries.ref", probe: "select ref from enquiries limit 1", steps: [
    "alter table enquiries add column ref text generated always as (case when json_valid(data) then coalesce(nullif(json_extract(data, '$.order_no'), ''), nullif(json_extract(data, '$.reg_no'), ''), '') else '' end) virtual",
    "create index if not exists enquiries_ref on enquiries (site, ref)",
  ] },
];
export const CFDB_VERSION = 214;
/** The database Worker's name on Cloudflare. */
export const CFDB_WORKER_NAME = "picaffectz-db";

/** A site's own database: its D1 name on Cloudflare and its binding on the database Worker. */
export const SITE_DB_PREFIX = "pcz-site-";
export const siteDbName = (site: string) => SITE_DB_PREFIX + site;
export const siteDbBinding = (site: string) => "SITE_" + site.replace(/-/g, "_");
/** The tables whose rows belong to one site, kept in its own database when it has one. (Sign-in, people, connections and
 *  the Studio's own records always stay in the main database.) Each with the column naming the site. */
export const SITE_TABLES: Record<string, "site" | "scope"> = { files: "scope", chunks: "scope", enquiries: "site", stock: "site", stock_log: "site", carts: "site", reviews: "site", customers: "site", points: "site", profiles: "site", hits: "site", events: "site", payments: "site", client_docs: "site", client_notes: "site" };

/** Site media in Cloudflare R2. An account that has a bucket by this name gets it connected to its database Worker
 *  (as MEDIA) the next time the Studio updates that Worker; from then on that account's sites keep their pictures,
 *  videos, PDFs and fonts in the bucket instead of the database. Accounts without the bucket work as before. */
export const MEDIA_BUCKET = "site-media", MEDIA_BINDING = "MEDIA";
/** A site's media file: under assets/ (not its data files), by its kind. Everything else stays in the database:
 *  content, settings, and the private files shared in a client area. */
export const isSiteMedia = (scope: string, path: string) => /^site:[a-z0-9][a-z0-9-]*$/.test(scope) && /^assets\/(?!data\/)/.test(path) && /\.(png|jpe?g|webp|gif|avif|svg|ico|bmp|mp4|webm|mov|m4v|ogv|mp3|wav|ogg|m4a|pdf|woff2?|ttf|otf)$/i.test(path);
/** Where a site's media file sits in the bucket. */
export const mediaKey = (scope: string, path: string) => "sites/" + scope.slice(5) + "/" + path;
