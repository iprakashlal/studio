// The theme catalogue: complete looks shared by the portfolio and shop templates.
// A theme sets colours, fonts and corners, plus a set of style "axes" (layout, cards, buttons,
// motion, background, ornaments, headings…). Choosing one writes those values into content.theme;
// every value stays editable afterwards under Design → Theme & layout.

import { withIndianPatterns } from "./indianpatterns";
import { INDIAN_LOOKS, indianTheme, spreadPick } from "./indian";
import { ANIM_TAG, tagAnimated, themeAnimValues } from "./animthemes";
import "../fx/motifs.js";
import "../fx/natural.js";
import "../fx/layouts.js";
import { LOOK_AXIS } from "./looks";
import { EFF, EFFORTLESS_TAG, effortlessPick as pick } from "./effortless";

/** The page layouts (src/fx/layouts.js) the portfolio template can use instead of the classic page. */
export const Layouts: { list: [string, string][]; has: (id: string) => boolean; plList?: [string, string][]; pl?: (id: string) => { name: string; values: Record<string, any>; live: string; clip: string; attrs: Record<string, string> } | null } = (globalThis as any).SiteLayouts;

/** The shared element packs (src/fx/motifs.js), also used by the templates. */
export const Motifs: {
  packs: Record<string, { name: string; items: [string, string][] }>;
  order: string[];
  themes: Record<string, string>;
  svg: (pack: string, key: string | number) => string;
  has: (pack: string) => boolean;
  names: (pack: string) => string[];
  resolve: (theme: any, fallback?: string) => string;
  nameOf: (pack: string) => string;
  kindOf: (pack: string) => "drawn" | "emoji" | "photo" | "video" | "custom" | "";
  use: (theme: any, toUrl?: (img: any) => string, fallback?: string) => string;
} = (globalThis as any).SiteMotifs;

export type Axis = { key: string; label: string; hint?: string; options: [string, string][] };

/** The shared natural look (src/fx/natural.js): maps older mesh, blob and floating-shape settings to natural ones. */
export const Natural: { theme: (t: any) => any; content: (c: any) => any; patterns: string[] } | undefined = (globalThis as any).SiteNatural;

/** Style axes both templates understand. The first option of each is the classic look. */
export const AXES: Record<string, Axis> = {
  layout: { key: "layout", label: "Hero layout", options: [["split", "Split: text left, art right"], ["reverse", "Reverse: art left, text right"], ["center", "Centred"], ["stacked", "Stacked: text, then a wide art band"], ["minimal", "Minimal: big type only"], ["panel", "Panel: art in a coloured panel"], ["editorial", "Editorial: ruled, big type"], ["framed", "Framed: hero in a card"], ["offset", "Offset: asymmetric"], ["poster", "Poster: huge title, set low"], ["marquee", "Marquee: name runs across the screen"], ["bento", "Bento: hero as a grid of tiles"], ["orbit", "Orbit: art in a circle, turning text ring"], ["index", "Index: big list of the site's sections"], ["frame", "Frame: architectural frame, corner notes"], ["stackname", "Stacked name: filled + outlined"]] },
  heroArt: { key: "heroArt", label: "Hero art shape", hint: "The frame around the hero's graphic or picture.", options: [["default", "Theme default"], ["circle", "Circle"], ["arch", "Arch"], ["tilt", "Tilted card"], ["frame", "Framed print"], ["none", "No art (text only)"]] },
  nav: { key: "nav", label: "Menu style", options: [["pill", "Floating pill"], ["bar", "Full-width bar"], ["float", "Transparent, no frame"], ["center", "Centred"], ["line", "Hairline, underlined links"], ["dock", "Floating dock at the bottom"], ["side", "Side rail (wide screens)"]] },
  cards: { key: "cards", label: "Card style", options: [["soft", "Soft"], ["outline", "Outline"], ["elevated", "Elevated shadow"], ["brutal", "Bold border + hard shadow"], ["glass", "Frosted glass"], ["flat", "Flat"], ["gradient", "Gradient edge"], ["inset", "Inset, pressed"], ["lined", "Top rule, no box"]] },
  buttons: { key: "buttons", label: "Button style", options: [["brutal", "Offset shadow"], ["rounded", "Rounded"], ["pill", "Pill"], ["sharp", "Square"], ["outline", "Outline"], ["glow", "Glow"], ["underline", "Underlined text + arrow"], ["gradient", "Gradient pill"], ["soft", "Soft tint"]] },
  motionStyle: { key: "motionStyle", label: "Animation", options: [["rise", "Rise in"], ["fade", "Fade in"], ["zoom", "Zoom in"], ["slide", "Slide in from the side"], ["blur", "Blur to sharp"], ["flip", "Flip up"], ["mask", "Mask wipe"], ["skew", "Skew up"], ["drift", "Slow drift from the side"], ["none", "No animation"]] },
  pattern: { key: "pattern", label: "Background", options: withIndianPatterns([["none", "Plain"], ["tint", "Soft tint"], ["paper", "Paper"], ["linen", "Linen"], ["stone", "Stone"], ["photo", "Dimmed photo behind the page"]]) },
  ornament: { key: "ornament", label: "Decorative shapes", options: [["none", "None (natural)"]] },
  heading: { key: "heading", label: "Heading style", options: [["normal", "Normal"], ["upper", "UPPERCASE"], ["italic", "Italic accent"], ["tight", "Tight & heavy"], ["outline", "Outlined name"], ["gradient", "Gradient text"], ["wide", "Wide caps, light"]] },
  shead: { key: "shead", label: "Section label", options: [["dot", "● Dot"], ["plain", "Plain"], ["number", "01 Numbered"], ["line", "— Line"], ["bracket", "[ Brackets ]"], ["slash", "// Slash"], ["pill", "Tinted pill"], ["roman", "I. Roman numerals"]] },
  width: { key: "width", label: "Page width", options: [["normal", "Normal"], ["wide", "Wide"], ["narrow", "Narrow, editorial"], ["full", "Full, edge to edge"]] },
};
/** Interaction effects (assets/fx.js). The first option of each is "off". */
export const FX_AXES: Record<string, Axis> = {
  cursor: { key: "cursor", label: "Cursor", options: [["none", "Normal cursor"], ["dot", "Dot + trailing ring"], ["blend", "Inverting blob"], ["spotlight", "Spotlight glow"], ["trail", "Light trail"], ["ring", "Large ring + dot"], ["glow", "Soft glow that follows"], ["cross", "Crosshair with coordinates"], ["square", "Square frame, turns on links"]] },
  loader: { key: "loader", label: "Intro & page transition", options: [["none", "None"], ["curtain", "Curtain lift"], ["counter", "0–100 counter"], ["split", "Split reveal"], ["wipe", "Diagonal wipe"], ["iris", "Iris close"], ["columns", "Staggered columns"], ["fade", "Soft fade + zoom"], ["portal", "Portal opens from the centre"]] },
  textfx: { key: "textfx", label: "Heading reveal", options: [["none", "None"], ["lines", "Line-by-line mask"], ["letters", "Letter cascade"], ["scramble", "Decode / scramble"], ["words", "Words blur in"], ["flip", "Words flip up (3D)"], ["wave", "Bouncy letter wave"], ["wipe", "Wipe in, word by word"]] },
  hoverfx: { key: "hoverfx", label: "Hover", options: [["none", "Theme default"], ["lift", "Lift + glow edge"], ["magnetic", "Magnetic buttons"], ["tilt", "3D tilt + glare"], ["shine", "Light sweep"], ["spot", "Glow under the pointer"], ["zoom", "Picture zoom"], ["offset", "Offset shadow (pop-out)"]] },
  scrollfx: { key: "scrollfx", label: "Scrolling", options: [["none", "Normal (the browser's own)"], ["progress", "Normal + progress bar"], ["smooth", "Smooth (eased)"], ["skew", "Smooth + velocity skew"], ["reveal", "Sections fade up"], ["ring", "Progress ring + back to top"], ["dots", "Section dots at the side"]] },
  overlay: { key: "overlay", label: "Screen texture", options: [["none", "None"], ["grain", "Film grain"], ["vignette", "Vignette"], ["paper", "Paper texture"], ["frame", "Inset page frame"]] },
};
/** How strongly "Smooth" scrolling eases. Trackpads and touch screens always scroll natively. */
export const SCROLL_EASE_AXIS: Axis = { key: "scrollEase", label: "Smooth scrolling strength", options: [["light", "Light (snappy)"], ["medium", "Medium"], ["heavy", "Heavy (floaty)"]] };
/** Whether headings keep the lines exactly as typed, or wrap to fit. */
export const LINE_BREAKS_AXIS: Axis = { key: "lineBreaks", label: "Heading line breaks", options: [["typed", "As typed: one line stays one line"], ["auto", "Wrap to fit (typed breaks still apply)"]] };

/** Readable text colour (dark or white) on a background colour. */
export function onColor(hex: string): string {
  const h = String(hex || "").replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h.slice(0, 6), 16);
  if (isNaN(n)) return "#FFFFFF";
  const v = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] > 0.3 ? "#111111" : "#FFFFFF"; // white until it would fall under 3:1
}

/** Hero graphic effect: a quiet animation loop on the hero's picture or graphic, in the theme's colours. A site's own choice (themes leave it alone). */
export const LOADER_ON_AXIS: Axis = { key: "loaderOn", label: "Show the transition on", options: [["both", "Page load and menu links"], ["load", "Page load only (first visit)"], ["menu", "Menu links only (between pages)"]] };
export const HERO_FX_AXIS: Axis = { key: "herofx", label: "Hero graphic effect", options: [["none", "None"], ["breathe", "Slow zoom (breathing)"], ["sway", "Soft sway"], ["follow", "Follows the pointer (depth)"],
  ["halo", "Glowing halo"], ["orbit", "Orbiting rings"], ["ripple", "Ripple rings"], ["sparkle", "Floating sparkles"], ["shine", "Light sweep"], ["morph", "Liquid edge"]] };
export const FX_KEYS = ["cursor", "loader", "textfx", "hoverfx", "scrollfx", "overlay"] as const;
export type Fx = Record<(typeof FX_KEYS)[number], string>;

/** Illustrated elements that replace plain circles, squares and 3D solids. */
export const MOTIF_AXIS: Axis = {
  key: "motif", label: "Element pack",
  // Drawn illustrations, colourful animated emoji sets, photo sets, video-loop sets and your own: 99 packs, plus plain shapes.
  options: [...Motifs.order.map((k: string) => [k, `${({ drawn: "Drawn", emoji: "Animated", photo: "Photos", video: "Video", custom: "Custom" } as Record<string, string>)[Motifs.kindOf(k)] || "Drawn"} · ${Motifs.nameOf(k)}`] as [string, string]), ["geometric", "Plain geometric shapes"]],
};

/** Whole-page layout for the portfolio (each Motion theme brings its own). */
export const KIT_AXIS: Axis = {
  key: "kit", label: "Page layout",
  // The classic page, the hand-made layouts, and 100 built from parts (hero, section flow, menu bar, background, colour, type).
  options: [["classic", "Classic page"], ...Layouts.list, ...(Layouts.plList || [])],
};

/** Portfolio-only section layouts. */
export const PORTFOLIO_AXES: Record<string, Axis> = {
  about: { key: "about", label: "About layout", options: [["bento", "Bento grid"], ["stack", "Simple stack"], ["columns", "Wide story in columns"]] },
  skills: { key: "skills", label: "Skills layout", options: [["cube", "3D cube + list"], ["grid", "Card grid"], ["rows", "Numbered rows"]] },
  work: { key: "work", label: "Work layout", options: [["stack", "Stacking card deck"], ["timeline", "Timeline"], ["grid", "Two-column grid"]] },
};
/** Shop-only layouts. */
/** The shop's hero layouts: the shared ones, then those built around its products. */
export const STORE_LAYOUT_AXIS: Axis = { ...AXES.layout, options: [...AXES.layout.options, ["showroom", "Showroom: a product on a turntable, its neighbours either side"], ["bigword", "Big word: one product in front of a huge faint word"], ["rail", "Rail: the chosen product large, the others in side rails"], ["scatter", "Scatter: products thrown around the headline"], ["hangers", "Hangers: products hanging on a rail under the headline"], ["colorblock", "Colour block: one strong colour, a tilted product"]] };
export const STORE_AXES: Record<string, Axis> = {
  look: LOOK_AXIS,
  grid: { key: "grid", label: "Products per row", options: [["auto", "Automatic"], ["2", "2 large"], ["3", "3"], ["4", "4 compact"]] },
  product: { key: "product", label: "Product card", options: [["classic", "Classic"], ["framed", "Framed card"], ["overlay", "Name over image"], ["minimal", "Minimal"], ["polaroid", "Polaroid"], ["tall", "Tall, fashion"], ["float", "Floating, soft shadow"]] },
};

/** Fonts available to every template, with exact Google Fonts specs (a wrong weight breaks the whole link). */
export const FONT_SPECS: Record<string, string> = {
  "Unbounded": "Unbounded:wght@400;600;800", "Bricolage Grotesque": "Bricolage+Grotesque:opsz,wght@12..96,400;12..96,600;12..96,800", "Syne": "Syne:wght@400;600;800",
  "Sora": "Sora:wght@400;600;800", "Fraunces": "Fraunces:opsz,wght@9..144,400;9..144,600;9..144,800", "Archivo Black": "Archivo+Black", "DM Serif Display": "DM+Serif+Display",
  "Playfair Display": "Playfair+Display:ital,wght@0,400;0,600;0,800;1,400", "Space Grotesk": "Space+Grotesk:wght@400;600;700", "Outfit": "Outfit:wght@400;500;600;800",
  "Oswald": "Oswald:wght@400;600;700", "Bebas Neue": "Bebas+Neue", "Cormorant Garamond": "Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400", "Libre Baskerville": "Libre+Baskerville:ital,wght@0,400;0,700;1,400",
  "Abril Fatface": "Abril+Fatface", "Righteous": "Righteous", "Lexend": "Lexend:wght@400;500;600;800", "Rubik": "Rubik:wght@400;500;700;800", "Instrument Serif": "Instrument+Serif:ital@0;1",
  "Young Serif": "Young+Serif", "Anton": "Anton", "Chakra Petch": "Chakra+Petch:wght@400;600;700", "Orbitron": "Orbitron:wght@400;600;800", "Silkscreen": "Silkscreen:wght@400;700",
  "Caveat": "Caveat:wght@400;700", "Josefin Sans": "Josefin+Sans:wght@400;600;700", "Poppins": "Poppins:wght@400;500;600;800", "Alfa Slab One": "Alfa+Slab+One",
  "Manrope": "Manrope:wght@400;500;600;700;800", "Instrument Sans": "Instrument+Sans:wght@400;500;600;700", "IBM Plex Sans": "IBM+Plex+Sans:wght@400;500;600;700", "DM Sans": "DM+Sans:wght@400;500;700",
  "Work Sans": "Work+Sans:wght@400;500;600;700", "Inter": "Inter:wght@400;500;600;700;800", "Nunito Sans": "Nunito+Sans:wght@400;600;700", "Karla": "Karla:wght@400;500;700",
  "Lora": "Lora:ital,wght@0,400;0,500;0,600;0,700;1,400", "Source Serif 4": "Source+Serif+4:wght@400;600;700", "Figtree": "Figtree:wght@400;500;600;700", "Plus Jakarta Sans": "Plus+Jakarta+Sans:wght@400;500;600;700",
  "Rozha One": "Rozha+One", "Yatra One": "Yatra+One", "Eczar": "Eczar:wght@400;500;600;700;800", "Kalam": "Kalam:wght@400;700", "Baloo 2": "Baloo+2:wght@400;500;600;700;800",
  "Martel": "Martel:wght@400;600;700;800", "Mukta": "Mukta:wght@400;500;600;700;800", "Hind": "Hind:wght@400;500;600;700",
  "Space Mono": "Space+Mono:wght@400;700", "JetBrains Mono": "JetBrains+Mono:wght@400;500;700", "Quicksand": "Quicksand:wght@400;500;600;700", "Mulish": "Mulish:wght@400;600;700",
};
export const DISPLAY_FONTS = ["Unbounded", "Bricolage Grotesque", "Syne", "Sora", "Fraunces", "Archivo Black", "DM Serif Display", "Playfair Display", "Space Grotesk", "Outfit", "Oswald", "Bebas Neue",
  "Cormorant Garamond", "Libre Baskerville", "Abril Fatface", "Righteous", "Lexend", "Rubik", "Instrument Serif", "Young Serif", "Anton", "Chakra Petch", "Orbitron", "Silkscreen", "Caveat",
  "Josefin Sans", "Poppins", "Alfa Slab One", "Inter", "Figtree", "Plus Jakarta Sans", "Rozha One", "Yatra One", "Eczar", "Kalam", "Baloo 2", "Martel"];
export const BODY_FONTS = ["Manrope", "Instrument Sans", "IBM Plex Sans", "DM Sans", "Work Sans", "Inter", "Nunito Sans", "Karla", "Lora", "Source Serif 4", "Figtree", "Plus Jakarta Sans",
  "Space Mono", "JetBrains Mono", "Quicksand", "Mulish", "Outfit", "Rubik", "Lexend", "Poppins", "Josefin Sans", "Mukta", "Hind", "Martel"];

export type Theme = {
  id: string;
  name: string;
  tags: string[];
  dark: boolean;
  /** bg, surface, deep, text, soft, line, c1 (primary), c2 (secondary), c3 (tertiary) */
  colors: { bg: string; surface: string; deep: string; text: string; soft: string; line: string; c1: string; c2: string; c3: string };
  display: string;
  body: string;
  radius: number;
  style: { layout: string; heroArt?: string; nav: string; cards: string; buttons: string; motionStyle: string; pattern: string; ornament: string; heading: string; shead: string; width: string };
  portfolio: { about: string; skills: string; work: string; glow: boolean; network: boolean; three: boolean; ticker: boolean };
  store: { grid: string; product: string };
  /** Interaction effects: cursor, loader, textfx, hoverfx, scrollfx, overlay. */
  fx: Fx;
  /** Element pack (see MOTIF_AXIS). */
  motif: string;
  /** Portfolio page layout (see KIT_AXIS). */
  kit: string;
  /** Quiet loop on the hero picture (see HERO_FX_AXIS). Unset keeps the site's own choice. */
  herofx?: string;
  /** Offered for one template only (a shop hero the portfolio doesn't have). */
  only?: "store";
  /** Page style over the theme (themes/looks.ts, assets/looks.js): "neu" or "spatial"; classic when unset. */
  look?: string;
  /** A signature theme brings its own page layout (portfolio) with extra content controls. */
  signature?: boolean;
  blurb?: string;
};

type Row = [string, string, string, string, string, string, number, string, string, string, string?, string?, string?, string?];
// id | name | tags | colors (bg surface deep text soft line c1 c2 c3) | display | body | radius |
// style "layout nav cards buttons motion pattern ornament heading shead width" |
// portfolio "about skills work fx" (fx letters: g glow, n network, 3 three-d, t ticker) | store "grid product" |
// optional interactions "cursor loader textfx hoverfx scrollfx overlay" (see FX_AXES; omitted = all off)
const ROWS: Row[] = [
  // ---------------- dark
  ["blueprint", "Blueprint", "Dark Tech Bold", "#0A1830 #0F2142 #06101F #E9EEF6 #93A6C4 #2A4A7A #3D63FF #FF6A3D #FFC83A", "Unbounded", "Manrope", 24, "split pill soft brutal rise grid solid normal dot normal", "bento cube stack gn3t", "auto classic"],
  ["midnight-neon", "Midnight Neon", "Dark Tech Bold", "#07070D #11111C #000005 #F2F3FF #9A9CC0 #2A2A44 #00E5FF #FF2E88 #B6FF3B", "Orbitron", "Inter", 10, "center bar glass glow zoom lines outline upper slash wide", "bento grid timeline gn3t", "4 overlay"],
  ["forest-night", "Forest Night", "Dark Nature Calm", "#0E1A16 #142621 #08110E #E8F0EA #9FB5A8 #2C4A3E #2FBF8F #F2A541 #E9E4D0", "Fraunces", "Manrope", 18, "reverse pill soft rounded fade dots soft normal line normal", "bento cube stack g3t", "3 classic"],
  ["plum-velvet", "Plum Velvet", "Dark Elegant Bold", "#1A1024 #251733 #10091A #F2EAF7 #B39CC4 #45305A #8A5CFF #FF5C8A #FFD166", "Syne", "DM Sans", 28, "split float glass pill blur waves soft tight number normal", "bento cube stack gn3t", "3 framed"],
  ["mono-steel", "Mono Steel", "Dark Minimal", "#111315 #1A1D21 #08090A #EDEFF2 #9AA1AB #33383F #EDEFF2 #7C8591 #C9CED6", "Space Grotesk", "IBM Plex Sans", 6, "minimal bar outline sharp fade grid outline upper bracket narrow", "stack grid timeline t", "4 minimal"],
  ["terminal", "Terminal", "Dark Tech Retro", "#0B0F0C #111813 #050806 #C8F7D0 #6E9A77 #1F3325 #3DFF7A #FFB000 #5CC8FF", "Space Mono", "JetBrains Mono", 0, "minimal bar outline outline fade lines none normal slash narrow", "stack grid timeline nt", "3 minimal"],
  ["deep-ocean", "Deep Ocean", "Dark Calm Nature", "#061A24 #0B2633 #03111A #E4F4F8 #8FB3C0 #1E4656 #2EC4F1 #FF8C61 #F7E06A", "Sora", "Figtree", 22, "center pill elevated rounded rise waves soft normal dot normal", "bento cube stack gn3t", "3 framed"],
  ["aurora", "Aurora", "Dark Playful Bold", "#0D0B1E #16132E #07061A #EEF0FF #A3A6D6 #2E2A55 #7CF0C5 #9B7BFF #FF8FD8", "Outfit", "Plus Jakarta Sans", 26, "split float glass glow blur dots soft tight dot wide", "bento cube stack gn3t", "4 overlay"],
  ["obsidian-gold", "Obsidian Gold", "Dark Elegant Luxury", "#0F0E0C #1A1815 #080706 #F5EFE3 #B3A88F #3A342A #D4AF37 #E9A07A #8C6D2E", "Cormorant Garamond", "Lora", 4, "center bar outline outline fade none none upper line narrow", "stack grid timeline gt", "3 minimal"],
  ["crimson-noir", "Crimson Noir", "Dark Bold", "#120809 #1E0F11 #090405 #F8ECEC #C29A9D #40242A #E63946 #F1FAEE #A8DADC", "Bebas Neue", "Inter", 2, "stacked bar brutal sharp slide diagonal solid upper number wide", "bento cube stack n3t", "4 overlay"],
  ["cyberpunk", "Cyberpunk", "Dark Tech Bold Retro", "#0A0014 #160026 #05000A #F4F1FF #B9A6D9 #3A1A5C #FCEE09 #FF003C #00F0FF", "Chakra Petch", "Rubik", 0, "split bar brutal brutal flip grid outline upper slash wide", "bento cube timeline gn3t", "4 framed"],
  ["graphite", "Graphite", "Dark Minimal Calm", "#16181D #1F2229 #0D0F12 #E7E9EE #9399A6 #323743 #8AB4F8 #F28B82 #FDD663", "Inter", "Inter", 12, "split pill flat rounded fade none none tight line normal", "bento grid stack 3t", "4 classic"],
  ["nebula", "Nebula", "Dark Playful", "#120F2A #1C1840 #0A0820 #ECEBFF #A9A6D8 #34306A #FF6EC7 #6EE7FF #FFE66E", "Unbounded", "DM Sans", 30, "center float glass glow zoom dots soft normal dot normal", "bento cube stack gn3t", "3 overlay"],
  ["espresso", "Espresso", "Dark Warm Calm", "#1C1410 #2A1F19 #120C09 #F3E9DF #BFAA98 #4A3A30 #D9A066 #8FB996 #F2D0A4", "Young Serif", "Karla", 14, "reverse pill soft pill fade none soft normal line normal", "bento cube timeline gt", "3 classic"],
  ["synthwave", "Synthwave", "Dark Retro Playful", "#1A0B2E #2A1145 #0F0620 #FDF2FF #C8A6E0 #4B2A70 #FF71CE #01CDFE #FFFB96", "Righteous", "Outfit", 20, "split pill glass glow rise lines solid upper slash normal", "bento cube stack gn3t", "3 overlay"],
  ["slate-mint", "Slate Mint", "Dark Tech Calm", "#0F1720 #16212C #0A1016 #E6F0F2 #93A8B4 #2A3A48 #5EEAD4 #F59E0B #E2E8F0", "Lexend", "Inter", 16, "split bar elevated rounded rise grid outline normal number normal", "bento cube stack n3t", "4 classic"],
  ["eclipse", "Eclipse", "Dark Minimal Bold", "#0A0A0A #141414 #000000 #FAFAFA #9E9E9E #2A2A2A #FF5F1F #FAFAFA #FFB38A", "Anton", "Inter", 0, "minimal float flat sharp slide none none upper slash wide", "stack grid timeline t", "4 minimal"],
  ["emerald-lux", "Emerald Luxe", "Dark Elegant Luxury Nature", "#0B1F1A #112B24 #06140F #F1F7F2 #A3BDB0 #244A3E #C9A227 #3FB68B #EDE6D6", "Playfair Display", "Lora", 8, "center bar outline outline fade none soft italic line narrow", "bento cube timeline g3t", "3 framed"],
  ["royal-navy", "Royal Navy", "Dark Elegant", "#0E1630 #16204A #080D20 #F1F3FA #9FA9C9 #2B3766 #E0B44C #7FA7FF #F1F3FA", "DM Serif Display", "IBM Plex Sans", 12, "split bar elevated rounded fade none soft normal line normal", "bento cube stack g3t", "3 classic"],
  ["lime-punch", "Lime Punch", "Dark Bold Playful", "#141414 #1E1E1E #0A0A0A #F4F4F0 #A3A39A #333330 #C6FF3D #FF5DA2 #64D2FF", "Syne", "Inter", 18, "stacked float brutal brutal flip grid solid upper slash wide", "bento cube stack n3t", "4 framed"],
  ["arcade", "Arcade", "Dark Retro Playful Tech", "#0E0B26 #1A1640 #07051A #F2F2FF #A8A6D6 #2E2A66 #FF4D6D #3DDCFF #FFD93D", "Silkscreen", "Space Mono", 0, "center bar brutal sharp flip grid solid upper bracket normal", "bento grid timeline n3t", "4 framed"],
  ["desert-night", "Desert Night", "Dark Warm", "#1E1612 #2A1F19 #120D0A #F6E9DA #C4A98E #4A382C #E07A3F #5BA4A4 #F2C14E", "Bricolage Grotesque", "Manrope", 20, "reverse pill soft rounded slide dots solid normal number normal", "bento cube stack gn3t", "3 classic"],
  ["glacier", "Glacier", "Dark Calm", "#0F1B26 #162636 #0A121A #EAF4FB #9BB4C7 #2A4256 #A5D8FF #FFB4A2 #C3F0CA", "Sora", "Inter", 24, "center float glass glow blur none soft tight dot normal", "bento cube stack gn3t", "3 overlay"],
  ["sunset", "Sunset", "Dark Warm Playful", "#2A1033 #3A1847 #1A0822 #FFF1E8 #D9AFC4 #56305E #FF7A59 #FFC15E #C86BFA", "Outfit", "DM Sans", 28, "split pill glass glow zoom waves soft normal dot normal", "bento cube stack gn3t", "3 overlay"],
  ["jungle", "Jungle", "Dark Nature Bold", "#0F2016 #16301F #08140C #EAF5E6 #A0BBA2 #2A4A33 #8BD450 #FF9F1C #F5E663", "Rubik", "Nunito Sans", 16, "stacked pill soft pill rise diagonal solid upper number normal", "bento cube stack gn3t", "3 classic"],
  ["chalkboard", "Chalkboard", "Dark Playful Retro", "#1F2A24 #26332C #141C18 #EEF2EA #A5B3A7 #3A4A40 #F5F3D8 #F2A65A #9AD1D4", "Caveat", "Karla", 10, "center pill outline outline fade dots outline normal slash normal", "stack grid timeline gt", "3 minimal"],
  ["industrial", "Industrial", "Dark Bold Tech", "#1B1D1F #24272A #111213 #E9E6E0 #A19D95 #3A3D41 #F2A900 #E9E6E0 #5C7A89", "Oswald", "IBM Plex Sans", 2, "stacked bar outline sharp slide cross outline upper bracket wide", "bento grid timeline n3t", "4 framed"],
  // ---------------- light
  ["drafting-paper", "Drafting Paper", "Light Tech Bold", "#E6E9EF #F3F5F8 #121826 #121826 #5B6475 #B6C0D0 #2348FF #D9481C #FFC83A", "Unbounded", "Manrope", 24, "split pill soft brutal rise grid solid normal dot normal", "bento cube stack n3t", "auto classic"],
  ["ivory-classic", "Ivory Classic", "Light Elegant Calm", "#FAF7F2 #FFFFFF #1B1A17 #1B1A17 #6B665D #E7E1D6 #1F4D3A #B4441B #E9B949", "Fraunces", "Manrope", 14, "split pill soft rounded rise none none normal line normal", "bento cube stack 3t", "auto classic"],
  ["terracotta", "Terracotta Sun", "Light Warm", "#F4EDE6 #FFF9F3 #2B1D17 #2B1D17 #7A6458 #DCCBBE #C8553D #2D6A6A #F2B134", "Fraunces", "Work Sans", 20, "reverse pill soft rounded fade dots solid normal line normal", "bento cube stack 3t", "3 classic"],
  ["swiss", "Swiss Grid", "Light Minimal Bold", "#F5F5F2 #FFFFFF #111111 #111111 #5A5A5A #D8D8D2 #E30613 #111111 #F5C400", "Archivo Black", "Inter", 0, "minimal bar flat sharp slide grid solid upper number wide", "bento grid timeline t", "4 minimal"],
  ["paper-ink", "Paper & Ink", "Light Minimal Elegant", "#FBF8F1 #FFFFFF #1D1B16 #1D1B16 #6B6558 #E5DFD0 #1D1B16 #B23A2E #2F5D8A", "Instrument Serif", "Source Serif 4", 2, "center float outline outline fade none none italic line narrow", "stack grid timeline -", "3 minimal"],
  ["pastel-pop", "Pastel Pop", "Light Playful", "#FFF6F9 #FFFFFF #2E2140 #2E2140 #7A6A8E #F0DCE7 #E0569A #1B7FB5 #FFC23D", "Lexend", "Quicksand", 32, "center pill elevated pill zoom dots soft normal dot normal", "bento cube stack 3t", "3 framed"],
  ["neo-brutal", "Neo Brutal", "Light Bold Playful", "#FFF4D6 #FFFFFF #111111 #111111 #4A4A4A #111111 #E03B3B #4D7CFF #FFD23F", "Archivo Black", "DM Sans", 8, "split bar brutal brutal flip none solid upper bracket normal", "bento cube stack 3t", "3 framed"],
  ["nordic-frost", "Nordic Frost", "Light Calm Minimal", "#EEF3F6 #FFFFFF #1C2A36 #1C2A36 #5F7180 #D3DEE6 #3B6E8F #C2573C #81B29A", "Figtree", "Figtree", 14, "split pill soft rounded fade none soft normal line normal", "bento cube stack 3", "3 classic"],
  ["sage-studio", "Sage Studio", "Light Nature Calm", "#EEF1EA #F8FAF5 #1F2A22 #1F2A22 #5E6B60 #D5DDD0 #4F7A5A #A9602F #E7C873", "Young Serif", "Karla", 18, "reverse float soft rounded rise dots soft normal dot normal", "bento cube stack 3t", "3 classic"],
  ["citrus", "Citrus", "Light Playful Warm", "#FFFBEA #FFFFFF #1E2A12 #1E2A12 #5C6650 #EEE6C2 #E06A00 #2E7D32 #FFC107", "Outfit", "Outfit", 24, "center pill elevated pill zoom waves solid tight dot normal", "bento cube stack 3t", "3 framed"],
  ["marble", "Marble", "Light Elegant Minimal Luxury", "#F6F4F1 #FFFFFF #22201D #22201D #6F6A63 #E2DED8 #8C7B6B #2C2A27 #C9B79C", "Cormorant Garamond", "Mulish", 2, "center float flat outline fade none none upper line narrow", "stack grid timeline -", "3 minimal"],
  ["sky-blue", "Sky Blue", "Light Tech Calm", "#F2F7FF #FFFFFF #0F1E3D #0F1E3D #55627A #D6E2F5 #2563EB #D95A06 #22C55E", "Plus Jakarta Sans", "Plus Jakarta Sans", 16, "split bar elevated rounded rise grid outline tight number normal", "bento cube stack n3t", "4 classic"],
  ["rose-quartz", "Rose Quartz", "Light Elegant Warm", "#FBF1F1 #FFFFFF #3A2329 #3A2329 #82646B #EED7DA #C0587A #5A7D9A #E8B4A0", "Playfair Display", "DM Sans", 22, "reverse pill soft pill blur dots soft italic dot normal", "bento cube stack 3t", "3 framed"],
  ["sand-dune", "Sand Dune", "Light Warm Nature", "#F3EADB #FBF6EE #2E2418 #2E2418 #6E5D48 #E1D3BC #B5651D #3E6259 #E9C46A", "Bricolage Grotesque", "Work Sans", 12, "stacked pill soft rounded slide waves solid normal number wide", "bento cube stack 3t", "3 classic"],
  ["lavender", "Lavender Mist", "Light Calm Playful", "#F4F1FB #FFFFFF #2A2140 #2A2140 #6E6587 #E1DAF0 #7C5CC4 #C2457B #7FC8C2", "Sora", "Nunito Sans", 26, "center float glass pill blur dots soft normal dot normal", "bento cube stack g3t", "3 overlay"],
  ["broadsheet", "Broadsheet", "Light Minimal Elegant Retro", "#F7F5EF #FFFFFF #151515 #151515 #5E5E5E #D9D6CC #151515 #A61B1B #C9A227", "Abril Fatface", "Lora", 0, "minimal bar outline sharp fade lines none normal line narrow", "stack grid timeline t", "3 minimal"],
  ["mint-fresh", "Mint Fresh", "Light Calm Playful", "#ECFBF4 #FFFFFF #0E2A22 #0E2A22 #4E6E64 #CDEDE0 #0E9F6E #6366F1 #F59E0B", "Lexend", "Figtree", 20, "split pill elevated rounded rise dots solid normal dot normal", "bento cube stack n3t", "3 classic"],
  ["retro-poster", "Retro Poster", "Light Retro Bold Warm", "#F2E6CE #FAF1DE #2B2118 #2B2118 #6E5E4A #D9C7A3 #D1495B #00798C #EDAE49", "Alfa Slab One", "Karla", 6, "stacked bar brutal sharp slide diagonal solid upper number normal", "bento cube stack 3t", "3 framed"],
  ["coral-reef", "Coral Reef", "Light Playful Warm", "#FFF4F0 #FFFFFF #2D1A17 #2D1A17 #7E625C #F2DAD2 #F0503F #1B998B #FFC857", "Poppins", "Poppins", 18, "split pill soft pill zoom waves solid normal dot normal", "bento cube stack 3t", "3 classic"],
  ["studio-grey", "Studio Grey", "Light Minimal Tech", "#ECECEC #F7F7F7 #1A1A1A #1A1A1A #5F5F5F #D2D2D2 #1A1A1A #E04400 #9E9E9E", "Space Grotesk", "Inter", 10, "minimal float outline outline fade grid outline tight slash wide", "bento grid stack t", "4 minimal"],
  ["bauhaus", "Bauhaus", "Light Bold Retro", "#F4EFE6 #FFFFFF #1A1A1A #1A1A1A #555049 #DCD3C3 #1F4E9E #D7263D #F4B400", "Josefin Sans", "Work Sans", 0, "split bar flat sharp rise grid solid upper number normal", "bento cube stack 3t", "3 framed"],
  ["matcha", "Matcha", "Light Nature Calm", "#F1F4E8 #FAFCF4 #25301E #25301E #65705A #DCE3C9 #5A7D2E #C0603A #E3C26B", "Fraunces", "Figtree", 24, "center pill soft rounded fade dots soft normal dot narrow", "bento cube stack 3t", "3 classic"],
  ["peach-cream", "Peach Cream", "Light Playful Warm", "#FFF3E8 #FFFFFF #3B241A #3B241A #82665A #F2DCCB #D9502A #6C63FF #FFC46B", "Bricolage Grotesque", "Plus Jakarta Sans", 28, "split float elevated pill zoom dots soft tight dot normal", "bento cube stack 3t", "3 framed"],
  ["ocean-breeze", "Ocean Breeze", "Light Calm Nature", "#EEF8FB #FFFFFF #0B2A36 #0B2A36 #4E6E7A #CFE6EE #0E7490 #D9503E #FACC15", "Outfit", "Karla", 18, "reverse bar soft rounded rise waves soft normal number normal", "bento cube stack n3t", "3 classic"],
  ["minimal-white", "Minimal White", "Light Minimal", "#FCFCFA #F4F4F1 #111111 #111111 #666660 #E4E4DE #111111 #666660 #C8C8C0", "Inter", "Inter", 8, "minimal float flat outline fade none none tight line narrow", "stack grid timeline -", "4 minimal"],
  ["porcelain", "Porcelain Blue", "Light Elegant Calm", "#F3F6FB #FFFFFF #14213D #14213D #5A6680 #D9E1EE #1D4ED8 #B91C1C #0EA5E9", "Libre Baskerville", "Source Serif 4", 6, "center bar outline outline fade lines none italic line narrow", "stack grid timeline t", "3 minimal"],
  ["candy", "Candy", "Light Playful Bold", "#FFF0F6 #FFFFFF #3A1030 #3A1030 #86607A #F6D3E4 #D81B60 #0097A7 #FFB300", "Righteous", "Quicksand", 30, "center pill elevated pill zoom dots solid normal dot normal", "bento cube stack 3t", "4 framed"],
  ["kraft", "Kraft Paper", "Light Warm Retro Nature", "#E9DCC7 #F4EBDD #2A2016 #2A2016 #6E5D48 #D2C0A2 #8A4B2A #3D5A40 #D9A441", "Alfa Slab One", "Karla", 4, "reverse bar outline sharp fade cross outline normal bracket normal", "bento cube timeline 3t", "3 framed"],
  // ---------------- motion: award-style interaction themes (cursor, intro, reveals, hover, scroll, texture)
  ["solare", "Solare", "Dark Elegant Warm Luxury Motion", "#0E0A06 #18110A #050302 #F4E9D8 #B8A68C #3A2C1E #FF9A2E #FFD27A #E2553B", "Instrument Serif", "Manrope", 4, "center float flat outline fade none soft italic number wide", "stack grid timeline g", "3 overlay", "blend split lines lift smooth grain"],
  ["solare-day", "Solare Day", "Light Elegant Warm Motion", "#F4ECDF #FBF6EE #1A120B #1A120B #6E5E4B #E0D3BF #D9601A #9A6F0B #7A3B1E", "Instrument Serif", "Manrope", 2, "minimal float flat outline fade none soft italic number wide", "stack grid timeline -", "3 minimal", "dot curtain lines lift smooth grain"],
  ["tech-lead", "Tech Lead", "Light Minimal Tech Motion", "#FAFAFA #FFFFFF #0A0A0A #0A0A0A #5F6368 #E6E6E6 #2563EB #16A34A #F59E0B", "Inter", "Inter", 14, "split float soft rounded rise none none tight plain normal", "bento grid timeline t", "4 classic", "spotlight none none lift progress none"],
  ["tech-lead-dark", "Tech Lead Dark", "Dark Minimal Tech Motion", "#09090B #131316 #000000 #FAFAFA #A1A1AA #27272A #60A5FA #34D399 #FBBF24", "Inter", "Inter", 14, "split float soft rounded rise none none tight plain normal", "bento grid timeline t", "4 classic", "spotlight none scramble lift progress none"],
  ["kinetic-noir", "Kinetic Noir", "Dark Bold Motion", "#0B0B0B #151515 #000000 #F5F5F0 #9A9A92 #2A2A2A #E8FF3A #FF4D2E #F5F5F0", "Anton", "Inter", 0, "minimal bar flat sharp slide none none upper number wide", "stack grid timeline t", "4 overlay", "blend counter letters magnetic skew grain"],
  ["editorial-motion", "Editorial Motion", "Light Elegant Minimal Motion", "#F3F0EA #FFFFFF #141414 #141414 #5E5A52 #D9D3C7 #141414 #B3261E #7D6E57", "Playfair Display", "Source Serif 4", 0, "center bar outline outline fade lines none italic line narrow", "stack grid timeline -", "3 minimal", "dot curtain lines lift smooth none"],
  ["decode", "Decode", "Dark Tech Retro Motion", "#050805 #0C120D #000000 #D6FFD9 #6FA176 #1C2E1F #39FF6A #FFB000 #4FD1FF", "Space Mono", "JetBrains Mono", 0, "minimal bar outline outline fade lines none normal slash narrow", "stack grid timeline nt", "3 minimal", "trail counter scramble tilt progress scanlines"],
  ["liquid-chrome", "Liquid Chrome", "Dark Tech Bold Motion", "#0A0C12 #121621 #05060A #EEF1F8 #9AA3B8 #262C3D #A3B8FF #FF7AD9 #7CFFE0", "Syne", "Inter", 22, "center float glass glow blur dots soft tight dot wide", "bento cube stack gn3t", "3 overlay", "spotlight split letters tilt smooth vignette"],
  ["gallery", "Gallery", "Light Minimal Luxury Motion", "#FFFFFF #F5F5F3 #111111 #111111 #707070 #E7E7E4 #111111 #9A8F80 #C9C2B6", "Cormorant Garamond", "Mulish", 0, "minimal float flat outline fade none none upper line wide", "stack grid timeline -", "3 minimal", "dot split lines lift smooth grain"],
  ["brutal-motion", "Brutal Motion", "Light Bold Playful Motion", "#F7F052 #FFFFFF #111111 #111111 #3A3A3A #111111 #E0204F #2D5BFF #111111", "Archivo Black", "DM Sans", 6, "split bar brutal brutal flip none solid upper bracket normal", "bento cube stack 3t", "3 framed", "blend counter letters magnetic skew none"],
  ["orbit-lab", "Orbit Lab", "Dark Tech Playful Motion", "#070B1A #0E1430 #03050E #EAF0FF #8E9BC4 #1F2A55 #6C8CFF #FF6B9A #3DF5C8", "Unbounded", "Manrope", 26, "split pill glass glow zoom grid solid normal dot normal", "bento cube stack gn3t", "4 overlay", "dot curtain letters magnetic progress none"],
  ["velvet-cinema", "Velvet Cinema", "Dark Luxury Elegant Motion", "#120607 #1D0B0D #070203 #F6E7D8 #BFA190 #3B1B1E #D7A24B #C21E36 #F6E7D8", "DM Serif Display", "Lora", 4, "center bar outline outline fade none soft upper line narrow", "stack grid timeline g", "3 minimal", "blend curtain lines lift smooth vignette"],
  ["studio-pop", "Studio Pop", "Light Playful Motion", "#FFF7EE #FFFFFF #23123A #23123A #6F5F86 #F0E2D2 #7B4DFF #E2552B #0E9E83", "Bricolage Grotesque", "Plus Jakarta Sans", 28, "center pill elevated pill zoom dots solid tight dot normal", "bento cube stack 3t", "3 framed", "trail split letters magnetic none none"],
  // ---------------- modern & classy (T-70…T-119): built on layout kit 2 (panel/editorial/framed/offset/poster heroes,
  // line/dock/side menus, gradient/inset/lined cards, new buttons, reveals, backgrounds, cursors, loaders and hovers)
  ["noir-atelier", "Noir Atelier", "Dark Elegant Luxury Classy", "#0D0D0F #17171B #050506 #F1EDE6 #A39D93 #2C2B30 #C8A97E #E8E2D6 #7D6A55", "Cormorant Garamond", "Manrope", 2, "editorial line lined underline mask none outline wide roman full none", "columns rows timeline -", "3 tall", "ring iris words shine smooth grain", "geometric"],
  ["onyx-glass", "Onyx Glass", "Dark Modern Tech", "#0A0B10 #12141C #04050A #EEF0F7 #9097AA #252836 #8B9CFF #5EEAD4 #F0ABFC", "Sora", "Inter", 20, "bento dock glass gradient blur mesh soft gradient pill wide default", "bento grid grid gn3", "3 float", "ring wipe scramble tilt smooth none", "celestial"],
  ["midnight-serif", "Midnight Serif", "Dark Elegant Classy", "#10131C #181C28 #0A0C12 #EDE9E1 #A3A6B4 #2B3040 #D9B26F #8FA8D8 #EDE9E1", "DM Serif Display", "Source Serif 4", 4, "frame line inset underline fade rings outline italic roman normal arch", "columns cube timeline g", "3 framed", "dot curtain lines lift smooth vignette", "geometric"],
  ["carbon-lab", "Carbon Lab", "Dark Modern Tech Minimal", "#0B0C0D #151718 #000000 #E8EAEC #8C9196 #2A2D30 #FF6B35 #E8EAEC #4CC9F0", "Space Grotesk", "IBM Plex Sans", 8, "index side outline soft skew checker none tight number wide tilt", "stack rows grid nt", "4 minimal", "dot counter letters magnetic progress none", "geometric"],
  ["velvet-night", "Velvet Night", "Dark Luxury Classy", "#160B14 #22121F #0B050A #F5E9EF #BFA2B3 #3D2436 #E7B4C8 #C9A86A #8E5C7E", "Playfair Display", "Lora", 10, "orbit float gradient gradient blur mesh outline italic pill narrow default", "columns cube stack g", "3 float", "spotlight split words shine smooth grain", "geometric"],
  ["moss-brass", "Moss & Brass", "Dark Nature Classy", "#0F1712 #17221B #08100B #ECEFE6 #9FAF9F #2A3A2F #C9A55C #7FB08A #E8DDC3", "Fraunces", "Karla", 12, "stackname bar lined underline drift topo outline italic line normal arch", "stack rows timeline gt", "3 polaroid", "none curtain lines lift smooth paper", "geometric"],
  ["aurora-glass", "Aurora Glass", "Dark Modern Playful", "#090B1A #12152B #04050F #EEF0FF #A0A6D0 #262B52 #7C9CFF #57F2C1 #FF8FD8", "Plus Jakarta Sans", "Plus Jakarta Sans", 24, "orbit dock glass gradient zoom mesh soft gradient dot wide blob", "bento grid grid gn3t", "4 overlay", "spotlight iris none tilt smooth none", "celestial"],
  ["ink-ember", "Ink & Ember", "Dark Warm Classy", "#120F0D #1C1814 #090706 #F3ECE4 #B3A698 #362E27 #E2643B #F3ECE4 #C9A27A", "Instrument Serif", "Instrument Sans", 0, "marquee line lined underline mask noise outline italic roman full none", "columns rows grid t", "3 tall", "blend wipe lines shine smooth grain", "geometric"],
  ["cobalt-studio", "Cobalt Studio", "Dark Modern Bold", "#071233 #0C1B47 #040A1F #EEF2FF #9DAAD6 #22356E #3D7BFF #FFC857 #79E2FF", "Unbounded", "Manrope", 16, "bento pill gradient gradient skew rings solid upper pill normal tilt", "bento cube grid gn3t", "3 framed", "ring counter letters magnetic skew none", "tech"],
  ["graphite-pro", "Graphite Pro", "Dark Minimal Modern", "#111214 #191A1D #0A0A0B #F2F2F3 #96989E #2A2B2F #E6E6E6 #FF4F3A #8E8E93", "Inter", "Inter", 10, "index line inset soft fade none none wide plain wide none", "columns rows grid t", "4 minimal", "dot none words lift progress none", "geometric"],
  ["bordeaux", "Bordeaux", "Dark Classy Luxury Warm", "#1A0A0E #261218 #0E0507 #F6E8E8 #C29FA3 #47232B #D4A373 #E8C1C5 #9D2B3C", "Cormorant Garamond", "Mulish", 6, "framed center outline outline drift none outline wide roman narrow arch", "stack cube timeline g", "3 framed", "ring iris lines shine smooth vignette", "geometric"],
  ["teal-dusk", "Teal Dusk", "Dark Calm Modern", "#0B1D21 #11292F #061215 #E6F2F1 #93B3B1 #22444A #3CCFB4 #F4A261 #E9C46A", "Outfit", "DM Sans", 22, "panel pill soft soft rise topo soft normal pill normal blob", "columns grid stack g3t", "3 float", "none curtain words lift smooth none", "ocean"],
  ["neon-mono", "Neon Mono", "Dark Tech Bold Modern", "#060606 #101010 #000000 #EDEDED #8A8A8A #222222 #D7FF3A #EDEDED #00E0FF", "Space Grotesk", "JetBrains Mono", 4, "marquee side outline sharp skew checker none upper slash full tilt", "stack rows grid nt", "4 minimal", "blend counter scramble magnetic skew scanlines", "cyber"],
  ["rose-noir", "Rose Noir", "Dark Elegant Playful", "#140C10 #1F1319 #0A0508 #F8ECF1 #C4A6B4 #3E2632 #FF7AA2 #FFC2D4 #B48CFF", "Syne", "Plus Jakarta Sans", 26, "split float gradient gradient blur mesh soft gradient dot normal blob", "bento cube stack gn3", "3 overlay", "spotlight split none tilt smooth grain", "celestial"],
  ["slate-editorial", "Slate Editorial", "Dark Classy Minimal", "#15181D #1D2128 #0D0F12 #E9EBEE #9CA2AD #2F343D #E8E1D3 #C66B3D #8EA8C3", "Libre Baskerville", "Source Serif 4", 2, "frame line lined underline fade lines outline normal roman narrow none", "columns rows timeline -", "3 minimal", "dot curtain lines lift smooth paper", "geometric"],
  ["solar-flare", "Solar Flare", "Dark Warm Bold Modern", "#140A04 #20110A #090401 #FFF0E3 #CFA98C #43261A #FF7A1A #FFD166 #FF3D6E", "Bricolage Grotesque", "Manrope", 18, "offset dock soft gradient zoom mesh soft tight number wide circle", "bento cube grid gn3t", "4 overlay", "trail iris letters magnetic smooth grain", "celestial"],
  ["black-tie", "Black Tie", "Dark Luxury Classy Minimal", "#0A0A0A #141414 #000000 #F4F1EA #A8A39A #262626 #F4F1EA #B89B5E #6B6B6B", "Playfair Display", "Mulish", 0, "center line lined underline mask none outline wide roman narrow arch", "columns rows timeline -", "3 tall", "ring iris lines shine smooth none", "geometric"],
  ["arctic-night", "Arctic Night", "Dark Tech Calm", "#0A1420 #10202F #050B12 #E8F3FF #93AECB #203A55 #66C7FF #A5F3C4 #FFD580", "Sora", "IBM Plex Sans", 14, "bento pill inset rounded rise rings outline normal pill normal circle", "bento grid timeline n3t", "4 float", "dot curtain words lift progress none", "ocean"],
  ["plum-gold", "Plum & Gold", "Dark Luxury Elegant", "#1A1024 #241632 #0F0918 #F3ECF8 #B6A5C7 #3E2C52 #D9B45A #B794F6 #F3ECF8", "DM Serif Display", "Lora", 14, "panel float gradient pill blur waves soft italic dot normal arch", "columns cube stack g3t", "3 polaroid", "spotlight wipe words shine smooth vignette", "luxury"],
  ["signal", "Signal", "Dark Tech Retro", "#050A07 #0A140E #000000 #D9FBE4 #7EA88D #183022 #2BFF88 #E9FF70 #5AD1FF", "Chakra Petch", "JetBrains Mono", 2, "index bar outline sharp skew noise none upper bracket wide frame", "stack rows grid nt", "4 minimal", "ring counter scramble tilt progress scanlines", "cyber"],
  ["roastery", "Roastery", "Dark Warm Calm Classy", "#1B130F #261B16 #110B08 #F4E8DC #BCA591 #45352B #D6965A #9CB380 #F2D3A8", "Young Serif", "Karla", 16, "framed bar soft soft drift topo outline normal line normal circle", "columns cube timeline gt", "3 polaroid", "none curtain words lift smooth paper", "geometric"],
  ["storm", "Storm", "Dark Modern Minimal Bold", "#0E1116 #161A21 #07090C #F0F3F7 #8F98A6 #262C36 #A3B1C6 #FF5D73 #F0F3F7", "Anton", "Inter", 0, "stackname float flat sharp mask none none upper number full none", "stack grid grid t", "4 overlay", "blend wipe letters magnetic skew grain", "cinema"],
  ["lagoon", "Lagoon", "Dark Nature Playful", "#071A1C #0C2629 #031012 #E3F7F5 #8DB9B5 #1B4446 #2FE0C8 #FF8A5B #F9E07F", "Lexend", "Nunito Sans", 28, "center dock soft pill zoom waves solid normal pill normal blob", "bento cube stack gn3t", "3 float", "trail iris words magnetic smooth none", "ocean"],
  ["indigo-hour", "Indigo Hour", "Dark Calm Elegant", "#0E0E24 #16163A #080816 #ECECFF #A4A4D2 #2C2C5E #9D8CFF #F7C8A0 #6FD6FF", "Fraunces", "Figtree", 18, "split line gradient underline blur rings soft italic roman normal arch", "columns grid stack g3", "3 tall", "ring curtain lines shine smooth vignette", "celestial"],
  ["copper", "Copper", "Dark Minimal Warm Modern", "#121110 #1B1A18 #0A0909 #EFEAE4 #9E978E #2D2A27 #C97B4A #EFEAE4 #7A8C8A", "Plus Jakarta Sans", "Manrope", 12, "offset side lined soft fade noise none tight pill wide frame", "columns rows grid t", "3 minimal", "dot split words lift progress grain", "build"],
  ["atelier-white", "Atelier White", "Light Classy Minimal Luxury", "#FBFAF7 #FFFFFF #1C1B19 #1C1B19 #6E6A63 #E8E4DC #1C1B19 #A08155 #C9BBA4", "Cormorant Garamond", "Mulish", 0, "marquee line lined underline mask none outline wide roman full arch", "columns rows timeline -", "3 tall", "ring iris lines shine smooth paper", "geometric"],
  ["linen", "Linen", "Light Calm Classy", "#F5F0E8 #FBF8F2 #2B2620 #2B2620 #6F665B #E3DACC #8A6A45 #5E7B6E #D9B48A", "Fraunces", "Work Sans", 14, "framed pill inset soft drift topo outline italic line normal frame", "columns cube timeline t", "3 polaroid", "dot curtain words lift smooth paper", "geometric"],
  ["swiss-modern", "Swiss Modern", "Light Minimal Bold Modern", "#FFFFFF #F4F4F4 #0A0A0A #0A0A0A #555555 #DDDDDD #0047FF #0A0A0A #FF3B30", "Inter", "Inter", 0, "stackname line flat sharp mask none none tight number full tilt", "stack rows grid t", "4 minimal", "none wipe letters magnetic progress none", "geometric"],
  ["blush-studio", "Blush Studio", "Light Playful Elegant", "#FFF5F3 #FFFFFF #3A2027 #3A2027 #8A6A71 #F3DCD8 #E0607E #6C7BD9 #F4B183", "Bricolage Grotesque", "Plus Jakarta Sans", 28, "bento dock gradient gradient zoom mesh soft gradient pill normal blob", "bento cube grid 3t", "3 float", "ring iris none tilt smooth none", "playful"],
  ["exhibit", "Exhibit", "Light Minimal Luxury Classy", "#F7F7F5 #FFFFFF #121212 #121212 #6B6B6B #E2E2DE #121212 #8C7B6B #BDB5A9", "Instrument Serif", "Instrument Sans", 0, "frame side lined underline fade none outline italic roman wide frame", "columns rows grid -", "4 tall", "dot wipe lines shine smooth grain", "geometric"],
  ["sage-stone", "Sage & Stone", "Light Nature Calm Modern", "#EFF2EC #F9FBF7 #1F2A23 #1F2A23 #5E6B62 #D6DED3 #4C7A5E #C27A4E #E3C77A", "Outfit", "Figtree", 22, "offset pill soft soft rise topo soft normal pill normal arch", "columns grid stack 3t", "3 float", "none curtain words lift smooth none", "nature"],
  ["cobalt-paper", "Cobalt Paper", "Light Bold Modern Retro", "#F2F0E9 #FBFAF5 #0B1F66 #0B1F66 #4A5680 #D7D3C5 #1638D6 #F05A28 #F6C343", "Archivo Black", "DM Sans", 4, "editorial bar outline sharp skew checker solid upper number wide default", "bento cube grid n3t", "3 framed", "blend counter letters magnetic skew halftone", "retro"],
  ["mist", "Mist", "Light Calm Modern", "#EEF2F7 #FFFFFF #1B2433 #1B2433 #5F6B7D #D7DFEA #5B7CFA #36C3B0 #F7A8B8", "Sora", "Inter", 24, "orbit dock glass gradient blur mesh soft gradient pill normal frame", "bento grid grid g3t", "4 float", "spotlight iris none tilt smooth none", "celestial"],
  ["champagne", "Champagne", "Light Luxury Classy Warm", "#F8F3EA #FFFDF8 #2A221A #2A221A #77695A #EADFCD #B08D57 #6B4E3D #D9C3A0", "Playfair Display", "Lora", 6, "center center outline outline drift none outline italic roman narrow frame", "columns cube timeline g", "3 framed", "ring curtain lines shine smooth paper", "geometric"],
  ["clay", "Clay", "Light Warm Modern", "#F3E7DD #FBF3EC #2B1D17 #2B1D17 #7A6357 #E2CDBE #C25B3F #2F6F73 #E8B04B", "Syne", "Manrope", 20, "panel line soft pill rise rings solid tight pill normal circle", "bento cube grid 3t", "3 polaroid", "trail wipe words magnetic progress none", "cafe"],
  ["monochrome", "Monochrome", "Light Minimal Classy", "#FAFAFA #FFFFFF #111111 #111111 #6A6A6A #E5E5E5 #111111 #6A6A6A #BDBDBD", "Libre Baskerville", "IBM Plex Sans", 2, "index line lined underline fade lines outline normal roman narrow arch", "columns rows timeline -", "3 minimal", "dot none lines lift progress none", "geometric"],
  ["citrus-grove", "Citrus Grove", "Light Playful Bold Modern", "#FFFBEE #FFFFFF #1F2A10 #1F2A10 #5C6650 #EFE8C8 #F06D06 #2F9E44 #FCC419", "Unbounded", "Plus Jakarta Sans", 26, "marquee dock gradient gradient zoom dots solid upper pill normal blob", "bento cube grid 3t", "4 float", "ring counter letters magnetic skew none", "playful"],
  ["harbour", "Harbour", "Light Calm Nature Classy", "#EEF5F7 #FFFFFF #0E2A36 #0E2A36 #4E6B76 #D2E3E9 #136F8A #C9573B #E9C46A", "DM Serif Display", "Karla", 10, "split bar inset underline drift waves outline italic line normal frame", "columns cube timeline t", "3 tall", "none curtain words shine smooth none", "geometric"],
  ["lilac", "Lilac", "Light Playful Calm", "#F6F2FF #FFFFFF #2A2142 #2A2142 #6F6688 #E3DBF5 #7B5CF0 #F07AA8 #5CC8C2", "Plus Jakarta Sans", "Quicksand", 26, "center pill gradient gradient blur mesh soft gradient dot normal circle", "bento grid stack g3t", "3 overlay", "spotlight split none tilt smooth none", "celestial"],
  ["kraft-studio", "Kraft Studio", "Light Warm Retro Classy", "#E9DFCF #F3ECE0 #2A2218 #2A2218 #6D5F4C #D4C5AC #9C4A2B #3F5B45 #D7A443", "Young Serif", "Karla", 4, "stackname bar lined underline skew noise outline normal roman wide frame", "stack rows timeline t", "3 polaroid", "dot wipe lines lift smooth paper", "geometric"],
  ["product", "Product", "Light Modern Tech Minimal", "#FFFFFF #F6F7F9 #0B0D12 #0B0D12 #5B6270 #E6E8EC #3B5BFF #12B886 #F59F00", "Plus Jakarta Sans", "Inter", 16, "bento dock soft soft rise grid none tight pill wide frame", "bento grid grid nt", "4 float", "dot none words lift progress none", "tech"],
  ["peony", "Peony", "Light Elegant Warm Classy", "#FCF1F0 #FFFFFF #3A1F24 #3A1F24 #85646A #F1D8D6 #B4475C #6E8B74 #E7B07C", "Cormorant Garamond", "DM Sans", 18, "orbit float inset outline mask waves outline italic roman normal arch", "columns cube stack t", "3 tall", "ring iris lines shine smooth paper", "geometric"],
  ["primary", "Primary", "Light Bold Retro Modern", "#F5F1E8 #FFFFFF #161616 #161616 #555555 #DCD4C4 #E63322 #1D4ED8 #F6B800", "Josefin Sans", "Work Sans", 0, "poster bar lined sharp skew checker solid upper number wide tilt", "stack rows grid 3t", "3 framed", "blend counter letters magnetic progress halftone", "retro"],
  ["dune", "Dune", "Light Warm Minimal Calm", "#F1E9DD #FAF5ED #2C241B #2C241B #6E6253 #E0D4C2 #A0673C #4F6D5E #D9B77E", "Outfit", "Mulish", 12, "frame pill inset soft drift topo none wide pill normal circle", "columns rows stack 3t", "3 minimal", "none curtain words lift smooth paper", "nature"],
  ["daybreak", "Daybreak", "Light Playful Modern", "#F3F7FF #FFFFFF #13213D #13213D #56627C #DDE6F7 #4F7CFF #FF7A59 #FFC94D", "Bricolage Grotesque", "Figtree", 24, "poster dock gradient gradient zoom mesh solid tight dot normal blob", "bento cube grid g3t", "3 float", "trail iris letters magnetic smooth none", "celestial"],
  ["folio", "Folio", "Light Classy Elegant Minimal", "#F6F1E7 #FFFDF8 #1A1712 #1A1712 #6B645A #E2DACB #1A1712 #9E2B25 #B89A62", "Playfair Display", "Source Serif 4", 0, "editorial line lined underline mask lines outline italic roman narrow circle", "columns rows timeline -", "3 tall", "dot wipe lines shine smooth paper", "geometric"],
  ["fresh-mint", "Fresh Mint", "Light Calm Modern", "#EEFAF5 #FFFFFF #0F2B23 #0F2B23 #4D6C62 #CFEDE2 #0FA37F #5B6CFF #FFB547", "Lexend", "Figtree", 20, "panel pill soft soft rise rings soft normal pill normal frame", "bento grid grid 3t", "4 float", "dot curtain words lift progress none", "nature"],
  ["consultant", "Consultant", "Light Minimal Modern Classy", "#F4F5F7 #FFFFFF #172033 #172033 #5A6476 #DDE1E8 #1E3A8A #B45309 #94A3B8", "DM Serif Display", "Inter", 8, "index line inset underline fade none outline normal number wide circle", "columns rows timeline t", "3 minimal", "ring none words lift progress none", "geometric"],
  ["coral-club", "Coral Club", "Light Warm Playful", "#FFF4EF #FFFFFF #2E1A14 #2E1A14 #7E6158 #F3DBD1 #F25C3B #1F8A8A #FFB703", "Sora", "Poppins", 24, "marquee dock soft gradient zoom waves solid tight pill normal circle", "bento cube grid g3t", "3 polaroid", "trail iris letters magnetic skew none", "playful"],
  ["pearl", "Pearl", "Light Luxury Elegant Classy", "#F7F6F3 #FFFFFF #23211E #23211E #6E6A64 #E5E2DC #23211E #A88B5A #D8CDBB", "Cormorant Garamond", "Manrope", 24, "framed float gradient pill blur mesh outline wide pill wide none", "columns cube stack g", "3 float", "spotlight split none shine smooth grain", "geometric"],
  ["frosted", "Frosted", "Light Modern Calm Motion", "#E9EEFB #FFFFFF #1B2140 #1B2140 #5B6488 #D5DCF3 #5B6CFF #FF6FB5 #3FD6C6", "Sora", "Inter", 24, "panel pill soft pill rise glass soft normal pill normal frame", "bento grid grid 3t", "4 float", "dot curtain words lift progress none", "tech"],
  ["glass-night", "Glass Night", "Dark Modern Tech Motion", "#0B0F1E #1A2040 #05070F #F2F4FF #A5ADCB #2A3260 #7C8CFF #FF6FB5 #34E0C8", "Sora", "Inter", 24, "center pill soft pill rise glass soft normal pill normal frame", "bento grid grid 3t", "3 float", "dot curtain words lift progress none", "tech"],
  // ---------------- Picaffectz topic packs
  ["pz-subscribe", "Subscribe", "YouTuber Picaffectz Light Modern", "#F9F5F5 #FFFFFF #341414 #2B1212 #725A5A #E1D6D6 #AD1F1F #298E5C #F0B642", "Bebas Neue", "Inter", 0, "split dock gradient gradient none none soft wide dot wide default", "bento cube stack g", "2 overlay", "trail split flip magnetic ring grain", "cyber", "morph", "classic"],
  ["pz-studio-stream", "Studio Stream", "YouTuber Picaffectz Dark Modern", "#1A170F #28251B #110F09 #F3F2ED #B1AEA0 #413D30 #F0D04C #B6E052 #68F392", "Unbounded", "DM Sans", 12, "editorial center glass glow blur none outline tight line narrow blob", "stack cube stack gn", "3 tall", "blend portal wave tilt smooth halftone", "playful", "orbit", "gallery"],
  ["pz-vlog-life", "Vlog Life", "YouTuber Picaffectz Light Modern", "#F1F8ED #FBFDF9 #203414 #1C2B12 #5F6D55 #D8DED3 #3D7915 #8F2C96 #F08D42", "Anton", "Inter", 6, "bento bar brutal brutal rise none solid upper pill full none", "columns cube timeline gn3", "4 framed", "spotlight split scramble spot ring scanlines", "studio", "follow", "solare"],
  ["pz-play-button", "Play Button", "YouTuber Picaffectz Light Modern", "#F6F9F5 #FFFFFF #183414 #162B12 #5D725A #D8E1D6 #268017 #758627 #42F09C", "Righteous", "DM Sans", 2, "split pill brutal gradient skew grid solid upper number wide arch", "bento grid timeline t", "auto polaroid", "glow portal letters shine smooth none", "cinema", "sparkle", "decode"],
  ["pz-creator-cut", "Creator Cut", "YouTuber Picaffectz Dark Modern", "#0F1A16 #1B2823 #09110E #EDF3F1 #A0B1AB #30413B #4CF0B7 #5284E0 #7D68F3", "Bricolage Grotesque", "Inter", 4, "editorial dock elevated glow zoom grid none wide slash narrow frame", "stack grid grid x", "2 classic", "none columns scramble shine skew scanlines", "playful", "follow", "tech-lead"],
  ["pz-gamer-rig", "Gamer Rig", "YouTuber Picaffectz Light Modern", "#F5F8F9 #FFFFFF #142534 #12202B #5A6772 #D6DCE1 #1F6DAD #965C2C #42F073", "Bebas Neue", "DM Sans", 16, "bento center gradient brutal none grid soft tight dot full circle", "columns grid grid 3", "3 minimal", "none portal wave tilt smooth halftone", "playful", "orbit", "studio-pop"],
  ["pz-thumbnail", "Thumbnail", "YouTuber Picaffectz Light Modern", "#EDF0F8 #F9FAFD #141D34 #121A2B #5A6172 #D3D6DE #1F49AD #96412C #9B68F3", "Unbounded", "Inter", 10, "split float gradient gradient flip dots soft tight bracket wide tilt", "bento rows stack g3", "4 float", "glow columns none tilt skew grain", "cinema", "morph", "editorial-motion"],
  ["pz-channel-one", "Channel One", "YouTuber Picaffectz Dark Modern", "#140F1A #211B28 #0D0911 #F0EDF3 #A8A0B1 #383041 #A65AF2 #E052E0 #F36868", "Anton", "DM Sans", 18, "editorial pill glass glow fade dots outline upper roman narrow circle", "stack rows stack g", "auto overlay", "glow portal none shine smooth aurora", "cinema", "sparkle", "editorial-motion"],
  ["pz-reel-rush", "Reel Rush", "YouTuber Picaffectz Light Modern", "#F9F5F8 #FFFFFF #34142A #2B1223 #725A6B #E1D6DD #AD1F83 #298E69 #8371F4", "Righteous", "Inter", 8, "bento dock brutal brutal skew dots solid wide number full tilt", "columns rows timeline n3", "2 tall", "blend columns scramble shine skew scanlines", "playful", "follow", "decode"],
  ["pz-livestream", "Livestream", "YouTuber Picaffectz Light Modern", "#F8EDF2 #FDF9FB #341422 #2B121D #725A65 #DED3D8 #AD1F5F #8A2C96 #F06842", "Bricolage Grotesque", "DM Sans", 20, "split line brutal gradient blur lines solid wide pill wide default", "bento cube timeline t3", "3 framed", "spotlight counter letters magnetic progress none", "studio", "sparkle", "solare"],
  ["pz-tech-tuber", "Tech Tuber", "YouTuber Picaffectz Dark Modern", "#1A130F #281F1B #110C09 #F3EFED #B1A6A0 #413630 #F0854C #AEE052 #7DF368", "Bebas Neue", "Inter", 14, "editorial float elevated glow rise lines none tight plain narrow blob", "stack cube grid gt", "4 polaroid", "spotlight split scramble spot ring none", "studio", "follow", "velvet-cinema"],
  ["pz-glow-feed", "Glow Feed", "Influencer Picaffectz Dark Modern", "#1A0F16 #281B23 #11090E #F3EDF1 #B1A0AB #41303B #F04CBA #E05269 #DC68F3", "Syne", "DM Sans", 4, "bento pill gradient gradient flip lines soft normal bracket full none", "columns cube grid x", "auto classic", "trail portal words tilt dots grain", "playful", "halo", "tech-lead"],
  ["pz-insta-muse", "Insta Muse", "Influencer Picaffectz Light Modern", "#F8EEED #FDFAF9 #341814 #2B1612 #725D5A #DED5D3 #AD321F #2C6496 #F09342", "Outfit", "Manrope", 16, "split side gradient rounded zoom diagonal soft tight dot wide arch", "bento grid stack t", "2 minimal", "glow curtain flip shine ring halftone", "luxury", "orbit", "studio-pop"],
  ["pz-collab-club", "Collab Club", "Influencer Picaffectz Light Modern", "#F9F9F5 #FFFFFF #343214 #2B2912 #6D6B55 #E1E0D6 #797315 #96482C #42F0C7", "Abril Fatface", "Plus Jakarta Sans", 10, "editorial line glass pill none diagonal outline italic line narrow frame", "stack grid stack nt", "3 float", "blend portal lines magnetic dots vignette", "studio", "morph", "editorial-motion"],
  ["pz-brand-deck", "Brand Deck", "Influencer Picaffectz Dark Modern", "#181A0F #25281B #0F1109 #F2F3ED #AEB1A0 #3D4130 #D2F04C #52E06C #F3C768", "Poppins", "DM Sans", 18, "bento float soft gradient blur diagonal solid normal pill full arch", "columns grid timeline n", "4 overlay", "none curtain wave lift ring aurora", "celestial", "sparkle", "editorial-motion"],
  ["pz-lifestyle-lens", "Lifestyle Lens", "Influencer Picaffectz Light Modern", "#F6F9F5 #FFFFFF #143414 #132B12 #5A725A #D6E1D6 #188017 #942C96 #42F079", "Fraunces", "Manrope", 8, "minimal bar soft rounded fade waves solid tight number wide frame", "bento rows timeline n3", "auto tall", "glow iris lines lift smooth vignette", "luxury", "morph", "decode"],
  ["pz-trend-setter", "Trend Setter", "Influencer Picaffectz Light Modern", "#EDF8F6 #F9FDFC #14342D #122B26 #556D67 #D3DEDC #157964 #962C78 #C271F4", "Syne", "Plus Jakarta Sans", 20, "poster side inset pill skew waves none italic slash narrow circle", "stack rows grid g", "2 framed", "blend fade wave tilt reveal none", "studio", "sparkle", "classic"],
  ["pz-social-spark", "Social Spark", "Influencer Picaffectz Dark Modern", "#0F191A #1B2728 #091011 #EDF3F3 #A0B0B1 #304041 #4CEBF0 #5294E0 #68F3B2", "Outfit", "DM Sans", 14, "frame line gradient gradient zoom waves soft normal dot full tilt", "columns rows grid gn", "3 polaroid", "blend portal lines magnetic dots none", "studio", "morph", "gallery"],
  ["pz-aesthetic", "Aesthetic", "Influencer Picaffectz Light Modern", "#F5F6F9 #FFFFFF #141934 #12162B #5A5E72 #D6D8E1 #1F36AD #768627 #7F68F3", "Abril Fatface", "Manrope", 0, "minimal center gradient rounded rise cross soft tight bracket wide default", "bento cube stack gn3", "4 classic", "ring curtain none lift ring aurora", "celestial", "sparkle", "tech-lead"],
  ["pz-creator-kit", "Creator Kit", "Influencer Picaffectz Light Modern", "#F4EDF8 #FCF9FD #281434 #22122B #695A72 #DAD3DE #791FAD #2C2F96 #F09342", "Poppins", "Plus Jakarta Sans", 12, "poster bar glass pill flip cross outline italic roman narrow blob", "stack cube stack t", "auto minimal", "blend curtain words magnetic ring grain", "studio", "halo", "studio-pop"],
  ["pz-fluence", "Fluence", "Influencer Picaffectz Dark Modern", "#180F1A #261B28 #100911 #F2EDF3 #AFA0B1 #3F3041 #DD4CF0 #E05262 #9D68F3", "Fraunces", "DM Sans", 6, "frame side soft gradient fade cross solid normal number full none", "columns cube timeline x", "2 float", "blend fade wave tilt reveal aurora", "studio", "sparkle", "kinetic-noir"],
  ["pz-story-frame", "Story Frame", "Influencer Picaffectz Light Modern", "#F9F5F7 #FFFFFF #34141E #2B121A #725A62 #E1D6D9 #AD1F4C #298E6E #F04542", "Syne", "Manrope", 2, "minimal dock soft rounded none mesh solid tight pill wide blob", "bento grid timeline 3", "3 overlay", "ring iris words shine smooth grain", "celestial", "halo", "editorial-motion"],
  ["pz-runway", "Runway", "Model Picaffectz Light Modern", "#F8EDF0 #FDF9FB #34141E #2B121B #725A62 #DED3D7 #AD1F4E #278686 #D3F042", "Playfair Display", "Instrument Sans", 8, "poster center inset outline blur mesh none italic plain narrow none", "stack grid grid g3", "4 polaroid", "ring split lines lift smooth grain", "geometric", "breathe", "decode"],
  ["pz-portfolio-noir", "Portfolio Noir", "Model Picaffectz Light Modern", "#F9F7F5 #FFFFFF #342314 #2B1E12 #72655A #E1DBD6 #A75E1D #962C41 #F042BC", "Cormorant Garamond", "DM Sans", 20, "frame bar outline outline rise mesh soft upper bracket full arch", "columns grid grid g", "auto tall", "none wipe wipe spot reveal vignette", "luxury", "float", "classic"],
  ["pz-catwalk", "Catwalk", "Model Picaffectz Dark Modern", "#171A0F #24281B #0F1109 #F1F3ED #ACB1A0 #3C4130 #C5F04C #52E078 #71F368", "Instrument Serif", "Inter", 14, "minimal pill outline sharp skew glass soft normal dot wide frame", "bento rows stack n3", "2 polaroid", "blend split letters shine progress none", "studio", "halo", "gallery"],
  ["pz-lookbook", "Lookbook", "Model Picaffectz Light Modern", "#F7F9F5 #FFFFFF #233414 #1E2B12 #66725A #DBE1D6 #467915 #632C96 #42EDF0", "DM Serif Display", "Instrument Sans", 0, "poster dock flat sharp zoom glass outline italic line narrow circle", "stack rows stack t3", "3 tall", "dot wipe lines zoom smooth frame", "cinema", "shine", "solare"],
  ["pz-muse-studio", "Muse Studio", "Model Picaffectz Light Modern", "#EDF8F0 #F9FDFA #14341E #122B1A #556D5D #D3DED7 #178038 #832C96 #D6F042", "Syne", "DM Sans", 12, "frame center lined sharp none glass solid upper pill full tilt", "columns rows timeline gt", "4 polaroid", "ring split wipe lift reveal grain", "geometric", "breathe", "studio-pop"],
  ["pz-editorial-model", "Editorial Model", "Model Picaffectz Dark Modern", "#0F181A #1B2628 #091011 #EDF2F3 #A0AFB1 #303F41 #4CDDF0 #5288E0 #6886F3", "Playfair Display", "Inter", 6, "minimal float lined underline flip rings solid normal number wide default", "bento cube timeline x", "auto tall", "spotlight wipe letters spot progress vignette", "luxury", "float", "kinetic-noir"],
  ["pz-headshot", "Headshot", "Model Picaffectz Light Modern", "#F5F8F9 #FFFFFF #142834 #12222B #5A6972 #D6DDE1 #1D75A7 #96762C #D942F0", "Cormorant Garamond", "Instrument Sans", 2, "poster pill inset underline fade rings none italic slash narrow tilt", "stack cube grid t", "2 polaroid", "blend split lines shine smooth paper", "studio", "halo", "editorial-motion"],
  ["pz-vogue-light", "Vogue Light", "Model Picaffectz Light Modern", "#EEEDF8 #FAF9FD #191434 #16122B #5E5A72 #D5D3DE #361FAD #2C6196 #42F0F0", "Instrument Serif", "DM Sans", 4, "frame dock outline underline skew rings soft upper dot full default", "columns cube grid nt", "3 tall", "dot wipe none zoom reveal frame", "cinema", "shine", "decode"],
  ["pz-agency-card", "Agency Card", "Model Picaffectz Dark Modern", "#190F1A #271B28 #100911 #F3EDF3 #B0A0B1 #403041 #EB4CF0 #E05256 #F3689B", "DM Serif Display", "Inter", 16, "framed line outline outline blur topo soft normal bracket wide blob", "bento grid stack n", "4 polaroid", "ring split letters lift progress grain", "geometric", "breathe", "classic"],
  ["pz-silhouette", "Silhouette", "Model Picaffectz Light Modern", "#F9F5F8 #FFFFFF #34142D #2B1226 #725A6D #E1D6DE #AD1F8E #2C9643 #F0BF42", "Syne", "Instrument Sans", 10, "orbit float flat outline rise topo outline italic roman narrow none", "stack grid stack n3", "auto tall", "spotlight wipe lines spot smooth none", "luxury", "float", "gallery"],
  ["pz-polaroid-muse", "Polaroid Muse", "Model Picaffectz Dark Modern", "#1A0F0F #281B1B #110909 #F3EDED #B1A0A0 #413030 #F04E4C #52E09B #DE68F3", "Playfair Display", "DM Sans", 18, "reverse pill lined outline flip topo solid upper number full arch", "columns grid timeline g", "2 polaroid", "none split wipe shine reveal paper", "studio", "halo", "solare"],
  ["pz-athlete-pro", "Athlete Pro", "Sports Picaffectz Light Modern", "#F9F6F5 #FFFFFF #341914 #2B1612 #725E5A #E1D8D6 #AD361F #962C61 #F09942", "Anton", "Work Sans", 12, "framed side brutal glow zoom checker solid wide pill wide frame", "bento rows timeline gn", "3 minimal", "dot columns lines offset progress grid", "build", "sway", "studio-pop"],
  ["pz-trackside", "Trackside", "Sports Picaffectz Dark Modern", "#1A190F #28271B #111009 #F3F3ED #B1B0A0 #414030 #F0EB4C #56E052 #68F3D7", "Oswald", "IBM Plex Sans", 6, "orbit line outline glow none checker none upper plain narrow circle", "stack rows grid gn3", "4 float", "glow wipe letters lift skew halftone", "geometric", "follow", "tech-lead"],
  ["pz-pitch-perfect", "Pitch Perfect", "Sports Picaffectz Light Modern", "#F6F9F5 #FFFFFF #1B3414 #182B12 #5F725A #D8E1D6 #2F8017 #7D2C96 #C1F042", "Bebas Neue", "Inter", 2, "reverse float elevated glow blur checker soft tight bracket full frame", "columns rows grid t", "auto overlay", "cross columns scramble magnetic dots grain", "retro", "morph", "studio-pop"],
  ["pz-court-vision", "Court Vision", "Sports Picaffectz Light Modern", "#EDF8ED #F9FDF9 #143414 #122B13 #5A725A #D3DED3 #178018 #632C96 #42F07F", "Archivo Black", "Work Sans", 4, "framed bar elevated brutal fade noise soft wide dot wide circle", "bento cube stack x", "2 tall", "square wipe lines tilt progress scanlines", "cyber", "ripple", "decode"],
  ["pz-gym-rat", "Gym Rat", "Sports Picaffectz Dark Modern", "#0F1A18 #1B2825 #09110F #EDF3F2 #A0B1AE #30413D #4CF0D2 #52B3E0 #C268F3", "Chakra Petch", "IBM Plex Sans", 16, "orbit side flat brutal skew noise outline upper line narrow tilt", "stack cube stack 3", "3 framed", "dot columns letters offset skew grid", "build", "sway", "classic"],
  ["pz-champion", "Champion", "Sports Picaffectz Light Modern", "#F5F7F9 #FFFFFF #142034 #121C2B #5A6372 #D6DAE1 #1F55AD #868227 #42DBF0", "Anton", "Inter", 10, "reverse line brutal brutal zoom noise solid tight pill full default", "columns cube timeline g3", "4 polaroid", "glow wipe scramble lift dots none", "geometric", "follow", "gallery"],
  ["pz-marathon", "Marathon", "Sports Picaffectz Light Modern", "#EDEEF8 #F9FAFD #141834 #12162B #5A5D72 #D3D5DE #1F32AD #2C8196 #8468F3", "Oswald", "Work Sans", 18, "framed center brutal sharp rise none solid wide number wide blob", "bento grid timeline g", "auto classic", "cross columns lines magnetic progress grain", "retro", "morph", "solare"],
  ["pz-fight-night", "Fight Night", "Sports Picaffectz Dark Modern", "#160F1A #231B28 #0E0911 #F1EDF3 #ABA0B1 #3B3041 #BA4CF0 #E05281 #F3AD68", "Bebas Neue", "IBM Plex Sans", 8, "orbit bar outline sharp flip none none upper slash narrow none", "stack grid grid n3", "2 minimal", "square wipe none tilt skew scanlines", "cyber", "ripple", "velvet-cinema"],
  ["pz-team-captain", "Team Captain", "Sports Picaffectz Light Modern", "#F9F5F7 #FFFFFF #341425 #2B121F #725A67 #E1D6DC #AD1F6B #298E58 #EA42F0", "Archivo Black", "Inter", 20, "reverse side elevated sharp fade none soft tight dot full arch", "columns grid grid t3", "3 float", "none columns scramble offset dots grid", "build", "sway", "tech-lead"],
  ["pz-scoreboard", "Scoreboard", "Sports Picaffectz Dark Modern", "#1A0F12 #281B1E #11090B #F3EDEE #B1A0A5 #413034 #F04C7A #52E071 #F36F68", "Chakra Petch", "Work Sans", 14, "framed dock elevated glow none grid soft wide bracket wide none", "bento rows stack gt", "4 overlay", "glow wipe lines lift progress halftone", "geometric", "follow", "studio-pop"],
  ["pz-podium", "Podium", "Sports Picaffectz Light Modern", "#F8F2ED #FDFBF9 #342414 #2B1F12 #72665A #DED9D3 #9A5D1B #7D7E25 #42F07F", "Anton", "IBM Plex Sans", 0, "orbit center flat glow blur grid outline upper roman narrow arch", "stack rows stack x", "auto tall", "cross columns letters magnetic skew grain", "retro", "morph", "solare"],
  ["pz-faculty", "Faculty", "Education Picaffectz Dark Modern", "#0F151A #1B2228 #090D11 #EDF0F3 #A0AAB1 #303A41 #4CACF0 #8D52E0 #68F38B", "Fraunces", "Nunito Sans", 16, "reverse bar soft pill rise grid solid tight number full frame", "columns rows timeline t", "2 framed", "ring counter wave zoom reveal vignette", "celestial", "halo", "editorial-motion"],
  ["pz-scholar-cv", "Scholar CV", "Education Picaffectz Light Modern", "#F6F5F9 #FFFFFF #1B1434 #18122B #5F5A72 #D8D6E1 #3E1FAD #728627 #DB42F0", "Libre Baskerville", "Mulish", 10, "marquee pill soft rounded skew dots solid tight pill wide circle", "bento cube timeline nt", "3 polaroid", "glow iris wipe lift smooth none", "nature", "breathe", "gallery"],
  ["pz-lecturer", "Lecturer", "Education Picaffectz Light Modern", "#F8EDF8 #FDF9FD #341433 #2B122A #725A72 #DED3DE #AD1FAB #558627 #F09C42", "Lexend", "Lora", 18, "stackname dock inset rounded zoom dots none italic plain narrow tilt", "stack cube grid n", "4 classic", "cross counter words tilt reveal paper", "playful", "float", "solare"],
  ["pz-research-lab", "Research Lab", "Education Picaffectz Dark Modern", "#1A0F17 #281B24 #11090F #F3EDF1 #B1A0AC #41303C #F04CC5 #E05273 #7668F3", "Young Serif", "Nunito Sans", 8, "panel center elevated rounded none dots soft normal bracket full default", "columns cube grid n3", "auto minimal", "dot iris lines shine smooth grain", "studio", "sparkle", "velvet-cinema"],
  ["pz-tutor-profile", "Tutor Profile", "Education Picaffectz Light Modern", "#F9F6F5 #FFFFFF #341614 #2B1412 #725B5A #E1D7D6 #AD281F #2C6C96 #F0C142", "Figtree", "Mulish", 20, "marquee float elevated soft flip lines soft normal dot wide blob", "bento grid stack g", "2 float", "ring counter wave zoom reveal vignette", "geometric", "halo", "tech-lead"],
  ["pz-mentor", "Mentor", "Education Picaffectz Light Modern", "#F8F6ED #FDFDF9 #342F14 #2B2812 #6D6955 #DEDDD3 #796C15 #96412C #42F082", "Fraunces", "Lora", 14, "stackname pill outline soft fade lines outline tight line narrow default", "stack grid stack gn", "3 overlay", "glow iris wipe lift smooth none", "celestial", "breathe", "studio-pop"],
  ["pz-campus-portfolio", "Campus Portfolio", "Education Picaffectz Dark Modern", "#181A0F #26281B #101109 #F2F3ED #AFB1A0 #3F4130 #DDF04C #52E062 #F3686F", "Libre Baskerville", "Nunito Sans", 0, "panel dock soft soft skew lines solid italic pill full blob", "columns grid timeline gn3", "4 tall", "none counter words tilt reveal paper", "nature", "float", "kinetic-noir"],
  ["pz-syllabus", "Syllabus", "Education Picaffectz Light Modern", "#F6F9F5 #FFFFFF #163414 #142B12 #5C725A #D7E1D6 #1F8017 #8D2C96 #42F0A7", "Lexend", "Mulish", 12, "marquee line soft pill blur diagonal solid italic number wide none", "bento rows timeline t", "auto framed", "dot iris none shine smooth grain", "playful", "sparkle", "editorial-motion"],
  ["pz-thesis", "Thesis", "Education Picaffectz Dark Modern", "#0F1A17 #1B2824 #09110E #EDF3F1 #A0B1AC #30413C #4CF0C2 #E052C1 #8668F3", "Young Serif", "Lora", 6, "stackname float inset pill rise diagonal none normal slash narrow arch", "stack rows grid x", "2 polaroid", "ring counter wave zoom reveal none", "studio", "halo", "decode"],
  ["pz-coach-teach", "Coach Teach", "Education Picaffectz Light Modern", "#EDF8F8 #F9FDFD #143433 #122B2A #556D6C #D3DEDE #157976 #2C6496 #65F042", "Figtree", "Nunito Sans", 2, "panel pill elevated pill flip diagonal soft tight dot full frame", "columns rows grid 3", "3 classic", "glow iris wipe lift smooth none", "geometric", "breathe", "classic"],
  ["pz-academic-ink", "Academic Ink", "Education Picaffectz Light Modern", "#F5F6F9 #FFFFFF #141B34 #12182B #5A5F72 #D6D8E1 #1F40AD #7D8627 #9E5FF2", "Fraunces", "Mulish", 4, "marquee side elevated rounded zoom waves soft tight bracket wide circle", "bento cube stack g3", "4 minimal", "cross counter words tilt reveal paper", "celestial", "float", "studio-pop"],
  ["pz-bulk-trader", "Bulk Trader", "Trading Picaffectz Light Modern", "#F5F7F9 #FFFFFF #142134 #121D2B #5A6472 #D6DAE1 #1F5AAD #966A2C #F042A7", "Oswald", "IBM Plex Sans", 20, "stackname line outline sharp none waves outline normal roman narrow tilt", "stack cube stack g", "4 classic", "cross columns lines zoom progress grain", "build", "shine", "classic"],
  ["pz-wholesale-hub", "Wholesale Hub", "Trading Picaffectz Light Modern", "#F1EDF8 #FBF9FD #201434 #1C122B #635A72 #D7D3DE #551FAD #867B27 #6878F3", "Sora", "Work Sans", 14, "panel float flat sharp blur waves solid upper number full circle", "columns cube timeline n3", "auto framed", "dot fade scramble offset skew none", "tech", "orbit", "classic"],
  ["pz-export-house", "Export House", "Trading Picaffectz Dark Modern", "#1A0F18 #281B25 #11090F #F3EDF2 #B1A0AE #41303D #F04CD2 #E0527F #F368AB", "Archivo Black", "Inter", 0, "marquee bar flat rounded fade cross solid upper pill wide tilt", "bento grid timeline t3", "2 minimal", "square columns letters lift dots scanlines", "ocean", "float", "classic"],
  ["pz-commodity-co", "Commodity Co", "Trading Picaffectz Light Modern", "#F9F5F8 #FFFFFF #341426 #2B1220 #725A68 #E1D6DC #AD1F70 #298E77 #C1F042", "Space Grotesk", "IBM Plex Sans", 12, "stackname side elevated rounded skew cross none tight plain narrow default", "stack grid grid gt", "3 classic", "ring fade lines spot progress grid", "geometric", "sway", "classic"],
  ["pz-merchant-row", "Merchant Row", "Trading Picaffectz Light Modern", "#F8EFED #FDFAF9 #341B14 #2B1812 #725F5A #DED6D3 #AD401F #962C5A #F04271", "Work Sans", "Work Sans", 6, "panel line lined rounded zoom cross soft normal bracket full blob", "columns grid grid x", "4 framed", "none columns scramble zoom skew none", "build", "shine", "classic"],
  ["pz-import-lane", "Import Lane", "Trading Picaffectz Dark Modern", "#191A0F #27281B #101109 #F3F3ED #B0B1A0 #404130 #EBF04C #52E056 #C0F368", "Oswald", "Inter", 2, "index center lined outline rise mesh soft normal dot wide none", "bento rows stack t", "auto minimal", "dot fade letters offset dots none", "tech", "orbit", "classic"],
  ["pz-distributor", "Distributor", "Trading Picaffectz Light Modern", "#F8F9F5 #FFFFFF #2B3414 #242B12 #666D55 #DEE1D6 #5D7915 #4A2C96 #42DBF0", "Sora", "IBM Plex Sans", 4, "center bar outline outline flip mesh outline upper line narrow arch", "stack rows stack nt", "2 classic", "square columns lines lift progress scanlines", "ocean", "float", "classic"],
  ["pz-stockroom", "Stockroom", "Trading Picaffectz Dark Modern", "#0F1A10 #1B281C #09110A #EDF3ED #A0B1A1 #304131 #4CF059 #A552E0 #A2F368", "Archivo Black", "Work Sans", 16, "offset side flat outline fade mesh solid tight pill full frame", "columns rows timeline n", "3 framed", "ring fade none spot skew grid", "geometric", "sway", "classic"],
  ["pz-trade-desk", "Trade Desk", "Trading Picaffectz Light Modern", "#EDF8F7 #F9FDFD #143430 #122B28 #556D6A #D3DEDD #15796E #2C6D96 #42CAF0", "Space Grotesk", "Inter", 10, "index dock flat sharp none glass solid tight number wide arch", "bento cube timeline n3", "4 minimal", "cross columns letters zoom dots grain", "build", "shine", "classic"],
  ["pz-cargo-mart", "Cargo Mart", "Trading Picaffectz Light Modern", "#F5F9F9 #FFFFFF #142F34 #12282B #5A6F72 #D6DFE1 #187886 #965D2C #EA42F0", "Work Sans", "IBM Plex Sans", 18, "center center elevated sharp blur glass none normal slash narrow frame", "stack cube grid g", "auto classic", "dot fade lines offset progress none", "tech", "orbit", "classic"],
  ["pz-supply-chain", "Supply Chain", "Trading Picaffectz Dark Modern", "#0F101A #1B1B28 #090911 #EDEDF3 #A0A1B1 #303141 #6871F3 #52BAE0 #68B7F3", "Oswald", "Work Sans", 8, "offset bar lined sharp rise glass soft upper dot full circle", "columns cube grid gn", "2 framed", "square columns scramble lift skew scanlines", "ocean", "float", "classic"],
  ["pz-dealers-den", "Dealers Den", "Trading Picaffectz Light Modern", "#F8F5F9 #FFFFFF #2B1434 #24122B #6C5A72 #DED6E1 #871FAD #962C48 #F042E4", "Sora", "Inter", 20, "index pill lined rounded skew rings soft upper bracket wide tilt", "bento grid stack gn3", "3 minimal", "ring fade letters spot dots none", "geometric", "sway", "classic"],
  ["pz-bazaar-trade", "Bazaar Trade", "Trading Picaffectz Light Modern", "#F8EDF8 #FDF9FD #331434 #2A122B #725A72 #DED3DE #AB1FAD #2B8E29 #F0D042", "Archivo Black", "IBM Plex Sans", 14, "center dock outline rounded zoom rings outline tight roman narrow default", "stack grid stack t", "4 classic", "none counter letters spot dots scanlines", "tech", "float", "classic"],
  ["pz-mandi-direct", "Mandi Direct", "Trading Picaffectz Dark Modern", "#1A0F12 #281B1D #11090B #F3EDEE #B1A0A3 #413033 #F04C6F #52E07A #F368CB", "Space Grotesk", "Work Sans", 0, "offset center flat rounded none rings solid normal number full blob", "columns grid timeline x", "auto framed", "none fade scramble offset skew none", "tech", "orbit", "classic"],
  ["pz-shopfront", "Shopfront", "Products Picaffectz Light Modern", "#F0EDF8 #FBF9FD #1E1434 #1B122B #625A72 #D7D3DE #4E1FAD #8E7D29 #F042F0", "Outfit", "Inter", 6, "index float soft glow flip topo solid tight pill wide none", "bento rows timeline 3", "2 float", "glow iris lines lift smooth halftone", "studio", "morph", "classic"],
  ["pz-gadget-store", "Gadget Store", "Products Picaffectz Dark Modern", "#1A0F18 #281B26 #110910 #F3EDF2 #B1A0AF #41303E #F04CDB #E05286 #F3C068", "Poppins", "Figtree", 2, "center pill gradient pill fade topo none normal plain narrow blob", "stack rows grid g3", "3 overlay", "trail fade words zoom reveal grain", "geometric", "float", "classic"],
  ["pz-fashion-rack", "Fashion Rack", "Products Picaffectz Light Modern", "#F9F5F6 #FFFFFF #341416 #2B1214 #725A5B #E1D6D7 #AD1F28 #2C7A96 #C742F0", "Plus Jakarta Sans", "DM Sans", 4, "offset dock glass rounded skew topo soft wide bracket full none", "columns rows grid g", "4 tall", "dot iris flip tilt smooth aurora", "playful", "follow", "classic"],
  ["pz-daily-deals", "Daily Deals", "Products Picaffectz Light Modern", "#F8EFED #FDFAF9 #341A14 #2B1712 #725E5A #DED5D3 #AD391F #962C5F #F0D642", "Rubik", "Inter", 16, "index line glass glow blur checker soft wide dot wide arch", "bento cube stack n3", "auto framed", "ring fade wave magnetic reveal none", "tech", "sparkle", "classic"],
  ["pz-boutique-one", "Boutique One", "Products Picaffectz Dark Modern", "#1A190F #28281B #111009 #F3F3ED #B1B1A0 #414030 #F0EE4C #54E052 #68F3AB", "Lexend", "Figtree", 10, "center float elevated pill rise checker outline tight line narrow frame", "stack cube stack t3", "2 polaroid", "glow iris none lift smooth none", "studio", "morph", "classic"],
  ["pz-cart-rush", "Cart Rush", "Products Picaffectz Light Modern", "#F6F9F5 #FFFFFF #1B3414 #182B12 #5F725A #D8E1D6 #2D8017 #7F2C96 #F0AD42", "Outfit", "DM Sans", 18, "offset pill soft rounded flip checker solid normal pill full circle", "columns cube timeline gt", "3 classic", "dot portal wave lift ring none", "playful", "sparkle", "classic"],
  ["pz-fresh-arrivals", "Fresh Arrivals", "Products Picaffectz Dark Modern", "#0F1A10 #1B281B #091109 #EDF3ED #A0B1A0 #304130 #4CF051 #9E52E0 #68F3C9", "Poppins", "Inter", 8, "split side soft glow zoom noise solid normal number wide tilt", "bento grid timeline x", "4 minimal", "ring wipe lines zoom progress halftone", "tech", "morph", "classic"],
  ["pz-electro-mart", "Electro Mart", "Products Picaffectz Light Modern", "#EDF8F6 #F9FDFC #14342E #122B27 #556D69 #D3DEDD #157969 #2C7396 #A37BF4", "Plus Jakarta Sans", "Figtree", 20, "editorial line gradient pill none noise none wide slash narrow default", "stack grid grid t", "auto float", "none portal words tilt ring grain", "studio", "float", "classic"],
  ["pz-sneaker-drop", "Sneaker Drop", "Products Picaffectz Light Modern", "#F5F7F9 #FFFFFF #141F34 #121B2B #5A6372 #D6DAE1 #1F53AD #868327 #42F093", "Rubik", "DM Sans", 14, "bento float glass rounded blur noise soft tight dot full tilt", "columns grid grid nt", "2 overlay", "none iris lines lift smooth halftone", "studio", "morph", "classic"],
  ["pz-beauty-aisle", "Beauty Aisle", "Products Picaffectz Dark Modern", "#0F101A #1B1C28 #090A11 #EDEDF3 #A0A2B1 #303241 #6878F3 #52C1E0 #B468F3", "Lexend", "Inter", 0, "split bar glass glow fade none soft tight bracket wide default", "bento rows stack n", "3 tall", "ring iris words magnetic smooth none", "tech", "float", "classic"],
  ["pz-home-goods", "Home Goods", "Products Picaffectz Light Modern", "#F8F5F9 #FFFFFF #2A1434 #23122B #6A5A72 #DDD6E1 #801FAD #962C4D #F06242", "Outfit", "Figtree", 12, "editorial side elevated pill skew none outline normal roman narrow blob", "stack rows stack n3", "4 framed", "ring wipe lines zoom progress none", "tech", "morph", "classic"],
  ["pz-kids-corner", "Kids Corner", "Products Picaffectz Light Modern", "#F8EDF2 #FDF9FB #341424 #2B121F #725A66 #DED3D9 #AD1F68 #298E5A #9468F3", "Poppins", "DM Sans", 6, "bento line soft rounded zoom none solid wide number full none", "columns rows timeline g", "auto polaroid", "glow portal words tilt ring grain", "studio", "float", "classic"],
  ["pz-gift-shop", "Gift Shop", "Products Picaffectz Dark Modern", "#1A0F12 #281B1E #11090B #F3EDEE #B1A0A4 #413034 #F04C78 #52E073 #F3A068", "Plus Jakarta Sans", "Inter", 2, "split center soft glow rise grid solid wide pill wide arch", "bento cube timeline gn", "2 classic", "trail wipe flip magnetic progress aurora", "geometric", "follow", "classic"],
  ["pz-flash-sale", "Flash Sale", "Products Picaffectz Light Modern", "#F9F7F5 #FFFFFF #342514 #2B1F12 #72675A #E1DCD6 #9A5F1B #838627 #42F048", "Rubik", "Figtree", 4, "editorial bar gradient pill flip grid none tight plain narrow frame", "stack cube grid gn3", "3 minimal", "ring iris none magnetic smooth grain", "tech", "float", "classic"],
  ["pz-handmade-studio", "Handmade Studio", "Craft Picaffectz Dark Modern", "#1A140F #28201B #110C09 #F3EFED #B1A7A0 #413730 #F0904C #E0D452 #F36874", "Caveat", "Lora", 10, "bento side outline rounded fade grid soft italic bracket full circle", "columns cube grid t", "4 minimal", "dot curtain lines tilt progress grain", "nature", "halo", "classic"],
  ["pz-clay-and-kiln", "Clay and Kiln", "Craft Picaffectz Light Modern", "#F8F9F5 #FFFFFF #2D3414 #262B12 #676D55 #DEE1D6 #647915 #662C96 #90F042", "Young Serif", "Karla", 18, "split dock outline outline none dots outline italic dot wide frame", "bento grid stack x", "auto framed", "ring wipe none zoom smooth vignette", "retro", "breathe", "classic"],
  ["pz-woven", "Woven", "Craft Picaffectz Light Modern", "#EDF8ED #F9FDF9 #143414 #122B13 #5A725A #D3DED3 #178018 #658627 #7B8DF4", "Fraunces", "Mulish", 8, "editorial center soft soft blur dots outline tight line narrow circle", "stack grid stack 3", "2 polaroid", "glow curtain wipe lift progress halftone", "cafe", "float", "classic"],
  ["pz-pottery-row", "Pottery Row", "Craft Picaffectz Dark Modern", "#0F1A12 #1B281E #09110B #EDF3EE #A0B1A4 #304134 #4CF078 #52BAE0 #88F368", "Abril Fatface", "Lora", 20, "bento bar inset rounded rise dots outline normal pill full tilt", "columns grid timeline g3", "3 float", "none wipe words shine smooth paper", "studio", "sway", "classic"],
  ["pz-artisan-market", "Artisan Market", "Craft Picaffectz Light Modern", "#F5F9F9 #FFFFFF #143234 #12292B #5A7172 #D6E0E1 #177980 #96332C #42AAF0", "Playfair Display", "Karla", 14, "split pill inset outline skew lines solid normal number wide default", "bento rows timeline g", "4 minimal", "dot curtain lines tilt progress none", "nature", "halo", "classic"],
  ["pz-leatherworks", "Leatherworks", "Craft Picaffectz Dark Modern", "#0F111A #1B1C28 #090A11 #EDEDF3 #A0A2B1 #303241 #6174F2 #E08652 #F36892", "Caveat", "Mulish", 0, "editorial dock lined soft zoom lines solid italic slash narrow blob", "stack rows grid n3", "auto framed", "ring wipe wave zoom smooth vignette", "retro", "breathe", "classic"],
  ["pz-candle-craft", "Candle Craft", "Craft Picaffectz Light Modern", "#EEEDF8 #FAF9FD #171434 #15122B #5D5A72 #D4D3DE #2F1FAD #6D2C96 #4285F0", "Young Serif", "Lora", 12, "bento center outline rounded none lines solid tight dot full none", "columns rows grid t3", "2 polaroid", "blend fade lines zoom reveal grain", "studio", "halo", "classic"],
  ["pz-wood-and-whittle", "Wood and Whittle", "Craft Picaffectz Light Modern", "#F9F5F9 #FFFFFF #311434 #29122B #705A72 #E0D6E1 #A11FAD #2C9646 #F042C4", "Fraunces", "Karla", 6, "minimal float outline outline flip diagonal soft tight bracket wide arch", "bento cube stack gt", "3 float", "blend wipe words shine smooth paper", "studio", "sway", "classic"],
  ["pz-jewel-bench", "Jewel Bench", "Craft Picaffectz Dark Modern", "#1A0F12 #281B1E #11090B #F3EDEE #B1A0A5 #413034 #F04C7A #E052D9 #A6F368", "Abril Fatface", "Mulish", 2, "poster pill soft soft fade diagonal soft normal roman narrow none", "stack cube stack x", "4 minimal", "ring fade wipe shine reveal halftone", "retro", "float", "classic"],
  ["pz-paper-and-ink", "Paper and Ink", "Craft Picaffectz Light Modern", "#F9F5F6 #FFFFFF #341415 #2B1213 #725A5B #E1D6D6 #AD1F23 #868327 #F0429F", "Playfair Display", "Lora", 4, "frame dock inset rounded skew diagonal soft italic number full arch", "columns cube timeline t", "auto framed", "glow iris words tilt dots paper", "cafe", "sway", "classic"],
  ["pz-batik-house", "Batik House", "Craft Picaffectz Light Modern", "#F8F5ED #FDFCF9 #342C14 #2B2512 #6D6755 #DEDCD3 #806717 #2C4496 #DEF042", "Caveat", "Karla", 16, "minimal line inset outline blur waves outline italic pill wide frame", "bento grid timeline nt", "2 polaroid", "blend fade lines zoom reveal none", "studio", "halo", "classic"],
  ["pz-macrame-hall", "Macrame Hall", "Craft Picaffectz Dark Modern", "#141A0F #20281B #0C1109 #EFF3ED #A7B1A0 #374130 #93F04C #5B52E0 #68BBF3", "Young Serif", "Mulish", 10, "poster float lined soft rise waves outline tight plain narrow circle", "stack grid grid n", "3 float", "blend wipe words shine smooth none", "studio", "sway", "classic"],
  ["pz-craft-fair", "Craft Fair", "Craft Picaffectz Light Modern", "#F6F9F5 #FFFFFF #1A3414 #172B12 #5E725A #D8E1D6 #2A8017 #2C964D #B9F042", "Fraunces", "Lora", 18, "frame pill outline rounded flip waves outline normal bracket full tilt", "columns grid grid n3", "4 minimal", "none curtain none tilt progress grain", "nature", "halo", "classic"],
  ["pz-loom-room", "Loom Room", "Craft Picaffectz Light Modern", "#EDF8F4 #F9FDFC #143427 #122B21 #556D64 #D3DEDA #157953 #962C31 #42F0E7", "Abril Fatface", "Karla", 8, "minimal side outline outline zoom cross solid normal dot wide default", "bento rows stack g", "auto framed", "blend curtain wave shine progress vignette", "studio", "breathe", "classic"],
  ["pz-grandmas-pantry", "Grandmas Pantry", "Homemade Picaffectz Light Modern", "#F9F8F5 #FFFFFF #342614 #2B2112 #72685A #E1DCD6 #9A651B #2C3496 #42F051", "Young Serif", "Karla", 14, "poster line inset rounded none cross outline italic line narrow blob", "stack rows stack gn", "2 float", "trail curtain flip lift progress none", "retro", "sparkle", "classic"],
  ["pz-home-kitchen", "Home Kitchen", "Homemade Picaffectz Light Modern", "#F4F8ED #FCFDF9 #273414 #212B12 #646D55 #DADED3 #537915 #96782C #F06842", "Caveat", "Nunito Sans", 0, "frame float soft rounded blur cross outline tight pill full default", "columns rows timeline gn3", "3 overlay", "glow wipe words tilt dots paper", "playful", "float", "classic"],
  ["pz-pickle-jar", "Pickle Jar", "Homemade Picaffectz Dark Modern", "#0F1A11 #1B281D #09110A #EDF3EE #A0B1A3 #304133 #4CF06A #52C6E0 #68F3DE", "Fraunces", "Quicksand", 12, "minimal bar soft soft fade mesh soft tight number wide blob", "bento cube timeline t", "4 tall", "dot curtain wave shine progress grain", "cafe", "sway", "classic"],
  ["pz-cake-corner", "Cake Corner", "Homemade Picaffectz Light Modern", "#F5F9F7 #FFFFFF #143422 #122B1D #5A7264 #D6E1DB #178044 #962C68 #848CF5", "Righteous", "Karla", 6, "poster side flat soft skew mesh soft normal slash narrow none", "stack cube grid x", "auto framed", "ring wipe lines zoom dots vignette", "nature", "breathe", "classic"],
  ["pz-mithai-ghar", "Mithai Ghar", "Homemade Picaffectz Dark Modern", "#0F171A #1B2528 #090F11 #EDF1F3 #A0ADB1 #303D41 #4CCAF0 #E05278 #68F371", "Quicksand", "Nunito Sans", 2, "frame line outline soft zoom mesh soft italic dot full arch", "columns cube grid 3", "2 polaroid", "glow fade wave zoom reveal grain", "playful", "sway", "classic"],
  ["pz-masala-box", "Masala Box", "Homemade Picaffectz Light Modern", "#EDEDF8 #F9F9FD #151434 #13122B #5B5A72 #D3D3DE #231FAD #642C96 #BC42F0", "Young Serif", "Quicksand", 4, "minimal center outline pill rise glass solid italic bracket wide frame", "bento grid stack g3", "3 classic", "dot iris lines lift smooth vignette", "cafe", "breathe", "classic"],
  ["pz-jam-jar", "Jam Jar", "Homemade Picaffectz Light Modern", "#F7F5F9 #FFFFFF #1D1434 #19122B #615A72 #D9D6E1 #471FAD #508E29 #F04268", "Caveat", "Karla", 16, "poster bar inset pill flip glass solid tight roman narrow circle", "stack grid stack g", "4 minimal", "none fade flip tilt reveal none", "nature", "sparkle", "classic"],
  ["pz-bake-at-home", "Bake at Home", "Homemade Picaffectz Dark Modern", "#1A0F19 #281B27 #110910 #F3EDF2 #B1A0B0 #41303F #F04CE3 #8D52E0 #6874F3", "Fraunces", "Nunito Sans", 10, "frame side soft pill fade glass solid normal number full tilt", "columns grid timeline n3", "auto float", "none wipe lines zoom dots vignette", "nature", "breathe", "classic"],
  ["pz-tiffin-treats", "Tiffin Treats", "Homemade Picaffectz Light Modern", "#F9F5F6 #FFFFFF #341417 #2B1215 #725A5D #E1D6D7 #AD1F2F #8E8329 #F0A242", "Righteous", "Quicksand", 18, "framed dock soft rounded none rings outline normal pill wide circle", "bento rows timeline t3", "2 overlay", "glow fade none zoom reveal grain", "playful", "sway", "classic"],
  ["pz-sweet-home", "Sweet Home", "Homemade Picaffectz Light Modern", "#F8EEED #FDFAF9 #341814 #2B1612 #725D5A #DED5D3 #AD321F #2C8896 #82F042", "Quicksand", "Karla", 8, "orbit center flat rounded blur rings outline italic plain narrow tilt", "stack rows grid gt", "3 tall", "glow wipe none tilt dots paper", "playful", "float", "classic"],
  ["pz-achaar-co", "Achaar Co", "Homemade Picaffectz Dark Modern", "#1A190F #28271B #111009 #F3F2ED #B1B0A0 #413F30 #F0E54C #52A3E0 #F36888", "Young Serif", "Nunito Sans", 20, "reverse bar outline rounded rise rings outline tight bracket full default", "columns rows grid x", "4 framed", "ring fade flip tilt reveal none", "nature", "sparkle", "classic"],
  ["pz-farm-fresh", "Farm Fresh", "Homemade Picaffectz Light Modern", "#F6F9F5 #FFFFFF #1C3414 #192B12 #60725A #D9E1D6 #338017 #2C9644 #42F088", "Caveat", "Quicksand", 14, "framed pill outline soft skew topo soft tight dot wide blob", "bento cube stack t", "auto polaroid", "ring wipe lines zoom dots none", "nature", "breathe", "classic"],
  ["pz-cookie-jar", "Cookie Jar", "Homemade Picaffectz Light Modern", "#EDF8ED #F9FDF9 #143414 #132B12 #5A725A #D3DED3 #188017 #962C74 #429CF0", "Fraunces", "Karla", 0, "orbit dock inset soft zoom topo soft normal line narrow none", "stack cube stack nt", "2 classic", "dot wipe flip shine dots none", "cafe", "sparkle", "classic"],
  ["pz-ghar-ka-khana", "Ghar Ka Khana", "Homemade Picaffectz Dark Modern", "#0F1A17 #1B2825 #09110F #EDF3F1 #A0B1AD #30413D #4CF0CD #52E062 #9DF368", "Righteous", "Nunito Sans", 12, "reverse center soft soft none topo soft italic pill full arch", "columns cube timeline n", "3 minimal", "ring curtain words zoom progress paper", "nature", "float", "classic"],
  // ---------------- page styles: Neumorphism and Spatial UI, each with its own whole-page layout (assets/layouts.js) on a
  // portfolio and its own page style (assets/looks.js) on a shop.
  ["neumorphism", "Neumorphism", "Light Minimal Calm Modern Motion Neumorphism", "#E4E8EE #E4E8EE #2A3242 #2B3242 #687083 #D2D7DF #4F5FE8 #1E9E8F #FF8A65", "Poppins", "Nunito Sans", 24, "split pill soft pill rise none none normal dot normal default", "bento grid timeline -", "3 float", "none fade none lift none none", "geometric", "", ""],
  ["neumorphism-dark", "Neumorphism Dark", "Dark Minimal Calm Modern Motion Neumorphism", "#272C35 #272C35 #15181E #E7EAF0 #A2A9B7 #353B47 #8C9BFF #3DD6B8 #FFB86B", "Poppins", "Nunito Sans", 24, "split pill soft pill rise none none normal dot normal default", "bento grid timeline -", "3 float", "none fade none lift none none", "geometric", "", "neumorphism"],
  ["spatial-ui", "Spatial UI", "Dark Tech Modern Motion Spatial-UI", "#090D1A #1C2337 #04060C #F3F5FB #AAB2C8 #2A3352 #7C8CFF #5BE1FF #FF7AD9", "Plus Jakarta Sans", "Inter", 28, "center float glass pill blur none soft tight dot wide default", "bento grid timeline -", "3 float", "spotlight fade words tilt reveal none", "tech", "", ""],
  ["spatial-ui-light", "Spatial UI Light", "Light Tech Modern Motion Spatial-UI", "#EDF0F7 #FFFFFF #141A2E #131A2C #59627A #D8DDEA #4F5BFF #0096B4 #E0407F", "Plus Jakarta Sans", "Inter", 28, "center float glass pill blur none soft tight dot wide default", "bento grid timeline -", "3 float", "spotlight fade words tilt reveal none", "tech", "", "spatial-ui"],
];


/** Duplicates remade as the immersive layouts (assets/layouts.js, kx-*): the same ids (so theme codes and sites keep
 *  working), each with its own name, palette and type chosen for its layout. */
const REMAKE: Record<string, [string, string, string, string, string, string]> = {
  // id: name | tags | colours | display | body | layout
  "lavender": ["Lilac Index", "Light Minimal Modern", "#ECE8F5 #F8F6FC #1D1730 #1D1730 #635C78 #D5CFE3 #5636D6 #D8476F #E0A21B", "Instrument Serif", "Inter", "kx-index"],
  "drafting-paper": ["Blueline Index", "Light Tech Minimal", "#E8ECEF #F5F7F8 #10161B #10161B #5B6670 #CBD3D9 #0050FF #FF5A1F #00A88E", "Space Grotesk", "IBM Plex Sans", "kx-index"],
  "studio-grey": ["Concrete Index", "Light Minimal Bold", "#D9D8D3 #E6E5E1 #1A1A18 #1A1A18 #5E5D58 #BDBCB6 #1A1A18 #8A3B12 #3D5AFE", "Archivo Black", "Work Sans", "kx-index"],
  "champagne": ["Night Index", "Dark Elegant Minimal", "#14161D #1D202A #0B0C10 #ECE7DD #9A968C #2C2F3A #C8A2FF #7DD3C0 #F2C26B", "Fraunces", "Manrope", "kx-index"],
  "glacier": ["Glacier Zoom", "Dark Calm Nature", "#0B1418 #13222A #060C0F #EAF3F5 #8FA9B2 #22363F #7FD8E8 #F4B860 #C7E8F0", "Anton", "Inter", "kx-zoom"],
  "harbour": ["Harbour Zoom", "Light Bold Modern", "#F1F4F6 #FFFFFF #0C2233 #0C2233 #556A79 #D3DCE2 #0A6CC2 #E8553A #F3C53F", "Bebas Neue", "DM Sans", "kx-zoom"],
  "sunset": ["Dusk Zoom", "Dark Bold Warm", "#1A0F14 #26161D #0E080B #FBEDE6 #C69C93 #3E242C #FF8A5B #FFC46B #B67BFF", "Syne", "Outfit", "kx-zoom"],
  "marble": ["Atelier Zoom", "Light Elegant Classy", "#EFEDEA #FAF9F7 #23201C #23201C #6E6860 #D9D4CD #3B5BDB #B5523B #2F7D62", "Playfair Display", "Lora", "kx-zoom"],
  "glass-night": ["Orbit Ring", "Dark Tech Bold", "#080A14 #121628 #04050B #EEF0FF #9DA3C7 #252B48 #6C8CFF #FF6FB5 #49E3C8", "Unbounded", "Inter", "kx-ring"],
  "orbit-lab": ["Carousel Lab", "Dark Playful Bold", "#101010 #1B1B1B #070707 #F4F4F4 #A3A3A3 #2E2E2E #FFD23F #3BCEAC #EE4266", "Sora", "Figtree", "kx-ring"],
  "arctic-night": ["Aurora Ring", "Dark Calm Nature", "#071816 #0E2623 #030D0C #E6F6F1 #8BB0A6 #1C3B36 #5CF2C2 #A98BFF #FFD66B", "Bricolage Grotesque", "Manrope", "kx-ring"],
  "lagoon": ["Paper Ring", "Light Playful Modern", "#F4F1FA #FFFFFF #241B3A #241B3A #6D6386 #DCD5EA #FF4F79 #3E7BFA #FFB627", "Outfit", "Plus Jakarta Sans", "kx-ring"],
  "tech-lead-dark": ["Shell Green", "Dark Tech Retro", "#0C100D #141A15 #070A08 #D9F2DC #7E9A83 #22302A #4EF07A #FFB454 #7FC8FF", "Space Grotesk", "JetBrains Mono", "kx-cli"],
  "carbon-lab": ["Shell Amber", "Dark Tech Retro", "#120E08 #1C160D #0A0704 #F4E7CF #A8957A #3A2E1E #FFB000 #FF6B6B #9BE7FF", "Chakra Petch", "Space Mono", "kx-cli"],
  "slate-mint": ["Shell Ocean", "Dark Tech Calm", "#0D1321 #151D30 #070B14 #E3EAF7 #8A97B3 #263252 #64B5FF #F78FB3 #A3F7BF", "IBM Plex Sans", "JetBrains Mono", "kx-cli"],
  "mint-fresh": ["Shell Light", "Light Tech Minimal", "#F4F6F3 #FFFFFF #1B2420 #1B2420 #5C6A63 #D6DDD8 #0B8A5A #D14B2E #3B6FD8", "Space Grotesk", "IBM Plex Sans", "kx-cli"],
  "rose-noir": ["Velvet Spotlight", "Dark Luxury Elegant", "#0A0709 #150F13 #050304 #F6EDF1 #B39AA6 #2E2229 #E8A3C0 #F5D28A #9F86FF", "DM Serif Display", "Manrope", "kx-spot"],
  "black-tie": ["Stage Spotlight", "Dark Elegant Classy", "#0A0A0C #141418 #050506 #F2F0EA #9E9B93 #2A2A30 #F2F0EA #E4B363 #7AA6FF", "Cormorant Garamond", "Inter", "kx-spot"],
  "indigo-hour": ["Neon Spotlight", "Dark Bold Tech", "#07061A #110F2B #03020D #EEEBFF #A09BCF #26224F #9D7BFF #FF5DA2 #4DEAD0", "Unbounded", "Plus Jakarta Sans", "kx-spot"],
  "bordeaux": ["Gallery Spotlight", "Dark Classy Warm", "#120A0C #1D1214 #090506 #F3E9E4 #B59C94 #3A2629 #E3C08D #8FB9A8 #C76B98", "Young Serif", "Lora", "kx-spot"],
  "emerald-lux": ["Emerald Cut", "Dark Elegant Bold", "#08140F #0F2018 #040A07 #EAF4EE #8FAA9A #1F3A2E #3DDC97 #F5C26B #E07A9F", "Bebas Neue", "Inter", "kx-slices"],
  "sage-studio": ["Film Cut", "Dark Bold", "#111111 #1A1A1A #000000 #F5F5F0 #A5A59E #2D2D2A #FFD60A #5AC8FA #F5F5F0", "Anton", "Work Sans", "kx-slices"],
  "terracotta": ["Coast Cut", "Light Calm Nature", "#EEF3F4 #FFFFFF #0E2A33 #0E2A33 #4F6B74 #D1DEE1 #0B7A8F #F26B5B #F2C14E", "Oswald", "Karla", "kx-slices"],
  "brutal-motion": ["Poster Cut", "Light Bold Playful", "#F2F2F2 #FFFFFF #111111 #111111 #555555 #D0D0D0 #3A2BFF #FF3D7F #FFD400", "Archivo Black", "Inter", "kx-slices"],
  "pastel-pop": ["Bento Pastel", "Light Playful Modern", "#F3F1FB #FFFFFF #2A2440 #2A2440 #6B6585 #E1DCF0 #7C5CFF #FF8FB1 #FFD166", "Outfit", "Plus Jakarta Sans", "kx-bento"],
  "sky-blue": ["Bento Sky", "Light Modern Tech", "#EAF2FB #FFFFFF #0E2240 #0E2240 #546781 #D2DFEE #1F6FEB #00B386 #FF8A3D", "Plus Jakarta Sans", "Inter", "kx-bento"],
  "coral-reef": ["Bento Night", "Dark Modern Tech", "#0E0F13 #17191F #08090B #EDEEF2 #9A9DAA #262934 #FF7849 #6EE7B7 #A78BFA", "Sora", "Inter", "kx-bento"],
  "sage-stone": ["Bento Stone", "Light Calm Nature", "#E7E9E2 #F4F5F0 #1F241C #1F241C #5F6758 #CDD2C5 #3E6B48 #C2563A #3D6FB5", "Figtree", "Manrope", "kx-bento"],
};
function axis(s: string, n: number): string[] {
  const p = s.trim().split(/\s+/);
  if (p.length < n) throw new Error("Bad theme row: " + s);
  return p;
}

const BASE_THEMES: Theme[] = ROWS.map((r0) => {
  const R = REMAKE[r0[0]], r: Row = R ? [r0[0], R[0], R[1] + " Immersive Motion", R[2], R[3], R[4], r0[6], r0[7], r0[8], r0[9], "none none none none none " + (R[5] === "kx-spot" || R[5] === "kx-slices" ? "grain" : "none"), r0[11], r0[12], R[5]] : r0;
  const [id, name, tags, cols, display, body, radius, style, pf, st, fxs, motif, herofx, kitPick] = r;
  const c = axis(cols, 9);
  const s = axis(style, 10);
  const [about, skills, work, fx] = axis(pf, 4);
  const [grid, product] = axis(st, 2);
  const f = axis(fxs || "none none none none none none", 6);
  const lum = (h: string) => {
    const n = parseInt(h.slice(1), 16);
    const v = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  };
  return {
    id, name, tags: tags.split(" ").map((x) => (x === "Spatial-UI" ? "Spatial UI" : x)), dark: lum(c[0]) < 0.2,
    colors: { bg: c[0], surface: c[1], deep: c[2], text: c[3], soft: c[4], line: c[5], c1: c[6], c2: c[7], c3: c[8] },
    display, body, radius: +radius,
    style: { layout: s[0], heroArt: s[10] || "default", nav: s[1], cards: s[2], buttons: s[3], motionStyle: s[4], pattern: s[5], ornament: s[6], heading: s[7], shead: s[8], width: s[9] },
    portfolio: { about, skills, work, glow: fx.includes("g"), network: fx.includes("n"), three: fx.includes("3"), ticker: fx.includes("t") },
    store: { grid, product },
    motif: motif || Motifs.themes[id] || "tech",
    kit: Layouts.has(id) ? id : kitPick && Layouts.has(kitPick) ? kitPick : "classic",
    ...(id.startsWith("neumorphism") ? { look: "neu" } : id.startsWith("spatial-ui") ? { look: "spatial" } : {}),
    fx: { cursor: f[0], loader: f[1], textfx: f[2], hoverfx: f[3], scrollfx: f[4], overlay: f[5] },
    ...(herofx ? { herofx } : {}),
  };
});

/** True when a theme turns on any interaction effect. */
export const hasFx = (t: Theme) => FX_KEYS.some((k) => t.fx[k] !== "none");

export const THEME_TAGS = [EFFORTLESS_TAG, "Immersive", "Neumorphism", "Spatial UI", "Signature", "Modern", "Classy", "Dark", "Light", "Bold", "Minimal", "Elegant", "Playful", "Tech", "Calm", "Warm", "Nature", "Retro", "Luxury", "Motion", "YouTuber", "Influencer", "Model", "Sports", "Education", "Trading", "Products", "Craft", "Homemade", "Picaffectz", "Indian", "Festive", ANIM_TAG];

/** Signature themes: a whole new portfolio layout, not just a restyle. */
const VELOCITY: Theme = {
  id: "velocity", name: "Velocity", tags: ["Signature", "Dark", "Bold"], dark: true, signature: true,
  blurb: "Full-screen name, portrait and signature, a moments strip, on/off cards, career rows, partners and a giant footer. Its own preloader, menu, cursor and scroll effects.",
  colors: { bg: "#1D2117", surface: "#272C1F", deep: "#13160F", text: "#F2F2EA", soft: "#ABAF9D", line: "#3A402F", c1: "#D4F53C", c2: "#EDEDE3", c3: "#8FA33A" },
  display: "Anton", body: "Inter", radius: 18,
  style: { layout: "velocity", nav: "bar", cards: "soft", buttons: "pill", motionStyle: "rise", pattern: "none", ornament: "none", heading: "upper", shead: "number", width: "wide" },
  portfolio: { about: "bento", skills: "grid", work: "timeline", glow: false, network: false, three: true, ticker: true },
  store: { grid: "3", product: "overlay" },
  motif: "geometric", kit: "classic",
  fx: { cursor: "none", loader: "none", textfx: "none", hoverfx: "none", scrollfx: "none", overlay: "none" },
};

/** Indian-made looks (themes/indian.ts), each on a different classic theme's structure: a maker (art styles) or a home kitchen
 *  of festive sweets and gifts (festive sets), so the preview's person, shop and photos fit the name on the card. */
const INDIAN_THEMES: Theme[] = (() => {
  const pool = BASE_THEMES.filter((t) => !t.look && t.kit === "classic" && t.style.layout !== "velocity" && t.style.layout !== "marquee");
  return INDIAN_LOOKS.map((s, i) => indianTheme(spreadPick(pool, i), s, (s.festive ? "fest-" : "in-") + s.key, s.name, [s.festive ? "Homemade" : "Craft"]));
})();

/** The 50 page layouts built from parts (assets/layouts.js, pl-*) spread over the themes still on the classic page, so no
 *  two themes next to each other open on the same page (every fifth keeps the classic page). Layouts that need the owner's own video are left out. */
const spreadPages = (list: Theme[]): Theme[] => {
  const pls = (Layouts.plList || []).map(([id]) => id).filter((id) => { const p = Layouts.pl && Layouts.pl(id); return p && p.attrs.hero !== "media" && p.attrs.bg !== "video"; });
  let n = 0, k = 0;
  // every fifth stays on the classic page (its hero layouts, 3D skills cube and card deck)
  return list.map((t) => (t.kit === "classic" && !t.look && !t.signature && t.style.layout !== "velocity" && pls.length && k++ % 5 !== 4 ? { ...t, kit: pls[(n++ * 7) % pls.length] } : t));
};
/** (A site or a DIY order made with a retired theme still finds it, by id or code.) */
/** Themes made for the newer hand-built pages (Gravity, Colour wash, Mosaic, Desk): id, name, tags, the nine colours
 *  (bg surface deep text soft line c1 c2 c3), heading font, text font, page. They take the rest from a plain base. */
const NEW_ROWS: [string, string, string, string, string, string, string][] = [
  ["gravity-aurora", "Gravity Aurora", "Dark Tech Bold YouTuber Trading", "#05060F #0D1024 #02030A #EEF1FF #9AA3C7 #1D2244 #6FD6FF #3B46FF #FF9EE6", "Sora", "Inter", "kx-gravity"],
  ["wash-studio", "Wash Studio", "Light Bold Playful Influencer Model Craft", "#F3F0EA #FFFFFF #141414 #141414 #5B5852 #D9D4CB #2F46FF #F0392B #F6C62E", "Unbounded", "Inter", "kx-wash"],
  ["mosaic-gold", "Mosaic Gold", "Dark Tech Retro YouTuber Sports", "#07070A #121218 #030305 #F3EFE6 #A39D8F #26252C #FFC857 #FF7A45 #7FC8FF", "Chakra Petch", "IBM Plex Sans", "kx-mosaic"],
  ["desk-darkroom", "Desk Darkroom", "Dark Playful Retro Craft Education Homemade", "#170806 #24100C #0C0403 #FBEEDD #C9A892 #3E211A #D8452F #EAB564 #7FB7A4", "DM Serif Display", "Karla", "kx-desk"],
];
const NEW_THEMES: Theme[] = NEW_ROWS.filter((r) => Layouts.has(r[6])).map(([id, name, tags, cols, display, body, kit]) => {
  const base = BASE_THEMES.find((t) => t.id === "rose-noir") || BASE_THEMES[0], c = cols.split(" ");
  const n = parseInt(c[0].slice(1), 16), dark = (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255 < 0.45;
  return { ...base, id, name, tags: [...tags.split(" "), "Immersive", "Motion"], dark, colors: { bg: c[0], surface: c[1], deep: c[2], text: c[3], soft: c[4], line: c[5], c1: c[6], c2: c[7], c3: c[8] }, display, body, kit, motif: "tech", fx: { cursor: "none", loader: "none", textfx: "none", hoverfx: "none", scrollfx: "none", overlay: "none" } };
});
const SPREAD = tagAnimated(spreadPages([VELOCITY, ...BASE_THEMES, ...INDIAN_THEMES]));
/** The Effortless genre (themes/effortless.ts): 50 simple, modern looks, each on its own page (every fifth on the classic
 *  page), with calm cards, buttons and gentle motion. They come last, so no existing code moves. */
const EFF_THEMES: Theme[] = (() => {
  const base = BASE_THEMES.find((t) => t.id === "forest-night") || BASE_THEMES[0];
  const pls = (Layouts.plList || []).map(([id]) => id).filter((id) => { const p = Layouts.pl && Layouts.pl(id); return p && p.attrs.hero !== "media" && p.attrs.bg !== "video"; });
  const o = (k: string) => AXES[k].options, f = (k: string) => FX_AXES[k].options;
  return EFF.map((e) => {
    const i = e.i;
    return {
      ...base, id: "eff-" + e.slug, name: e.name, tags: e.tags, dark: e.dark, blurb: e.blurb, colors: { ...e.colors }, display: e.display, body: e.body, radius: e.radius, look: undefined, signature: undefined, only: undefined,
      style: {
        layout: pick(o("layout"), ["split", "center", "minimal", "stacked", "reverse"], i, 3), heroArt: pick(o("heroArt"), ["default", "circle", "arch", "frame"], i, 1, 1),
        nav: pick(o("nav"), ["pill", "bar", "float", "line", "center"], i, 2, 1), cards: pick(o("cards"), ["soft", "outline", "flat", "elevated", "glass"], i, 3, 2),
        buttons: pick(o("buttons"), ["pill", "rounded", "outline", "underline"], i, 1, 2), motionStyle: pick(o("motionStyle"), ["fade", "rise", "blur"], i, 1),
        pattern: pick(o("pattern"), ["none", "tint", "paper", "linen"], i, 3, 1), ornament: "none", heading: pick(o("heading"), ["normal", "italic", "tight", "wide"], i, 1, 3),
        shead: pick(o("shead"), ["plain", "dot", "line", "pill"], i, 3), width: pick(o("width"), ["normal", "narrow", "wide"], i, 2),
      },
      portfolio: { about: pick(PORTFOLIO_AXES.about.options, ["bento", "stack", "columns"], i, 1), skills: pick(PORTFOLIO_AXES.skills.options, ["grid", "rows", "cube"], i, 2), work: pick(PORTFOLIO_AXES.work.options, ["grid", "timeline", "stack"], i, 1, 1), glow: false, network: false, three: false, ticker: false },
      store: { grid: "auto", product: pick(STORE_AXES.product.options, ["minimal", "float", "framed", "classic", "polaroid", "tall"], i, 1) },
      fx: { cursor: "none", loader: "none", textfx: pick(f("textfx"), ["none", "lines", "words"], i, 1), hoverfx: pick(f("hoverfx"), ["lift", "none", "shine"], i, 2), scrollfx: pick(f("scrollfx"), ["none", "progress", "reveal"], i, 1, 1), overlay: "none" },
      herofx: undefined, kit: pls.length && i % 5 !== 4 ? pls[(i * 11 + 3) % pls.length] : "classic",
    } as Theme;
  });
})();
/** Every theme ever offered (the newest first after Velocity), the retired ones included. */
export const ALL_THEMES: Theme[] = [SPREAD[0], ...tagAnimated(NEW_THEMES), ...SPREAD.slice(1), ...EFF_THEMES];
/** Retired: look-alikes that opened on the same page layout with the same hero as an earlier theme (only their colours
 *  and fonts differed). They are no longer offered; their ids and codes stay, and are never reused. */
export const RETIRED_THEMES = new Set<string>([
  "swiss", "pz-pickle-jar", "pz-wood-and-whittle", "pz-subscribe", "pz-clay-and-kiln", "mint-fresh",
  "tech-lead-dark", "rose-quartz", "in-indigo-dabu", "fest-navratri", "marble", "harbour",
  "sage-studio", "in-haldi-blockprint", "coral-reef", "champagne", "candy", "pz-cargo-mart",
  "in-kerala-kasavu", "fest-diwali", "pz-editorial-model", "pz-lifestyle-lens", "pz-bazaar-trade", "pz-catwalk",
  "blush-studio", "pz-candle-craft", "indigo-hour", "pz-bake-at-home", "glass-night", "pz-shopfront",
  "pz-cookie-jar", "pz-cake-corner", "pz-mithai-ghar", "pz-coach-teach", "pz-merchant-row", "in-kolam",
  "fest-holi", "pz-collab-club", "pz-scoreboard", "in-mughal-jaali",
]);
/** The themes offered. (Page layouts are spread over the whole list first, so retiring one doesn't move another's layout.) */
export const THEMES: Theme[] = ALL_THEMES.filter((t) => !RETIRED_THEMES.has(t.id) && !t.only);

/** Shop-only themes, one for each product-led hero (Showroom, Big word, Rail, Scatter, Hangers, Colour block), two each:
 *  id, name, tags, colours (bg surface deep text soft line c1 c2 c3), heading font, text font, hero, product card. */
const SHOP_ROWS: [string, string, string, string, string, string, string, string][] = [
  ["shop-showroom", "Showroom Silver", "Light Modern Minimal Luxury", "#ECECEA #F7F7F5 #1A1A1A #151515 #6A6A66 #D9D9D5 #151515 #E4572E #8A8A85", "Oswald", "Inter", "showroom", "minimal"],
  ["shop-showroom-night", "Showroom Night", "Dark Modern Bold Luxury Sports", "#0E0F11 #17191C #060708 #F2F2EF #9A9C9F #26292D #F2F2EF #FF6B2C #7AA6FF", "Oswald", "Inter", "showroom", "minimal"],
  ["shop-bigword", "Big Word Olive", "Light Bold Elegant Model Influencer", "#DCDFCF #EEF0E4 #23261C #1C1F16 #5C614F #C5CAB4 #2A2E22 #B4532A #6C7A4C", "Anton", "Inter", "bigword", "tall"],
  ["shop-bigword-steep", "Big Word Steep", "Light Minimal Modern Sports", "#E6E6E4 #F5F5F3 #111111 #0E0E0E #5B5B58 #D1D1CE #0E0E0E #2FBF86 #7A7A76", "Inter", "Inter", "bigword", "float"],
  ["shop-rail", "Rail Leather", "Light Classy Warm Luxury Craft", "#F3F1EC #FFFFFF #1E1B16 #1E1B16 #6E675C #E2DDD3 #1E1B16 #C8742E #8E6E4A", "DM Sans", "DM Sans", "rail", "framed"],
  ["shop-rail-tech", "Rail Gadget", "Dark Tech Modern YouTuber", "#0B0D12 #141821 #05070A #EEF1F6 #8D95A6 #232A38 #4F8BFF #22D3A6 #FFB547", "Space Grotesk", "Inter", "rail", "framed"],
  ["shop-scatter", "Scatter Helmet", "Light Playful Bold Sports", "#F1F2F0 #FFFFFF #15171A #15171A #5E6368 #DADDDF #FF6A2B #1D7A4E #2D63E2", "Sora", "Inter", "scatter", "minimal"],
  ["shop-scatter-kiln", "Scatter Kiln", "Light Warm Playful Craft Homemade", "#F4EFE6 #FFFBF4 #2A2018 #2A2018 #7A6A58 #E6DCCB #D3542B #2F5FA7 #E3A93A", "Fraunces", "DM Sans", "scatter", "polaroid"],
  ["shop-hangers", "Hangers North", "Light Bold Modern Influencer", "#EFEFEC #FFFFFF #121212 #121212 #5F5F5B #D8D8D3 #F2612B #1F3A5F #8BB6E0", "Archivo Black", "Inter", "hangers", "tall"],
  ["shop-hangers-dark", "Hangers Night", "Dark Bold Elegant Model", "#101113 #1A1B1E #070708 #F1F1EE #9A9A96 #2A2B2F #F2C14E #E2553D #6FA8DC", "Bebas Neue", "Work Sans", "hangers", "tall"],
  ["shop-colorblock", "Colour Block Sea", "Bold Playful Modern Nature", "#EAF4EF #FFFFFF #0C3B2A #0C2E22 #4D6B5F #CFE3D8 #1F9D6B #F2C14E #0C3B2A", "Archivo Black", "Inter", "colorblock", "float"],
  ["shop-colorblock-berry", "Colour Block Berry", "Bold Playful Warm Homemade Festive", "#FBEFF2 #FFFFFF #3A0F1E #2E0C18 #7A4A5A #F0D4DC #C2185B #FFB547 #3A0F1E", "Unbounded", "Manrope", "colorblock", "overlay"],
];
const SHOP_ONLY: Theme[] = SHOP_ROWS.map(([id, name, tags, cols, display, body, layout, product]) => {
  const base = THEMES.find((t) => t.style.layout === "split") || THEMES[0], c = cols.split(" ");
  const n = parseInt(c[0].slice(1), 16), dark = (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255 < 0.45;
  return { ...base, id, name, only: "store" as const, tags: [...tags.split(" "), "Products", "Motion"], dark, colors: { bg: c[0], surface: c[1], deep: c[2], text: c[3], soft: c[4], line: c[5], c1: c[6], c2: c[7], c3: c[8] }, display, body, radius: 14,
    style: { ...base.style, layout, heroArt: "default", nav: "bar", cards: "soft", buttons: "pill", pattern: "none", ornament: "none", heading: "normal", shead: "plain" }, store: { grid: "auto", product },
    fx: { cursor: "none", loader: "none", textfx: "none", hoverfx: "none", scrollfx: "none", overlay: "none" }, motif: "tech" };
});
/**
 * The shop's theme list: its own product-led themes first, then the shared themes, each look shown once. On a shop page two
 * themes look alike when they share the hero, the product card and light or dark (only colours and fonts differ); the later
 * of such a pair is left out of the shop's list (still offered for portfolios, and still found for a shop already using it).
 */
export const SHOP_THEMES: Theme[] = (() => {
  const seen = new Set<string>();
  // (Effortless themes are always offered: the shop has all 50 of the genre.)
  return [...SHOP_ONLY, ...THEMES].filter((t) => { if ((t.tags || []).includes(EFFORTLESS_TAG)) return true; const k = [t.style.layout, t.store.product, t.dark, t.look || ""].join("|"); if (seen.has(k)) return false; seen.add(k); return true; });
})();
/** Every theme there is, for finding one by id or code (the shop-only ones included). */
export const EVERY_THEME: Theme[] = [...ALL_THEMES, ...SHOP_ONLY];

const styleValues = (t: Theme) => ({ preset: t.id, ...themeAnimValues(t), ...t.style, ...t.fx, ...(t.herofx ? { herofx: t.herofx } : {}), motif: t.motif, introBg: t.colors.deep, introFg: onColor(t.colors.deep) });

/** Portfolio content.theme values for a theme. Keeps keys the theme doesn't set. */
export function portfolioThemeValues(t: Theme): Record<string, unknown> {
  const c = t.colors;
  return {
    bg: c.bg, surface: c.surface, deep: c.deep, text: c.text, soft: c.soft, line: c.line, c1: c.c1, c2: c.c2, c3: c.c3, glow: t.dark ? c.c3 : c.c1,
    fontDisplay: t.display, fontBody: t.body, radius: t.radius,
    showGrid: false, showGlow: false, showNetwork: false, show3D: false, // drawn layers: off (natural looks only)
    showSolids: false, showTicker: t.portfolio.ticker, motion: t.style.motionStyle !== "none",
    ...styleValues(t), kit: t.kit, about: t.portfolio.about, skills: t.portfolio.skills, work: t.portfolio.work,
  };
}

/** Shop content.theme values for a theme. */
export function storeThemeValues(t: Theme): Record<string, unknown> {
  const c = t.colors;
  return {
    bg: c.bg, surface: c.surface, text: c.text, soft: c.soft, line: c.line, accent: c.c1, accent2: c.c3, sale: c.c2, deep: c.deep,
    fontDisplay: t.display, fontBody: t.body, radius: Math.min(t.radius, 28),
    ...styleValues(t), layout: t.style.layout === "velocity" ? "stacked" : t.style.layout, grid: t.store.grid, product: t.store.product, look: t.look === "neu" || t.look === "spatial" ? t.look : "classic",
  };
}

export const themeById = (id: string) => EVERY_THEME.find((t) => t.id === id);
