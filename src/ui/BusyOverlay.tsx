// A progress veil for the Studio's and a site's admin pages: when a button someone pressed is still working after a
// moment (its label turns to "Saving…", "Publishing…" and so on, or it says aria-busy), a centred loader with that label
// covers the page on a dark, blurred backdrop until it finishes. Nothing has to opt in: every busy button already says so.
// The loader is the Studio's logo inside a turning ring, or a plain ring when the logo loader is switched off
// (Settings → Customize → Loader). "Hide" lets the person carry on looking while the work goes on.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { pushPref } from "../lib/prefs";

const LKEY = "site-studio:logo-loader";
/** Is the logo loader on (the default)? */
export const logoLoaderOn = () => { try { return localStorage.getItem(LKEY) !== "off"; } catch { return true; } };
export function setLogoLoader(on: boolean) { try { localStorage.setItem(LKEY, on ? "on" : "off"); } catch { /* private mode */ } dispatchEvent(new Event("studio:logo-loader")); pushPref({ logoLoader: on }); }
export function useLogoLoader(): boolean {
  const [on, setOn] = useState(logoLoaderOn);
  useEffect(() => { const f = () => setOn(logoLoaderOn()); addEventListener("studio:logo-loader", f); addEventListener("storage", f); return () => { removeEventListener("studio:logo-loader", f); removeEventListener("storage", f); }; }, []);
  return on;
}

const busyOf = (b: HTMLElement) => b.getAttribute("aria-busy") === "true" || /…\s*$/.test((b.textContent || "").trim());
const labelOf = (b: HTMLElement) => b.getAttribute("data-busy-label") || (b.textContent || "").replace(/\s+/g, " ").trim().slice(0, 80) || "Working…";

export function BusyOverlay({ logo, studio, project }: { /** Inside a project: below the Site admin tabs, so another tab can be opened while it works. */ project?: boolean; /** The mark shown inside the ring. */ logo: ReactNode; /** In the Studio: switched off with the logo loader (its pages have skeletons). */ studio?: boolean }) {
  const [label, setLabel] = useState(""), [secs, setSecs] = useState(0), [hidden, setHidden] = useState(false);
  const logoOn = useLogoLoader();
  const watch = useRef<{ el: HTMLElement; at: number; was: boolean } | null>(null);
  useEffect(() => {
    const click = (e: Event) => {
      const b = (e.target as HTMLElement | null)?.closest?.("button,[role=button]") as HTMLElement | null;
      if (!b || b.closest("[data-no-busy]")) return;
      watch.current = { el: b, at: Date.now(), was: busyOf(b) }; setHidden(false);
    };
    addEventListener("click", click, true);
    let shownAt = 0;
    const t = setInterval(() => {
      const w = watch.current;
      if (!w) return;
      const el = w.el, alive = el.isConnected, busy = alive && !w.was && busyOf(el);
      if (busy && Date.now() - w.at > 650) { if (!shownAt) shownAt = Date.now(); setLabel(labelOf(el)); setSecs(Math.floor((Date.now() - shownAt) / 1000)); }
      else if (!busy && (Date.now() - w.at > 650 || !alive)) { if (shownAt || !alive || Date.now() - w.at > 4000) { watch.current = null; shownAt = 0; setLabel(""); setSecs(0); } }
    }, 150);
    return () => { removeEventListener("click", click, true); clearInterval(t); };
  }, []);
  if (!label || hidden || (studio && !logoOn)) return null;
  return createPortal(
    <div className={`fixed ${project ? "inset-x-0 bottom-0 top-[var(--tabs-h,0px)]" : "inset-0"} z-[95] grid place-items-center bg-black/70 backdrop-blur-lg`} role="status" aria-live="polite" aria-label={label} style={{ animation: "busyIn .2s ease" }}>
      <div className="flex flex-col items-center gap-4 px-8 py-7 text-white">
        <span className="relative grid h-24 w-24 place-items-center">
          <span className="absolute inset-0 rounded-full border-[3px] border-white/15" />
          <span className="absolute inset-0 animate-spin rounded-full border-[3px] border-transparent border-t-brand-400 border-r-brand-400/60" style={{ animationDuration: ".9s" }} />
          {logoOn && <span className="grid place-items-center" style={{ animation: "busyPulse 1.6s ease-in-out infinite" }}>{logo}</span>}
        </span>
        <b className="max-w-[18rem] text-center text-[15px] text-white">{label}</b>
        <span className="text-[12.5px] text-white/65">{secs >= 3 ? `${secs}s · this can take a minute` : "Please wait"}</span>
        <button type="button" data-no-busy className="text-[12.5px] text-white/65 underline hover:text-white" onClick={() => setHidden(true)}>Hide (it keeps working)</button>
      </div>
    </div>, document.body);
}

/** Settings → Customize: the logo loader on or off. */
export function LoaderCard() {
  const on = useLogoLoader();
  return (
    <section className="card flex flex-col gap-2 p-5" aria-label="Loader">
      <h3 className="text-[15px] font-extrabold">Loader</h3>
      <p className="text-sm text-ink-300">When the Studio opens, and when something takes a moment (signing in, opening a page, saving, publishing), a loader with your Studio's logo covers the page until it's done, and the Projects page opens with your logo gathering out of sand.</p>
      <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" className="h-4 w-4" checked={on} onChange={(e) => setLogoLoader(e.target.checked)} />Show the logo loader</label>
      <p className="text-[12.5px] text-ink-400">{on ? "On: the logo loader shows while the Studio starts and while a button is still working." : "Off: no logo opening on the Projects page; the Studio shows its page outlines (skeletons) while it loads, and buttons just say what they're doing (Saving…, Publishing…). Site admin pages keep their own loader."}</p>
    </section>
  );
}

/** A project's own logo for the loader: its icon or logo picture, or its initials on a soft disc. */
export function ProjectMark({ src, name }: { src?: string; name: string }) {
  return src ? <img src={src} alt="" className="h-14 w-14 rounded-full bg-white object-contain p-1" />
    : <span className="grid h-14 w-14 place-items-center rounded-full bg-white/15 text-[17px] font-extrabold text-white">{name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || "").join("") || "•"}</span>;
}
