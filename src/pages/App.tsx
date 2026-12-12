import { GuideTourHost } from "../ui/GuideTour";
import { PreviewLinkPage } from "./PreviewLinkPage";
import { setIndexable } from "../lib/robots";
import { useEffect, useMemo, useRef, useState } from "react";
import { session as sess, device, watchIdle, type Session } from "../lib/auth";
import { GitHubRepo, MemoryRepo, type Repo } from "../lib/repo";
import { Gate } from "../ui/gate";
import { useToast } from "../ui/kit";
import { Workspace } from "./Workspace";
import { ThemesPage } from "./ThemesPage";
import { DesignPage, diyLookNow } from "./DesignPage";
import { setPageLook } from "../lib/brand";
// The DIY Studio page (its #/design address, or the bare address of its own domain, as seen on this device before)
// opens in its own colours from the first frame: no Studio colours or loader before it.
const DIY_HOME = "studio-diy-home";
const diyHere = () => { try { return /^#\/design(\?|$)/.test(location.hash) || (/^(#\/?)?$/.test(location.hash) && localStorage.getItem(DIY_HOME) === location.host); } catch { return false; } };
if (diyHere()) setPageLook(diyLookNow());
import { StudioPageLinks, StudioPageView } from "./StudioPage";
import { ReviewPage } from "./ReviewPage";
import { setBrand, useBrand } from "../lib/brand";
import { publicBrand } from "../lib/designapi";
import { writeDesignSettings } from "../lib/designs";
import { deviceSecret, loadHostConfig, type StudioHostCfg } from "../lib/studiohost";
import { backendOf, isHosted } from "../lib/backend";
import { StudioGate, sharedSource } from "../ui/StudioGate";
import { PreLoader, SkelDashboard, StepLoader } from "../ui/kit";
import { logoLoaderOn } from "../ui/BusyOverlay";
import { HelperLanding } from "./HelperBox";
import { helperHandoff } from "../lib/relay";
import { ghPublish } from "../lib/ghpublish";
import { ghRoute } from "../lib/repo";
import { cfDeployInfo, dbGitHub } from "../lib/cfdb";

export const NS = "site-studio";

/** ?data=github (remembered for this tab) opens the GitHub data on a Studio that shares the moved Studio's database. */
function githubData() {
  try {
    const q = new URLSearchParams(location.search).get("data");
    if (q === "github") sessionStorage.setItem("site-studio:data", "github"); else if (q === "shared") sessionStorage.removeItem("site-studio:data");
    return sessionStorage.getItem("site-studio:data") === "github";
  } catch { return false; }
}

// Back from a payment gateway's page to a DIY tracking page (?diytrack=…): open the DIY page, which reads it.
if (typeof location !== "undefined" && /[?&]diytrack=/.test(location.search) && !/^#\/design/.test(location.hash)) goTo("#/design");

/** Moves to an address without adding a step to the browser's history, so Back leaves the page instead of landing on the
 *  address that was only passed through (the plain DIY Studio address would show the Studio's sign-in). */
function goTo(h: string) { try { history.replaceState(history.state, "", location.pathname + location.search + h); } catch { location.hash = h; } }

export function App() {
  const toast = useToast();
  const brandName = useBrand().name;
  useEffect(() => { document.title = brandName; }, [brandName]);
  const [session, setSession] = useState<Session | null>(() => sess.load(NS));
  const [demo, setDemo] = useState(false);
  const [hash, setHash] = useState(location.hash);
  useEffect(() => { const on = () => setHash(location.hash); addEventListener("hashchange", on); return () => removeEventListener("hashchange", on); }, []);

  // A Studio moved to Netlify + Supabase finds its Supabase in studio.config.json (none on GitHub Pages).
  const [host, setHost] = useState<StudioHostCfg | null | undefined>(undefined);
  // GitHub Pages can share the moved Studio's database (studio.share.json); ?data=github opens the older GitHub data.
  useEffect(() => { loadHostConfig().then((c) => setHost(c && sharedSource(c) && githubData() ? null : c)); }, []);
  // Signed out on a Studio kept in Cloudflare: its own name, logo and colours (and whether DIY Studio is on) come from its database, so the sign-in and public pages look like the Studio even on a browser that has never been signed in.
  // Until it has answered, the plain address shows a loader, not the sign-in: on the DIY Studio or theme gallery address the answer sends the visitor straight to that page, and the sign-in would flash first.
  const [brandDone, setBrandDone] = useState(false);
  // On the DIY Studio's (or theme gallery's) own address, that page is the only page: an address that would show the
  // Studio instead (Back to the bare address, a stray link) goes back to it, without a new step in the history.
  const publicHome = useRef<{ re: RegExp; to: string } | null>(null);
  // On the DIY Studio's own address the page is the address itself (diy.example.com/), not …/#/design: the bare address
  // shows the DIY Studio, and a #/design without anything after it is tidied back to the bare address.
  const [diyHome, setDiyHome] = useState(false);
  const BARE = /^(#\/?)?$/;
  useEffect(() => {
    const on = () => { const home = publicHome.current; if (home && !sess.load(NS) && (!home.re.test(location.hash) || (home.to === "" && location.hash === "#/design"))) { goTo(home.to); setHash(location.hash); } };
    addEventListener("hashchange", on); addEventListener("popstate", on); return () => { removeEventListener("hashchange", on); removeEventListener("popstate", on); };
  }, []);
  useEffect(() => {
    if (!host || host.kind !== "cloudflare" || session) return;
    let live = true;
    const cap = setTimeout(() => { if (live) setBrandDone(true); }, 4000);
    publicBrand({ api: host.api, studio: host.studio }).then((b) => {
      if (!live || !b) return;
      setBrand({ name: b.name, logo: b.logo, v: b.v, tint: b.tint, mode: b.mode, anim: b.anim, layout: b.layout });
      writeDesignSettings(b.design);
      // The DIY Studio page's own address opens straight on that page.
      const dom = b.design?.domain, here = location.hostname.toLowerCase().replace(/^www\./, "");
      if (dom && here === dom) { publicHome.current = { re: /^(#\/?)?$|^#\/(design|preview\/|pages\/)/, to: "" }; setDiyHome(true); try { localStorage.setItem(DIY_HOME, location.host); } catch { /* private mode */ } } /* (a DIY customer's preview link opens here too) */
      else if (b.design?.gallery?.domain && here === b.design.gallery.domain) publicHome.current = { re: /^#\/(themes|pages\/)/, to: "#/themes" };
      const home = publicHome.current;
      if (home && (!home.re.test(location.hash) || (home.to === "" && location.hash === "#/design"))) goTo(home.to);
      setHash(location.hash);
    }).catch(() => {}).finally(() => { clearTimeout(cap); if (live) setBrandDone(true); });
    return () => { live = false; clearTimeout(cap); };
  }, [host?.kind, !!session]);
  // A Studio that signs in by email reaches its GitHub sites through its database, when that keeps a GitHub token.
  useEffect(() => {
    if (host?.kind !== "cloudflare") return;
    const check = () => cfDeployInfo(host.api).then((i) => { ghRoute.via = i.gh ? dbGitHub(host.api, "studio:" + host.studio) : undefined; });
    check();
    // Turned on from another Studio or tab: noticed when you come back to this one.
    addEventListener("focus", check); return () => removeEventListener("focus", check);
  }, [host]);
  // A GitHub sign-in from before this Studio shared the moved Studio's database: sign in again by email.
  // …and the other way round: an email sign-in, when this tab now opens the GitHub data (?data=github).
  useEffect(() => { if (host !== undefined && session && isHosted(session) !== !!host) { sess.clear(NS); setSession(null); } }, [host, session]);
  ghPublish.setLoginIsGitHub(!(session && isHosted(session)));
  const repo = useMemo<Repo | null>(() => (demo ? new MemoryRepo() : session ? (isHosted(session) && host ? backendOf(host).repo() : new GitHubRepo(session.cfg, session.token)) : null), [demo, session, host]);
  // Search engines may list the DIY Studio page (as a visitor sees it); the Studio, its theme gallery and the rest stay out.
  // What the address means: on the DIY Studio's own address, the bare address is the DIY Studio page.
  // (this device has seen this address as the DIY Studio's: it opens as that at once, without waiting for the Studio's
  //  answer, so a reload after a long idle spell, or a slow answer, never shows the Studio's sign-in there)
  const route = (diyHome || (!session && diyHere())) && !session && BARE.test(hash) ? "#/design" : hash;
  useEffect(() => { setIndexable(/^#\/design(\?|$)/.test(route) && !/[?&]track/.test(route) && !repo); /* (a customer's tracking page never is) */ }, [route, !!repo]);

  const signOut = (keepPage = false) => {
    if (host) backendOf(host).signOut().catch(() => {});
    sess.clear(NS);
    setSession(null);
    setDemo(false);
    if (!keepPage) location.hash = "";
  };
  /** A page anyone may open (the DIY Studio, the theme gallery, the Studio's own pages, preview and review links). */
  const onPublicPage = () => /^#\/(design|themes)(\?|$)|^#\/(pages|preview|review)\//.test(location.hash) || diyHere();

  useEffect(() => {
    if (!session) return;
    return watchIdle(NS, () => {
      // On a public page (the DIY Studio left open, say) the Studio signs out but the page stays: a reload shows the same page, not the sign-in.
      const keep = onPublicPage();
      signOut(keep);
      if (!keep) toast("Signed out after 30 minutes without activity");
    });
  }, [session]);

  // The helper's page hands its address back here (#helper=…): confirm it, then the Studio tab connects it.
  const handed = helperHandoff.fromHash(hash);
  if (handed) return <HelperLanding url={handed} />;

  // Themes and DIY Studio are public pages: no sign-in is checked for them; they open at once (a tab that is already signed in keeps showing them as signed in).
  const publicHash = /^#\/(design|themes)(\?|$)/.test(route);
  // (the DIY page, in its own colours already: just its background until it's ready, no Studio loader)
  if (publicHash && !repo && host === undefined) return diyHere() ? <div className="min-h-screen bg-ink-950" aria-busy="true" /> : <div className="grid min-h-screen place-items-center bg-ink-950"><StepLoader title="Starting the Studio" at={0} steps={["Finding where this Studio keeps its files"]} /></div>;

  // The theme gallery is public: anyone with the link can browse it without signing in.
  // DIY Studio: a chat that builds a preview site. Signed in, the Studio shows it (and keeps the previews).
  if (/^#\/design(\?|$)/.test(route) && !repo) return <DesignPage />;
  if (/^#\/themes(\?|$)/.test(hash)) return <ThemesPage signedIn={!!repo} />;

  // The Studio's own pages (privacy, terms…) are public too: #/pages/<name>.
  const pg = /^#\/pages\/([^?]+)/.exec(hash);
  if (pg && host !== undefined) return <StudioPageView slug={decodeURIComponent(pg[1])} host={host} repo={repo} />;

  // A project's preview link (#/preview/<key>) is public too: the link is the key; never listed by search engines.
  const pvm = /^#\/preview\/([a-f0-9]{32})/.exec(hash);
  if (pvm && host !== undefined) return <PreviewLinkPage token={pvm[1]} host={host} />;

  // A client's review link (#/review/<token>) is public too: the link is the key.
  const rvw = /^#\/review\/([a-f0-9]{32})/.exec(hash);
  if (rvw && host !== undefined) return <ReviewPage token={rvw[1]} host={host} />;

  if (host === undefined && !session && diyHere()) return <div className="min-h-screen bg-ink-950" aria-busy="true" />;
  if (host === undefined) return logoLoaderOn() ? <div className="grid min-h-screen place-items-center"><StepLoader title="Starting the Studio" at={0} steps={["Finding where this Studio keeps its files", "Signing in"]} /></div> : session ? <SkelDashboard /> : <PreLoader label="Starting the Studio" />;
  if (host?.kind === "cloudflare" && !repo && !brandDone && (hash === "" || hash === "#" || hash === "#/") && diyHere()) return <div className="min-h-screen bg-ink-950" aria-busy="true" />;
  if (host?.kind === "cloudflare" && !repo && !brandDone && (hash === "" || hash === "#" || hash === "#/")) return logoLoaderOn() ? <div className="grid min-h-screen place-items-center bg-ink-950"><StepLoader title="Starting the Studio" at={0} steps={["Finding where this Studio keeps its files", "Opening the page"]} /></div> : session ? <SkelDashboard /> : <PreLoader label="Starting the Studio" />;
  if (host && !repo) return <StudioGate links={<StudioPageLinks host={host} where="gate" />} cfg={host} brand={brandName} onIn={(email) => { const s: Session = { cfg: { owner: host.kind, repo: host.studio, branch: "main" }, token: deviceSecret(host.studio), username: email }; sess.save(NS, s); setSession(s); }} />;
  if (!repo) {
    return (
      <Gate ns={NS} brand={brandName} repoNoun="Studio's data repository" defaultRepo="studio-data"
        tokenHint="A fine-grained token with Contents: Read and write on the data repository, plus any site repositories you'll publish to."
        onAuthed={setSession} onDemo={() => setDemo(true)} footer={<StudioPageLinks host={host} where="gate" />} />
    );
  }

  return (<>
    <Workspace
      repo={repo}
      session={demo ? { cfg: repo.cfg, token: "", username: "demo" } : session!}
      onSession={setSession}
      onSignOut={() => signOut()}
      onForget={() => { device.clear(NS); signOut(); }}
    />
    <GuideTourHost />
  </>);
}
