// "Delete & remove": says exactly what will be deleted, asks for the name to be typed, then shows what was removed
// and what is left to delete by hand. Used for a project's live site and for a client Studio.
import { useState } from "react";
import type { TearResult } from "../lib/teardown";
import { Modal } from "../ui/kit";

export function TeardownDialog({ title, name, plan, keeps, run, onDone, onClose, force }: {
  title: string; /** Typed to confirm. */ name: string; plan: string[]; /** What stays. */ keeps: string;
  run: (step: (s: string) => void) => Promise<TearResult>; onDone: (r: TearResult) => Promise<void> | void; onClose: () => void;
  /** When some parts can't be removed (an account the Studio can no longer reach, a site already changed by hand), this
   *  takes the item out of the Studio anyway; what's still there is listed so it can be removed where it lives. */
  force?: { label: string; run: () => Promise<void> };
}) {
  const [copied, setCopied] = useState(false);
  const [typed, setTyped] = useState(""), [step, setStep] = useState(""), [res, setRes] = useState<TearResult | null>(null), [err, setErr] = useState("");
  const ok = typed.trim().toLowerCase() === name.trim().toLowerCase(), [forcing, setForcing] = useState(false);
  const stuck = !!force && ((res && res.failed.length > 0) || (!!err && !step));
  const doForce = async () => { setForcing(true); try { await force!.run(); onClose(); } catch (e: any) { setErr(e?.message || "Couldn't remove it from the Studio."); } setForcing(false); };
  const go = async () => {
    setErr(""); setStep("Starting");
    try { const r = await run(setStep); await onDone(r); setRes(r); }
    catch (e: any) { setErr(e?.message || "Something went wrong."); }
    setStep("");
  };
  return (
    <Modal title={title} onClose={step ? () => {} : onClose}
      footer={<>
        {stuck && <button type="button" className="btn btn-danger mr-auto" disabled={forcing} onClick={doForce}>{forcing ? "Removing…" : force!.label}</button>}
        {res ? <button type="button" className="btn btn-pri" onClick={onClose}>Done</button>
          : <><button type="button" className="btn" disabled={!!step} onClick={onClose}>Cancel</button><button type="button" className="btn btn-danger" disabled={!ok || !!step} onClick={go}>{step ? step + "…" : err ? "Try again" : "Delete & remove"}</button></>}
      </>}>
      {res ? (
        <div className="flex flex-col gap-3 text-sm" aria-label="Result">
          {res.done.length > 0 && <ul className="flex flex-col gap-1">{res.done.map((x) => <li key={x} className="text-emerald-300">✓ Removed: {x}</li>)}</ul>}
          {res.failed.length > 0 && <><b className="text-amber-200">Still there (delete these yourself where they live, or fix and press Delete &amp; remove again{force ? `, or ${force.label.toLowerCase()} below` : ""}):</b><ul className="flex flex-col gap-1">{res.failed.map((x) => <li key={x} className="text-amber-100">! {x}</li>)}</ul></>}
          {(res.notes || []).map((x) => <p key={x} className="text-ink-300">{x}</p>)}
          {!res.done.length && !res.failed.length && <p className="text-ink-300">There was nothing to remove.</p>}
        </div>
      ) : (
        <div className="flex flex-col gap-3 text-sm">
          <p className="rounded-lg border border-red-400/40 bg-red-400/5 px-3 py-2 text-red-100"><b>This can't be undone.</b> These are deleted for good, from the services themselves:</p>
          <ul className="list-disc space-y-1 pl-5 text-ink-200" aria-label="What will be deleted">{plan.map((x) => <li key={x}>{x}</li>)}</ul>
          <p className="text-ink-400">{keeps}</p>
          {/* The name copies with a click, so it can be pasted into the box below. */}
          <div className="flex flex-col gap-1.5"><span className="label">Type <button type="button" className="rounded px-1 font-bold text-ink-100 underline decoration-dotted underline-offset-4 hover:bg-ink-800/70" title="Copy" onClick={async () => { try { await navigator.clipboard.writeText(name); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* the browser said no: type it */ } }}>{name}</button>{copied ? <span className="ml-1 text-emerald-400" role="status">Copied</span> : null} to confirm</span>
            <input className="input" aria-label="Type the name to confirm" autoComplete="off" value={typed} disabled={!!step} onChange={(e) => setTyped(e.target.value)} /></div>
          {err && <p role="alert" className="text-red-300">{err}</p>}
        </div>
      )}
    </Modal>
  );
}
