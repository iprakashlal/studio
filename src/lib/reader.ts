// The Picaffectz system's reader: it reads the owner's own material (their document, their present website, what they
// typed) and finds the words that belong in each part of a website: what the business is, what is said about each
// thing on offer, the questions it answers, its numbers, and a search title and description. No AI service: rules on
// this device. It only selects and trims what the owner wrote; it never invents a fact.

const BOILER = /cookies?\b|all rights reserved|privacy policy|terms (of|and|&)|subscribe|sign ?up|log ?in|add to (cart|bag)|©|click here|read more|learn more|skip to|javascript|loading|follow us|powered by|back to top|view (all|more)|copyright/i;
const CODE = /[{}<>]|var\(--|!important|https?:\/\/\S{40,}|^\W+$|\bfunction\s*\(/;
const STOP = new Set("a an and are as at be been but by can did do does for from had has have he her his i if in into is it its me my no not of on or our she so than that the their them then there these they this to up us was we were what when which who will with you your all also any each more most much other some such very just about over only own same too out off per via".split(" "));
const stem = (w: string) => (w.length > 5 ? w.replace(/(ing|ers?|ies|es|ed|s)$/, "") : w.length > 3 ? w.replace(/s$/, "") : w);
/** The words of a line that carry meaning (lower case, without endings). */
export const wordsOf = (s: string): string[] => (String(s || "").toLowerCase().match(/[a-z][a-z'&-]+/g) || []).map((w) => w.replace(/['&-]/g, "")).filter((w) => w.length > 2 && !STOP.has(w)).map(stem);

/** The readable sentences of a text, once each, in their order (no menus, buttons, code or small print). */
export function sentencesOf(text: string): string[] {
  const out: string[] = [], seen = new Set<string>();
  for (const raw of String(text || "").split(/\n+/)) {
    const l = raw.replace(/\s+/g, " ").trim();
    if (l.length < 28 || CODE.test(l)) continue;                       // a short line is a heading, a menu or a button
    for (const s of l.split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])/)) {
      const t = s.trim(); if (t.length < 28 || t.length > 320 || BOILER.test(t) || !/[a-z]{3,}\s+[a-z]{2,}/i.test(t)) continue;
      const key = t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); if (seen.has(key)) continue; seen.add(key);
      out.push(/[.!?]$/.test(t) ? t : t + ".");
    }
  }
  return out;
}
const FACTY = /₹|\$|€|£|\brs\.?\s?\d|\d{5,}|@|https?:|www\./i;

/** What the business says it is, in its own sentences (the best few, in the order they wrote them), or "". */
export function aboutFrom(sents: string[], name = "", max = 520): string {
  const n = name.trim().toLowerCase(), first = n.split(/\s+/)[0] || "";
  const scored = sents.map((s, i) => { const l = s.toLowerCase(); let v = 0;
    if (n && (l.includes(n) || (first.length > 3 && l.includes(first)))) v += 3;
    if (/\b(we|our|we're|we are|i am|i'm|my)\b/.test(l)) v += 2;
    if (/\b(is an?|are an?|speciali[sz]|founded|established|started|since (19|20)\d\d|helps?|offers?|provides?|serves?|based in|team of|years?|mission|believe|passion|family[- ]run|independent)\b/.test(l)) v += 2;
    if (s.includes("?") || FACTY.test(s)) v -= 3;
    if (s.length > 240) v -= 1;
    return { s, i, v }; }).filter((x) => x.v >= 3).sort((a, b) => b.v - a.v || a.i - b.i).slice(0, 4).sort((a, b) => a.i - b.i);
  let out = ""; for (const x of scored) { if (out && (out + " " + x.s).length > max) break; out = out ? out + " " + x.s : x.s; }
  return out;
}

/** What their own text says about one thing they offer (a service, a product, a dish): one or two sentences, or "". `used`: sentences already given to another. */
export function describe(topic: string, sents: string[], used?: Set<string>, max = 230): string {
  const want = [...new Set(wordsOf(topic))]; if (!want.length) return "";
  const need = want.length <= 2 ? want.length : Math.ceil(want.length * 0.6);
  const phrase = topic.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const hits = sents.map((s, i) => { if (used?.has(s) || s.includes("?")) return null; const has = new Set(wordsOf(s)), n = want.filter((w) => has.has(w)).length; if (n < need) return null;
    // the offering named as they name it counts for more than its words scattered in a sentence about something else
    const named = s.toLowerCase().replace(/[^a-z0-9]+/g, " ").includes(phrase);
    return { s, i, v: n / want.length + (named ? 1 : 0) + (s.length >= 50 && s.length <= 200 ? 0.5 : 0) - (FACTY.test(s) ? 0.3 : 0) }; }).filter(Boolean) as { s: string; i: number; v: number }[];
  if (!hits.length) return "";
  hits.sort((a, b) => b.v - a.v || a.i - b.i);
  const pick = [hits[0]]; const nxt = hits.find((h) => h !== hits[0] && Math.abs(h.i - hits[0].i) === 1); if (nxt && (hits[0].s + " " + nxt.s).length <= max) pick.push(nxt);
  pick.sort((a, b) => a.i - b.i); for (const p of pick) used?.add(p.s);
  return pick.map((p) => p.s).join(" ").slice(0, max + 60);
}

/** The questions their text answers: a line that ends with "?" and what follows it. */
export function faqFrom(text: string, max = 6): { q: string; a: string }[] {
  const L = String(text || "").split(/\n+/).map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean), out: { q: string; a: string }[] = [], seen = new Set<string>();
  const clean = (q: string) => q.replace(/^(q(uestion)?\s*\d*\s*[:.)-]|\d+\s*[.)])\s*/i, "").trim(), ans = (a: string) => a.replace(/^(a(ns(wer)?)?\s*[:.)-])\s*/i, "").trim();
  for (let i = 0; i < L.length && out.length < max; i++) {
    const m = /^(.{8,150}\?)\s+(.{15,})$/.exec(L[i]);                   // the question and its answer on one line
    let q = "", a = "";
    if (/\?$/.test(L[i]) && L[i].length >= 10 && L[i].length <= 150) { q = clean(L[i]); const nx = L[i + 1] || ""; if (nx.length >= 15 && !/\?$/.test(nx) && !CODE.test(nx)) { a = ans(nx); i++; } }
    else if (m && !CODE.test(L[i])) { q = clean(m[1]); a = ans(m[2]); }
    if (!q || !a || BOILER.test(q) || seen.has(q.toLowerCase())) continue;
    seen.add(q.toLowerCase()); out.push({ q, a: a.slice(0, 420) });
  }
  return out;
}

const STAT_WORD = "years?|clients?|customers?|projects?|cities|countries|members?|events?|orders?|products?|awards?|stores?|outlets?|locations?|guests?|students?|patients?|reviews?|families|homes|brands?|partners?|employees|people|deliveries|weddings|dishes|speakers?|sessions?|workshops?|attendees|downloads|users";
/** The numbers they state about themselves ("500+ clients", "12 years of experience"), as they wrote them. */
export function statsFrom(text: string, max = 4): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [], seen = new Set<string>();
  const re = new RegExp(`(?:^|[\\s(])((?:over |more than )?\\d[\\d,.]*\\s?(?:\\+|k\\+?|lakh\\+?|million\\+?|%)?)\\s+((?:[a-z-]+\\s){0,2}(?:${STAT_WORD})(?:\\s(?:of|in)\\s[a-z]+(?:\\s[a-z]+)?)?)`, "gi");
  for (const m of String(text || "").matchAll(re)) {
    const raw = m[1].trim(), num = raw.replace(/^(over|more than)\s+/i, ""), label = m[2].replace(/\s+/g, " ").trim();
    if (/^(19|20)\d\d$/.test(num) || /^0/.test(num)) continue;       // a year, not a count
    const value = /^(over|more than)/i.test(raw) && !/\+/.test(num) ? num + "+" : num.replace(/\s+/g, "");
    const key = label.toLowerCase().split(" ").pop()!; if (seen.has(key)) continue; seen.add(key);
    out.push({ value, label: label.charAt(0).toUpperCase() + label.slice(1) }); if (out.length >= max) break;
  }
  return out;
}

/** A text cut to a length at the end of a sentence, else of a word (never in the middle of one). */
export function clip(s: string, max: number): string {
  const t = String(s || "").replace(/\s+/g, " ").trim(); if (t.length <= max) return t;
  const cut = t.slice(0, max + 1), end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  if (end >= max * 0.55) return cut.slice(0, end + 1);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:–—-]+$/, "").replace(/\s(and|or|the|a|an|of|in|for|with|to)$/i, "");
}
/** The search listing: a title of at most 60 characters and a description of at most 158, from what the site is about. */
export function seoOf(o: { name: string; line?: string; city?: string; about?: string; items?: string[] }): { title: string; description: string } {
  const name = (o.name || "").trim(), city = (o.city || "").trim(), line = (o.line || "").replace(/[.\s]+$/, "").trim();
  let title = name;
  for (const t of [line && `${name} · ${line}${city && !line.toLowerCase().includes(city.toLowerCase()) ? ", " + city : ""}`, line && `${name} · ${line}`, city && `${name} · ${city}`]) if (t && t.length <= 60) { title = t; break; }
  if (title === name && line && name.length < 44) title = `${name} · ${clip(line, 57 - name.length)}`;
  const dot = (x: string) => (/[.!?]$/.test(x) ? x : x + ".");
  let d = clip((o.about || "").trim() || line, 158); d = d ? dot(d) : "";
  const items = (o.items || []).map((x) => x.trim()).filter(Boolean).slice(0, 3);
  if (d.length < 110 && items.length) { const add = ` ${items.length > 1 ? items.slice(0, -1).join(", ") + " and " + items[items.length - 1] : items[0]}${name ? " from " + name : ""}.`; if ((d + add).length <= 158) d = (d + add).trim(); }
  if (d.length < 130 && city && !d.toLowerCase().includes(city.toLowerCase())) { const add = ` Based in ${city}.`; if ((d + add).length <= 158) d += add; }
  return { title, description: d.trim() };
}
