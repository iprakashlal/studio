// Theme & layout: which dropdowns, and which of their choices, do nothing on a page style (the theme's look, else its
// layout). Found by trying every choice on a theme of each page style (the theme audit); those are left out of the
// editor so every choice shown changes the site. A choice already picked always stays shown.
import { NOT_APPLICABLE } from "./applies.data";

export type Rule = { /** dropdowns with no effect */ off?: string[]; /** choices with no effect, per dropdown */ opts?: Record<string, string[]> };

/** The page style a site's theme draws with: its look (business, events, restaurant, shop), else its layout (portfolio). */
export const familyOf = (theme: any): string => String(theme?.look || theme?.layout || "");

const rule = (kind: string, theme: any): Rule | undefined => NOT_APPLICABLE[kind]?.[familyOf(theme)];

/** Whether a Theme & layout dropdown (theme.<key>) changes anything on this site's page style. */
export function fieldApplies(kind: string, theme: any, key: string): boolean { return !rule(kind, theme)?.off?.includes(key); }
/** Whether one of its choices does. */
export function optionApplies(kind: string, theme: any, key: string, value: string): boolean { return !rule(kind, theme)?.opts?.[key]?.includes(value); }
