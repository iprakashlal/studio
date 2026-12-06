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
  menu: "M4 7h16M4 12h16M4 17h16",
  x: "M6 6l12 12M18 6L6 18",
};
export const RailIcon = ({ k, className = "" }: { k: string; className?: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`shrink-0 ${className}`}><path d={P[k] || P.link} /></svg>
);

const KEY = "studio-rail-folded";

export function StudioRail({ brand, badge, items, who, signOut, onSignOut }: {
  brand: ReactNode; badge?: ReactNode; items: RailItem[]; who: string; signOut: string; onSignOut: () => void;
}) {
  const [folded, setFolded] = useState(() => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } });
  const [open, setOpen] = useState(false); // phones and tablets: the drawer over the page
  const panel = useRef<HTMLElement>(null);
  const fold = () => setFolded((f) => { try { localStorage.setItem(KEY, f ? "0" : "1"); } catch { /* private mode */ } return !f; });
  // The page makes room for the drawer on a wide screen (html --rail, used by body in index.css); none while it isn't shown.
  useEffect(() => {
    document.documentElement.style.setProperty("--rail", folded ? "72px" : "248px");
    return () => { document.documentElement.style.removeProperty("--rail"); };
  }, [folded]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) setOpen(false);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b" && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName || "")) { e.preventDefault(); if (matchMedia("(min-width:1024px)").matches) fold(); else setOpen((o) => !o); }
    };
    addEventListener("keydown", key); return () => removeEventListener("keydown", key);
  }, [open]);
  useEffect(() => { if (open) panel.current?.querySelector<HTMLElement>("a,button")?.focus(); }, [open]);
  useEffect(() => { const shut = () => setOpen(false); addEventListener("hashchange", shut); return () => removeEventListener("hashchange", shut); }, []);
  const mini = folded && !open;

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
    <div className="sticky top-0 z-40 flex items-center gap-3 border-b border-ink-700/60 bg-ink-950/70 px-3 py-2.5 pt-[max(10px,env(safe-area-inset-top))] backdrop-blur-xl lg:hidden">
      <button type="button" className="icon-btn" aria-label="Open the menu" aria-expanded={open} onClick={() => setOpen(true)}><RailIcon k="menu" /></button>
      <div className="flex min-w-0 items-center gap-2.5 font-extrabold">{brand}</div>
      {badge && <div className="ml-auto">{badge}</div>}
    </div>
    {open && <div className="fixed inset-0 z-[55] bg-black/30 backdrop-blur-sm lg:hidden" aria-hidden onClick={() => setOpen(false)} />}
    <nav ref={panel} aria-label="Studio"
      className={`studio-rail fixed bottom-0 left-0 top-0 z-[56] flex flex-col border-r border-ink-700/60 bg-ink-950/60 pt-[env(safe-area-inset-top)] shadow-[0_0_40px_-20px_rgb(0_0_0/.5)] backdrop-blur-2xl backdrop-saturate-150 transition-[width,transform] duration-200 ease-out
        ${open ? "w-[280px] translate-x-0" : "w-[280px] -translate-x-full"} lg:translate-x-0 ${folded ? "lg:w-[72px]" : "lg:w-[248px]"}`}>
      <div className={`flex items-center gap-2.5 py-4 font-extrabold ${mini ? "justify-center px-2" : "px-4"}`}>
        <div className={`flex min-w-0 items-center gap-2.5 ${mini ? "[&_.rail-name]:hidden" : ""}`}>{brand}</div>
        {open && <button type="button" className="icon-btn ml-auto lg:hidden" aria-label="Close the menu" onClick={() => setOpen(false)}><RailIcon k="x" /></button>}
      </div>
      {badge && !mini && <div className="px-4 pb-2">{badge}</div>}
      <div className="scroll-thin flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-3 py-1">{items.map(link)}</div>
      <div className="flex flex-col gap-0.5 border-t border-ink-700/60 px-3 py-3">
        {!mini && who && <span className="truncate px-3 pb-1 text-xs text-ink-400" title={who}>{who}</span>}
        <button type="button" onClick={onSignOut} title={mini ? signOut : undefined} className={`group flex items-center gap-3 rounded-xl py-2.5 text-[14px] font-semibold text-ink-300 transition hover:bg-ink-800/70 hover:text-ink-100 ${mini ? "justify-center" : "px-3"}`}>
          <RailIcon k="out" className="text-ink-400 group-hover:text-ink-200" />{!mini && signOut}
        </button>
        <button type="button" onClick={fold} aria-label={folded ? "Show the menu's labels" : "Fold the menu to icons"} title={`${folded ? "Show labels" : "Fold to icons"} (Ctrl+B)`}
          className={`hidden items-center gap-3 rounded-xl py-2 text-[13px] text-ink-400 transition hover:bg-ink-800/70 hover:text-ink-100 lg:flex ${mini ? "justify-center" : "px-3"}`}>
          <RailIcon k="fold" className={`transition-transform ${folded ? "rotate-180" : ""}`} />{!mini && "Fold to icons"}
        </button>
      </div>
    </nav>
  </>);
}
