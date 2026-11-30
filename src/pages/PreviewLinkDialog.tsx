// Project → Preview link: a private address showing the draft as last saved. Turn it on or off, copy or open it, or make
// a new one (the old one stops working). It is kept up to date on every save (ProjectView save → pvSave).
import { useEffect, useState } from "react";
import type { ProjectMeta } from "../lib/studio";
import { loadHostConfig } from "../lib/studiohost";
import { previewLink, pvGet, pvRenew, pvSave, pvToggle, type PreviewState } from "../lib/previewlink";
import { Modal, Toggle, useConfirm, useToast, SkelLines } from "../ui/kit";

const when = (iso: string) => { try { return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }); } catch { return ""; } };

export function PreviewLinkDialog({ project, draft, dirty, onState, onClose }: { project: ProjectMeta; draft: any; dirty: boolean; onState: (s: PreviewState) => void; onClose: () => void }) {
  const toast = useToast(), confirm = useConfirm();
  const [db, setDb] = useState<{ api: string; studio: string } | null | undefined>(undefined);
  const [st, setSt] = useState<PreviewState | undefined>(undefined), [busy, setBusy] = useState(""), [err, setErr] = useState("");
  useEffect(() => { loadHostConfig().then(async (h) => { const d = h && h.kind === "cloudflare" ? { api: h.api, studio: h.studio } : null; setDb(d); if (d) { try { setSt(await pvGet(d.api, d.studio, project.id)); } catch (e: any) { setErr(e?.message || "Couldn't read the preview link."); } } }).catch(() => setDb(null)); }, [project.id]);
  const set = (s: PreviewState) => { setSt(s); onState(s); };
  const run = async (what: string, f: () => Promise<void>) => { setBusy(what); setErr(""); try { await f(); } catch (e: any) { setErr(e?.message || "That didn't work. Try again."); } setBusy(""); };
  const turn = (on: boolean) => run("turn", async () => {
    if (!db) return;
    if (!st) set(await pvSave(db.api, db.studio, { project: project.id, name: project.name, template: project.template, content: draft, on: true }));
    else set(await pvToggle(db.api, db.studio, project.id, on));
    toast(on ? "Preview link on." : "Preview link off: it shows “turned off” until you turn it on again.");
  });
  const renew = () => run("renew", async () => {
    if (!db || !(await confirm("Make a new preview link?", "The current link stops working at once. Anyone who should still see the preview needs the new link.", "Make a new link"))) return;
    set(await pvRenew(db.api, db.studio, project.id)); toast("New link made: the old one no longer works.");
  });
  const link = st ? previewLink(st.token) : "", on = !!st?.on;
  const copy = () => navigator.clipboard?.writeText(link).then(() => toast("Link copied."), () => toast("Couldn't copy: select the link and copy it.", "bad"));
  return (
    <Modal title="Preview link" onClose={onClose} footer={<button type="button" className="btn" onClick={onClose}>Close</button>}>
      <p className="text-sm text-ink-300">A private link to this site as it is in the Studio, before you publish. Send it to your client or team: it shows the site as last saved, and updates each time you save. Search engines never list it.</p>
      {db === undefined ? <SkelLines n={3} /> : !db ? <p className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2.5 text-[13px] text-amber-100">Preview links need a Studio kept in Cloudflare (Settings → Hosting): the preview is kept in its database.</p> : <>
        <div className="card flex items-center gap-3 p-3.5">
          <div className="min-w-0 flex-1"><b className="text-ink-100">Preview link</b><p className="text-[12.5px] text-ink-400">{!st ? "Off. Turn it on to make the link." : on ? "On: anyone with the link can look at the site as last saved." : "Off: the link shows “turned off”."}</p></div>
          <Toggle id="pv-on" checked={on} onChange={(v) => { if (!busy) turn(v); }} label="Preview link on" />
        </div>
        {st && <div className={`flex flex-col gap-2 ${on ? "" : "opacity-60"}`}>
          <div className="flex items-stretch gap-1.5"><input className="input min-w-0 flex-1 py-1.5 font-mono text-[12px]" readOnly value={link} aria-label="Preview link" onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className="btn btn-sm" disabled={!on} onClick={copy}>Copy</button><a className={`btn btn-ghost btn-sm ${on ? "" : "pointer-events-none"}`} href={link} target="_blank" rel="noopener" aria-disabled={!on}>Open</a></div>
          <p className="text-[12.5px] text-ink-400">Last saved {when(st.updated_at)}.{dirty ? <b className="text-amber-200"> You have unsaved changes: save to update the preview.</b> : " It updates each time you save."}</p>
          <button type="button" className="btn btn-ghost btn-sm self-start" disabled={!!busy} onClick={renew}>Make a new link (the old one stops working)</button>
        </div>}
        {err && <p role="alert" className="text-[13px] text-red-300">{err}</p>}
      </>}
    </Modal>
  );
}
