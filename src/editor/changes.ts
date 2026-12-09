// What changed since the last save, by the names people see in the editor: for the bar that says "2 unsaved changes:
// Description and Phone". Compares two copies of the content and finds each difference's setting (its label and where to jump).
import type { TemplateDef } from "../schema/types";
import { locateField } from "./locate";

const empty = (v: any) => v === undefined || v === null || v === "";
/** The content paths ("seo.description", "services.items.2.title") whose values differ. A list whose length changed counts once. */
export function changedPaths(now: any, was: any, max = 80): string[] {
  const out: string[] = [];
  const walk = (a: any, b: any, p: string) => {
    if (out.length >= max || a === b || (empty(a) && empty(b))) return;
    const oa = a && typeof a === "object", ob = b && typeof b === "object";
    if (!oa || !ob) { out.push(p); return; }
    if (Array.isArray(a) !== Array.isArray(b) || (Array.isArray(a) && a.length !== b.length)) { out.push(p); return; }
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], p ? p + "." + k : k);
  };
  walk(now, was, "");
  return out;
}

export type Change = { label: string; /** Where the editor shows it ("" when it isn't one setting on a page). */ path: string };
/** The changes by name, each once: a setting's own label (with its list item when it is inside one), most specific first found. */
export function nameChanges(tpl: TemplateDef, content: any, paths: string[]): { named: Change[]; other: number } {
  const named: Change[] = [], seen = new Set<string>(); let other = 0;
  for (const full of paths) {
    let loc = null as ReturnType<typeof locateField>, path = full;
    // A value inside a bigger setting (a picture's file, a style's size): its setting is a step or two up.
    for (let i = 0; i < 4 && path; i++) { loc = locateField(tpl.schema, path, content); if (loc) break; path = path.includes(".") ? path.slice(0, path.lastIndexOf(".")) : ""; }
    if (!loc) { other++; continue; }
    const t = loc.trail, label = t.length > 2 ? t.slice(-2).join(" → ") : t[t.length - 1] || loc.catLabel, key = loc.cat + "|" + label;
    if (!seen.has(key)) { seen.add(key); named.push({ label, path }); }
  }
  return { named, other: other ? 1 : 0 };
}
