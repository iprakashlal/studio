import { diversify, knob } from "./diversify";
// Themes for the Business / professional portfolio template: serious, modern and classy looks for companies,
// firms, agencies and practices. They have their own IDs (B-01 …) and their own style options, which match
// public/templates/business/assets/biz.css.
import { withIndianPatterns } from "./indianpatterns";
import { INDIAN_LOOKS, INDIAN_TAGS, indianTheme, spreadPick } from "./indian";
import { ANIM_TAG, tagAnimated, themeAnimValues } from "./animthemes";
import { type Axis, type Theme, BODY_FONTS, DISPLAY_FONTS, FX_KEYS, onColor } from "./catalog";
import { LOOK_AXIS_UI, LOOK_TAGS, lookOk, lookTheme } from "./looks";
import { UI_STYLES, UI_TAGS, contrast, hsl, hueOf, spin, uiKindSpec } from "./uistyles";

/** The 3D worlds of assets/world3d.js: a place behind the page, at a time of day (content.theme.world, "city-dusk"). */
export const WORLD_SCENES: [string, string][] = [["city", "City street"], ["interior", "Home interior"], ["cafe", "Café"], ["nature", "Hills and river"], ["ocean", "Beach and sea"], ["mountains", "Mountains"], ["studio", "Studio desk"], ["tech", "Digital grid"], ["workshop", "Workshop floor"], ["shop", "Shop aisles"], ["gym", "Gym"], ["clinic", "Clinic"], ["library", "Library"], ["stage", "Stage and lights"], ["garden", "Flower garden"], ["space", "Outer space"]];
export const WORLD_TIMES: [string, string][] = [["day", "day"], ["dusk", "dusk"], ["night", "night"]];
const WORLD_AXIS: Axis = { key: "world", label: "3D world", hint: "With the 3D world page style: the place behind the page, which the camera travels through as visitors scroll.", options: [["", "None"], ...WORLD_SCENES.flatMap(([k, n]) => WORLD_TIMES.map(([t, tn]) => [`${k}-${t}`, `${n} · ${tn}`] as [string, string]))] };
const worldOk = (v: unknown) => (WORLD_AXIS.options.some(([k]) => k && k === v) ? (v as string) : "");
export const BIZ_AXES: Record<string, Axis> = {
  look: { ...LOOK_AXIS_UI, options: [...LOOK_AXIS_UI.options, ["world", "3D world"]] },
  world: WORLD_AXIS,
  layout: { key: "layout", label: "Hero layout", options: [["split", "Text left, picture right"], ["center", "Centred, picture below"], ["editorial", "Editorial: big headline, wide picture"], ["panel", "Dark panel"], ["full", "Full-width photo behind the text"], ["pile", "Words on top, wide picture below"], ["flip", "Picture left, words right"], ["overlap", "Words on a card over the picture"], ["colour", "Solid colour band"], ["aurora", "Aurora glow, centred"], ["typeonly", "Big type only"], ["centretype", "Big type only, centred"], ["cinema", "Wide picture first, words below in two columns"], ["tall", "Tall picture, rounded"], ["boxed", "Hero in a soft box"], ["duo", "Half words, half picture to the edge"], ["poster", "Poster: big headline over a wide picture"], ["diagonal", "Picture cut on a slant, to the edge"], ["bleed", "Picture bleeding off the screen edge"], ["stagger", "Stepped: picture dropped, on a colour block"]] },
  heroArt: { key: "heroArt", label: "Hero picture frame", options: [["default", "Plain"], ["frame", "Thin frame"], ["offset", "Offset shadow"], ["arch", "Arch"], ["disc", "Circle"], ["askew", "Tilted print"], ["round", "Extra-round corners"], ["polaroid", "Instant photo"], ["double", "Double frame"], ["cut", "Cut corners"], ["leaf", "Leaf"], ["glow", "Accent glow"], ["layers", "Stacked sheets"], ["window", "Browser window"], ["hex", "Hexagon"], ["coupon", "Dashed border"]] },
  nav: { key: "nav", label: "Menu", options: [["bar", "Clean bar"], ["float", "Floating panel"], ["line", "Underlined bar"], ["dark", "Dark bar"], ["center", "Links in the centre"], ["pills", "Pill links"], ["glass", "Frosted glass"], ["raised", "Raised bar with shadow"], ["topline", "Accent line on top"], ["caps", "Small capitals"], ["accent", "Accent-colour bar"], ["boxed", "Boxed links"], ["island", "Links in a floating island"], ["tabs", "Tabs"], ["dots", "Dot under the link"]] },
  cards: { key: "cards", label: "Cards", options: [["outline", "Outlined"], ["flat", "Flat"], ["elevated", "Soft shadow"], ["glass", "Glass"], ["lined", "Editorial rule"], ["accent", "Accent top edge"]] },
  buttons: { key: "buttons", label: "Buttons", options: [["rounded", "Rounded"], ["pill", "Pill"], ["sharp", "Square"], ["outline", "Outline"], ["underline", "Underlined text"]] },
  heading: { key: "heading", label: "Headings", options: [["normal", "Bold"], ["upper", "CAPITALS"], ["serif", "Light serif, italic highlights"], ["light", "Light"]] },
  shead: { key: "shead", label: "Section titles", options: [["label", "Small label"], ["line", "Label with a rule"], ["number", "Numbered"], ["center", "Centred"], ["bar", "Accent bar"]] },
  pattern: { key: "pattern", label: "Background", options: withIndianPatterns([["none", "Plain"], ["tint", "Soft tint"], ["paper", "Paper"], ["linen", "Linen"], ["stone", "Stone"], ["photo", "Dimmed photo behind the page"]]) },
  bands: { key: "bands", label: "Section bands", options: [["soft", "Alternate soft bands"], ["deep", "Alternate dark bands"], ["lines", "Divider lines"], ["none", "None"], ["tint", "Accent tint"], ["gradient", "Fading gradient"], ["glow", "Corner glow"], ["dots", "Dotted paper"], ["grid", "Grid paper"], ["stripe", "Accent stripe on top"], ["sheet", "Rounded sheets"], ["slant", "Slanted edges"], ["panel", "Floating panels"], ["outline", "Outlined panels"]] },
  motionStyle: { key: "motionStyle", label: "Reveal animation", options: [["rise", "Rise in"], ["fade", "Fade in"], ["none", "None"]] },
  width: { key: "width", label: "Page width", options: [["normal", "Standard"], ["wide", "Wide"], ["narrow", "Narrow"], ["xwide", "Extra wide"], ["full", "Full, edge to edge"]] },
};

export const BIZ_STYLE_TAGS = [EFFORTLESS_TAG, ...LOOK_TAGS, ...UI_TAGS, ...INDIAN_TAGS, ANIM_TAG, "Corporate", "Finance", "Legal", "Consulting", "Tech", "Health", "Creative", "Industry", "Property", "Hospitality", "Light", "Dark", "Classy", "Modern", "Bold", "Minimal", "Warm", "Calm", "Nature", "Luxury", "Factory", "Agency", "Education", "Picaffectz", "Gym", "Fitness", "Trainer", "Coach", "Wellness", "Yoga", "Meditation", "Nutrition", "Dietitian", "Weight-Loss", "Sports", "Bodybuilding", "Health-Club", "Doctor", "Clinic", "Dentist", "PCOS", "Ayurveda"];
/** What the Themes page offers as filters: the styles, then the kinds of business (see businessTypes.ts). */
export const BIZ_TAGS = [...BIZ_STYLE_TAGS, ...BIZ_TYPES];
export { BIZ_TYPES };

// id | name | tags | colours (bg surface deep text soft line c1 c2 c3) | display | body | radius |
// style "layout nav cards buttons heading shead pattern bands heroArt motion width" | blurb
import { HEALTH_ROWS } from "./businessHealth";
import { EFF, EFFORTLESS_TAG, effortlessPick as pick } from "./effortless";
import { BIZ_TYPES, TYPE_OF, TYPE_ROWS } from "./businessTypes";
type Row = [string, string, string, string, string, string, number, string, string, string?];
const BASE_ROWS: Row[] = [
  ["meridian", "Meridian", "Corporate Consulting Light Modern", "#F7F8FA #FFFFFF #0E1B2C #0E1B2C #5A6678 #DDE2EA #1D4ED8 #0E7490 #F59E0B", "Plus Jakarta Sans", "Inter", 12, "split bar outline rounded normal label none soft default rise normal", "Clean corporate blue for consultancies and service firms."],
  ["sterling", "Sterling", "Finance Classy Light", "#FAFAF7 #FFFFFF #13233A #13233A #5E6675 #E3E2DA #13233A #8C6D2F #B8913A", "DM Serif Display", "Inter", 4, "split line lined sharp serif line none lines frame fade normal", "Navy and brass for banks, wealth and advisory."],
  ["counsel", "Counsel", "Legal Classy Warm", "#F6F3EE #FFFFFF #2A1E17 #231A14 #6A5E55 #E2DAD0 #6B2D2A #2F4A3A #B08D57", "Cormorant Garamond", "Lora", 2, "editorial line lined underline serif number none lines default fade normal", "A law-firm look: serif headlines, ruled sections, oxblood accent."],
  ["atlas", "Atlas", "Consulting Corporate Modern Light", "#FFFFFF #F4F6F9 #0B2545 #0B2545 #55657A #E1E6EE #13315C #8DA9C4 #EEB902", "Manrope", "Manrope", 8, "split float elevated rounded normal line dots soft offset rise normal", "Steady navy with a gold spark for strategy firms."],
  ["quarry", "Quarry", "Creative Industry Minimal Light", "#F2F1EE #FFFFFF #1A1A1A #1A1A1A #6B6B6B #D9D7D2 #1A1A1A #8A8173 #C4502E", "Space Grotesk", "Inter", 0, "editorial line lined underline upper number lines lines frame fade wide", "Architecture-studio minimalism with a terracotta accent."],
  ["harbor", "Harbor", "Industry Corporate Bold Light", "#F5F7FA #FFFFFF #0A2342 #0A2342 #4F5D75 #D6DEE8 #F26B21 #0A2342 #2CA58D", "Sora", "Work Sans", 10, "panel bar outline rounded upper label grid soft default rise normal", "Logistics and operations: navy panel, signal orange."],
  ["clinic", "Clinic", "Health Calm Light Modern", "#F4FAF9 #FFFFFF #0F3B3A #10302F #4F6B69 #D3E6E3 #0E8C7F #3B82F6 #F4A261", "Figtree", "Figtree", 16, "split float flat pill normal center none soft arch rise normal", "Calm teal for clinics, labs and health services."],
  ["summit", "Summit", "Corporate Tech Dark Modern", "#0B1120 #111A2E #050913 #E7ECF5 #9AA6BD #22304A #3B82F6 #22D3EE #F59E0B", "Inter", "Inter", 12, "center float glass rounded normal center mesh lines default rise normal", "Night-blue corporate with glass cards and a soft glow."],
  ["graphite-co", "Graphite & Co", "Creative Minimal Dark Classy", "#121212 #1B1B1B #0A0A0A #F2F2F2 #A3A3A3 #2C2C2C #F2F2F2 #A3A3A3 #E5B65C", "Space Grotesk", "IBM Plex Sans", 6, "editorial line lined underline light line none lines frame fade wide", "Monochrome studio look with one warm highlight."],
  ["verdant", "Verdant", "Nature Consulting Calm Light", "#F5F7F2 #FFFFFF #1F3A2B #1C2B22 #5C6B60 #DCE3D6 #2F6B46 #A3B18A #D99A4E", "Fraunces", "Work Sans", 14, "split bar elevated pill serif label dots soft offset rise normal", "Forest greens for sustainability and impact firms."],
  ["ledger", "Ledger", "Finance Classy Light Calm", "#FBFBF8 #FFFFFF #1E2A38 #1E2A38 #5D6875 #E4E5E0 #2E5E4E #1E2A38 #C59B3B", "Libre Baskerville", "IBM Plex Sans", 4, "split line outline sharp serif bar none lines frame fade normal", "Accountants and auditors: precise, quiet, trustworthy."],
  ["vector", "Vector", "Tech Modern Light Bold", "#FFFFFF #F6F7FB #0F172A #0F172A #64748B #E2E8F0 #6366F1 #06B6D4 #F43F5E", "Plus Jakarta Sans", "Inter", 14, "center float elevated pill normal center mesh soft default rise normal", "SaaS and product companies: indigo glow, centred hero."],
  ["onyx-gold", "Onyx Gold", "Luxury Finance Dark Classy", "#0E0D0B #17150F #070605 #F3EDE2 #ABA394 #2B271F #C9A45C #8C7A5B #E6D3A3", "Cormorant Garamond", "Manrope", 2, "editorial line lined underline serif line none lines frame fade normal", "Private banking and luxury: black, champagne gold."],
  ["riverstone", "Riverstone", "Property Warm Classy Light", "#FAF7F2 #FFFFFF #2D2A26 #26231F #6E665C #E8E1D6 #9C5B37 #2D4B4F #C9A227", "Playfair Display", "DM Sans", 10, "full float elevated rounded serif label none soft arch rise normal", "Real estate and developers: full-width photo hero."],
  ["kinetic", "Kinetic", "Creative Bold Modern Light", "#FFFFFF #F3F4F6 #111111 #111111 #555555 #E5E7EB #2F3BFF #111111 #FFD23F", "Bricolage Grotesque", "DM Sans", 0, "editorial bar outline sharp upper number grid deep default rise wide", "Agency energy: electric blue, black bands, big type."],
  ["tidewater", "Tidewater", "Corporate Calm Light Modern", "#F3F7FA #FFFFFF #0B3954 #0B3954 #50697D #D6E3EC #087E8B #0B3954 #FF5A5F", "Sora", "Inter", 10, "split bar flat rounded normal line none soft offset rise normal", "Maritime teal for shipping, trade and travel."],
  ["ironworks", "Ironworks", "Industry Bold Dark", "#16181B #1F2226 #0D0E10 #EDEEF0 #A0A6AE #30343A #F5A524 #64748B #E5484D", "Oswald", "IBM Plex Sans", 2, "panel dark outline sharp upper bar grid lines default rise normal", "Manufacturing and engineering: steel, amber, condensed type."],
  ["prism", "Prism", "Creative Modern Light Bold", "#FBFAFF #FFFFFF #1E1B4B #1E1B4B #605D7A #E5E2F5 #7C3AED #EC4899 #F59E0B", "Outfit", "Figtree", 18, "aurora island glass pill normal number mesh gradient glow rise normal", "Design and marketing agencies: violet and pink glow, a frosted island menu.", "glow portal wave tilt reveal aurora halo playful"],
  ["cedar", "Cedar", "Consulting Warm Classy Light", "#F7F3EC #FFFDF9 #3B2F26 #2E251E #6F6257 #E6DCCD #8B5E34 #2F4F4F #C98B4E", "Young Serif", "Karla", 8, "split line lined rounded serif line none lines frame fade normal", "Warm wood tones for advisors and family practices."],
  ["polar", "Polar", "Minimal Corporate Light", "#FFFFFF #FAFAFA #111827 #111827 #6B7280 #E5E7EB #111827 #6B7280 #2563EB", "Inter", "Inter", 6, "center line flat outline light center none lines default fade normal", "Pure white minimalism with a single blue link colour."],
  ["crimson-quill", "Crimson Quill", "Legal Bold Classy Light", "#FAF8F5 #FFFFFF #2B0F12 #1F1A17 #66605A #E6E0D8 #8B1E2D #2B0F12 #C8A15A", "Playfair Display", "Source Serif 4", 2, "editorial dark lined sharp serif number none soft frame fade normal", "Litigation and chambers: deep crimson, dark menu."],
  ["nimbus", "Nimbus", "Tech Modern Light Calm", "#F6F9FF #FFFFFF #0B1F44 #0B1F44 #556483 #DCE5F5 #2563EB #7C3AED #10B981", "Lexend", "Inter", 12, "split float glass pill normal label dots soft default rise normal", "Cloud and IT services: airy blue with glass cards."],
  ["saffron", "Saffron", "Warm Hospitality Light Classy", "#FFF9F0 #FFFFFF #3A1F12 #2E1A10 #74604F #F0E1CC #D97706 #7C2D12 #0F766E", "DM Serif Display", "Mulish", 10, "split bar elevated rounded serif label dots soft offset rise normal", "Saffron and terracotta for heritage brands and hospitality."],
  ["midnight-firm", "Midnight Firm", "Corporate Legal Dark Classy", "#0C1424 #121D33 #070C16 #E8ECF4 #98A3B8 #233050 #C8A45D #5B7DB1 #E8D5A8", "Libre Baskerville", "Inter", 4, "overlap topline lined underline serif number none slant double fade normal", "Midnight navy and gold: a senior partnership feel, with a card over the picture.", "none fade lines none smooth vignette breathe luxury"],
  ["pulse", "Pulse", "Health Modern Light Bold", "#FFFFFF #F5F8FF #0A2540 #0A2540 #5B6B82 #E1E8F5 #0EA5E9 #14B8A6 #F97316", "Poppins", "Nunito Sans", 16, "center float elevated pill normal center none soft arch rise normal", "Healthtech and diagnostics: bright, friendly, clear."],
  ["granite", "Granite", "Industry Corporate Light Bold", "#EEF0F2 #FFFFFF #1F2933 #1F2933 #5B6672 #D4D9DE #2563EB #1F2933 #F59E0B", "IBM Plex Sans", "IBM Plex Sans", 4, "split dark outline sharp upper bar grid soft default rise normal", "Engineering and infrastructure: technical grid, plain sans."],
  ["orchard", "Orchard", "Nature Warm Light", "#F8FAF0 #FFFFFF #233318 #243018 #5E6A4E #E1E7CF #4D7C0F #A16207 #65A30D", "Fraunces", "Nunito Sans", 14, "full bar elevated pill serif label none soft offset rise normal", "Agriculture, food and farms: fresh greens, photo hero."],
  ["slate-pro", "Slate Pro", "Corporate Minimal Light Calm", "#F8FAFC #FFFFFF #1E293B #1E293B #64748B #E2E8F0 #334155 #0EA5E9 #F59E0B", "Manrope", "Manrope", 10, "split line outline rounded normal line none lines frame rise normal", "Neutral slate for any professional service."],
  ["ember", "Ember", "Creative Bold Dark", "#120E0C #1C1613 #090706 #F6EFEA #B3A69C #33291F #FF5B2E #FFB547 #2EC4B6", "Syne", "DM Sans", 6, "editorial line lined underline upper number none deep default rise wide", "Bold dark agency with ember orange."],
  ["aurum", "Aurum", "Finance Luxury Classy Light", "#F9F7F2 #FFFFFF #1B2A2F #1B2A2F #5F6B6E #E4E0D5 #1B4D3E #B8963E #1B2A2F", "Cormorant Garamond", "Inter", 2, "center line lined sharp serif center none lines frame fade normal", "Wealth management: bottle green, brass, centred."],
  ["metro", "Metro", "Creative Bold Light", "#F4F4F0 #FFFFFF #141414 #141414 #5C5C5C #DDDDD5 #E63946 #141414 #F1C40F", "Archivo Black", "Work Sans", 0, "panel bar outline sharp upper number none deep default rise normal", "Urban poster style: black panels, signal red."],
  ["lagoon", "Lagoon", "Hospitality Calm Light Classy", "#F2FAF9 #FFFFFF #0B3D3A #0B3D3A #4C6E6B #CDE6E2 #0F766E #F59E0B #E76F51", "Playfair Display", "Figtree", 16, "full float elevated pill serif center none soft arch rise normal", "Resorts, travel and hospitality: lagoon teal and sun."],
  ["quantum", "Quantum", "Tech Dark Modern Bold", "#070B14 #0E1524 #03060C #E2E8F0 #8C9AB3 #1C2840 #22D3EE #A78BFA #34D399", "Space Grotesk", "Inter", 10, "center float glass rounded normal center grid lines default rise wide", "Deep-tech and AI companies: cyan on midnight."],
  ["parchment", "Parchment", "Classy Warm Light Legal", "#F5EFE3 #FBF7EE #2B2420 #2B2420 #6E6155 #E3D7C3 #7A3B2E #3D5A4A #B98B4E", "Instrument Serif", "Instrument Sans", 4, "editorial line lined underline serif number none lines frame fade normal", "Publishing, research and heritage institutions."],
  ["civic", "Civic", "Corporate Calm Light", "#FFFFFF #F5F7FA #13294B #13294B #5A6779 #DDE3EC #0057B8 #13294B #FFC72C", "Source Serif 4", "IBM Plex Sans", 6, "split dark outline rounded normal bar none soft default fade normal", "Public sector, NGOs and education: official and clear."],
  ["bloom", "Bloom", "Health Warm Light Calm", "#FFF8F5 #FFFFFF #3D2B2B #33231F #7A6560 #F2E2DA #C2665A #6B8F71 #E9B872", "Fraunces", "Figtree", 20, "split float flat pill serif center none soft arch rise normal", "Wellness, therapy and care: blush and sage."],
  ["titan", "Titan", "Industry Bold Light", "#FFFFFF #F5F5F4 #1C1917 #1C1917 #57534E #E7E5E4 #EAB308 #1C1917 #DC2626", "Oswald", "Inter", 0, "panel dark outline sharp upper bar none deep default rise normal", "Construction and contractors: safety yellow on black."],
  ["azure-capital", "Azure Capital", "Finance Modern Light Corporate", "#F5F8FC #FFFFFF #0A1F3C #0A1F3C #56677F #DCE4EF #0052CC #00A3BF #36B37E", "Sora", "Inter", 8, "split float elevated rounded normal label dots soft default rise normal", "Fintech and investment: confident blue with growth green."],
  ["noir-studio", "Noir Studio", "Creative Minimal Dark", "#0A0A0A #141414 #000000 #FAFAFA #A1A1A1 #262626 #FAFAFA #A1A1A1 #FF4D00", "Bricolage Grotesque", "Inter", 0, "editorial line lined underline light number none lines default fade wide", "Black-and-white studio with one hot accent."],
  ["sage-partners", "Sage & Partners", "Legal Calm Classy Light", "#F4F6F2 #FFFFFF #233229 #1E2A23 #5F6B62 #DCE2D7 #3F5E4A #1E2A23 #B79A5B", "DM Serif Display", "Karla", 6, "tall caps lined rounded serif number none sheet arch fade normal", "Advisory and family law: sage green, a tall arched picture and calm serif.", "none fade lines zoom reveal paper breathe nature"],
  ["voltage", "Voltage", "Industry Tech Dark Bold", "#0F1115 #171A21 #08090C #F1F3F7 #9AA1AE #272C36 #FACC15 #22C55E #3B82F6", "Sora", "Inter", 8, "panel float glass rounded upper label grid lines default rise normal", "Energy, EV and utilities: charged yellow on graphite."],
  ["linen-co", "Linen & Co", "Warm Classy Light Hospitality", "#FAF6F1 #FFFFFF #3A3029 #2F2722 #766A60 #E9E0D5 #A47551 #5F7161 #D4A373", "Cormorant Garamond", "Mulish", 8, "center line flat underline serif center none soft arch fade normal", "Boutique studios, interiors and events."],
  ["cobalt", "Cobalt", "Corporate Bold Light Modern", "#FFFFFF #F3F6FF #0A1A5C #0A1A5C #4D5B85 #DCE2F7 #1E3FE0 #0A1A5C #FF8A00", "Plus Jakarta Sans", "Plus Jakarta Sans", 10, "split bar elevated rounded upper label none deep default rise normal", "Big-company confidence: cobalt with orange highlights."],
  ["terra", "Terra", "Property Creative Warm Light", "#F3EEE7 #FBF8F3 #2F2A25 #2F2A25 #6F655B #E0D6C8 #B5562B #3F4E4A #D9A15B", "Space Grotesk", "Work Sans", 2, "editorial line lined sharp upper number lines lines frame fade wide", "Architects and builders: earth tones, column grid."],
  ["vital", "Vital", "Health Modern Light Calm", "#F7FCFB #FFFFFF #063B3A #063B3A #4A6966 #D4EAE7 #10B981 #0EA5E9 #F59E0B", "Lexend", "Nunito Sans", 14, "split float flat pill normal center dots soft arch rise normal", "Pharmacies, clinics and fitness: fresh mint."],
  ["regent", "Regent", "Hospitality Luxury Classy Light", "#F8F5EF #FFFFFF #1F1A17 #1F1A17 #6B625A #E5DED3 #1F1A17 #8B6F47 #C2A36B", "Playfair Display", "Manrope", 0, "full line lined underline serif center none lines frame fade normal", "Hotels and fine dining: photo-led, quietly luxurious."],
  ["circuit", "Circuit", "Tech Corporate Light", "#F5F7FB #FFFFFF #101828 #101828 #5B6476 #E0E5EE #0F62FE #24A148 #F1C21B", "IBM Plex Sans", "IBM Plex Sans", 0, "split dark outline sharp normal bar grid soft default rise normal", "IT services and systems integrators: enterprise blue."],
  ["opal", "Opal", "Finance Tech Dark Modern", "#0D0F1A #151829 #070810 #ECEDF7 #9799B3 #262A44 #8B5CF6 #22D3EE #F472B6", "Outfit", "Inter", 14, "center float glass pill normal center mesh lines default rise normal", "Fintech and Web3: violet and cyan on deep blue."],
  ["heritage", "Heritage", "Warm Classy Light Corporate", "#F7F1E8 #FFFCF7 #3B2A1A #2E2015 #6F5E4E #E8DAC5 #7B4B2A #2F5D50 #C9973F", "Libre Baskerville", "Lora", 4, "split bar lined rounded serif line dots soft frame fade normal", "Family businesses and long-established brands."],
  ["apex", "Apex", "Corporate Classy Minimal Light", "#FFFFFF #F7F7F5 #111418 #111418 #5F656D #E4E4E0 #111418 #6B7280 #B08D57", "Instrument Serif", "Inter", 2, "editorial line lined underline serif line none lines frame fade wide", "Executive search and boards: black, white, brass."],
  ["crystal", "Crystal", "Corporate Modern Light Tech Calm", "#E8EEFB #FFFFFF #1B2140 #1B2140 #5B6488 #D5DCF3 #5B6CFF #FF6FB5 #3FD6C6", "Plus Jakarta Sans", "Inter", 22, "center glass glass pill normal center glass none default rise normal", "Frosted glass panels floating over soft colour: a light, iPhone-style business site."],
  ["aurora-glass", "Aurora Glass", "Tech Modern Dark Creative Bold", "#0B0F1E #1A2040 #05070F #F2F4FF #A5ADCB #2A3260 #7C8CFF #FF6FB5 #34E0C8", "Manrope", "Inter", 22, "split glass glass pill normal center glass none frame rise normal", "Dark frosted glass with northern-lights colour behind it, for tech and creative firms."],
  // ---------------- Picaffectz topic packs
  ["pz-skyline-realty", "Skyline Realty", "Property Picaffectz Light Modern", "#F9F7F5 #FFFFFF #342314 #2B1E12 #72655A #E1DBD6 #A75E1D #298E8B #D9F042", "Playfair Display", "Inter", 0, "split float elevated outline normal label none dots polaroid rise normal", "Picaffectz · property look: Skyline Realty, with the Picaffectz mark.", "ring iris wipe zoom smooth frame sway build"],
  ["pz-keystone-homes", "Keystone Homes", "Property Picaffectz Dark Modern", "#171A0F #24281B #0F1109 #F1F3ED #ACB1A0 #3C4130 #C5F04C #73E052 #68F3D2", "DM Serif Display", "DM Sans", 12, "pile glass glass sharp serif center lines sheet cut rise xwide", "Picaffectz · property look: Keystone Homes, with the Picaffectz mark.", "dot wipe lines lift progress grain float geometric"],
  ["pz-harbour-estates", "Harbour Estates", "Property Picaffectz Light Modern", "#EDF8ED #F9FDFA #143416 #122B14 #5A725B #D3DED4 #17801E #962C6C #F0DE42", "Cormorant Garamond", "Lora", 6, "typeonly boxed lined pill light line none outline glow rise wide", "Picaffectz · property look: Harbour Estates, with the Picaffectz mark.", "glow iris words offset reveal none breathe luxury"],
  ["pz-oakridge-properties", "Oakridge Properties", "Property Picaffectz Light Modern", "#F5F9F7 #FFFFFF #14341E #122B1A #5A7262 #D6E1D9 #178038 #4D8E29 #42F0ED", "Fraunces", "Inter", 2, "duo float accent rounded normal bar lines lines window rise full", "Picaffectz · property look: Oakridge Properties, with the Picaffectz mark.", "spotlight wipe wipe shine smooth none shine build"],
  ["pz-penthouse-row", "Penthouse Row", "Property Picaffectz Dark Modern", "#0F181A #1B2628 #091011 #EDF2F3 #A0AFB1 #303F41 #4CDDF0 #6252E0 #BE68F3", "Plus Jakarta Sans", "DM Sans", 4, "full glass outline underline serif number none gradient coupon rise narrow", "Picaffectz · property look: Penthouse Row, with the Picaffectz mark.", "ring iris lines zoom progress paper sway geometric"],
  ["pz-cornerstone-realty", "Cornerstone Realty", "Property Picaffectz Light Modern", "#F5F6F9 #FFFFFF #141634 #12142B #5A5C72 #D6D7E1 #1F2AAD #867E27 #42F0C4", "Playfair Display", "Lora", 16, "aurora boxed flat outline light label lines grid frame rise normal", "Picaffectz · property look: Cornerstone Realty, with the Picaffectz mark.", "none wipe words lift reveal frame float luxury"],
  ["pz-haven-and-hearth", "Haven and Hearth", "Property Picaffectz Light Modern", "#EEEDF8 #FAF9FD #191434 #16122B #5E5A72 #D5D3DE #361FAD #96732C #D342F0", "DM Serif Display", "Inter", 10, "boxed float elevated sharp normal center none slant arch rise xwide", "Picaffectz · property look: Haven and Hearth, with the Picaffectz mark.", "glow iris wipe offset smooth grain breathe build"],
  ["pz-urban-nest", "Urban Nest", "Property Picaffectz Dark Modern", "#190F1A #271B28 #100911 #F3EDF3 #B0A0B1 #403041 #EB4CF0 #E0529E #F3A968", "Cormorant Garamond", "DM Sans", 18, "panel glass glass pill serif line lines soft organic rise wide", "Picaffectz · property look: Urban Nest, with the Picaffectz mark.", "spotlight wipe none shine progress none shine geometric"],
  ["pz-landmark-lofts", "Landmark Lofts", "Property Picaffectz Light Modern", "#F9F5F6 #FFFFFF #34141B #2B1218 #725A5F #E1D6D8 #AD1F40 #2C8C96 #B355F1", "Fraunces", "Lora", 8, "colour boxed lined rounded light bar none none round rise full", "Picaffectz · property look: Landmark Lofts, with the Picaffectz mark.", "ring iris words zoom reveal vignette sway luxury"],
  ["pz-villa-verde", "Villa Verde", "Property Picaffectz Light Modern", "#F8EDED #FDF9F9 #341414 #2B1312 #725A5A #DED3D3 #AD211F #962C71 #F0B942", "Plus Jakarta Sans", "Inter", 20, "tall float accent underline normal number lines glow double rise narrow", "Picaffectz · property look: Villa Verde, with the Picaffectz mark.", "dot wipe wipe lift smooth paper float build"],
  ["pz-prime-plots", "Prime Plots", "Property Picaffectz Dark Modern", "#1A180F #28251B #110F09 #F3F2ED #B1AEA0 #413D30 #F0D24C #6CE052 #68F394", "Playfair Display", "DM Sans", 14, "editorial glass outline outline serif label none stripe leaf rise normal", "Picaffectz · property look: Prime Plots, with the Picaffectz mark.", "glow iris lines offset progress none breathe geometric"],
  ["pz-ironworks", "Ironworks Pro", "Industry Picaffectz Dark Modern", "#0F141A #1B2028 #090C11 #EDEFF3 #A0A7B1 #303741 #4C90F0 #5D52E0 #68E7F3", "Oswald", "IBM Plex Sans", 4, "overlap boxed flat sharp normal center lines panel layers rise xwide", "Picaffectz · industry look: Ironworks, with the Picaffectz mark.", "cross columns lines spot dots scanlines follow build"],
  ["pz-meridian-industrial", "Meridian Industrial", "Industry Picaffectz Light Modern", "#F1EDF8 #FBF9FD #201434 #1C122B #635A72 #D7D3DE #551FAD #468E29 #BF42F0", "Sora", "Work Sans", 16, "cinema float elevated sharp upper line none deep hex rise wide", "Picaffectz · industry look: Meridian Industrial, with the Picaffectz mark.", "square wipe letters lift skew grain float tech"],
  ["pz-forge-and-co", "Forge and Co", "Industry Picaffectz Light Modern", "#F9F5F9 #FFFFFF #34142E #2B1226 #725A6E #E1D6DF #AD1F93 #632C96 #EDF042", "Space Grotesk", "Inter", 10, "center glass glass sharp normal bar lines tint default rise full", "Picaffectz · industry look: Forge and Co, with the Picaffectz mark.", "dot columns scramble offset progress none orbit cyber"],
  ["pz-apex-engineering", "Apex Engineering", "Industry Picaffectz Dark Modern", "#1A0F15 #281B22 #11090D #F3EDF0 #B1A0A9 #413039 #F04CA9 #E08F52 #EA68F3", "Archivo Black", "IBM Plex Sans", 18, "flip boxed lined sharp upper number none dots offset rise narrow", "Picaffectz · industry look: Apex Engineering, with the Picaffectz mark.", "none wipe lines tilt dots grid sway geometric"],
  ["pz-steelcase", "Steelcase", "Industry Picaffectz Light Modern", "#F9F6F5 #FFFFFF #341B14 #2B1812 #725F5A #E1D8D6 #AD401F #2C7D96 #F0A542", "Chakra Petch", "Work Sans", 8, "centretype float accent sharp normal label lines sheet disc rise normal", "Picaffectz · industry look: Steelcase, with the Picaffectz mark.", "cross columns letters spot skew scanlines follow build"],
  ["pz-voltline-energy", "Voltline Energy", "Industry Picaffectz Light Modern", "#F8F8ED #FDFDF9 #333414 #2A2B12 #6C6D55 #DEDED3 #707314 #2C5D96 #42F0D9", "Oswald", "Inter", 20, "panel glass outline sharp upper center none outline askew rise xwide", "Picaffectz · industry look: Voltline Energy, with the Picaffectz mark.", "square wipe scramble lift progress grain float tech"],
  ["pz-hydro-dynamics", "Hydro Dynamics", "Industry Picaffectz Dark Modern", "#171A0F #24281B #0E1109 #F1F3ED #ACB1A0 #3C4130 #C2F04C #71E052 #F3D568", "Sora", "IBM Plex Sans", 14, "colour boxed flat sharp normal line lines lines polaroid rise wide", "Picaffectz · industry look: Hydro Dynamics, with the Picaffectz mark.", "dot columns lines offset dots none orbit cyber"],
  ["pz-petropoint", "PetroPoint", "Industry Picaffectz Light Modern", "#F5F9F6 #FFFFFF #143416 #122B14 #5A725C #D6E1D7 #17801F #962C6A #42F08B", "Space Grotesk", "Work Sans", 0, "tall float elevated sharp upper bar none gradient cut rise full", "Picaffectz · industry look: PetroPoint, with the Picaffectz mark.", "ring wipe none tilt skew grid sway geometric"],
  ["pz-terra-mining", "Terra Mining", "Industry Picaffectz Light Modern", "#EDF8F7 #F9FDFD #143430 #122B28 #556D6A #D3DEDD #15796E #298E3F #CB68F3", "Archivo Black", "Inter", 12, "editorial glass glass sharp normal number lines grid glow rise narrow", "Picaffectz · industry look: Terra Mining, with the Picaffectz mark.", "cross columns scramble spot progress scanlines follow build"],
  ["pz-cargo-lane", "Cargo Lane", "Industry Picaffectz Dark Modern", "#0F181A #1B2628 #091011 #EDF2F3 #A0AFB1 #303E41 #4CDBF0 #6552E0 #68F3C0", "Chakra Petch", "IBM Plex Sans", 6, "overlap boxed lined sharp upper label none slant window rise normal", "Picaffectz · industry look: Cargo Lane, with the Picaffectz mark.", "square wipe lines lift dots grain float tech"],
  ["pz-gridworks", "Gridworks", "Industry Picaffectz Light Modern", "#F5F6F9 #FFFFFF #141634 #12142B #5A5B72 #D6D7E1 #1F28AD #868027 #8D68F3", "Oswald", "Work Sans", 2, "cinema float accent sharp normal center lines soft coupon rise xwide", "Picaffectz · industry look: Gridworks, with the Picaffectz mark.", "dot columns letters offset skew none orbit cyber"],
  ["pz-foundry", "Foundry", "Factory Picaffectz Light Modern", "#F8EEED #FDFAF9 #341914 #2B1612 #725E5A #DED5D3 #AD361F #2C6196 #7CF042", "Anton", "Work Sans", 8, "center glass flat outline upper line none none frame rise wide", "Picaffectz · factory look: Foundry, with the Picaffectz mark.", "dot wipe letters zoom skew halftone sway geometric"],
  ["pz-assembly-line", "Assembly Line", "Factory Picaffectz Light Modern", "#F9F9F5 #FFFFFF #343314 #2B2A12 #6D6C55 #E1E0D6 #737014 #964C2C #F36884", "Oswald", "IBM Plex Sans", 20, "flip boxed outline sharp normal bar lines glow arch rise full", "Picaffectz · factory look: Assembly Line, with the Picaffectz mark.", "none counter lines tilt dots grain shine build"],
  ["pz-mill-and-loom", "Mill and Loom", "Factory Picaffectz Dark Modern", "#121A0F #1E281B #0B1109 #EEF3ED #A4B1A0 #344130 #72F04C #52E0BF #68F3A4", "Alfa Slab One", "Karla", 14, "centretype float lined outline upper number none stripe organic rise narrow", "Picaffectz · factory look: Mill and Loom, with the Picaffectz mark.", "cross wipe scramble magnetic progress none ripple retro"],
  ["pz-castwell", "Castwell", "Factory Picaffectz Light Modern", "#F5F9F6 #FFFFFF #143414 #122B13 #5A725A #D6E1D6 #178018 #962C94 #4296F0", "Archivo Black", "Work Sans", 0, "split glass accent sharp normal label lines panel round rise normal", "Picaffectz · factory look: Castwell, with the Picaffectz mark.", "blend counter letters offset skew none follow tech"],
  ["pz-precision-works", "Precision Works", "Factory Picaffectz Light Modern", "#EDF8F6 #F9FDFC #14342E #122B26 #556D68 #D3DEDC #157967 #962C74 #7FF042", "Bebas Neue", "IBM Plex Sans", 12, "pile boxed flat outline upper center none deep double rise xwide", "Picaffectz · factory look: Precision Works, with the Picaffectz mark.", "dot wipe lines zoom dots halftone sway geometric"],
  ["pz-polymer-plant", "Polymer Plant", "Factory Picaffectz Dark Modern", "#0F131A #1B2028 #090C11 #EDEFF3 #A0A6B1 #303641 #4C8BF0 #6252E0 #8F68F3", "Anton", "Karla", 6, "typeonly float outline sharp normal line lines tint leaf rise wide", "Picaffectz · factory look: Polymer Plant, with the Picaffectz mark.", "square counter scramble tilt progress grain shine build"],
  ["pz-textile-house", "Textile House", "Factory Picaffectz Light Modern", "#F5F6F9 #FFFFFF #141834 #12162B #5A5D72 #D6D7E1 #1F32AD #738627 #F042B0", "Oswald", "Work Sans", 2, "duo glass lined outline upper bar none dots layers rise full", "Picaffectz · factory look: Textile House, with the Picaffectz mark.", "cross wipe letters magnetic skew scanlines ripple retro"],
  ["pz-packwell", "Packwell", "Factory Picaffectz Light Modern", "#F4EDF8 #FCF9FD #291434 #23122B #6A5A72 #DBD3DE #7E1FAD #2C2C96 #4299F0", "Alfa Slab One", "IBM Plex Sans", 4, "full boxed accent sharp normal number lines sheet hex rise narrow", "Picaffectz · factory look: Packwell, with the Picaffectz mark.", "blend counter none offset dots none follow tech"],
  ["pz-bolt-and-beam", "Bolt and Beam", "Factory Picaffectz Dark Modern", "#1A0F15 #281B22 #11090D #F3EDF0 #B1A0A9 #413039 #F04CA4 #E09452 #F37B68", "Archivo Black", "Karla", 16, "aurora float flat outline upper label none outline default rise normal", "Picaffectz · factory look: Bolt and Beam, with the Picaffectz mark.", "dot wipe scramble zoom progress halftone sway geometric"],
  ["pz-kiln-works", "Kiln Works", "Factory Picaffectz Light Modern", "#F9F5F7 #FFFFFF #34141D #2B1219 #725A61 #E1D6D9 #AD1F47 #298E72 #CAF042", "Bebas Neue", "Work Sans", 10, "boxed glass outline sharp normal center lines lines offset rise xwide", "Picaffectz · factory look: Kiln Works, with the Picaffectz mark.", "square counter letters tilt skew none shine build"],
  ["pz-press-floor", "Press Floor", "Factory Picaffectz Dark Modern", "#1A150F #28211B #110D09 #F3F0ED #B1A9A0 #413830 #F0A14C #52DEE0 #F368C2", "Anton", "IBM Plex Sans", 18, "flip boxed lined outline upper line none gradient disc rise wide", "Picaffectz · factory look: Press Floor, with the Picaffectz mark.", "none wipe lines magnetic dots scanlines ripple retro"],
  ["pz-pixel-and-pitch", "Pixel and Pitch", "Agency Picaffectz Light Modern", "#F8F5F9 #FFFFFF #2C1434 #25122B #6C5A72 #DED6E1 #8A1FAD #342C96 #F042E1", "Bricolage Grotesque", "DM Sans", 12, "centretype float accent pill upper bar lines grid askew rise full", "Picaffectz · agency look: Pixel and Pitch, with the Picaffectz mark.", "ring curtain flip magnetic reveal aurora orbit geometric"],
  ["pz-brandhouse", "Brandhouse", "Agency Picaffectz Dark Modern", "#1A0F14 #281B20 #11090C #F3EDEF #B1A0A7 #413037 #F04C96 #E0A052 #BEF368", "Unbounded", "Manrope", 6, "split glass outline pill normal number none slant polaroid rise narrow", "Picaffectz · agency look: Brandhouse, with the Picaffectz mark.", "blend iris wave shine ring grain ripple studio"],
  ["pz-studio-nine", "Studio Nine", "Agency Picaffectz Light Modern", "#F9F7F5 #FFFFFF #341F14 #2B1B12 #72625A #E1DAD6 #AD511F #2C7196 #F04C64", "Syne", "Instrument Sans", 2, "pile boxed flat pill light label lines soft cut rise normal", "Picaffectz · agency look: Studio Nine, with the Picaffectz mark.", "trail columns letters spot reveal halftone sparkle playful"],
  ["pz-campaign-co", "Campaign Co", "Agency Picaffectz Light Modern", "#F8F3ED #FDFCF9 #342714 #2B2112 #72685A #DEDAD3 #93631A #2C8C96 #F0E442", "Outfit", "DM Sans", 4, "typeonly float elevated pill upper center none none glow rise xwide", "Picaffectz · agency look: Campaign Co, with the Picaffectz mark.", "glow portal words tilt ring grid morph cyber"],
  ["pz-signal-agency", "Signal Agency", "Agency Picaffectz Dark Modern", "#151A0F #22281B #0E1109 #F0F3ED #AAB1A0 #3A4130 #AFF04C #60E052 #68D2F3", "Space Grotesk", "Manrope", 16, "duo glass glass pill normal line lines glow window rise wide", "Picaffectz · agency look: Signal Agency, with the Picaffectz mark.", "spotlight split scramble magnetic reveal none follow retro"],
  ["pz-motion-garage", "Motion Garage", "Agency Picaffectz Light Modern", "#F5F9F6 #FFFFFF #14341A #122B17 #5A725F #D6E1D8 #17802C #962C5D #76F042", "Bricolage Grotesque", "Instrument Sans", 10, "full boxed lined pill light bar none stripe coupon rise full", "Picaffectz · agency look: Motion Garage, with the Picaffectz mark.", "ring curtain flip shine ring none orbit geometric"],
  ["pz-growthlab", "Growthlab", "Agency Picaffectz Light Modern", "#EDF8F2 #F9FDFB #143422 #122B1D #556D60 #D3DED8 #157942 #3F8E29 #42F0CA", "Unbounded", "DM Sans", 18, "aurora float accent pill upper number lines panel frame rise narrow", "Picaffectz · agency look: Growthlab, with the Picaffectz mark.", "blend iris wave spot reveal grain ripple studio"],
  ["pz-copy-and-craft", "Copy and Craft", "Agency Picaffectz Dark Modern", "#0F171A #1B2428 #090F11 #EDF1F3 #A0ADB1 #303C41 #4CC7F0 #7552E0 #F368E7", "Syne", "Manrope", 8, "boxed glass outline pill normal label none deep arch rise normal", "Picaffectz · agency look: Copy and Craft, with the Picaffectz mark.", "trail columns none tilt ring halftone sparkle playful"],
  ["pz-orbit-creative", "Orbit Creative", "Agency Picaffectz Light Modern", "#F6F5F9 #FFFFFF #151434 #14122B #5B5A72 #D6D6E1 #261FAD #828627 #4290F0", "Outfit", "Instrument Sans", 20, "panel boxed flat pill light center lines tint organic rise xwide", "Picaffectz · agency look: Orbit Creative, with the Picaffectz mark.", "none portal words magnetic reveal grid morph cyber"],
  ["pz-neon-desk", "Neon Desk", "Agency Picaffectz Dark Modern", "#120F1A #1E1B28 #0B0911 #EEEDF3 #A5A0B1 #353041 #9268F3 #E0C452 #C068F3", "Space Grotesk", "DM Sans", 14, "colour float elevated pill upper line none dots round rise wide", "Picaffectz · agency look: Neon Desk, with the Picaffectz mark.", "spotlight split scramble shine ring none follow retro"],
  ["pz-bluebird-agency", "Bluebird Agency", "Agency Picaffectz Light Modern", "#F8EDF7 #FDF9FD #341431 #2B1228 #725A70 #DED3DD #AD1F9F #962C56 #F0E442", "Bricolage Grotesque", "Manrope", 0, "tall glass glass pill normal bar lines sheet double rise full", "Picaffectz · agency look: Bluebird Agency, with the Picaffectz mark.", "ring curtain flip spot reveal aurora orbit geometric"],
  ["pz-scholars-hall", "Scholars Hall", "Education Picaffectz Dark Modern", "#0F1A14 #1B2821 #09110D #EDF3F0 #A0B1A8 #304138 #4CF09E #5299E0 #C5F368", "Lexend", "Nunito Sans", 16, "editorial boxed lined pill normal center none outline leaf rise narrow", "Picaffectz · education look: Scholars Hall, with the Picaffectz mark.", "ring counter wave zoom reveal vignette halo celestial"],
  ["pz-campus", "Campus", "Education Picaffectz Light Modern", "#F5F8F9 #FFFFFF #142A34 #12232B #5A6B72 #D6DDE1 #1B749A #964C2C #7B7FF4", "Fraunces", "Mulish", 10, "overlap float accent rounded serif bar lines lines layers rise normal", "Picaffectz · education look: Campus, with the Picaffectz mark.", "glow iris wipe lift smooth none breathe nature"],
  ["pz-mentor-academy", "Mentor Academy", "Education Picaffectz Light Modern", "#EEEDF8 #FAF9FD #171434 #15122B #5C5A72 #D4D3DE #2D1FAD #966C2C #F04288", "Young Serif", "Figtree", 18, "cinema glass outline pill normal number none gradient hex rise xwide", "Picaffectz · education look: Mentor Academy, with the Picaffectz mark.", "cross counter words tilt reveal paper float playful"],
  ["pz-bright-minds", "Bright Minds", "Education Picaffectz Dark Modern", "#130F1A #1F1B28 #0C0911 #EFEDF3 #A6A0B1 #363041 #9461F2 #CB52E0 #68D9F3", "Libre Baskerville", "Nunito Sans", 8, "center boxed flat rounded serif label lines grid default rise wide", "Picaffectz · education look: Bright Minds, with the Picaffectz mark.", "dot iris lines shine smooth grain sparkle studio"],
  ["pz-tutorials", "Tutorials", "Education Picaffectz Light Modern", "#F9F5F9 #FFFFFF #34142F #2B1227 #725A6F #E1D6DF #AD1F98 #298E5A #F04262", "Figtree", "Mulish", 20, "aurora float elevated pill normal center none slant offset rise full", "Picaffectz · education look: Tutorials, with the Picaffectz mark.", "ring counter wave zoom reveal vignette halo geometric"],
  ["pz-alma-institute", "Alma Institute", "Education Picaffectz Light Modern", "#F8EDED #FDF9F9 #341415 #2B1214 #725A5B #DED3D4 #AD1F26 #962C78 #A2F042", "Lexend", "Figtree", 14, "boxed glass glass rounded serif bar lines soft disc rise narrow", "Picaffectz · education look: Alma Institute, with the Picaffectz mark.", "glow iris wipe lift smooth none breathe celestial"],
  ["pz-learnly", "Learnly", "Education Picaffectz Dark Modern", "#1A110F #281D1B #110A09 #F3EEED #B1A3A0 #413330 #F06D4C #C4E052 #F368EE", "Fraunces", "Nunito Sans", 0, "panel boxed lined pill normal number none none askew rise normal", "Picaffectz · education look: Learnly, with the Picaffectz mark.", "none counter words tilt reveal paper float nature"],
  ["pz-chalk-and-slate", "Chalk and Slate", "Education Picaffectz Light Modern", "#F9F9F5 #FFFFFF #343414 #2B2B12 #6D6D55 #E1E1D6 #737314 #2C2C96 #7CF042", "Young Serif", "Mulish", 12, "colour float accent rounded serif label lines glow polaroid rise xwide", "Picaffectz · education look: Chalk and Slate, with the Picaffectz mark.", "dot iris none shine smooth grain sparkle playful"],
  ["pz-coaching-hub", "Coaching Hub", "Education Picaffectz Dark Modern", "#111A0F #1D281B #0A1109 #EEF3ED #A3B1A0 #334130 #6DF04C #7C52E0 #68C9F3", "Libre Baskerville", "Figtree", 6, "tall glass outline pill normal center none stripe cut rise wide", "Picaffectz · education look: Coaching Hub, with the Picaffectz mark.", "ring counter wave zoom reveal none halo studio"],
  ["pz-open-classroom", "Open Classroom", "Education Picaffectz Light Modern", "#EDF8ED #F9FDF9 #143415 #122B14 #5A725B #D3DED4 #17801C #298E61 #F0DB42", "Figtree", "Nunito Sans", 2, "editorial boxed flat rounded serif bar lines panel glow rise full", "Picaffectz · education look: Open Classroom, with the Picaffectz mark.", "glow iris wipe lift smooth none breathe geometric"],
  ["pz-ivy-coaching", "Ivy Coaching", "Education Picaffectz Light Modern", "#F5F9F9 #FFFFFF #14342F #122B27 #5A726F #D6E1DF #15796A #963F2C #4296F0", "Lexend", "Mulish", 4, "overlap float elevated pill normal number none deep window rise narrow", "Picaffectz · education look: Ivy Coaching, with the Picaffectz mark.", "cross counter words tilt reveal paper float celestial"],
];

const lumHex = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  const v = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
/** The health, fitness and wellness themes come last, so existing theme codes (B-xx) never move. */
const ROWS: Row[] = [...BASE_ROWS, ...HEALTH_ROWS, ...TYPE_ROWS];
const NO_FX = Object.fromEntries(FX_KEYS.map((k) => [k, "none"])) as Theme["fx"];

export type BizTheme = Theme & { biz: { bands: string }; world?: string };
/** The themes from the rows above (the events catalogue builds on these). */
const fromRow = ([slug, name, tags, cols, display, body, radius, style, blurb, extra]: Row): BizTheme => {
  const c = cols.split(" "), s = style.split(" ");
  if (c.length !== 9 || s.length !== 11) throw new Error("Bad business theme row: " + slug);
  const [layout, nav, cards, buttons, heading, shead, pattern, bands, heroArt, motionStyle, width] = s;
  const x = extra ? extra.split(" ") : [];
  if (extra && x.length !== 8) throw new Error("Bad business theme extras: " + slug);
  return {
    id: "biz-" + slug, name, tags: [...new Set([...tags.split(" "), ...(TYPE_OF["biz-" + slug] || [])])], dark: lumHex(c[0]) < 0.2, blurb,
    colors: { bg: c[0], surface: c[1], deep: c[2], text: c[3], soft: c[4], line: c[5], c1: c[6], c2: c[7], c3: c[8] },
    display, body, radius,
    style: { layout, heroArt, nav, cards, buttons, motionStyle, pattern, ornament: "none", heading, shead, width },
    portfolio: { about: "bento", skills: "cube", work: "deck", glow: false, network: false, three: false, ticker: false },
    store: { grid: "auto", product: "classic" },
    fx: x.length ? { cursor: x[0], loader: x[1], textfx: x[2], hoverfx: x[3], scrollfx: x[4], overlay: x[5] } : NO_FX,
    motif: x[7] || "geometric", kit: "classic", ...(x[6] ? { herofx: x[6] } : {}), biz: { bands },
  };
};
export const BIZ_BASE_THEMES: BizTheme[] = ROWS.map(fromRow);

// Two business themes never share the same colours: a later one with an earlier one's palette gets its accents turned
// round the colour wheel (fonts, layout and its code stay the same).
{
  const pal = (t: BizTheme) => Object.values(t.colors).join(" "), seen = new Set<string>();
  for (const t of BIZ_BASE_THEMES) {
    for (let n = 1; seen.has(pal(t)) && n < 12; n++) {
      const c = t.colors, d = 26 * n * (n % 2 ? 1 : -1), c1 = spin(c.c1, d);
      if (contrast(c1, c.bg) >= 3) t.colors = { ...c, c1, c2: spin(c.c2, d), c3: spin(c.c3, d) };
    }
    seen.add(pal(t));
  }
}
const slugOf = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
/** A Neumorphism and a Spatial UI theme for every kind of business, built on that kind's first theme. They come last, so
 *  the existing codes (B-xx) never move. */
const LOOK_USED = new Set<number>();
const LOOK_THEMES: BizTheme[] = BIZ_TYPES.flatMap((type) => {
  const first = BIZ_BASE_THEMES.find((t) => t.tags.includes(type)) || BIZ_BASE_THEMES[0], [h0, sat] = hueOf(first.colors.c1);
  // kinds that share a first theme would get the same Neumorphism / Spatial UI colours: move the accent until it is their own
  let h = h0; for (let n = 0; LOOK_USED.has(Math.round(h / 6)) && n < 60; n++) h = (h0 + (n % 2 ? -1 : 1) * 6 * Math.ceil((n + 1) / 2) + 360) % 360;
  LOOK_USED.add(Math.round(h / 6));
  const S = Math.round(Math.max(45, Math.min(85, sat * 80))), base = h === h0 ? first : { ...first, colors: { ...first.colors, c1: hsl(h, S, 46), c2: hsl(h + 40, S - 10, 42) } };
  return (["neu", "spatial"] as const).map((l) => lookTheme(base, l, `biz-${l}-${slugOf(type)}`, `${type} · ${l === "neu" ? "Neumorphism" : "Spatial UI"}`, [type], l === "spatial" ? true : base.dark));
});
/** The twenty UI styles (assets/uistyles.js) for every kind of business: "Legal · Bento", "Spa · Glassmorphism" … Each
 *  takes its accent hue and fonts from that kind's own themes, and no two themes of one style share an accent, so nothing
 *  repeats across kinds. With each kind's Neumorphism and Spatial UI themes above, every kind has all 22 styles.
 *  They come last, so the older codes never move. */
const UI_THEMES: BizTheme[] = (() => {
  const used: Record<string, Set<number>> = {}, out: BizTheme[] = [];
  BIZ_TYPES.forEach((kind, ki) => {
    const mine = BIZ_BASE_THEMES.filter((t) => t.tags.includes(kind)), bases = mine.length ? mine : BIZ_BASE_THEMES;
    UI_STYLES.forEach((st, si) => {
      const base = bases[(si * 3 + ki) % bases.length], [h0, sat] = hueOf(base.colors.c1), seen = (used[st.key] ||= new Set());
      let h = h0; for (let n = 0; seen.has(Math.round(h / 4)) && n < 90; n++) h = (h0 + (n % 2 ? -1 : 1) * 4 * Math.ceil((n + 1) / 2) + 360) % 360;
      seen.add(Math.round(h / 4));
      const display = DISPLAY_FONTS.includes(base.display) ? base.display : "Plus Jakarta Sans", body = BODY_FONTS.includes(base.body) ? base.body : "Inter";
      const u = uiKindSpec("biz", st, kind, slugOf(kind), ki + si, h, Math.max(0.55, Math.min(1.1, sat * 1.25)), display, body);
      out.push({
        id: u.id, name: u.name, tags: u.tags, dark: u.dark, blurb: u.blurb, colors: u.colors, display: u.display, body: u.body, radius: u.radius,
        style: u.style, portfolio: { about: "bento", skills: "cube", work: "deck", glow: false, network: false, three: false, ticker: false },
        store: { grid: "auto", product: "classic" }, fx: u.fx, motif: u.motif, kit: "classic", look: u.look, biz: { bands: u.bands },
      });
    });
  });
  return out;
})();
/** Two 3D world themes for every kind of business: a place that suits it (a café for a café, a stage for events), each at
 *  its own time of day. The page floats over the world as glass panels; the colours are the kind's own accent on a light
 *  (day) or dark (dusk, night) glass. They come last, so the older codes never move. */
const WORLD_OF: Record<string, string> = {
  Restaurant: "cafe-night city-dusk", "Café": "cafe-day garden-dusk", Bakery: "cafe-dusk interior-day", Catering: "garden-night stage-dusk", Hotel: "ocean-dusk mountains-night",
  Retail: "shop-day city-night", Boutique: "shop-dusk interior-night", Grocery: "shop-night nature-day", Pharmacy: "clinic-day city-day", Jewellery: "space-night interior-dusk",
  Electronics: "tech-night shop-day", Furniture: "interior-day workshop-dusk", Salon: "interior-dusk garden-day", Spa: "nature-dusk ocean-day", Gym: "gym-night city-day",
  Clinic: "clinic-day garden-dusk", Hospital: "clinic-night city-day", Dental: "clinic-dusk interior-day", School: "library-day nature-day", Coaching: "library-dusk stage-day",
  Tutoring: "library-night studio-day", Consulting: "city-day studio-dusk", Legal: "library-dusk city-night", Accounting: "studio-day city-dusk", Marketing: "tech-day stage-night",
  Agency: "studio-night city-night", Design: "studio-dusk space-night", Photography: "studio-night mountains-dusk", Studio: "stage-night studio-day", Events: "stage-night garden-night",
  Wedding: "garden-dusk ocean-dusk", Travel: "mountains-day ocean-day", Logistics: "city-night workshop-day", Transport: "city-dusk mountains-day", RealEstate: "city-day interior-dusk",
  Construction: "workshop-day city-dusk", Interiors: "interior-day interior-night", Manufacturing: "workshop-night tech-day", Textile: "workshop-dusk shop-day", Handicrafts: "workshop-day garden-dusk",
  Agriculture: "nature-day mountains-dusk", Dairy: "nature-dusk garden-day", Software: "tech-night space-night", SaaS: "tech-day space-dusk", IT: "tech-dusk city-night",
  Insurance: "city-day nature-day", Finance: "city-night tech-day", Automobile: "workshop-night city-night", Repair: "workshop-dusk tech-night", Cleaning: "interior-day clinic-day",
  Laundry: "interior-dusk shop-day", Printing: "studio-day workshop-dusk", Florist: "garden-day garden-night", Petcare: "nature-day garden-dusk", NGO: "nature-dusk city-day",
  Freelancer: "studio-dusk ocean-dusk", Blogger: "studio-night library-day", Creator: "stage-dusk space-night", Gaming: "space-night tech-night", Music: "stage-night studio-dusk",
};
const WORLD_THEMES: BizTheme[] = (() => {
  const used = new Set<string>(), out: BizTheme[] = [], sceneName = Object.fromEntries(WORLD_SCENES);
  BIZ_TYPES.forEach((kind, ki) => {
    const mine = BIZ_BASE_THEMES.filter((t) => t.tags.includes(kind)), bases = mine.length ? mine : BIZ_BASE_THEMES;
    (WORLD_OF[kind] || "city-dusk nature-day").split(" ").forEach((w, wi) => {
      const [scene, tod] = w.split("-"), base = bases[(ki + wi * 2) % bases.length], dark = tod !== "day";
      // no two world themes share a scene, time and accent
      let [h, sat] = hueOf(base.colors.c1); for (let n = 0; used.has(`${w}:${Math.round(h / 10)}`) && n < 36; n++) h = (h + 10 * (n % 2 ? -n : n) + 720) % 360;
      used.add(`${w}:${Math.round(h / 10)}`);
      const S = Math.round(Math.max(55, Math.min(88, sat * 90)));
      const colors = dark
        ? { bg: hsl(h, 30, 7), surface: hsl(h, 28, 12), deep: hsl(h, 35, 4), text: "#F3F5FA", soft: "#B7BECD", line: hsl(h, 20, 24), c1: hsl(h, S, 62), c2: hsl(h + 38, S - 8, 64), c3: hsl(h - 50, S - 12, 60) }
        : { bg: hsl(h, 30, 96), surface: "#FFFFFF", deep: hsl(h, 40, 12), text: hsl(h, 30, 10), soft: hsl(h, 12, 38), line: hsl(h, 18, 86), c1: hsl(h, S, 40), c2: hsl(h + 38, S - 8, 42), c3: hsl(h - 50, S - 12, 44) };
      const display = DISPLAY_FONTS.includes(base.display) ? base.display : "Plus Jakarta Sans", body = BODY_FONTS.includes(base.body) ? base.body : "Inter";
      const place = sceneName[scene], time = tod === "day" ? "by day" : tod === "dusk" ? "at dusk" : "at night";
      out.push({
        id: `biz-world-${slugOf(kind)}-${wi + 1}`, name: `${kind} · 3D ${place}`, tags: [kind, "3D world", "Immersive", "Modern", dark ? "Dark" : "Light"], dark,
        blurb: `${kind}: a real-time 3D ${place.toLowerCase()} ${time} behind the page. The camera travels through it as visitors scroll, it leans with the pointer, and labelled spots in the world jump to each section.`,
        colors, display, body, radius: 18,
        style: { layout: "split", nav: "glass", cards: "glass", buttons: "pill", heading: base.style.heading === "serif" ? "serif" : "normal", shead: "label", pattern: "none", heroArt: "default", motionStyle: "fade", width: "normal" } as BizTheme["style"],
        portfolio: { about: "bento", skills: "cube", work: "deck", glow: false, network: false, three: false, ticker: false },
        store: { grid: "auto", product: "classic" }, fx: { cursor: "none", loader: "none", textfx: "words", hoverfx: "lift", scrollfx: "none", overlay: "none" } as unknown as BizTheme["fx"],
        motif: base.motif, kit: "classic", look: "world", world: w, biz: { bands: "none" },
      } as BizTheme);
    });
  });
  return out;
})();
/** Indian-made looks (themes/indian.ts), each on a different kind of business's theme. They come last, so the codes never move. */
const INDIAN_BIZ: BizTheme[] = INDIAN_LOOKS.map((s, i) => {
  const kin = BIZ_BASE_THEMES.filter((t) => t.tags.includes(s.biz)), n = INDIAN_LOOKS.slice(0, i).filter((x) => x.biz === s.biz).length;
  const base = kin.length ? kin[(n * 3 + i) % kin.length] : spreadPick(BIZ_BASE_THEMES, i, 23, 5);
  return indianTheme(base, s, `biz-in-${s.key}`, s.name, kin.length ? [s.biz] : []);
});
/** The Effortless genre (themes/effortless.ts): 50 simple, modern business looks with calm cards, bands and gentle motion.
 *  Last, so the existing codes (B-xx) never move. */
const EFF_ROWS: Row[] = EFF.map((e) => {
  const i = e.i, o = (k: string) => BIZ_AXES[k].options;
  const style = [
    pick(o("layout"), ["split", "center", "editorial", "pile", "flip"], i, 3), pick(o("nav"), ["bar", "float", "line", "center", "pills", "glass"], i, 1, 2),
    pick(o("cards"), ["outline", "flat", "elevated", "glass", "lined", "accent"], i, 5, 1), pick(o("buttons"), ["pill", "rounded", "outline", "underline"], i, 1, 1),
    pick(o("heading"), ["normal", "serif", "light"], i, 1, 1), pick(o("shead"), ["label", "line", "center", "bar"], i, 3, 2), pick(o("pattern"), ["none", "tint", "paper", "linen"], i, 3),
    pick(o("bands"), ["soft", "none", "lines", "tint", "gradient", "glow", "dots"], i, 2, 3), pick(o("heroArt"), ["default", "frame", "round", "arch", "offset", "double"], i, 5, 2),
    pick(o("motionStyle"), ["fade", "rise"], i, 1), pick(o("width"), ["normal", "wide", "narrow"], i, 1, 2),
  ].join(" ");
  return ["eff-" + e.slug, e.name, e.tags.join(" "), Object.values(e.colors).join(" "), e.display, e.body, e.radius, style, e.blurb];
});
export const BIZ_THEMES: BizTheme[] = [...BIZ_BASE_THEMES, ...LOOK_THEMES, ...UI_THEMES, ...WORLD_THEMES, ...INDIAN_BIZ, ...EFF_ROWS.map(fromRow)].map((t) => ({ ...t }));
/** What makes a business theme's layout its own (colours and fonts aside). */
export const bizSignature = (t: BizTheme) => [t.look, (t as { world?: string }).world || "", t.style.layout, t.style.heroArt, t.style.nav, t.style.cards, t.style.buttons, t.style.heading, t.style.shead, t.biz?.bands || "", t.style.width].join(" ");
// No two business themes share a layout: later look-alikes get a different frame, menu bar, section titles, cards…
diversify(BIZ_THEMES, bizSignature, [knob<BizTheme>("style", "heroArt", BIZ_AXES.heroArt.options.map(([v]) => v)), knob<BizTheme>("style", "nav", BIZ_AXES.nav.options.map(([v]) => v)),
  knob<BizTheme>("style", "shead", BIZ_AXES.shead.options.map(([v]) => v)), knob<BizTheme>("style", "cards", BIZ_AXES.cards.options.map(([v]) => v)), knob<BizTheme>("biz", "bands", BIZ_AXES.bands.options.map(([v]) => v)),
  knob<BizTheme>("style", "heading", BIZ_AXES.heading.options.map(([v]) => v)), knob<BizTheme>("style", "buttons", BIZ_AXES.buttons.options.map(([v]) => v))]);

/** Stable IDs for business themes: B-01 … in the order above. Add new themes at the end only. */
tagAnimated(BIZ_THEMES);
export const BIZ_CODES: Record<string, string> = Object.fromEntries(BIZ_THEMES.map((t, i) => [t.id, "B-" + String(i + 1).padStart(2, "0")]));
export const isBizTheme = (id: string) => id.startsWith("biz-");

/** Business content.theme values for a theme. */
export function businessThemeValues(t: Theme): Record<string, unknown> {
  const c = t.colors, s = t.style, bt = t as Partial<BizTheme>;
  return {
    bg: c.bg, surface: c.surface, deep: c.deep, text: c.text, soft: c.soft, line: c.line, c1: c.c1, c2: c.c2, c3: c.c3,
    fontDisplay: t.display, fontBody: t.body, radius: t.radius, preset: t.id,
    look: t.look === "world" ? "world" : lookOk(t.look, true), world: t.look === "world" ? worldOk((t as { world?: string }).world) || "city-dusk" : "", layout: BIZ_AXES.layout.options.some(([v]) => v === s.layout) ? s.layout : "split",
    heroArt: BIZ_AXES.heroArt.options.some(([v]) => v === s.heroArt) ? s.heroArt : "default", nav: BIZ_AXES.nav.options.some(([v]) => v === s.nav) ? s.nav : "bar",
    cards: BIZ_AXES.cards.options.some(([v]) => v === s.cards) ? s.cards : "outline",
    buttons: BIZ_AXES.buttons.options.some(([v]) => v === s.buttons) ? s.buttons : "rounded",
    heading: BIZ_AXES.heading.options.some(([v]) => v === s.heading) ? s.heading : "normal",
    shead: BIZ_AXES.shead.options.some(([v]) => v === s.shead) ? s.shead : "label",
    pattern: BIZ_AXES.pattern.options.some(([v]) => v === s.pattern) ? s.pattern : "none",
    bands: bt.biz?.bands || "soft", motionStyle: s.motionStyle === "none" ? "none" : s.motionStyle === "fade" ? "fade" : "rise", width: BIZ_AXES.width.options.some(([v]) => v === s.width) ? s.width : "normal",
    ...t.fx, ...(t.herofx ? { herofx: t.herofx } : {}), ...(t.motif !== "geometric" ? { motif: t.motif } : {}), introBg: c.deep, introFg: onColor(c.deep), ...themeAnimValues(t),
  };
}
