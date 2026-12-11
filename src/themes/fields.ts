import type { Card, Field } from "../schema/types";
import { ANIM_BG_FIELDS } from "../schema/animbg";
import { AXES, FX_AXES, HERO_FX_AXIS, LOADER_ON_AXIS, MOTIF_AXIS, SCROLL_EASE_AXIS, THEMES, type Axis } from "./catalog";

const sel = (a: Axis): Field => ({ t: "select", path: "theme." + a.key, label: a.label, options: a.options.map(([value, label]) => ({ value, label })) });

/** The "Theme & layout" cards both templates share, plus their own section layouts. */
/** How the top menu behaves while scrolling. "" keeps each theme's own behaviour. */
/** Brand & theme → Colours: one colour for all the site's words, the menu bar's own colour (assets/natural.js paints it), and the page pattern's own colour and strength (dots, grids, lines and the hand-drawn craft
 *  patterns alike); empty keeps the theme's. Read by assets/natural.js through html[data-pattern-color|alpha]. */
export const PATTERN_COLOUR_FIELDS: Field[] = [
  { t: "note", text: "Finishing touches. Leave any of these empty to keep the theme's own. The words on the menu bar and on buttons turn light or dark by themselves. Border beside a button colour adds or removes its outline. Words and borders that would not show on the colour behind them (light on light, dark on dark) turn to the theme's dark or light colour by themselves on the site." },
  { t: "grid", cols: 2, fields: [
    { t: "color", path: "theme.fontColor", label: "All text" },
    { t: "color", path: "theme.headerBg", label: "Menu bar" },
  ] },
  { t: "grid", cols: 2, fields: [
    { t: "color", path: "theme.patternColor", label: "Pattern" },
    { t: "select", path: "theme.patternAlpha", label: "Pattern strength", options: [{ value: "", label: "The theme's own" }, { value: "0.06", label: "Very faint" }, { value: "0.1", label: "Faint" }, { value: "0.14", label: "Light" }, { value: "0.22", label: "Medium" }, { value: "0.32", label: "Strong" }] },
  ] },
  { t: "grid", cols: 2, fields: [
    { t: "color", path: "theme.btnBg", label: "Main buttons", border: "theme.btnBorder" },
    { t: "color", path: "theme.btn2Bg", label: "Other buttons", border: "theme.btn2Border" },
  ] },
];
export const NAV_MODE_FIELD: Field = { t: "select", path: "theme.navMode", label: "Menu when scrolling", options: [
  { value: "", label: "Theme default" }, { value: "fixed", label: "Always visible (fixed at the top)" },
  { value: "hide", label: "Hide on scroll down, show on scroll up" }, { value: "scroll", label: "Scrolls away with the page" }] };
/** The same choice for phones alone, shown just under it. "" follows "Menu when scrolling". */
export const NAV_MODE_MOB_FIELD: Field = { t: "select", path: "theme.navModeMob", label: "Menu when scrolling, on phones", options: [
  { value: "", label: "Same as on larger screens" }, { value: "fixed", label: "Fixed at the top" }, { value: "scroll", label: "Not fixed: scrolls away with the page" }] };
const g2i = (...fields: Field[]): Field => ({ t: "grid", cols: 2, fields });
/** The intro screen's own settings (the panel of "Intro & page transition"). */
export const INTRO_CARD: Card = { title: "Intro screen", fields: [
      { t: "note", text: "The full-screen panel that shows your name while the site opens (Intro & page transition above, or a signature theme's own preloader). It also slides across when visitors move between pages. Picking a theme resets these colours to match it." },
      { t: "text", path: "theme.introTitle", label: "Text on the intro screen", hint: "Leave empty to show your site name." },
      g2i({ t: "color", path: "theme.introBg", label: "Intro background" }, { t: "color", path: "theme.introFg", label: "Intro text colour" }),
      g2i({ t: "select", path: "theme.introFont", label: "Intro font", options: [{ value: "display", label: "Same as the headline (headings font)" }, { value: "body", label: "Body text font" }] },
        { t: "select", path: "theme.introCase", label: "Intro letters", options: [{ value: "upper", label: "CAPITALS" }, { value: "asis", label: "As typed" }] }),
    ] };
export const NAV_MODE_NOTE = "Theme default: most themes keep the menu fixed at the top; Velocity hides it while you scroll down. Your choice stays when you switch themes. On phones the menu bar is smaller, and can be fixed or not by its own setting.";

export function themeCards(extra: Axis[], note: string, layout: Axis = AXES.layout): Card[] {
  const g = (...fields: Field[]): Field => ({ t: "grid", cols: 2, fields });
  return [
    { title: "Theme", fields: [{ t: "note", studio: true, text: `${THEMES.length} themes. Pick one to restyle the whole site: colours, fonts, layout, cards, buttons, animation and background. Your content stays as it is, and every setting below stays editable. Signature themes (marked ★) also change the page layout and add their own content section.` }, { t: "themes" }] },
    { title: "Element pack", fields: [
      { t: "note", text: "Every circle, square, triangle and 3D shape on the site is drawn as an illustrated element from this pack: sun and planets, leaves, coffee and croissants, film reels, tools… Each theme picks a pack that suits it. In shape pickers, each shape chooses a different element from the pack." },
      { ...sel(MOTIF_AXIS), also: { path: "theme.motifPicked", value: 2 } } as Field,
      { t: "note", text: "Animated packs move gently and answer the pointer. Photos and Video packs fetch their pictures or short muted clips with your Studio's photo key (Settings → AI → Photos; clips need a Pexels key), and show their emoji until then. Clips show a still picture to visitors saving data." },
      { t: "when", path: "theme.motif", is: "custom", fields: [
        { t: "images", path: "theme.motifCustom", label: "Your elements (up to 8 pictures)", hint: "Square pictures work best: logos, products, stickers, patterns." },
        { t: "videoFile", path: "theme.motifCustomVideo", label: "A short clip (optional)", hint: "MP4 or WebM, a few seconds, no sound: it plays muted and looped." },
      ] },
    ] },
    { title: "Layout & elements", fields: [g({ t: "themeStyle" }, sel(layout), sel(AXES.heroArt), sel(AXES.nav), NAV_MODE_FIELD, NAV_MODE_MOB_FIELD, sel(AXES.width), sel(AXES.heading), sel(AXES.shead), ...extra.map(sel)), { t: "note", text: NAV_MODE_NOTE }] },
    { title: "Page DNA", studio: true, siteIf: "pageDna", fields: [{ t: "dna" }] },
    { title: "Cards, buttons & motion", fields: [g(sel(AXES.cards), sel(AXES.buttons), sel(AXES.motionStyle), sel(AXES.pattern), sel(AXES.ornament)), { t: "note", text: note }, ...ANIM_BG_FIELDS] },
    { title: "Interactions", fields: [
      { t: "note", text: "Award-style effects: a custom cursor, an intro that also animates links between pages, heading reveals, hover physics, smooth scrolling and a screen texture. Themes tagged Motion set these for you. Cursor and hover effects only run with a mouse; visitors who ask for reduced motion get a still page." },
      g(sel(FX_AXES.cursor), sel(FX_AXES.loader), sel(FX_AXES.textfx), sel(FX_AXES.hoverfx), sel(FX_AXES.scrollfx), sel(FX_AXES.overlay)),
      sel(LOADER_ON_AXIS), sel(HERO_FX_AXIS), { t: "note", text: "Hero graphic effect is a slow, quiet loop on the hero's picture or graphic, drawn in your theme's accent colours. It stays still for visitors who ask their device for less motion." },
      { t: "when", path: "theme.scrollfx", is: "smooth", fields: [sel(SCROLL_EASE_AXIS)] },
      { t: "when", path: "theme.scrollfx", is: "skew", fields: [sel(SCROLL_EASE_AXIS)] },
      { t: "note", text: "Scrolling feels heavy? Pick Light, or set Scrolling to Normal. Smooth scrolling only changes mouse wheels: trackpads and phones always scroll the normal way." },
    ] },
    INTRO_CARD,
  ];
}
