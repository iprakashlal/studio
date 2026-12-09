// The content a theme is previewed with (Themes gallery, hover preview, theme audit): the sample rewritten for what the
// theme's card names, the theme's values, and photos of that category (else a calm stand-in in the theme's colours).
import { Natural, portfolioThemeValues, storeThemeValues, type Theme } from "../themes/catalog";
import { businessThemeValues } from "../themes/business";
import { restaurantThemeValues } from "../themes/restaurant";
import { eventThemeValues, type EvtTheme } from "../themes/events";
import { eventSample } from "./eventcopy";
import { sampleFor } from "./themesample";
import { defaultPicture, themePhoto, themePhotosNow } from "./pictures";
import { themeDnaOf } from "../themes/dnapos";
import { dnaPrefs } from "../themes/dna";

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
  // Its Page DNA (themes/dna.ts): the card shows the layout the theme brings, unless the Studio switched Page DNA off.
  { const dna = dnaPrefs().on ? themeDnaOf(t) : null; if (dna) th.dna = dna; else delete th.dna; }
  if (Natural) Object.assign(th, Natural.theme(th));
  const out: any = { ...sample, theme: th };
  if (k === "portfolio" && sample.hero && typeof sample.hero === "object" && /^(|monogram|cards)$/.test(String(sample.hero.graphic || ""))) out.hero = { ...sample.hero, graphic: "theme" };
  // Real photos of what the card names (a pharmacy, an Italian kitchen, a wedding…), else of the kind of website, from the
  // Studio's photo key; else a calm stand-in in the theme's colours.
  const kp = themePhotosNow(k, t as any), pick = () => themePhoto(k, t as any);
  if (kp.length) out.photos = { words: "", src: kp[0].src, list: kp, at: "" };
  if (k === "store" && !sample.home?.hero?.image && kp.length) out.home = { ...(sample.home || {}), hero: { ...(sample.home?.hero || {}), image: { url: pick(), auto: true, credit: kp[0] && { by: kp[0].by, link: kp[0].link, src: kp[0].src } } } };
  if ((k === "business" || k === "restaurant" || k === "events") && !sample.hero?.image?.url && !sample.hero?.video) out.hero = { ...(sample.hero || {}), image: kp.length ? { url: pick(), auto: true } : { url: defaultPicture(k === "events" ? `${(t as Partial<EvtTheme>).evt?.type || ""} event` : [...(t.tags || [])].join(" "), { c1: t.colors.c1, c2: t.colors.c3 || t.colors.c2, bg: t.colors.surface }) } };
  // Portfolio: work and story pictures, when the sample has none, are illustrations in the theme's colours, so a theme's
  // cards are never empty (an empty portrait frame is drawn by the template itself: h.pimg).
  if (k === "portfolio") {
    const pal = { c1: t.colors.c1, c2: t.colors.c3 || t.colors.c2, bg: t.colors.surface }, about = [...(t.tags || [])].join(" ");
    const fill = (list: any, ratio: number) => (Array.isArray(list) ? list.map((it: any) => (it && typeof it === "object" && !it.image?.url && !it.image?.path ? { ...it, image: { url: defaultPicture(`${it.title || it.name || ""} ${it.tag || it.tags || ""} ${about}`, pal, "scene", ratio), alt: it.title || "" } } : it)) : list);
    if (sample.work && typeof sample.work === "object") out.work = { ...sample.work, items: fill(sample.work.items, 4 / 3) };
    const v = sample.velocity;
    if (v && typeof v === "object") out.velocity = { ...v, stories: fill(v.stories, 4 / 5), split: fill(v.split, 4 / 3) };
  }
  // Shop: a product with no picture gets an illustration of it in the theme's colours (cards and previews are never blank).
  if (k === "store" && Array.isArray(sample.products) && sample.products.some((p: any) => !p?.images?.length)) {
    const pal = { c1: t.colors.c1, c2: t.colors.c3 || t.colors.c2, bg: t.colors.surface };
    out.products = sample.products.map((p: any) => (p?.images?.length ? p : { ...p, images: [{ url: defaultPicture(`${p.name || ""} ${p.category || ""} shop product`, pal, "scene", 1), alt: p.name || "" }] }));
  }
  return out;
};
