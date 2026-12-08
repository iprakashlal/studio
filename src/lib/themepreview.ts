// The content a theme is previewed with (Themes gallery, hover preview, theme audit): the sample rewritten for what the
// theme's card names, the theme's values, and photos of that category (else a calm stand-in in the theme's colours).
import { Natural, portfolioThemeValues, storeThemeValues, type Theme } from "../themes/catalog";
import { businessThemeValues } from "../themes/business";
import { restaurantThemeValues } from "../themes/restaurant";
import { eventThemeValues, type EvtTheme } from "../themes/events";
import { eventSample } from "./eventcopy";
import { sampleFor } from "./themesample";
import { defaultPicture, themePhoto, themePhotosNow } from "./pictures";

type Kind = "portfolio" | "store" | "business" | "restaurant" | "events";
export const values = (k: Kind, t: Theme) => (k === "store" ? storeThemeValues(t) : k === "business" ? businessThemeValues(t) : k === "restaurant" ? restaurantThemeValues(t) : k === "events" ? eventThemeValues(t) : portfolioThemeValues(t));
// Business and restaurant sample pages have no photo, which leaves the picture side of many heroes empty: a sample picture in the theme's colours stands in (as in DIY Studio).
export const withTheme = (sample: any, k: Kind, t: Theme) => {
  if (!sample) return sample;
  if (k === "events") sample = eventSample(sample, (t as Partial<EvtTheme>).evt?.type || "", (t as Partial<EvtTheme>).evt?.regKind);
  // The card names a business, cuisine, profession or kind of shop: the preview says the same.
  else sample = sampleFor(k, sample, t);
  // The theme as picking it gives it (editor applyTheme): no Theme style left over, natural settings, and a portfolio's
  // hero graphic following the theme, so the card shows what the site will look like.
  const th: any = { ...(sample.theme || {}), ...values(k, t), preset: t.id }; for (const x of ["skin", "genre", "genreAt"]) delete th[x];
  if (Natural) Object.assign(th, Natural.theme(th));
  const out: any = { ...sample, theme: th };
  if (k === "portfolio" && sample.hero && typeof sample.hero === "object" && /^(|monogram|cards)$/.test(String(sample.hero.graphic || ""))) out.hero = { ...sample.hero, graphic: "theme" };
  // Real photos of what the card names (a pharmacy, an Italian kitchen, a wedding…), else of the kind of website, from the
  // Studio's photo key; else a calm stand-in in the theme's colours.
  const kp = themePhotosNow(k, t as any), pick = () => themePhoto(k, t as any);
  if (kp.length) out.photos = { words: "", src: kp[0].src, list: kp, at: "" };
  if (k === "store" && !sample.home?.hero?.image && kp.length) out.home = { ...(sample.home || {}), hero: { ...(sample.home?.hero || {}), image: { url: pick(), auto: true, credit: kp[0] && { by: kp[0].by, link: kp[0].link, src: kp[0].src } } } };
  if ((k === "business" || k === "restaurant" || k === "events") && !sample.hero?.image?.url && !sample.hero?.video) out.hero = { ...(sample.hero || {}), image: kp.length ? { url: pick(), auto: true } : { url: defaultPicture(k === "events" ? `${(t as Partial<EvtTheme>).evt?.type || ""} event` : [...(t.tags || [])].join(" "), { c1: t.colors.c1, c2: t.colors.c3 || t.colors.c2, bg: t.colors.surface }) } };
  return out;
};
