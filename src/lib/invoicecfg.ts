// The bill (invoice PDF) a DIY customer downloads from their tracking page: set in Project defaults → DIY → Invoice.
// Kept with the DIY settings (prefs.design.invoice), so the database can hand it to the tracking page.

export type InvoiceStyle = "classic" | "modern";
export type InvoiceCfg = {
  /** The seller as printed on the bill (else the Studio's name), its address (lines) and a contact line (email, phone). */
  name?: string; address?: string; contact?: string;
  /** GST: shown on the bill when on, with the GSTIN and the rate. The amounts customers pay include it. */
  gst?: boolean; gstin?: string; rate?: number;
  /** IGST (customers in another state) instead of CGST + SGST (same state). */
  igst?: boolean;
  /** Invoice numbers: this prefix and the DIY number (INV-DIY_0018). */
  prefix?: string;
  /** Look: the layout and its accent colour. */
  style?: InvoiceStyle; color?: string;
  /** A line at the foot (thanks, bank details, terms). */
  note?: string;
};

export const GST_RATES = [5, 12, 18, 28];
export const INVOICE_DEFAULT: Required<Pick<InvoiceCfg, "rate" | "prefix" | "style" | "color">> = { rate: 18, prefix: "INV-", style: "modern", color: "#5b4ee0" };

const line = (v: any, n: number) => (typeof v === "string" ? v.replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, n) : "");
const lines = (v: any, n: number) => (typeof v === "string" ? v.replace(/[<>\u0000-\u0009\u000b-\u001f]/g, "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 4).join("\n").slice(0, n) : "");

export function cleanInvoice(x: any): InvoiceCfg | undefined {
  if (!x || typeof x !== "object") return undefined;
  const o: InvoiceCfg = {};
  const name = line(x.name, 80), address = lines(x.address, 240), contact = line(x.contact, 120), note = lines(x.note, 300);
  if (name) o.name = name; if (address) o.address = address; if (contact) o.contact = contact; if (note) o.note = note;
  if (x.gst === true) o.gst = true;
  const gstin = line(x.gstin, 15).toUpperCase().replace(/[^0-9A-Z]/g, ""); if (gstin) o.gstin = gstin;
  if (GST_RATES.includes(+x.rate)) o.rate = +x.rate;
  if (x.igst === true) o.igst = true;
  const prefix = line(x.prefix, 12).replace(/[^\w/-]/g, ""); if (prefix) o.prefix = prefix;
  if (x.style === "classic" || x.style === "modern") o.style = x.style;
  if (typeof x.color === "string" && /^#[0-9a-f]{6}$/i.test(x.color)) o.color = x.color.toLowerCase();
  return Object.keys(o).length ? o : undefined;
}

/** A GSTIN's shape: 2 digits (state), 10 PAN characters, an entity digit, Z, a check character. */
export const gstinOk = (s: string) => /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(s);
