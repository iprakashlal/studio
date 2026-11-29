// Whether search engines may list the page this address shows. The Studio app answers on several addresses: the Studio
// itself and its theme gallery stay out of search results (noindex); the DIY Studio page is public and may be listed.
// index.html sets the first guess before anything loads; this keeps it right as the page changes.

/** true: the page may be listed; false: "noindex, nofollow". */
export function setIndexable(ok: boolean) {
  if (typeof document === "undefined") return;
  let m = document.getElementById("robots-meta") as HTMLMetaElement | null;
  if (ok) { m?.remove(); return; }
  if (!m) { m = document.createElement("meta"); m.name = "robots"; m.id = "robots-meta"; document.head.appendChild(m); }
  m.content = "noindex, nofollow";
}

/** A _headers file for the Studio's own deploy: "noindex" sent with every page of the Studio's and the theme gallery's
 *  addresses (and its workers.dev address), never with the DIY Studio's. Hosts that don't read it just ignore it. */
export function studioHeaders(o: { studioHosts: string[]; galleryHost?: string; diyHost?: string }): string {
  const diy = (o.diyHost || "").toLowerCase(), hosts = [...new Set([...o.studioHosts, o.galleryHost || ""].map((h) => h.toLowerCase().replace(/^www\./, "")).filter((h) => h && h !== diy && /^[a-z0-9.-]+$/.test(h)))];
  const rules = [...hosts.flatMap((h) => [h, "www." + h]).map((h) => `https://${h}/*`), "https://:name.:sub.workers.dev/*"];
  return rules.map((r) => `${r}\n  X-Robots-Tag: noindex, nofollow`).join("\n") + "\n";
}
