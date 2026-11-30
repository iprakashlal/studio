// Maintenance pages that let chosen people through: the owner lists email addresses next to the "Under maintenance" switch;
// anyone who types one of them on the maintenance card sees the real page. The addresses never go out in public: what a
// visitor's browser gets is a hash of each (SHA-256 of "pz-maint:" + the address in lower case), and the browser hashes
// what is typed the same way to compare.

export const MAINT_SALT = "pz-maint:";
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
export const maintHash = async (email: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(MAINT_SALT + email.trim().toLowerCase())));
/** The addresses in a text box or list: one per line (or separated by commas), lower case, valid ones only. */
export const maintEmails = (v: unknown): string[] => [...new Set((Array.isArray(v) ? v.join("\n") : String(v ?? "")).split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)))].slice(0, 50);
/** A site's content as visitors get it: maintenance.allow (addresses) replaced by maintenance.allowH (their hashes). */
export async function publicMaint<T>(content: T): Promise<T> {
  const c: any = content; const m = c?.maintenance;
  if (!m || typeof m !== "object" || !("allow" in m)) return content;
  const list = maintEmails(m.allow), allowH = await Promise.all(list.map(maintHash));
  const { allow: _drop, ...rest } = m;
  return { ...c, maintenance: { ...rest, ...(allowH.length ? { allowH } : {}) } };
}
