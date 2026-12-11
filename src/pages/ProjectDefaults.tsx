// Settings → Project defaults: per website type, the wording and setup the Studio gives every project — email templates,
// Resend, WhatsApp & SMS, privacy policy, terms, cookie banner wording and payments. Content goes into each site's
// content at its next publish or Push updates; connections stay encrypted on the Studio's database and are used by every
// site on it that follows them. Each site's own admin page can switch a section off and keep its own.
import { InvoiceCard } from "./InvoiceCard";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { TEMPLATES } from "../schema";
import { SiteMenuEditor } from "./SiteMenuEditor";
import { ThemeDrawer, ThemeGallery } from "../themes/ThemeGallery";
import { THEMES } from "../themes/catalog";
import { limitThemes } from "../themes/limit";
import { themeCode } from "../themes/codes";
import { Ctx, FieldView, type EditorCtx } from "../editor/fields";
import { ADMIN_ALLOW, ADMIN_PARTS, PKGS, pkgThemeList, stdTier, THEME_CAPS, adminFeatures, capLabel, defaultPkg, inPackage, themeCap, tierOf, type Pkg, LEGAL_PH, PD_CONN, PD_KINDS, PD_SECTIONS, cleanPdefs, fillStandard, legalTemplate, ownsOf, pdBase, pdCards, secOn, splitFields, pdSections, pdSeed, type PdId, type ProjectDefaults } from "../lib/projdefaults";
import { clone } from "../lib/util";
import type { Studio, StudioIndex } from "../lib/studio";
import { MailForm, StudioMailForm, SmsForm, WhatsAppForm, useStudioWhere, type Where } from "./Connections";
import { Toggle, useToast } from "../ui/kit";
import { GENES, allowedOf, cleanDnaPrefs, dnaPrefs, newSeed, setDnaPrefs, type Dna, type DnaPrefs, type GeneKey } from "../themes/dna";
import { putDna, siteDnaFor } from "../themes/dnapos";
import { anyThemeById } from "../themes/codes";
import { readDesignSettings, writeDesignSettings } from "../lib/designs";
import { pushPref } from "../lib/prefs";
import { RichEditor } from "../editor/RichEditor";
import { StudioEmails } from "./StudioEmails";
import type { Repo } from "../lib/repo";

const TYPE_NAME: Record<string, string> = { portfolio: "Portfolio", business: "Business", store: "Shop", restaurant: "Restaurant & café", events: "Events" };
const KEY = "site-studio:pd-tab";
const read = (k: string, d: string) => { try { return localStorage.getItem(k) || d; } catch { return d; } };

export function ProjectDefaultsTab({ studio, index, onIndex, demo, repo, badge, pages, menuEdit = true }: { studio: Studio; index: StudioIndex; onIndex: (i: StudioIndex) => void; demo?: boolean; /** Site Studio Menu shown (a client Studio can have it switched off). */ menuEdit?: boolean; /** The Studio's own data (its emails are kept there). */ repo: Repo; /** The Studio tab's “Powered by” badge and pages cards. */ badge?: ReactNode; pages?: ReactNode }) {
  const toast = useToast();
  const saved = useMemo(() => cleanPdefs(index.pdefs || {}), [index.pdefs]);
  const [pd, setPd] = useState<ProjectDefaults>(() => clone(saved));
  const [kind, setKind0] = useState(() => { const k = read(KEY, "business"); return (PD_KINDS as readonly string[]).includes(k) || k === "studio" || k === "diy" ? k : "business"; });
  const secs = pdSections(kind);
  const [sec, setSec0] = useState<PdId>(secs[0]);
  // Site Studio Menu: not one of the defaults given to projects, but listed with them.
  const [menuOn, setMenuOn] = useState(false);
  const setSec = (s: PdId) => { setMenuOn(false); setSec0(s); };
  const [, setN] = useState(0), bump = () => setN((n) => n + 1);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setPd(clone(saved)); }, [saved]);
  useEffect(() => { if (!secs.includes(sec)) setSec(secs[0]); }, [kind]);
  const setKind = (k: string) => { setKind0(k); try { localStorage.setItem(KEY, k); } catch { /* private mode */ } };
  // Standard values shown for a section never saved don't count as a change until they are edited.
  const seeded = useRef<Record<string, string>>({});
  const unseeded = (d: ProjectDefaults) => { const c = cleanPdefs(d); for (const k of Object.keys(c)) for (const x of Object.keys(c[k])) { const e = (c[k] as any)[x]; if (e.v != null && seeded.current[k + "/" + x] === JSON.stringify(e.v)) delete e.v; if (!Object.keys(e).length) delete (c[k] as any)[x]; } for (const k of Object.keys(c)) if (!Object.keys(c[k]).length) delete c[k]; return c; };
  const dirty = JSON.stringify(unseeded(pd)) !== JSON.stringify(saved);
  const studioW = useStudioWhere();
  const where: Where | null | undefined = studioW ? { ...studioW, pd: kind } : studioW;

  const K = (pd[kind] ||= {}), S = (K[sec] ||= {});
  const turn = async (on: boolean) => {
    S.on = on;
    setPd({ ...pd });
  };
  // A section that is on (they all are until switched off) shows the template's standard values until the Studio saves its own.
  const [seeding, setSeeding] = useState(false);
  useEffect(() => {
    if (!secOn(S, sec) || S.v != null || (PD_CONN[sec] && sec !== "pay")) return;
    let live = true; setSeeding(true);
    (async () => { try { const v = pdSeed(kind, sec, sec === "privacy" || sec === "terms" ? {} : await pdBase(kind)); if (live && S.v == null) { S.v = v; seeded.current[kind + "/" + sec] = JSON.stringify(cleanPdefs({ [kind]: { [sec]: { v } } })[kind]?.[sec]?.v ?? null); bump(); } } catch { /* shown empty */ } finally { if (live) setSeeding(false); } })();
    return () => { live = false; };
  }, [kind, sec, S.on, pd]);
  const save = async () => {
    setBusy(true);
    try {
      const clean = cleanPdefs(pd);
      onIndex(await studio.updateIndex((i) => { if (Object.keys(clean).length) i.pdefs = clean; else delete i.pdefs; }, "Project defaults"));
      toast("Project defaults saved. Sites get them at their next publish, or now with Settings → Updates → Push updates.");
    } catch (e: any) { toast("Not saved: " + (e?.message || e), "bad"); }
    finally { setBusy(false); }
  };
  const onCount = (k: string) => pdSections(k).filter((s) => secOn(pd[k]?.[s], s)).length;
  const meta = PD_SECTIONS.find((s) => s.id === sec)!;

  return (
    <div className="flex flex-col gap-4 pb-6">
      <p className="max-w-4xl text-sm text-ink-300">What every project of a website type starts with and keeps, set once here: email wording and accounts, the privacy policy and terms, shop policies, the cookie banner's wording, form consent and spam protection, the footer credit, GST invoices and tax, checkout rules and the ways to pay. A section switched on here goes into each site at its next publish or <b className="text-ink-100">Push updates</b>; each site's admin page shows it locked. To let one site have its own, switch “Use the Studio's default” off in that project's editor.</p>
      {/* The website types on the left and Save on the right, in one row that stays under the header while scrolling. */}
      <div className="sticky top-14 z-20 -mx-1 flex lg:top-2 flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-ink-950/90 px-1 py-1.5 backdrop-blur">
      <div className="flex flex-wrap gap-1 rounded-xl border border-ink-700 bg-ink-900 p-1" role="tablist" aria-label="Website type">
        {PD_KINDS.map((k) => <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => setKind(k)}
          className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${kind === k ? "bg-brand-500/20 text-ink-100" : "text-ink-400 hover:bg-ink-800 hover:text-ink-100"}`}>
          {TYPE_NAME[k] || TEMPLATES[k]?.name || k}{onCount(k) > 0 && <span className="rounded-full bg-brand-500/30 px-1.5 text-[11px] font-bold text-brand-200">{onCount(k)}</span>}</button>)}
        <span className="mx-1 w-px self-stretch bg-ink-700" aria-hidden />
        <button type="button" role="tab" aria-selected={kind === "diy"} onClick={() => setKind("diy")} title="The emails DIY Studio sends to customers and to you"
          className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${kind === "diy" ? "bg-brand-500/20 text-ink-100" : "text-ink-400 hover:bg-ink-800 hover:text-ink-100"}`}>DIY</button>
        <button type="button" role="tab" aria-selected={kind === "studio"} onClick={() => setKind("studio")} title="The emails your Studio itself sends"
          className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${kind === "studio" ? "bg-brand-500/20 text-ink-100" : "text-ink-400 hover:bg-ink-800 hover:text-ink-100"}`}>Studio</button>
      </div>
        <span className="flex-1" />
        {kind !== "studio" && kind !== "diy" && <>
        <span className="text-[12.5px] text-ink-400" aria-live="polite">{demo ? "Not saved in the demo." : dirty ? "Unsaved changes" : "All changes saved"}</span>
        <button type="button" className="btn btn-pri" disabled={!dirty || busy || demo} onClick={save}>{busy ? "Saving…" : "Save project defaults"}</button>
        </>}
      </div>
      {kind === "studio" ? <StudioTab repo={repo} demo={demo} badge={badge} pages={pages} where={studioW} studio={studio} index={index} onIndex={onIndex} /> : kind === "diy" ? <div className="flex flex-col gap-3"><p className="max-w-4xl text-sm text-ink-300">Every email DIY Studio sends: to the customer (code, request received, payment, website online, approval, your replies) and to you (new request, payments, change requests, content, refunds). Each has its own subject, template and From email; leave them alone to keep the standard wording.</p><StudioEmails key="diy" repo={repo} demo={demo} group="diy" extra={{ heading: "Bills", label: "Invoice (bill PDF)", render: () => <InvoiceCard demo={demo} /> }} /></div> :
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
        <nav className="card relative flex flex-row gap-1 overflow-x-auto p-2 lg:sticky lg:top-32 lg:flex-col" aria-label="Sections">
          {secs.map((id) => { const on = secOn(pd[kind]?.[id], id), m = PD_SECTIONS.find((s) => s.id === id)!; return (
            <button key={id} type="button" aria-current={sec === id ? "true" : undefined} onClick={() => setSec(id)}
              className={`flex flex-none items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13.5px] font-semibold transition ${sec === id ? "bg-ink-800 text-ink-100" : "text-ink-300 hover:bg-ink-800/60"}`}>
              <span aria-hidden className={`h-2 w-2 flex-none rounded-full ${on ? "bg-emerald-400 shadow-[0_0_8px] shadow-emerald-400/60" : "bg-ink-600"}`} />
              <span className="flex-1 whitespace-nowrap">{m.label}</span><span className="sr-only">{on ? "(on)" : "(off)"}</span>
            </button>); })}
          {menuEdit && <button type="button" aria-current={menuOn ? "true" : undefined} onClick={() => setMenuOn(true)}
            className={`flex flex-none items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13.5px] font-semibold transition lg:mt-1 lg:border-t lg:border-ink-700 lg:pt-3 ${menuOn ? "bg-ink-800 text-ink-100" : "text-ink-300 hover:bg-ink-800/60"}`}>
            <span aria-hidden className={`h-2 w-2 flex-none rounded-full ${index.menus?.[kind] ? "bg-brand-400" : "bg-ink-600"}`} />
            <span className="flex-1 whitespace-nowrap">Site Studio Menu</span>
          </button>}
        </nav>
        {menuOn && menuEdit ? <section className="card flex min-w-0 flex-col gap-4 p-5" aria-label={`Site Studio Menu for ${TYPE_NAME[kind]}`}>
          <div><h3 className="text-[16px] font-extrabold">Site Studio Menu <span className="font-semibold text-ink-400">· {TYPE_NAME[kind]}</span></h3><p className="mt-0.5 text-sm text-ink-400">The menu of the editor, in the Studio and in sites' own admin pages: names, headings and order.</p></div>
          <SiteMenuEditor kind={kind} typeName={TYPE_NAME[kind]} menus={index.menus || {}} studio={studio} onIndex={onIndex} demo={demo} />
        </section> :
        <section className="card flex min-w-0 flex-col gap-4 p-5" aria-label={`${meta.label} for ${TYPE_NAME[kind]}`}>
          <div className="flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1"><h3 className="text-[16px] font-extrabold">{meta.label} <span className="font-semibold text-ink-400">· {TYPE_NAME[kind]}</span></h3><p className="mt-0.5 text-sm text-ink-400">{meta.desc}</p></div>
          </div>
          <Toggle id={`pd-${kind}-${sec}`} checked={secOn(S, sec)} onChange={turn} label={`Give this to every ${TYPE_NAME[kind]} project`} />
          {secOn(S, sec) && <p className="-mt-2 text-[12.5px] text-ink-400">{sec === "adminfeat" ? `Every ${TYPE_NAME[kind]} project gets the package chosen below at its next publish or Push updates. In a project's editor (Settings → Admin page → Features in this site's admin page) you can give that one site another package, or tick its features by hand. A project that already hides or allows something of its own stays as it is until you choose a package for it.` : sec === "mail" ? `Every ${TYPE_NAME[kind]} site uses the Studio's Resend (Project defaults → Studio → Email (Resend)). Choose Custom below only if ${TYPE_NAME[kind]} sites should send from another Resend; a site that chose its own Custom keeps it.` : sec === "msg"
            ? `Every ${TYPE_NAME[kind]} site on the Studio's database that follows this section uses the account below instead of its own. To let one site use its own, switch “Use the Studio's default” off in that project's editor.`
            : `At the next publish or Push updates this replaces that part of every ${TYPE_NAME[kind]} site, except projects where you switched “Use the Studio's default” off (in that project's editor). Site owners see it locked in their admin page.`}{sec === "pay" ? ` Gateway keys saved below are used by the ${TYPE_NAME[kind]} sites on the Studio's database that follow this section, so their payments go to those accounts: check them before you save.` : ""}</p>}
          {!secOn(S, sec) ? <p className="rounded-lg border border-dashed border-ink-600 px-3 py-3 text-sm text-ink-400">Switched off: each site keeps its own {meta.label.toLowerCase()}.</p>
            : S.v == null && !(PD_CONN[sec] && sec !== "pay") ? <p className="text-sm text-ink-400">{seeding ? "Loading the standard wording…" : "The standard wording could not be loaded. Reload the page to try again."}</p> : <Body kind={kind} sec={sec} S={S} where={where} bump={bump} demo={demo} />}
        </section>}
      </div>}
    </div>
  );
}

function Body({ kind, sec, S, where, bump, demo }: { kind: string; sec: PdId; S: { v?: any }; where: Where | null | undefined; bump: () => void; demo?: boolean }) {
  const tpl = TEMPLATES[kind];
  const noDb = <p className="rounded-lg border border-ink-600 px-3 py-2 text-[13px] text-ink-300">These accounts are kept encrypted on the Studio's Cloudflare database. Sign in to a Studio hosted on Cloudflare (Settings → Hostings) to set them here.</p>;
  if ((sec === "mail" || sec === "msg") && where === null) return noDb;
  if (sec === "mail") return <MailForm where={where} studio bare type={TYPE_NAME[kind]} />;
  if (sec === "msg") return <div className="flex flex-col gap-4"><WhatsAppForm where={where} kind="site" /><SmsForm where={where} kind="site" /></div>;
  if (sec === "adminfeat") return <Packages kind={kind} v={(S.v ||= { def: "ultimate", tier: {} })} bump={bump} />;
  if (sec === "privacy" || sec === "terms") {
    const v = (S.v ||= { text: "" });
    return (
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="label">Page text</span>
          <span className="flex-1" />
          <button type="button" className="btn btn-sm" onClick={() => { v.text = legalTemplate(kind, sec); bump(); }}>Start again from the standard text</button>
        </div>
        <RichEditor label={sec === "privacy" ? "Privacy policy text" : "Terms of use text"} value={v.text} onChange={(t) => { v.text = t; bump(); }} minRows={18} />
        <p className="hint">Format it with the tool bar, as in Word: headings, lists, tables, links and text styles. Each site's own details go in the place of {LEGAL_PH.map((p, i) => <span key={p}>{i ? " " : ""}<code className="rounded bg-ink-800 px-1">{p}</code></span>)} (from the site's Legal & privacy → Business identity, else its name and contact details); a line such as “GSTIN: {"{gstin}"}” is left out when the site has none. The wording is a starting point, not legal advice.</p>
      </div>
    );
  }
  const cards = pdCards(kind, sec), owns = ownsOf(kind, [sec], sec === "pay" ? "payments" : undefined);
  const root = (S.v ||= {});
  // Empty email boxes would mean "the template's standard wording": show and keep that wording itself instead.
  if (sec === "emails") fillStandard(kind, root);
  const ctx: EditorCtx = { tpl, root, bump, upload: async () => { throw new Error("Uploads aren't used here."); }, img: () => "", pd: sec === "pay" ? where ?? null : null };
  if (!cards.length) return <p className="text-sm text-ink-400">Nothing to set for this website type.</p>;
  return (
    <Ctx.Provider value={ctx}>
      {sec === "pay" && where === null && <p className="rounded-lg border border-ink-600 px-3 py-2 text-[13px] text-ink-300">Gateway keys are kept on the Studio's Cloudflare database: sign in to a Studio hosted on Cloudflare to set them here. The rest below is saved with the project defaults.{demo ? "" : ""}</p>}
      <div className={`grid gap-3 ${sec === "pay" || sec === "gst" || sec === "checkout" || sec === "formprivacy" ? "xl:grid-cols-2" : ""}`}>
        {cards.map((c) => { const fields = splitFields(c.fields, owns).filter((x) => x.own || (x.f as any).t === "note").map((x) => x.f); if (!fields.some((f: any) => f.t !== "note")) return null; return <div key={c.title} className="flex min-w-0 flex-col gap-3 rounded-xl border border-ink-700 bg-ink-950/40 p-4"><h4 className="text-[14px] font-extrabold">{c.title}</h4>{fields.map((f, i) => <FieldView key={i} f={f} obj={root} base={"pd-" + sec} />)}</div>; })}
      </div>
    </Ctx.Provider>
  );
}

/** Project defaults → Studio: what the Studio itself has — its emails, its own pages (privacy, terms…) and the
 *  “Powered by” badge every site shows. */
const STUDIO_PARTS = [["mail", "Email (Resend)"], ["emails", "Emails"], ["pages", "Pages"], ["badge", "“Powered by” badge"], ["dna", "Page DNA"]] as const;
function StudioTab({ repo, demo, badge, pages, where, studio, index, onIndex }: { repo: Repo; demo?: boolean; badge?: ReactNode; pages?: ReactNode; /** The Studio's database (its one Resend is kept there). */ where: Where | null | undefined; studio: Studio; index: StudioIndex; onIndex: (i: StudioIndex) => void }) {
  const parts = STUDIO_PARTS.filter(([k]) => k === "emails" || k === "mail" || k === "dna" || (k === "pages" ? pages : badge));
  const [part, setPart0] = useState<string>(() => read("site-studio:pd-studio", "emails"));
  const here = parts.some(([k]) => k === part) ? part : "emails";
  const setPart = (k: string) => { setPart0(k); try { localStorage.setItem("site-studio:pd-studio", k); } catch { /* private mode */ } };
  return (
    <div className="flex flex-col gap-4">
      {parts.length > 1 && <div className="flex flex-wrap gap-1 self-start border-b border-ink-700" role="tablist" aria-label="Studio">
        {parts.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={here === k} onClick={() => setPart(k)}
          className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold transition ${here === k ? "border-brand-400 text-ink-100" : "border-transparent text-ink-400 hover:text-ink-100"}`}>{l}</button>)}
      </div>}
      {here === "mail" && <div className="max-w-3xl"><StudioMailForm where={where} /></div>}
      {here === "emails" && <StudioEmails key="studio" repo={repo} demo={demo} group="studio" />}
      {here === "pages" && <div className="max-w-5xl">{pages}</div>}
      {here === "badge" && <div className="max-w-5xl">{badge}</div>}
      {here === "dna" && <DnaPrefsCard studio={studio} index={index} onIndex={onIndex} demo={demo} />}
    </div>
  );
}

/** Site admin Features: for one website type, the package every project starts with, and the smallest package each
 *  feature of a site's own admin page comes with (Pro has everything in Basic; Ultimate has everything in Pro). */
function Packages({ kind, v, bump }: { kind: string; v: any; bump: () => void }) {
  v.tier = v.tier && typeof v.tier === "object" ? v.tier : {};
  const rows = adminFeatures(kind), groups = [...new Set(rows.map((r) => r[2]))], def = defaultPkg(v);
  const all = [...rows.map((r) => r[0]), ...ADMIN_ALLOW.map((a) => a[0])];
  const count = (p: Pkg) => all.filter((id) => inPackage(v, id, p, kind)).length;
  const setTier = (id: string, t: string) => { v.tier = { ...v.tier, [id]: t }; bump(); };
  const OPTS: [string, string][] = [...PKGS.map((p) => [p.id, p.label] as [string, string]), ["off", "None"]];
  const row = (id: string, label: string, hint?: string) => { const t = tierOf(v, id, kind); const std = stdTier(kind, id); return (
    <div key={id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-ink-800 py-2 first:border-t-0">
      <span className="min-w-[10rem] flex-1 text-[13px] font-semibold text-ink-100">{label}{t !== std && <span className="ml-2 text-[11.5px] font-normal text-brand-300">changed · standard is {std === "off" ? "None" : PKGS.find((x) => x.id === std)?.label}</span>}{hint && <span className="block font-normal text-ink-400">{hint}</span>}</span>
      <span className="flex flex-none rounded-lg border border-ink-600 p-0.5" role="radiogroup" aria-label={`${label}: comes with`}>
        {OPTS.map(([o, name]) => (
          <label key={o} className={`cursor-pointer rounded-md px-2.5 py-1 text-[12.5px] font-semibold transition focus-within:ring-2 focus-within:ring-brand-400 ${t === o ? (o === "off" ? "bg-ink-700 text-ink-100" : "bg-brand-500 text-white") : "text-ink-400 hover:text-ink-100"}`}>
            <input type="radio" className="sr-only" name={`pkg-${kind}-${id}`} checked={t === o} onChange={() => setTier(id, o)} />{name}</label>))}
      </span>
    </div>); };
  return (
    <div className="flex flex-col gap-4">
      <fieldset className="rounded-xl border border-brand-400/40 bg-brand-500/10 p-3">
        <legend className="px-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-300">Package every {TYPE_NAME[kind]} project gets</legend>
        <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Default package">
          {PKGS.map((p) => (
            <label key={p.id} className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 ${def === p.id ? "border-brand-400 bg-brand-500/20" : "border-ink-600 hover:border-ink-400"}`}>
              <input type="radio" name={`pkg-def-${kind}`} className="mt-1 accent-brand-500" checked={def === p.id} onChange={() => { v.def = p.id; bump(); }} />
              <span className="min-w-0"><span className="block text-sm font-extrabold text-ink-100">{p.label}</span><span className="block text-[12.5px] text-ink-400">{p.has}</span><span className="mt-1 block text-[12.5px] font-semibold text-ink-200">{count(p.id)} of {all.length} features · {capLabel(themeCap(v, p.id))}</span></span>
            </label>))}
        </div>
      </fieldset>
      <fieldset className="rounded-lg border border-ink-700 px-3 pb-2 pt-2">
        <legend className="px-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-400">Themes in the admin page</legend>
        <p className="pb-1 text-[12.5px] text-ink-400">How many themes each package lets the site's owner switch between under Theme. The current theme counts as one. Which themes they are is chosen in each project (Settings › Admin page › Themes in the admin page), up to this number.</p>
        {PKGS.map((p) => { const n = themeCap(v, p.id); return (
          <div key={p.id} className="border-t border-ink-800 py-2 first:border-t-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="min-w-[10rem] flex-1 text-[13px] font-semibold text-ink-100">{p.label}</span>
            <span className="flex flex-none rounded-lg border border-ink-600 p-0.5" role="radiogroup" aria-label={`${p.label}: themes`}>
              {THEME_CAPS.map(([c, name]) => (
                <label key={c} className={`cursor-pointer rounded-md px-2.5 py-1 text-[12.5px] font-semibold transition focus-within:ring-2 focus-within:ring-brand-400 ${n === c ? "bg-brand-500 text-white" : "text-ink-400 hover:text-ink-100"}`}>
                  <input type="radio" className="sr-only" name={`cap-${kind}-${p.id}`} checked={n === c} onChange={() => { v.themes = { ...(v.themes || {}), [p.id]: c }; if (c > 1) { const l = pkgThemeList(v, p.id); if (l && l.length > c) v.themeList = { ...v.themeList, [p.id]: l.slice(0, c) }; } bump(); }} />{name}</label>))}
            </span>
          </div>
          {n > 1 && <PkgThemes kind={kind} cap={n} list={pkgThemeList(v, p.id)} label={p.label} onChange={(l) => { v.themeList = { ...(v.themeList || {}), [p.id]: l }; if (!l) delete v.themeList[p.id]; bump(); }} />}
          </div>); })}
      </fieldset>
      <p className="text-[13px] text-ink-300">Each feature starts in its standard package (the essentials in Basic, features that grow a site in Pro, advanced selling, data and code in Ultimate). Change any of them: choose the smallest package it comes with. A feature in Basic is also in Pro and Ultimate; one in Pro is also in Ultimate. “None” keeps it out of every package: only the Studio sees it, unless you tick it for one project by hand.</p>
      {groups.map((g) => (
        <fieldset key={g} className="rounded-lg border border-ink-700 px-3 pb-1 pt-2">
          <legend className="px-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-400">{g}</legend>
          {rows.filter((r) => r[2] === g).map(([id, label]) => row(id, label, ADMIN_PARTS.find((p) => p.id === id)?.what))}
        </fieldset>))}
      <fieldset className="rounded-lg border border-ink-700 px-3 pb-1 pt-2">
        <legend className="px-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-400">Extras</legend>
        {ADMIN_ALLOW.map(([id, label, hint]) => row(id, label, hint))}
      </fieldset>
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <button type="button" className="btn btn-sm" onClick={() => { v.tier = {}; bump(); }}>Reset to the standard packages</button>
        <span className="text-ink-400">The Studio always shows everything. Anything already set up on a site keeps working when its section is hidden.</span>
      </div>
    </div>
  );
}

/** Site admin Features → Themes: the themes a package's sites can switch between (up to its limit). None chosen: each
 *  project picks its own in its editor. A site's current theme takes one of the places when it isn't in the list. */
function PkgThemes({ kind, cap, list, label, onChange }: { kind: string; cap: number; list?: string[]; label: string; onChange: (l: string[] | undefined) => void }) {
  const toast = useToast();
  const all = useMemo(() => limitThemes(TEMPLATES[kind]?.themes || THEMES, undefined, kind), [kind]);
  const ids = list || [], names = ids.map((id) => all.find((t) => t.id === id)).filter(Boolean).map((t) => `${themeCode(t!)} ${t!.name}`);
  return (
    <div className="mt-2 flex flex-col gap-1.5 pl-1">
      <p className="text-[12.5px] text-ink-400">{ids.length ? <><b className="text-ink-200">{ids.length} of {cap}</b> chosen for {label}: {names.join(", ")}. <button type="button" className="text-brand-300 underline" onClick={() => onChange(undefined)}>Clear</button></> : `No themes chosen for ${label}: each project picks up to ${cap} in its own editor (Settings › Admin page › Themes in the admin page).`}</p>
      <ThemeDrawer label={`Choose ${label} themes`} summary={<>Up to {cap}. A site's current theme takes one of the places when it isn't one of these.</>}>
        <ThemeGallery dense chosen={ids} themes={all} tags={TEMPLATES[kind]?.themeTags} onPick={(t) => { if (ids.includes(t.id)) return onChange(ids.filter((x) => x !== t.id)); if (ids.length >= cap) return toast(`${label} allows ${cap} themes. Untick one first, or raise the limit.`); onChange([...ids, t.id]); }} />
      </ThemeDrawer>
    </div>
  );
}

/** Project defaults → Studio → Page DNA: whether sites get their theme's layout genes, whether each site's are its own, which
 *  options are allowed, and giving the sites that already exist theirs. Saved in this browser, in the Studio's prefs, and with
 *  the DIY settings (so DIY websites follow it too). */
export function DnaPrefsCard({ studio, index, onIndex, demo }: { studio: Studio; index: StudioIndex; onIndex: (i: StudioIndex) => void; demo?: boolean }) {
  const toast = useToast();
  const [p, setP] = useState(dnaPrefs);
  const change = (n: DnaPrefs) => {
    const c = cleanDnaPrefs(n); setP(c); setDnaPrefs(c);
    const d = { ...readDesignSettings(), dna: c }; writeDesignSettings(d); pushPref({ dna: c, design: d });
  };
  const flip = (g: GeneKey, v: string) => {
    const cur = allowedOf(g, p), next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
    if (!next.length) { toast("Each part keeps one option at least."); return; }
    change({ ...p, allow: { ...(p.allow || {}), [g]: next } });
  };
  // Sites that exist without a Page DNA: found first (nothing changes), then given theirs on request.
  const [scan, setScan] = useState<{ id: string; name: string; dna: Dna; seed: string }[] | null>(null), [busy, setBusy] = useState("");
  const find = async () => {
    setBusy("Looking through your sites…"); const out: { id: string; name: string; dna: Dna; seed: string }[] = [];
    try {
      for (const pr of index.projects) {
        const c = await studio.loadContent(pr.id).catch(() => null); const t = c?.theme;
        if (!t || typeof t !== "object" || t.dna) continue;
        const th = anyThemeById(String(t.preset || "")), seed = String(t.dnaSeed || newSeed()), dna = th ? siteDnaFor(th, seed, { ...p, on: true }) : null;
        if (dna) out.push({ id: pr.id, name: pr.name, dna, seed });
      }
      setScan(out);
    } finally { setBusy(""); }
  };
  const give = async () => {
    if (!scan?.length) return; let n = 0, last: StudioIndex | null = null;
    try {
      for (const x of scan) {
        setBusy(`Giving ${x.name} its Page DNA (${n + 1} of ${scan.length})…`);
        const c = await studio.loadContent(x.id).catch(() => null); if (!c?.theme || c.theme.dna) continue;
        putDna(c.theme, x.dna, x.seed, p); last = await studio.saveContent(x.id, c, "Page DNA"); n++;
      }
      if (last) onIndex(last);
      toast(`${n} ${n === 1 ? "site has" : "sites have"} a Page DNA now. Each live site shows it after its next publish or Push update.`); setScan(null);
    } catch (e: any) { toast(e?.message || "Couldn't save every site. Those done keep theirs; try again for the rest."); } finally { setBusy(""); }
  };
  return (
    <section className="card flex max-w-4xl flex-col gap-4 p-5" aria-label="Page DNA">
      <div><h3 className="text-[15px] font-extrabold">Page DNA</h3>
        <p className="mt-1 text-[13.5px] text-ink-300">Seven layout genes that rearrange a site's sections: where titles sit, how cards and lists are laid out, which side pictures are on, their shapes, the rhythm and the edges of sections. Every theme brings its own; each site can change, lock or shuffle them under Theme &amp; layout → Page DNA.</p></div>
      <Toggle id="dna-on" label="Sites get their theme's Page DNA" checked={p.on} onChange={(v) => change({ ...p, on: v })} />
      <p className="hint -mt-2">When a theme is picked, and for every new project and DIY website. Off: picking a theme leaves a site's layout as it is (a site can still turn Page DNA on itself).</p>
      {p.on && <Toggle id="dna-unique" label="Every site unique" checked={p.unique} onChange={(v) => change({ ...p, unique: v })} />}
      {p.on && <p className="hint -mt-2">The theme's DNA, with four of its genes drawn from the site itself, so sites on the same theme come out different from each other. Off: every site on a theme gets exactly the theme's DNA.</p>}
      <div className="flex flex-col gap-2 border-t border-ink-700/70 pt-4">
        <h4 className="text-[14px] font-bold">Options your sites may use</h4>
        <p className="hint -mt-1">Untick what you never want. Themes, every-site variations, Shuffle and the theme gallery keep to the ones ticked; a site's own admin page too (where you allow it Page DNA).</p>
        <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {GENES.map((g) => (
            <fieldset key={g.key} className="flex flex-col gap-1.5"><legend className="label mb-1">{g.label}</legend>
              <div className="flex flex-wrap gap-1.5">{g.options.map(([v, l]) => { const on = allowedOf(g.key, p).includes(v); return (
                <button key={v} type="button" aria-pressed={on} onClick={() => flip(g.key, v)} className={`rounded-lg border px-2.5 py-1 text-[12.5px] transition ${on ? "border-brand-400/60 bg-brand-500/15 text-ink-100" : "border-ink-700 text-ink-400 line-through decoration-ink-500"}`}>{l}</button>
              ); })}</div>
            </fieldset>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2 border-t border-ink-700/70 pt-4">
        <h4 className="text-[14px] font-bold">Sites that already exist</h4>
        <p className="hint -mt-1">They keep their layout until you choose. Find the ones without a Page DNA first (nothing changes), then give them their theme's, varied for each site.</p>
        {scan === null ? <button type="button" className="btn btn-sm self-start" disabled={!!busy || demo} onClick={find}>{busy || "Find sites without a Page DNA"}</button>
          : scan.length === 0 ? <p className="text-[13px] text-ink-300">Every site has a Page DNA (or uses a theme without a code).</p>
          : <div className="flex flex-col gap-2">
              <p className="text-[13px] text-ink-200">{scan.length} {scan.length === 1 ? "site" : "sites"} without one: {scan.slice(0, 12).map((x) => x.name).join(", ")}{scan.length > 12 ? ` and ${scan.length - 12} more` : ""}.</p>
              <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-pri btn-sm" disabled={!!busy || demo} onClick={give}>{busy || `Give ${scan.length === 1 ? "it" : `these ${scan.length}`} their Page DNA`}</button>
                <button type="button" className="btn btn-sm" disabled={!!busy} onClick={() => setScan(null)}>Cancel</button></div>
              <p className="hint">Saved to each site's content; the live site shows it after its next publish or Push update.</p>
            </div>}
      </div>
    </section>
  );
}
