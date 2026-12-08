// A small PDF writer, in-house: A4 pages with text (Helvetica, regular and bold), lines and filled boxes. Enough for a
// bill; no pictures. Text uses the PDF's standard WinAnsi characters: ₹ is written "Rs." and anything else outside it "?".

import { markOps } from "./pdfmark";

// Character widths (1/1000 of the font size) of Helvetica and Helvetica-Bold, for characters 32–126.
const HV = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const HB = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
// The few characters beyond ASCII that WinAnsi has and a bill may use.
const WIN: Record<string, number> = { "€": 0x80, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "©": 0xa9, "®": 0xae, "°": 0xb0, "·": 0xb7, "×": 0xd7 };

/** Text as WinAnsi bytes (one per character). */
function bytesOf(s: string): number[] {
  const out: number[] = [];
  for (const ch of s.replace(/₹\s?/g, "Rs. ")) {
    const c = ch.codePointAt(0)!;
    out.push(c >= 32 && c <= 126 ? c : WIN[ch] ?? (c >= 0xa0 && c <= 0xff ? c : 63));
  }
  return out;
}

export type TextOpts = { size?: number; bold?: boolean; color?: string; align?: "left" | "right" | "center" };
const rgb = (hex = "#000000") => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map((v) => v.toFixed(3)).join(" "); };
const f = (n: number) => (Math.round(n * 100) / 100).toString();

export class MiniPdf {
  readonly w = 595.28; readonly h = 841.89;
  private pages: string[][] = [[]];
  private get ops() { return this.pages[this.pages.length - 1]; }
  addPage() { this.pages.push([]); }
  /** How wide some text is, in points. */
  width(s: string, size = 10, bold = false): number {
    const t = bold ? HB : HV; let w = 0;
    for (const b of bytesOf(s)) w += b >= 32 && b <= 126 ? t[b - 32] : 556;
    return (w * size) / 1000;
  }
  /** Text at x, y (y from the top of the page, to the text's baseline). */
  text(x: number, y: number, s: string, o: TextOpts = {}) {
    const size = o.size ?? 10, wd = this.width(s, size, o.bold);
    const X = o.align === "right" ? x - wd : o.align === "center" ? x - wd / 2 : x;
    const hex = bytesOf(s).map((b) => b.toString(16).padStart(2, "0")).join("");
    this.ops.push(`BT /${o.bold ? "F2" : "F1"} ${f(size)} Tf ${rgb(o.color)} rg ${f(X)} ${f(this.h - y)} Td <${hex}> Tj ET`);
  }
  /** Text wrapped to a width; returns the y below it. */
  wrap(x: number, y: number, s: string, width: number, o: TextOpts & { lead?: number } = {}): number {
    const size = o.size ?? 10, lead = o.lead ?? size * 1.4;
    for (const para of s.split("\n")) {
      let ln = "";
      for (const word of para.split(/\s+/).filter(Boolean)) {
        const t = ln ? ln + " " + word : word;
        if (ln && this.width(t, size, o.bold) > width) { this.text(x, y, ln, o); y += lead; ln = word; } else ln = t;
      }
      if (ln) { this.text(x, y, ln, o); y += lead; }
    }
    return y;
  }
  /** A filled box (top-left x, y; width; height). */
  box(x: number, y: number, w: number, h: number, color: string) { this.ops.push(`${rgb(color)} rg ${f(x)} ${f(this.h - y - h)} ${f(w)} ${f(h)} re f`); }
  /** The Picaffectz mark on its white tile, top-left at x, y (from the top), size points square. */
  mark(x: number, y: number, size: number) { this.ops.push(markOps(x, this.h - y, size)); }
  /** A line. */
  line(x1: number, y1: number, x2: number, y2: number, color = "#cccccc", width = 0.75) { this.ops.push(`${rgb(color)} RG ${f(width)} w ${f(x1)} ${f(this.h - y1)} m ${f(x2)} ${f(this.h - y2)} l S`); }

  /** The finished file. */
  bytes(title = "Invoice"): Uint8Array {
    const objs: string[] = [];
    const n = this.pages.length, first = 5; // 1 catalog, 2 pages, 3–4 fonts, then page + content pairs
    objs[1] = "<< /Type /Catalog /Pages 2 0 R >>";
    objs[2] = `<< /Type /Pages /Count ${n} /Kids [${this.pages.map((_, i) => `${first + i * 2} 0 R`).join(" ")}] >>`;
    objs[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
    objs[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
    this.pages.forEach((ops, i) => {
      const body = ops.join("\n");
      objs[first + i * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(this.w)} ${f(this.h)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${first + i * 2 + 1} 0 R >>`;
      objs[first + i * 2 + 1] = `<< /Length ${body.length} >>\nstream\n${body}\nendstream`;
    });
    const info = objs.length; objs[info] = `<< /Title (${title.replace(/[()\\]/g, "")}) /Producer (Picaffectz Studio) >>`;
    let out = "%PDF-1.4\n"; const offs: number[] = [];
    for (let i = 1; i < objs.length; i++) { offs[i] = out.length; out += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
    const xref = out.length;
    out += `xref\n0 ${objs.length}\n0000000000 65535 f \n` + offs.slice(1).map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("");
    out += `trailer\n<< /Size ${objs.length} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF`;
    // every character above is ASCII (text is written as hex), so one byte each
    const u = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) u[i] = out.charCodeAt(i) & 255; return u;
  }
}
