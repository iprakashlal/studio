import { legalChecks } from "../lib/legal";
import { PF_KNOWN, PF_MISSING } from "./portfolioUse";
import { HERO_GFX } from "./herogfx";
import type { Category, Field, TemplateDef } from "./types";
import { AXES, BODY_FONTS, DISPLAY_FONTS, KIT_AXIS, LINE_BREAKS_AXIS, PORTFOLIO_AXES, THEMES, onColor, portfolioThemeValues } from "../themes/catalog";
import { adminCategory, legalCategory, codeCategory, customCodeCategory, withSectionBg, videoCategory, wallCategory, socialCategory, logoFields, consentCategory, emailsCategory, i18nCategory, prepareI18n, featuresCategory, festivalCategory, menuCategory, menuItem, prepareMenu, staticPagesCategory, heroSlidesCard, prepareSlides, prepareMaintenance, seoCategory, customFontsCard, customFontFields } from "./common";
import VELOCITY_DEFAULTS from "./velocity-defaults.json";
import { NAV_MODE_FIELD, NAV_MODE_MOB_FIELD, NAV_MODE_NOTE, themeCards, PATTERN_COLOUR_FIELDS } from "../themes/fields";

const SECTION_NAMES: Record<string, string> = { about: "About", skills: "Skills cube", work: "Work deck", projects: "Projects", learning: "Learning", testimonials: "Kind words", wall: "Social photo wall", contact: "Contact", message: "Message form" };
/** Hero graphics: alternatives to the floating elements, drawn in the theme's colours. */
export const HERO_GRAPHICS: [string, string][] = [
  ["theme", "The theme's own (a different graphic for each theme)"],
  ["monogram", "Giant monogram with text badge"],
  ["cards", "Fanned work cards"], ["terminal", "Terminal typing about you"], ["chart", "Highlights as a live chart"],
  ["photo", "Your picture in an arch, with a spinning badge"], ...HERO_GFX,
  ["none", "None: the text alone, in the centre (your disc stays if it is on)"],
];
const FONTS_D = DISPLAY_FONTS;
const FONTS_B = BODY_FONTS;

const g2 = (...fields: Field[]): Field => ({ t: "grid", cols: 2, fields });
const g3 = (...fields: Field[]): Field => ({ t: "grid", cols: 3, fields });

const schema: Category[] = [
  {
    id: "look", label: "Theme & layout", group: "Design", desc: `Choose from ${THEMES.length} themes, then fine-tune the layout, elements and animation.`,
    cards: themeCards([KIT_AXIS, PORTFOLIO_AXES.about, PORTFOLIO_AXES.skills, PORTFOLIO_AXES.work], "Animation needs “Animations” switched on under Brand & theme. Visitors who ask their device for reduced motion always get a still page.",
      { ...AXES.layout, options: [...AXES.layout.options, ["velocity", "★ Velocity: signature layout"]] }),
  },
  {
    id: "velocity", label: "Velocity layout", group: "Design", showIf: (c) => c?.theme?.layout === "velocity" && (!c?.theme?.kit || c.theme.kit === "classic"),
    desc: "Shown while Hero layout is Velocity and Page layout is Classic. Everything only the Velocity layout shows. Your name, picture, About, Work, Projects, Skills, Learning and Contact come from their usual sections.",
    cards: [
      { title: "Header & intro", fields: [
        g2({ t: "text", path: "velocity.status", label: "Status next to the logo", hint: "Leave empty to hide" }, { t: "text", path: "velocity.menuLabel", label: "Menu button label" }),
        { t: "text", path: "velocity.scrollLabel", label: "Scroll hint under the hero" },
        g3({ t: "toggle", path: "velocity.preloader", label: "Loading counter" }, { t: "toggle", path: "velocity.cursor", label: "Custom cursor" }, { t: "toggle", path: "velocity.marquee", label: "Lime word band" }),
        { t: "note", text: "The word band uses the words from Brand & theme → Scrolling skills band." }] },
      { title: "Portrait & signature", fields: [
        { t: "note", text: "The portrait is your hero picture: Brand & theme → Logo icon (or its different image for the disc), when it's shown on the hero. Without one, a 3D wireframe shape is shown instead." },
        { t: "select", path: "velocity.portraitShape", label: "Portrait frame", options: [{ value: "arch", label: "Arch" }, { value: "circle", label: "Circle" }, { value: "square", label: "Rounded square" }, { value: "cutout", label: "No frame (for a cut-out PNG)" }] },
        g2({ t: "text", path: "velocity.signature", label: "Signature text", hint: "Empty uses your first name" }, { t: "select", path: "velocity.signatureFont", label: "Signature style", options: ["Great Vibes", "Caveat", "Permanent Marker"] }),
        { t: "image", path: "velocity.signatureImage", label: "Or upload your real signature", hint: "Transparent PNG or SVG works best. It replaces the signature text." }] },
      { title: "Next up (hero corner)", fields: [
        g2({ t: "text", path: "velocity.nextLabel", label: "Label" }, { t: "text", path: "velocity.nextDate", label: "Date" }),
        { t: "text", path: "velocity.nextTitle", label: "What's next", hint: "Leave empty to hide the block" }, { t: "text", path: "velocity.nextUrl", label: "Link (optional)", ph: "https://" }] },
      { title: "Message", fields: [
        { t: "text", path: "velocity.messageLabel", label: "Label" },
        { t: "textarea", path: "velocity.message", label: "Message", rows: 4, hint: "Wrap words in *stars* to highlight them. Leave empty to use the About story heading." }] },
      { title: "Moments strip", fields: [
        g2({ t: "toggle", path: "velocity.showStory", label: "Show the strip" }, { t: "text", path: "velocity.storyTitle", label: "Title", ml: true }),
        { t: "text", path: "velocity.storyLabel", label: "Small label" },
        { t: "list", path: "velocity.stories", label: "Photos", max: 12, title: (it) => `${it.caption || "Photo"} · ${it.year || ""}`, add: () => ({ image: null, caption: "New moment", year: "2026" }),
          item: [{ t: "image", path: "image", label: "Photo" }, g2({ t: "text", path: "caption", label: "Caption" }, { t: "text", path: "year", label: "Year or place" })] },
        { t: "strings", path: "velocity.quotes", label: "Quotes between the photos", addLabel: "Add quote", multiline: true }] },
      { title: "On / off cards", fields: [
        { t: "toggle", path: "velocity.showSplit", label: "Show the two cards (before Work)" },
        { t: "list", path: "velocity.split", fixed: true, add: () => ({}), title: (it) => `${it.kicker} ${it.title}`,
          item: [g2({ t: "text", path: "kicker", label: "Big word" }, { t: "text", path: "title", label: "Second line" }), { t: "text", path: "text", label: "Text" },
            { t: "select", path: "target", label: "Opens section", options: [{ value: "about", label: "About" }, { value: "work", label: "Work" }, { value: "projects", label: "Projects" }, { value: "skills", label: "Skills" }, { value: "learning", label: "Learning" }, { value: "contact", label: "Contact" }] },
            { t: "image", path: "image", label: "Background photo (optional)" }] }] },
      { title: "Partners", fields: [
        g2({ t: "toggle", path: "velocity.showPartners", label: "Show partners (before Contact)" }, { t: "text", path: "velocity.partnersKicker", label: "Heading, line 1" }),
        g2({ t: "text", path: "velocity.partnersTitle", label: "Heading, line 2" }, { t: "text", path: "velocity.partnersText", label: "Text", ml: true }),
        { t: "list", path: "velocity.partners", label: "Names & logos", max: 24, title: (it) => it.name, add: () => ({ name: "New partner", logo: null, url: "" }),
          item: [g2({ t: "text", path: "name", label: "Name" }, { t: "text", path: "url", label: "Link (optional)" }), { t: "image", path: "logo", label: "Logo (optional, light on transparent works best)" }] }] },
      { title: "Footer", fields: [g2({ t: "text", path: "velocity.footerTagline", label: "Big tagline", hint: "*Stars* highlight words. Enter breaks the line.", ml: true }, { t: "text", path: "velocity.backToTop", label: "Back-to-top label" })] },
    ],
  },
  {
    id: "theme", label: "Brand & theme", group: "Design", desc: "Colours, fonts, corner radius and background effects for the whole site.",
    cards: [
      { title: "Colours", fields: [{ t: "paletteFrom" }, g3(
        { t: "color", path: "theme.bg", label: "Background" }, { t: "color", path: "theme.surface", label: "Surface (cards)" }, { t: "color", path: "theme.deep", label: "Deep panels" },
        { t: "color", path: "theme.text", label: "Text" }, { t: "color", path: "theme.soft", label: "Secondary text" }, { t: "color", path: "theme.line", label: "Grid lines" },
        { t: "color", path: "theme.c1", label: "Primary shape" }, { t: "color", path: "theme.c2", label: "Secondary shape" }, { t: "color", path: "theme.c3", label: "Tertiary shape" },
        { t: "color", path: "theme.glow", label: "Glow & highlight" }), ...PATTERN_COLOUR_FIELDS] },
      { title: "Typography", fields: [g2({ t: "select", path: "theme.fontDisplay", label: "Headings font", options: FONTS_D }, { t: "select", path: "theme.fontBody", label: "Body font", options: FONTS_B }),
        { t: "select", path: "theme.lineBreaks", label: LINE_BREAKS_AXIS.label, options: LINE_BREAKS_AXIS.options.map(([value, label]) => ({ value, label })) },
        { t: "note", text: "Headings and titles break where you press Enter. With “As typed”, a heading you typed on one line stays on one line (it shrinks a little to fit, and only wraps on screens too narrow for it)." }] },
      customFontsCard([{ t: "when", path: "theme.layout", is: "velocity", fields: customFontFields("signature", "Signature") }]),
      { title: "Shape & effects", fields: [
        { t: "range", path: "theme.radius", label: "Corner radius", min: 0, max: 40, step: 1, unit: "px" },
        { t: "range", path: "theme.logoRadius", label: "Logo icon and browser tab icon: 0 = square, 50 = circle", min: 0, max: 50, step: 1, unit: "%" },
        // The blueprint grid, corner glow, line network, 3D shapes and floating shapes are gone (natural looks only: src/fx/natural.js).
        g2({ t: "toggle", path: "theme.showTicker", label: "Scrolling skills band" }, { t: "toggle", path: "theme.motion", label: "Animations" })] },
      { title: "Logo icon", fields: [
        { t: "image", path: "brand.icon", label: "Logo icon", hint: "A square image works best (PNG, SVG or JPG). Its corners follow the logo shape under Shape & effects. It also becomes the browser tab icon." },
        { t: "toggle", path: "brand.iconInMenu", label: "Show the icon in the menu, before your name" },
        ...logoFields("brand.icon", 30, "your name in the hero"),
        { t: "note", text: "Above the name: shown where the layout has a hero with your name in the page itself. The Profile dashboard, Terminal, Drag canvas and Broadsheet layouts keep the name elsewhere, so the logo isn't added there." },
        { t: "toggle", path: "brand.iconOnHero", label: "Show it on the hero as your picture (a disc on the right; also the Velocity portrait and Arch picture graphic)" },
        { t: "when", path: "brand.iconOnHero", is: "true", fields: [
          { t: "image", path: "hero.discImage", label: "Different image for the hero, e.g. your photo (optional)", hint: "Leave empty to use the logo icon." },
          g2({ t: "select", path: "hero.discRim", label: "Disc rim colour", options: [{ value: "theme", label: "Theme colours (mixed)" }, { value: "c1", label: "Primary" }, { value: "c2", label: "Secondary" }, { value: "c3", label: "Tertiary" }, { value: "text", label: "Text colour" }, { value: "surface", label: "Surface" }, { value: "deep", label: "Deep" }] },
            { t: "select", path: "hero.discSize", label: "Disc size", options: [{ value: "s", label: "Small" }, { value: "m", label: "Medium" }, { value: "l", label: "Large" }] }),
          { t: "toggle", path: "hero.discMotion", label: "Float, tilt and spin the rim" },
        ] },
        { t: "note", text: "The menu icon shows in every layout. The disc floats over the hero's right side in the standard layouts (most themes); the Velocity and Motion layouts keep their own hero art." },
      ] },
    ],
  },
  {
    id: "layout", label: "Menu & order", group: "Pages", desc: "Show, hide and reorder sections. The order here is the order on the page and in the menu.",
    cards: [
      { title: "Menu when scrolling", fields: [NAV_MODE_FIELD, NAV_MODE_MOB_FIELD, { t: "note", text: NAV_MODE_NOTE + " The same setting is under Theme & layout → Layout & elements." }] },
      { title: "Header", fields: [g2({ t: "text", path: "brand.logoText", label: "Logo text" }, { t: "text", path: "brand.contactLabel", label: "Header button label" })] },
      { title: "Sections & menu titles", fields: [{ t: "note", text: "Open a section to rename its menu title or hide it." }, { t: "list", path: "sections", fixed: true, add: () => ({}), title: (it) => `${SECTION_NAMES[it.id]} · menu: “${it.navLabel || ""}”` + (it.visible ? "" : "  (hidden)"), item: [g2({ t: "toggle", path: "visible", label: "Show on page" }, { t: "text", path: "navLabel", label: "Menu title" })] }] },
      { title: "Page layout labels", showIf: (c) => kitOf(c) !== "classic", fields: [
        { t: "note", text: "Words the page layout shows around the whole page. Words that belong to a section (a scene's label, a tag, a button) are set in that section, under “Words the page layout shows here”." },
        g2({ t: "text", path: "labels.scenes", label: "Line at the top (Cinema)", hint: "{n} becomes the number of scenes." }, { t: "text", path: "labels.scene", label: "Standard scene label (Cinema)", hint: "Used with the number (“Scene 02”) where a section has no label of its own." },
          { t: "toggle", path: "labels.sceneHide", label: "Hide the label on every scene (Cinema)" }, { t: "text", path: "labels.dragHint", label: "Drag hint (Drag canvas)" },
          { t: "text", path: "labels.listView", label: "“List view” button (Drag canvas)" }, { t: "text", path: "labels.canvasView", label: "“Canvas view” button (Drag canvas)" },
          { t: "text", path: "labels.close", label: "“Close” button (Drag canvas)" }, { t: "text", path: "labels.edition", label: "Masthead line (Broadsheet)" },
          { t: "text", path: "labels.vol", label: "“Vol.” (Broadsheet)" }, { t: "text", path: "labels.inThisEdition", label: "“In this edition” (Broadsheet)" },
          { t: "text", path: "labels.explorer", label: "File list heading (Terminal)" }, { t: "text", path: "labels.commands", label: "“Commands:” (Terminal)" },
          { t: "text", path: "labels.termTip", label: "Tip line (Terminal)" }, { t: "text", path: "labels.open", label: "“open ↗” link (Terminal)" },
          { t: "text", path: "labels.notFound", label: "Unknown command (Terminal)", hint: "{cmd} becomes what was typed." }),
      ] },
    ],
  },
  menuCategory({ where: "the sections under Menu & order", note: "Four page layouts have no ordinary menu to replace (Horizontal reel, Terminal, Drag canvas and Cinema scenes): they keep their own navigation. Every other layout, and the classic page, uses your menu. A link to a section with “Open in a new tab” switched on gives that section a page of its own, opened in the same tab like any page of a site with several pages, and the section no longer shows on the main page.", targets: [{ value: "top", label: "Top of the page" }, ...Object.entries(SECTION_NAMES).map(([value, label]) => ({ value, label: `Section: ${label}` }))] }),
  {
    id: "linkedin", label: "Import from LinkedIn", group: "Pages", desc: "Fill your portfolio from your LinkedIn profile: name, headline, about, experience, education, skills and links.",
    cards: [{ title: "LinkedIn profile", fields: [{ t: "linkedin" }] }],
  },
  {
    id: "hero", label: "Hero", group: "Pages", sub: "Sections", desc: "The first screen: name, role, buttons, highlights and the hero graphic. Your picture is set in Brand & theme → Logo icon.",
    cards: [
      { title: "Text", fields: [{ t: "text", path: "hero.eyebrow", label: "Badge above name", ml: true }, g2({ t: "text", path: "hero.firstName", label: "First line of name" }, { t: "text", path: "hero.lastName", label: "Second line of name" }),
        { t: "textarea", path: "hero.role", label: "Intro line", hint: "Wrap words in *asterisks* to highlight them." }] },
      { title: "Buttons", fields: [g2({ t: "text", path: "hero.ctaPrimary", label: "Main button label" }, { t: "select", path: "hero.ctaPrimaryTarget", label: "Main button goes to", options: [...Object.entries(SECTION_NAMES).map(([value, label]) => ({ value, label })), { value: "url", label: "A custom link…" }] },
        { t: "text", path: "hero.ctaSecondary", label: "Second button label" }, { t: "text", path: "hero.ctaSecondaryUrl", label: "Second button link" }), { t: "when", path: "hero.ctaPrimaryTarget", is: "url", fields: [{ t: "text", path: "hero.ctaPrimaryTargetUrl", label: "Custom link for the main button", ph: "https://…", hint: "A full web address." }] }] },
      { title: "Highlights under the buttons", fields: [{ t: "list", path: "hero.meta", add: () => ({ value: "New", label: "Label" }), max: 5, title: (it) => `${it.value} · ${it.label}`, item: [g2({ t: "text", path: "value", label: "Value" }, { t: "text", path: "label", label: "Label" })] }] },
      { title: "Hero graphic", fields: [{ t: "select", path: "hero.graphic", label: "Graphic beside the name", options: HERO_GRAPHICS.map(([value, label]) => ({ value, label })) },
        { t: "note", text: "Every graphic is drawn in the theme's colours from your name, work, skills and highlights, so it suits any theme. Its frame is Theme & layout → Hero art shape (circle, arch, tilted card, framed print); your picture is the disc, set in Brand & theme → Logo icon." }] },
      heroSlidesCard("hero", "the hero graphic", { title: "Badge text for this slide (optional)", titleKeep: "the badge above your name", text: "Intro line for this slide (optional)", textKeep: "your intro line" }),
      { title: "Scrolling skills band", fields: [{ t: "strings", path: "ticker", label: "Words in the band", addLabel: "Add word" },
        { t: "toggle", path: "theme.beltCustom", label: "Use my own band colours" },
        { t: "when", path: "theme.beltCustom", is: "true", fields: [
          g2({ t: "color", path: "theme.beltBg", label: "Band colour" }, { t: "color", path: "theme.beltFg", label: "Text colour" }),
          { t: "toggle", path: "theme.beltDotOne", label: "Shapes between words in one colour" },
          { t: "when", path: "theme.beltDotOne", is: "true", fields: [{ t: "color", path: "theme.beltDot", label: "Shape colour" }] },
        ] },
        { t: "note", text: "Off: the band follows the theme. The band shows when Brand & theme → Scrolling skills band is on (Velocity calls it the marquee)." }] },
    ],
  },
  {
    id: "about", label: "About", group: "Pages", sub: "Sections", desc: "The bento grid: story, number tiles, motto and quick facts.",
    cards: [
      { title: "Heading", fields: [g2({ t: "text", path: "about.eyebrow", label: "Small label", ml: true }, { t: "text", path: "about.title", label: "Title", ml: true }), { t: "textarea", path: "about.lede", label: "Intro" }] },
      { title: "Story tile", fields: [{ t: "text", path: "about.storyLabel", label: "Tile label" }, { t: "textarea", path: "about.storyHeading", label: "Headline", hint: "Use *asterisks* to highlight." }, { t: "textarea", path: "about.story", label: "Story", hint: "Leave a blank line between paragraphs.", rows: 7 }] },
      { title: "Number tiles", fields: [{ t: "list", path: "about.stats", add: () => ({ value: 1, suffix: "", label: "New stat", color: "c3", shape: "triangle" }), max: 6, title: (it) => `${it.value}${it.suffix} · ${it.label}`,
        item: [g3({ t: "number", path: "value", label: "Number" }, { t: "text", path: "suffix", label: "After number" }, { t: "text", path: "label", label: "Label" }), { t: "colorKey", path: "color", label: "Tile colour" }, { t: "shape", path: "shape", label: "Corner shape" }] }] },
      { title: "Motto tile", fields: [{ t: "textarea", path: "about.quote", label: "Quote", hint: "Use *asterisks* to highlight. Leave empty to hide the tile." }, { t: "text", path: "about.quoteLabel", label: "Caption" }] },
      { title: "Quick facts", fields: [{ t: "text", path: "about.factsLabel", label: "Tile label" }, { t: "list", path: "about.facts", add: () => ({ k: "Label", v: "Value" }), max: 8, title: (it) => `${it.k}: ${it.v}`, item: [g2({ t: "text", path: "k", label: "Label" }, { t: "text", path: "v", label: "Value" })] }] },
    ],
  },
  {
    id: "skills", label: "Skills cube", group: "Pages", sub: "Sections", desc: "The rotating cube always has six faces. Edit each face and its matching list entry.",
    cards: [
      { title: "Heading", fields: [g2({ t: "text", path: "skills.eyebrow", label: "Small label", ml: true }, { t: "text", path: "skills.title", label: "Title", ml: true }), { t: "text", path: "skills.lede", label: "Intro", ml: true }] },
      { title: "Cube faces", fields: [{ t: "list", path: "skills.items", fixed: true, add: () => ({}), title: (it, i) => `Face ${i + 1} · ${it.title}`,
        item: [g2({ t: "text", path: "tag", label: "Face label" }, { t: "text", path: "title", label: "Skill" }), { t: "text", path: "body", label: "Text on the cube" }, { t: "text", path: "detail", label: "Text in the list" }, { t: "colorKey", path: "color", label: "Face colour" }, { t: "shape", path: "shape", label: "Icon shape" }] }] },
    ],
  },
  {
    id: "work", label: "Work deck", group: "Pages", sub: "Sections", desc: "Each role is a card in the stacked deck. The top of the list appears first.",
    cards: [
      { title: "Heading", fields: [g2({ t: "text", path: "work.eyebrow", label: "Small label", ml: true }, { t: "text", path: "work.title", label: "Title", ml: true }), { t: "text", path: "work.lede", label: "Intro", ml: true }] },
      { title: "Roles", fields: [{ t: "list", path: "work.items", title: (it) => `${it.title} · ${it.org}`,
        add: () => ({ period: "Year – Year", title: "New role", org: "Company", orgNote: "City", current: false, color: "surface", image: null, bullets: ["What you did"], art: [{ type: "circle", color: "c1" }, { type: "square", color: "c2" }] }),
        item: [g2({ t: "text", path: "title", label: "Role" }, { t: "text", path: "period", label: "Dates" }, { t: "text", path: "org", label: "Company" }, { t: "text", path: "orgNote", label: "Note after company" }),
          { t: "toggle", path: "current", label: "Mark as current role" }, { t: "strings", path: "bullets", label: "Highlights", addLabel: "Add highlight", multiline: true }, { t: "colorKey", path: "color", label: "Card colour" },
          { t: "image", path: "image", label: "Card image (replaces the shapes)" },
          { t: "list", path: "art", label: "Card shapes", add: () => ({ type: "triangle", color: "c3" }), max: 3, title: (it) => `${it.type} · ${it.color}`, item: [{ t: "shape", path: "type", label: "Shape" }, { t: "colorKey", path: "color", label: "Colour" }] }] }] },
    ],
  },
  {
    id: "projects", label: "Projects", group: "Pages", sub: "Sections", desc: "Project cards with images and links. The section appears once it has a project and is switched on under Menu & order.",
    cards: [
      { title: "Heading", fields: [g2({ t: "text", path: "projects.eyebrow", label: "Small label", ml: true }, { t: "text", path: "projects.title", label: "Title", ml: true }), { t: "text", path: "projects.lede", label: "Intro", ml: true }] },
      { title: "Projects", fields: [{ t: "list", path: "projects.items", title: (it) => it.title,
        add: () => ({ title: "New project", body: "What it is and what you did.", url: "", linkLabel: "View project", image: null, color: "c1", shape: "circle", tags: [] }),
        item: [{ t: "text", path: "title", label: "Title" }, { t: "textarea", path: "body", label: "Description" }, { t: "image", path: "image", label: "Cover image" }, { t: "image", path: "image2", label: "Hover image (Velocity layout)" },
          g2({ t: "text", path: "url", label: "Link" }, { t: "text", path: "linkLabel", label: "Link label" }), { t: "strings", path: "tags", label: "Tags", addLabel: "Add tag" },
          { t: "colorKey", path: "color", label: "Cover colour (without image)" }, { t: "shape", path: "shape", label: "Cover shape (without image)" }] }] },
    ],
  },
  {
    id: "extras", label: "Query Form", group: "Pages", sub: "Sections", desc: "Testimonials and a message form, in your theme's own cards, buttons and headings. Each is a row under Sections & order: switch it on and move it there. In the Motion page layouts they sit around the contact panel (they are not shown in Horizontal reel, Terminal, Drag canvas or Cinema scenes).",
    cards: [
      { title: "Testimonials", fields: [g2({ t: "text", path: "testimonials.eyebrow", label: "Small label", ml: true }, { t: "text", path: "testimonials.title", label: "Title", ml: true }),
        { t: "list", path: "testimonials.items", title: (it) => it.name, add: () => ({ quote: "What they said about working with you.", name: "Name", role: "", company: "" }), max: 9,
          item: [{ t: "textarea", path: "quote", label: "Quote" }, g2({ t: "text", path: "name", label: "Name" }, { t: "text", path: "role", label: "Role" }), { t: "text", path: "company", label: "Company" }] }] },
      { title: "Message form", fields: [{ t: "note", text: "Switch the form on under Sections & order, in the row “Message form”." }, g2({ t: "text", path: "contactForm.eyebrow", label: "Small label", ml: true }, { t: "text", path: "contactForm.title", label: "Title", ml: true }),
        g2({ t: "text", path: "contactForm.submit", label: "Button label", ml: true }, { t: "toggle", path: "contactForm.askPhone", label: "Ask for a phone number" })] },
    ],
  },
  {
    id: "learning", label: "Learning", group: "Pages", sub: "Sections", desc: "Education, certifications and languages.",
    cards: [
      { title: "Heading", fields: [g2({ t: "text", path: "learning.eyebrow", label: "Small label", ml: true }, { t: "text", path: "learning.title", label: "Title", ml: true })] },
      { title: "Entries", fields: [{ t: "list", path: "learning.items", title: (it) => it.title, add: () => ({ period: "Year", title: "New entry", sub: "Institution", shape: "circle", color: "c1" }),
        item: [g2({ t: "text", path: "title", label: "Title" }, { t: "text", path: "period", label: "Dates or type" }), { t: "text", path: "sub", label: "Institution or detail" }, { t: "shape", path: "shape", label: "Icon shape" }, { t: "colorKey", path: "color", label: "Icon colour" }] }] },
      { title: "Languages", fields: [{ t: "text", path: "learning.languagesLabel", label: "Label" }, { t: "strings", path: "learning.languages", label: "Languages", addLabel: "Add language" }] },
    ],
  },
  videoCategory("Pages", "Sections", "The Horizontal reel, Terminal, Drag canvas and Cinema scenes layouts have no ordinary page to place a section in, so the video does not show with them."),
  wallCategory("Pages", "Sections", "With the Terminal and Drag canvas layouts there is no ordinary page to place a section in, so the wall does not show with them. With Horizontal reel it comes after the reel, and with Cinema scenes it is a scene of its own."),
  socialCategory("Pages", undefined, "The Horizontal reel, Drag canvas and Cinema scenes layouts have no page end to put the row at, so it does not show with them."),
  {
    id: "contact", label: "Contact & footer", group: "Pages", desc: "The closing panel, links and the footer.",
    cards: [
      { title: "Panel", fields: [{ t: "text", path: "contact.eyebrow", label: "Small label", ml: true }, { t: "text", path: "contact.title", label: "Title", hint: "Use *asterisks* to highlight. Press Enter to break the line.", ml: true }, { t: "textarea", path: "contact.body", label: "Message" },
        g2({ t: "text", path: "contact.email", label: "Email shown", check: "email" }, { t: "text", path: "contact.copyLabel", label: "Copy button label" })] },
      { title: "Links", fields: [{ t: "list", path: "contact.links", add: () => ({ label: "New link", url: "https://" }), max: 8, title: (it) => it.label, item: [g2({ t: "text", path: "label", label: "Label" }, { t: "text", path: "url", label: "URL" })] }] },
      { title: "Footer", fields: [g2({ t: "text", path: "contact.footerLeft", label: "Left" }, { t: "text", path: "contact.footerRight", label: "Right" }) ] },
      { title: "Photo credit", studio: true, fields: [{ t: "toggle", path: "footer.photoCredit", label: "Show the photo credit under the footer (“Photos by … on Unsplash”)", def: false }, { t: "note", text: "Off unless you switch it on. Shown only when the site uses free stock photos picked by the Studio. Unsplash and Pexels ask for this credit, so switch it on while their photos are on the site. Only the Studio sees this setting." }] },
    ],
  },
  staticPagesCategory("portfolio"),
  emailsCategory(false),
  featuresCategory(),
  festivalCategory(),
  i18nCategory(),
  seoCategory(false),
  consentCategory(),
  legalCategory(),
  adminCategory(),
  customCodeCategory(),
  codeCategory(),
];
/* What each page layout draws (assets/layouts.js): a card of a section is shown only when the chosen layout uses it.
 * The classic page draws everything; its Velocity hero keeps its own art. Checked against each layout's render code. */
const KITS = ["solare", "tech-lead", "kinetic-noir", "decode", "gallery", "velvet-cinema", "studio-pop", "editorial-motion", "neumorphism", "spatial-ui"];
const NS = ["neumorphism", "spatial-ui"];
export function kitOf(c: any): string {
  const t = c?.theme || {};
  if (t.kit === "classic") return "classic";
  if (t.kit && KITS.includes(t.kit)) return t.kit;
  return KITS.includes(t.preset) ? t.preset : "classic";
}
const ALL = KITS;
const KIT_CARDS: Record<string, Record<string, string[]>> = {
  hero: { "Buttons": [], "Highlights under the buttons": ["solare", "tech-lead", "decode", "editorial-motion", "neumorphism"], "Hero graphic": [], "Hero elements": [], "Background slides": [], "Scrolling skills band": [] },
  about: { "Heading": ["solare", "tech-lead", "kinetic-noir", "gallery", "velvet-cinema", "editorial-motion", ...NS], "Story tile": ALL, "Number tiles": ["solare", "tech-lead", "decode", "gallery", "studio-pop", "editorial-motion", ...NS], "Motto tile": ["solare", "gallery", "velvet-cinema", "studio-pop", "editorial-motion", ...NS], "Quick facts": ["solare", "decode", "editorial-motion"] },
  skills: { "Heading": ["solare", "tech-lead", "kinetic-noir", "velvet-cinema", "studio-pop", "editorial-motion", ...NS] },
  work: { "Heading": ["solare", "tech-lead", "velvet-cinema", "studio-pop", "editorial-motion", ...NS] },
  projects: { "Heading": ["tech-lead", "velvet-cinema", "studio-pop", "editorial-motion", ...NS] },
  learning: { "Heading": ["solare", "tech-lead", "kinetic-noir", "velvet-cinema", "studio-pop", "editorial-motion", ...NS], "Entries": ["solare", "tech-lead", "kinetic-noir", "decode", "velvet-cinema", "studio-pop", "editorial-motion", ...NS], "Languages": ["decode"] },
  contact: { "Links": ["solare", "tech-lead", "kinetic-noir", "decode", "velvet-cinema", "studio-pop", "editorial-motion", ...NS], "Footer": ["solare", "tech-lead", "studio-pop", "editorial-motion", ...NS] },
};
/* Words a page layout writes inside a section, set in that section ("Words the page layout shows here"): one card per
 * layout that has such words there, shown only with that layout. */
const sceneWords = (key: string): Field => g2({ t: "text", path: `${key}.scene`, label: "Label above this scene", ph: "Scene 0" + (["hero", "about", "skills", "work", "projects", "learning", "contact"].indexOf(key) + 1), hint: "Empty: the standard label with the scene's number." }, { t: "toggle", path: `${key}.sceneHide`, label: "Hide the label on this scene" });
const SECTION_WORDS: Record<string, [string, Field[]][]> = {
  hero: [["velvet-cinema", [sceneWords("hero")]], ["solare", [{ t: "text", path: "labels.scrollHint", label: "Scroll hint", ph: "Scroll to discover" }]],
    ["tech-lead", [g2({ t: "text", path: "labels.available", label: "Status badge", ph: "Available" }, { t: "text", path: "labels.availableAt", label: "Clock line", ph: "Available · {time} local", hint: "{time} becomes the visitor's local time." })]],
    ["studio-pop", [{ t: "text", path: "labels.stickerHint", label: "Sticker hint", ph: "Grab a sticker and move it around." }]], ["editorial-motion", [{ t: "text", path: "labels.by", label: "“By” before your name", ph: "By" }]]],
  about: [["velvet-cinema", [sceneWords("about")]]],
  skills: [["velvet-cinema", [sceneWords("skills")]]],
  work: [["velvet-cinema", [sceneWords("work")]]],
  projects: [["velvet-cinema", [sceneWords("projects")]], ["solare", [{ t: "text", path: "labels.project", label: "“Project” tag", ph: "Project" }]], ["kinetic-noir", [{ t: "text", path: "labels.project", label: "“Project” tag", ph: "Project" }]]],
  learning: [["velvet-cinema", [sceneWords("learning")]], ["editorial-motion", [{ t: "text", path: "labels.classifieds", label: "Section heading", ph: "Classifieds" }]]],
  contact: [["velvet-cinema", [sceneWords("contact")]], ["studio-pop", [{ t: "text", path: "labels.sayHi", label: "Email button", ph: "Say hi 👋" }]],
    ["editorial-motion", [g2({ t: "text", path: "labels.letters", label: "Section heading", ph: "Letters to the editor" }, { t: "text", path: "labels.writeTo", label: "Before your email", ph: "Write to" })]]],
};
for (const cat of schema) for (const [kit, fields] of SECTION_WORDS[cat.id] || []) cat.cards.splice(1, 0, { title: "Words the page layout shows here", showIf: (c) => kitOf(c) === kit, fields });
/* The immersive layouts' own settings (content.kx, read by assets/layouts.js through kxOpt): a card in the Hero section,
 * shown only with that layout. Every box left empty keeps the layout's standard (your name, role, badge and pictures). */
const kxIs = (id: string) => (c: any) => c?.theme?.kit === "kx-" + id;
const kxWords = (heading: string, sub: string): Field => g2({ t: "text", path: "kx.heading", label: heading, ml: true }, { t: "text", path: "kx.sub", label: sub, ml: true });
const kxColours = (path: string, what: string, keys: [string, string][]): Field[] => [
  { t: "list", path, add: () => ({ name: "", ...Object.fromEntries(keys.map(([k]) => [k, ""])) }), max: 6, title: (it) => it.name || "Colour",
    item: [{ t: "text", path: "name", label: "Name (shown when picked)" }, { t: "grid", cols: keys.length as 2 | 3, fields: keys.map(([k, label]): Field => ({ t: "color", path: k, label })) }] },
  { t: "toggle", path: "kx.noPicker", label: `Hide the ${what} switcher from visitors` },
];
const KX_CARDS: [string, Field[]][] = [
  ["gravity", [kxWords("Headline (empty: your role)", "Line under it (empty: the badge)"),
    { t: "note", text: "The colours visitors can give the light. Empty: your theme's two colours first, then Aurora, Ice, Nebula and Tide." }, ...kxColours("kx.tones", "colour", [["a", "Bright"], ["b", "Deep"]])]],
  ["wash", [kxWords("Big words (empty: the badge's first part)", "Line beside them (empty: your role)"),
    { t: "note", text: "The colour mixes visitors can switch between. Empty: your theme's three colours, then one of each." }, ...kxColours("kx.washes", "colour", [["a", "First"], ["b", "Second"], ["c", "Third"]])]],
  ["mosaic", [{ t: "image", path: "kx.image", label: "Picture built from tiles", hint: "Empty: your photo (Brand & theme → Logo icon), or a portrait in your theme's colours." },
    kxWords("Line in brackets (empty: the badge's first part)", "Line at the top (empty: your role)"),
    { t: "select", path: "kx.tile", label: "Tile size", options: [{ value: "", label: "Standard" }, { value: "small", label: "Small (finer picture)" }, { value: "large", label: "Large (bolder)" }] }]],
  ["desk", [{ t: "text", path: "kx.sub", label: "Line under your name (empty: the badge)", ml: true },
    { t: "note", text: "The pictures pegged on the line. Empty: your projects' pictures." },
    { t: "list", path: "kx.pics", add: () => ({ caption: "" }), max: 8, title: (it) => it.caption || "Picture", item: [{ t: "image", path: "image", label: "Picture" }, { t: "text", path: "caption", label: "Description (for screen readers)" }] },
    { t: "toggle", path: "kx.noLine", label: "No line of pictures" }]],
];
schema.find((c) => c.id === "hero")!.cards.splice(1, 0, ...KX_CARDS.map(([id, fields]) => ({ title: "This layout's hero", showIf: kxIs(id), fields })));
const VELOCITY_OWN = ["Hero graphic", "Hero elements", "Background slides"];
/** The page layout a site shows ("kit", or "kit|hero layout" for the classic and pl- kits), as portfolioUse.ts names it. */
export function layoutKey(c: any): string {
  const t = c?.theme || {}, k = kitOf(c), kit = typeof t.kit === "string" ? t.kit : "";
  return (kit && kit !== "classic" ? kit : k) + (k === "classic" && !kit.startsWith("kx-") ? "|" + (t.layout || "") : "");
}
/** Whether the site's page layout draws this part (a layout not measured draws everything). */
const draws = (part: string) => (c: any) => { const k = layoutKey(c); return !PF_KNOWN.has(k) || !PF_MISSING[part]?.has(k); };
/** Cards shown only with the layouts that draw their part. */
const USES: Record<string, Record<string, (c: any) => boolean>> = {
  hero: { "Highlights under the buttons": draws("hero.meta"), "Buttons": draws("hero.buttons"), "Hero graphic": draws("gfx"),
    "Scrolling skills band": (c) => c?.theme?.showTicker !== false && draws("ticker")(c) },
  about: { "Motto tile": draws("about.quote"), "Quick facts": draws("about.facts"), "Number tiles": draws("about.stats"), "Story tile": draws("about.story") },
  learning: { "Languages": draws("learning.languages") },
  contact: { "Links": draws("contact.links"), "Footer": draws("contact.footerLeft") },
};
for (const cat of schema) {
  const m = KIT_CARDS[cat.id]; if (!m) continue;
  for (const card of cat.cards) {
    const kits = m[card.title]; if (!kits) continue;
    card.showIf = (c) => { const k = kitOf(c); return k === "classic" ? !(cat.id === "hero" && VELOCITY_OWN.includes(card.title) && c?.theme?.layout === "velocity") : kits.includes(k); };
  }
}
// Social links: one card, "Custom Social links", with the links in it; no small heading and no site-wide badge graphic
// (each link still picks its own). The page leaves both out too.
{
  const soc = schema.find((c) => c.id === "social");
  if (soc && soc.cards.length > 1) {
    const [main, links] = soc.cards;
    const drop = (fs: any[]): any[] => fs.filter((f) => f?.path !== "social.title" && f?.path !== "social.graphics").map((f) => (f?.fields ? { ...f, fields: drop(f.fields) } : f)).filter((f) => !(f?.t === "grid" && !f.fields.length));
    soc.cards = [{ ...main, title: "Custom Social links", fields: [...drop(main.fields as any[]), ...(links.fields as any[])] }, ...soc.cards.slice(2)];
  }
}
// And each card in USES only with a page layout that draws its part (on top of the rule above).
for (const cat of schema) {
  const u = USES[cat.id]; if (!u) continue;
  for (const card of cat.cards) { const f = u[card.title]; if (!f) continue; const before = card.showIf; card.showIf = (c) => (!before || before(c)) && f(c); }
}
withSectionBg(schema, { contact: [["contact"], ["footer", "Background & text: footer"]], extras: [["testimonials", "Background & text: kind words"], ["message", "Background & text: message form"]] }, [...FONTS_D, ...FONTS_B], { merge: true });

/** Words the Motion layouts show (src/fx/layouts.js reads content.labels with these as fallbacks). */
export const PORTFOLIO_LABELS = {
  scrollHint: "Scroll to discover", project: "Project", available: "Available", dragHint: "Drag to explore", listView: "List view", canvasView: "Canvas view",
  close: "Close", scenes: "A portfolio in {n} scenes", stickerHint: "Grab a sticker and move it around.", edition: "Portfolio edition",
  inThisEdition: "In this edition", classifieds: "Classifieds", letters: "Letters to the editor",
};

export const portfolioTemplate: TemplateDef = {
  id: "portfolio",
  name: "Personal portfolio",
  kind: "Single page",
  description: "A one-page personal site: a hero with your name and photo, about, skills, work, projects, learning and contact, with 50 page layouts to choose from.",
  pages: [{ file: "index.html", label: "Home" }],
  pageFile: "index.html",
  schema,
  colorKeys: [{ key: "c1", label: "Primary" }, { key: "c2", label: "Secondary" }, { key: "c3", label: "Tertiary" }, { key: "text", label: "Text" }, { key: "surface", label: "Surface" }, { key: "deep", label: "Deep" }, { key: "glow", label: "Glow" }],
  themePath: "theme",
  themeValues: portfolioThemeValues,
  prepare: (c) => {
    if (!c || typeof c !== "object") return;
    // Drawn hero graphics (floating elements, orb, rings, dots, blob, line waves) are gone: work photos as fanned cards, else the name as type.
    if (c.hero && typeof c.hero === "object" && /^(|elements|orb|rings|dots|blob|lines)$/.test(String(c.hero.graphic || ""))) c.hero.graphic = "theme"; // a different graphic for each theme, not the same monogram everywhere
    if (c.hero && typeof c.hero === "object") prepareSlides(c.hero, "#000000");
    prepareMaintenance(c);
    // The photo credit under the footer is off unless the Studio switches it on.
    if (!c.footer || typeof c.footer !== "object") c.footer = {};
    if (typeof c.footer.photoCredit !== "boolean") c.footer.photoCredit = false;
    prepareI18n(c, () => schema);
    // The social photo wall is one of the sections (older content gets its row, before Contact; on if the wall was switched on).
    // Kind words and the message form are rows too: before and after Contact, as they were placed before; the form is on if it was on.
    if (Array.isArray(c.sections) && !c.sections.some((x: any) => x?.id === "testimonials")) { const at = c.sections.findIndex((x: any) => x?.id === "contact"); c.sections.splice(at < 0 ? c.sections.length : at, 0, { id: "testimonials", visible: true, navLabel: "" }); }
    if (Array.isArray(c.sections) && !c.sections.some((x: any) => x?.id === "message")) { const at = c.sections.findIndex((x: any) => x?.id === "contact"); c.sections.splice(at < 0 ? c.sections.length : at + 1, 0, { id: "message", visible: !!c.contactForm?.on, navLabel: "" }); }
    if (Array.isArray(c.sections) && !c.sections.some((x: any) => x?.id === "wall")) { const at = c.sections.findIndex((x: any) => x?.id === "contact"); c.sections.splice(at < 0 ? c.sections.length : at, 0, { id: "wall", visible: !!c.wall?.on, navLabel: "" }); }
    prepareMenu(c, () => (Array.isArray(c.sections) ? c.sections : []).filter((x: any) => x && x.visible && x.id !== "contact" && !["wall", "testimonials", "message"].includes(x.id)).map((x: any) => menuItem(x.navLabel || x.id, x.id)));
    // Hero → Photo was replaced by the logo icon / disc image (Brand & theme): an existing photo moves to the disc.
    if (c.hero && c.hero.photo) {
      if (!c.hero.discImage) c.hero.discImage = c.hero.photo;
      c.brand ||= {}; c.brand.iconOnHero = true;
      c.hero.photo = null;
    }
    const v = (c.velocity && typeof c.velocity === "object") ? c.velocity : (c.velocity = {});
    for (const [k, val] of Object.entries(VELOCITY_DEFAULTS)) if (v[k] === undefined) v[k] = JSON.parse(JSON.stringify(val));
    const t = c.theme && typeof c.theme === "object" ? c.theme : (c.theme = {});
    if (!t.introBg) t.introBg = t.deep || t.text || "#111111";
    if (!t.introFg) t.introFg = onColor(t.introBg);
    if (t.introTitle === undefined) t.introTitle = "";
    if (!t.introFont) t.introFont = "display";
    if (!t.introCase) t.introCase = "upper";
    if (t.logoRadius === undefined || t.logoRadius === null) t.logoRadius = 22;
    if (t.beltCustom === undefined) t.beltCustom = false;
    if (!t.beltBg) t.beltBg = (t.layout === "velocity" ? t.c1 : t.text) || "#111111";
    if (!t.beltFg) t.beltFg = onColor(t.beltBg);
    if (t.beltDotOne === undefined) t.beltDotOne = false;
    if (!t.beltDot) t.beltDot = t.c1 || "#3D63FF";
    const b = c.brand && typeof c.brand === "object" ? c.brand : (c.brand = {});
    if (b.icon === undefined) b.icon = null;
    if (b.iconInMenu === undefined) b.iconInMenu = true;
    if (b.iconOnHero === undefined) b.iconOnHero = true;
    const h = c.hero && typeof c.hero === "object" ? c.hero : (c.hero = {});
    if (h.discImage === undefined) h.discImage = null;
    if (!h.discRim) h.discRim = "theme";
    if (!h.discSize) h.discSize = "m";
    if (h.discMotion === undefined) h.discMotion = true;
    if (!t.scrollEase) t.scrollEase = "light";
    if (!t.lineBreaks) t.lineBreaks = "typed";
    c.labels = { ...PORTFOLIO_LABELS, ...(c.labels && typeof c.labels === "object" ? c.labels : {}) };
    c.cms = { adminPage: "studio", ...(c.cms && typeof c.cms === "object" ? c.cms : {}) };
    c.seo = { titlePattern: "{page} · {site}", keywords: "", author: "", image: null, siteUrl: "", themeColor: "", noindex: false, googleVerification: "", meta: [], ...(c.seo && typeof c.seo === "object" ? c.seo : {}) };
  },
  // What the site holds (its name is already the card's title): the line under the name, and how many skills and pieces of work.
  summary: (c) => {
    const n = (k: string) => (Array.isArray(c?.[k]?.items) ? c[k].items.length : 0), plural = (x: number, w: string) => `${x} ${w}${x === 1 ? "" : "s"}`;
    const eyebrow = String(c?.hero?.eyebrow || "").replace(/\s+/g, " ").trim().slice(0, 60);
    const work = n("work") + n("projects");
    return [eyebrow, n("skills") ? plural(n("skills"), "skill") : "", work ? plural(work, "project") : ""].filter(Boolean).join(" · ");
  },
  checks: (c) => {
    const w: string[] = [];
    if (!c?.contact?.email) w.push("No contact email is set.");
    if (!c?.seo?.title) w.push("No browser tab title is set.");
    return [...w, ...legalChecks("portfolio", c)];
  },
};
