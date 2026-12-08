import { useEffect, useState } from "react";

/** A toolbar whose buttons are all the same width: the widest one's. Only on laptop-size screens and up (1024px); on a
 *  phone the buttons keep their own width and wrap. Re-measured when the buttons or their labels change. */
export function useEqualButtons<T extends HTMLElement>() {
  // A callback ref: the bar may appear after the page first renders (while a project loads, say).
  const [el, setEl] = useState<T | null>(null);
  useEffect(() => {
    if (!el) return;
    let raf = 0;
    const run = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const all = Array.from(el.querySelectorAll<HTMLElement>(".btn"));
        all.forEach((b) => { b.style.minWidth = ""; b.style.justifyContent = ""; });
        if (innerWidth < 1024) return;
        const shown = all.filter((b) => b.offsetParent !== null && !b.closest("[data-eq-skip]"));
        const w = Math.ceil(Math.max(0, ...shown.map((b) => b.getBoundingClientRect().width)));
        if (w) shown.forEach((b) => { b.style.minWidth = w + "px"; b.style.justifyContent = "center"; });
      });
    };
    run();
    const mo = new MutationObserver(run);
    mo.observe(el, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class", "disabled", "aria-pressed", "aria-busy"] });
    addEventListener("resize", run);
    return () => { mo.disconnect(); removeEventListener("resize", run); cancelAnimationFrame(raf); };
  }, [el]);
  return setEl;
}
