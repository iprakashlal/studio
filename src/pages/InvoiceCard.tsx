// Project defaults → DIY → Invoice: the bill a DIY customer downloads from Track my web → Purchase details. Who it's
// from, GST (with the GSTIN and the rate; the amounts customers pay include it), the invoice number's prefix, and its look.
import { useState } from "react";
import { readDesignSettings, writeDesignSettings } from "../lib/designs";
import { pushPref } from "../lib/prefs";
import { GST_RATES, INVOICE_DEFAULT, cleanInvoice, gstinOk, type InvoiceCfg } from "../lib/invoicecfg";
import { Toggle, useToast } from "../ui/kit";
import { useBrand } from "../lib/brand";

export function InvoiceCard({ demo }: { demo?: boolean }) {
  const toast = useToast(), brand = useBrand();
  const saved = () => readDesignSettings().invoice || {};
  const [c, setC] = useState<InvoiceCfg>(saved), [base, setBase] = useState(() => JSON.stringify(saved()));
  const set = (p: Partial<InvoiceCfg>) => setC((o) => ({ ...o, ...p }));
  const dirty = JSON.stringify(cleanInvoice(c) || {}) !== JSON.stringify(cleanInvoice(JSON.parse(base)) || {});
  const gstBad = !!c.gst && !!c.gstin && !gstinOk(c.gstin.toUpperCase());
  const save = () => {
    if (demo) return toast("Not saved in the demo.");
    const n = { ...readDesignSettings() }, clean = cleanInvoice(c);
    if (clean) n.invoice = clean; else delete n.invoice;
    writeDesignSettings(n); pushPref({ design: n }); setBase(JSON.stringify(clean || {})); toast("Invoice saved: customers' bills use it from now on.");
  };
  const preview = async () => {
    const { downloadInvoice } = await import("../lib/invoicepdf");
    downloadInvoice({ cfg: cleanInvoice(c), seller: brand.name || "Picaffectz", number: (c.prefix || INVOICE_DEFAULT.prefix) + "DIY_0001", date: new Date().toISOString(), ref: "DIY_0001",
      to: { name: "Sample Customer", email: "customer@example.com" },
      lines: [{ what: "Self edit plan · Pro package — Personal website", amount: 2999, at: new Date().toISOString(), how: "Razorpay" }, { what: "More change requests", amount: 499, at: new Date().toISOString(), how: "Razorpay" }] });
  };
  const fld = "flex flex-col gap-1.5", lab = "label";
  return (
    <section className="card flex max-w-4xl flex-col gap-4 p-5" aria-label="Invoice">
      <div><h3 className="text-[15px] font-extrabold">Invoice (bill PDF)</h3>
        <p className="mt-1 text-sm text-ink-300">The bill customers download from <b className="text-ink-100">Track my web → Purchase details</b> once they've paid. The amounts they paid include GST when GST is on; the bill shows the GST part.</p></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={fld}><span className={lab}>Business name on the bill</span><input className="input" maxLength={80} placeholder={brand.name || "Your studio's name"} value={c.name || ""} onChange={(e) => set({ name: e.target.value })} /></label>
        <label className={fld}><span className={lab}>Contact line</span><input className="input" maxLength={120} placeholder="hello@yourstudio.com · +91 90000 00000" value={c.contact || ""} onChange={(e) => set({ contact: e.target.value })} /></label>
        <label className={`${fld} sm:col-span-2`}><span className={lab}>Address</span><textarea className="input min-h-[4.5rem]" maxLength={240} placeholder={"Street, area\nCity, State PIN"} value={c.address || ""} onChange={(e) => set({ address: e.target.value })} /></label>
      </div>
      <div className="flex flex-col gap-3 rounded-xl border border-ink-700 p-4">
        <Toggle id="inv-gst" label="GST invoice" checked={!!c.gst} onChange={(v) => set({ gst: v })} />
        <span className="hint -mt-1">Shows the GSTIN and the GST inside each amount; the title reads TAX INVOICE.</span>
        {c.gst && <div className="grid gap-4 sm:grid-cols-3">
          <label className={fld}><span className={lab}>GSTIN</span><input className={`input font-mono uppercase ${gstBad ? "border-amber-400" : ""}`} maxLength={15} placeholder="27ABCDE1234F1Z5" value={c.gstin || ""} onChange={(e) => set({ gstin: e.target.value.toUpperCase() })} />{gstBad && <span className="text-[12px] text-amber-300">That doesn't look like a GSTIN (15 characters).</span>}</label>
          <label className={fld}><span className={lab}>GST rate</span><select className="input" value={c.rate || INVOICE_DEFAULT.rate} onChange={(e) => set({ rate: +e.target.value })}>{GST_RATES.map((r) => <option key={r} value={r}>{r}%</option>)}</select></label>
          <label className={fld}><span className={lab}>Shown as</span><select className="input" value={c.igst ? "igst" : "split"} onChange={(e) => set({ igst: e.target.value === "igst" })}><option value="split">CGST + SGST (same state)</option><option value="igst">IGST (other states)</option></select></label>
        </div>}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className={fld}><span className={lab}>Invoice number prefix</span><input className="input font-mono" maxLength={12} placeholder={INVOICE_DEFAULT.prefix} value={c.prefix || ""} onChange={(e) => set({ prefix: e.target.value })} /><span className="hint">e.g. {(c.prefix || INVOICE_DEFAULT.prefix) + "DIY_0018"}</span></label>
        <label className={fld}><span className={lab}>Style</span><select className="input" value={c.style || INVOICE_DEFAULT.style} onChange={(e) => set({ style: e.target.value === "classic" ? "classic" : "modern" })}><option value="modern">Modern (coloured header)</option><option value="classic">Classic (plain, a coloured line)</option></select></label>
        <label className={fld}><span className={lab}>Accent colour</span><span className="flex items-center gap-2"><input type="color" className="h-10 w-14 cursor-pointer rounded border border-ink-600 bg-transparent" value={c.color || INVOICE_DEFAULT.color} onChange={(e) => set({ color: e.target.value })} /><code className="text-[12.5px] text-ink-400">{c.color || INVOICE_DEFAULT.color}</code></span></label>
      </div>
      <label className={fld}><span className={lab}>Note at the foot</span><textarea className="input min-h-[3.5rem]" maxLength={300} placeholder="Thank you for choosing us. Bank: …, A/c …, IFSC …" value={c.note || ""} onChange={(e) => set({ note: e.target.value })} /></label>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-pri" disabled={!dirty} onClick={save}>Save invoice</button>
        <button type="button" className="btn" onClick={preview}>Preview PDF</button>
        <span className={`text-[12.5px] ${dirty ? "text-amber-300" : "text-ink-400"}`}>{dirty ? "Unsaved changes" : "Saved"}</span>
      </div>
    </section>
  );
}
