// The Settings screen's own furniture: its menu (sections in named groups, each with a coloured mark).
// The sections themselves, and who may see which, are decided in Workspace: this only draws what it is given.

/** Parts of General, listed under it in the phone's section menu. */
export const SUB_TABS = ["social", "login"];
/** A small line icon for each settings section. */
export const SET_ICONS: Record<string, string> = {
  pdefs: "M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5",
  roles: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  social: "M7 3h10a4 4 0 014 4v10a4 4 0 01-4 4H7a4 4 0 01-4-4V7a4 4 0 014-4zM12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM17.2 6.8h.01",
  login: "M12 3a4 4 0 00-4 4v3H6.5A1.5 1.5 0 005 11.5v8A1.5 1.5 0 006.5 21h11a1.5 1.5 0 001.5-1.5v-8a1.5 1.5 0 00-1.5-1.5H16V7a4 4 0 00-4-4zM10 10V7a2 2 0 014 0v3M12 14v3",
  ai: "M9 4h6a3 3 0 013 3v6a3 3 0 01-3 3H9a3 3 0 01-3-3V7a3 3 0 013-3zM9.5 9.5h.01M14.5 9.5h.01M9.5 12.5c.8.7 1.6 1 2.5 1s1.7-.3 2.5-1M12 4V2M8 16v3M16 16v3M6 10H4M20 10h-2",
  general: "M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM19 12a7 7 0 00-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 00-2-1.2L14.2 3h-4.4l-.4 2.6a7 7 0 00-2 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 000 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 002 1.2l.4 2.6h4.4l.4-2.6a7 7 0 002-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z",
  customize: "M4 20l4-1 11-11-3-3L5 16l-1 4zM14 6l3 3",
  hostings: "M4 5h16v6H4zM4 13h16v6H4zM7.5 8h.01M7.5 16h.01",
  dbm: "M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3zM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6",
  design: "M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z",
  themes: "M4 5h7v7H4zM13 5h7v4h-7zM13 11h7v8h-7zM4 14h7v5H4z",
  update: "M20 12a8 8 0 01-14.3 4.9M4 12a8 8 0 0114.3-4.9M18.5 3.5v4h-4M5.5 20.5v-4h4",
  migration: "M4 8h13l-3-3M20 16H7l3 3",
  help: "M12 21a9 9 0 100-18 9 9 0 000 18zM9.6 9.3a2.5 2.5 0 114 2c-.9.6-1.6 1.2-1.6 2.3M12 17h.01",
};
/** The groups the sections are listed in, in order, and each section's own colour. A section not named here goes last. */
export const SET_GROUPS: [name: string, tabs: string[]][] = [
  ["Studio", ["general", "customize", "login", "roles"]],
  ["Connections", ["social", "ai", "hostings", "dbm"]],
  ["Websites", ["design", "themes", "pdefs"]],
  ["System", ["update", "migration", "help"]],
];
export const SET_HUES: Record<string, string> = { general: "#64748b", customize: "#db2777", login: "#4f5fe8", roles: "#7c3aed", social: "#ea580c", ai: "#0891b2", hostings: "#0284c7", dbm: "#ca8a04", design: "#059669", themes: "#0d9488", pdefs: "#4f46e5", update: "#dc2626", migration: "#78716c", help: "#64748b" };
export const setHref = (k: string) => "#/settings" + (k === "general" ? "" : "/" + k);

/** A section's mark: its icon in white on its own colour. */
export function SetChip({ k, size = 24 }: { k: string; size?: number }) {
  return <span aria-hidden className="grid shrink-0 place-items-center rounded-lg text-white shadow-sm" style={{ width: size, height: size, background: SET_HUES[k] || SET_HUES.general }}>
    <svg width={Math.round(size * 0.6)} height={Math.round(size * 0.6)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={SET_ICONS[k] || SET_ICONS.general} /></svg>
  </span>;
}
/** The sections a person may open, sorted into the groups (an empty group is left out). */
export function groupTabs(tabs: [string, string][]): [string, [string, string][]][] {
  const known = new Set(SET_GROUPS.flatMap(([, ks]) => ks));
  const out = SET_GROUPS.map(([name, ks]) => [name, ks.map((k) => tabs.find((t) => t[0] === k)).filter(Boolean)] as [string, [string, string][]]);
  const rest = tabs.filter(([k]) => !known.has(k));
  if (rest.length) out.push(["More", rest]);
  return out.filter(([, ts]) => ts.length);
}

/** The settings menu. A wide screen: the groups down the side, each section with its mark. In between: one row of tabs. */
export function SettingsMenu({ tabs, tab }: { tabs: [string, string][]; tab: string }) {
  return (
    <nav className="hidden flex-wrap gap-1 border-b border-ink-700 sm:flex lg:flex-col lg:flex-nowrap lg:gap-0 lg:border-b-0" role="tablist" aria-label="Settings" aria-orientation="vertical">
      {groupTabs(tabs).map(([name, ts], gi) => <div key={name} className="contents lg:flex lg:flex-col lg:gap-0.5" role="presentation">
        <span aria-hidden className={`hidden px-2 pb-1 text-[11px] font-bold text-ink-500 lg:block ${gi ? "lg:pt-3.5" : ""}`}>{name}</span>
        {ts.map(([k, l]) => <a key={k} href={setHref(k)} role="tab" aria-selected={tab === k}
          className={`-mb-px flex items-center gap-2.5 border-b-2 px-3 py-2 text-sm font-semibold transition lg:mb-0 lg:rounded-xl lg:border-b-0 lg:px-2 lg:py-1.5 ${tab === k ? "border-brand-400 text-ink-100 lg:bg-brand-500/15" : "border-transparent text-ink-400 hover:text-ink-100 lg:hover:bg-ink-800"}`}>
          <span className="hidden lg:block"><SetChip k={k} /></span>{l}</a>)}
      </div>)}
    </nav>
  );
}
