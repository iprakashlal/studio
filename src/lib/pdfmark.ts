// The Picaffectz mark (the same shapes as ui/logo.ts), drawn straight into a PDF as filled shapes: sharp at any size,
// no picture needed. Used before the title of every PDF the Studio makes (analytics reports, DIY invoices).

const VB = { x: 425, y: 83, w: 1056, h: 1741 };
const SHAPES: [string, number[][]][] = [
  ["#343366", [[431, 240, 644, 89, 644, 1308, 431, 1176], [644, 89, 1267, 447, 1048, 570, 644, 339], [1048, 570, 1267, 447, 1269, 694, 666, 1043, 666, 782]]],
  ["#23233F", [[644, 89, 666, 349, 644, 339], [1028, 558, 1267, 447, 1048, 570]]],
  ["#33679A", [[1269, 727, 1475, 853, 1475, 1818, 1269, 1691], [666, 1076, 1269, 727, 1269, 972, 886, 1195], [666, 1076, 876, 1201, 1243, 1420, 1243, 1676, 666, 1322]]],
  ["#244870", [[1269, 727, 1249, 983, 1269, 972], [666, 1076, 897, 1189, 876, 1201]]],
];
const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map((v) => v.toFixed(3)).join(" "); };
const n2 = (v: number) => v.toFixed(2);

/** How wide the mark is when drawn h points tall. */
export const markWidth = (h: number) => (h * VB.w) / VB.h;

/** PDF drawing operations for the mark on a white tile: the tile's top-left corner at (x, top) in PDF space (y up),
 *  `size` points square, the mark inside it. */
export function markOps(x: number, top: number, size: number): string {
  const ops: string[] = [];
  // the white tile with rounded corners (as the Studio shows its logo)
  const r = size * 0.18, k = r * 0.5523, b = top - size, R = x + size;
  ops.push(`1 1 1 rg ${n2(x + r)} ${n2(b)} m ${n2(R - r)} ${n2(b)} l ${n2(R - r + k)} ${n2(b)} ${n2(R)} ${n2(b + r - k)} ${n2(R)} ${n2(b + r)} c ${n2(R)} ${n2(top - r)} l ${n2(R)} ${n2(top - r + k)} ${n2(R - r + k)} ${n2(top)} ${n2(R - r)} ${n2(top)} c ${n2(x + r)} ${n2(top)} l ${n2(x + r - k)} ${n2(top)} ${n2(x)} ${n2(top - r + k)} ${n2(x)} ${n2(top - r)} c ${n2(x)} ${n2(b + r)} l ${n2(x)} ${n2(b + r - k)} ${n2(x + r - k)} ${n2(b)} ${n2(x + r)} ${n2(b)} c f`);
  const h = size * 0.78, s = h / VB.h, w = VB.w * s, ox = x + (size - w) / 2, oy = top - (size - h) / 2;
  for (const [c, polys] of SHAPES) {
    ops.push(`${rgb(c)} rg`);
    for (const p of polys) {
      const pts: string[] = [];
      for (let i = 0; i < p.length; i += 2) pts.push(`${n2(ox + (p[i] - VB.x) * s)} ${n2(oy - (p[i + 1] - VB.y) * s)} ${i ? "l" : "m"}`);
      ops.push(pts.join(" ") + " h f");
    }
  }
  return ops.join("\n");
}
