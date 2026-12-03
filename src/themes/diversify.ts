// Every theme of a website type gets a structure of its own (hero layout, picture frame, menu bar, cards, section titles…),
// so no two themes differ only by colour and font. Themes are visited in their published order: the first to use a structure
// keeps it, and a later theme with the same one has its knobs turned (deterministically, by its id) until it is unique.

export type Knob<T> = { get: (t: T) => string; set: (t: T, v: string) => void; options: string[] };
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h; };

/** Makes each theme's signature unique by changing knobs on the later duplicates; returns how many themes changed. */
export function diversify<T extends { id: string }>(list: T[], sig: (t: T) => string, knobs: Knob<T>[]): number {
  const seen = new Set<string>(); let changed = 0;
  for (const t of list) {
    let s = sig(t);
    if (seen.has(s)) {
      const h = hash(t.id);
      search: for (let a = 0; a < knobs.length * 4; a++) {
        const k = knobs[(h + a) % knobs.length], o = k.options, at = Math.max(0, o.indexOf(k.get(t)));
        for (let j = 1; j < o.length; j++) { k.set(t, o[(at + j) % o.length]); s = sig(t); if (!seen.has(s)) break search; }
        // No single value of this knob is free: keep a different one and combine it with the next knob.
        k.set(t, o[(at + 1 + (h % Math.max(1, o.length - 1))) % o.length]); s = sig(t);
      }
      changed++;
    }
    seen.add(s);
  }
  return changed;
}
/** A knob for a key of a nested settings object (copied before it changes, as themes can share them). */
export function knob<T>(part: keyof T & string, key: string, options: string[]): Knob<T> {
  return { options, get: (t: any) => String(t[part]?.[key] ?? ""), set: (t: any, v) => { t[part] = { ...(t[part] || {}), [key]: v }; } };
}
