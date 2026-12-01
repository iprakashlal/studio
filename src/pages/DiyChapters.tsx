// DIY Studio "chapter map": the questions grouped into six short chapters (brand, style, how to reach you, the story,
// a showcase and the final touches), with a map above the chat, a title where each chapter starts, a small "chapter complete" card with a
// badge when one is done, and time left instead of questions left. Chapters are worked out from the questions that are
// actually asked (so a question the owner hid, an answer that skips others, or a file that filled them in all count),
// and a chapter with nothing to ask is left out. Settings → DIY Studio → Look → "Chapter map" turns it off.
import type { Answers, Step } from "../lib/designer";
import { STEPS } from "../lib/designer";

type Ch = { key: string; name: (kind: string) => string; badge: string; prize: string; icon: string };
const by = (m: Record<string, string>, d: string) => (k: string) => m[k] || d;
/** Six short chapters, in the order the questions come in (the basics first, then the type's own questions). */
export const CHAPTERS: Ch[] = [
  { key: "brand", name: () => "Your brand", icon: "🏷️", badge: "Name set", prize: "Your name is on your website." },
  { key: "style", name: () => "Your style", icon: "🎨", badge: "Style set", prize: "Your colour, logo and look are in place." },
  { key: "reach", name: () => "How to reach you", icon: "📞", badge: "Reachable", prize: "Customers can find and contact you." },
  { key: "story", name: by({ business: "Your company", store: "Your store", restaurant: "Your place", portfolio: "About you", events: "The event" }, "Your story"), icon: "📖", badge: "Story told", prize: "Visitors now know who you are." },
  { key: "show", name: by({ business: "Services & work", store: "Your products", restaurant: "Menu & photos", portfolio: "Your work", events: "Programme & tickets" }, "Showcase"), icon: "⭐", badge: "Showcase ready", prize: "Your best is on show." },
  { key: "finish", name: by({ business: "Bookings & enquiries", store: "Orders & delivery", restaurant: "Bookings & orders", portfolio: "Contact form", events: "Final touches" }, "Final touches"), icon: "🚀", badge: "Ready to preview", prize: "All done: your website is ready to see." },
];
const MAP: Record<string, number> = {};
const put = (n: number, ids: string) => ids.split(" ").forEach((id) => { MAP[id] = n; });
put(0, "kind how doc name tagline"); put(1, "colour logo style genre btype etype"); put(2, "email phone wabtn city social domain");
put(3, "ptype about foodtype founded teamsize story mission bimage banner photo intro years openwork cost serves edate etime evenue eabout");
put(4, "items cats currency stats work clients team quotes certs projects offer exp edu specials menuhow menu photos elineup eschedule etickets ereg ehigh outlets reviews");
/** Which chapter a question belongs to (anything not listed is in the last one: bookings, orders, enquiries …). */
export const chapterOf = (s: Step) => MAP[s.id] ?? 5;
const live = (a: Answers) => STEPS.filter((s) => (s.when ? s.when(a) : true));
/** Roughly how long a question takes to answer, in seconds. */
const secs = (s: Step) => (s.type === "choice" ? 6 : s.type === "many" ? 10 : s.type === "file" ? 20 : s.type === "long" ? 30 : 14);

export type ChapterState = { i: number; ch: Ch; steps: Step[]; done: number; total: number; complete: boolean };
/** The chapters that have something to ask, with how far each has got. */
export function chapterStates(a: Answers): ChapterState[] {
  const ls = live(a);
  return CHAPTERS.map((ch, i) => { const steps = ls.filter((s) => chapterOf(s) === i), done = steps.filter((s) => s.id in a).length; return { i, ch, steps, done, total: steps.length, complete: steps.length > 0 && done === steps.length }; })
    .filter((c) => c.total > 0);
}
/** About how many minutes are left. */
export const minutesLeft = (a: Answers) => Math.max(1, Math.round(live(a).filter((s) => !(s.id in a)).reduce((t, s) => t + secs(s), 0) / 60));

/** The map above the chat: each chapter a stop on a line; done ones ticked, the current one lit, later ones locked. */
export function ChapterMap({ a, cur, finished }: { a: Answers; cur: Step | null; finished: boolean }) {
  const cs = chapterStates(a), kind = a.kind || "", now = finished ? -1 : cur ? cs.findIndex((c) => c.i === chapterOf(cur)) : -1;
  const doneW = cs.length > 1 ? (Math.max(0, finished ? cs.length - 1 : now) / (cs.length - 1)) * 100 : 0;
  return (
    <nav className="diy-chap" aria-label="Chapters">
      <div className="diy-chap-line" aria-hidden style={{ left: `calc(8px + ${50 / cs.length}%)`, right: `calc(8px + ${50 / cs.length}%)` }}><i style={{ width: `${doneW}%` }} /></div>
      <ol>
        {cs.map((c, k) => {
          const st = finished || c.complete ? "done" : k === now ? "now" : k > now ? "locked" : "open";
          return (
            <li key={c.ch.key} data-s={st} aria-current={st === "now" ? "step" : undefined}>
              <span className="dot">{st === "done" ? "✓" : st === "now" ? `${c.done}/${c.total}` : st === "locked" ? "🔒" : c.ch.icon}</span>
              <span className="nm">{c.ch.name(kind)}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
/** "Chapter 3 of 5 · Your story · about 3 min left" for the header. */
export function chapterLine(a: Answers, cur: Step | null, finished: boolean): string {
  const cs = chapterStates(a); if (finished || !cur) return "All chapters done";
  const k = cs.findIndex((c) => c.i === chapterOf(cur)); if (k < 0) return "";
  return `Chapter ${k + 1} of ${cs.length} · ${cs[k].ch.name(a.kind || "")} · about ${minutesLeft(a)} min left`;
}
/** Between two answers of different chapters: a "chapter complete" card (with the next one teased) or just the new title. */
export function ChapterBreak({ a, from, to }: { a: Answers; from: number | null; to: number }) {
  const cs = chapterStates(a), kind = a.kind || "", prev = from == null ? null : cs.find((c) => c.i === from), next = cs.find((c) => c.i === to), nk = next ? cs.indexOf(next) : -1;
  if (!next) return null;
  return (
    <div className="diy-chap-break chat-in" role="note">
      {prev?.complete && (
        <div className="diy-chap-done">
          <span className="ic" aria-hidden>{prev.ch.icon}</span>
          <span><b>Chapter complete · {prev.ch.badge}</b><span className="sub">{prev.ch.prize}</span></span>
        </div>
      )}
      <div className="diy-chap-title"><span>Chapter {nk + 1} of {cs.length}</span><b>{next.ch.name(kind)}</b>{nk + 1 < cs.length && <em>Then: {cs[nk + 1].ch.name(kind)} 🔒</em>}</div>
    </div>
  );
}
export const CHAPTER_CSS = `
.diy-chap{position:relative;flex-basis:100%;order:9;padding:6px 8px 2px;max-width:760px;margin:0 auto;width:100%}
.diy-chap-line{position:absolute;left:calc(8px + 10%);right:calc(8px + 10%);top:22px;height:4px;border-radius:9px;background:rgb(255 255 255 / .1)}
.diy-chap-line i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#51CF66,#FFD43B);transition:width .8s cubic-bezier(.2,.8,.2,1)}
.diy-chap ol{position:relative;display:flex;justify-content:space-between;margin:0;padding:0;list-style:none}
.diy-chap li{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0}
.diy-chap .dot{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font:800 12px/1 system-ui,sans-serif;border:2.5px solid #111;background:#2a313b;color:#c9d2db;box-shadow:3px 3px 0 rgb(0 0 0 / .55);transition:transform .3s,background .3s}
.diy-chap .nm{font-size:11.5px;font-weight:700;color:rgb(255 255 255 / .55);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.diy-chap li[data-s=done] .dot{background:#51CF66;color:#06140a}.diy-chap li[data-s=done] .nm{color:rgb(255 255 255 / .8)}
.diy-chap li[data-s=now] .dot{background:#FFD43B;color:#111;transform:scale(1.15);animation:chapPulse 1.8s ease-in-out infinite}.diy-chap li[data-s=now] .nm{color:#fff}
.diy-chap li[data-s=locked] .dot{opacity:.65;font-size:13px}
@keyframes chapPulse{0%,100%{box-shadow:3px 3px 0 rgb(0 0 0 / .55),0 0 0 0 rgb(255 212 59 / .5)}50%{box-shadow:3px 3px 0 rgb(0 0 0 / .55),0 0 0 8px rgb(255 212 59 / 0)}}
:root[data-ui=light] .diy-chap-line{background:rgb(0 0 0 / .1)}:root[data-ui=light] .diy-chap .nm{color:rgb(0 0 0 / .55)}:root[data-ui=light] .diy-chap li[data-s=now] .nm{color:#111}
.diy-chap-break{display:flex;flex-direction:column;align-items:center;gap:10px;margin:4px 0}
.diy-chap-done{display:flex;align-items:center;gap:12px;background:#51CF66;color:#06140a;border:2.5px solid #111;border-radius:16px;padding:10px 16px;box-shadow:5px 5px 0 #111;animation:chapPop .6s cubic-bezier(.2,1.4,.4,1)}
.diy-chap-done .ic{width:40px;height:40px;border-radius:12px;background:#fff;border:2px solid #111;display:grid;place-items:center;font-size:20px}
.diy-chap-done b{display:block;font-size:14px}.diy-chap-done .sub{font-size:12.5px;opacity:.85}
.diy-chap-title{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;justify-content:center;font-size:12px;color:rgb(255 255 255 / .6)}
.diy-chap-title span{font-weight:800;letter-spacing:.12em;text-transform:uppercase;font-size:10.5px;color:#FFD43B}.diy-chap-title b{font-size:16px;color:#fff}.diy-chap-title em{font-style:normal;opacity:.7}
:root[data-ui=light] .diy-chap-title{color:rgb(0 0 0 / .6)}:root[data-ui=light] .diy-chap-title b{color:#111}:root[data-ui=light] .diy-chap-title span{color:#B7791F}
@keyframes chapPop{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}
@media (max-width:700px){.diy-chap .nm{display:none}.diy-chap-line{top:19px}}
@media (prefers-reduced-motion:reduce){.diy-chap li[data-s=now] .dot,.diy-chap-done{animation:none}}
`;
