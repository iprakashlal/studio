// Indian-made looks for every website type: twelve art styles (block print, Madhubani, Warli, kolam, paisley, jaali,
// temple gold, truck art, dabu, kasavu, pichwai, bandhani) and seven festive sets (Diwali, Holi, Eid, Onam, Pongal, a
// wedding, Navratri). Each one is a palette after the craft or festival, Indian type (Devanagari-born display faces), the
// craft's own repeat pattern behind the page (assets/natural.js) and the Indian festive element pack (assets/motifs.js).
// Every catalogue builds them on its own themes, so the page structure stays that type's own; they come last, so the
// existing theme codes never move.
import type { Theme } from "./catalog";
import { contrast } from "./uistyles";

export type IndianSpec = {
  key: string; name: string; festive?: boolean; blurb: string;
  /** bg surface deep text soft line c1 c2 c3 */
  colors: string; display: string; body: string; radius: number; pattern: string;
  /** Mood tags the galleries filter by. */
  tags: string[];
  /** The kind of business the business catalogue builds it on. */
  biz: string;
  /** The kind of event the events catalogue builds it on. */
  evt: string;
  /** What its photos show (portfolio and shop). */
  words: string;
};

export const INDIAN_TAGS = ["Indian", "Festive"];

export const INDIAN_LOOKS: IndianSpec[] = [
  { key: "haldi-blockprint", biz: "Textile", name: "Haldi Block Print", blurb: "Jaipur hand-block buti on cream, indigo type and a turmeric glow.", colors: "#FBF3E2 #FFFAF0 #2B2A5C #2A2340 #6E6380 #E8D9BC #2F3A8F #E8A317 #C2452D", display: "Rozha One", body: "Mukta", radius: 10, pattern: "blockprint", tags: ["Warm", "Craft", "Classy"], evt: "Art Exhibition", words: "hand block print textile jaipur" },
  { key: "madhubani", biz: "Handicrafts", name: "Madhubani", blurb: "Mithila fish and double-line borders in vermilion, leaf green and saffron.", colors: "#FFF8EC #FFFFFF #1E1A17 #1E1A17 #6B5E52 #EAD9C2 #C62A2A #1F7A4D #F2B705", display: "Yatra One", body: "Hind", radius: 6, pattern: "madhubani", tags: ["Playful", "Craft", "Bold"], evt: "Arts Festival", words: "madhubani painting art" },
  { key: "warli", biz: "Design", name: "Warli Earth", blurb: "Rice-paste Warli dancers on red earth, written in a hand-drawn face.", colors: "#5A2418 #6C2D1F #3C150D #FBEFE3 #E0BFA8 #84412E #F6EBDD #E9A23B #C8D5B9", display: "Kalam", body: "Mukta", radius: 4, pattern: "warli", tags: ["Warm", "Craft", "Nature"], evt: "Cultural Festival", words: "warli tribal art painting" },
  { key: "kolam", biz: "Interiors", name: "Kolam Morning", blurb: "Rice-flour kolam dots and loops on a doorstep white, kumkum and leaf green.", colors: "#F4F1EA #FFFFFF #24312B #1F2A24 #5E6B63 #DDD7C8 #B33A3A #2E7D5B #E2A93B", display: "Eczar", body: "Hind", radius: 12, pattern: "kolam", tags: ["Calm", "Classy"], evt: "Religious Festival", words: "kolam rangoli doorstep" },
  { key: "peacock-paisley", biz: "Boutique", name: "Peacock Paisley", blurb: "Buta paisleys on peacock teal at dusk, with brass and blue.", colors: "#0B2A33 #10363F #061A20 #EAF6F3 #9EC2BE #1E4C55 #1FBFA8 #E3B341 #3A6EE8", display: "Martel", body: "Mukta", radius: 16, pattern: "paisley", tags: ["Elegant", "Luxury"], evt: "Fashion Show", words: "peacock feather paisley silk" },
  { key: "mughal-jaali", biz: "Hotel", name: "Mughal Jaali", blurb: "Marble-white jaali lattice, emerald and old gold: a quiet Mughal court.", colors: "#F7F4EE #FFFFFF #1F3B34 #1D2A27 #5F6E69 #E2DCCF #0F6B57 #B8860B #8C2F39", display: "Cormorant Garamond", body: "Mukta", radius: 2, pattern: "jaali", tags: ["Elegant", "Luxury", "Classy"], evt: "Reception", words: "mughal architecture jaali marble" },
  { key: "temple-gold", biz: "Jewellery", name: "Temple Gold", blurb: "Gopuram arches in gold leaf on deep kumkum maroon.", colors: "#2A0E10 #3A1518 #170607 #FBEBD3 #D7B79A #5A2A26 #E0A526 #E86A33 #F4D58D", display: "Rozha One", body: "Martel", radius: 6, pattern: "temple", tags: ["Luxury", "Bold", "Warm"], evt: "Dance Performance", words: "south indian temple gold" },
  { key: "truck-art", biz: "Transport", name: "Truck Art", blurb: "Highway truck-art chevrons and flowers, loud, cheerful and hand-painted.", colors: "#FFF6DA #FFFFFF #12204A #14193A #5B5F7A #F0DFA6 #E5243B #0E8A6E #2643C9", display: "Baloo 2", body: "Mukta", radius: 14, pattern: "truckart", tags: ["Playful", "Bold", "Retro"], evt: "Street Food Fair", words: "indian truck art colourful painted" },
  { key: "indigo-dabu", biz: "Textile", name: "Indigo Dabu", blurb: "Mud-resist dabu print: cream buti on night indigo, with a rust thread.", colors: "#14213D #1B2B4E #0A1226 #EEF1F8 #A7B2CB #2A3C66 #F2E8D5 #E58E4C #8FB5FF", display: "Eczar", body: "Hind", radius: 8, pattern: "blockprint", tags: ["Calm", "Craft", "Elegant"], evt: "Book Launch", words: "indigo dabu block print fabric" },
  { key: "kerala-kasavu", biz: "Travel", name: "Kerala Kasavu", blurb: "Off-white kasavu with a gold border, temple arches and banana-leaf green.", colors: "#FBF7EC #FFFFFF #1E2A1E #1F2620 #5D665E #E8DFC6 #9C7414 #2F6B3A #C0392B", display: "Martel", body: "Mukta", radius: 10, pattern: "temple", tags: ["Calm", "Classy", "Nature"], evt: "Engagement", words: "kerala kasavu saree backwaters" },
  { key: "pichwai-lotus", biz: "Spa", name: "Pichwai Lotus", blurb: "Pichwai lotus pink and cow-dust gold on a deep pond green.", colors: "#0F2B26 #153730 #081A16 #F4EFE4 #B9C9BF #24493F #F29CB7 #E8B04B #7FD1B9", display: "Yatra One", body: "Hind", radius: 18, pattern: "blockprint", tags: ["Elegant", "Nature", "Calm"], evt: "Gallery Opening", words: "pichwai painting lotus" },
  { key: "rani-bandhani", biz: "Boutique", name: "Rani Bandhani", blurb: "Tie-dye bandhani dots in rani pink, marigold and a violet edge.", colors: "#FFF1F4 #FFFFFF #3B0A24 #2E0A1E #7A4A60 #F5D3DD #C2185B #F39C12 #6A1B9A", display: "Rozha One", body: "Mukta", radius: 20, pattern: "bandhani", tags: ["Playful", "Bold", "Warm"], evt: "Bridal Shower", words: "bandhani tie dye fabric rajasthan" },
  // ---- festive sets
  { key: "diwali", biz: "Retail", name: "Diwali Night", festive: true, blurb: "Diyas and rangoli on a night sky: marigold gold, firework orange and rani pink.", colors: "#120B24 #1C1235 #0A0616 #FFF3DC #C9B89A #33255A #FFB938 #FF6B3D #E84A8A", display: "Yatra One", body: "Mukta", radius: 14, pattern: "kolam", tags: ["Warm", "Bold"], evt: "Religious Festival", words: "diwali diya lights" },
  { key: "holi", biz: "Events", name: "Holi Colours", festive: true, blurb: "Gulal pink, sky blue and haldi yellow thrown on white, with bandhani dots.", colors: "#FFFBF5 #FFFFFF #2B1442 #24123A #6A5A7E #F1E3F0 #E6007E #00A6D6 #FFC300", display: "Baloo 2", body: "Hind", radius: 22, pattern: "bandhani", tags: ["Playful", "Bold"], evt: "Festival", words: "holi colours powder festival" },
  { key: "eid", biz: "Catering", name: "Eid Moonlight", festive: true, blurb: "A crescent gold on emerald night, under a jaali lattice.", colors: "#0B2620 #10322B #061612 #F2F6EE #A9C1B7 #1E4A40 #E7C46A #7FD8BE #F2F6EE", display: "Cormorant Garamond", body: "Mukta", radius: 12, pattern: "jaali", tags: ["Elegant", "Calm"], evt: "Religious Festival", words: "eid lanterns crescent moon" },
  { key: "onam", biz: "Florist", name: "Onam Pookalam", festive: true, blurb: "A pookalam of marigold and thumba white, with banana-leaf green.", colors: "#FBF6E6 #FFFFFF #1F3A1A #1F2A1C #5E6A55 #EAE0BF #D9480F #2F7D32 #F2B705", display: "Eczar", body: "Mukta", radius: 16, pattern: "blockprint", tags: ["Warm", "Nature"], evt: "Cultural Festival", words: "onam pookalam flower carpet" },
  { key: "pongal", biz: "Agriculture", name: "Pongal Harvest", festive: true, blurb: "Sugarcane green, jaggery gold and a doorstep kolam for the harvest.", colors: "#FFF8E7 #FFFFFF #2E2212 #2A2014 #6E604A #EFDFB8 #1E7F3C #E58A00 #E0503A", display: "Eczar", body: "Hind", radius: 12, pattern: "kolam", tags: ["Warm", "Nature"], evt: "Food Festival", words: "pongal harvest sugarcane kolam" },
  { key: "shaadi", biz: "Wedding", name: "Shaadi Red & Gold", festive: true, blurb: "A wedding in sindoor red and zari gold, with mehendi paisleys.", colors: "#4A0A12 #5C1018 #2A0509 #FFF0D9 #E6C3A5 #7A2230 #F2C14E #FF8C69 #FCE7B2", display: "Rozha One", body: "Martel", radius: 8, pattern: "paisley", tags: ["Luxury", "Elegant"], evt: "Wedding", words: "indian wedding marigold mandap" },
  { key: "navratri", biz: "Events", name: "Navratri Garba", festive: true, blurb: "Nine nights of garba: dancers in a ring, chaniya-choli pink, orange and blue.", colors: "#FFF4E0 #FFFFFF #30124A #2A1240 #6C5A7A #F2DDB5 #D81B60 #FB8C00 #1E88E5", display: "Baloo 2", body: "Mukta", radius: 18, pattern: "warli", tags: ["Playful", "Bold"], evt: "Dance Performance", words: "navratri garba dance" },
];

const hex = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a: string, b: string, t: number) => "#" + hex(a).map((x, i) => Math.round(x + (hex(b)[i] - x) * t).toString(16).padStart(2, "0")).join("").toUpperCase();
/** An accent pushed toward black or white until it reads on bg (3:1). */
const readable = (c: string, bg: string, dark: boolean) => { let o = c; for (let t = 0.1; contrast(o, bg) < 3 && t <= 0.8; t += 0.1) o = mix(c, dark ? "#FFFFFF" : "#000000", t); return o; };

/** The colours of a spec (the two accents used for text made readable on its background). */
export function indianColors(s: IndianSpec): Theme["colors"] & { dark: boolean } {
  const [bg, surface, deep, text, soft, line, c1, c2, c3] = s.colors.split(" ");
  const dark = contrast(bg, "#000000") < contrast(bg, "#FFFFFF");
  return { bg, surface, deep, text, soft, line, c1: readable(c1, bg, dark), c2: readable(c2, bg, dark), c3, dark };
}

/** An Indian look built on a theme of the catalogue: its structure, the spec's colours, type, pattern and element pack. */
export function indianTheme<T extends Theme>(base: T, s: IndianSpec, id: string, name: string, tags: string[]): T {
  const { dark, ...colors } = indianColors(s);
  return {
    ...base, id, name, blurb: s.blurb, dark, colors, display: s.display, body: s.body, radius: s.radius,
    tags: [...new Set([...tags, "Indian", ...(s.festive ? ["Festive"] : []), dark ? "Dark" : "Light", ...s.tags])],
    style: { ...base.style, pattern: s.pattern }, motif: "indian", look: undefined, signature: undefined,
  } as T;
}
/** A base theme for the nth Indian look, spread through a list (deterministic). */
export const spreadPick = <T,>(list: T[], n: number, step = 17, from = 3): T => list[(from + n * step) % list.length];
