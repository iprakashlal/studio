// Tooltips and form messages in the Studio's own colours, instead of the browser's grey boxes.
//  · A field that isn't filled in right shows its message under it (the browser's own text, in the page's language).
//  · An element with a title shows it on hover or keyboard focus, after a short pause. While it shows, the title is kept
//    in data-tip (so the browser's own box doesn't show as well) and put back after.
// Both follow the light or dark look and the accent, because they are drawn from the interface's colour variables.

const CSS = `
.tt{position:fixed;z-index:2147483000;max-width:min(320px,calc(100vw - 16px));padding:7px 11px;border-radius:10px;font-family:inherit;font-size:12.5px;font-weight:600;line-height:1.4;
  background:rgb(var(--ink-900,22 26 36));color:rgb(var(--ink-100,236 238 244));border:1px solid rgb(var(--ink-700,60 66 84));
  box-shadow:0 10px 30px -12px rgb(0 0 0/.45);pointer-events:none;opacity:0;transform:translateY(3px);transition:opacity .14s,transform .14s}
.tt.on{opacity:1;transform:none}
.tt-bad{display:flex;gap:8px;align-items:flex-start;border-color:rgb(var(--brand-500,91 124 255)/.6)}
.tt-bad i{flex:none;display:grid;place-items:center;width:18px;height:18px;border-radius:6px;background:rgb(var(--brand-500,91 124 255));color:#fff;font-size:12px;font-weight:800;line-height:1;font-style:normal}
@media(prefers-reduced-motion:reduce){.tt{transition:none}}
`;

let el: HTMLDivElement | null = null, hideAt = 0, showAt = 0, tipOn: HTMLElement | null = null;

function box(): HTMLDivElement {
  if (el) return el;
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  el = document.createElement("div"); el.className = "tt"; el.setAttribute("role", "tooltip"); el.id = "theme-tip"; document.body.appendChild(el);
  return el;
}
/** Puts the tip under `at` (above when there's no room), kept on screen. */
function place(at: Element) {
  const t = box(), r = at.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight, gap = 8;
  const top = r.bottom + gap + h > innerHeight ? r.top - gap - h : r.bottom + gap;
  t.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + "px"; t.style.top = Math.max(8, top) + "px";
}
function show(at: Element, text: string, bad: boolean, ms: number) {
  const t = box(); clearTimeout(hideAt);
  t.className = "tt" + (bad ? " tt-bad" : "");
  t.textContent = ""; if (bad) { const i = document.createElement("i"); i.textContent = "!"; t.appendChild(i); }
  t.appendChild(document.createTextNode(text));
  place(at); requestAnimationFrame(() => t.classList.add("on"));
  if (ms) hideAt = window.setTimeout(hide, ms);
}
function hide() { clearTimeout(hideAt); clearTimeout(showAt); el?.classList.remove("on"); if (tipOn) { tipOn.title = tipOn.dataset.tip || ""; delete tipOn.dataset.tip; tipOn = null; } }

/** Shows a field's own message in the same way as the browser's checks (for checks of our own, such as a code's length). */
export function tellField(id: string, text: string) {
  const f = document.getElementById(id) as HTMLInputElement | null; if (!f) return false;
  f.setCustomValidity(text); f.reportValidity(); return true;
}

export function startThemeTips() {
  const from = (n: EventTarget | null) => (n instanceof Element ? (n.closest("[title]:not([title=''])") as HTMLElement | null) : null);
  // Titles: on hover with a mouse, or on keyboard focus.
  const start = (t: HTMLElement) => {
    if (t === tipOn) return; hide();
    tipOn = t; t.dataset.tip = t.title; t.title = "";
    showAt = window.setTimeout(() => { if (tipOn === t && t.isConnected) show(t, t.dataset.tip || "", false, 0); }, 450);
  };
  addEventListener("pointerover", (e) => { if (e.pointerType !== "mouse") return; const t = from(e.target); if (t) start(t); else if (tipOn) hide(); }, true);
  addEventListener("pointerout", (e) => { if (tipOn && !tipOn.contains(e.relatedTarget as Node)) hide(); }, true);
  addEventListener("focusin", (e) => { const t = from(e.target); if (t && (e.target as Element).matches(":focus-visible")) start(t); }, true);
  addEventListener("focusout", () => { if (tipOn) hide(); }, true);
  addEventListener("pointerdown", hide, true);
  addEventListener("scroll", () => { if (tipOn) hide(); }, true);
  // Form messages: the first field that isn't right, once per try, until it's typed in.
  let shown = 0;
  addEventListener("invalid", (e) => {
    const f = e.target as HTMLInputElement; e.preventDefault();
    const now = Date.now(); if (now - shown < 120) return; shown = now;
    hide(); f.focus(); show(f.closest(".diy-field,.diy-join") || f, f.validationMessage, true, 4500);
    const off = () => { f.setCustomValidity(""); hide(); f.removeEventListener("input", off); };
    f.addEventListener("input", off);
  }, true);
}
