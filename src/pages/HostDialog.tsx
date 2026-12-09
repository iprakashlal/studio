import { STUDIO_RESEND_PLACE, StudioResendLink } from "./Connections";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { readDesignSettings, writeDesignSettings } from "../lib/designs";
import { pushPref } from "../lib/prefs";
import { designHost, diyCode, diySync } from "../lib/designapi";
import { diySite } from "./DiySettingsDialog";
import { Leftovers } from "../ui/Leftovers";
import { useCfAccount, useCloudflarePicker } from "./CfPicker";
import { cloudflarePages, netlifyPages, pagesViaDbs, PAGES_LABEL, type Pages, type PagesKind } from "../lib/pages";
import { CfError, Cloudflare, registrarHelp } from "../lib/cloudflare";
import { bindSiteDb, copySiteAcross, moveSiteData, siteDbState, useSiteDb, type SiteDbState } from "../lib/sitedb";
import { siteBridge, CFDB_DATABASE, membersSql, cfShortTokens, CFDB_WORKER, CF_DB_TOKEN_PAGE, CfRepo, registerWorkers, cfAccountVault, cfAddMembers, resendTestOnly, cfRole, cfSendCode, cfSignedIn, cfVerifyCode, cfSetupFor } from "../lib/cfdb";
import { SupabaseAuto } from "./SupabaseAuto";
import type { Session } from "../lib/auth";
import type { ProjectMeta, Studio, StudioIndex } from "../lib/studio";
import type { TEMPLATES } from "../schema";
import { explain } from "../lib/repo";
import { slugify } from "../lib/util";
import { Netlify, checkDns, cleanDomain, dnsRecords, domainOk, type DnsRecord } from "../lib/netlify";
import { cleanUrl, isAdmin, sbUrlOk, sendCode, setupSql, signedInEmail, siteIdOk, verifyCode, type CfSiteCfg, type HostCfg, type SbCfg } from "../lib/supa";
import { netlifyToken, publishHosted, setDiyAddresses, siteAddress } from "../lib/hosting";
import { cfCall } from "../lib/cfdb";
import { moveSbToCf, sbEditors, type MoveResult } from "../lib/movedb";
import { getHelper } from "../lib/relay";
import { isHosted } from "../lib/backend";
import { loadHostConfig } from "../lib/studiohost";
import { Field, Modal, Spinner, Toggle, useConfirm, useToast } from "../ui/kit";

const TOKEN_PAGE = "https://app.netlify.com/user/applications#personal-access-tokens";
const SB_NEW = "https://supabase.com/dashboard/new";
const stepsFor = (k: PagesKind) => ["Upload new photos to the database", "Save the content in the database", `Deploy the pages to ${PAGES_LABEL[k]}`, "Live"];

function copy(text: string, toast: (m: string) => void) {
  navigator.clipboard?.writeText(text).then(() => toast("Copied"), () => toast("Select the text and copy it"));
}

/** Netlify login on this device: used by the Hosting dialog and Settings. */
export function NetlifyAccount({ session, onToken }: { session: Session; onToken?: (t: string | null) => void }) {
  const toast = useToast();
  const [who, setWho] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [val, setVal] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    netlifyToken.load(session.token).then((t) => { setWho(t ? t.who || "Netlify account" : null); setLoaded(true); onToken?.(t?.token || null); });
  }, [session.token]);
  const connect = async () => {
    setBusy(true);
    try {
      const me = await new Netlify(val.trim()).me();
      const name = me.full_name || me.slug || "Netlify account";
      await netlifyToken.save(val.trim(), session.token, name);
      setWho(name); setVal(""); onToken?.(val.trim());
      toast("Netlify connected on this device");
    } catch (e: any) { toast(e?.message || "Couldn't connect Netlify", "bad"); }
    setBusy(false);
  };
  if (!loaded) return <Spinner label="Checking Netlify…" />;
  if (who) return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="h-2 w-2 rounded-full bg-emerald-400" /><span>Netlify: <b>{who}</b></span>
      <button type="button" className="btn btn-sm ml-auto" onClick={() => { netlifyToken.clear(); setWho(null); onToken?.(null); }}>Disconnect</button>
    </div>
  );
  return (
    <div className="flex flex-col gap-2">
      <Field label="Netlify personal access token" htmlFor="nf-token" hint="Kept on this device only, encrypted with your Studio login. It isn't saved in your data repository or on any site.">
        <div className="flex gap-2">
          <input id="nf-token" className="input min-w-0 flex-1 font-mono" type="password" autoComplete="off" value={val} onChange={(e) => setVal(e.target.value)} placeholder="nfp_…" />
          <button type="button" className="btn btn-pri btn-sm" disabled={busy || val.trim().length < 20} onClick={connect}>{busy ? "Checking…" : "Connect"}</button>
        </div>
      </Field>
      <p className="text-[13px] text-ink-400">Create one at <a className="text-brand-300 underline" href={TOKEN_PAGE} target="_blank" rel="noopener noreferrer">Netlify → User settings → Applications ↗</a> (a free account works).</p>
    </div>
  );
}

type Props = { studio: Studio; project: ProjectMeta; tpl: (typeof TEMPLATES)[string]; draft: any; dirty: boolean; save: (quiet?: boolean) => Promise<boolean>; onIndex: (i: StudioIndex) => void; getBlob: (p: string) => Promise<Blob | null>; session: Session; onClose: () => void };

export function HostDialog({ studio, project, tpl, draft, dirty, save, onIndex, getBlob, session, onClose }: Props) {
  const toast = useToast();
  const confirm = useConfirm();
  const host = project.host;
  const [token, setToken] = useState<string | null>(null);
  const nf = useMemo(() => (token ? new Netlify(token) : null), [token]);
  const [sb, setSb] = useState<SbCfg>(host?.sb || { url: "", key: "", site: host?.cf?.site || slugify(project.name) || "my-site" });
  const [siteName, setSiteName] = useState(host?.siteName || slugify(project.name) || "");
  // The editor email is remembered for each project (a site on another account has its own sign-in); a new
  // project starts from the last one used, and a live site from the email signed in to its database.
  const EMAIL_KEY = "site-studio:host-email", EMAIL_OWN = EMAIL_KEY + ":" + project.id;
  const [emailOwn] = useState(() => { try { return !!localStorage.getItem(EMAIL_OWN); } catch { return false; } });
  const [email, setEmailState] = useState(() => { try { return localStorage.getItem(EMAIL_OWN) || localStorage.getItem(EMAIL_KEY) || ""; } catch { return ""; } });
  const setEmail = (v: string) => { setEmailState(v); try { localStorage.setItem(EMAIL_OWN, v); if (!host) localStorage.setItem(EMAIL_KEY, v); } catch { /* private mode */ } };
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [signed, setSigned] = useState<string | null>(null);
  const [access, setAccess] = useState<"" | "ok" | "no" | "error">("");
  const [accessErr, setAccessErr] = useState("");
  const [showSql, setShowSql] = useState(false);
  const [manual, setManual] = useState(false);
  const [busy, setBusy] = useState("");
  const [withContent, setWithContent] = useState(true);
  const [note, setNote] = useState("");
  const [step, setStep] = useState<{ i: number; detail?: string } | null>(null);
  const [done, setDone] = useState<{ url: string; admin: string; warnings: string[]; moved?: MoveResult | null; from?: string } | null>(null);
  const [anyway, setAnyway] = useState(false);
  const mustFix = (tpl.checks?.(draft) || []).some((w: string) => /^Required:/.test(w));
  const sbReady = sbUrlOk(sb.url) && sb.key.trim().length > 30 && siteIdOk(sb.site);
  // The Studio's database on Cloudflare instead of Supabase.
  const [dbKind, setDbKind] = useState<"cloudflare" | "supabase">(host ? (host.cf ? "cloudflare" : "supabase") : "cloudflare");
  const [cfSite, setCfSite] = useState<CfSiteCfg | null>(host?.cf || null);
  // Where the pages are served: Cloudflare (free, no traffic limit) or Netlify. One Cloudflare account on the
  // page serves both the pages and the database.
  const [pagesKind, setPagesKind] = useState<PagesKind>(host?.kind || "cloudflare");
  const kindMoving = !!host && host.kind !== pagesKind;
  // Its own address (name.picaffectz.com): Studio projects on Cloudflare (DIY websites get theirs from DIY).
  const sub = useSubAddr(project.id, pagesKind === "cloudflare" && !project.diy);
  // A site whose content is in Supabase can move it to the Cloudflare database (copied, Supabase is left as it is).
  const canMoveDb = !!host?.sb && !host.cf;
  const dbMoving = canMoveDb && dbKind === "cloudflare";
  const [editors, setEditors] = useState(""), [editorsFound, setEditorsFound] = useState<boolean | null>(null);
  // This site's own Cloudflare account (kept with the project); the account box below shows and changes it.
  // A DIY self-edit website: always on the account set for them (Settings → DIY payments), with the Studio's email and a
  // database of its own. Any other project starts on the account last chosen for it.
  const diySelf = !!project.diy && (project.diy.plan === "self" || /self edit/i.test(project.pay?.note || "") || /\(self edit\)/i.test(project.notes || ""));
  const [selfAcc, setSelfAcc] = useState(() => readDesignSettings().selfAcc || null);
  const [siteAccount, setSiteAccountRaw] = useState(host?.kind === "cloudflare" && host.account ? host.account : (diySelf && selfAcc?.id) || project.cfAccount || "");
  const keepSelfAcc = (a: { id: string; name: string }) => { const n = { ...readDesignSettings(), selfAcc: a }; writeDesignSettings(n); pushPref({ design: n }); setSelfAcc(a); };
  const setSiteAccount = (id: string) => {
    setSiteAccountRaw(id);
    if (id && id !== project.cfAccount) studio.updateMeta(project.id, { cfAccount: id }, "Remember the site's Cloudflare account").then(onIndex).catch(() => {});
  };
  const selfLocked = diySelf && !!selfAcc && (!host || host.kind !== "cloudflare" || !host.account || host.account === selfAcc.id);
  const cfAcc = useCfAccount(session.token, nf, true, false, { id: siteAccount, set: setSiteAccount, ...(selfLocked ? { lock: `DIY self-edit websites are always on ${selfAcc!.name || "this account"} (change it in Settings → DIY payments).` } : {}) });
  const cfp = useCloudflarePicker(session.token, nf, true, undefined, cfAcc, diySelf);
  // The first DIY self-edit website: the account named "Client Shared Picaffectz" (if connected) becomes theirs; else the one picked first.
  useEffect(() => {
    if (!diySelf || selfAcc || !cfAcc.allAccounts.length) return;
    const named = cfAcc.allAccounts.find((a) => /client\s*shared\s*picaffectz/i.test(a.name));
    const pick = named || (siteAccount ? cfAcc.allAccounts.find((a) => a.id === siteAccount) : null);
    if (named && !host) setSiteAccountRaw(named.id);
    if (pick && (named || project.cfAccount)) keepSelfAcc({ id: pick.id, name: pick.name });
  }, [diySelf, !!selfAcc, cfAcc.allAccounts.length, siteAccount]);
  // Without the token on this device, an existing Cloudflare site publishes through the Studio's database (when it
  // keeps the token: Settings → Hostings → Hosting accounts → Publish from any device) as a signed-in owner.
  const [viaDb, setViaDb] = useState<Pages | null>(null);
  // Which Cloudflare account this site's pages are on (sites can live on different accounts: an old one, a client's).
  const siteAcc = siteAccount || cfAcc.account?.id || "";
  const siteAccKnown = cfAcc.allAccounts.some((a) => a.id === siteAcc);
  // A live Cloudflare site given another account: publishing puts it there (a new Worker on that account).
  // The account the live site is on. Older sites didn't save it: it is found from the site's workers.dev address (each
  // Cloudflare account has its own workers.dev name), and the account box starts on it.
  const [foundAcc, setFoundAcc] = useState("");
  const hostAcc = host?.kind === "cloudflare" ? host.account || foundAcc : "";
  useEffect(() => {
    if (!host || host.kind !== "cloudflare" || host.account || foundAcc || !cfAcc.allAccounts.length) return;
    const want = (/\.([a-z0-9-]+)\.workers\.dev/i.exec(host.url || "") || /^https:\/\/picaffectz-db\.([a-z0-9-]+)\.workers\.dev/i.exec(host.cf?.api || "") || [])[1]?.toLowerCase(); if (!want) return;
    let live = true;
    (async () => { for (const a of cfAcc.allAccounts) { const c = await cfAcc.clientFor(a.id).catch(() => null); const sub = c ? await c.cf.subdomainOf(a.id).catch(() => null) : null; if (!live) return; if (sub && sub.toLowerCase() === want) { setFoundAcc(a.id); setSiteAccountRaw((cur) => cur || a.id); return; } } })();
    return () => { live = false; };
  }, [host?.url, cfAcc.allAccounts.length]);
  // The chosen account's workers.dev name, to tell a different account even when the site's own isn't connected here.
  const [selSub, setSelSub] = useState("");
  useEffect(() => { setSelSub(""); if (!siteAcc || !siteAccKnown) return; let live = true; cfAcc.clientFor(siteAcc).then((c) => c.cf.subdomainOf(siteAcc)).then((x) => { if (live) setSelSub((x || "").toLowerCase()); }).catch(() => {}); return () => { live = false; }; }, [siteAcc, siteAccKnown]);
  const hostSub = ((/\.([a-z0-9-]+)\.workers\.dev/i.exec(host?.url || "") || [])[1] || "").toLowerCase();
  const acctMove = !!host && host.kind === "cloudflare" && pagesKind === "cloudflare" && siteAccKnown && (hostAcc ? !!siteAccount && siteAccount !== hostAcc : !!selSub && !!hostSub && selSub !== hostSub);
  const moving = kindMoving || acctMove;
  const accName = (id?: string) => cfAcc.allAccounts.find((a) => a.id === id)?.name || (id ? "the other account" : `its current account${hostSub ? ` (${hostSub})` : ""}`);
  const siteClient = (step?: (s: string) => void) => cfAcc.clientFor(siteAcc, step);
  // A new site on another account than the Studio's database gets its own database there.
  const [mainDbAcc, setMainDbAcc] = useState("");
  useEffect(() => { cfAccountVault.load(session.token).then((v) => setMainDbAcc(v?.setup?.account || "")); }, [session.token]);
  const ownDb = !!siteAcc && siteAccKnown && siteAcc !== (mainDbAcc || cfAcc.account?.id || siteAcc);
  const pagesOk = pagesKind === "netlify" ? !!nf : (cfAcc.ready && siteAccKnown) || !!viaDb;
  const getPages = async (): Promise<Pages> => {
    if (pagesKind === "netlify") { if (!nf) throw new Error("Connect Netlify first."); return netlifyPages(nf); }
    if ((!cfAcc.ready || !siteAccKnown) && viaDb) return viaDb;
    const { cf, account } = await siteClient((x) => setStep({ i: -1, detail: x }));
    return cloudflarePages(cf, account.id, account.name);
  };
  const [cfAddr, setCfAddr] = useState("");
  useEffect(() => { if (pagesKind === "cloudflare" && cfAcc.ready && siteAccKnown) getPages().then(async (p) => { await p.init(); setCfAddr(p.addressOf(siteName || "name")); }).catch(() => {}); }, [pagesKind, cfAcc.ready, siteName, siteAcc, siteAccKnown]);
  const [cfSigned, setCfSigned] = useState<string | null>(null), [cfAccess, setCfAccess] = useState<"" | "ok" | "no">("");
  useEffect(() => {
    if (!host || moving || host.kind !== "cloudflare" || !host.cf || (cfAcc.ready && siteAccKnown)) { setViaDb(null); return; }
    let live = true; // only the latest check counts (an older one can finish later)
    pagesViaDbs(host).then((x) => { if (live) setViaDb(x); }).catch(() => { if (live) setViaDb(null); });
    return () => { live = false; };
  }, [host?.cf?.api, moving, cfAcc.ready, cfAccess, siteAccKnown]);
  const [bridged, setBridged] = useState(false);
  const cfCheck = async (c = cfSite) => {
    if (!c) return; const e = await cfSignedIn(c.api); setCfSigned(e);
    // A site that's already live: the email signed in to its database, unless one was typed for this project.
    if (e && !emailOwn) setEmailState(e);
    // Not signed in to the site's own database here: reached through the Studio's database (its account kept there).
    const br = !e && host?.kind === "cloudflare" && !!host.account && c.api === host.cf?.api && (await new CfRepo(c.api, "site:" + c.site, { account: host.account }).bridged().catch(() => false));
    setBridged(!!br);
    setCfAccess(e ? ((await cfRole(c.api, "site:" + c.site)) ? "ok" : "no") : br ? "ok" : "");
  };
  useEffect(() => { cfCheck(); }, [cfSite?.api, cfSite?.site]);
  const dbOk = dbKind === "cloudflare" ? !!cfSite && cfAccess === "ok" && (!dbMoving || access === "ok") : sbReady && access === "ok";
  useEffect(() => {
    if (!dbMoving || editorsFound !== null) return;
    getHelper(session.token, nf).catch(() => null).then((r) => sbEditors(host!.sb!, session.token, r)).then((list) => {
      setEditorsFound(!!list);
      setEditors((cur) => cur || [...new Set([...(list || []), ...(email ? [email.trim().toLowerCase()] : [])])].join("\n"));
    });
  }, [dbMoving]);
  const demo = studio.repo.demo;

  useEffect(() => {
    if (!sbReady) { setSigned(null); return; }
    signedInEmail(sb).then(setSigned).catch(() => setSigned(null));
  }, [sb.url, sb.key]);
  useEffect(() => {
    if (!signed) { setAccess(""); return; }
    if (!email) setEmail(signed);
    setAccessErr("");
    isAdmin(cfg()).then((ok) => setAccess(ok ? "ok" : "no")).catch((e) => { setAccess("error"); setAccessErr(e?.message || "Couldn't check your access."); });
  }, [signed, sb.site]);

  // The Studio's own database on this device (where every device signs in), for sites whose data is elsewhere.
  const [studioApi, setStudioApi] = useState("");
  useEffect(() => {
    (async () => {
      const v = await cfAccountVault.load(session.token).catch(() => null);
      // The Studio's database: this device's setup, else the one this Studio signs in to (studio.config.json).
      const hc = await loadHostConfig().catch(() => null);
      setStudioApi(v?.setup?.api || (hc?.kind === "cloudflare" ? hc.api : ""));
    })();
  }, [session.token, cfAcc.ready]);
  const otherDb = !!host && !moving && host.kind === "cloudflare" && !!host.cf && !!studioApi && host.cf.api.replace(/\/+$/, "") !== studioApi.replace(/\/+$/, "");
  /** A site on another Cloudflare account: keep that account's token on the Studio's database (a Worker secret on
   *  your account), so every device signed in to the Studio can publish it. Needs both tokens on this device. */
  const keepForAllDevices = async (h: HostCfg) => {
    try {
      const v = await cfAccountVault.load(session.token);
      if (h.kind !== "cloudflare" || !h.account || !v?.setup || h.account === v.setup.account || !cfAcc.ready) return;
      const other = (v.more || []).find((m) => m.accounts.some((a) => a.id === h.account)); if (!other || cfShortTokens.has(other.token)) return;
      const { cf } = await cfAcc.client(), name = other.accounts.find((a) => a.id === h.account)!.name;
      await cf.putSecret(v.setup.account, CFDB_WORKER, "CFX_" + h.account.replace(/-/g, "_"), JSON.stringify({ t: other.token, n: name }));
    } catch { /* older database: kept when it's updated, or from Settings → Publish from any device */ }
  };
  const run = async (k: string, fn: () => Promise<void>) => { setBusy(k); try { await fn(); } catch (e: any) { toast(e?.message || explain(e), "bad"); } setBusy(""); };
  const cfg = (): SbCfg => ({ url: cleanUrl(sb.url), key: sb.key.trim(), site: sb.site.trim() });

  const [sbCode, setSbCode] = useState(""), [sbCodeSent, setSbCodeSent] = useState(false);
  const send = () => run("send", async () => { await sendCode(cfg(), email); setSbCodeSent(true); toast("Code sent. Check the inbox (and spam)."); });
  const verify = () => run("verify", async () => { await verifyCode(cfg(), email, sbCode); setSigned(await signedInEmail(cfg())); setSbCode(""); setSbCodeSent(false); await check(); });
  const check = async () => { const ok = await isAdmin(cfg()); setAccess(ok ? "ok" : "no"); if (!ok) toast("Signed in, but this email isn't listed for this site yet. Run the setup SQL with this email.", "bad"); };

  // A database of its own for a new site (a D1 database just for it), on by default; an existing site can move to one.
  const [siteOwnRaw, setSiteOwn] = useState(true), [ownBound, setOwnBound] = useState(false), siteOwn = siteOwnRaw || diySelf;
  const [sdb, setSdb] = useState<SiteDbState | null>(null);
  useEffect(() => { if (cfSite && cfAccess === "ok" && host?.cf) siteDbState(cfSite.api, cfSite.site).then(setSdb).catch(() => setSdb(null)); }, [cfSite?.api, cfSite?.site, cfAccess, cfSigned]);
  // Reached through the Studio's database (no sign-in of its own here): moving it needs one sign-in to the site's database.
  const [wantSignIn, setWantSignIn] = useState(false);
  /** A Cloudflare client for the account the site's database is on (its token on this device). */
  const dbClient = async (api: string) => {
    const v = await cfAccountVault.load(session.token).catch(() => null), st = cfSetupFor(v, api);
    // (else: the site's own account, when its database is the one on that account)
    const account = st?.account || (host?.cf?.api === api ? host?.account || "" : "");
    if (!account) throw new Error("This needs the Cloudflare account of this site's database: connect it (section 1, or Settings → Hosting accounts) and try again.");
    const { cf } = await cfAcc.clientFor(account, (x) => setStep({ i: -1, detail: x }));
    return { cf, account };
  };
  const moveToOwn = () => run("sdb", async () => {
    if (!cfSite) return;
    if (!(await confirm("Move this site to its own database?", "Its content, photos, orders, customers and visits are copied into a new Cloudflare D1 database just for this site, the site switches to it, then they're removed from the shared one. People, sign-in and connections stay where they are. The site keeps working throughout; it takes a minute or two.", "Move it"))) return;
    const { cf, account } = await dbClient(cfSite.api);
    await bindSiteDb(cf, account, cfSite.api, cfSite.site, (x) => setStep({ i: -1, detail: x }));
    await moveSiteData(cfSite.api, cfSite.site, (x) => setStep({ i: -1, detail: x }), () => new Promise((ok) => setTimeout(ok, 16_000)));
    setSdb(await siteDbState(cfSite.api, cfSite.site)); setStep(null);
    toast("Done: this site now has its own database.");
  });
  /** Moving to another account: the site's data is copied into the Studio's database there (or a database of its own there). */
  const [dataMoved, setDataMoved] = useState(false);
  const moveData = () => run("acct", async () => {
    if (!host?.cf || !hostAcc) return;
    if (!(await confirm(`Copy this site's data to ${accName(siteAcc)}?`, `Its content, photos, orders, customers, visits and people are copied into ${siteOwn ? "a database of its own" : "the Studio's database"} on ${accName(siteAcc)}. Nothing is removed from ${accName(hostAcc)}. Its saved connections (payment keys, email, WhatsApp…) can't be copied: they're locked to the old database, so set them again afterwards.`, "Copy the data"))) return;
    const st = (x: string) => setStep({ i: -1, detail: x });
    const { setup } = await cfp.ensure(st, undefined, siteAcc);
    const from = await cfAcc.clientFor(hostAcc, st), to = await cfAcc.clientFor(siteAcc, st);
    await copySiteAcross({ from: { cf: from.cf, account: hostAcc }, to: { cf: to.cf, account: siteAcc, api: setup.api }, site: host.cf.site, own: siteOwn, step: st });
    const c = { api: setup.api, site: host.cf.site }; setCfSite(c); setDataMoved(true); setStep(null); await cfCheck(c);
    toast(`Data copied to ${accName(siteAcc)}. Sign in to it below if asked, then publish.`);
  });
  // A site whose database is on another account (Client Shared Picaffectz): its sign-in codes go out with the Studio's
  // own email (the verified sender), not that account's database's own one, which may be a test sender that can only
  // mail its owner. Given once per session per site when this window opens; a site's own email (set in its Email
  // settings) is kept as it is. Needs Publish from any device (the Studio's database keeps that account's token).
  useEffect(() => {
    const c = cfSite, acct = host?.account || "";
    if (!c || !acct || !studioApi || c.api.replace(/\/+$/, "") === studioApi.replace(/\/+$/, "")) return;
    const k = "site-studio:pdmail:" + c.api + "/" + c.site;
    try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, "1"); } catch { /* private mode */ }
    siteBridge(c, acct).then((br) => br?.({ op: "pdmail" })).catch(() => { try { sessionStorage.removeItem(k); } catch { /* */ } });
  }, [cfSite?.api, cfSite?.site, host?.account, studioApi]);
  /** Pages on one account (Client Shared Picaffectz, say) and the data still in the Studio's main database on another (a DIY
   *  self-edit website whose own database couldn't be made when it was built): the data is copied into a database of its
   *  own on the pages' account. Nothing is removed from the main database. */
  const mainAcc = mainDbAcc || cfAcc.account?.id || "";
  const onMainDb = !!host?.cf && !!studioApi && host.cf.api.replace(/\/+$/, "") === studioApi.replace(/\/+$/, "");
  const dataStray = host?.kind === "cloudflare" && pagesKind === "cloudflare" && onMainDb && !!mainAcc && siteAccKnown && !!siteAcc && siteAcc !== mainAcc && !acctMove;
  const copyHere = () => run("acct", async () => {
    if (!host?.cf) return;
    if (!(await confirm(`Copy this site's data into its own database on ${accName(siteAcc)}?`, `Its content (with the edits made in its own admin page), photos, people, enquiries, orders, customers and visits are copied into a database just for this site (pcz-site-${host.cf.site}) on ${accName(siteAcc)}. Nothing is removed from the Studio's main database. Saved connections (payment keys, WhatsApp…) are locked to the old database, so set them again after publishing. Then publish once: the site switches to the new database.`, "Copy the data"))) return;
    const st = (x: string) => setStep({ i: -1, detail: x }), site = host.cf.site;
    const { setup } = await cfp.ensure(st, undefined, siteAcc);
    const from = await cfAcc.clientFor(mainAcc, st), to = await cfAcc.clientFor(siteAcc, st);
    await copySiteAcross({ from: { cf: from.cf, account: mainAcc }, to: { cf: to.cf, account: siteAcc, api: setup.api }, site, own: true, step: st });
    setOwnBound(true); setSiteOwn(true);
    const c = { api: setup.api, site };
    await keepForAllDevices({ ...host, account: setup.account } as HostCfg).catch(() => {});
    // The Studio's email for its sign-in codes (the account's database may already have it).
    const br = await siteBridge(c, setup.account).catch(() => null);
    let mailOk = false;
    if (br) { st("Giving it the Studio's email"); mailOk = await br({ op: "pdmail" }).then(() => true).catch(() => false); }
    if (!mailOk) mailOk = !!(await fetch(setup.api + "/?t=" + Date.now(), { cache: "no-store" }).then((r) => r.json()).catch(() => null))?.mail;
    // the copied content (with the client's own edits) is kept: publishing only switches the site to the new database
    setCfSite(c); setDataMoved(true); setWithContent(false); setStep(null); await cfCheck(c);
    if (!mailOk) { setNeedMail(true); toast(`Data copied. Fill in the Studio's Resend (Project defaults → Studio) so it can send sign-in codes, then publish.`); return; }
    toast(`Data copied into its own database on ${accName(siteAcc)}. Publish once to switch the site to it.`);
  });
  /** A new database for this site on the chosen account, empty: publishing (with "Replace the site's content") puts this
   *  project's content and photos in it. You become its first editor. */
  const newDbHere = (own = siteOwn) => run("acct", async () => {
    if (!host?.cf) return;
    const me = email.trim().toLowerCase(); if (!me.includes("@")) throw new Error("Type your email first (Your email, above): it becomes the site's first editor there.");
    if (!(await confirm(`Make a database for this site on ${accName(siteAcc)}?`, `${own ? `A database of its own (pcz-site-${host.cf.site}), ` : "Its rows "}on ${accName(siteAcc)}. ${me} becomes its owner and it sends sign-in codes with the Studio's email, all set up now. When you publish, this project's content and photos go into it (keep "Replace the site's content with this version" on). The old database is left as it is.`, "Make it"))) return;
    const st = (x: string) => setStep({ i: -1, detail: x }), site = host.cf.site;
    // The account's one database service (made only if that account has none yet), and this project's own database on it.
    const { setup, relay, token: t } = await cfp.ensure(st, undefined, siteAcc);
    if (own) { await bindSiteDb(new Cloudflare(relay, t), setup.account, setup.api, site, st); setOwnBound(true); setSiteOwn(true); }
    const c = { api: setup.api, site };
    // Owner, email and the switch go through the Studio's database (which keeps this account's token), so no sign-in to the
    // new database is needed, on this device or any other. Without that link they are written with the token here.
    await keepForAllDevices({ ...host, account: setup.account } as HostCfg).catch(() => {});
    let linked = false, mailOk = false;
    const br = await siteBridge(c, setup.account).catch(() => null);
    if (br) try {
      st("Adding you as its owner"); await br({ op: "mem", sub: "add", email: me });
      st("Giving it the Studio's email"); mailOk = await br({ op: "pdmail" }).then(() => true).catch(() => false);
      if (own) { st("Switching the site to its own database"); await br({ op: "sdb", state: "ready" }); }
      linked = true;
    } catch { linked = false; }
    if (!linked) {
      await cfAddMembers(relay, t, setup, "site:" + site, [{ email: me, role: "owner" }]);
      mailOk = !!(await fetch(setup.api + "/?t=" + Date.now(), { cache: "no-store" }).then((r) => r.json()).catch(() => null))?.mail;
    }
    setCfSite(c); setDataMoved(true); setWithContent(true); setStep(null); await cfCheck(c);
    if (!mailOk) { setNeedMail(true); toast(`Database ready on ${accName(siteAcc)}. Fill in the Studio's Resend (Project defaults → Studio) so it can send sign-in codes, then publish.`); return; }
    toast(`Database ready on ${accName(siteAcc)}: you're its owner and it uses the Studio's email. Publish to fill it.`);
  });
  const setupCf = () => run("cfsetup", async () => {
    if (!siteIdOk(sb.site)) throw new Error("Pick a Site ID first: lowercase letters, numbers and dashes.");
    if (!email.includes("@")) throw new Error("Type your email first: it becomes the site's editor.");
    // The site's database goes on the site's own Cloudflare account (the Studio's database when that is the same account).
    const { setup, relay, token: t } = await cfp.ensure((x) => setStep({ i: -1, detail: x }), undefined, siteAcc);
    await cfAddMembers(relay, t, setup, "site:" + sb.site.trim(), [{ email: email.trim().toLowerCase(), role: "owner" }]);
    // Its own database: made and connected now; the site switches to it when it is first published.
    if (siteOwn) { await bindSiteDb(new Cloudflare(relay, t), setup.account, setup.api, sb.site.trim(), (x) => setStep({ i: -1, detail: x })); setOwnBound(true); }
    const c = { api: setup.api, site: sb.site.trim() }; setCfSite(c); setStep(null); await cfCheck(c);
    toast("The site's database is ready on Cloudflare");
  });
  // Resend without a verified domain only emails its account's own address: offer that address, or new email settings.
  const [testOnly, setTestOnly] = useState<string | null>(null);
  /** Not yet an editor of this site in its database (a site set up through the Studio's database has none of its own):
   *  with the Cloudflare account of that database connected here, you can add yourself as its owner, then get the code. */
  const addSelf = async (to: string) => {
    const me = to.trim().toLowerCase();
    if (!(await confirm(`Add ${me} as an owner of this site's database?`, `${me} isn't an editor of “${cfSite!.site}” in its database yet. The Studio adds it as an owner with your Cloudflare account's token on this device, then emails the sign-in code.`, "Add and send the code"))) return false;
    const st = (x: string) => setStep({ i: -1, detail: x });
    st("Adding you as an owner");
    const { cf, account } = await dbClient(cfSite!.api);
    const db = (await cf.d1List(account)).find((d) => d.name === CFDB_DATABASE);
    if (!db) { setStep(null); throw new Error("This site's database isn't on the connected Cloudflare account, so the Studio can't add you there. Choose its account in section 1 (or add it under Other Cloudflare accounts), then try again."); }
    await cf.d1Query(account, db.uuid, membersSql("site:" + cfSite!.site, [{ email: me, role: "owner" }]));
    setStep(null); setEditors((cur) => (cur.split(/\s+/).includes(me) ? cur : (cur.trim() + "\n" + me).trim()));
    return true;
  };
  // A site's database with no email: the Studio's Resend is the only place a key is typed (Project defaults → Studio).
  const [needMail, setNeedMail] = useState(false);
  // A database on another account with no email yet: the Studio's own email is copied onto it (unless Project defaults email is off).
  const onOther = !!cfSite && !!studioApi && cfSite.api.replace(/\/+$/, "") !== studioApi.replace(/\/+$/, "");
  const mailCopied = useRef("");
  const giveMail = async (): Promise<boolean> => {
    if (!cfSite || !onOther) return false;
    const ok = await cfp.copyMail(cfSite.api, siteAcc, accName(siteAcc));
    if (ok) { mailCopied.current = cfSite.api; await new Promise((r) => setTimeout(r, 6000)); } // the Worker takes a moment to pick up its new secrets
    return ok;
  };
  const cfSend = (to = email.trim()) => run("send", async () => {
    try { await cfSendCode(cfSite!.api, to); setTestOnly(null); setCodeSent(true); toast("Code sent. Check the inbox (and spam)."); }
    catch (e: any) {
      if (/Email isn't set up on this database/i.test(String(e?.message || "")) && (await giveMail())) { await cfSendCode(cfSite!.api, to); setTestOnly(null); setCodeSent(true); toast("This site's database now uses the Studio's email. Code sent: check the inbox (and spam)."); return; }
      if (/Email isn't set up on this database/i.test(String(e?.message || ""))) { setNeedMail(true); throw new Error("This site's database has no email yet, so it can't send the code. Fill in the Studio's Resend (Settings → Project defaults → Studio → Email (Resend)), then send the code again."); }
      // Resend's test sender on that account's database: it is given the Studio's Resend, and the code is sent again.
      { const t0 = resendTestOnly(e?.message || ""); if (t0 && t0 !== to.toLowerCase() && (await giveMail())) { try { await cfSendCode(cfSite!.api, to); setTestOnly(null); setCodeSent(true); toast("This site's database now uses the Studio's Resend. Code sent: check the inbox (and spam)."); return; } catch (e2: any) { e = e2; } } }
      if (/isn't a member here/i.test(String(e?.message || ""))) { if (await addSelf(to)) { await cfSendCode(cfSite!.api, to); setTestOnly(null); setCodeSent(true); toast(`Added ${to.trim().toLowerCase()} as an owner. Code sent: check the inbox (and spam).`); } return; } const own = resendTestOnly(e?.message || ""); if (own && own !== to.toLowerCase()) { setTestOnly(own); throw new Error(`Resend can only email ${own} until you verify a domain there. Use that address, or change the email settings.`); } throw e; }
  });
  const useOwn = () => run("send", async () => {
    const own = testOnly!; const v = await cfAccountVault.load(session.token);
    const st = cfSetupFor(v, cfSite!.api);
    if (!st) throw new Error("Set up the database on Cloudflare on this device first.");
    const { relay, token: t } = await cfAcc.clientFor(st.account, (x) => setStep({ i: -1, detail: x }));
    await cfAddMembers(relay, t, st, "site:" + cfSite!.site, [{ email: own, role: "owner" }]);
    setStep(null); setEmail(own); setEditors((cur) => (cur.split(/\s+/).includes(own) ? cur : (cur.trim() + "\n" + own).trim()));
    await cfSendCode(cfSite!.api, own); setTestOnly(null); setCodeSent(true); toast(`Code sent to ${own}.`);
  });
  const cfVerify = () => run("verify", async () => { await cfVerifyCode(cfSite!.api, email.trim(), code); setCode(""); setCodeSent(false); await cfCheck(); });

  const publish = () => run("publish", async () => {
    const pages = await getPages();
    if (dirty && !(await save(true))) return;
    if ((!host || moving) && !/^[a-z0-9][a-z0-9-]{1,61}$/.test(siteName)) throw new Error(`The ${pages.label} site name can use lowercase letters, numbers and dashes.`);
    const next = project.version + 1;
    let h: HostCfg;
    const db = dbKind === "cloudflare" ? { cf: cfSite!, sb: undefined } : { sb: cfg(), cf: undefined };
    // A new site with its own database: it uses it from its first publish (a short wait lets every copy of the database Worker see it).
    if (dbKind === "cloudflare" && ownBound && cfSite) {
      const cur = await siteDbState(cfSite.api, cfSite.site).catch(() => null);
      if (cur?.bound && cur.state !== "ready") { setStep({ i: -1, detail: "Switching the site to its own database" }); await useSiteDb(cfSite.api, cfSite.site); await new Promise((ok) => setTimeout(ok, 16_000)); }
    }
    if (host && !moving) h = { ...host, ...db, ...(host.kind === "cloudflare" && !host.account && hostAcc ? { account: hostAcc } : {}) };
    else {
      setStep({ i: -1, detail: `Creating the ${pages.label} site…` });
      let s = await pages.find(siteName);
      if (s && !(await confirm(`Use your ${pages.label} site “${s.siteName}”?`, `It already exists in your ${pages.label} account. Publishing replaces what it shows with this project.`, "Use it"))) { setStep(null); return; }
      if (!s) s = await pages.create(siteName);
      h = { kind: pagesKind, siteId: s.siteId, siteName: s.siteName, url: s.url, ...(pages.account ? { account: pages.account } : {}), ...db };
    }
    let moved: MoveResult | null = null;
    if (dbMoving) {
      const v = await cfAccountVault.load(session.token), { cf } = await cfAcc.client((x) => setStep({ i: -1, detail: x }));
      try { moved = await moveSbToCf({ sb: host!.sb!, cf: cfSite!, editors: editors.split(/[\s,;]+/), d1: v?.setup ? { cf, account: v.setup.account, databaseId: v.setup.databaseId } : null, step: (x) => setStep({ i: -1, detail: x }) }); }
      catch (e: any) { setStep(null); throw new Error("Couldn't move the site from Supabase: " + (e?.message || explain(e)) + " Nothing was changed in Supabase; press the button again to retry."); }
    }
    try {
      const r = await publishHosted({ ...(project.diy ? { diy: diyCode(project.diy.num) } : {}), pages, host: h, tpl, draft, name: project.name, version: next, withContent: dbMoving ? false : !host || withContent, getBlob, note: note.trim(), step: (i, detail) => setStep({ i, detail }) });
      const { index } = await studio.recordExport(project.id, { kind: pagesKind, note: note.trim(), target: h.siteName }, draft, "published", undefined, r.siteSha, h);
      // With the token here: let this site be published from any device by its owners (when the database keeps a token).
      await keepForAllDevices(h);
      if (pagesKind === "cloudflare" && cfAcc.ready && h.cf) { try { const v = await cfAccountVault.load(session.token); if (v?.setup && h.account && h.account !== v.setup.account) await registerWorkers((await cfAcc.client()).cf, v.setup, [...(isHosted(session) ? [{ worker: `${h.account}/${h.siteId}@studio:${session.cfg.repo}`, scope: "studio:" + session.cfg.repo }] : []), ...(v.setup.api === h.cf.api ? [{ worker: `${h.account}/${h.siteId}@site:${h.cf.site}`, scope: "site:" + h.cf.site }] : [])]); if (v?.setup && v.setup.api === h.cf.api && h.account === v.setup.account) await registerWorkers((await cfAcc.client()).cf, v.setup, [{ worker: h.siteId, scope: "site:" + h.cf.site }]); } catch { /* older database: registered when publishing from any device is turned on */ } }
      onIndex(index);
      // Made from a DIY submission: its customer's tracking page shows the website as online (and where it is).
      if (project.diy && pagesKind === "cloudflare") designHost().then((dh) => dh && diySync(dh, project.diy!.num, diySite(h, draft))).catch(() => {});
      // Its address (name.picaffectz.com), as chosen above: set up now that the site is online (never holds the publish up).
      let subOn: SubInfo | null = null;
      if (pagesKind === "cloudflare" && !project.diy && sub.info?.zone) { setStep({ i: -1, detail: "Setting up its website address" }); subOn = await sub.apply().catch(() => null); }
      setDone({ url: subOn?.state === "on" && subOn.host ? `https://${subOn.host}/` : siteAddress(h), admin: r.admin, warnings: [...r.warnings, ...(moved?.missing || []).map((x) => `Photo not found in Supabase: ${x}`)], moved });
    } catch (e) {
      // Remember a newly created site even if the first deploy failed, so trying again uses it.
      if (!host || moving) { try { onIndex(await studio.updateMeta(project.id, { host: h }, `Link ${pages.label} site`)); } catch { /* keep the first error */ } }
      throw e;
    } finally { setStep(null); }
  });

  if (demo) return (
    <Modal title="Host to External Services" onClose={onClose} footer={<button className="btn" onClick={onClose}>Close</button>}>
      <p className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2.5 text-[13px] text-amber-100">Hosting needs a real Studio login. Exit the demo and connect your repository to use it.</p>
      <Leftovers templateId={tpl.id} content={draft} onFix={onClose} />
    </Modal>
  );

  if (done) return (
    <Modal title={`Live on ${PAGES_LABEL[pagesKind]}`} wide onClose={onClose} footer={<button className="btn btn-pri" onClick={onClose}>Done</button>}>
      <ol className="list-decimal space-y-2 pl-5 text-sm text-ink-200">
        <li>The site is live at <a className="font-semibold text-brand-300 underline" href={done.url} target="_blank" rel="noopener">{done.url}</a>.</li>
        <li>Its own Picaffectz Web Studio is at <a className="font-semibold text-brand-300 underline" href={done.url + done.admin} target="_blank" rel="noopener">{done.url}{done.admin}</a>. The owner signs in there with an email code; only the site's editors can sign in.</li>
        <li>Edits made in that Picaffectz Web Studio go live at once and come back into this project, as with GitHub sites.</li>
      </ol>
      {done.moved && <p className="rounded-lg border border-emerald-400/30 bg-emerald-400/5 px-3 py-2 text-[13px] text-emerald-100">Moved from {done.from || "Supabase to Cloudflare"}: the content{done.moved.files.includes("cms/draft.json") ? ", unpublished edits" : ""}, {done.moved.photos} photo{done.moved.photos === 1 ? "" : "s"}, {done.moved.editors.length} editor{done.moved.editors.length === 1 ? "" : "s"}{done.moved.enquiries ? ` and ${done.moved.enquiries} enquiries` : ""}. Editors now sign in with a code from the Cloudflare database. Supabase wasn't changed: once you've checked the site, you can delete the data there (or the whole project, if nothing else uses it).</p>}
      {done.warnings.length > 0 && <p className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2 text-[13px] text-amber-100">{done.warnings.length} image(s) weren't found: {done.warnings.slice(0, 3).join("; ")}</p>}
      <p className="hint">Want your own address? Open Host to External Services again and connect a domain.</p>
    </Modal>
  );

  const sql = setupSql(sb.site || "my-site", email || "you@example.com");
  const sbSignIn = (signed ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className={`h-2 w-2 rounded-full ${access === "ok" ? "bg-emerald-400" : access === "no" ? "bg-amber-400" : "bg-ink-400"}`} />
            <span>Signed in to Supabase as <b>{signed}</b>{access === "ok" ? " · can edit this site" : access === "no" ? " · not an editor of this site yet" : ""}</span>
            <button type="button" className="btn btn-sm ml-auto" disabled={!!busy} onClick={() => run("check", check)}>{busy === "check" ? "Checking…" : "Check access"}</button>
          </div>
        ) : (
          <div className="flex flex-wrap items-end gap-2">
            <button type="button" className="btn btn-sm" disabled={!!busy || !email.includes("@")} onClick={send}>{busy === "send" ? "Sending…" : sbCodeSent ? "Send a new code" : "Email me a sign-in code"}</button>
            {sbCodeSent && <><input aria-label={dbMoving ? "Supabase code from the email" : "Code from the email"} className="input w-32 font-mono" inputMode="numeric" maxLength={10} placeholder="123456" value={sbCode} onChange={(e) => setSbCode(e.target.value.replace(/\D/g, ""))} />
              <button type="button" className="btn btn-pri btn-sm" disabled={!!busy || sbCode.length < 6} onClick={verify}>{busy === "verify" ? "Checking…" : "Sign in"}</button></>}
          </div>
        ));
  return (
    <Modal title={host ? `Hosted on ${PAGES_LABEL[host.kind]}` : "Host to External Services"} desk onClose={onClose} locked={busy === "publish"}
      footer={<><button className="btn" disabled={busy === "publish"} title={busy === "publish" ? "Publishing. This can be closed when it is done." : undefined} onClick={onClose}>Close</button><button className="btn btn-pri xl:hidden" disabled={!!busy || !pagesOk || !dbOk || (mustFix && !anyway)} onClick={publish}>{busy === "publish" ? "Publishing…" : dbMoving ? `Move to Cloudflare and publish v${project.version + 1}` : host && !moving ? `Publish v${project.version + 1}` : `Move the site and publish v${project.version + 1}`}</button></>}>
      {/* Wide screens: the setup on the left (hosting and database side by side), and a publish rail on the right that stays in view. */}
      <div className="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex min-w-0 flex-col gap-4">
      {!host && <p className="text-sm text-ink-300">Moves this site off GitHub: <b>Cloudflare</b> or <b>Netlify</b> serves the pages, and <b>Cloudflare</b> or <b>Supabase</b> holds the content, photos and who can edit. The site keeps its own Picaffectz Web Studio (with email sign-in), and stays in step with this project.{project.publish ? " The GitHub copy isn't deleted; it simply stops being updated." : ""}</p>}
      {host && <p className="text-sm text-ink-300">Live at <a className="font-semibold text-brand-300 underline" href={siteAddress(host)} target="_blank" rel="noopener">{siteAddress(host)}</a> · {PAGES_LABEL[host.kind]} site <b>{host.siteName}</b> · content in {host.cf ? "Cloudflare" : "Supabase"}.</p>}

      <Leftovers templateId={tpl.id} content={draft} onFix={onClose} />
      {(() => { const list = (tpl.checks?.(draft) || []).filter((w: string) => /^Required:|^Accessibility:|legal name|Consent on forms/.test(w)); return list.length ? <div className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2.5 text-[13px] text-amber-100" aria-label="Before you publish"><b>Before you publish:</b><ul className="mt-1 list-disc pl-5">{list.map((w: string) => <li key={w}>{w}</li>)}</ul>{mustFix && <label className="mt-2 flex items-start gap-2 text-ink-100"><input type="checkbox" className="mt-0.5 accent-brand-500" checked={anyway} onChange={(e) => setAnyway(e.target.checked)} /><span>Publish anyway: I will add what is marked “Required” later.</span></label>}</div> : null; })()}

      {/* On a desktop the two parts sit side by side: where the pages are served on the left, where the content lives on the right. */}
      <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-4">
      <Sect id="hosting" label="Hosting" title="1 · Hosting (serves the pages)">

        <div className="flex flex-wrap rounded-lg border border-ink-600 self-start" role="radiogroup" aria-label="Pages host">
          {([["cloudflare", "Cloudflare (free, unlimited traffic)"], ["netlify", "Netlify"]] as const).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={pagesKind === k} onClick={() => setPagesKind(k)} className={`btn btn-sm border-0 ${pagesKind === k ? "bg-ink-700" : "bg-transparent"}`}>{l}</button>)}
        </div>
        {moving && <p className="rounded-lg border border-sky-400/30 bg-sky-400/5 px-3 py-2 text-[13px] text-sky-100">Publishing moves the pages from {PAGES_LABEL[host!.kind]} to {PAGES_LABEL[pagesKind]}. The content and its editors stay where they are. Your {PAGES_LABEL[host!.kind]} site isn't deleted{host!.domain ? `, and ${host!.domain} needs connecting again afterwards` : ""}.</p>}
        {pagesKind === "netlify" ? <>
          <NetlifyAccount session={session} onToken={setToken} />
          <p className="text-[13px] text-ink-400">Netlify's free plan has 300 credits a month for the whole account: each publish from the Studio uses 15 and each GB of visitor traffic 20. When they run out, Netlify pauses the sites until the month resets. Edits made in the site's own Picaffectz Web Studio use none: they go to the database.</p>
        </> : <>
          {viaDb && (!cfAcc.ready || !siteAccKnown) ? <p className="flex items-center gap-2 text-[13px] text-emerald-300"><span className="h-2 w-2 rounded-full bg-emerald-400" />Publishing through your Cloudflare database: no Cloudflare token needed on this device. (Connecting a domain or a new site still needs the token, below.)</p> : null}
          {cfAcc.ui}
          {acctMove && <div className="flex flex-col gap-1.5 rounded-lg border border-sky-400/30 bg-sky-400/5 px-3 py-2.5 text-[13px] text-sky-100" aria-label="Moving to another account">
            <b>Moving this site from {accName(hostAcc)} to {accName(siteAcc)}</b>
            <span>Publishing makes the site on {accName(siteAcc)} (a new Worker named below). The site on {accName(hostAcc)} isn't deleted and keeps working until you move the domain.</span>
            <span>Its data: {dataMoved ? <>copied to {accName(siteAcc)} ✓</> : <>still on {accName(hostAcc)}. Copy it across in <b>2 · Database</b>, or leave it there (the new site reads it from the old account).</>}</span>
            {host!.domain && <span>Its domain {host!.domain}: still on {accName(hostAcc)}. After publishing, connect it in 3 · Your domain on the new site; Cloudflare gives new nameservers to switch at your domain company, and it moves when you do.</span>}
          </div>}
          <p className="text-[13px] text-ink-400">Cloudflare serves the pages from its network for free, with no traffic limit (a Worker with the site's files on your account). Edits made in the site's own Picaffectz Web Studio go to the database and don't need a publish.</p>
        </>}
        {(!host || moving) && pagesOk && (
          <Field label="Site name" htmlFor="nf-name" hint={`Address before you add a domain: ${pagesKind === "netlify" ? `https://${siteName || "name"}.netlify.app` : cfAddr || "…"}`}>
            <input id="nf-name" className="input" value={siteName} onChange={(e) => setSiteName(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} />
          </Field>
        )}
      </Sect>
      {host && !moving && host.kind === "netlify" && nf && <DomainCard host={host} nf={nf} onHost={async (h) => onIndex(await studio.updateMeta(project.id, { host: h }, "Update the site's domain"))} />}
      {host && !moving && host.kind === "cloudflare" && cfAcc.ready && siteAccKnown && <CfDomainCard host={host} acc={{ ...cfAcc, client: siteClient }} onHost={async (h) => onIndex(await studio.updateMeta(project.id, { host: h }, "Update the site's domain"))} />}
      </div>
      <div className="flex min-w-0 flex-col gap-4">

      {otherDb && !bridged && !cfSigned && (
        <section className="flex flex-col gap-2 rounded-xl border border-brand-400/40 bg-brand-500/5 p-4 text-[13px]" aria-label="Reach this site from every device">
          <b className="text-sm">This site has its own database</b>
          <span className="text-ink-300">Its content, photos and editors stay in <span className="font-mono">{host!.cf!.api.replace(/^https:\/\//, "")}</span> on its own Cloudflare account. To reach it from every device without signing in to it separately, add that account in <b>Settings → Hostings → Sites and hosting accounts</b>. Or sign in to it below with an email code (this device only).</span>
        </section>
      )}
      <Sect id="database" label="Supabase" title="2 · Database (content, photos and logins)">

        <div className="flex flex-wrap rounded-lg border border-ink-600 self-start" role="radiogroup" aria-label="Site database">
          {([["cloudflare", "Cloudflare"], ["supabase", "Supabase"]] as const).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={dbKind === k} disabled={!!host && !canMoveDb} onClick={() => setDbKind(k)} className={`btn btn-sm border-0 ${dbKind === k ? "bg-ink-700" : "bg-transparent"}`}>{l}</button>)}
        </div>
        <p className="text-[13px] text-ink-400">{dbKind === "cloudflare" ? ((cfSite ? !!studioApi && cfSite.api.replace(/\/+$/, "") !== studioApi.replace(/\/+$/, "") : ownDb) ? `This site's own database on its Cloudflare account, ${cfAcc.allAccounts.find((a) => a.id === siteAcc)?.name || "the one chosen above"} (a Worker and a D1 database there; other sites on that account share it). Sign-in codes are emailed through Resend.` : "The Studio's database on your Cloudflare (one Worker and a D1 database for all your sites). Sign-in codes are emailed through Resend.") : "One free Supabase project can hold several sites. A free project pauses after a week with no activity; restore it from the Supabase dashboard."}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Site ID" htmlFor="sb-site" hint="Names this site's rows and photo folder." warn={sb.site && !siteIdOk(sb.site) ? "Lowercase letters, numbers and dashes" : undefined}><input id="sb-site" className="input" disabled={!!host} value={sb.site} onChange={(e) => setSb({ ...sb, site: e.target.value.toLowerCase() })} /></Field>
          <Field label="Your email" htmlFor="sb-email" hint="Becomes the site's first editor. Used for the sign-in code."><input id="sb-email" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        </div>
        {dbKind === "cloudflare" ? (
          <div className="flex flex-col gap-3" aria-label="Cloudflare database">
            {dbMoving && <div className="flex flex-col gap-2 rounded-lg border border-sky-400/30 bg-sky-400/5 p-3 text-[13px] text-sky-100" aria-label="Move from Supabase">
              <p>Publishing copies this site from Supabase into the Cloudflare database: the live content (with edits made in the site's own Picaffectz Web Studio), unpublished edits, photos, editors and enquiries. Then the site reads from Cloudflare. Supabase isn't changed.</p>
              <p className="text-ink-300">a · Sign in to Supabase (to read unpublished edits and enquiries):</p>
              {sbSignIn}
              <label className="flex flex-col gap-1"><span className="text-ink-300">b · Editors to bring across, one email per line{editorsFound ? " (read from Supabase)" : ""}</span>
                <textarea aria-label="Editors to bring across" className="input h-20 font-mono text-xs" value={editors} onChange={(e) => setEditors(e.target.value)} placeholder="you@example.com" /></label>
              {editorsFound === false && <p className="text-ink-400">Supabase only shows each editor their own access, so add the others' emails here (add a Supabase access token in a new site's setup and the Studio reads them for you).</p>}
              <p className="text-ink-300">c · Set up the site in the Cloudflare database and sign in (below).</p>
            </div>}
            {!cfSite ? <>
              <section aria-label="Cloudflare">{pagesKind !== "cloudflare" && cfAcc.ui}{pagesKind === "cloudflare" && !cfAcc.ready && <p className="mb-2 text-[13px] text-amber-200">Connect Cloudflare in section 1 first: the same account holds the database.</p>}{cfp.ui}</section>
              <div className="flex flex-col gap-1 rounded-lg border border-ink-700 p-3"><Toggle id="site-own-db" checked={siteOwn || diySelf} onChange={(v) => { if (!diySelf) setSiteOwn(v); }} label="Give this site its own database" />{diySelf && <span className="text-[12px] text-ink-400">Always on for DIY self-edit websites.</span>}
                <span className="hint">{siteOwn ? <>A Cloudflare D1 database just for this site (<code className="font-mono">pcz-site-{sb.site.trim() || "…"}</code>): its content, photos, orders, customers and visits are kept apart from your other sites. Cloudflare's free plan allows 10 databases per account; Workers Paid allows 50,000.</> : "Kept in the Studio's shared database with your other sites."}</span></div>
              <button type="button" className="btn btn-pri btn-sm self-start" disabled={!!busy || !cfp.ready || !siteIdOk(sb.site) || !email.includes("@")} onClick={setupCf}>{busy === "cfsetup" ? (step?.detail || "Setting up") + "…" : "Set up on Cloudflare"}</button>
            </> : <>
              <p className="flex flex-wrap items-center gap-2 text-[13px] text-ink-300"><span className="h-2 w-2 rounded-full bg-emerald-400" />Site <b className="text-ink-100">{cfSite.site}</b> · its data in {sdb?.state === "ready" || (ownBound && !!host) ? <><b className="text-ink-100">its own database</b> (<code className="font-mono text-xs">pcz-site-{cfSite.site}</code>)</> : "the account's shared database"}, served by <code className="font-mono text-xs" title="The database service: the site's sign-ins and requests go here, and it reads the site's data from its database.">{cfSite.api.replace(/^https:\/\//, "")}</code>{ownBound && !host ? <> · <b className="text-ink-100">its own database</b> (pcz-site-{cfSite.site}), used from the first publish</> : null}.</p>
              {acctMove && host?.cf && <div className="flex flex-col gap-2 rounded-lg border border-sky-400/30 bg-sky-400/5 p-3 text-[13px]" aria-label="Move the data">
                <b className="text-ink-100">A database on {accName(siteAcc)}</b>
                {dataMoved ? <span className="text-emerald-300">Ready ✓ The site now uses the database on {accName(siteAcc)}{ownBound || siteOwn ? " (its own)" : ""}. Sign in to it below if asked, then publish.</span> : <>
                  <Toggle id="acct-own-db" checked={siteOwn} onChange={setSiteOwn} label="Into a database of its own there" />
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn btn-pri btn-sm" disabled={!!busy || !hostAcc} title={hostAcc ? "" : "The account the site is on now isn't connected on this device"} onClick={moveData}>{busy === "acct" ? (step?.detail || "Working") + "…" : `Copy the data to ${accName(siteAcc)}`}</button>
                    <button type="button" className="btn btn-sm" disabled={!!busy} onClick={() => newDbHere()}>New empty database on {accName(siteAcc)}</button>
                  </div>
                  {!hostAcc && <span className="hint text-amber-200">Copying needs the account the site is on now ({hostSub || "unknown"}): add it under Cloudflare accounts. Or make a new database here: publishing fills it with this project's content and photos.</span>}
                  <span className="hint">Or leave the data where it is: the site on the new account reads it from there.</span>
                </>}
              </div>}
              {dataStray && <div className="flex flex-col gap-2 rounded-lg border border-amber-400/40 bg-amber-400/5 p-3 text-[13px]" aria-label="Data on the main database">
                {dataMoved
                  ? <span className="text-emerald-300">Copied ✓ Its own database on {accName(siteAcc)} is ready. Publish once to switch the site to it, with “Replace the site's content” left off so the copied content stays (sign in to it below if asked).</span>
                  : <>
                    <b className="text-amber-100">Its data is in the Studio's main database</b>
                    <span className="text-ink-300">This site's pages are on {accName(siteAcc)}, but its content, photos, enquiries and orders are in the Studio's main database on {accName(mainAcc)}{diySelf ? " (its own database couldn't be made when it was built)" : ""}. Copy them into a database of its own on {accName(siteAcc)}, then publish once.</span>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="btn btn-pri btn-sm" disabled={!!busy} onClick={copyHere}>{busy === "acct" ? (step?.detail || "Copying") + "…" : `Copy its data into its own database on ${accName(siteAcc)}`}</button>
                      <button type="button" className="btn btn-sm" disabled={!!busy} onClick={() => newDbHere(true)}>Start empty there instead</button>
                    </div>
                    <span className="hint">Copying keeps the client's own edits, enquiries and orders. “Start empty” fills the new database from this project when you publish, and leaves those behind.</span>
                  </>}
              </div>}
              {/* Always on hand: a new, empty database of its own for this site on the account it is published to. */}
              {host?.cf && !acctMove && !dataStray && sdb?.state !== "ready" && <div className="flex flex-wrap items-center gap-2 rounded-lg border border-ink-700 p-3 text-[13px]" aria-label="New database">
                {dataMoved
                  ? <span className="text-emerald-300">New database ready on {accName(siteAcc)}. Sign in to it below if asked, then publish (keep “Replace the site's content” on).</span>
                  : <><span className="min-w-0 flex-1 text-ink-300">Start this site on a new, empty database of its own on {accName(siteAcc)}. Publishing fills it with this project's content and photos; the current database is left as it is.</span>
                      <button type="button" className="btn btn-sm" disabled={!!busy} onClick={() => newDbHere(true)}>{busy === "acct" ? (step?.detail || "Working") + "…" : `New database on ${accName(siteAcc)}`}</button></>}
              </div>}
              {host?.cf && !acctMove && !sdb && bridged && !cfSigned && <div className="flex flex-wrap items-center gap-2 rounded-lg border border-ink-700 p-3 text-[13px]" aria-label="Own database">
                <span className="min-w-0 flex-1 text-ink-300">To give this site its own database, sign in to its database once on this device (an emailed code).</span>
                <button type="button" className="btn btn-sm" disabled={!!busy} onClick={() => setWantSignIn(true)}>Sign in to its database</button>
              </div>}
              {host?.cf && !acctMove && !dataStray && sdb && (sdb.state === "ready"
                ? <p className="flex items-center gap-2 text-[13px] text-emerald-300" aria-label="Own database"><span className="h-2 w-2 rounded-full bg-emerald-400" />This site has its own database (<code className="font-mono text-xs">pcz-site-{cfSite.site}</code>).</p>
                : <div className="flex flex-wrap items-center gap-2 rounded-lg border border-ink-700 p-3 text-[13px]" aria-label="Own database">
                    <span className="min-w-0 flex-1 text-ink-300">{sdb.state === "copying" ? "Moving to its own database stopped part way. Run it again to finish." : "This site shares this account's database with your other sites. Move it to a database of its own on the same account."}</span>
                    <button type="button" className="btn btn-sm" disabled={!!busy} onClick={moveToOwn}>{busy === "sdb" ? (step?.detail || "Moving") + "…" : sdb.state === "copying" ? "Finish moving" : "Move to its own database"}</button>
                  </div>)}
            </>}
            {cfSite && needMail && (
              <div className="flex flex-col gap-2 rounded-lg border border-amber-400/40 bg-amber-400/5 p-3 text-[13px]" aria-label="Email for this database">
                <b className="text-ink-100">This site's database has no email yet</b>
                <span className="text-ink-300">Sign-in codes go out through the Studio's Resend, which is set in one place: {STUDIO_RESEND_PLACE}. Fill it in there (once), then send the code again. For this project's own Resend instead, choose Custom in its Email (Resend) card.</span>
                <div className="flex flex-wrap gap-2"><StudioResendLink />{onOther && <button type="button" className="btn btn-sm" disabled={!!busy} onClick={() => run("mail", async () => { if (await giveMail()) { setNeedMail(false); toast("This site's database now uses the Studio's Resend. Send the code again."); } })}>{busy === "mail" ? "Giving…" : "Give it the Studio's Resend now"}</button>}</div>
              </div>
            )}
            {cfSite && testOnly && (
              <div className="flex flex-col gap-2 rounded-lg border border-amber-400/40 bg-amber-400/5 p-3 text-[13px] text-amber-100" aria-label="Sign-in email">
                {testOnly && <>
                  <p>Resend is in test mode: it only emails <b>{testOnly}</b>, the address of your Resend account. Either:</p>
                  <button type="button" className="btn btn-pri btn-sm self-start" disabled={!!busy} onClick={useOwn}>Sign in as {testOnly}</button>
                  <p className="text-ink-300">(adds it as an editor of this site), or send codes from your own domain (below) so they reach any editor.</p>
                </>}
                <p className="text-ink-300" aria-label="Where to set the sign-in email">{testOnly ? "To send codes to any editor, " : ""}use a sender on a domain verified in Resend: for every site, in the Studio's Resend ({STUDIO_RESEND_PLACE}); for this site only, choose Custom in its <b>Email (Resend)</b> card (the project's editor, or the site's own admin page).</p>
              </div>
            )}
            {cfSite && bridged && !cfSigned && !wantSignIn ? (
              <p className="flex items-center gap-2 text-sm text-emerald-300"><span className="h-2 w-2 rounded-full bg-emerald-400" />The site keeps its own database on its Cloudflare account; this device reaches it through your Studio's database (no separate sign-in).</p>
            ) : cfSite && (cfSigned ? (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className={`h-2 w-2 rounded-full ${cfAccess === "ok" ? "bg-emerald-400" : "bg-amber-400"}`} />
                <span>Signed in as <b>{cfSigned}</b>{cfAccess === "ok" ? " · can edit this site" : " · not an editor of this site"}</span>
                <button type="button" className="btn btn-sm ml-auto" disabled={!!busy} onClick={() => run("check", () => cfCheck())}>Check access</button>
              </div>
            ) : (
              <div className="flex flex-wrap items-end gap-2">
                <button type="button" className="btn btn-sm" disabled={!!busy || !email.includes("@")} onClick={() => cfSend()}>{busy === "send" ? "Sending…" : codeSent ? "Send a new code" : "Email me a sign-in code"}</button>
                {codeSent && <><input aria-label="Code from the email" className="input w-32 font-mono" inputMode="numeric" maxLength={10} placeholder="123456" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
                  <button type="button" className="btn btn-pri btn-sm" disabled={!!busy || code.length < 6} onClick={cfVerify}>{busy === "verify" ? "Checking…" : "Sign in"}</button></>}
              </div>
            ))}
          </div>
        ) : <>
        {!demo && <SupabaseAuto nf={nf} studioToken={session.token} site={sb.site} email={email} defaultOpen={!sbReady} onFill={(url, key) => { setSb((x) => ({ ...x, url, key })); setManual(false); }} />}
        {sbReady && !manual && <p className="flex flex-wrap items-center gap-2 text-[13px] text-ink-300"><span className="h-2 w-2 rounded-full bg-emerald-400" />Project <code className="font-mono text-xs">{cleanUrl(sb.url)}</code> and its public key are filled in.<button type="button" className="text-brand-300 underline" onClick={() => setManual(true)}>Change by hand</button></p>}
        {!manual ? (!sbReady && <button type="button" className="self-start text-[13px] text-brand-300 underline" onClick={() => setManual(true)}>Or enter the details by hand</button>) : (
        <div className="flex flex-col gap-3 rounded-lg border border-ink-700 p-3" aria-label="Enter by hand">
          <div className="flex items-center gap-2"><b className="text-[13px] text-ink-100">By hand</b><button type="button" className="ml-auto text-[13px] text-brand-300 underline" onClick={() => setManual(false)}>Hide</button></div>
          <p className="text-[13px] text-ink-400"><a className="text-brand-300 underline" href={SB_NEW} target="_blank" rel="noopener noreferrer">Create a free project ↗</a>, then copy the values from <b>Project Settings → API</b>.</p>
        <div className="grid gap-3">
          <Field label="Project URL" htmlFor="sb-url" warn={sb.url && !sbUrlOk(sb.url) ? "Like https://abcd.supabase.co" : undefined}><input id="sb-url" className="input" inputMode="url" placeholder="https://abcd.supabase.co" value={sb.url} onChange={(e) => setSb({ ...sb, url: e.target.value })} /></Field>
        </div>
        <Field label="anon public key" htmlFor="sb-key" hint="The public key (never the service_role key). It's safe in a website: the setup SQL's rules decide what it can do."><input id="sb-key" className="input font-mono text-xs" autoComplete="off" value={sb.key} onChange={(e) => setSb({ ...sb, key: e.target.value })} /></Field>
        <div className="flex flex-col gap-2 rounded-lg border border-ink-700 p-3 text-[13px] text-ink-300">
          <b className="text-ink-100">Once per Supabase project </b>
          <ol className="list-decimal space-y-1 pl-4">
            <li>Run the setup SQL in <b>SQL Editor</b> (run it again for each new site or editor email).</li>
            <li>In <b>Authentication → Emails → Magic Link</b>, put <code className="font-mono">{"{{ .Token }}"}</code> in the message, so sign-in emails carry a 6-digit code.</li>
          </ol>
          <div className="flex gap-2"><button type="button" className="btn btn-sm" onClick={() => setShowSql(!showSql)}>{showSql ? "Hide setup SQL" : "Show setup SQL"}</button><button type="button" className="btn btn-sm" disabled={!email.includes("@") || !siteIdOk(sb.site)} onClick={() => copy(sql, toast)}>Copy setup SQL</button></div>
          {showSql && <textarea readOnly aria-label="Setup SQL" className="input h-48 font-mono text-[11px]" value={sql} />}
        </div>
        </div>)}
        {sbReady && sbSignIn}
        </>}
      </Sect>
      </div>
      </div>

      </div>
      <aside aria-label="Publish" className="flex flex-col gap-3 rounded-2xl border border-ink-700 bg-ink-950 p-4 shadow-lg xl:sticky xl:top-0">
      <div className="flex items-center gap-2"><span className={`grid h-7 w-7 place-items-center rounded-full text-[13px] font-extrabold ${pagesOk && dbOk ? "bg-emerald-500 text-white" : "bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/40"}`} aria-hidden>{pagesOk && dbOk ? "✓" : "!"}</span><b className="text-[15px]">Publish</b><span className="ml-auto text-[12px] text-ink-400">v{project.version + 1}</span></div>
      {host && <a className="truncate rounded-lg border border-ink-700 px-3 py-2 text-[13px] font-semibold text-brand-300 hover:border-brand-400" href={siteAddress(host)} target="_blank" rel="noopener" title="Open the live site">↗ {siteAddress(host).replace(/^https?:\/\//, "")}</a>}
      {host && !dbMoving && <Toggle id="hd-content" label="Replace the site's content with this version" checked={withContent} onChange={setWithContent} />}
      {host && !dbMoving && <p className="hint">{withContent ? "Overwrites the live content in the database, including edits made in the site's own Picaffectz Web Studio. Photos it already has aren't uploaded again." : "Updates pages, design code and the Picaffectz Web Studio only. Content edited in the site's own Picaffectz Web Studio is kept."}</p>}

      {pagesKind === "cloudflare" && !project.diy && <SubAddrPick sub={sub} published={!!host && host.kind === "cloudflare"} busy={busy === "publish"} />}
      <Field label="Version note (optional)" htmlFor="hd-note"><input id="hd-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <button type="button" className="btn btn-pri hidden w-full justify-center xl:flex" disabled={!!busy || !pagesOk || !dbOk || (mustFix && !anyway)} onClick={publish}>{busy === "publish" ? "Publishing…" : dbMoving ? `Move to Cloudflare and publish v${project.version + 1}` : host && !moving ? `Publish v${project.version + 1}` : `Move the site and publish v${project.version + 1}`}</button>
      {/* What publishing is doing: right under the Publish button that started it. */}
      {step && (
        <ol ref={(el) => { if (el && !el.dataset.seen) { el.dataset.seen = "1"; el.scrollIntoView({ block: "nearest", behavior: "smooth" }); } }} aria-label="Publishing progress" className="flex flex-col gap-1 rounded-lg border border-brand-500/40 bg-ink-950 p-3 text-[13px]" aria-live="polite">
          {step.i < 0 && <li>{step.detail}</li>}
          {stepsFor(pagesKind).map((s, i) => <li key={s} className={i < step.i ? "text-emerald-300" : i === step.i ? "text-ink-100" : "text-ink-500"}>{i < step.i ? "✓" : i === step.i ? "…" : "·"} {s}{i === step.i && step.detail ? ` (${step.detail})` : ""}</li>)}
        </ol>
      )}
      {pagesOk && dbOk && <p className="flex items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-400/5 px-3 py-2 text-[13px] text-emerald-200" role="status"><span className="h-2 w-2 rounded-full bg-emerald-400" />Everything is ready to publish.</p>}
      {!pagesOk || !dbOk ? (
        <div className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2.5 text-[13px] text-amber-100" role="status">
          <b>Publish is waiting for:</b>
          <ul className="mt-1 space-y-0.5">
            {pagesKind === "netlify" ? <li>{nf ? "✓" : "✗"} Netlify connected on this device{nf ? "" : " (section 1: paste your Netlify token)"}</li>
              : viaDb ? <li>✓ Publishing through your Cloudflare database (no token needed on this device)</li>
              : <li>{cfAcc.ready ? "✓" : "✗"} Cloudflare connected on this device{cfAcc.ready ? "" : cfAcc.helper.ready ? " (section 1: paste your Cloudflare token)" : " (section 1: deploy the Studio's helper, then paste your Cloudflare token)"}</li>}
            {dbKind === "cloudflare" ? <>
            {dbMoving && <li>{access === "ok" ? "✓" : "✗"} Signed in to Supabase as an editor of this site (section 2, step a)</li>}
            <li>{cfSite ? "✓" : "✗"} The site's database on Cloudflare{cfSite ? "" : " (section 2: Set up on Cloudflare)"}</li>
            <li>{cfAccess === "ok" ? "✓" : "✗"} {cfSigned ? (cfAccess === "ok" ? `Signed in as ${cfSigned}` : `Signed in as ${cfSigned}, but that email isn't an editor of this site`) : "Signed in to the database on this device (section 2: email me a sign-in code)"}</li>
            </> : <>
            <li>{sbReady ? "✓" : "✗"} Supabase details{sbReady ? "" : " (section 2: Project URL with nothing after .supabase.co, the anon key, and the Site ID)"}</li>
            <li>{access === "ok" ? "✓" : "✗"} {signed ? (access === "no" ? `Signed in as ${signed}, but that email isn't an editor of this site: run the setup SQL with it` : access === "error" ? `Couldn't check your access: ${accessErr}` : `Signed in as ${signed}, checking access…`) : "Signed in to Supabase on this device (section 2: email me a sign-in code). Each browser signs in once."}</li>
            </>}
          </ul>
        </div>
      ) : null}
      </aside>
      </div>
    </Modal>
  );
}

/** A numbered part of the publish window: its heading folds it away. Starts open; what is folded or opened is remembered on this device. */
function Sect({ id, label, title, children }: { id: string; label: string; title: ReactNode; children: ReactNode }) {
  const KEY = "studio-hostdlg-open";
  // Open unless folded on this device before: the two parts sit side by side on a desktop, with room for both.
  const [open, setOpen] = useState(() => { try { const v = localStorage.getItem(KEY); if (v === "all") return true; const j = JSON.parse(v || "{}"); return id in j ? !!j[id] : true; } catch { return true; } });
  return (
    <section className="rounded-2xl border border-ink-700 bg-ink-950 p-5 shadow-sm transition-shadow hover:shadow-md" aria-label={label}>
      <details className="group" open={open} onToggle={(e) => {
        if (e.target !== e.currentTarget) return;
        const o = e.currentTarget.open; if (o === open) return; setOpen(o);
        try { const v = localStorage.getItem(KEY), j = v && v !== "all" ? JSON.parse(v) : {}; j[id] = o; localStorage.setItem(KEY, JSON.stringify(j)); } catch { /* private mode */ }
      }}>
        <summary className="flex cursor-pointer select-none items-center gap-3">{(() => { const m = typeof title === "string" ? /^(\d+) · ([^(]+?)\s*(?:\((.+)\))?$/.exec(title) : null; return m ? <><span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-brand-500/15 text-[13px] font-extrabold text-brand-300 ring-1 ring-brand-400/30" aria-hidden>{m[1]}</span><span className="flex min-w-0 flex-col"><b className="text-[15px] leading-tight">{m[2]}</b>{m[3] && <span className="text-[12.5px] text-ink-400">{m[3]}</span>}</span><span className="sr-only">{title}</span></> : <b className="text-sm">{title}</b>; })()}<span className="ml-auto text-[12.5px] text-brand-300 underline group-open:hidden">Show</span><span className="ml-auto hidden text-[12.5px] text-brand-300 underline group-open:inline">Hide</span></summary>
        <div className="mt-4 flex flex-col gap-3">{children}</div>
      </details>
    </section>
  );
}

function DomainCard({ host, nf, onHost }: { host: HostCfg; nf: Netlify; onHost: (h: HostCfg) => Promise<void> }) {
  const toast = useToast();
  const [d, setD] = useState(host.domain || "");
  const [busy, setBusy] = useState("");
  const [dns, setDns] = useState<{ apex: boolean; www: boolean; seen: { apex: string[]; www: string[] } } | null>(null);
  const netlifyHost = `${host.siteName}.netlify.app`;
  const recs: DnsRecord[] = host.domain ? dnsRecords(host.domain, netlifyHost) : [];
  const run = async (k: string, fn: () => Promise<void>) => { setBusy(k); try { await fn(); } catch (e: any) { toast(e?.message || "Something went wrong", "bad"); } setBusy(""); };
  const connect = () => run("connect", async () => {
    const dom = cleanDomain(d);
    await nf.setDomain(host.siteId, dom);
    await onHost({ ...host, domain: dom });
    setDns(null);
    toast("Domain added on Netlify. Now add the DNS records below where you bought the domain.");
  });
  const check = () => run("check", async () => {
    const r = await checkDns(host.domain!, netlifyHost);
    setDns(r);
    if (r.apex && r.www) { await nf.provisionSsl(host.siteId); toast("DNS is right. Netlify is turning on HTTPS; it can take up to an hour."); }
  });
  const remove = () => run("remove", async () => { await nf.removeDomain(host.siteId); await onHost({ ...host, domain: undefined }); setD(""); setDns(null); toast("Domain removed. The site is back on its netlify.app address."); });
  return (
    <Sect id="domain" label="Domain" title="3 · Your domain (optional)">

      {!host.domain ? (
        <>
          <p className="text-[13px] text-ink-400">Buy a domain from any registrar (GoDaddy, Namecheap, Cloudflare, Google…), then connect it here. The site stays on {netlifyHost} until the DNS is set.</p>
          <div className="flex gap-2">
            <input aria-label="Domain" className="input min-w-0 flex-1" placeholder="yourname.com" value={d} onChange={(e) => setD(e.target.value)} />
            <button type="button" className="btn btn-pri btn-sm" disabled={!!busy || !domainOk(d)} onClick={connect}>{busy === "connect" ? "Connecting…" : "Connect domain"}</button>
          </div>
        </>
      ) : (
        <>
          <p className="text-[13px] text-ink-300">At your domain registrar, open the DNS settings for <b>{host.domain}</b> and add these records (remove other A or CNAME records for @ and www):</p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="text-ink-400"><tr><th className="py-1 pr-3">Type</th><th className="py-1 pr-3">Name / host</th><th className="py-1 pr-3">Value</th><th /></tr></thead>
              <tbody>{recs.map((r) => (
                <tr key={r.host} className="border-t border-ink-700 align-top">
                  <td className="py-2 pr-3 font-mono">{r.type}</td><td className="py-2 pr-3 font-mono">{r.host}</td>
                  <td className="py-2 pr-3"><span className="font-mono">{r.value}</span>{r.alt && <span className="block text-xs text-ink-400">{r.alt}</span>}</td>
                  <td className="py-2"><button type="button" className="btn btn-sm" onClick={() => copy(r.value, toast)}>Copy</button></td>
                </tr>))}
              </tbody>
            </table>
          </div>
          {dns && (
            <ul className="text-[13px]">
              <li className={dns.apex ? "text-emerald-300" : "text-amber-200"}>{dns.apex ? "✓" : "✗"} {host.domain} {dns.apex ? "points to Netlify" : `doesn't point to Netlify yet${dns.seen.apex.length ? ` (now: ${dns.seen.apex.join(", ")})` : ""}`}</li>
              <li className={dns.www ? "text-emerald-300" : "text-amber-200"}>{dns.www ? "✓" : "✗"} www.{host.domain} {dns.www ? "points to Netlify" : `doesn't point to Netlify yet${dns.seen.www.length ? ` (now: ${dns.seen.www.join(", ")})` : ""}`}</li>
              {!(dns.apex && dns.www) && <li className="mt-1 text-ink-400">DNS changes can take from a few minutes to a few hours to show. Check again later.</li>}
              {dns.apex && dns.www && <li className="mt-1 text-ink-300">All set. Publish once more so links and share previews use https://www.{host.domain}/.</li>}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-pri btn-sm" disabled={!!busy} onClick={check}>{busy === "check" ? "Checking…" : "Check DNS"}</button>
            <a className="btn btn-sm" href={`https://www.${host.domain}/`} target="_blank" rel="noopener">Open https://www.{host.domain} ↗</a>
            <button type="button" className="btn btn-sm ml-auto" disabled={!!busy} onClick={remove}>{busy === "remove" ? "Removing…" : "Remove domain"}</button>
          </div>
        </>
      )}
    </Sect>
  );
}

/** Your own domain on a Cloudflare-hosted site: the domain's DNS is on the same Cloudflare account, so the Studio
 *  attaches it to the site's Worker (Cloudflare adds the DNS records and HTTPS by itself). */
/** The domain box's frame: a collapsible section in a site's Publish window, or (plain) a titled box in Settings. */
function DomBox({ plain, children }: { plain?: string; children: ReactNode }) {
  return plain ? <div className="flex flex-col gap-3 rounded-lg border border-ink-700 p-3" aria-label="Domain"><b className="text-sm">{plain}</b>{children}</div>
    : <Sect id="domain" label="Domain" title="3 · Your domain (optional)">{children}</Sect>;
}
/** What the domain box needs of a Cloudflare connection (the account hook has it; a client Studio's goes through a database). */
export type DomAcc = { ready: boolean; account?: { id: string } | null; client: () => Promise<{ cf: Cloudflare }>; replaceToken: (t: string) => Promise<unknown> };
export function CfDomainCard({ host, acc, onHost, plain }: { host: HostCfg; acc: DomAcc; onHost: (h: HostCfg) => Promise<void>; /** A title: shown as a plain box instead of a collapsible section. */ plain?: string }) {
  const toast = useToast();
  const [d, setD] = useState(host.domain || host.domainSetup?.name || ""), [busy, setBusy] = useState(""), [err, setErr] = useState("");
  const [needPerm, setNeedPerm] = useState(false), [newTok, setNewTok] = useState("");
  const [status, setStatus] = useState<string>("");
  const pending = host.domainSetup;
  const account = host.account || acc.account?.id || "";
  const permErr = (e: any) => e instanceof CfError && (e.status === 403 || e.status === 401 || e.code === 9109 || e.code === 10000 || e.code === 1068);
  const run = async (k: string, fn: () => Promise<void>) => {
    setBusy(k); setErr("");
    try { await fn(); } catch (e: any) { if (permErr(e)) { setNeedPerm(true); setErr(`Your Cloudflare token isn't allowed to add domains yet. Cloudflare said: ${String(e?.message || "").replace(/^Cloudflare \(/, "(")}${e?.status ? ` [${e.status}]` : ""}. If you just pasted a new token and still see this, the domain may be on a different Cloudflare account than the one this site is hosted on: both must be the same account.`); } else setErr(e?.message || "Something went wrong"); }
    setBusy("");
  };
  /** Points the domain and www at the site (replacing old records for those two names) and records it. */
  const attach = async (cf: Cloudflare, dom: string, zoneId: string, sub = false) => {
    for (const hn of sub ? [dom] : [dom, "www." + dom]) await cf.addWorkerDomain(account, host.siteId, hn, zoneId);
    await onHost({ ...host, domain: dom, subdomain: sub || undefined, domainSetup: undefined });
    toast(plain ? `${dom} is connected. Cloudflare is turning on HTTPS; it takes a few minutes. The Studio opens there too: sign in once more on that address (each address keeps its own sign-in).` : `${dom} is connected. Cloudflare is turning on HTTPS; it takes a few minutes. Publish once more so links use https://${sub ? "" : "www."}${dom}/.`);
  };
  const setup = () => run("connect", async () => {
    const dom = cleanDomain(d), { cf } = await acc.client();
    let z = await cf.zoneNamed(dom);
    if (z && z.status === "active") return attach(cf, dom, z.id);
    // A subdomain (blog.example.com) of a domain already on this Cloudflare: just that name, no www.
    if (!z) {
      const parent = await cf.zoneFor(dom).catch(() => null);
      if (parent && parent.name !== dom) {
        const pz = await cf.zone(parent.id);
        if (pz.status !== "active") throw new Error(`${parent.name} is on your Cloudflare but still waiting for its nameservers to be switched. Once that's done, press this again.`);
        return attach(cf, dom, parent.id, true);
      }
    }
    if (!z) { setStatus("Adding " + dom + " to your Cloudflare (it copies the current DNS records, so email keeps working)…"); z = await cf.zoneCreate(account, dom); }
    setStatus("");
    await onHost({ ...host, domainSetup: { name: dom, zoneId: z.id, ns: z.name_servers || [], registrar: registrarHelp(z), at: new Date().toISOString() } });
  });
  const check = async (manual = false) => {
    if (!pending || busy) return;
    try {
      const { cf } = await acc.client();
      if (manual) await cf.zoneCheck(pending.zoneId);
      const z = await cf.zone(pending.zoneId);
      if (z.status === "active") { setBusy("connect"); try { await attach(cf, pending.name, z.id); } finally { setBusy(""); } return; }
      setStatus(manual ? "Not yet: Cloudflare still sees the old nameservers. Changes usually show within an hour (sometimes up to a day)." : "");
    } catch (e: any) { if (manual) setErr(e?.message || "Couldn't check."); }
  };
  // While waiting, check every 30 seconds (and once when the window opens).
  useEffect(() => { if (!pending || !acc.ready) return; check(); const t = setInterval(() => check(), 30_000); return () => clearInterval(t); }, [pending?.zoneId, acc.ready]);
  const cancel = () => run("remove", async () => { await onHost({ ...host, domainSetup: undefined }); setStatus(""); });
  const remove = () => run("remove", async () => {
    const { cf } = await acc.client(), dom = host.domain!;
    for (const x of await cf.workerDomains(account, host.siteId)) if (x.hostname === dom || (!host.subdomain && x.hostname === "www." + dom)) await cf.removeWorkerDomain(account, x.id);
    await onHost({ ...host, domain: undefined, subdomain: undefined }); setD("");
    toast("Domain removed. The site is back on its workers.dev address.");
  });
  const useNewToken = () => run("token", async () => { await acc.replaceToken(newTok); setNewTok(""); setNeedPerm(false); toast("New token saved on this device. Press the button again."); });
  const copy = (t: string) => { navigator.clipboard?.writeText(t).then(() => toast("Copied " + t)).catch(() => {}); };
  return (
    <DomBox plain={plain}>

      {host.domain ? <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <span className="h-2 w-2 rounded-full bg-emerald-400" /><span>Live on <b>{host.domain}</b>{!host.subdomain && <> and <b>www.{host.domain}</b></>}</span>
        <a className="btn btn-sm" href={siteAddress(host)} target="_blank" rel="noopener">Open ↗</a>
        <button type="button" className="btn btn-sm ml-auto" disabled={!!busy} onClick={remove}>{busy === "remove" ? "Removing…" : "Remove domain"}</button>
      </div> : pending ? <div className="flex flex-col gap-2.5 text-[13px]" aria-label="Domain waiting">
        <p className="text-ink-300"><b className="text-ink-100">{pending.name}</b> is added to your Cloudflare. One step left, at <b className="text-ink-100">{pending.registrar?.name || "your domain company"}</b>: switch its nameservers to Cloudflare's.</p>
        <ol className="list-decimal space-y-2 pl-5 text-ink-300">
          <li><a className="btn btn-pri btn-sm" href={pending.registrar?.url} target="_blank" rel="noopener noreferrer">Open {pending.registrar?.name || "your domain's"} nameserver settings ↗</a> <span className="text-ink-400">{pending.registrar?.how}.</span></li>
          <li><span>The two nameservers:</span>
            <div className="mt-1 flex flex-col gap-1">{pending.ns.map((n) => <div key={n} className="flex items-center gap-2"><code className="flex-1 rounded bg-ink-900 px-2 py-1 font-mono text-xs text-ink-100">{n}</code><button type="button" className="btn btn-sm" onClick={() => copy(n)}>Copy</button></div>)}</div></li>
          <li>That's all. The Studio connects <b>{pending.name}</b> and <b>www.{pending.name}</b> by itself as soon as Cloudflare sees the change (usually within an hour), with HTTPS. You can close this; it finishes the next time you open it.</li>
        </ol>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-sm" disabled={!!busy} onClick={() => run("check", () => check(true))}>{busy === "check" ? "Checking…" : busy === "connect" ? "Connecting…" : "Check now"}</button>
          <button type="button" className="btn btn-sm ml-auto" disabled={!!busy} onClick={cancel}>Cancel</button>
        </div>
      </div> : <>
        <p className="text-[13px] text-ink-400">Type your domain (yourname.com) or a subdomain of one already on your Cloudflare (blog.yourname.com) and press the button. If it's on your Cloudflare it's connected at once, with HTTPS (and www for a main domain); if not, the Studio adds it and gives you a link for the one step left at the company you bought it from.</p>
        <div className="flex gap-2">
          <input aria-label="Domain" className="input min-w-0 flex-1" placeholder="yourname.com" value={d} onChange={(e) => setD(e.target.value)} />
          <button type="button" className="btn btn-pri btn-sm" disabled={!!busy || !domainOk(d)} onClick={setup}>{busy === "connect" ? "Setting up…" : "Set up domain"}</button>
        </div>
      </>}
      {status && <p className="text-[13px] text-ink-300" role="status">{status}</p>}
      {err && <p role="alert" className="text-[13px] text-red-300">{err}</p>}
      {needPerm && <div className="flex flex-col gap-2 rounded-lg border border-amber-400/40 bg-amber-400/5 p-3 text-[13px] text-amber-100" aria-label="Token for domains">
        <p><a className="btn btn-pri btn-sm" href={CF_DB_TOKEN_PAGE} target="_blank" rel="noopener noreferrer">Create a token that can add domains ↗</a> Everything is ticked; press <b>Continue to summary → Create Token</b>, then paste it here. It replaces the old one on this device.</p>
        <div className="flex gap-2"><input aria-label="New Cloudflare token" className="input min-w-0 flex-1 font-mono text-xs" type="password" autoComplete="off" value={newTok} onChange={(e) => setNewTok(e.target.value)} placeholder="New Cloudflare API token" /><button type="button" className="btn btn-sm" disabled={!!busy || newTok.trim().length < 20} onClick={useNewToken}>{busy === "token" ? "Checking…" : "Use it"}</button></div>
      </div>}
    </DomBox>
  );
}

/* ---- A Studio project's address (name.picaffectz.com), when the Studio has website addresses set up (Settings → DIY Studio). ---- */
type SubInfo = { zone: string; host: string; state: string; suggest?: string };
async function subCall(project: string, body?: { on: boolean; name: string }): Promise<SubInfo | null> {
  const h = await designHost().catch(() => null); if (!h) return null;
  const q = `/dq/subproj?scope=${encodeURIComponent("studio:" + h.studio)}`;
  const r = body ? await cfCall<SubInfo>(h.api, q, { method: "POST", body: JSON.stringify({ project, ...body }) }) : await cfCall<SubInfo>(h.api, q + "&project=" + encodeURIComponent(project));
  // the Studio's lists show the address from now on
  if (body) cfCall<{ site: string; service?: string; url: string }[]>(h.api, `/dq/addresses?scope=${encodeURIComponent("studio:" + h.studio)}`).then(setDiyAddresses).catch(() => {});
  return r;
}
function useSubAddr(project: string, on: boolean) {
  const [info, setInfo] = useState<SubInfo | null>(null), [want, setWant] = useState(true), [name, setName] = useState("");
  useEffect(() => {
    if (!on) return; let live = true;
    subCall(project).then((r) => { if (!live || !r?.zone) return; setInfo(r); setWant(r.state !== "no"); setName((r.host ? r.host.slice(0, -(r.zone.length + 1)) : r.suggest) || ""); }).catch(() => {});
    return () => { live = false; };
  }, [project, on]);
  const apply = async () => { if (!info?.zone) return null; const r = await subCall(project, { on: want, name: name.trim() }); if (r) { setInfo(r); setName(r.host ? r.host.slice(0, -(r.zone.length + 1)) : name); } return r; };
  return { info, want, setWant, name, setName, apply };
}
function SubAddrPick({ sub, published, busy }: { sub: ReturnType<typeof useSubAddr>; published: boolean; busy: boolean }) {
  const [saving, setSaving] = useState(false), [err, setErr] = useState("");
  const { info, want, setWant, name, setName, apply } = sub;
  if (!info?.zone) return null;
  const cur = info.host ? info.host.slice(0, -(info.zone.length + 1)) : "", changed = want !== (info.state !== "no") || (want && name.trim() !== cur);
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-ink-700 p-3">
      <Toggle id="hd-sub" label="Website address" checked={want} onChange={setWant} />
      {want && <label className="flex items-center gap-0 rounded-lg border border-ink-600 bg-ink-950 text-[13px] focus-within:ring-2 focus-within:ring-brand-500/25">
        <input aria-label="Address name" className="min-w-0 flex-1 bg-transparent px-2.5 py-2 outline-none" value={name} onChange={(e) => setName(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").slice(0, 40))} placeholder="website-name" />
        <span className="shrink-0 pr-2.5 text-ink-400">.{info.zone}</span></label>}
      <p className="hint">{info.state === "off" && want ? "Off while its own domain is connected; it comes back if the domain is removed." : !want ? "It opens on its workers.dev link only." : info.host && info.state === "on" && !changed ? <>Opens at <a className="text-brand-300 underline" href={`https://${info.host}/`} target="_blank" rel="noopener">{info.host}</a></> : published ? "Press Apply to use it now." : "It's set up when you publish."}</p>
      {published && changed && <button type="button" className="btn btn-sm self-start" disabled={saving || busy || (want && !name.trim())} onClick={async () => { setSaving(true); setErr(""); try { await apply(); } catch (e: any) { setErr(e?.message || "Couldn't change it."); } setSaving(false); }}>{saving ? "Applying…" : "Apply"}</button>}
      {err && <p role="alert" className="text-[12.5px] text-red-300">{err}</p>}
    </div>
  );
}
