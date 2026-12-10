// A part of the editor whose settings come from the Studio's Project defaults: a switch to use them (the fields then
// show the Studio's values and can't be changed here) or to make this site's own (the fields open, starting from them).
// In the Studio it is a switch; on the site's own admin page it is a choice of Standard or Custom.
import { useId, type ReactNode } from "react";
import { PD_LABEL, applySection, setFollow, type PdId } from "../lib/projdefaults";
import { Toggle } from "../ui/kit";

/** Sections the site's own admin page can never make its own: what its package includes. */
const SITE_FIXED: PdId[] = ["adminfeat"];

export function DefaultsLock({ root, secs, onChange, children, site, quiet }: { root: any; secs: PdId[]; onChange: () => void; children: ReactNode | ((use: boolean) => ReactNode); site?: boolean; /** The switch is already shown higher up the page (another card of the same section). */ quiet?: boolean }) {
  const id = useId();
  const given: PdId[] = Array.isArray(root?.studioDefaults?.on) ? root.studioDefaults.on : [];
  const mine = secs.filter((s) => given.includes(s));
  if (!mine.length) return <>{typeof children === "function" ? children(false) : children}</>;
  const use = mine.every((s) => root?.defaultsOff?.[s] !== true);
  const names = mine.map((s) => PD_LABEL[s]).join(" and ");
  const body = typeof children === "function" ? children(use) : use ? <fieldset disabled className="flex min-w-0 flex-col gap-4 opacity-60" aria-label={`${names}: set by the Studio`}>{children}</fieldset> : children;
  const flip = (v: boolean) => { for (const s of mine) setFollow(root, s, v); if (v) for (const s of mine) applySection(root, s); onChange(); };
  if (quiet) return <div className="flex min-w-0 flex-col gap-4" data-defaults-quiet={mine.join(" ")}>{body}</div>;
  // The site's own admin page: the provider's settings are the Standard every site starts on, not a lock. The owner
  // chooses Standard (kept up to date by the provider, shown but not editable) or Custom (their own, starting from
  // the standard ones). What a package includes (Site admin features) is never the owner's to change.
  if (site) {
    const open = mine.filter((s) => !SITE_FIXED.includes(s));
    if (!open.length) return use ? <div className="flex flex-col gap-3" data-defaults-site={mine.join(" ")}>{body}</div> : <>{body}</>;
    const pick = (v: boolean) => { if (v !== use) flip(v); };
    return (
      <div className="flex flex-col gap-3" data-defaults-site={mine.join(" ")}>
        <div className="flex flex-col gap-1.5 rounded-xl border border-ink-700 bg-ink-900/60 p-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <b id={id} className="min-w-0 flex-1 text-[13px] text-ink-100">{names}</b>
            <div className="flex rounded-lg border border-ink-600 p-0.5 text-[12.5px]" role="radiogroup" aria-labelledby={id}>
              {([[true, "Standard"], [false, "Custom"]] as const).map(([v, t]) => <button key={t} type="button" role="radio" aria-checked={use === v} onClick={() => pick(v)} className={`rounded-md px-3 py-1 font-semibold ${use === v ? "bg-brand-500 text-white" : "text-ink-300"}`}>{t}</button>)}
            </div>
          </div>
          <span className="text-[12.5px] text-ink-400">{use ? "Standard: the settings your website's provider keeps for every site of this type. Choose Custom to set your own." : "Custom: your own settings for this website. Choosing Standard again replaces what is here with the provider's settings."}</span>
        </div>
        {body}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4" data-defaults={mine.join(" ")}>
      <div className={`flex flex-col gap-1.5 rounded-xl border p-2 ${use ? "border-brand-400/40 bg-brand-500/10" : "border-ink-700"}`}>
        <Toggle id={id} checked={use} onChange={flip} label={`Use the Studio's default · ${names}`} />
        <span className="px-1 text-[12.5px] text-ink-400">{use ? "Set by Settings → Project defaults for every site of this type. The site's own admin page shows it as Standard and can choose Custom to set its own. Switch off to give this site its own now." : `This site uses its own, and its admin page can edit it. Switch on to go back to the Studio's default (it replaces what is here).`}</span>
      </div>
      {body}
    </div>
  );
}

/** A run of fields set by the Studio: shown, not editable. */
export function Locked({ children }: { children: ReactNode }) {
  return <fieldset disabled className="flex min-w-0 flex-col gap-4 rounded-lg opacity-60" title="Set by the Studio's default">{children}</fieldset>;
}
