// Visits to the "DIY Studio" page, counted by the Studio's own database the same way a published site's are (see
// assets/fx.js siteAnalytics): one view when the page opens, how long it was on screen and how far it was scrolled, and how
// far the visitor got (each step once per visit). No cookies, nothing stored on the device, nothing that names a visitor.
// A signed-in Studio owner, a browser that asks not to be tracked (Do Not Track / Global Privacy Control), robots and
// local test addresses aren't counted.
import type { DesignHost } from "./designapi";

export type DiyStep = "email" | "start" | "quick" | "preview" | "connect" | "sent";
let H: DesignHost | null = null, pv = "", shown = 0, since = 0, depth = 0, queue: { k: string; key: string }[] = [];
const done = new Set<string>();

const quiet = () => {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean; webdriver?: boolean };
  return !!n.webdriver || n.globalPrivacyControl === true || n.doNotTrack === "1" || /^(localhost|127\.|192\.168\.|\[::1\])/.test(location.hostname) || location.protocol === "file:";
};
const post = (path: string, o: unknown) => {
  if (!H) return; const url = H.api.replace(/\/+$/, "") + path, body = JSON.stringify(o);
  if (!(navigator.sendBeacon && navigator.sendBeacon(url, body))) fetch(url, { method: "POST", body, keepalive: true, mode: "cors" }).catch(() => {});
};
const flush = () => { if (H && queue.length) post("/a/ev", { diy: H.studio, pv, ev: queue.splice(0, 30) }); };
const look = () => { const now = Date.now(); if (since) shown += now - since; since = document.visibilityState === "visible" ? now : 0; };
const end = () => { look(); flush(); if (H) post("/a/end", { diy: H.studio, pv, sec: Math.round(shown / 1000), depth }); };

/** Counts a view of the DIY Studio page, or of one of its own pages (the tracking page "/design/track", the themes
 *  "/themes"): one view per page opened, so moving from one to another in the same visit counts each of them. */
let lastPath = "";
export function diyVisit(host: DesignHost, path = "/design") {
  if (quiet()) return;
  if (H && path === lastPath) return;
  const first = !H;
  if (!first) end();          // the page they leave: its time and depth
  H = host; pv = Math.random().toString(36).slice(2, 12); lastPath = path; shown = 0; depth = 0; done.clear();
  // Campaign tags can sit in the address (?utm_source=…) or after the page's own #/design?…
  const q = new URLSearchParams(location.search), hq = new URLSearchParams(location.hash.split("?")[1] || ""), w = innerWidth || 1200;
  const src = q.get("utm_source") || q.get("ref") || hq.get("utm_source") || hq.get("ref") || "";
  post("/a/hit", { diy: host.studio, pv, path, ref: first ? document.referrer || "" : "", host: location.hostname, dev: w < 768 ? "mobile" : w < 1100 ? "tablet" : "desktop", src });
  since = document.visibilityState === "visible" ? Date.now() : 0;
  if (!first) return;
  addEventListener("scroll", () => { const d = document.documentElement, h = Math.max(1, d.scrollHeight - innerHeight); depth = Math.max(depth, Math.min(100, Math.round((scrollY / h) * 100))); }, { passive: true });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") end(); else look(); });
  addEventListener("pagehide", end);
  setInterval(flush, 8000);
}
/** How far the visitor got: each step counts once per visit. */
export function diyStep(step: DiyStep) {
  if (!H || done.has(step)) return; done.add(step);
  queue.push({ k: "step", key: step }); if (step === "sent" || step === "preview") flush();
}
/** The type of website they chose (counted once per type per visit). */
export function diyKind(kind: string) {
  if (!H || !kind || done.has("kind:" + kind)) return; done.add("kind:" + kind);
  queue.push({ k: "kind", key: kind.slice(0, 40) });
}
