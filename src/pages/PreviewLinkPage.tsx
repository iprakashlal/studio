// #/preview/<key>: a project's preview link. It opens the site itself, full width at the top of the window (no frame,
// no Studio bar): the template's own page with ?pv=<key>, where templates/pv.js fills it with the draft as last saved.
// No sign-in (the link is the key) and never listed by search engines (lib/previewlink.ts).
import { useEffect, useState } from "react";
import type { StudioHostCfg } from "../lib/studiohost";
import { TEMPLATES } from "../schema";
import { STUDIO_BUILD } from "../build-info";
import { pvOpen } from "../lib/previewlink";
import { setIndexable } from "../lib/robots";
import { useBrand } from "../lib/brand";

export function PreviewLinkPage({ token, host }: { token: string; host: StudioHostCfg | null }) {
  const b = useBrand();
  const api = host?.kind === "cloudflare" ? host.api : "";
  const [err, setErr] = useState("");
  useEffect(() => {
    setIndexable(false);
    document.title = "Preview · " + b.name;
    if (!api) { setErr("This Studio can't show preview links."); return; }
    pvOpen(api, token).then((r) => {
      const tpl = TEMPLATES[r.template];
      if (!tpl) { setErr("This preview link doesn't work. Ask for a new one."); return; }
      location.replace(`templates/${tpl.id}/index.html?pv=${token}&v=${STUDIO_BUILD.id}`);
    }).catch((e) => setErr(e?.message || "Couldn't open the preview."));
  }, [api, token]);
  if (err) return <div className="grid min-h-screen place-items-center bg-ink-950 p-6"><div className="card max-w-md p-6 text-center"><h1 className="text-lg font-extrabold">Preview</h1><p role="alert" className="mt-2 text-sm text-ink-300">{err}</p></div></div>;
  return <div className="grid min-h-screen place-items-center bg-ink-950 text-sm text-ink-300">Opening the preview…</div>;
}
