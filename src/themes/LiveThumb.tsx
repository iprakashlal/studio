// A theme's card picture: the theme's real page (its template, sample content, photos and theme), drawn small, so a card
// always shows the page it stands for. Used by the Theme gallery and the New project theme picker.
import { useEffect, useMemo, useRef, useState } from "react";
import { STUDIO_BUILD } from "../build-info";
import { withTheme } from "../lib/themepreview";
import { useKindPhotos } from "../lib/pictures";
import { TEMPLATES } from "../schema";
import type { Theme } from "./catalog";

/** A template's sample content (its content.json, prepared), loaded once per page. */
const SAMPLES: Record<string, Promise<any>> = {};
export function useTemplateSample(kind: string): any {
  const [c, setC] = useState<any>(null);
  useEffect(() => {
    if (!kind || !TEMPLATES[kind]) return;
    SAMPLES[kind] ||= fetch(`templates/${kind}/content.json`, { cache: "no-store" }).then((r) => r.json()).then((j) => { TEMPLATES[kind].prepare?.(j); return j; });
    let live = true; SAMPLES[kind].then((j) => { if (live) setC(j); }).catch(() => { delete SAMPLES[kind]; });
    return () => { live = false; };
  }, [kind]);
  return c;
}

/* ---------- live card pictures ----------
   Each card shows the theme's real page (the same template, sample content, photos and theme as the preview it opens), so
   the picture on the card is the page you get. A card loads its page when it comes near the screen (three at a time, so
   scrolling stays smooth), shows it once the page has drawn, and lets it go again when it is far off screen; the drawn
   swatch underneath shows until then. */
const THUMB_MAX = 3;
let thumbBusy = 0;
const thumbWait: (() => void)[] = [];
const thumbTake = (go: () => void) => { if (thumbBusy < THUMB_MAX) { thumbBusy++; go(); } else thumbWait.push(go); };
const thumbGive = () => { const n = thumbWait.shift(); if (n) n(); else thumbBusy = Math.max(0, thumbBusy - 1); };

export function LiveThumb({ kind, sample: given, theme, base }: { kind: string; sample?: any; theme: Theme; /** where the template's page is (default the Studio's copy; "" on a site's own admin page) */ base?: string }) {
  const own = useTemplateSample(given === undefined ? kind : "");
  const sample = given === undefined ? own : given;
  const box = useRef<HTMLDivElement>(null), frame = useRef<HTMLIFrameElement>(null);
  const [near, setNear] = useState(false), [slot, setSlot] = useState(false), [shown, setShown] = useState(false), [w, setW] = useState(0), [hgt, setH] = useState(0);
  const held = useRef(false);
  useKindPhotos(kind);
  useEffect(() => {
    const el = box.current; if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "300px 0px" });
    const ro = new ResizeObserver(([e]) => { setW(e.contentRect.width); setH(e.contentRect.height); });
    io.observe(el); ro.observe(el); return () => { io.disconnect(); ro.disconnect(); };
  }, []);
  // Ask for a loading slot when near; give it back when the page has drawn or the card goes away.
  const give = () => { if (held.current) { held.current = false; thumbGive(); } };
  useEffect(() => {
    if (!near || !sample) { setSlot(false); setShown(false); give(); return; }
    let live = true; thumbTake(() => { if (live) { held.current = true; setSlot(true); } else thumbGive(); });
    return () => { live = false; };
  }, [near, !!sample]);
  useEffect(() => () => give(), []);
  const content = useMemo(() => (sample ? withTheme(sample, kind as Parameters<typeof withTheme>[1], theme) : null), [sample, kind, theme]);
  useEffect(() => {
    if (!slot) return;
    let t = 0;
    const on = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.data?.type !== "cms:ready" || !content) return;
      frame.current?.contentWindow?.postMessage({ type: "cms:content", content, assets: {} }, location.origin);
      // the page's own entrance has played and its photos have come in
      clearTimeout(t); t = window.setTimeout(() => { setShown(true); give(); }, 1600);
    };
    addEventListener("message", on);
    const safety = window.setTimeout(give, 9000);
    return () => { removeEventListener("message", on); clearTimeout(t); clearTimeout(safety); };
  }, [slot, content]);
  const scale = w ? w / 1280 : 0.25;
  return (
    <div ref={box} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {slot && content && (
        <iframe ref={frame} name="cms-preview" title="" tabIndex={-1} src={`${base ?? `templates/${kind}/`}index.html?v=${STUDIO_BUILD.id}`}
          className="absolute left-0 top-0 origin-top-left border-0 transition-opacity duration-500"
          style={{ width: 1280, height: (hgt || 150) / scale, transform: `scale(${scale})`, opacity: shown ? 1 : 0, background: theme.colors.bg }} />
      )}
    </div>
  );
}

