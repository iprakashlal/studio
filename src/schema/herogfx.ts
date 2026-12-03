// The hero graphics every template can show instead of a picture (src/fx/herogfx.js), as a Theme/Hero setting.
import "../fx/herogfx.js";
import type { Field } from "./types";

export const HERO_GFX: [string, string][] = ((globalThis as any).SiteHeroGfx?.list || []) as [string, string][];
/** Hero → Picture or graphic: the picture (default), one of the graphics, or none (the hero text alone, centred). */
export function heroGfxField(path: string, picture = "Your picture or video (as set below)"): Field[] {
  return [
    { t: "select", path, label: "Picture or graphic beside the text", options: [{ value: "", label: picture }, ...HERO_GFX.map(([value, label]) => ({ value, label: "Graphic · " + label })), { value: "none", label: "None: the text alone, in the centre" }] },
    { t: "note", text: "Graphics are drawn from your own words (name, services, menu, sessions, products and numbers) in the theme's colours, and most answer to the pointer. They stay still for visitors who ask for less motion." },
  ];
}
