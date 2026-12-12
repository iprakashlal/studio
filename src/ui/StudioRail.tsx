// The Studio's main menu: a drawer down the left. On a wide screen it stays open beside the page and folds to icons
// (remembered on this device; Ctrl+B or the button at its foot). On a phone or tablet a slim bar with a menu button opens it
// over the page. Its background is frosted: the page shows through, blurred.
import { useEffect, useRef, useState, type ReactNode } from "react";

export type RailItem = { href: string; label: string; icon: string; on?: boolean; external?: boolean };

const P: Record<string, string> = {
  home: "M4 11l8-7 8 7M6 9.5V20h4.5v-5h3v5H18V9.5",
  projects: "M3.5 7.5A1.5 1.5 0 015 6h4.2l2 2H19a1.5 1.5 0 011.5 1.5V18a1.5 1.5 0 01-1.5 1.5H5A1.5 1.5 0 013.5 18z",
  insights: "M8.5 11a3 3 0 100-6 3 3 0 000 6zM3 20a5.5 5.5 0 0111 0M16 11a2.6 2.6 0 100-5.2M17.5 20a5 5 0 00-2.2-4.2",
  analytics: "M4 20h16M7 16v-5M12 16V7M17 16v-8",
  themes: "M12 4a8 8 0 100 16c1.1 0 1.6-.8 1.3-1.7-.4-1.1.3-2.3 1.5-2.3H17a3 3 0 003-3c0-5-3.6-9-8-9zM7.5 12.5h.01M9.5 8.5h.01M14.5 8.5h.01",
  partners: "M8 12l2.5 2.5a1.8 1.8 0 002.5 0l4-4M3 12l4-4 3 1.5M21 12l-4-4-3.5 1M7 16l1.5 1.5M10 18.5l.8.8",
  settings: "M12 15a3 3 0 100-6 3 3 0 000 6zM19 12a7 7 0 00-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 00-2-1.2L14.2 3h-4.4l-.4 2.6a7 7 0 00-2 1.2l-2.3-.9-2 3.4 2 1.5A7 7 0 005 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-.9c.6.5 1.3.9 2 1.2l.4 2.6h4.4l.4-2.6c.7-.3 1.4-.7 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z",
  link: "M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1",
  out: "M14 4h4a2 2 0 012 2v12a2 2 0 01-2 2h-4M10 16l-4-4 4-4M6 12h10",
  fold: "M15 6l-6 6 6 6",
  panelOpen: "M4 5.5A1.5 1.5 0 015.5 4h13A1.5 1.5 0 0120 5.5v13a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 014 18.5zM9.5 4v16M13.5 9.5L16 12l-2.5 2.5",
  panelClose: "M4 5.5A1.5 1.5 0 015.5 4h13A1.5 1.5 0 0120 5.5v13a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 014 18.5zM9.5 4v16M16 9.5L13.5 12l2.5 2.5",
  menu: "M4 7h16M4 12h16M4 17h16",
  x: "M6 6l12 12M18 6L6 18",
};
export const RailIcon = ({ k, className = "" }: { k: string; className?: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`shrink-0 ${className}`}><path d={P[k] || P.link} /></svg>
);

/** The menu button: three lines that turn into a cross while the drawer is open. */
function Burger({ open }: { open: boolean }) {
  const bar = "absolute left-0 h-[2px] w-5 rounded-full bg-current transition-all duration-300 ease-[cubic-bezier(.65,0,.35,1)]";
  return (
    <span aria-hidden className="relative block h-4 w-5">
      <span className={`${bar} ${open ? "top-[7px] rotate-45" : "top-0"}`} />
      <span className={`${bar} top-[7px] ${open ? "scale-x-0 opacity-0" : ""}`} />
      <span className={`${bar} ${open ? "top-[7px] -rotate-45" : "top-[14px]"}`} />
    </span>
  );
}

export function StudioRail({ mark, name, badge, items, who, signOut, onSignOut }: {
  mark: ReactNode; name: string; badge?: ReactNode; items: RailItem[]; who: string; signOut: string; onSignOut: () => void;
}) {
  const brand = <a href="#/" className="flex min-w-0 items-center gap-2.5 font-extrabold">{mark}<span className="truncate">{name}</span></a>;
  // Closed, the logo is the button that opens the drawer: pointing at it turns it into the side-panel icon, and once a
  // session it turns into that icon and back by itself, so it's clear what it does.
  const [hint] = useState(() => { try { if (sessionStorage.getItem("studio-rail-hint")) return false; sessionStorage.setItem("studio-rail-hint", "1"); return true; } catch { return false; } });
  // Closed: a slim strip of icons on a wide screen (nothing on a phone). Open: the whole drawer, over the page; the page
  // never moves. The menu button (or Ctrl+B) opens and closes it; Esc, a tap outside or picking a page closes it.
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLElement>(null);
  // The page keeps room for the strip of icons only (html --rail, used by body in index.css).
  useEffect(() => {
    document.documentElement.style.setProperty("--rail", "72px");
    return () => { document.documentElement.style.removeProperty("--rail"); };
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) setOpen(false);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b" && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName || "")) { e.preventDefault(); setOpen((o) => !o); }
    };
    addEventListener("keydown", key); return () => removeEventListener("keydown", key);
  }, [open]);
  useEffect(() => { if (open) panel.current?.querySelector<HTMLElement>("a")?.focus({ preventScroll: true }); }, [open]);
  useEffect(() => { const shut = () => setOpen(false); addEventListener("hashchange", shut); return () => removeEventListener("hashchange", shut); }, []);
  const mini = !open;
  const burger = (cls = "") => (
    <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? "Close the menu" : "Open the menu"} title={`${open ? "Close" : "Open"} the menu (Ctrl+B)`}
      className={`grid h-10 w-10 flex-none place-items-center rounded-xl text-ink-200 transition hover:bg-ink-800/70 hover:text-ink-100 ${cls}`}><Burger open={open} /></button>
  );
  const link = (it: RailItem) => (
    <a key={it.label + it.href} href={it.href} title={mini ? it.label : undefined} aria-current={it.on ? "page" : undefined}
      {...(it.external ? { target: "_blank", rel: "noopener noreferrer" } : {})} onClick={() => setOpen(false)}
      className={`rail-item group relative flex items-center gap-3 rounded-xl py-2.5 text-[14px] font-semibold transition ${mini ? "justify-center px-0" : "px-3"} ${it.on ? "bg-brand-500/15 text-ink-100" : "text-ink-300 hover:bg-ink-800/70 hover:text-ink-100"}`}>
      {it.on && <span aria-hidden className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-brand-400" />}
      <RailIcon k={it.icon} className={it.on ? "text-brand-400" : "text-ink-400 group-hover:text-ink-200"} />
      {!mini && <span className="truncate">{it.label}</span>}
      {!mini && it.external && <span aria-hidden className="ml-auto text-xs text-ink-500">↗</span>}
    </a>
  );

  return (<>
    {/* Phones and tablets: a slim bar with the menu button */}
    <div className="sticky top-[var(--tabs-h,0px)] z-40 flex items-center gap-2 border-b border-ink-700/60 bg-ink-950/70 px-2 py-1.5 pt-[max(6px,env(safe-area-inset-top))] backdrop-blur-xl lg:hidden">
      {burger()}
      <div className="flex min-w-0 items-center gap-2.5 font-extrabold">{brand}</div>
      {badge && <div className="ml-auto">{badge}</div>}
    </div>
    {/* Open: a tap outside closes it (dimmed and blurred on a phone; clear on a wide screen, where the page stays readable) */}
    {open && <div className="fixed inset-0 z-[55] bg-black/30 backdrop-blur-sm lg:bg-transparent lg:backdrop-blur-0" aria-hidden onClick={() => setOpen(false)} />}
    <nav ref={panel} aria-label="Studio"
      className={`studio-rail fixed bottom-0 left-0 top-0 z-[56] flex flex-col overflow-hidden border-r border-ink-700/60 bg-ink-950/60 pt-[env(safe-area-inset-top)] backdrop-blur-2xl backdrop-saturate-150 transition-[width,transform,box-shadow] duration-300 ease-[cubic-bezier(.32,.72,0,1)]
        ${open ? "w-[264px] translate-x-0 shadow-[8px_0_40px_-12px_rgb(0_0_0/.45)]" : "w-[264px] -translate-x-full lg:w-[72px] lg:translate-x-0"}`}>
      {mini ? (
        <div className="flex justify-center py-3">
          <button type="button" onClick={() => setOpen(true)} aria-expanded={false} aria-label="Open the menu" title="Open the menu (Ctrl+B)"
            className={`rail-logo group relative grid h-11 w-11 place-items-center rounded-xl transition hover:bg-ink-800/70 focus-visible:bg-ink-800/70 ${hint ? "rail-hint" : ""}`}>
            <span className="rail-logo-mark grid place-items-center transition duration-300 group-hover:scale-75 group-hover:opacity-0 group-focus-visible:scale-75 group-focus-visible:opacity-0">{mark}</span>
            <span className="rail-logo-icon absolute inset-0 grid scale-75 place-items-center text-ink-100 opacity-0 transition duration-300 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"><RailIcon k="panelOpen" /></span>
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2 py-3 pl-4 pr-2">
          <div className="flex min-w-0 flex-1 items-center">{brand}</div>
          <button type="button" onClick={() => setOpen(false)} aria-expanded aria-label="Close the menu" title="Close the menu (Ctrl+B)"
            className="grid h-10 w-10 flex-none place-items-center rounded-xl text-ink-300 transition hover:bg-ink-800/70 hover:text-ink-100"><RailIcon k="panelClose" /></button>
        </div>
      )}
      {badge && !mini && <div className="px-4 pb-2">{badge}</div>}
      <div className="scroll-thin flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden px-3 py-1">{items.map(link)}</div>
      <div className="flex flex-col gap-0.5 border-t border-ink-700/60 px-3 py-3">
        {!mini && who && <span className="truncate px-3 pb-1 text-xs text-ink-400" title={who}>{who}</span>}
        <button type="button" onClick={onSignOut} title={mini ? signOut : undefined} className={`group flex items-center gap-3 rounded-xl py-2.5 text-[14px] font-semibold text-ink-300 transition hover:bg-ink-800/70 hover:text-ink-100 ${mini ? "justify-center" : "px-3"}`}>
          <RailIcon k="out" className="text-ink-400 group-hover:text-ink-200" />{!mini && <span className="whitespace-nowrap">{signOut}</span>}
        </button>
      </div>
    </nav>
  </>);
}
