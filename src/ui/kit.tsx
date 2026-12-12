import { createPortal } from "react-dom";
import { logoLoaderOn } from "./BusyOverlay";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { MARK_URI } from "./logo";

// ---------- toasts ----------
type ToastCtx = (msg: string, tone?: "ok" | "bad") => void;
const ToastContext = createContext<ToastCtx>(() => {});
export const useToast = () => useContext(ToastContext);

/** One stack in the bottom-right corner for every notification: update progress, "updated" notes and toasts. */
function dockEl(): HTMLElement {
  let e = document.getElementById("notice-dock");
  if (!e) { e = document.createElement("div"); e.id = "notice-dock"; e.setAttribute("aria-label", "Notifications"); document.body.appendChild(e); }
  return e;
}
export function Dock({ children }: { children: ReactNode }) { return createPortal(children, dockEl()); }

export function ToastHost({ children }: { children: ReactNode }) {
  const [list, setList] = useState<{ msg: string; tone: "ok" | "bad"; id: number }[]>([]);
  const n = useRef(0);
  const show = useCallback<ToastCtx>((msg, tone = "ok") => {
    const id = ++n.current;
    setList((l) => [...l.slice(-3), { msg, tone, id }]);
    window.setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), 3600);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <Dock>
        <div aria-live="polite" className="flex flex-col gap-2 empty:-mt-2">
          {list.map((t) => <div key={t.id} className={`rounded-xl px-4 py-2.5 text-sm font-semibold shadow-2xl ${t.tone === "bad" ? "bg-red-500 text-white" : "bg-ink-100 text-ink-950"}`}>{t.msg}</div>)}
        </div>
      </Dock>
    </ToastContext.Provider>
  );
}

// ---------- modal ----------
/** Where a dialog is drawn: inside a project's editor (it stays below the Site admin tabs, so another tab can be opened
 *  while it works), and whether that project is in the background now (its dialogs keep working, out of sight). A dialog
 *  that is still working (locked) is counted, so the project's tab can show that it is busy. */
export const ModalScope = createContext<{ project?: boolean; hidden?: boolean; busy?: (d: number) => void }>({});
export function Modal({ title, onClose: close, children, wide, footer, xl, desk, locked }: { title: string; onClose: () => void; /** Something is still working (publishing, say): the dialog can't be closed by ✕, Esc or a click outside until it is done. */ locked?: boolean; children: ReactNode; wide?: boolean; footer?: ReactNode; /** Uses most of the screen's width, and the body lays itself out (its own columns scroll, not the dialog). */ xl?: boolean; /** A working window on a desktop: most of the screen's width, its body laid out in columns by the caller; one column on a phone. */ desk?: boolean }) {
  const scope = useContext(ModalScope);
  const onClose = () => { if (!locked) close(); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && !scope.hidden && onClose();
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [close, locked, scope.hidden]);
  useEffect(() => { if (!locked || !scope.busy) return; scope.busy(1); return () => scope.busy?.(-1); }, [locked, scope.busy]);
  // Drawn on the page itself, not inside the card that opened it: a card with a glass blur would otherwise trap the dialog inside its own box.
  return createPortal(
    <div className={`fixed ${scope.project ? "inset-x-0 bottom-0 top-[var(--tabs-h,0px)]" : "inset-0"} z-[200] grid place-items-center bg-black/60 px-4 py-6 backdrop-blur-sm ${scope.hidden ? "hidden" : ""}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`card flex max-h-[calc(100vh-48px)] w-full flex-col overflow-hidden rounded-2xl shadow-2xl ${xl ? "h-[calc(100vh-48px)] max-w-[min(1480px,96vw)]" : desk ? "max-w-[min(1600px,96vw)]" : wide ? "max-w-2xl" : "max-w-md"}`}>
        <div className="flex items-center justify-between gap-3 border-b border-ink-700 px-5 py-3.5">
          <h2 className="text-[15px] font-extrabold">{title}</h2>
          <button className="icon-btn disabled:cursor-not-allowed disabled:opacity-40" onClick={onClose} disabled={locked} title={locked ? "Still working. This can be closed when it is done." : undefined} aria-label="Close">✕</button>
        </div>
        {xl ? <div className="flex min-h-0 flex-1 flex-col">{children}</div> : <div className={`scroll-thin flex flex-col gap-4 overflow-auto ${desk ? "px-6 py-5" : "px-5 py-4"}`}>{children}</div>}
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-ink-700 px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

// ---------- confirm ----------
type ConfirmReq = { title: string; body: string; ok: string; danger?: boolean; resolve: (v: boolean) => void };
const ConfirmContext = createContext<(title: string, body: string, ok?: string, danger?: boolean) => Promise<boolean>>(async () => false);
export const useConfirm = () => useContext(ConfirmContext);

export function ConfirmHost({ children }: { children: ReactNode }) {
  const [req, setReq] = useState<ConfirmReq | null>(null);
  const ask = useCallback((title: string, body: string, ok = "Confirm", danger = false) => new Promise<boolean>((resolve) => setReq({ title, body, ok, danger, resolve })), []);
  const done = (v: boolean) => {
    req?.resolve(v);
    setReq(null);
  };
  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      {req && (
        <Modal title={req.title} onClose={() => done(false)} footer={<><button className="btn" onClick={() => done(false)}>Cancel</button><button autoFocus className={req.danger ? "btn btn-danger" : "btn btn-pri"} onClick={() => done(true)}>{req.ok}</button></>}>
          <p className="text-sm text-ink-300">{req.body}</p>
        </Modal>
      )}
    </ConfirmContext.Provider>
  );
}

// ---------- small pieces ----------
export function Field({ label, htmlFor, hint, children, warn, aside }: { label: string; htmlFor?: string; hint?: string; children: ReactNode; warn?: string; /** A small control beside the label (e.g. a Border switch). */ aside?: ReactNode }) {
  return (
    <div data-field className="flex min-w-0 flex-col gap-1.5 rounded-lg">
      {aside ? <div className="flex min-h-[20px] items-center justify-between gap-2"><label className="label" htmlFor={htmlFor}>{label}</label>{aside}</div> : <label className="label" htmlFor={htmlFor}>{label}</label>}
      {children}
      {warn ? <span className="text-xs text-amber-300">{warn}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export function Toggle({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label htmlFor={id} className="relative flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-ink-600 bg-ink-950 px-3 py-2.5">
      <span className="text-sm font-semibold">{label}</span>
      <input id={id} type="checkbox" className="peer sr-only left-0 top-0" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className="relative h-[22px] w-10 flex-none rounded-full bg-ink-600 transition peer-checked:bg-brand-500 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400 after:absolute after:left-[3px] after:top-[3px] after:h-4 after:w-4 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-[18px]" />
    </label>
  );
}

export function Spinner({ label }: { label?: string }) {
  // After two seconds, a seconds counter shows it's still working.
  const [s, setS] = useState(0);
  useEffect(() => { const t0 = Date.now(), i = setInterval(() => setS(Math.floor((Date.now() - t0) / 1000)), 500); return () => clearInterval(i); }, []);
  return (
    <div className="flex items-center gap-3 text-sm text-ink-300" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink-500 border-t-brand-400" />
      {label}{s >= 2 && <span className="font-mono text-xs text-ink-500">{s}s</span>}
    </div>
  );
}

/** A page load in steps: a percentage counter, a progress bar, and what is happening now. */
/** A grey placeholder block that shimmers while something loads. Size it with classes (h-4 w-40, …). */
export function Skel({ className = "" }: { className?: string }) { return <span aria-hidden className={`skel block rounded-md ${className}`} />; }
/** A few placeholder lines of text. */
export function SkelLines({ n = 3, className = "" }: { n?: number; className?: string }) {
  return <div role="status" aria-label="Loading" className={`flex flex-col gap-2.5 ${className}`}>{Array.from({ length: n }, (_, i) => <Skel key={i} className={`h-3.5 ${["w-11/12", "w-4/5", "w-2/3", "w-3/4", "w-1/2"][i % 5]}`} />)}</div>;
}
/** Placeholder rows for a list or table that is loading. */
export function SkelRows({ n = 4, label = "Loading" }: { n?: number; label?: string }) {
  return <div role="status" aria-label={label} className="flex flex-col divide-y divide-ink-700 rounded-xl border border-ink-700">{Array.from({ length: n }, (_, i) => <div key={i} className="flex items-center gap-3 p-3"><Skel className="h-9 w-9 flex-none rounded-lg" /><div className="flex min-w-0 flex-1 flex-col gap-2"><Skel className={`h-3.5 ${i % 2 ? "w-1/2" : "w-2/3"}`} /><Skel className="h-3 w-1/3" /></div><Skel className="h-7 w-20 flex-none rounded-lg" /></div>)}</div>;
}
/** A site-admin panel while its records load: the heading, a row of filter chips and placeholder rows. */
export function SkelPanel({ label = "Loading", rows = 4, chips = true }: { label?: string; rows?: number; chips?: boolean }) {
  return (
    <div role="status" aria-label={label} className="flex max-w-4xl flex-col gap-4">
      {chips && <div className="flex flex-wrap gap-2"><Skel className="h-8 w-24 rounded-full" /><Skel className="h-8 w-20 rounded-full" /><Skel className="h-8 w-28 rounded-full" /></div>}
      <div className="flex flex-col divide-y divide-ink-700 rounded-xl border border-ink-700">{Array.from({ length: rows }, (_, i) => <div key={i} className="flex items-center gap-3 p-4"><div className="flex min-w-0 flex-1 flex-col gap-2"><Skel className="h-4 w-1/2" /><Skel className="h-3 w-3/4" /></div><Skel className="h-6 w-16 rounded-full" /></div>)}</div>
    </div>
  );
}
/** The dashboard's shape while the project list loads: the stat tiles, the filters and a grid of project cards. */
export function SkelDashboard({ note, view = lastView.get() }: { note?: string; /** cards, bento or table (Settings → Customize). */ view?: string }) {
  return (
    <main role="status" aria-label={note || "Loading your projects"} className="mx-auto flex max-w-[1400px] flex-col gap-5 px-4 py-8 sm:px-6">
      <div className="flex items-center gap-3"><Skel className="h-9 w-9 rounded-xl" /><Skel className="h-8 w-44" /><Skel className="ml-auto h-10 w-32 rounded-lg" /></div>
      {note && <p className="text-sm text-ink-400">{note}…</p>}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-ink-700 sm:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="flex flex-col gap-2 p-4"><Skel className="h-7 w-10" /><Skel className="h-3 w-24" /></div>)}</div>
      <div className="flex flex-wrap gap-2"><Skel className="h-10 w-64 rounded-lg" /><Skel className="h-10 w-36 rounded-lg" /><Skel className="h-10 w-28 rounded-lg" /></div>
      {view === "table" ? <div className="flex flex-col gap-3"><div className="flex gap-1"><Skel className="h-9 w-20 rounded-full" /><Skel className="h-9 w-32 rounded-full" /><Skel className="h-9 w-20 rounded-full" /><Skel className="h-9 w-32 rounded-full" /></div><div className="scroll-thin overflow-hidden rounded-2xl border border-ink-700"><div className="flex min-w-[56rem] flex-col divide-y divide-ink-800">{Array.from({ length: 10 }, (_, i) => <div key={i} className="grid grid-cols-[4px_minmax(14rem,1.6fr)_1fr_1fr_1fr_minmax(16rem,1.3fr)] items-center gap-4 pr-4"><span className="h-14 bg-ink-700" /><span className="flex items-center gap-3"><Skel className="h-9 w-9 rounded-xl" /><span className="flex flex-1 flex-col gap-1.5"><Skel className="h-3.5 w-32" /><Skel className="h-3 w-24" /></span></span><Skel className="h-3.5 w-24" /><Skel className="h-6 w-20 rounded-full" /><Skel className="h-3.5 w-16" /><span className="flex justify-end gap-2"><Skel className="h-8 w-28 rounded-full" /><Skel className="h-8 w-24 rounded-lg" /><Skel className="h-8 w-14 rounded-lg" /></span></div>)}</div></div></div>
        : view === "bento" ? <div className="flex flex-col gap-3"><Skel className="h-6 w-44" /><div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:auto-rows-[150px]"><div className="card flex flex-col gap-4 rounded-3xl p-6 sm:col-span-2 lg:row-span-2"><Skel className="h-3 w-24" /><div className="flex items-center gap-4"><Skel className="h-16 w-16 rounded-2xl" /><span className="flex flex-col gap-2"><Skel className="h-6 w-48" /><Skel className="h-3.5 w-32" /></span></div><div className="grid grid-cols-3 gap-3">{[0, 1, 2].map((i) => <Skel key={i} className="h-14 rounded-xl" />)}</div><span className="mt-auto flex gap-2"><Skel className="h-8 w-16 rounded-lg" /><Skel className="h-8 w-24 rounded-lg" /></span></div>{Array.from({ length: 4 }, (_, i) => <div key={i} className="card flex flex-col gap-3 rounded-3xl p-4"><span className="flex items-center gap-3"><Skel className="h-10 w-10 rounded-xl" /><span className="flex flex-1 flex-col gap-1.5"><Skel className="h-3.5 w-28" /><Skel className="h-3 w-20" /></span></span><span className="mt-auto flex justify-between"><Skel className="h-6 w-20 rounded-full" /><Skel className="h-3 w-14" /></span></div>)}</div></div>
        : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="card flex flex-col gap-3 p-4"><Skel className="aspect-[16/9] w-full rounded-lg" /><Skel className="h-4 w-2/3" /><Skel className="h-3 w-1/2" /><div className="flex gap-2"><Skel className="h-8 w-20 rounded-lg" /><Skel className="h-8 w-20 rounded-lg" /></div></div>)}</div>}
    </main>
  );
}
/** The Projects page's layout (Settings → Customize), remembered on this device so its loading shape matches. */
export const lastView = { get: (): string => { try { return localStorage.getItem("studio-view") || "cards"; } catch { return "cards"; } }, set: (v: string) => { try { localStorage.setItem("studio-view", v); } catch { /* private mode */ } } };
/** Home's shape while the Studio loads: the greeting, four number tiles, two rows of a wide card beside a narrow one. */
export function SkelHome({ note }: { note?: string }) {
  const card = (rows: number, wide: boolean) => <div className={`card flex flex-col gap-4 rounded-2xl p-5 ${wide ? "lg:col-span-2" : ""}`}><Skel className="h-4 w-40" />{Array.from({ length: rows }, (_, i) => <div key={i} className="grid grid-cols-[9rem_1fr_2rem] items-center gap-3"><Skel className="h-3.5 w-28" /><Skel className="h-2 w-full rounded-full" /><Skel className="h-3.5 w-6" /></div>)}</div>;
  return (
    <main role="status" aria-label={note || "Loading your Studio"} className="mx-auto flex max-w-[1400px] flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end gap-4"><div className="flex flex-col gap-2"><Skel className="h-3.5 w-28" /><Skel className="h-9 w-72 max-w-full" /><Skel className="h-3.5 w-56" /></div><span className="ml-auto flex gap-2"><Skel className="h-10 w-36 rounded-full" /><Skel className="h-10 w-40 rounded-lg" /></span></div>
      {note && <p className="-mt-3 text-sm text-ink-400">{note}…</p>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="card flex flex-col gap-2 rounded-2xl p-5"><Skel className="h-3.5 w-24" /><Skel className="h-9 w-14" /><Skel className="h-3 w-36" /></div>)}</div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">{card(5, true)}{card(4, false)}</div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">{card(6, true)}{card(3, false)}</div>
    </main>
  );
}
/** Settings' shape while it loads: the section menu down the left, then cards of fields. */
/** The outline of one Settings section while it loads, in that section's own shape: Overview (what needs you, then the
 *  board of tiles), All settings (a dense list), Studio map, Website flows, History, Customize (controls beside a preview),
 *  and cards for every other section. */
export function SkelSettingsBody({ tab = "", label = "Loading settings" }: { tab?: string; label?: string }) {
  const card = "card flex flex-col gap-3 p-5", line = (w: string, h = "h-3") => <Skel className={`${h} ${w}`} />;
  const body = tab === "overview" || tab === "" ? <>
      <div className="card grid gap-5 p-5 md:grid-cols-[15rem_minmax(0,1fr)] md:items-center">
        <div className="flex flex-col items-center gap-2.5"><span className="block h-32 w-32 overflow-hidden rounded-full"><Skel className="h-full w-full" /></span>{line("w-40", "h-5")}{line("w-48")}</div>
        <div className="flex flex-col gap-2.5">{line("w-24")}{[0, 1].map((i) => <div key={i} className="flex items-center gap-3 rounded-xl border border-ink-700 px-3.5 py-3"><Skel className="h-2.5 w-2.5 rounded-full" /><div className="flex flex-1 flex-col gap-2">{line("w-1/2", "h-3.5")}{line("w-3/4")}</div><Skel className="h-8 w-24 rounded-lg" /></div>)}<div className="flex gap-1.5"><Skel className="h-6 w-28 rounded-full" /><Skel className="h-6 w-36 rounded-full" /></div></div>
      </div>
      <div className="flex flex-col gap-3 sm:hidden">{[4, 4, 3].map((n, g) => <div key={g} className="flex flex-col gap-1.5">{line("ml-2 w-20")}<div className="card flex flex-col divide-y divide-ink-700 p-0">{Array.from({ length: n }, (_, i) => <div key={i} className="flex min-h-[3.25rem] items-center gap-3 px-3"><Skel className="h-[30px] w-[30px] rounded-lg" /><div className="flex flex-1 flex-col gap-1.5">{line("w-1/3", "h-3.5")}{line("w-2/3")}</div></div>)}</div></div>)}</div>
      <div className="hidden gap-3 sm:grid sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 15 }, (_, i) => <div key={i} className={`card flex min-h-[7.25rem] flex-col gap-2 p-4 ${i === 1 || i === 11 ? "sm:col-span-2" : ""}`}><div className="flex items-center gap-2.5"><Skel className="h-6 w-6 rounded-lg" />{line("w-28", "h-3.5")}</div>{i === 1 || i === 11 ? <div className="mt-1 flex items-center gap-3"><Skel className="h-12 w-12 rounded-xl" /><div className="flex flex-1 flex-col gap-2">{line("w-40", "h-4")}{line("w-32")}</div></div> : <div className="mt-auto flex flex-col gap-1.5">{line("w-11/12")}{line("w-2/3")}</div>}</div>)}</div>
    </>
    : tab === "all" ? <div className="card flex flex-col overflow-hidden p-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-ink-700 px-4 py-3">{line("w-28", "h-4")}{[56, 72, 104, 88, 72].map((w, i) => <span key={i} style={{ width: w }}><Skel className="h-7 w-full rounded-lg" /></span>)}<Skel className="ml-auto h-8 w-full rounded-lg sm:w-48" /></div>
        <div className="grid lg:grid-cols-[minmax(0,1fr)_19rem]"><div>{Array.from({ length: 14 }, (_, i) => i % 5 === 0 ? <div key={i} className="flex items-center gap-2 border-b border-ink-800 bg-ink-950/40 px-4 py-2"><Skel className="h-[18px] w-[18px] rounded" />{line("w-32")}</div> : <div key={i} className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1.2fr)_5rem] items-center gap-3 border-b border-ink-800 px-4 py-2.5">{line(["w-1/2", "w-2/3", "w-2/5", "w-3/5"][i % 4], "h-3.5")}{line(["w-1/3", "w-1/2", "w-1/4"][i % 3])}{line("w-12")}</div>)}</div>
          <div className="hidden flex-col gap-3 border-l border-ink-700 p-4 lg:flex">{line("w-28")}{line("w-48", "h-5")}{[0, 1, 2].map((i) => <div key={i} className="flex gap-3 border-t border-ink-700 pt-2.5">{line("w-16")}{line("w-32")}</div>)}<Skel className="h-10 w-full rounded-lg" /></div></div>
      </div>
    : tab === "map" ? <>{line("w-3/4")}<div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_19rem]"><div className="card relative hidden overflow-hidden p-0 xl:block" style={{ aspectRatio: "1000 / 640" }}>{[[2, 4], [2, 20], [2, 36], [2, 52], [2, 68], [2, 84], [39.5, 6], [39.5, 47], [39.5, 78], [77, 17], [77, 39], [77, 61], [77, 81]].map(([x, y], i) => <span key={i} className="absolute" style={{ left: x + "%", top: y + "%", width: "21%", height: "10%" }}><Skel className="h-full w-full rounded-2xl" /></span>)}</div>
        <div className="flex flex-col gap-2 xl:hidden">{Array.from({ length: 6 }, (_, i) => <div key={i} className="flex flex-col gap-2 rounded-xl border border-ink-700 px-3.5 py-3">{line("w-40", "h-4")}{line("w-11/12")}{line("w-2/3")}</div>)}</div>
        <div className={`${card} hidden xl:flex`}><div className="flex items-center gap-2.5"><Skel className="h-8 w-8 rounded-lg" /><div className="flex flex-1 flex-col gap-2">{line("w-36", "h-4")}{line("w-24")}</div></div>{line("w-28")}{line("w-full")}{line("w-5/6")}{line("w-28")}{line("w-full")}<Skel className="h-10 w-full rounded-lg" /></div></div></>
    : tab === "flows" ? <>{line("w-11/12")}<div className="flex flex-wrap items-center gap-2"><Skel className="h-10 w-80 max-w-full rounded-xl" /><Skel className="h-9 w-24 rounded-lg" /><Skel className="h-9 w-24 rounded-lg" /><Skel className="ml-auto h-10 w-32 rounded-xl" /></div><Skel className="h-16 w-full rounded-xl" />
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_21rem]"><div className={card}>{line("w-44", "h-5")}{Array.from({ length: 7 }, (_, i) => <div key={i} className="flex items-center gap-3 rounded-xl border border-ink-700 px-3 py-2.5"><Skel className="h-4 w-3" /><Skel className="h-6 w-6 rounded-full" /><Skel className="h-7 w-7 rounded-lg" /><div className="flex flex-1 flex-col gap-1.5">{line(["w-32", "w-40", "w-28", "w-36"][i % 4], "h-3.5")}{line("w-1/2")}</div><Skel className="hidden h-8 w-40 rounded-lg sm:block" /><Skel className="h-8 w-24 rounded-lg" /></div>)}</div>
          <div className="flex flex-col gap-4">{[4, 5, 6].map((n, c) => <div key={c} className={card}>{line("w-36", "h-4")}{Array.from({ length: n }, (_, i) => c === 0 ? <div key={i} className="flex flex-col gap-1.5 rounded-xl border border-ink-700 px-3 py-2.5">{line("w-1/2", "h-3.5")}{line("w-5/6")}</div> : <div key={i} className="flex items-center gap-2"><Skel className="h-3 w-3 rounded-full" />{line(["w-5/6", "w-2/3", "w-3/4"][i % 3])}</div>)}</div>)}</div></div></>
    : tab === "history" ? <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]"><div className={card}>{line("w-36", "h-5")}{line("w-11/12")}{line("w-2/3")}{[3, 2].map((n, d) => <div key={d} className="flex flex-col gap-2">{line("w-20")}<div className="flex flex-col gap-2 border-l-2 border-ink-700 pl-4">{Array.from({ length: n }, (_, i) => <div key={i} className="flex flex-col gap-2 rounded-xl border border-ink-700 px-3.5 py-3"><div className="flex items-center gap-2.5">{line("w-40", "h-4")}<Skel className="h-5 w-12 rounded-full" /><span className="flex-1" />{line("w-24")}</div>{line("w-1/2")}<Skel className="h-8 w-16 rounded-lg" /></div>)}</div></div>)}</div>
        <div className={card}>{line("w-40", "h-5")}{line("w-full")}{line("w-2/3")}<Skel className="h-10 w-full rounded-lg" /><Skel className="h-12 w-full rounded-xl" /><Skel className="h-10 w-full rounded-lg" /></div></div>
    : tab === "customize" ? <><div className={card}>{line("w-44", "h-4")}<div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]"><div className="flex flex-col gap-4">{line("w-24")}<Skel className="h-10 w-full rounded-lg" /><div className="flex items-center gap-3"><Skel className="h-16 w-16 rounded-xl" /><Skel className="h-8 w-36 rounded-lg" /></div>{line("w-24")}<Skel className="h-9 w-32 rounded-lg" />{line("w-28")}<div className="grid gap-2 sm:grid-cols-2">{Array.from({ length: 6 }, (_, i) => <Skel key={i} className="h-16 rounded-xl" />)}</div></div>
          <div className="flex flex-col gap-3 rounded-2xl border border-ink-700 p-3"><div className="flex items-center gap-2">{line("w-24", "h-4")}<Skel className="ml-auto h-8 w-32 rounded-lg" /><Skel className="h-8 w-36 rounded-lg" /></div><Skel className="h-12 w-full rounded-xl" /><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skel key={i} className="h-16 rounded-xl" />)}</div><div className="grid gap-2 sm:grid-cols-[1.4fr_1fr]"><Skel className="h-36 rounded-xl" /><Skel className="h-36 rounded-xl" /></div><div className="flex items-center gap-2 border-t border-ink-700 pt-3">{line("w-1/2")}<Skel className="ml-auto h-8 w-20 rounded-lg" /><Skel className="h-8 w-36 rounded-lg" /></div></div></div></div>
        {[0, 1].map((i) => <div key={i} className={card}>{line("w-40", "h-4")}{line("w-4/5")}<Skel className="h-10 w-full rounded-lg" /></div>)}</>
    : <>{line("w-3/4")}<div className="fit-cols gap-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className={card}><Skel className="h-4 w-40" /><Skel className="h-3 w-4/5" /><Skel className="h-10 w-full rounded-lg" /><Skel className="h-10 w-full rounded-lg" /><Skel className="h-9 w-24 rounded-lg" /></div>)}</div></>;
  return <div role="status" aria-label={label} className="flex min-w-0 flex-col gap-4">{body}</div>;
}
/** The whole Settings screen while the Studio loads: the menu as it is now (the find box, Overview and its neighbours, then
 *  four groups of sections each with its mark), and the outline of the section that is opening. */
export function SkelSettings({ note, tab }: { note?: string; tab?: string }) {
  return (
    <main className="mx-auto w-full max-w-[1680px] px-4 pb-20 pt-8 sm:px-6 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start lg:gap-8">
      <aside className="flex flex-col gap-4 lg:card lg:p-4" aria-hidden>
        <Skel className="h-8 w-32" />{note && <p className="text-sm text-ink-400">{note}…</p>}
        <Skel className="h-10 w-full rounded-lg" />
        <div className="hidden gap-1 border-b border-ink-700 pb-2 sm:flex lg:hidden">{Array.from({ length: 7 }, (_, i) => <Skel key={i} className="h-7 w-20 rounded-lg" />)}</div>
        <div className="hidden flex-col lg:flex">{[3, 4, 4, 4, 4].map((n, g) => <div key={g} className="flex flex-col gap-1">{g > 0 && <Skel className="mb-1 ml-2 mt-3.5 h-2.5 w-20" />}{Array.from({ length: n }, (_, i) => <div key={i} className="flex items-center gap-2.5 px-2 py-1.5"><Skel className="h-6 w-6 rounded-lg" /><Skel className={`h-3.5 ${["w-20", "w-28", "w-24", "w-32"][(g + i) % 4]}`} /></div>)}</div>)}</div>
      </aside>
      <div className="mt-4 min-w-0 lg:mt-0"><SkelSettingsBody tab={tab} label={note || "Loading settings"} /></div>
    </main>
  );
}
/** Before anyone has signed in: a plain loader (the logo in a turning ring) on a dark, blurred backdrop. The page's
 *  outlines (skeletons) are for people who are in: shown before sign-in they give away a layout the visitor can't use yet. */
export function PreLoader({ label = "Loading" }: { label?: string }) {
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-black/55 backdrop-blur-xl" role="status" aria-live="polite" aria-label={label}>
      <div className="flex flex-col items-center gap-4 px-8 py-7 text-white">
        <span className="relative grid h-20 w-20 place-items-center">
          <span className="absolute inset-0 rounded-full border-[3px] border-white/15" />
          <span className="absolute inset-0 animate-spin rounded-full border-[3px] border-transparent border-t-brand-400 border-r-brand-400/60" style={{ animationDuration: ".9s" }} />
          <span style={{ animation: "busyPulse 1.6s ease-in-out infinite" }}><Logo size={18} /></span>
        </span>
        <b className="max-w-[18rem] text-center text-[15px] text-white">{label}…</b>
      </div>
    </div>
  );
}
/** The editor's shape while a site opens. It opens on Home, so this is Home's shape: the top bar, the menu (search, Home,
 *  the headings with their icons), then the greeting, the row of numbers and three columns of cards. */
export function SkelEditor({ note }: { note?: string }) {
  const card = (rows: number, key: number, form = false) => (
    <div key={key} className="card flex flex-col gap-3.5 p-5">
      <Skel className="h-4 w-36" /><Skel className="h-3 w-52 max-w-full opacity-70" />
      {form ? Array.from({ length: rows }, (_, i) => <div key={i} className="flex flex-col gap-2"><Skel className="h-3 w-24 opacity-70" /><Skel className={`${i === rows - 1 ? "h-20" : "h-11"} w-full rounded-lg`} /></div>)
        : Array.from({ length: rows }, (_, i) => <div key={i} className="flex items-center gap-3 py-1"><Skel className="h-5 w-5 rounded-md" /><div className="flex min-w-0 flex-1 flex-col gap-1.5"><Skel className={`h-3.5 ${i % 2 ? "w-32" : "w-40"} max-w-full`} /><Skel className="h-2.5 w-24 opacity-60" /></div></div>)}
    </div>
  );
  return (
    <div role="status" aria-label={note || "Opening the editor"} className="flex min-h-screen flex-col">
      <div className="flex items-center gap-3 border-b border-ink-700 px-4 py-3"><Skel className="h-8 w-8 rounded-lg" /><Skel className="h-5 w-40" />{note && <span className="text-sm text-ink-400">{note}…</span>}<span className="ml-auto flex gap-2"><Skel className="h-9 w-24 rounded-lg" /><Skel className="h-9 w-20 rounded-lg" /><Skel className="h-9 w-32 rounded-lg" /></span></div>
      <div className="flex min-h-0 flex-1">
        <div className="hidden w-60 flex-none flex-col gap-2 border-r border-ink-700 p-3 md:flex">
          <Skel className="h-9 w-full rounded-lg" /><Skel className="h-9 w-full rounded-lg opacity-80" />
          {Array.from({ length: 9 }, (_, i) => <div key={i} className="flex items-center gap-3 px-2.5 py-2"><Skel className="h-5 w-5 rounded-md" /><Skel className={`h-3.5 ${i % 3 === 0 ? "w-24" : i % 3 === 1 ? "w-32" : "w-28"}`} /></div>)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-5 px-4 py-6 sm:px-6">
            <div className="flex flex-col gap-2.5"><Skel className="h-8 w-56" /><Skel className="h-3.5 w-96 max-w-full" /></div>
            <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>{Array.from({ length: 3 }, (_, i) => <div key={i} className="card flex flex-col gap-2.5 p-5"><Skel className="h-7 w-14" /><Skel className="h-3.5 w-36" /></div>)}</div>
            <div className="grid items-start gap-4 lg:grid-cols-3">
              <div className="flex min-w-0 flex-col gap-4">{card(3, 0, true)}</div>
              <div className="flex min-w-0 flex-col gap-4">{card(4, 0)}{card(3, 1)}</div>
              <div className="flex min-w-0 flex-col gap-4">{card(5, 0)}{card(3, 1)}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
/** A slim progress bar. value: 0–100, or null while the amount isn't known yet (it then shows a moving stripe). */
export function ProgressBar({ value, label, tone = "run", detail }: { value: number | null; label: string; tone?: "run" | "ok" | "bad"; detail?: string }) {
  const v = value == null ? null : Math.max(0, Math.min(100, Math.round(value)));
  const fill = tone === "ok" ? "bg-emerald-400" : tone === "bad" ? "bg-rose-400" : "bg-brand-400";
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} {...(v == null ? {} : { "aria-valuenow": v })} className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-ink-700">
          {v == null ? <div className={`h-full w-1/3 animate-pulse rounded-full ${fill}`} /> : <div className={`h-full rounded-full ${fill} transition-[width] duration-300 ease-out`} style={{ width: v + "%" }} />}
        </div>
        {v != null && <span className="w-9 shrink-0 text-right text-[11px] tabular-nums text-ink-400">{v}%</span>}
      </div>
      {detail && <p className="truncate text-[12px] text-ink-400" role="status">{detail}</p>}
    </div>
  );
}
/** How far along a step message is, for the messages that say "3 of 12" (lo–hi is the stretch that step covers). */
export function partOf(text: string, lo: number, hi: number): number {
  const m = /(\d+) of (\d+)/.exec(text || ""); if (!m || !+m[2]) return lo;
  return lo + (hi - lo) * Math.min(1, +m[1] / +m[2]);
}
export function StepLoader({ title, steps, at, detail }: { title: string; steps: string[]; at: number; detail?: string }) {
  // Each finished step counts fully; the current one creeps forward (up to 90% of its share) while it runs.
  const share = 100 / Math.max(1, steps.length), floor = Math.min(100, at * share);
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const i = setInterval(() => setPct((p) => { const cap = at >= steps.length ? 100 : floor + share * 0.9; const target = Math.max(p, floor); return Math.min(cap, target + (cap - target) * 0.08 + (target < floor ? 0 : 0.2)); }), 60);
    return () => clearInterval(i);
  }, [at, steps.length]);
  const n = Math.round(Math.max(pct, floor));
  return (
    <div className="flex w-[min(420px,calc(100vw-48px))] flex-col gap-3" role="status" aria-live="polite">
      <div className="flex items-end justify-between gap-3">
        <span className="flex items-center gap-2.5 text-[15px] font-extrabold text-ink-100">{logoLoaderOn() && <Logo size={10} />}{title}</span>
        <span className="font-mono text-2xl font-bold tabular-nums text-ink-100" aria-label={`${n} percent`}>{n}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-ink-700"><div className="h-full rounded-full bg-brand-400 transition-[width] duration-150" style={{ width: `${n}%` }} /></div>
      <ol className="flex flex-col gap-1 text-[13px]">
        {steps.map((s, i) => (
          <li key={i} className={i < at ? "text-ink-400" : i === at ? "text-ink-100" : "text-ink-600"}>
            <span className="inline-block w-5 font-mono">{i < at ? "✓" : i === at ? "›" : "·"}</span>{s}{i === at && detail ? <span className="text-ink-400"> · {detail}</span> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Logo({ size = 12 }: { size?: number }) {
  const h = Math.round(size * 2);
  return (
    <span className="inline-grid flex-none place-items-center rounded-md bg-white shadow-sm" style={{ width: h, height: h }} aria-hidden>
      <img src={MARK_URI} alt="" className="block" style={{ height: Math.round(h * 0.78), width: "auto" }} />
    </span>
  );
}

export function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-3 border-dashed px-6 py-14 text-center">
      <Logo size={16} />
      <h3 className="font-display text-xl font-extrabold">{title}</h3>
      <p className="max-w-md text-sm text-ink-300">{body}</p>
      {action}
    </div>
  );
}

/** "DIY": a project made from a DIY Studio submission (royal blue, beside the project's name), followed by its number
 *  (DIY_0001) as a second, outlined pill in the same blue. */
export function DiyPill({ code, className = "" }: { code?: string; className?: string }) {
  const pill = "inline-flex flex-none items-center rounded-full px-2 py-0.5 align-middle text-[10.5px] font-extrabold leading-none tracking-wider";
  return (
    <span className={`inline-flex flex-none items-center gap-1 ${className}`} title={code ? `Made from DIY submission ${code}` : "Made from a DIY submission"}>
      <span className={`${pill} uppercase text-white`} style={{ background: "#4169E1", border: "1px solid #4169E1" }}>DIY</span>
      {code && <span className={`${pill} font-mono`} style={{ color: "#6585f0", border: "1px solid #4169E1", background: "rgba(65,105,225,.12)" }}>{code}</span>}
    </span>
  );
}
