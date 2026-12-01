// DIY "We edit it": the customer's content for their website (documents and notes), sent from their tracking page.
// The reference to fill in is the details sheet for their kind of website (lib/detailsheet, or the Studio's own).
/** Saves a blob as a download. */
export function saveBlob(blob: Blob, name: string) {
  const u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
/** A file's bytes as base64 (for sending in JSON). */
export async function fileB64(f: Blob): Promise<string> {
  const b = new Uint8Array(await f.arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s);
}
export const BRIEF_LIMITS = { files: 6, each: 8_000_000, total: 20_000_000 };
export const BRIEF_ACCEPT = ".doc,.docx,.txt,.rtf,.odt,.xls,.xlsx,.csv,.ods,.pdf,.ppt,.pptx,.jpg,.jpeg,.png,.webp,.zip";
export const fmtSize = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1e3)) + " KB");
