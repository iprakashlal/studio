// The DIY Studio page's own look, wording, question order and background: what may be saved, in one place.
// The Studio cleans a setting with this before saving it, and the Studio's database cleans it again before handing it to a
// signed-out visitor's page. Both use this one file, so a setting the Studio can save is one a visitor receives.
// (No imports: the database Worker bundles this file too.)

/** The page's own wording: key → [what it is, the standard text]. {brand} is the page's name. */
export const DIY_WORDS = {
  welcome: ["Welcome message", "Welcome 👋 I'm the {brand} design assistant. Answer a few quick questions and your website takes shape as we go. It's only a preview."],
  typeOwn: ["Line above the first answer box", "or type your own"],
  writing: ["While the text is being written", "Writing a short line about each of your topics…"],
  readyTitle: ["Heading when the preview is ready", "Your preview is ready"],
  readyText: ["Text under that heading", "It isn't published. Connect with us to finish it together: your own photos, your address on the web, payment and any extra features."],
  viewBtn: ["Button: open the preview", "View my preview"],
  connectBtn: ["Button: get in touch", "Connect with Picaffectz"],
  anotherBtn: ["Button: start a new design", "Design another"],
  footnote: ["Small line under the buttons", "Preview only. Nothing is published or charged."],
  previewBtn: ["Header button: preview", "Preview"],
  restartBtn: ["Header button: start again", "Start again"],
  skipBtn: ["Button: skip a question", "Skip"],
  stBasic: ["Steps strip: 1st stage", "Basic info"],
  stLook: ["Steps strip: 2nd stage", "Look"],
  stDetails: ["Steps strip: 3rd stage", "Details"],
  stContact: ["Steps strip: 4th stage", "Contact"],
  stPreview: ["Steps strip: last stage", "Preview"],
} as const;
export type DiyWord = keyof typeof DIY_WORDS;
/** Fonts the page can use (all served by Google Fonts, like the Studio's own). */
export const DIY_FONTS = ["Manrope", "Inter", "DM Sans", "Plus Jakarta Sans", "Figtree", "Outfit", "Sora", "Space Grotesk", "Work Sans", "Nunito Sans", "Poppins", "IBM Plex Sans", "Bricolage Grotesque", "Syne", "Unbounded", "Fraunces", "Playfair Display", "DM Serif Display", "Lora", "Source Serif 4"];

/** The shapes the chat's messages can take. */
export const DIY_BUBBLES: [string, string][] = [["", "Soft (standard)"], ["round", "Rounded pill"], ["square", "Square"], ["tail", "Speech bubble with a tail"], ["outline", "Outlined"], ["glass", "Frosted glass"], ["minimal", "Minimal (assistant as plain text)"], ["bar", "Card with an accent bar"], ["crayon", "Crayon drawing"], ["sketch", "Pen sketch"], ["tech", "Technical drawing"]];
export type DiyUi = {
  /** Colour palettes on: the whole colour scheme comes from one ready-made palette (its id), not from colours picked one by one. */
  pal?: boolean; palette?: string;
  /** The chat sits in a framed panel; a strip of stages shows above it; soft glows of colour lie behind the page. */
  frame?: boolean; steps?: boolean; aura?: boolean; flow?: "focus";
  /** A moving, glowing border on the messages, the answer box and the main buttons; its second colour (the first is the accent) and its speed. */
  glowBub?: boolean; glowField?: boolean; glowBtn?: boolean; glow2?: string; glowSpeed?: "slow" | "fast"; /** The top bar's colour and the buttons' colour (each its own; left out, they follow the page and the accent). */ header?: string; btn?: string; /** The colour of the boxes a visitor types in. */ field?: string; /** The colour of the choices a visitor taps (the pills). */ chip?: string; /** The shape of the chat's messages (see DIY_BUBBLES). */ bubble?: string; /** A whole look to start from (see diypresets.ts); everything set here is put on over it. */ preset?: string; mode?: "light" | "dark"; accent?: string; font?: string; head?: string; radius?: "sharp" | "round"; width?: "narrow" | "wide"; logo?: string; name?: string; tag?: string };
/** The page's own background and text: the same choices a website's section has (drawn by the same script, fx.js). Pictures are
 *  small data: URLs or https addresses; a video is a link (YouTube, Vimeo or a video file's address). */
export type DiyBg = {
  on?: boolean; kind?: "" | "image" | "slides" | "video" | "anim" | "pattern" | "exploded"; color?: string; image?: string; slides?: string[]; slideSecs?: number; slideFx?: "zoom" | "slide";
  videoUrl?: string; videoOnce?: boolean; videoControls?: boolean; anim?: string; animSpeed?: "slow" | "lively"; animStrength?: number; pattern?: string;
  blur?: number; shade?: "dark" | "light"; dim?: number; text?: "light" | "dark" | "custom"; textColor?: string; font?: string; fontFor?: "head"; fontStyle?: "bold" | "light" | "italic" | "bolditalic" | "upper" | "spaced";
};
export type DiyLook = { ui?: DiyUi; words?: Partial<Record<DiyWord, string>>; qorder?: Record<string, string[]>; bg?: DiyBg };

const HEX = /^#[0-9a-f]{6}$/i, PIC = /^(data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+|https:\/\/[^\s<>"']{3,400})$/;
const tx = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[<>]/g, "").trim().slice(0, n) : "");
/** A whole number from lo to hi; anything below lo (a slider left at nothing) is no setting at all. */
const num = (v: unknown, lo: number, hi: number) => (Number.isFinite(+(v as any)) && v !== "" && v != null && +(v as any) >= lo ? Math.min(hi, Math.round(+(v as any))) : undefined);

/** Only what is known and well-formed is kept; anything else is dropped. */
export function cleanDiyLook(x: any): DiyLook {
  const o: DiyLook = {}; if (!x || typeof x !== "object") return o;
  if (x.ui && typeof x.ui === "object") {
    const s = x.ui, u: DiyUi = {};
    if (s.mode === "light" || s.mode === "dark") u.mode = s.mode;
    if (typeof s.accent === "string" && HEX.test(s.accent)) u.accent = s.accent.toLowerCase();
    if (typeof s.header === "string" && HEX.test(s.header)) u.header = s.header.toLowerCase(); if (typeof s.btn === "string" && HEX.test(s.btn)) u.btn = s.btn.toLowerCase(); if (typeof s.field === "string" && HEX.test(s.field)) u.field = s.field.toLowerCase(); if (typeof s.chip === "string" && HEX.test(s.chip)) u.chip = s.chip.toLowerCase();
    if (DIY_BUBBLES.some(([k]) => k && k === s.bubble)) u.bubble = s.bubble;
    for (const k of ["frame", "steps", "aura", "glowBub", "glowField", "glowBtn"] as const) if (s[k] === true) u[k] = true;
    if (typeof s.glow2 === "string" && HEX.test(s.glow2)) u.glow2 = s.glow2.toLowerCase(); if (s.glowSpeed === "slow" || s.glowSpeed === "fast") u.glowSpeed = s.glowSpeed;
    if (DIY_FONTS.includes(s.font)) u.font = s.font; if (DIY_FONTS.includes(s.head)) u.head = s.head;
    if (s.radius === "sharp" || s.radius === "round") u.radius = s.radius;
    if (typeof s.preset === "string" && /^[a-z]{2,20}$/.test(s.preset)) u.preset = s.preset;
    if (s.width === "narrow" || s.width === "wide") u.width = s.width;
    if (s.flow === "focus") u.flow = "focus";
    // Colour palettes: on, and which one (a palette's own colours are kept above, as the colours they are)
    if (s.pal === true) { u.pal = true; if (typeof s.palette === "string" && /^[a-z]{2,20}$/.test(s.palette)) u.palette = s.palette; }
    if (typeof s.logo === "string" && s.logo.length <= 140_000 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s.logo)) u.logo = s.logo;
    if (tx(s.name, 40)) u.name = tx(s.name, 40); if (tx(s.tag, 60)) u.tag = tx(s.tag, 60);
    if (Object.keys(u).length) o.ui = u;
  }
  if (x.words && typeof x.words === "object") {
    const w: Partial<Record<DiyWord, string>> = {};
    for (const k of Object.keys(DIY_WORDS) as DiyWord[]) { const v = tx(x.words[k], 400); if (v && v !== DIY_WORDS[k][1]) w[k] = v; }
    if (Object.keys(w).length) o.words = w;
  }
  if (x.qorder && typeof x.qorder === "object") {
    const q: Record<string, string[]> = {};
    for (const g of ["basics", "portfolio", "store", "business", "restaurant", "events"]) { const l = Array.isArray(x.qorder[g]) ? ([...new Set((x.qorder[g] as unknown[]).filter((id) => typeof id === "string" && /^[a-z]{1,20}$/.test(id)))].slice(0, 80) as string[]) : []; if (l.length) q[g] = l; }
    if (Object.keys(q).length) o.qorder = q;
  }
  if (x.bg && typeof x.bg === "object") {
    const s = x.bg, b: DiyBg = {}, pic = (v: unknown) => (typeof v === "string" && v.length <= 140_000 && PIC.test(v) ? v : "");
    if (s.on === true) b.on = true;
    if (["image", "slides", "video", "anim", "pattern", "exploded"].includes(s.kind)) b.kind = s.kind;
    if (typeof s.color === "string" && HEX.test(s.color)) b.color = s.color.toLowerCase();
    if (pic(s.image)) b.image = pic(s.image);
    if (Array.isArray(s.slides)) { const l = (s.slides as unknown[]).map(pic).filter(Boolean).slice(0, 4); if (l.length) b.slides = l; }
    if (num(s.slideSecs, 2, 12)) b.slideSecs = num(s.slideSecs, 2, 12); if (s.slideFx === "zoom" || s.slideFx === "slide") b.slideFx = s.slideFx;
    if (typeof s.videoUrl === "string" && /^https:\/\/[^\s<>"']{6,300}$/.test(s.videoUrl.trim())) b.videoUrl = s.videoUrl.trim();
    if (s.videoOnce === true) b.videoOnce = true; if (s.videoControls === true) b.videoControls = true;
    if (typeof s.anim === "string" && /^[a-z0-9-]{1,24}$/.test(s.anim)) b.anim = s.anim; if (s.animSpeed === "slow" || s.animSpeed === "lively") b.animSpeed = s.animSpeed;
    if (num(s.animStrength, 20, 100)) b.animStrength = num(s.animStrength, 20, 100);
    if (typeof s.pattern === "string" && /^[a-z0-9-]{1,24}$/.test(s.pattern)) b.pattern = s.pattern;
    if (num(s.blur, 1, 30)) b.blur = num(s.blur, 1, 30); if (s.shade === "dark" || s.shade === "light") b.shade = s.shade; if (num(s.dim, 5, 90)) b.dim = num(s.dim, 5, 90);
    if (s.text === "light" || s.text === "dark" || s.text === "custom") b.text = s.text; if (typeof s.textColor === "string" && HEX.test(s.textColor)) b.textColor = s.textColor.toLowerCase();
    if (DIY_FONTS.includes(s.font)) b.font = s.font; if (s.fontFor === "head") b.fontFor = "head";
    if (["bold", "light", "italic", "bolditalic", "upper", "spaced"].includes(s.fontStyle)) b.fontStyle = s.fontStyle;
    if (Object.keys(b).length) o.bg = b;
  }
  return o;
}

/** Text that reads best on a colour: near-black or white, whichever has the stronger contrast (WCAG), as "r g b". */
export function inkOn(hex: string): "17 17 17" | "255 255 255" {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim()); if (!m) return "255 255 255";
  const n = parseInt(m[1], 16), f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const L = 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
  return (1.05 / (L + 0.05)) >= ((L + 0.05) / (0.0066 + 0.05)) ? "255 255 255" : "17 17 17";
}
/** Light or dark colours for a page of this colour (by the same contrast test). */
export const modeOn = (hex: string): "light" | "dark" => (inkOn(hex) === "17 17 17" ? "light" : "dark");

/** DIY Studio → Page look → Colour palettes: each a whole colour scheme for the page, put together to read well (text is
 *  chosen for each surface by contrast). Chosen, it sets every colour of the page at once; colours aren't picked one by one. */
export type DiyPalette = { id: string; label: string; mode: "light" | "dark"; page: string; header: string; bot: string; you: string; field: string; chip: string; accent: string; btn: string };
export const DIY_PALETTES: DiyPalette[] = [
  // dark
  { id: "midnight", label: "Midnight indigo", mode: "dark", page: "#0b1020", header: "#0f1530", bot: "#171f3d", you: "#5b6cff", field: "#121a33", chip: "#18213f", accent: "#7c8cff", btn: "#5b6cff" },
  { id: "graphite", label: "Graphite teal", mode: "dark", page: "#0f1214", header: "#151a1d", bot: "#1c2327", you: "#14b8a6", field: "#171d21", chip: "#1d2529", accent: "#2dd4bf", btn: "#14b8a6" },
  { id: "aubergine", label: "Aubergine rose", mode: "dark", page: "#150b14", header: "#1d0f1b", bot: "#2a1527", you: "#f43f8e", field: "#1f1020", chip: "#2b1628", accent: "#fb7185", btn: "#f43f8e" },
  { id: "forest", label: "Forest night", mode: "dark", page: "#0a120d", header: "#0f1a13", bot: "#16241a", you: "#22c55e", field: "#111c15", chip: "#17271c", accent: "#4ade80", btn: "#16a34a" },
  { id: "ocean", label: "Deep ocean", mode: "dark", page: "#06131f", header: "#0a1b2b", bot: "#0f2638", you: "#0ea5e9", field: "#0b1e2e", chip: "#10283b", accent: "#38bdf8", btn: "#0284c7" },
  { id: "ember", label: "Ember charcoal", mode: "dark", page: "#121010", header: "#1a1615", bot: "#241e1c", you: "#f97316", field: "#1c1816", chip: "#26201d", accent: "#fb923c", btn: "#ea580c" },
  { id: "noir", label: "Mono noir", mode: "dark", page: "#0a0a0a", header: "#111111", bot: "#1a1a1a", you: "#f5f5f5", field: "#141414", chip: "#1c1c1c", accent: "#e5e5e5", btn: "#f5f5f5" },
  { id: "royal", label: "Royal gold", mode: "dark", page: "#0d0b1a", header: "#141029", bot: "#1d1838", you: "#eab308", field: "#161230", chip: "#1f193b", accent: "#facc15", btn: "#ca8a04" },
  // light
  { id: "paper", label: "Paper indigo", mode: "light", page: "#f7f8fb", header: "#ffffff", bot: "#ffffff", you: "#4f46e5", field: "#ffffff", chip: "#eef0f7", accent: "#4f46e5", btn: "#4f46e5" },
  { id: "mint", label: "Mint fresh", mode: "light", page: "#f2fbf7", header: "#ffffff", bot: "#ffffff", you: "#0f9f6e", field: "#ffffff", chip: "#e3f5ec", accent: "#059669", btn: "#047857" },
  { id: "peach", label: "Peach cream", mode: "light", page: "#fff7f2", header: "#fffaf6", bot: "#ffffff", you: "#ea580c", field: "#ffffff", chip: "#ffeadd", accent: "#ea580c", btn: "#c2410c" },
  { id: "sky", label: "Sky blue", mode: "light", page: "#f2f8ff", header: "#ffffff", bot: "#ffffff", you: "#2563eb", field: "#ffffff", chip: "#e3eeff", accent: "#2563eb", btn: "#1d4ed8" },
  { id: "lavender", label: "Lavender mist", mode: "light", page: "#f7f5ff", header: "#ffffff", bot: "#ffffff", you: "#7c3aed", field: "#ffffff", chip: "#ece7ff", accent: "#7c3aed", btn: "#6d28d9" },
  { id: "terracotta", label: "Sand terracotta", mode: "light", page: "#faf6f0", header: "#fffdf9", bot: "#ffffff", you: "#c2410c", field: "#fffdf9", chip: "#f2e8db", accent: "#b45309", btn: "#9a3412" },
  { id: "mono", label: "Mono light", mode: "light", page: "#f6f6f6", header: "#ffffff", bot: "#ffffff", you: "#111111", field: "#ffffff", chip: "#ececec", accent: "#111111", btn: "#111111" },
  { id: "rose", label: "Blush rose", mode: "light", page: "#fff5f8", header: "#ffffff", bot: "#ffffff", you: "#db2777", field: "#ffffff", chip: "#ffe4ee", accent: "#db2777", btn: "#be185d" },
];
export const diyPalette = (id?: string) => DIY_PALETTES.find((p) => p.id === id);
