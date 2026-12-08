// The DIY customer's bill as a PDF (Track my web → Purchase details → Download invoice), in the look set in Project
// defaults → DIY → Invoice. Amounts are what the customer paid; with GST on, the GST inside them is shown.
import { INVOICE_DEFAULT, type InvoiceCfg } from "./invoicecfg";
import { MiniPdf } from "./minipdf";

export type InvoiceLine = { what: string; amount: number; at: string; how?: string };
export type InvoiceData = { cfg?: InvoiceCfg; seller: string; number: string; date: string; ref?: string; to: { name: string; email?: string; phone?: string }; lines: InvoiceLine[] };

const money = (n: number) => "Rs. " + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = (iso: string) => { const d = new Date(iso); return isNaN(+d) ? iso : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); };
/** The GST inside an amount that includes it. */
export function gstOf(amount: number, rate: number) { const taxable = Math.round((amount * 100 / (100 + rate)) * 100) / 100; return { taxable, tax: Math.round((amount - taxable) * 100) / 100 }; }

export function invoicePdf(d: InvoiceData): Uint8Array {
  const c = { ...INVOICE_DEFAULT, ...(d.cfg || {}) }, pdf = new MiniPdf(), W = pdf.w, M = 48, R = W - M, ac = c.color, ink = "#1f1d2e", soft = "#6b6884", rule = "#dedbea";
  const gst = !!c.gst, title = gst ? "TAX INVOICE" : "INVOICE", seller = c.name || d.seller || "Picaffectz";
  let y: number;
  if (c.style === "modern") {
    pdf.box(0, 0, W, 104, ac);
    pdf.mark(M, 28, 34);
    pdf.text(M + 46, 52, seller, { size: 22, bold: true, color: "#ffffff" });
    pdf.text(R, 50, title, { size: 13, bold: true, color: "#ffffff", align: "right" });
    pdf.text(R, 70, d.number, { size: 10, color: "#ffffff", align: "right" });
    y = 134;
  } else {
    pdf.mark(M, 40, 34);
    pdf.text(M + 46, 64, seller, { size: 22, bold: true, color: ink });
    pdf.text(R, 60, title, { size: 13, bold: true, color: ac, align: "right" });
    pdf.text(R, 78, d.number, { size: 10, color: soft, align: "right" });
    pdf.line(M, 94, R, 94, ac, 1.5);
    y = 124;
  }
  // seller details (left) and the bill's number and date (right)
  let ly = y;
  for (const l of (c.address || "").split("\n").filter(Boolean)) { pdf.text(M, ly, l, { size: 9.5, color: soft }); ly += 13.5; }
  if (c.contact) { pdf.text(M, ly, c.contact, { size: 9.5, color: soft }); ly += 13.5; }
  if (gst && c.gstin) { pdf.text(M, ly, "GSTIN: " + c.gstin, { size: 9.5, bold: true, color: ink }); ly += 13.5; }
  let ry = y;
  for (const [k, v] of [["Invoice no.", d.number], ["Date", day(d.date)], ...(d.ref ? [["Order", d.ref]] : [])] as [string, string][]) {
    pdf.text(R - 110, ry, k, { size: 9.5, color: soft }); pdf.text(R, ry, v, { size: 9.5, bold: true, color: ink, align: "right" }); ry += 14.5;
  }
  y = Math.max(ly, ry) + 18;
  // billed to
  pdf.text(M, y, "BILLED TO", { size: 8.5, bold: true, color: ac }); y += 15;
  pdf.text(M, y, d.to.name || "Customer", { size: 11, bold: true, color: ink }); y += 14;
  for (const l of [d.to.email, d.to.phone].filter(Boolean) as string[]) { pdf.text(M, y, l, { size: 9.5, color: soft }); y += 13; }
  y += 18;
  // the lines
  const cDesc = M + 30, cAmt = R;
  pdf.box(M, y - 13, R - M, 22, c.style === "modern" ? "#f0eefb" : "#f4f4f7");
  pdf.text(M + 8, y + 2, "#", { size: 9, bold: true, color: soft });
  pdf.text(cDesc, y + 2, "Description", { size: 9, bold: true, color: soft });
  pdf.text(cAmt - 8, y + 2, "Amount", { size: 9, bold: true, color: soft, align: "right" });
  y += 26;
  d.lines.forEach((l, i) => {
    pdf.text(M + 8, y, String(i + 1), { size: 10, color: soft });
    const end = pdf.wrap(cDesc, y, l.what, cAmt - cDesc - 110, { size: 10, color: ink, bold: true });
    pdf.text(cDesc, end - 1, [day(l.at), l.how].filter(Boolean).join(" · "), { size: 8.5, color: soft });
    pdf.text(cAmt - 8, y, money(l.amount), { size: 10, color: ink, align: "right" });
    pdf.line(M, end + 5, R, end + 5, rule); y = end + 22;
  });
  // totals
  const total = Math.round(d.lines.reduce((a, l) => a + (+l.amount || 0), 0) * 100) / 100;
  y += 8;
  const row = (k: string, v: string, bold = false) => { pdf.text(R - 190, y, k, { size: bold ? 11 : 9.5, bold, color: bold ? ink : soft }); pdf.text(R - 8, y, v, { size: bold ? 11 : 9.5, bold, color: ink, align: "right" }); y += bold ? 20 : 15; };
  if (gst) {
    const g = d.lines.reduce((a, l) => { const x = gstOf(+l.amount || 0, c.rate); return { taxable: a.taxable + x.taxable, tax: a.tax + x.tax }; }, { taxable: 0, tax: 0 });
    row("Taxable value", money(g.taxable));
    if (c.igst) row(`IGST @ ${c.rate}%`, money(g.tax));
    else { const half = Math.round((g.tax / 2) * 100) / 100; row(`CGST @ ${c.rate / 2}%`, money(half)); row(`SGST @ ${c.rate / 2}%`, money(Math.round((g.tax - half) * 100) / 100)); }
  }
  y += 8; pdf.box(R - 200, y - 14, 200, 28, c.style === "modern" ? ac : "#f4f4f7"); y += 4;
  pdf.text(R - 190, y, "Total paid", { size: 11.5, bold: true, color: c.style === "modern" ? "#ffffff" : ink });
  pdf.text(R - 8, y, money(total), { size: 11.5, bold: true, color: c.style === "modern" ? "#ffffff" : ink, align: "right" });
  y += 22;
  if (gst) { pdf.text(R - 8, y, "Amounts include GST.", { size: 8.5, color: soft, align: "right" }); y += 14; }
  // foot
  let fy = pdf.h - 70;
  if (c.note) fy = Math.min(fy, pdf.h - 70 - 13 * (c.note.split("\n").length - 1));
  pdf.line(M, fy - 16, R, fy - 16, rule);
  if (c.note) fy = pdf.wrap(M, fy, c.note, R - M, { size: 9, color: ink, lead: 13 });
  pdf.text(M, Math.max(fy, pdf.h - 40), "This is a computer-generated invoice; no signature is needed.", { size: 8, color: soft });
  return pdf.bytes(title + " " + d.number);
}

/** Saves the bill to the person's device. */
export function downloadInvoice(d: InvoiceData) {
  const url = URL.createObjectURL(new Blob([invoicePdf(d)], { type: "application/pdf" })), a = document.createElement("a");
  a.href = url; a.download = d.number.replace(/[^\w-]+/g, "_") + ".pdf"; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
