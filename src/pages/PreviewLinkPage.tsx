// #/preview/<key>: a project's preview link, as a visitor sees it. The draft as last saved, full screen, with a thin bar
// saying what it is. No sign-in (the link is the key) and never listed by search engines (lib/previewlink.ts).
import { useEffect, useMemo, useState } from "react";
import type { StudioHostCfg } from "../lib/studiohost";
import { TEMPLATES } from "../schema";
import { Preview } from "../editor/Preview";
import { loadMergeBase } from "../lib/exporter";
import { merge } from "../lib/util";
import { pvAssets, pvOpen } from "../lib/previewlink";
import { setIndexable } from "../lib/robots";
import { BrandMark, useBrand } from "../lib/brand";
import { Logo } from "../ui/kit";

const when = (iso: string) => { try { return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }); } catch { return ""; } };

export function PreviewLinkPage({ token, host }: { token: string; host: StudioHostCfg | null }) {
  const b = useBrand();
  const api = host?.kind === "cloudflare" ? host.api : "";
  const [pv, setPv] = useState<{ name: string; template: string; updated_at: string; content: any } | null>(null), [err, setErr] = useState("");
  useEffect(() => {
    setIndexable(false);
    document.title = "Preview · " + b.name;
    if (!api) { setErr("This Studio can't show preview links."); return; }
    pvOpen(api, token).then(async (r) => { const base = await loadMergeBase(r.template).catch(() => ({})); setPv({ ...r, content: merge(base, r.content || {}) }); document.title = `${r.name} · Preview`; })
      .catch((e) => setErr(e?.message || "Couldn't open the preview."));
  }, [api, token]);
  const tpl = pv ? TEMPLATES[pv.template] : null;
  const assets = useMemo(() => (pv && api ? pvAssets(api, token, pv.content) : {}), [pv, api, token]);
  if (err) return <div className="grid min-h-screen place-items-center bg-ink-950 p-6"><div className="card max-w-md p-6 text-center"><h1 className="text-lg font-extrabold">Preview</h1><p role="alert" className="mt-2 text-sm text-ink-300">{err}</p></div></div>;
  if (!pv || !tpl) return <div className="grid min-h-screen place-items-center bg-ink-950 text-sm text-ink-300">Opening the preview…</div>;
  return (
    <div className="flex h-screen min-h-0 flex-col bg-ink-950">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-ink-700 bg-ink-900 px-3 py-2 sm:px-4">
        <span className="flex items-center gap-2 font-extrabold"><BrandMark fallback={<Logo />} />{b.name}</span>
        <span className="min-w-0 flex-1 truncate text-sm text-ink-300">Preview: <b className="text-ink-100">{pv.name}</b></span>
        <span className="chip text-[12px]" title="The preview changes each time the site is saved in the Studio">Last saved {when(pv.updated_at)}</span>
      </header>
      <div className="flex min-h-0 flex-1 flex-col"><Preview tpl={tpl} base={`templates/${tpl.id}/`} content={pv.content} version={1} assets={assets} editable={false} /></div>
    </div>
  );
}
