// #/preview/<key>: a project's preview link. It opens the site itself, full width at the top of the window (no frame,
// no Studio bar): the template's own page with ?pv=<key>, where templates/pv.js fills it with the draft as last saved.
// No sign-in (the link is the key) and never listed by search engines (lib/previewlink.ts).
import { useEffect, useState } from "react";
import type { StudioHostCfg } from "../lib/studiohost";
import { TEMPLATES } from "../schema";
import { STUDIO_BUILD } from "../build-info";
import { pvOpen } from "../lib/previewlink";
import { setIndexable } from "../lib/robots";
import { BrandMark, useBrand } from "../lib/brand";
import { Logo } from "../ui/kit";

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
  // White, like a site: the Studio's logo above "Preview" and what's wrong (or that it's opening).
  return (
    <div className="grid min-h-screen place-items-center p-6 text-center" style={{ background: "#fff", color: "#111827" }}>
      <div className="flex max-w-md flex-col items-center">
        <BrandMark size={56} fallback={<Logo size={28} />} />
        <h1 className="mt-4 text-xl font-extrabold" style={{ color: "#111827" }}>Preview</h1>
        {err ? <p role="alert" className="mt-2 text-[15px]" style={{ color: "#4b5563" }}>{err}</p> : <p className="mt-2 text-[15px]" style={{ color: "#4b5563" }}>Opening the preview…</p>}
      </div>
    </div>
  );
}
