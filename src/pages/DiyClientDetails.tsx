// Client details: what a DIY customer sent for their website (their notes and documents), from their tracking page once the
// design was confirmed. Shown on the back of the project's card and in the project (Publish & tools → Client details).
import { useEffect, useState } from "react";
import { designHost, diyBriefFile, diyGet, diyMarkPaid, diyReply, diyWaive, type DesignHost, type DiyBrief, type DiyFile } from "../lib/designapi";
import { mdToHtml } from "../lib/richtext";
import { fmtSize, saveBlob } from "../lib/diybrief";
import { fileDoc } from "../lib/doctext";
import { checkDoc, docText } from "../lib/projectdoc";
import { Modal, SkelLines } from "../ui/kit";

const day = (iso: string) => { try { return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }); } catch { return ""; } };
const icon = (n: string) => (/\.(docx?|odt|rtf)$/i.test(n) ? "W" : /\.(xlsx?|csv|ods)$/i.test(n) ? "X" : /\.pdf$/i.test(n) ? "PDF" : /\.(jpe?g|png|webp)$/i.test(n) ? "IMG" : /\.txt$/i.test(n) ? "TXT" : "FILE");

const SHEET_EXT = /\.(docx|xlsx|csv|txt)$/i;
/** `kind` and `onFill`: a document that is the details sheet for this kind of website gets a button that fills the project from it. */
export function ClientDetails({ num, compact = false, kind, onFill, onReplied }: { num: number; compact?: boolean; kind?: string; onFill?: (f: File) => Promise<void>; /** After a reply or Re-submit (the card stops pulsing). */ onReplied?: () => void }) {
  const [fit, setFit] = useState<Record<number, { ok: boolean; why: string }>>({}), [filling, setFilling] = useState(-1);
  const [waived, setWaived] = useState(false);
  const [dbNote, setDbNote] = useState(""), [dbOwn, setDbOwn] = useState(false), [subNote, setSubNote] = useState("");
  const [pay, setPay] = useState<{ paid: boolean; note: string } | null>(null), [maxReq, setMaxReq] = useState(3), [plan, setPlan] = useState<"self" | "studio">("studio"), [marking, setMarking] = useState(false);
  const [notes, setNotes] = useState<{ id?: number; who: string; body: string; at: string; files?: DiyFile[] }[]>([]), [reply, setReply] = useState(""), [sending, setSending] = useState(false);
  const [h, setH] = useState<DesignHost | null>(null), [b, setB] = useState<DiyBrief | null | undefined>(undefined), [who, setWho] = useState(""), [err, setErr] = useState(""), [dl, setDl] = useState(-1);
  useEffect(() => {
    let live = true;
    designHost().then(async (x) => {
      if (!live) return; setH(x); if (!x) { setErr("The Studio's database isn't connected on this device."); return; }
      try { const s = await diyGet(x, num); if (!live) return; const d: any = s.data || {}; setWho([s.name, s.email].filter(Boolean).join(" · ")); setMaxReq(3 + (+d.extraReq || 0)); setWaived(!!d.payWaived); setPlan(d.choice === "self" ? "self" : "studio"); setDbNote(d.plan === "self" && d.auto?.site && d.auto?.dbNote ? String(d.auto.dbNote) : ""); setDbOwn(d.auto?.db === "own"); setSubNote(d.auto?.subNote ? String(d.auto.subNote) : "");
        setPay({ paid: !!d.paidAt, note: d.paidAt ? (d.paid?.gw === "coupon" ? `Nothing to pay · coupon ${d.paid?.coupon?.code || ""} (100% off ₹${(+d.paid?.coupon?.full || 0).toLocaleString("en-IN")}) · ${d.plan === "self" ? "Self edit" : "Assist"}` : d.paid?.gw === "studio" && !(+d.paid?.amount) ? `Marked paid by the Studio · ${d.plan === "self" ? "Self edit" : "Assist"}` : `Paid ₹${(+d.paid?.amount || 0).toLocaleString("en-IN")}${d.paid?.coupon?.code ? ` · coupon ${d.paid.coupon.code} (${d.paid.coupon.pct}% off ₹${(+d.paid.coupon.full || 0).toLocaleString("en-IN")})` : ""} · ${d.plan === "self" ? "Self edit" : "Assist"}`) : "" }); setNotes(Array.isArray(s.notes) ? s.notes : []); setB(d.brief?.at ? { at: d.brief.at, body: String(d.brief.body || ""), files: Array.isArray(d.brief.files) ? d.brief.files : [] } : null); }
      catch (e: any) { if (live) setErr(e?.message || "Couldn't load it."); }
    });
    return () => { live = false; };
  }, [num]);
  const fetchFile = async (i: number) => { const f = await diyBriefFile(h!, num, i), bytes = Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0)); return new File([bytes], f.name, { type: f.type || "application/octet-stream" }); };
  // Documents in a details sheet's format (Word, Excel, CSV or text) are read here to see whether they're this kind of website's sheet.
  useEffect(() => {
    if (!h || !b || !kind || !onFill) return; let live = true;
    (async () => { for (let i = 0; i < b.files.length; i++) { if (!SHEET_EXT.test(b.files[i].name) || b.files[i].gone) continue; try { const file = await fetchFile(i), doc = await fileDoc(file), c = checkDoc(kind, { name: file.name, doc, text: docText(doc) }); if (live) setFit((m) => ({ ...m, [i]: c.ok ? (c.sheet ? { ok: true, why: c.found.length ? "Has: " + c.found.join(", ") : "" } : { ok: false, why: "" }) : { ok: false, why: /details sheet/i.test(c.why) ? c.why : "" } })); } catch { /* not readable: no button */ } } })();
    return () => { live = false; };
  }, [h, b?.at, kind]);
  const fill = async (i: number) => { if (!onFill) return; setFilling(i); try { await onFill(await fetchFile(i)); } catch (e: any) { setErr(e?.message || "Couldn't fill the project."); } setFilling(-1); };
  const get = async (i: number, note?: number) => {
    if (!h) return; setDl(note ? note * 100 + i : i);
    try { const f = await diyBriefFile(h, num, i, note), bytes = Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0)); saveBlob(new Blob([bytes], { type: f.type || "application/octet-stream" }), f.name); }
    catch (e: any) { setErr(e?.message || "Couldn't download it."); }
    setDl(-1);
  };
  const send = async () => {
    if (!h || reply.trim().length < 2) return; setSending(true);
    try { const r = await diyReply(h, num, reply.trim()); setNotes(r.notes || []); setReply(""); onReplied?.(); } catch (e: any) { setErr(e?.message || "Couldn't send the reply."); }
    setSending(false);
  };
  /** The request is done: the customer is told to look at the preview (with your note, if written) and can send the next one. */
  const resubmit = async () => {
    if (!h) return; setSending(true);
    const used = notes.filter((n) => n.who === "customer").length;
    const body = reply.trim() || `Request ${used} of 3 is done. Please check your preview link${used < 3 ? ", and send your next request if you'd like anything else changed" : ""}.`;
    try { const r = await diyReply(h, num, body); setNotes(r.notes || []); setReply(""); onReplied?.(); } catch (e: any) { setErr(e?.message || "Couldn't re-submit."); }
    setSending(false);
  };
  if (err && b === undefined) return <p role="alert" className="text-[13px] text-red-300">{err}</p>;
  if (b === undefined) return <SkelLines n={4} />;
  /** Payment bypassed from the Studio: the plan starts as if the customer had paid online. */
  const markPaid = async () => {
    if (!h || !confirm(`Mark this as paid (${plan === "self" ? "Self edit" : "Assist"}) without an online payment?`)) return; setMarking(true);
    try { await diyMarkPaid(h, num, plan); setPay({ paid: true, note: `Marked paid by the Studio · ${plan === "self" ? "Self edit" : "Assist"}` }); onReplied?.(); } catch (e: any) { setErr(e?.message || "Couldn't mark it paid."); }
    setMarking(false);
  };
  const payment = pay && (
    <section className="flex flex-col gap-2 border-t border-ink-700 pt-3" aria-label="Payment">
      <h3 className="text-[13.5px] font-extrabold text-ink-100">Payment</h3>
      {subNote && <p className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2 text-[13px] text-amber-100" role="status"><b>Website address note.</b> Its address wasn't made the moment it went online ({subNote}). It's made the next time the Studio or its tracking page is opened.</p>}
      {dbNote && <p className="rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2 text-[13px] text-amber-100" role="status">{dbOwn ? <><b>Website setup note.</b> {dbNote}</> : <><b>Not on its own database.</b> {dbNote} If its data is in the Studio's main database, fix it in the project: Hosting → 2 · Database → “Copy its data into its own database”.</>}</p>}
      {pay.paid ? <p className="text-emerald-300">✓ {pay.note}</p> : <>
        <p className="text-ink-400">Not paid online yet.</p>
        {waived
          ? <p className="text-emerald-300">✓ Payment received: their page shows <b>Proceed</b> instead of the ways to pay, for either plan. <button type="button" className="text-ink-300 underline" disabled={marking} onClick={async () => { if (!h) return; setMarking(true); try { await diyWaive(h, num, false); setWaived(false); } catch (e: any) { setErr(e?.message || "Couldn't undo it."); } setMarking(false); }}>Undo</button></p>
          : <div className="flex flex-wrap items-center gap-2"><button type="button" className="btn btn-sm btn-pri" disabled={marking} title="A special customer: their page shows Proceed instead of the ways to pay, and they pick the plan" onClick={async () => { if (!h) return; setMarking(true); try { await diyWaive(h, num, true); setWaived(true); } catch (e: any) { setErr(e?.message || "Couldn't save it."); } setMarking(false); }}>Payment received</button><span className="text-[12px] text-ink-400">The customer picks the plan and presses Proceed.</span></div>}
        <p className="text-ink-400">Or mark it paid with a plan you pick: it starts at once.</p>
        <div className="flex flex-wrap items-center gap-2">
          <select className="input h-9 w-auto py-1 text-[13px]" aria-label="Plan" value={plan} onChange={(e) => setPlan(e.target.value === "self" ? "self" : "studio")}><option value="studio">Assist</option><option value="self">Self edit</option></select>
          <button type="button" className="btn btn-sm" disabled={marking} onClick={markPaid}>{marking ? "Saving…" : "Mark as paid (no payment)"}</button>
        </div>
      </>}
    </section>
  );
  const fileRow = (f: DiyFile, i: number, note?: number) => (
    <li key={i} className={`flex items-center gap-2.5 rounded-lg border border-ink-700 bg-ink-900/60 px-2.5 py-2 ${f.gone ? "opacity-60" : ""}`}>
      <span aria-hidden className="grid h-8 min-w-8 place-items-center rounded-md bg-brand-500/15 px-1 text-[10.5px] font-extrabold text-brand-200">{icon(f.name)}</span>
      <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-ink-100">{f.name}</span><span className="text-[11.5px] text-ink-400">{f.kind === "sheet" ? "Details sheet · " : ""}{fmtSize(f.size)}{f.gone ? " · deleted after 3 days" : f.exp ? ` · deleted ${day(f.exp)}` : ""}</span></span>
      {!f.gone && <button type="button" className="btn btn-sm" disabled={dl >= 0} onClick={() => get(i, note)}>{dl === (note ? note * 100 + i : i) ? "Downloading…" : "Download"}</button>}
      {!note && fit[i]?.ok && !f.gone && <button type="button" className="btn btn-sm btn-pri" disabled={filling >= 0} title={fit[i].why} onClick={() => fill(i)}>{filling === i ? "Filling…" : "Fill the project"}</button>}
    </li>
  );
  const asks = notes.filter((n) => n.who === "customer").length, waiting = notes.length > 0 && notes[notes.length - 1].who === "customer";
  const requests = notes.length > 0 && (
    <section className="flex flex-col gap-2 border-t border-ink-700 pt-3" aria-label="Client requests">
      <h3 className="flex flex-wrap items-center gap-2 text-[13.5px] font-extrabold text-ink-100">Client requests <span className="font-normal text-ink-400">· {asks} of {maxReq} used</span>{waiting && <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-bold text-amber-200">Waiting for you</span>}</h3>
      <ol className="flex flex-col gap-2">{notes.map((n, i) => <li key={i} className={`max-w-[90%] rounded-2xl px-3 py-2 ${n.who === "customer" ? "self-start border border-ink-700 bg-ink-900" : "self-end bg-brand-500/15"}`}><span className="mb-0.5 block text-[11px] font-bold uppercase tracking-wide text-ink-400">{n.who === "customer" ? "Client" : "You"} · {day(n.at)}</span><span className="whitespace-pre-line text-ink-100">{n.body}</span>{!!n.files?.length && <ul className="mt-1.5 flex flex-col gap-1">{n.files.map((f, k) => fileRow(f, k, n.id))}</ul>}</li>)}</ol>
      <div className="flex flex-col gap-1.5"><textarea className="input min-h-[4rem] text-[13px]" aria-label="Reply to the client" maxLength={2000} placeholder="Reply (emailed to the client and shown on their tracking page)" value={reply} onChange={(e) => setReply(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          {waiting && <button type="button" className="btn btn-sm btn-pri" disabled={sending} title="The changes for this request are made: the customer is told to check the preview (with your note above, if written) and can send the next one." onClick={resubmit}>{sending ? "Sending…" : `Re-submit (request ${asks} of ${maxReq} done)`}</button>}
          <button type="button" className={`btn btn-sm ${waiting ? "" : "btn-pri"}`} disabled={sending || reply.trim().length < 2} onClick={send}>{sending ? "Sending…" : "Send reply"}</button>
        </div></div>
    </section>
  );
  if (!b) return <div className="flex min-w-0 flex-col gap-3 text-[13px]">{err && <p role="alert" className="text-red-300">{err}</p>}<p className="text-ink-400">{who && <><b className="text-ink-200">{who}</b> · </>}No content sent yet. Once you confirm the design, the customer is asked for it on their tracking page; it shows here when they send it.</p>{requests}{payment}</div>;
  return (
    <div className="flex min-w-0 flex-col gap-3 text-[13px]">
      {err && <p role="alert" className="text-red-300">{err}</p>}
      <p className="text-ink-400">{who && <><b className="text-ink-200">{who}</b> · </>}sent {day(b.at)}</p>
      {b.files.length > 0 && <ul className="flex flex-col gap-1.5" aria-label="Documents">
        {b.files.map((f, i) => fileRow(f, i))}
      </ul>}
      {Object.values(fit).some((x) => x.ok) && <p className="text-[12px] text-ink-400">A document in this website type's details-sheet format can fill the project: its words, prices and pictures go into the site.</p>}
      {Object.entries(fit).filter(([, x]) => !x.ok && x.why).map(([i, x]) => <p key={i} className="text-[12px] text-amber-200">{b.files[+i]?.name}: {x.why}</p>)}
      {b.body.trim()
        ? <div className={`rte-body rounded-lg border border-ink-700 bg-ink-950/60 px-3 py-2.5 text-[13.5px] leading-relaxed text-ink-100 ${compact ? "max-h-56 overflow-y-auto" : ""}`} aria-label="Their notes" dangerouslySetInnerHTML={{ __html: mdToHtml(b.body) }} />
        : <p className="text-ink-400">No notes, only documents.</p>}
      {requests}
      {payment}
    </div>
  );
}

export function ClientDetailsDialog({ num, name, onClose }: { num: number; name: string; onClose: () => void }) {
  return (
    <Modal title={`Client details · ${name}`} onClose={onClose} footer={<button type="button" className="btn" onClick={onClose}>Close</button>}>
      <ClientDetails num={num} />
    </Modal>
  );
}
