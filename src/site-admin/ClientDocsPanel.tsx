import { useEffect, useRef, useState } from "react";
import { cfCall } from "../lib/cfdb";
import { SiteDbSignIn, useSiteDbSigned } from "../pages/Connections";
import { fmtDate } from "../lib/util";
import { SkelPanel, useToast } from "../ui/kit";

// Client area (a business site on a Cloudflare database): what each signed-in customer and the business share with each
// other. A file (up to 10 MB) or a link, each with its own thread of comments in formatted text. The business can open
// any customer who has an account, share something with them, comment, download and remove. The database cleans every
// comment (plain formatting only), so what is shown here is safe to show as it is.
type Note = { who: string; by: string; body: string; at: string };
type Doc = { id: number; who: string; kind: string; name: string; url: string; size: number; order: string; by: string; at: string; notes: Note[] };
type Who = { ckey: string; n: number; last: string; name: string | null };
const size = (n: number) => (n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");
const FMT: [cmd: string, mark: string, label: string][] = [["bold", "B", "Bold"], ["italic", "I", "Italic"], ["underline", "U", "Underline"], ["strikeThrough", "S", "Strike through"], ["insertUnorderedList", "•", "Bulleted list"], ["insertOrderedList", "1.", "Numbered list"], ["h3", "H", "Heading"], ["blockquote", "❝", "Quote"], ["pre", "</>", "Code"], ["link", "Link", "Link"], ["removeFormat", "Clear", "Clear formatting"]];

/** A small formatted-text box: the usual marks, a link, and nothing else. Its HTML is cleaned by the database when sent. */
function NoteBox({ boxRef, label }: { boxRef: React.RefObject<HTMLDivElement>; label: string }) {
  const [link, setLink] = useState<string | null>(null), keep = useRef<Range | null>(null);
  const run = (cmd: string) => { const el = boxRef.current; if (!el) return; el.focus();
    try { if (cmd === "h3" || cmd === "blockquote" || cmd === "pre") document.execCommand("formatBlock", false, cmd); else document.execCommand(cmd, false); } catch { /* not available in this browser */ } };
  const askLink = () => { const s = getSelection(); keep.current = s && s.rangeCount && boxRef.current?.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null; setLink("https://"); };
  const putLink = () => { const u = (link || "").trim(), el = boxRef.current; setLink(null); if (!el || !/^(https?:\/\/|mailto:)\S+$/i.test(u)) return; el.focus(); const s = getSelection(); if (s && keep.current) { s.removeAllRanges(); s.addRange(keep.current); }
    try { if (s && !s.isCollapsed) document.execCommand("createLink", false, u); else document.execCommand("insertHTML", false, `<a href="${u.replace(/"/g, "%22")}">${u.replace(/[<>&]/g, "")}</a>`); } catch { /* not available */ } };
  return <div className="overflow-hidden rounded-xl border border-ink-600">
    <div className="flex flex-wrap gap-0.5 border-b border-ink-700 bg-ink-850 p-1" role="toolbar" aria-label="Formatting">{FMT.map(([c, m, l]) => <button key={c} type="button" title={l} aria-label={l} onMouseDown={(e) => e.preventDefault()} onClick={() => (c === "link" ? askLink() : run(c))} className="h-7 min-w-7 rounded-md px-1.5 text-[12.5px] font-bold text-ink-200 hover:bg-ink-700">{m}</button>)}</div>
    {link !== null && <div className="flex gap-2 border-b border-ink-700 p-2"><input className="input flex-1 py-1 text-[13px]" autoFocus value={link} aria-label="Link address" onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); putLink(); } if (e.key === "Escape") setLink(null); }} /><button type="button" className="btn btn-sm" onClick={putLink}>Add link</button></div>}
    <div ref={boxRef} contentEditable suppressContentEditableWarning role="textbox" aria-multiline aria-label={label} className="rich-note min-h-[4.5rem] px-3 py-2 text-[13.5px] text-ink-100 outline-none" />
  </div>;
}

export function ClientDocsPanel({ cf, on }: { cf?: { api: string; site: string } | null; on?: boolean }) {
  const toast = useToast(), signed = useSiteDbSigned(cf), path = cf ? `/c/docs?scope=${encodeURIComponent("site:" + cf.site)}` : "";
  const [who, setWho] = useState<Who[] | null>(null), [err, setErr] = useState(""), [key, setKey] = useState(""), [typed, setTyped] = useState("");
  const [docs, setDocs] = useState<Doc[] | null>(null), [busy, setBusy] = useState(""), [open, setOpen] = useState(0), [link, setLink] = useState(false), [url, setUrl] = useState(""), [name, setName] = useState(""), [order, setOrder] = useState("");
  const note = useRef<HTMLDivElement>(null), file = useRef<HTMLInputElement>(null);
  const call = async (body: any, tag: string) => { if (!cf) return null; setBusy(tag);
    try { const r = await cfCall<any>(cf.api, path, { method: "POST", body: JSON.stringify(body) }); setBusy(""); return r; }
    catch (e: any) { setBusy(""); toast(e?.status === 404 ? "This needs the database updated once (Settings → Updates → Database update)." : e?.message || "That didn't work. Try again.", "bad"); return null; } };
  const loadWho = async () => { if (!cf || !signed) return; setErr(""); try { const r = await cfCall<any>(cf.api, path, { method: "POST", body: JSON.stringify({ op: "who" }) }); setWho(r.rows || []); } catch (e: any) { setWho([]); setErr(e?.status === 404 ? "This needs the database updated once (Settings → Updates → Database update)." : e?.message || "Couldn't load the client area."); } };
  useEffect(() => { void loadWho(); }, [cf?.api, cf?.site, signed]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = async (k: string) => { const ck = k.trim().toLowerCase(); if (!ck) return; setKey(ck); setDocs(null); setOpen(0); setLink(false); const r = await call({ op: "list", key: ck }, "list"); setDocs(r?.docs || []); };
  const got = (r: any) => { if (r?.docs) { setDocs(r.docs); void loadWho(); } return !!r?.docs; };
  const upload = (f: File | undefined) => { if (!f) return; if (f.size > 10 * 1024 * 1024) return toast("That file is over 10 MB. Share a link to it instead.", "bad");
    const rd = new FileReader(); rd.onload = async () => { const s = String(rd.result || ""); if (got(await call({ op: "add", key, kind: "file", name: f.name, b64: s.slice(s.indexOf(",") + 1), order }, "file"))) toast("Shared with the customer."); if (file.current) file.current.value = ""; }; rd.readAsDataURL(f); };
  const share = async () => { if (!/^https?:\/\//i.test(url.trim())) return toast("Paste a link that starts with https://", "bad"); if (got(await call({ op: "add", key, kind: "link", url: url.trim(), name: name.trim(), order }, "link"))) { setUrl(""); setName(""); setLink(false); toast("Shared with the customer."); } };
  const send = async (d: Doc) => { const el = note.current; if (!el || !el.textContent?.trim()) return toast("Write a comment first.", "bad"); if (got(await call({ op: "note", key, doc: d.id, body: el.innerHTML }, "note"))) el.innerHTML = ""; };
  const get = async (d: Doc) => { const r = await call({ op: "get", key, doc: d.id }, "get" + d.id); if (!r?.b64) return; const bin = atob(r.b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const href = URL.createObjectURL(new Blob([u8], { type: r.type || "application/octet-stream" })), a = document.createElement("a"); a.href = href; a.download = r.name || "file"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(href), 30000); };

  if (!cf) return <section className="card max-w-3xl p-5 text-sm text-ink-300" aria-label="Client area"><h3 className="mb-1 text-[15px] font-extrabold text-ink-100">Client area</h3>This works once the site is published on a Cloudflare database: that is where customers sign in and where shared files are kept.</section>;
  if (!signed) return <div className="max-w-3xl"><SiteDbSignIn cf={cf} what="show its client area" /></div>;
  if (!who) return <SkelPanel label="Loading the client area" />;
  return <div className="flex max-w-4xl flex-col gap-4" data-client-docs>
    {on === false && <p className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-2.5 text-[13px] text-amber-100" role="note">The client area is switched off for this site (Website Account Settings), so customers can't sign in to it. What was shared before is still here.</p>}
    {err && <p className="text-sm text-red-300" role="alert">{err}</p>}
    <section className="card flex flex-col gap-3 p-5" aria-label="Customers">
      <h3 className="text-[15px] font-extrabold text-ink-100">Customers</h3>
      <p className="text-sm text-ink-300">Open a customer to see what you and they have shared, add a file or a link for them, and reply in the comments. A customer is known by the email (or mobile number) they sign in with.</p>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void pick(typed); }}><input className="input min-w-0 flex-1 basis-64" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="A customer's sign-in email" aria-label="A customer's sign-in email" /><button className="btn btn-sm" disabled={!typed.trim() || !!busy}>Open</button></form>
      {who.length ? <ul className="divide-y divide-ink-700 overflow-hidden rounded-xl border border-ink-700">{who.map((w) => <li key={w.ckey}><button type="button" onClick={() => void pick(w.ckey)} aria-current={key === w.ckey} className={`flex w-full flex-wrap items-center gap-x-3 gap-y-0.5 px-3.5 py-2.5 text-left hover:bg-ink-850 ${key === w.ckey ? "bg-ink-850" : ""}`}><b className="min-w-0 flex-1 break-words text-[14px] text-ink-100">{w.name || w.ckey}</b><span className="text-[12.5px] text-ink-400">{w.name ? w.ckey + " · " : ""}{w.n} item{w.n === 1 ? "" : "s"} · {fmtDate(w.last)}</span></button></li>)}</ul>
        : <p className="text-[13px] text-ink-400">Nobody has shared anything yet. Type a customer's sign-in email above to share something with them first.</p>}
    </section>
    {key && <section className="card flex flex-col gap-3 p-5" aria-label={`Shared with ${key}`}>
      <h3 className="break-words text-[15px] font-extrabold text-ink-100">{who.find((w) => w.ckey === key)?.name || key}</h3>
      <div className="flex flex-col gap-2 rounded-xl border border-dashed border-ink-600 p-3">
        <div className="flex flex-wrap items-center gap-2"><input ref={file} type="file" hidden onChange={(e) => upload(e.target.files?.[0])} /><button type="button" className="btn btn-sm" disabled={!!busy} onClick={() => file.current?.click()}>{busy === "file" ? "Uploading…" : "Upload a file"}</button><button type="button" className="btn btn-sm" onClick={() => setLink((v) => !v)}>{link ? "Cancel" : "Share a link"}</button>
          <input className="input w-44 py-1.5 text-[13px]" value={order} onChange={(e) => setOrder(e.target.value)} placeholder="Order number (optional)" aria-label="Order number (optional)" /></div>
        {link && <div className="flex flex-wrap gap-2"><input className="input min-w-0 flex-1 basis-56 py-1.5 text-[13px]" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://drive.google.com/…" aria-label="Link" /><input className="input min-w-0 flex-1 basis-40 py-1.5 text-[13px]" value={name} onChange={(e) => setName(e.target.value)} placeholder="What it is (optional)" aria-label="Name" /><button type="button" className="btn btn-pri btn-sm" disabled={!!busy} onClick={() => void share()}>{busy === "link" ? "Sharing…" : "Share"}</button></div>}
        <span className="text-[12px] text-ink-400">A PDF, a picture, a Word, Excel or PowerPoint file, a CSV, a text file or a ZIP, up to 10 MB. For anything larger, share a link.</span>
      </div>
      {!docs ? <SkelPanel label="Loading what was shared" /> : docs.length === 0 ? <p className="text-[13px] text-ink-400">Nothing shared with this customer yet.</p> : docs.map((d) => <article key={d.id} className={`flex flex-col gap-2 rounded-xl border border-ink-700 p-3 ${d.who === "customer" ? "border-l-[3px] border-l-brand-400" : ""}`}>
        <div className="flex flex-wrap items-start gap-x-3 gap-y-1"><div className="min-w-0 flex-1 basis-56"><b className="break-words text-[14px] text-ink-100">{d.kind === "link" ? <a className="underline" href={d.url} target="_blank" rel="noopener noreferrer">{d.name}</a> : d.name}</b>
            <span className="block text-[12.5px] text-ink-400">{d.who === "customer" ? "From the customer" : `From ${d.by || "the team"}`} · {fmtDate(d.at)}{d.kind === "file" ? " · " + size(d.size) : " · link"}{d.order ? " · order " + d.order : ""}</span></div>
          <div className="flex flex-wrap gap-1.5">{d.kind === "file" && <button type="button" className="btn btn-sm" disabled={!!busy} onClick={() => void get(d)}>{busy === "get" + d.id ? "…" : "Download"}</button>}<button type="button" className="btn btn-sm" aria-expanded={open === d.id} onClick={() => setOpen(open === d.id ? 0 : d.id)}>{d.notes.length ? `${d.notes.length} comment${d.notes.length === 1 ? "" : "s"}` : "Comment"}</button><button type="button" className="btn btn-sm text-red-300" disabled={!!busy} onClick={async () => { if (got(await call({ op: "remove", key, doc: d.id }, "del"))) toast("Removed."); }}>Remove</button></div></div>
        {open === d.id && <div className="flex flex-col gap-2 border-t border-ink-700 pt-2">
          {d.notes.map((n, i) => <div key={i} className={`rounded-lg bg-ink-850 px-3 py-2 ${n.who === "business" ? "ml-5" : ""}`}><span className="text-[12px] text-ink-400">{n.who === "customer" ? "The customer" : n.by || "The team"} · {fmtDate(n.at)}</span><div className="rich-note text-[13.5px] text-ink-100" dangerouslySetInnerHTML={{ __html: n.body }} /></div>)}
          <NoteBox boxRef={note} label="Write a comment" /><div><button type="button" className="btn btn-pri btn-sm" disabled={!!busy} onClick={() => void send(d)}>{busy === "note" ? "Sending…" : "Send comment"}</button></div></div>}
      </article>)}
    </section>}
  </div>;
}
