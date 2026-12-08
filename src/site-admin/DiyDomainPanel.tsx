// Your domain: a DIY customer connects their own domain to their website. They type it, we add it, they switch its
// nameservers where they bought it (with help for each company), and it connects by itself, with HTTPS, as soon as that's
// done. Served by the Studio's own database (worker /dqm), where the order, its plan and the Cloudflare key are; the
// customer is known by the key of their tracking page. Shown on the tracking page and in the site's own admin page.
import { useEffect, useState } from "react";
import { cfCall } from "../lib/cfdb";
import { DOMAIN_PROVIDERS, providerOf } from "../lib/domainhelp";
import { SkelLines, useToast } from "../ui/kit";

type Dom = { name: string; status: "pending" | "connected"; ns?: string[]; registrar?: string; was?: string[]; at?: string; checked?: string };
type State = { eligible: boolean; ready?: boolean; domain?: Dom | null; url?: string; /** Not eligible: why (see WHY). */ why?: string };

/** Why this website can't connect a domain itself, in the customer's words. */
const WHY: Record<string, React.ReactNode> = {
  assist: <>Connecting your own domain from here opens once we've <b className="text-ink-100">approved</b> your website. Until then, send us the domain you'd like and we'll set it up.</>,
  unpaid: <>Connecting your own domain from here opens once your plan is paid and your website is <b className="text-ink-100">approved</b>. You can pay on your tracking page.</>,
  declined: <>This website's request was closed, so a domain can't be connected from here. Message us if that's a mistake.</>,
  unlinked: <>Your own domain can be connected once your website is online. Message us if it's online already.</>,
  other: <>Your <b className="text-ink-100">Self edit</b> plan is linked to another website address. Message us and we'll link it to this one.</>,
};

/** How the panel reaches the Studio: its database's address, the Studio, and the customer's DIY number and tracking key. */
export type DomConn = { api: string; studio: string; num: number; k: string };
const CONN_KEY = () => "pcz-diy-domain:" + location.host + location.pathname;
/** The site's admin page: the connection handed over by "Open my admin page" (in the address, after #pcz-diy=), kept on
 *  this device for next time; the address is tidied straight away. */
export function adminDomConn(): DomConn | null {
  try {
    const m = /[#&]pcz-diy=([^&]+)/.exec(location.hash);
    if (m) {
      const c = JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(m[1])))));
      if (c && /^https:\/\//.test(c.api) && c.studio && +c.num > 0 && c.k) localStorage.setItem(CONN_KEY(), JSON.stringify({ api: String(c.api), studio: String(c.studio), num: +c.num, k: String(c.k) }));
      history.replaceState(null, "", location.pathname + location.search);
    }
    const c = JSON.parse(localStorage.getItem(CONN_KEY()) || "null");
    return c && c.api && c.studio && +c.num > 0 && c.k ? c : null;
  } catch { return null; }
}
/** The address part "Open my admin page" adds, to hand the connection over. */
export const domConnHash = (c: DomConn) => "#pcz-diy=" + encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(c)))));

export function DiyDomainPanel({ conn, bare }: { conn: DomConn | null; /** Without its own card and heading (the tracking page puts it in its section). */ bare?: boolean }) {
  const toast = useToast();
  const [st, setSt] = useState<State | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(""), [d, setD] = useState(""), [open, setOpen] = useState(""), [help, setHelp] = useState(false);
  const call = (op = "", body: Record<string, unknown> = {}) => cfCall<State>(conn!.api, "/dqm/" + encodeURIComponent(conn!.studio), { method: "POST", auth: false, body: JSON.stringify({ num: conn!.num, k: conn!.k, ...(op ? { op } : {}), ...body }) });
  const run = async (what: string, f: () => Promise<State>) => { setBusy(what); setErr(""); try { setSt(await f()); } catch (e: any) { setErr(e?.message || "That didn't work. Try again."); } setBusy(""); };
  useEffect(() => { if (conn) run("load", () => call()); }, [conn?.api, conn?.num, conn?.k]);
  const dom = st?.domain || null, pending = dom?.status === "pending";
  // While waiting for the nameservers: check every minute (Cloudflare usually sees the change within an hour).
  useEffect(() => { if (!pending) return; const i = setInterval(() => call("check").then(setSt).catch(() => {}), 60_000); return () => clearInterval(i); }, [pending]);
  const prov = dom ? providerOf(dom.registrar, dom.was) : null;
  useEffect(() => { if (prov) setOpen(prov.id); }, [prov?.id]);
  const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => toast("Copied " + t), () => {});
  const shell = (body: React.ReactNode) => bare ? <div className="flex flex-col gap-4" aria-label="Your domain">{body}</div> : <section className="card flex max-w-3xl flex-col gap-4 p-5" aria-label="Your domain"><h3 className="text-[15px] font-extrabold">Your domain</h3>{body}</section>;
  if (!conn) return shell(<p className="text-sm text-ink-300">To connect your own domain, open this page from your <b className="text-ink-100">Track my web</b> page once: press <b className="text-ink-100">Open my admin page</b> there (the link is in the email we sent you). This device remembers it after that. You can also connect your domain right on your Track my web page.</p>);
  if (!st) return shell(err ? <p role="alert" className="text-sm text-red-300">{err}</p> : <SkelLines n={3} />);
  if (!st.eligible) return shell(<p className="text-sm text-ink-300">{WHY[st.why || ""] || <>Connecting your own domain from here comes with the <b className="text-ink-100">Self edit</b> plan. Ask us to connect a domain for you.</>}</p>);
  if (!st.ready) return shell(<p className="text-sm text-ink-300">Connecting a domain isn't available for this website yet. Message us and we'll set it up.</p>);
  return shell(<>
    {err && <p role="alert" className="rounded-lg border border-red-400/40 bg-red-400/5 px-3 py-2 text-[13px] text-red-200">{err}</p>}
    {dom?.status === "connected" ? <div className="flex flex-col gap-3">
      <p className="flex items-start gap-2 text-sm"><span className="mt-1.5 h-2 w-2 flex-none rounded-full bg-emerald-400" /><span>Your website is live on <b>{dom.name}</b> and <b>www.{dom.name}</b>. HTTPS can take a few minutes to start the first time.</span></p>
      <div className="flex flex-wrap gap-2"><a className="btn btn-pri btn-sm" href={`https://www.${dom.name}/`} target="_blank" rel="noopener">Open {dom.name} ↗</a>
        <button type="button" className="btn btn-sm ml-auto" disabled={!!busy} onClick={() => run("remove", () => call("remove"))}>{busy === "remove" ? "Removing…" : "Remove domain"}</button></div>
    </div> : pending && dom ? <div className="flex flex-col gap-4 text-[13.5px]">
      <p className="text-ink-300"><b className="text-ink-100">{dom.name}</b> is ready on our side. One step is left for you: at the company you bought it from{prov && prov.id !== "other" ? <> (<b className="text-ink-100">{prov.name}</b>)</> : null}, change its <b className="text-ink-100">nameservers</b> to these two:</p>
      <div className="flex flex-col gap-1.5" aria-label="Nameservers">{(dom.ns || []).map((n) => <div key={n} className="flex items-center gap-2"><code className="flex-1 rounded-lg bg-ink-900 px-3 py-2 font-mono text-[13px] text-ink-100">{n}</code><button type="button" className="btn btn-sm" onClick={() => copy(n)}>Copy</button></div>)}</div>
      <p className="text-ink-400">Then that's all: it connects by itself as soon as the change reaches us (usually within an hour, sometimes up to a day), with HTTPS. Your email keeps working. You can close this page.</p>
      <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-pri btn-sm" disabled={!!busy} onClick={() => run("check", async () => { const s = await call("check"); if (s.domain?.status !== "connected") toast("Not yet: the old nameservers are still in place. Changes usually show within an hour."); return s; })}>{busy === "check" ? "Checking…" : "I've changed them: check now"}</button>
        <button type="button" className="btn btn-ghost btn-sm ml-auto" aria-expanded={help} aria-controls="diy-dom-help" onClick={() => setHelp(!help)}>{help ? "Hide help" : "How to change nameservers"} {help ? "▴" : "▾"}</button>
        <button type="button" className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => run("remove", () => call("remove"))}>Use another domain</button></div>
    </div> : <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); run("add", () => call("add", { domain: d })); }}>
      <p className="text-sm text-ink-300">Your website is at <a className="text-brand-300 underline" href={st.url} target="_blank" rel="noopener">{(st.url || "").replace(/^https:\/\//, "").replace(/\/$/, "")}</a>. Put it on a domain you own, like <b className="text-ink-100">yourname.com</b>. Buy one from any domain company first if you don't have one.</p>
      <label className="label" htmlFor="diy-dom">Your domain</label>
      <div className="flex flex-wrap items-stretch gap-2"><input id="diy-dom" className="input min-w-0 flex-1 font-mono" placeholder="example.com" autoComplete="off" spellCheck={false} value={d} onChange={(e) => setD(e.target.value)} /><button type="submit" className="btn btn-pri" disabled={!!busy || d.trim().length < 4}>{busy === "add" ? "Adding…" : "Connect"}</button></div>
      <span className="hint">The main domain (example.com): www.example.com is added too.</span>
    </form>}
    {!pending && dom?.status !== "connected" && <button type="button" className="btn btn-ghost btn-sm self-start" aria-expanded={help} aria-controls="diy-dom-help" onClick={() => setHelp(!help)}>{help ? "Hide help" : "How to change nameservers"} {help ? "▴" : "▾"}</button>}
    {dom?.status !== "connected" && help && <div id="diy-dom-help" className="border-t border-ink-700 pt-4" aria-label="Domain help">
      <b className="text-sm">Help: changing nameservers at your domain company</b>
      <div className="mt-2 flex flex-col gap-1.5">{DOMAIN_PROVIDERS.map((p) => <div key={p.id} className="rounded-lg border border-ink-700">
        <button type="button" aria-expanded={open === p.id} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13.5px] font-semibold" onClick={() => setOpen(open === p.id ? "" : p.id)}><span className="flex-1">{p.name}{prov?.id === p.id && p.id !== "other" ? <span className="ml-2 rounded-full bg-brand-500/15 px-2 py-0.5 text-[11px] text-brand-200">Your domain is here</span> : null}</span><span aria-hidden>{open === p.id ? "−" : "+"}</span></button>
        {open === p.id && <div className="px-3 pb-3 text-[13px] text-ink-300"><ol className="list-decimal space-y-1 pl-5">{p.steps.map((x) => <li key={x}>{x}</li>)}</ol><a className="mt-2 inline-block text-brand-300 underline" href={p.url} target="_blank" rel="noopener noreferrer">Open {p.id === "other" ? "Cloudflare's guide" : p.name} ↗</a></div>}
      </div>)}</div>
    </div>}
  </>);
}
