// "DIY Studio" talks only to the Studio's own database on Cloudflare (worker/db-worker.ts): the request is
// saved there and emailed to the owners, the text is written there (or on this device), and the Studio's look for
// signed-out visitors comes from it. Without that database the page still works, but a request can't be sent from it.
import { cfCall } from "./cfdb";
import { loadHostConfig } from "./studiohost";
import type { Copy } from "./designs";

export type DesignHost = { api: string; studio: string };
/** A site's own admin page signed in to a site kept on a Studio's Cloudflare database: pictures are drawn through that
 *  database with the Studio's settings (worker /ai/draw), as the Studio's own editor draws them. Set by the site admin page. */
let siteDb: { api: string; site: string } | null = null;
export const setSiteDrawDb = (x: { api: string; site: string } | null) => { siteDb = x; };
export const siteDrawDb = () => siteDb;
export async function designHost(): Promise<DesignHost | null> {
  const hc = await loadHostConfig().catch(() => null);
  return hc && hc.kind === "cloudflare" ? { api: hc.api, studio: hc.studio } : null;
}

export type SubmitBody = { /** The saved progress this request comes from (it then moves out of Design previews). */ draft?: string; /** The pass earned by confirming the email with its code (or given instead when the database can't send mail). */ otp?: string; skip?: string; kind: string; name: string; person: string; phone: string; email: string; note: string; answers: Record<string, string>; copy?: Copy | null; logo?: string; pdf?: { name: string; b64: string }; /** Pictures chosen for the picture questions, by question. */ pics?: Record<string, string[]> };
/** Sends the request. Gives back its DIY number (DIY_0001) and the key that opens its tracking page. */
/** `member`: sent from inside the Studio by a signed-in member, whose sign-in stands in for the emailed code. */
export const submitQuery = (h: DesignHost, b: SubmitBody, member = false) => cfCall<{ ok: true; num?: number; code?: string; k?: string }>(h.api, "/dq/" + encodeURIComponent(h.studio), { method: "POST", auth: member, body: JSON.stringify(b) });

/** DIY tracking: "DIY_0001" from a number. */
export const diyCode = (n: number | string) => "DIY_" + String(n).replace(/\D/g, "").padStart(4, "0");
/** What the customer's tracking page shows (worker diyTrack). */
export type Track = {
  /** Every website sent with the same email (when there is more than one), each with the key that opens it. */
  orders?: { num: number; code: string; name: string; kind: string; at: string; k: string }[];
  code: string; num: number; name: string; kind: string; at: string; k: string; studio: string;
  confirmed: string | null; deployed: string | null; approved: string | null;
  /** The website's address, once it's online. */ url: string | null;
  /** What each plan costs for this website (rupees), and the ways to pay that are set up (while there's a plan to pay for). */
  prices: { self: number; studio: number }; gws: string[];
  /** The Studio has coupon codes, so the pay step offers a box for one. */ coupons?: boolean;
  /** The add-on packages for the admin page (price in rupees, added to the plan's; themes: 1 the current one, 0 all), the one
   *  paid for, and (a paid self-edit website, built by this page) the Studio's package settings for this website type. */
  /** The Studio's "Powered by" badge (Project defaults → Studio → Badge), for the websites this page builds. */ badge?: any;
  pkgs?: { id: "basic" | "pro" | "ultimate"; price: number; themes: number }[]; pkg?: "basic" | "pro" | "ultimate" | null; pkgDef?: any;
  /** The plan paid for, and the payment. */ plan: "self" | "studio" | null; paid: { at: string; amount: number; gw: string; /** The coupon used for the first payment. */ coupon?: { code: string; pct: number; full: number } } | null;
  /** Paid: each purchase (for Purchase details and the bill), the bill's look, and who it's billed to. */
  purchases?: { what: string; amount: number; at: string; how: string }[]; invoice?: import("./invoicecfg").InvoiceCfg | null; billTo?: { name: string; email: string };
  /** Editing it themselves: their admin page, and their own domain once it's connected. */ admin?: string; domain?: string;
  /** "We edit it": the project's preview link (its key, while it's on), the change requests and replies, and how many requests are left. */
  preview?: string | null; notes?: { id?: number; who: "customer" | "studio"; body: string; at: string; files?: DiyFile[] }[]; left?: number;
  /** All change requests (3, plus any bought), and the offer of more once they're used. */ max?: number; more?: { price: number; requests: number };
  design?: { answers: Record<string, string>; copy: Copy; logo?: string; pics?: Record<string, string[]> };
  /** What the customer chose before paying, and (self edit) how far putting it online by itself has got. */
  choice?: "self" | "studio" | null; auto?: { state: string; pct: number; step: string; err: string } | null;
  /** What the customer sent for the website once it was confirmed (their notes, as text marks, and their files). */
  brief?: DiyBrief | null;
  /** When they chose, when a self edit switched to Assist, and (self edit, paid) what switching costs. */
  choiceAt?: string | null; upgradedAt?: string | null; upgrade?: number;
  /** Declined (the project was deleted), and payment received by the Studio (Proceed instead of paying). */ declined?: string | null; /** Declined, with another website sent with the same email that still exists: the one "Track another website" opens. */ next?: { num: number; code: string; k: string } | null; waived?: boolean; /** The package the Studio chose with Payment received. */ waivedPkg?: "basic" | "pro" | "ultimate";
  /** Assist: when the customer submitted it for release (after it was approved and paid). */ released?: string | null;
};
/** A document a customer sent: the details sheet or another document; kept until `exp`, then deleted (`gone`). */
export type DiyFile = { name: string; size: number; type: string; kind?: "sheet" | "other"; exp?: string; gone?: boolean };
export type DiyBrief = { at: string; body: string; files: DiyFile[] };
/** The customer sends their content: notes (text marks) and files (base64), or keep: the files sent before stay. */
export const diyBriefSend = (h: DesignHost, b: { num: number; k: string; body: string; files?: { name: string; type: string; data: string; kind: "sheet" | "other" }[] }) => cfCall<{ ok: true; brief: DiyBrief }>(h.api, "/dqb/" + encodeURIComponent(h.studio), { method: "POST", auth: false, body: JSON.stringify(b) });
/** Self edit, put online by itself: the steps the tracking page drives (see the database's /dqa). */
export const diyAutoCall = <T = any>(h: DesignHost, b: Record<string, unknown>) => cfCall<T>(h.api, "/dqa/" + encodeURIComponent(h.studio), { method: "POST", auth: false, body: JSON.stringify(b) });
/** The customer's choice before it's built ("we edit it" is paid once it's approved). */
export const diyChoose = (h: DesignHost, b: { num: number; k: string; choice?: "self" | "studio"; op?: "release" }) => cfCall<{ ok: true }>(h.api, "/dqc/" + encodeURIComponent(h.studio), { method: "POST", auth: false, body: JSON.stringify(b) });
/** Opens a submission's tracking: its number with the email it was sent with, or with the key from the emailed link. */
export const openTrack = (h: DesignHost, q: { num: number | string; email?: string; k?: string }) => cfCall<Track>(h.api, "/dqt/" + encodeURIComponent(h.studio), { method: "POST", auth: false, body: JSON.stringify(q) });

export type Query = { id: number; name: string; kind: string; person: string; phone: string; email: string; note: string; answers: Record<string, string>; copy: Copy; status: "new" | "read" | "done"; mail: string; /** Its DIY number (DIY_0001). */ num?: number; pdf_name: string; has_logo: boolean; has_pics?: boolean; created_at: string };
const sc = (h: DesignHost) => "scope=" + encodeURIComponent("studio:" + h.studio);
export const listQueries = (h: DesignHost) => cfCall<Query[]>(h.api, `/dq/list?${sc(h)}`);
export const queryFiles = (h: DesignHost, id: number) => cfCall<{ logo: string; pdf_name: string; pdf: string; pics?: Record<string, string[]> }>(h.api, `/dq/get?${sc(h)}&id=${id}`);
export const setQueryStatus = (h: DesignHost, id: number, status: string) => cfCall(h.api, `/dq/status?${sc(h)}`, { method: "POST", body: JSON.stringify({ id, status }) });
/** "Make it a project": the submission is confirmed on the customer's tracking page and leaves the list. */
export const linkQuery = (h: DesignHost, id: number, project: string) => cfCall<{ ok: true; num: number; code: string }>(h.api, `/dq/link?${sc(h)}`, { method: "POST", body: JSON.stringify({ id, project }) });
export const deleteQuery = (h: DesignHost, id: number) => cfCall(h.api, `/dq/delete?${sc(h)}`, { method: "POST", body: JSON.stringify({ id }) });

/** The Studio's name, logo and colours, as kept in its database (for people who aren't signed in). */
export type PublicBrand = { name: string; logo: string; v: number; tint: string; mode: "light" | "dark"; anim: string; layout: string; design: import("./designs").DesignSettings & { on: boolean } };
export async function publicBrand(h: DesignHost): Promise<PublicBrand | null> {
  try { return await cfCall<PublicBrand>(h.api, "/sb/" + encodeURIComponent(h.studio), { auth: false }); } catch { return null; }
}

/** A public web page, read by the Studio's database: its name, description and plain text. */
export type PageRead = { title?: string; site?: string; description?: string; text?: string; /** Its pictures, with what the page says about each. */ pics?: { url: string; alt?: string; near?: string; kind?: string; w?: number }[]; error?: string };
export async function readPage(h: DesignHost, url: string): Promise<PageRead> {
  try { return await cfCall<PageRead>(h.api, "/dq/read/" + encodeURIComponent(h.studio), { method: "POST", auth: false, body: JSON.stringify({ url }) }); } catch (e: any) { return { error: e?.message || "Couldn't read that page." }; }
}

/** What the Studio's AI picks out of a document or page's text (name, what they do, items, contact details), or nothing when the Picaffectz system is the engine: then the rules in this device read it. */
export type Understood = { engine?: string; fields?: Record<string, any> };
export async function understandText(h: DesignHost, kind: string, text: string): Promise<Understood> {
  try { return await cfCall<Understood>(h.api, "/dq/understand/" + encodeURIComponent(h.studio), { method: "POST", auth: false, body: JSON.stringify({ kind, text: text.slice(0, 9000) }) }); } catch { return {}; }
}

/** Confirm the visitor's email: a code is sent to it, and the right code earns a pass that the request must carry. */
export const otpSend = (h: DesignHost, email: string) => cfCall<{ ok: boolean; skip?: string }>(h.api, "/dq/otp/send/" + encodeURIComponent(h.studio), { auth: false, method: "POST", body: JSON.stringify({ email }) });
export const otpCheck = (h: DesignHost, email: string, code: string) => cfCall<{ ok: boolean; token: string }>(h.api, "/dq/otp/check/" + encodeURIComponent(h.studio), { auth: false, method: "POST", body: JSON.stringify({ email, code }) });

/** The pass a visitor earns by confirming their email (kept for this tab). */
export type Pass = { email: string; otp?: string; skip?: string };
const PASS = "site-studio:design-pass";
export const passLive = (p: Pass | null): p is Pass => { const t = p?.otp || p?.skip || ""; return !!p && +t.split(".")[0] > Date.now() + 60_000; };
export const readPass = (): Pass | null => { try { const p = JSON.parse(sessionStorage.getItem(PASS) || "null"); return p && typeof p.email === "string" && passLive(p) ? { email: p.email, ...(p.otp ? { otp: String(p.otp) } : {}), ...(p.skip ? { skip: String(p.skip) } : {}) } : null; } catch { return null; } };
export const writePass = (p: Pass | null) => { try { if (p) sessionStorage.setItem(PASS, JSON.stringify(p)); else sessionStorage.removeItem(PASS); } catch { /* private mode */ } };

/** Progress kept in the Studio's database while someone designs (after their email is confirmed): it shows in Projects → Design previews. */
export type DraftBody = { id: string; name: string; kind: string; themeId: string; themeName: string; summary: string; answers: Record<string, string>; copy?: Copy | null; logo?: string };
export const saveDraft = (h: DesignHost, pass: Pass, b: DraftBody) => cfCall(h.api, "/dq/draft/" + encodeURIComponent(h.studio), { method: "POST", auth: false, body: JSON.stringify({ ...(pass.otp ? { otp: pass.otp } : { skip: pass.skip }), email: pass.email, ...b }) });
export type Draft = { id: string; email: string; name: string; kind: string; themeId: string; themeName: string; summary: string; answers: Record<string, string>; copy: Copy; logo?: string; createdAt: string; updatedAt: string };
export const listDrafts = (h: DesignHost) => cfCall<Draft[]>(h.api, `/dq/drafts?${sc(h)}`);
export const deleteDraft = (h: DesignHost, id: string) => cfCall(h.api, `/dq/draft-delete?${sc(h)}`, { method: "POST", body: JSON.stringify({ id }) });

/** A picture drawn by the Studio's own AI engine (only when the owner chose it, and the engine can draw): its image as base64, or null to use the free generator instead. */
/** image: the picture; error: why the Studio's engine could not draw it; neither: this engine cannot draw at all (the free generator may be used). */
export async function engineImage(h: DesignHost, prompt: string): Promise<{ image?: string; error?: string }> {
  try { const r = await cfCall<{ engine?: string; image?: string; error?: string }>(h.api, "/dq/image/" + encodeURIComponent(h.studio), { method: "POST", auth: false, body: JSON.stringify({ prompt: prompt.slice(0, 400) }) }); return r.image ? { image: r.image } : r.error && r.engine !== "system" ? { error: r.error } : {}; } catch (e: any) { return { error: String(e?.message || "The Studio's AI didn't answer.") }; }
}

/** A photo found on Unsplash: where to load it, who took it (shown with it, as Unsplash asks), and the address Unsplash wants called when it is used. */
export type StockPhoto = { url: string; thumb: string; by: string; link: string; page: string; dl: string };
/** Photos for a few words from Unsplash, through the Studio's database (which holds the owner's access key). */
export async function stockPhotos(h: DesignHost, words: string, n: number): Promise<{ photos?: StockPhoto[]; error?: string }> {
  try { const r = await cfCall<{ photos?: StockPhoto[]; error?: string }>(h.api, "/dq/image/" + encodeURIComponent(h.studio), { method: "POST", auth: false, body: JSON.stringify({ words: words.slice(0, 120), n }) }); return r.photos?.length ? { photos: r.photos } : { error: r.error === "busy" ? "Too many picture searches just now. Please try again in a little while." : r.error || "Unsplash isn't switched on for this Studio." }; }
  catch (e: any) { return { error: String(e?.message || "The Studio didn't answer.") }; }
}
/** Tells Unsplash (through the Studio's database) that one of its photos was used. Never stops anything. */
export const stockPhotoUsed = (h: DesignHost, dl: string) => { if (dl) cfCall(h.api, "/dq/photo-used/" + encodeURIComponent(h.studio), { method: "POST", auth: false, body: JSON.stringify({ dl }) }).catch(() => {}); };

/** The customer pays for the plan they chose: starts the payment (what it costs is worked out by the database). */
export const diyPayStart = (h: DesignHost, b: { num: number; k: string; plan: "self" | "studio" | "upgrade" | "more"; gw: string; back: string; pkg?: string; /** A coupon code, for the first payment. */ coupon?: string }) =>
  cfCall<{ ref: string; amount: number; currency: string; name: string; key?: string; order_id?: string; session?: string; mode?: string; go?: string; /** A 100% coupon: nothing to pay, the plan is on. */ done?: boolean }>(h.api, "/dqp/" + encodeURIComponent(h.studio), { method: "POST", auth: false, body: JSON.stringify(b) });
/** Checks a coupon code for the plan and package chosen: what the total is, what comes off and what is left (all in rupees, worked out by the database). */
export const diyCouponCheck = (h: DesignHost, b: { num: number; k: string; code: string; plan: "self" | "studio"; pkg?: string }) =>
  cfCall<{ ok: true; code: string; pct: number; full: number; off: number; pay: number }>(h.api, "/dqp/" + encodeURIComponent(h.studio) + "/coupon", { method: "POST", auth: false, body: JSON.stringify(b) });
/** Back from paying: the database asks the gateway (or checks Razorpay's signature) and turns the plan on. */
export const diyPayDone = (h: DesignHost, b: { num: number; k: string; ref: string; rz_payment?: string; rz_sig?: string }) =>
  cfCall<{ ok: true; plan?: string; again?: boolean }>(h.api, "/dqp/" + encodeURIComponent(h.studio) + "/done", { method: "POST", auth: false, body: JSON.stringify(b) });

/** DIY settings (the Studio's side of a project made from a submission). */
export type DiyState = { /** Opening DIY settings: whether the customer's Your domain works, or why not. */ domainCheck?: { ok: boolean; msg: string }; code: string; num: number; email: string; name: string; kind: string; at: string; /** Who sent it: their name, phone and city. */ person?: string; phone?: string; city?: string; prices: { self: number; studio: number };
  data: { project?: string; confirmedAt?: string; deployedAt?: string; approvedAt?: string; url?: string; admin?: string; site?: string; plan?: "self" | "studio"; paidAt?: string; paid?: { coupon?: { code: string; pct: number; off: number; full: number }; amount: number; gw: string; ref: string; pid?: string }; origin?: string; domain?: any };
  notes: { id: number; who: string; body: string; at: string; files?: DiyFile[] }[] };
/** Where the website is (sent with Approved, and after each publish to Cloudflare). */
export type DiySite = { site?: string; service?: string; account?: string; url?: string; admin?: string };
/** Client details: which DIY submissions have sent their content, and one of their files. */
export const diyBriefs = (h: DesignHost) => cfCall<{ num: number; at: string; files: number; requests: number; /** A request waiting for the Studio. */ pending: boolean }[]>(h.api, `/dq/briefs?${sc(h)}`);
export const diyBriefFile = (h: DesignHost, num: number, i: number, note?: number) => cfCall<{ name: string; type: string; data: string }>(h.api, `/dq/bfile?${sc(h)}&num=${num}&i=${i}${note ? `&n=${note}` : ""}`);
/** Payment received (a special customer: their page shows Proceed), and declined (the project was deleted). on: false undoes it. */
export const diyWaive = (h: DesignHost, num: number, on = true, pkg?: "basic" | "pro" | "ultimate") => cfCall<{ ok: true }>(h.api, `/dq/waive?${sc(h)}`, { method: "POST", body: JSON.stringify({ num, on, ...(pkg ? { pkg } : {}) }) });
export const diyDecline = (h: DesignHost, num: number, on = true) => cfCall<{ ok: true }>(h.api, `/dq/decline?${sc(h)}`, { method: "POST", body: JSON.stringify({ num, on }) });
/** Marks a DIY submission paid from the Studio (no online payment): its plan starts as if the customer had paid. */
export const diyMarkPaid = (h: DesignHost, num: number, plan: "self" | "studio", pkg?: "basic" | "pro" | "ultimate") => cfCall<{ ok: true; plan: string }>(h.api, `/dq/markpaid?${sc(h)}`, { method: "POST", body: JSON.stringify({ num, plan, ...(pkg ? { pkg } : {}) }) });
export const diyGet = (h: DesignHost, num: number) => cfCall<DiyState>(h.api, `/dq/track?${sc(h)}&num=${num}`);
export const diySync = (h: DesignHost, num: number, where: DiySite) => cfCall<DiyState>(h.api, `/dq/sync?${sc(h)}`, { method: "POST", body: JSON.stringify({ num, ...where }) });
export const diyApprove = (h: DesignHost, num: number, on: boolean, where: DiySite) => cfCall<DiyState>(h.api, `/dq/approve?${sc(h)}`, { method: "POST", body: JSON.stringify({ num, on, tell: false, origin: location.origin, ...where }) });
/** The customer asks for a change (at most DIY_NOTES_MAX). */
export const diyNoteSend = (h: DesignHost, b: { num: number; k: string; body: string; files?: { name: string; type: string; data: string }[] }) => cfCall<{ ok: true; left: number }>(h.api, "/dqn/" + encodeURIComponent(h.studio), { method: "POST", auth: false, body: JSON.stringify(b) });
/** The Studio replies to the customer's change requests. */
export const diyReply = (h: DesignHost, num: number, body: string) => cfCall<{ ok: true; notes: DiyState["notes"] }>(h.api, `/dq/note?${sc(h)}`, { method: "POST", body: JSON.stringify({ num, body }) });
