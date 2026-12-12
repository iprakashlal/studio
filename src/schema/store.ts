import { legalChecks } from "../lib/legal";
import { heroGfxField } from "./herogfx";
import type { Card, Category, Field, TemplateDef } from "./types";
import { uid, vpaOk, paypalOk, httpsOk } from "../lib/util";
import { BODY_FONTS, DISPLAY_FONTS, LINE_BREAKS_AXIS, SHOP_THEMES, STORE_AXES, STORE_LAYOUT_AXIS, onColor, storeThemeValues } from "../themes/catalog";
import { couponsCategory } from "./common";
import { themeOnly, gstCategory, adminCategory, loyaltyCard, accountsCategory, accountLookCard, legalCategory, codeCategory, customCodeCategory, withSectionBg, videoCategory, wallCategory, socialCategory, logoFields, consentCategory, emailsCategory, i18nCategory, prepareI18n, featuresCategory, festivalCategory, menuCategory, menuItem, prepareMenu, MENU_SPECIAL, staticPagesCategory, heroSlidesCard, prepareSlides, prepareMaintenance, seoCategory, warrantyCategory, customFontsCard, feedsCategory } from "./common";
import { NAV_MODE_FIELD, NAV_MODE_MOB_FIELD, themeCards, PATTERN_COLOUR_FIELDS } from "../themes/fields";
/** Every order the four parts of the checkout form can be in ("" is the usual one). The shop's script reads the names. */
const CO_NAMES: Record<string, string> = { contact: "Your details", address: "Delivery address", notes: "Notes", pay: "Payment" };
const perms = (a: string[]): string[][] => (a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r])));
const CO_ORDERS = perms(Object.keys(CO_NAMES)).map((o, i) => ({ value: i ? o.join(",") : "", label: o.map((k) => CO_NAMES[k]).join(" → ") + (i ? "" : " (usual)") }));

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "SGD", "AUD", "CAD"];
const FONTS_D = DISPLAY_FONTS;
const FONTS_B = BODY_FONTS;
const g2 = (...fields: Field[]): Field => ({ t: "grid", cols: 2, fields });
const g3 = (...fields: Field[]): Field => ({ t: "grid", cols: 3, fields });

/** The product-led heroes (Showroom, Big word, Rail, Scatter, Hangers, Colour block): what they show and how they move.
 *  Shown with those layouts only; read by assets/store.js (hxOpt, hxItems). */
const PRODUCT_HEROES = ["showroom", "bigword", "rail", "scatter", "hangers", "colorblock"];
const productHeroCard = (): Card => ({
  title: "Product hero", showIf: (c) => PRODUCT_HEROES.includes(c?.theme?.layout),
  fields: [
    { t: "note", text: "This hero shows products in the middle of the page. Leave it on your products (featured ones first), or give it pictures of its own." },
    { t: "select", path: "home.hero.pick.source", label: "What it shows", options: [{ value: "", label: "My products, featured first" }, { value: "own", label: "Pictures I add here" }] },
    { t: "when", path: "home.hero.pick.source", is: "own", fields: [
      { t: "list", path: "home.hero.pick.items", add: () => ({ title: "", price: "", link: "" }), max: 14, title: (it) => it.title || "Picture",
        item: [{ t: "image", path: "image", label: "Picture", hint: "A product on a plain or see-through background looks best." }, g3({ t: "text", path: "title", label: "Name" }, { t: "text", path: "price", label: "Price line", ph: "₹1,499" }, { t: "text", path: "link", label: "Link", ph: "shop.html", hint: "A web address, or a page of the shop such as shop.html." })] },
    ] },
    g3({ t: "text", path: "home.hero.pick.word", label: "Big word behind (Showroom, Big word)", ph: "Your shop's name" },
      { t: "number", path: "home.hero.pick.count", label: "How many (Showroom, Scatter, Hangers)", min: 3, step: 1, hint: "Empty: 5, 9 and 10. Up to 9 for Showroom and Scatter, 14 for Hangers." },
      { t: "color", path: "home.hero.pick.panel", label: "Panel colour (Colour block; empty: the accent)" }),
    g3({ t: "select", path: "home.hero.pick.secs", label: "Next product every (Showroom)", options: [{ value: "", label: "4 seconds" }, { value: "3", label: "3 seconds" }, { value: "6", label: "6 seconds" }, { value: "10", label: "10 seconds" }, { value: "off", label: "Never (visitors step through)" }] },
      { t: "toggle", path: "home.hero.pick.noArc", label: "Hide the arc (Showroom)" }, { t: "toggle", path: "home.hero.pick.still", label: "Keep the hero still (no floating, drifting or turning)" }),
  ],
});

const schema: Category[] = [
  {
    id: "look", label: "Theme & layout", group: "Design", desc: `Choose from ${SHOP_THEMES.length} themes, then fine-tune the layout, elements and animation.`,
    cards: [...withSticker(themeCards([STORE_AXES.look, STORE_AXES.grid, STORE_AXES.product], "“Stacked” puts the hero text over a full-width image. Visitors who ask their device for reduced motion always get a still page.", STORE_LAYOUT_AXIS)), accountLookCard("store")],
  },
  {
    id: "theme", label: "Brand & theme", group: "Design", desc: "Store name, logo, colours, fonts and the announcement bar.",
    cards: [
      { title: "Brand", fields: [g2({ t: "text", path: "brand.name", label: "Store name" }, { t: "text", path: "brand.tagline", label: "Tagline", ml: true }), { t: "image", path: "brand.logo", label: "Logo (square works best)" },
        { t: "range", path: "theme.logoRadius", label: "Logo shape: 0 = square, 50 = circle", min: 0, max: 50, step: 1, unit: "%" },
        { t: "note", text: "The logo shape is used next to the store name and for the icon in the browser tab. Without a logo image, the icon shows your initials." },
        ...logoFields("brand.logo", 38, "the home page's title"),
        { t: "toggle", path: "brand.showName", label: "Show the store name next to the logo" }] },
      { title: "Announcement bar", fields: [{ t: "toggle", path: "brand.showAnnouncement", label: "Show the bar above the menu" }, { t: "text", path: "brand.announcement", label: "Message", ml: true }] },
      { title: "Colours", fields: [{ t: "paletteFrom" }, g3(
        { t: "color", path: "theme.bg", label: "Background" }, { t: "color", path: "theme.surface", label: "Cards" }, { t: "color", path: "theme.text", label: "Text" },
        { t: "color", path: "theme.soft", label: "Secondary text" }, { t: "color", path: "theme.line", label: "Borders" }, { t: "color", path: "theme.accent", label: "Accent & buttons" },
        { t: "color", path: "theme.accent2", label: "Second accent" }, { t: "color", path: "theme.sale", label: "Sale & badges" }), ...PATTERN_COLOUR_FIELDS] },
      { title: "Typography & corners", fields: [g2({ t: "select", path: "theme.fontDisplay", label: "Headings font", options: FONTS_D }, { t: "select", path: "theme.fontBody", label: "Body font", options: FONTS_B }),
        { t: "range", path: "theme.radius", label: "Corner radius", min: 0, max: 28, step: 1, unit: "px" },
        { t: "select", path: "theme.lineBreaks", label: LINE_BREAKS_AXIS.label, options: LINE_BREAKS_AXIS.options.map(([value, label]) => ({ value, label })) },
        { t: "note", text: "Headings and titles break where you press Enter. With “As typed”, a heading you typed on one line stays on one line (it shrinks a little to fit, and only wraps on screens too narrow for it)." }] },
      customFontsCard(),
    ],
  },
  {
    id: "nav", label: "Menu & pages", group: "Design", desc: "Menu labels, how the menu behaves when scrolling, and which pages appear.",
    cards: [
      { title: "Menu titles", fields: [g2({ t: "text", path: "nav.home", label: "Home" }, { t: "text", path: "nav.shop", label: "Shop" }, { t: "text", path: "nav.portfolio", label: "Story / portfolio page" }, { t: "text", path: "nav.cart", label: "Cart" }, { t: "text", path: "nav.account", label: "Account (when sign-in is on)" }),
        { t: "toggle", path: "nav.showPortfolio", label: "Show the story / portfolio page in the menu" },
        { t: "toggle", path: "nav.crumbs", label: "Show the page trail (Shop / Category / Product, Home / Page name) at the top of pages" }] },
      { title: "Menu when scrolling", fields: [NAV_MODE_FIELD, NAV_MODE_MOB_FIELD, { t: "note", text: "Theme default keeps the menu at the top of the screen while shoppers scroll. The same setting is under Theme & layout." }] },
    ],
  },
  menuCategory({ where: "the shop's pages (Home, Shop, your story, custom pages and Account)", targets: [{ value: "home", label: "Home" }, { value: "shop", label: "Shop (all products)" }, { value: "cat", label: "A product category" }, { value: "portfolio", label: "Story / portfolio page" }, { value: "policies", label: "Policies" }, { value: "warranty", label: "Warranty & status check" }, { value: "account", label: "Account" }, { value: "cart", label: "Cart" }], special: MENU_SPECIAL,
    extra: [{ t: "when", local: true, path: "to", is: "cat", fields: [{ t: "ref", path: "cat", label: "Category", source: "categories", valueKey: "id", labelKey: "name", empty: "Choose a category" }] }] }, "Design"),
  {
    id: "home", label: "Home page", group: "Pages", desc: "The landing page: hero, featured products, categories, banner and reviews.",
    cards: [
      { title: "Hero", fields: [{ t: "text", path: "home.hero.eyebrow", label: "Small label", ml: true }, { t: "text", path: "home.hero.title", label: "Headline", ml: true }, { t: "textarea", path: "home.hero.text", label: "Text", hint: "Line breaks you type show on the site." },
        { t: "text", path: "home.hero.cta", label: "Button label" }, { t: "image", path: "home.hero.image", label: "Hero image", hint: "Wide images look best. Without one, a pattern in your colours is used." },
        { t: "videoFile", path: "home.hero.video", label: "Or a hero video", hint: "MP4 or WebM, up to 20 MB. It plays silently on a loop in the image's place; the image is shown first, while it loads. A short clip works best." }] },
      productHeroCard(),
      { title: "Picture or graphic", fields: heroGfxField("home.hero.graphic", "Your picture, video or collage (as set above)") },
      heroSlidesCard("home.hero", "the hero image or collage"),
      { title: "Featured products", fields: [g2({ t: "text", path: "home.featuredTitle", label: "Title", ml: true }, { t: "text", path: "home.featuredText", label: "Line under the title", ml: true }),
        { t: "note", text: "Mark products as featured under Products. Up to 8 are shown." }] },
      { title: "Categories", fields: [{ t: "toggle", path: "home.showCategories", label: "Show categories on the home page" }, { t: "text", path: "home.categoriesTitle", label: "Title", ml: true }] },
      { title: "Banner", fields: [{ t: "toggle", path: "home.banner.show", label: "Show the banner" }, { t: "text", path: "home.banner.title", label: "Title", ml: true }, { t: "textarea", path: "home.banner.text", label: "Text", hint: "Line breaks you type show on the site." },
        { t: "text", path: "home.banner.cta", label: "Button label (opens the portfolio page)" }, { t: "image", path: "home.banner.image", label: "Banner image" }] },
      { title: "Reviews from Google", studio: true, fields: [{ t: "googleReviews" }] },
      { title: "Customer reviews", fields: [{ t: "text", path: "home.testimonialsTitle", label: "Title", ml: true },
        { t: "list", path: "home.testimonials", add: () => ({ quote: "", name: "", role: "" }), max: 6, title: (it) => it.name || "Review",
          item: [{ t: "textarea", path: "quote", label: "Quote" }, g2({ t: "text", path: "name", label: "Name" }, { t: "text", path: "role", label: "Detail (city, product)" }), { t: "select", path: "rating", label: "Stars", options: [{ value: "", label: "None" }, { value: "5", label: "★★★★★" }, { value: "4", label: "★★★★" }, { value: "3", label: "★★★" }, { value: "2", label: "★★" }, { value: "1", label: "★" }] }] },
        { t: "note", text: "Only add reviews real customers gave you.", tone: "warn" }] },
    ],
  },
  {
    id: "products", label: "Products", group: "Catalogue", desc: "Everything you sell, each with its own page, plus product reviews and stock counting.",
    cards: [
      { title: "Fill in from a PDF or pamphlet", studio: true, fields: [{ t: "pamphlet" }] },
      { title: "Product photos in bulk", fields: [{ t: "bulkPhotos", kind: "product" }] },
      { title: "Products", fields: [{ t: "list", path: "products", title: (it) => `${it.name || "Untitled"} · ${Number(it.price) || 0}${it.featured ? " · featured" : ""}${it.stock === "out" ? " · sold out" : ""}${it.sample ? " · sample" : ""}`,
        add: () => ({ id: uid("p"), slug: "", name: "New product", category: "", price: 999, compareAt: 0, images: [], short: "", description: "", features: [], optionName: "", options: [], stock: "in", featured: false, badge: "" }),
        item: [
          g2({ t: "text", path: "name", label: "Name" }, { t: "ref", path: "category", label: "Category", source: "categories", valueKey: "id", labelKey: "name", empty: "No category" }),
          g3({ t: "number", path: "price", label: "Price", min: 0, step: 1 }, { t: "number", path: "compareAt", label: "Was price (optional)", min: 0, step: 1 }, { t: "select", path: "stock", label: "Stock", options: [{ value: "in", label: "In stock" }, { value: "low", label: "Low stock" }, { value: "out", label: "Sold out" }] }),
          { t: "when", path: "gst.on", is: "true", fields: [g2({ t: "text", path: "hsn", label: "HSN code (for the GST invoice)", ph: "the shop's default" }, { t: "select", path: "gstRate", label: "GST rate", options: [{ value: "", label: "The shop's default rate" }, ...["0", "0.25", "3", "5", "12", "18", "28"].map((v) => ({ value: v, label: v + "%" }))] })] },
          { t: "images", path: "images", label: "Photos", hint: "The first photo is the main one." },
          { t: "text", path: "short", label: "One-line summary" },
          { t: "textarea", path: "description", label: "Description", rows: 5, hint: "Leave a blank line between paragraphs." },
          { t: "strings", path: "features", label: "Key details", addLabel: "Add detail" },
          g2({ t: "text", path: "optionName", label: "Option name (e.g. Size)" }, { t: "text", path: "badge", label: "Badge (e.g. New)" }),
          { t: "strings", path: "options", label: "Option choices", addLabel: "Add choice" },
          { t: "toggle", path: "kindsOn", label: "This product comes in varieties with their own prices (the buyer must choose one)" },
          { t: "when", path: "kindsOn", is: "true", local: true, fields: [
            { t: "text", path: "kindName", label: "What the varieties are called", ph: "Variety" },
            { t: "list", path: "kinds", label: "Varieties with their own prices", max: 20, title: (it) => `${it.label || "Variety"}${it.price !== "" && it.price != null ? " · " + it.price : ""}`, add: () => ({ label: "", price: 0 }), item: [g2({ t: "text", path: "label", label: "Variety", ph: "500 g" }, { t: "number", path: "price", label: "Price", min: 0, step: 1 })] },
            { t: "note", text: "The product page shows the varieties as buttons with none chosen: the price shows “From” the lowest one until the buyer picks, and it can only be added to the cart after that. The product's own Price is not used then. Options without a price (colour, say) still go in the Options list." }] },
          g2({ t: "toggle", path: "featured", label: "Feature on the home page" }, { t: "text", path: "slug", label: "Page address (optional)", ph: "made from the name" }),
          { t: "toggle", path: "sample", label: "This is a sample product (warns before export)" },
        ] }] },
      { title: "Product reviews", fields: [
        { t: "toggle", path: "reviews.on", label: "Let customers review products (stars and a few words, on each product page)" },
        { t: "when", path: "reviews.on", is: "true", fields: [
          { t: "toggle", path: "reviews.auto", label: "Show reviews straight away (off: you approve each one first)" },
          { t: "toggle", path: "reviews.trustBuyers", label: "…but only approve-first for people who haven't ordered it (a buyer's review shows straight away)" },
          { t: "toggle", path: "reviews.buyersOnly", label: "Only people who ordered it can review it (matched by the email they ordered with)" },
          g2({ t: "toggle", path: "reviews.alert", def: true, label: "Email me when a review needs approving" }, { t: "text", path: "reviews.alertTo", label: "Send those emails to (optional)", ph: "you@example.com", hint: "Empty uses the address new orders go to." }),
        ] },
        { t: "note", text: "Reviews, approving, hiding and replying are under Product reviews (in the menu, under Orders & customers). Only the reviewer's first name and last initial are shown, never the email address. A reviewer's email decides “Verified buyer”: it must match the email on an order for that item. It runs on the site's own Cloudflare database, so the site must be hosted there and published once after this is switched on." },
      ] },
      { title: "Stock", fields: [
        { t: "toggle", path: "inventory.on", label: "Count stock (products you give a quantity sell out by themselves)" },
        { t: "when", path: "inventory.on", is: "true", fields: [
          g2({ t: "number", path: "inventory.leftAt", label: "Say “Only N left” at or below", min: 0, step: 1, hint: "Empty means 5. 0 never shows how many are left." }, { t: "text", path: "inventory.alertTo", label: "Send low-stock emails to (optional)", ph: "you@example.com", hint: "Empty uses the address new orders go to." }),
          { t: "toggle", path: "inventory.alert", def: true, label: "Email me when a product runs low or sells out" },
        ] },
        { t: "note", text: "Enter the quantities under Stock (in the menu, under Products & stock). Only products you give a quantity are counted; the rest sell without a limit, and “Stock” on each product still works as before. Counting runs on the site's own Cloudflare database, so the site must be hosted there and published once after switching this on." },
      ] },
    ],
  },

  {
    id: "categories", label: "Categories", group: "Catalogue", desc: "Group products. Shoppers can filter the shop by category.",
    cards: [
      { title: "Categories", fields: [{ t: "list", path: "categories", title: (it) => it.name || "Category", add: () => ({ id: uid("c"), name: "New category", description: "", image: null }),
        item: [g2({ t: "text", path: "name", label: "Name" }, { t: "text", path: "id", label: "Short code (used in links)" }), { t: "text", path: "description", label: "Description" }, { t: "image", path: "image", label: "Image" }] },
        { t: "note", text: "Changing a short code un-links products that use it. Pick the category again on those products." }] },
    ],
  },
  videoCategory("Pages"),
  wallCategory("Pages", undefined, "", true),
  socialCategory("Pages"),
  feedsCategory("Selling", "products"),
  {
    id: "shop", label: "Shop page", group: "Pages", desc: "The product listing page.",
    cards: [
      { title: "Shop page", fields: [g2({ t: "text", path: "shop.title", label: "Title", ml: true }, { t: "select", path: "shop.sortDefault", label: "Default sort", options: [{ value: "featured", label: "Featured first" }, { value: "new", label: "Newest first" }, { value: "low", label: "Price: low to high" }, { value: "high", label: "Price: high to low" }] }),
        { t: "textarea", path: "shop.intro", label: "Intro" }, { t: "toggle", path: "shop.showSearch", label: "Show the search box" }, { t: "text", path: "shop.emptyText", label: "Text when nothing matches" }] },
    ],
  },
  {
    id: "portfolio", label: "Portfolio page", group: "Pages", desc: "Your story, numbers and past work, on its own page.",
    cards: [
      { title: "Intro", fields: [g2({ t: "text", path: "portfolio.eyebrow", label: "Small label", ml: true }, { t: "text", path: "portfolio.title", label: "Title", ml: true }), { t: "textarea", path: "portfolio.intro", label: "Intro" }, { t: "image", path: "portfolio.image", label: "Image" }] },
      { title: "Story", fields: [{ t: "text", path: "portfolio.storyTitle", label: "Title", ml: true }, { t: "textarea", path: "portfolio.story", label: "Story", rows: 6, hint: "Leave a blank line between paragraphs." }] },
      { title: "Numbers", fields: [{ t: "list", path: "portfolio.stats", add: () => ({ value: "10+", label: "Label" }), max: 4, title: (it) => `${it.value} ${it.label}`, item: [g2({ t: "text", path: "value", label: "Value" }, { t: "text", path: "label", label: "Label" })] }] },
      { title: "Work", fields: [{ t: "text", path: "portfolio.workTitle", label: "Section title", ml: true },
        { t: "list", path: "portfolio.work", add: () => ({ title: "Project", text: "", tag: "", image: null, link: "" }), title: (it) => it.title || "Project",
          item: [g2({ t: "text", path: "title", label: "Title" }, { t: "text", path: "tag", label: "Tag" }), { t: "textarea", path: "text", label: "Description" }, { t: "image", path: "image", label: "Image" }, { t: "text", path: "link", label: "Link (optional)", check: "https" }] }] },
      { title: "Call to action", fields: [{ t: "text", path: "portfolio.ctaTitle", label: "Title", ml: true }, { t: "textarea", path: "portfolio.ctaText", label: "Text" }, { t: "text", path: "portfolio.ctaButton", label: "Button label (opens the shop)" }] },
    ],
  },
  {
    id: "pricing", label: "Prices & tax", group: "Selling", desc: "Currency, tax, minimum order and order numbers used in the cart and checkout.",
    cards: [
      { title: "Prices", fields: [g3({ t: "select", path: "settings.currency", label: "Currency", options: CURRENCIES }, { t: "number", path: "settings.minOrder", label: "Minimum order", min: 0 }, { t: "number", path: "settings.maxQty", label: "Max quantity per item", min: 1 })] },
      { title: "Tax", fields: [g3({ t: "number", path: "settings.taxPercent", label: "Tax %", min: 0, step: 0.1 }, { t: "text", path: "settings.taxLabel", label: "Tax name" }, { t: "toggle", path: "settings.taxIncluded", label: "Prices include tax" })] },
      { title: "Order numbers", fields: [{ t: "text", path: "settings.orderPrefix", label: "Order number prefix", hint: "Orders look like PREFIX-1105-4821." }] },
    ],
  },
  {
    id: "delivery", label: "Delivery areas", group: "Selling", desc: "The standard shipping fee, which PIN codes you deliver to, what each area costs and how long it takes. Shoppers check their PIN on the product page and in the cart.",
    cards: [
      { title: "Standard shipping", fields: [g2({ t: "number", path: "settings.shippingFee", label: "Shipping fee", min: 0 }, { t: "number", path: "settings.freeShippingOver", label: "Free shipping over (0 = never)", min: 0 })] },
      { title: "Delivery by PIN code", fields: [
        { t: "toggle", path: "shipping.on", label: "Deliver by PIN code" },
        { t: "note", text: "While this is off, every order ships at the standard shipping fee above. Switch it on to set areas with their own charge, delivery time and cash-on-delivery rule, and to stop orders from places you don't reach." },
        { t: "when", path: "shipping.on", is: "true", fields: [
          { t: "list", path: "shipping.zones", max: 30, add: () => ({ id: "z-" + Math.random().toString(36).slice(2, 8), on: true, name: "New area", pins: "", fee: "", freeOver: "", days: "", cod: true }),
            title: (it) => `${it?.name || "Area"}${it?.fee !== "" && it?.fee != null ? ` · ${Number(it.fee) ? "fee " + it.fee : "free"}` : ""}${it?.days ? ` · ${it.days}` : ""}${it?.on === false ? " · off" : ""}`,
            item: [
              g2({ t: "text", path: "name", label: "Area name (for you)", ph: "Mumbai" }, { t: "toggle", path: "on", label: "Deliver here" }),
              { t: "textarea", path: "pins", label: "PIN codes", rows: 2, hint: "Separate with commas. A full PIN (400001), a range (400001-400104), or the first digits for a whole region (40 covers every PIN starting with 40)." },
              g3({ t: "number", path: "fee", label: "Shipping fee", min: 0, hint: "Empty uses the flat fee." }, { t: "number", path: "freeOver", label: "Free over", min: 0, hint: "Empty uses the shop's rule." }, { t: "text", path: "days", label: "Delivery time", ph: "2–3 days" }),
              { t: "toggle", path: "cod", label: "Cash on delivery available here" },
            ] },
          { t: "note", text: "Areas are checked from the top: the first one that covers a PIN wins. Put the most specific area first." },
        ] },
      ] },
      { title: "Everywhere else", fields: [
        { t: "when", path: "shipping.on", is: "true", fields: [
          { t: "select", path: "shipping.rest", label: "A PIN code that no area covers", options: [{ value: "serve", label: "Still deliver there" }, { value: "no", label: "Don't deliver: the order is stopped" }] },
          { t: "when", path: "shipping.rest", is: "serve", fields: [g3({ t: "number", path: "shipping.restFee", label: "Shipping fee", min: 0, hint: "Empty uses the flat fee." }, { t: "text", path: "shipping.restDays", label: "Delivery time", ph: "5–7 days" }, { t: "toggle", path: "shipping.restCod", label: "Cash on delivery" })] },
          { t: "when", path: "shipping.rest", is: "no", fields: [{ t: "text", path: "shipping.blockMsg", label: "What shoppers are told", ph: "Sorry, we don't deliver to that PIN code yet." }] },
          { t: "text", path: "shipping.checkLabel", label: "Label above the PIN box", ph: "Check delivery to your PIN code" },
        ] },
      ] },
      { title: "Couriers and tracking", fields: [
        { t: "note", text: "When an order ships, open it under Purchased orders, choose the courier (Blue Dart, Delhivery, DTDC, Xpressbees, Ecom Express, Ekart, India Post and more) and type its tracking number, then press “Save and mark as shipped”: the customer is emailed, and sees the courier, the number and a tracking link on their order page and under My account." },
        { t: "note", text: "To show where the parcel is, scan by scan, connect your courier's or tracking service's API under Couriers, WhatsApp & SMS → Courier tracking: Blue Dart, Delhivery, DTDC, Xpressbees and Ecom Express directly; Shiprocket, NimbusPost and iThink Logistics for what you book through them; ClickPost, AfterShip, TrackingMore, Ship24 and 17TRACK for almost any courier; or any other tracking API by its address. Orders then move to Out for delivery and Completed by themselves." },
        { t: "note", text: "Customers can look an order up with its number and the mobile number or email they ordered with at checkout.html?track=1 on your shop. Add it to your menu or footer as a custom link named “Track order”." },
      ] },
    ],
  },
  gstCategory("store"),
  {
    id: "checkout", label: "Checkout", group: "Selling", desc: "What shoppers fill in, what they see after ordering, and reminders for abandoned carts.",
    cards: [
      { title: "Form", fields: [g2({ t: "text", path: "checkout.title", label: "Page title", ml: true }, { t: "text", path: "checkout.button", label: "Order button label" }), { t: "textarea", path: "checkout.intro", label: "Intro" },
        g3({ t: "toggle", path: "checkout.askPhone", label: "Ask for phone" }, { t: "toggle", path: "checkout.askAddress", label: "Ask for address" }, { t: "toggle", path: "checkout.askNotes", label: "Ask for notes" }),
        { t: "select", path: "checkout.order", label: "Order of the parts on the page", options: CO_ORDERS },
        { t: "select", path: "checkout.need", label: "A shopper must give", options: [{ value: "", label: "Standard: email (and phone if asked above)" }, { value: "phone", label: "Mobile number (email optional)" }, { value: "email", label: "Email address (mobile optional)" }, { value: "both", label: "Both mobile number and email" }, { value: "either", label: "Either one: mobile number or email" }] },
        { t: "toggle", path: "checkout.verifyPhone", label: "Verify the mobile number with a code before the order is placed" },
        { t: "when", path: "checkout.verifyPhone", is: "true", fields: [{ t: "note", text: "The shopper gets a code on WhatsApp or by SMS and enters it at checkout (“Verify” sits inside the mobile number box); the order then shows the number as verified. It needs WhatsApp or SMS set up with a code template. Until one is, nothing is asked and orders go through as before. Switching it on here is the same as ticking “Ask customers to verify their mobile number” in the WhatsApp or SMS card." }] },
        { t: "toggle", path: "checkout.verifyEmail", label: "Verify the email address with a code before the order is placed" },
        { t: "when", path: "checkout.verifyEmail", is: "true", fields: [{ t: "note", text: "The shopper is emailed a 6-digit code and enters it at checkout; the order then shows “Email: verified by a code” under Purchased orders. This works on a shop hosted on Cloudflare, and the codes are sent by that database's own email (Resend). While its sender is still in test mode, codes can't reach shoppers: orders are then let through and marked “not verified”, so nobody is locked out. Send from your own domain (hosting window → Email settings) to verify everyone. An email address is checked only when one is given: choose Email or Both above to ask every shopper for it." }] },
        { t: "note", text: "Any choice but Standard shows both boxes, with the one that isn't required marked optional. A shop with customer accounts always needs the email. Points are spent with a WhatsApp code, so they need a phone number." }] },
      { title: "After ordering", fields: [{ t: "text", path: "checkout.successTitle", label: "Title", ml: true }, { t: "textarea", path: "checkout.successText", label: "Text" }] },
      { title: "Abandoned carts", fields: [
        { t: "toggle", path: "recovery.on", label: "Remind shoppers who leave their cart (they must have typed their email at checkout)" },
        { t: "when", path: "recovery.on", is: "true", fields: [
          g2({ t: "number", path: "recovery.after", label: "First reminder after (hours)", min: 1, step: 1, hint: "Empty means 1." }, { t: "number", path: "recovery.again", label: "Second reminder after (hours)", min: 0, step: 1, hint: "Empty means 24. 0 sends only one." }),
          { t: "text", path: "recovery.subject", label: "Email subject", ph: "You left something in your cart at {shop}" },
          { t: "textarea", path: "recovery.body", label: "Email text", hint: "Use {name}, {items}, {total}, {shop} and {offer}. The button back to the cart is added for you. Empty uses the standard wording." },
          g2({ t: "text", path: "recovery.offer", label: "Offer line (optional)", ph: "Use code COMEBACK10 for 10% off" }, { t: "text", path: "recovery.button", label: "Button label", ph: "Back to my cart" }),
          { t: "text", path: "recovery.url", label: "Address of this page (optional)", ph: "https://yourshop.com/checkout.html", hint: "Where the button goes. Empty uses the page the shopper was on." },
          { t: "toggle", path: "recovery.auto", def: true, label: "Send reminders by themselves (off: only when you press “Remind now”)" },
        ] },
        { t: "note", text: "Carts and the Remind now button are under Abandoned carts (in the menu, under Orders & customers). Every email has a link to stop reminders, an order from the same email closes the cart, and a site sends at most 50 reminders a day. Reminders are sent while the site is being visited, so a very quiet site may send them a little late. It runs on the site's own Cloudflare database, so the site must be hosted there and published once after this is switched on." },
      ] },
    ],
  },

  accountsCategory("store"),
  couponsCategory("store"),
  {
    id: "payments", label: "Payments", group: "Selling", desc: "Turn on the ways customers can pay. A gateway shows at checkout once its keys are saved. The keys are kept on the shop's own Cloudflare database (Host to External Services), encrypted.",
    cards: [
      { title: "Online payment", fields: [{ t: "toggle", path: "payments.off", label: "Switch online payment off" }, { t: "note", text: "While it is off, customers still order and pay by cash on delivery. The payment companies below keep their settings and come back when you switch it on again." }] },
      { title: "UPI", fields: [{ t: "toggle", path: "payments.upi.enabled", label: "Accept UPI (INR only)" }, g2({ t: "text", path: "payments.upi.vpa", label: "UPI ID", ph: "name@bank", check: "vpa" }, { t: "text", path: "payments.upi.payeeName", label: "Payee name (as your bank shows it)" }),
        { t: "text", path: "payments.upi.label", label: "Label at checkout" }, { t: "note", text: "The customer pays first: checkout shows a UPI QR code and app button with the exact order total and order number, and the order is placed only when they enter the payment's 12-digit reference number (UTR). On a shop hosted on your Cloudflare database the order then appears under Purchased orders as “Payment to check”; find the reference in your UPI app and press Payment received. For confirmation with no checking at all, turn on Razorpay, which includes UPI." }] },
      { title: "Razorpay", fields: [{ t: "toggle", path: "payments.razorpay.enabled", label: "Accept Razorpay (UPI, cards, netbanking): confirmed automatically" },
        { t: "connection", kind: "rz" },
        { t: "note", text: "Razorpay tells your database by itself that the money arrived, so the order is placed and marked Paid with no checking by you. The amount is worked out by your database from your products, delivery charges and tax, not by the customer's phone. Razorpay charges its usual fee per payment. Prices in INR only. Try it with a rzp_test_ key first: test mode takes no real money." },
        { t: "text", path: "payments.razorpay.label", label: "Label at checkout" }] },
      { title: "Cashfree", fields: [{ t: "toggle", path: "payments.cashfree.enabled", label: "Accept Cashfree (UPI, cards, netbanking): confirmed automatically" },
        { t: "connection", kind: "cf" },
        { t: "note", text: "The customer pays on Cashfree's page and comes back to the shop; your database then asks Cashfree whether the money arrived, and only then places the order, marked Paid, under Purchased orders. Needs the customer's 10-digit mobile number (keep Ask for phone on). Prices in INR only. Tick the test switch with sandbox keys to try it with no real money." },
        { t: "text", path: "payments.cashfree.label", label: "Label at checkout" }] },
      { title: "PhonePe", fields: [{ t: "toggle", path: "payments.phonepe.enabled", label: "Accept PhonePe (UPI, cards, netbanking): confirmed automatically" },
        { t: "connection", kind: "pe" },
        { t: "note", text: "The customer pays on PhonePe's page and comes back to the shop; your database then asks PhonePe whether the money arrived, and only then places the order, marked Paid, under Purchased orders. Prices in INR only. Use the Client ID, version and secret of PhonePe's Standard Checkout." },
        { t: "text", path: "payments.phonepe.label", label: "Label at checkout" }] },
      { title: "Stripe", fields: [{ t: "toggle", path: "payments.stripe.enabled", label: "Accept Stripe (cards from any country): confirmed automatically" },
        { t: "connection", kind: "st" },
        { t: "note", text: "The customer pays on Stripe's page and comes back to the shop; your database then asks Stripe whether the money arrived, and only then places the order, marked Paid, under Purchased orders." },
        { t: "text", path: "payments.stripe.label", label: "Label at checkout" }] },
      { title: "PayPal", fields: [{ t: "toggle", path: "payments.paypal.enabled", label: "Accept PayPal: confirmed automatically" },
        { t: "connection", kind: "pp" },
        { t: "note", text: "The customer pays on PayPal's page and comes back to the shop; your database then collects the payment and only then places the order, marked Paid, under Purchased orders. PayPal doesn't take INR: use it for a shop priced in USD, EUR or GBP." },
        { t: "text", path: "payments.paypal.label", label: "Label at checkout" }] },
      { title: "Cash on delivery", fields: [{ t: "toggle", path: "payments.cod.enabled", label: "Offer cash on delivery" }, g2({ t: "text", path: "payments.cod.label", label: "Label at checkout" }, { t: "text", path: "payments.cod.note", label: "Note" })] },
    ],
  },
  {
    id: "orders", label: "Order delivery", group: "Selling", desc: "Where new orders reach you. This site has no server, so each order is sent to you as a pre-filled message.",
    cards: [
      { title: "Send orders to", fields: [g2({ t: "text", path: "orders.whatsapp", label: "WhatsApp number with country code", ph: "+91 98xxxxxx", check: "phone" }, { t: "text", path: "orders.email", label: "Email", check: "email" }),
        { t: "select", path: "orders.sendVia", label: "How customers send the order", options: [{ value: "whatsapp", label: "WhatsApp" }, { value: "email", label: "Email" }, { value: "both", label: "Both" }] },
        { t: "text", path: "orders.messageIntro", label: "First line of the order message" },
        { t: "note", text: "After placing an order, the customer taps a button that opens WhatsApp or their email app with the full order. Check payments in your UPI app or payment dashboard before you ship.", tone: "warn" }] },
    ],
  },
  {
    id: "contact", label: "Contact, policies & footer", group: "Pages", desc: "Contact details, store policies and the footer.",
    cards: [
      { title: "Contact", fields: [g2({ t: "text", path: "contact.email", label: "Email", check: "email" }, { t: "text", path: "contact.phone", label: "Phone" }, { t: "text", path: "contact.whatsapp", label: "WhatsApp", check: "phone" }, { t: "text", path: "contact.instagram", label: "Instagram link", check: "https" }),
        { t: "textarea", path: "contact.address", label: "Address", rows: 2 }] },
      { title: "Policies", fields: [{ t: "list", path: "policies", add: () => ({ id: uid("pol"), title: "New policy", text: "" }), title: (it) => it.title || "Policy", item: [{ t: "text", path: "title", label: "Title" }, { t: "textarea", path: "text", label: "Text", rows: 6 }] },
        { t: "note", text: "Payment providers usually ask for shipping, refund and privacy policies on your site." }] },
      { title: "Footer", fields: [{ t: "textarea", path: "footer.text", label: "Footer text", hint: "The short line under the shop's name in the footer." }, { t: "text", path: "footer.legal", label: "Bottom line (copyright)", hint: "The small line at the very bottom. {year} becomes the current year. Leave empty for “© {year} and the shop's name”." }, { t: "toggle", path: "footer.photoCredit", label: "Show the photo credit under the footer (“Photos by … on Unsplash”)", def: true }, { t: "note", text: "Shown only when the site uses free stock photos picked by the Studio. Unsplash and Pexels ask for this credit, so keep it on unless the photos are replaced with your own." }] },
      { title: "Footer link names", fields: [g2({ t: "text", path: "labels.allProducts", label: "“All products” link" }, { t: "text", path: "labels.viewAll", label: "“View all” link on the home page" },
        { t: "text", path: "labels.help", label: "Footer column: help & policies" }, { t: "text", path: "labels.contact", label: "Footer column: contact" })] },
    ],
  },
  staticPagesCategory("page"),
  warrantyCategory("page"),
  emailsCategory(false, true),
  featuresCategory(),
  festivalCategory(),
  i18nCategory(),
  seoCategory(true),
  consentCategory(),
  legalCategory(),
  adminCategory(),
  customCodeCategory(),
  codeCategory(),
];
{ const k = schema.find((c) => c.id === "pricing"); if (k) k.cards.push(loyaltyCard("store")); }
themeOnly(schema, [["theme.buttons", "look", ["neu", "spatial"]], ["theme.nav", "look", ["neu", "spatial"]], ["theme.pattern", "look", ["spatial"]], ["home.hero.image", "layout", ["minimal"]], ["home.hero.video", "layout", ["minimal"]], ["home.hero.image", "heroArt", ["none"]], ["home.hero.video", "heroArt", ["none"]]]);
withSectionBg(schema, { wall: [["wall", "Background & text of the social wall"]], home: [["hero", "Background & text: hero"], ["featured", "Background & text: featured products"], ["categories", "Background & text: categories"], ["banner", "Background & text: banner"], ["reviews", "Background & text: customer reviews"]], contact: [["footer", "Background & text: footer"], ["policies", "Background & text: policy sections"]], shop: [["page", "Background & text: headings of the shop, cart, checkout and policy pages"]], products: [["related", "Background & text: “You may also like” (on a product page)"]], portfolio: [["pfhero", "Background & text: top of the portfolio page"], ["portfolio", "Background & text: portfolio page sections"]] }, [...FONTS_D, ...FONTS_B]);

/** Defaults for settings added after a shop was made. */

export const STORE_LABELS = { allProducts: "All products", viewAll: "View all", help: "Help", contact: "Contact" };
export function prepareStore(c: any) {
  if (c && typeof c === "object") {
    const H = c.shipping && typeof c.shipping === "object" ? c.shipping : {};
    c.shipping = { on: false, rest: "serve", restFee: "", restDays: "", restCod: true, blockMsg: "", checkLabel: "", ...H, zones: Array.isArray(H.zones) ? H.zones : [] };
    const G = c.gst && typeof c.gst === "object" ? c.gst : {};
    c.gst = { on: false, legalName: "", gstin: "", address: "", state: "", pan: "", prefix: "INV-", defaultHsn: "", askGstin: false, sign: "", notes: "", ...G, defaultRate: String(G.defaultRate ?? "18") };
  }
  if (c && typeof c === "object" && c.home?.hero) prepareSlides(c.home.hero, "#000000");
  if (c && typeof c === "object") c.loyalty = { on: false, earn: 5, worth: 1, min: 50, maxPct: 50, ...(c.loyalty && typeof c.loyalty === "object" ? c.loyalty : {}) };
  prepareMaintenance(c);
  prepareI18n(c, () => schema);
  prepareMenu(c, () => [menuItem(c.nav?.home || "Home", "home"), { ...menuItem(c.nav?.shop || "Shop", "shop"), children: (Array.isArray(c.categories) ? c.categories : []).slice(0, 12).map((k: any) => menuItem(k.name || "Category", "cat", { cat: k.id })) },
    ...(c.nav?.showPortfolio !== false ? [menuItem(c.nav?.portfolio || "Our story", "portfolio")] : [])],
    [{ to: "account", label: "My account", on: !!c.account?.on }, { to: "cart", label: c.nav?.cart || "Cart", on: true }]);
  if (!c || typeof c !== "object") return;
  const t = c.theme && typeof c.theme === "object" ? c.theme : (c.theme = {});
  if (!t.introBg) t.introBg = t.deep || t.text || "#111111";
  if (!t.introFg) t.introFg = onColor(t.introBg);
  if (t.introTitle === undefined) t.introTitle = "";
  if (!t.introFont) t.introFont = "display";
  if (!t.introCase) t.introCase = "upper";
  if (t.logoRadius === undefined || t.logoRadius === null) t.logoRadius = 26;
  if (!t.scrollEase) t.scrollEase = "light";
  if (!t.lineBreaks) t.lineBreaks = "typed";
  c.labels = { ...STORE_LABELS, ...(c.labels && typeof c.labels === "object" ? c.labels : {}) };
  c.cms = { adminPage: "studio", ...(c.cms && typeof c.cms === "object" ? c.cms : {}) };
  c.seo = { titlePattern: "{page} · {site}", keywords: "", author: "", image: null, siteUrl: "", themeColor: "", noindex: false, googleVerification: "", meta: [], ...(c.seo && typeof c.seo === "object" ? c.seo : {}) };
}

export const storeTemplate: TemplateDef = {
  id: "store",
  name: "Shop",
  kind: "Multi page",
  description: "Online shop: home, product listing, product pages, cart, checkout with UPI, Razorpay, Stripe, PayPal or cash on delivery, plus a portfolio page.",
  pages: [
    { file: "index.html", label: "Home" },
    { file: "shop.html", label: "Shop" },
    { file: "product.html", label: "Product" },
    { file: "cart.html", label: "Cart" },
    { file: "checkout.html", label: "Checkout" },
    { file: "portfolio.html", label: "Portfolio" },
    { file: "policies.html", label: "Policies" },
  ],
  schema,
  colorKeys: [{ key: "accent", label: "Accent" }, { key: "accent2", label: "Second accent" }, { key: "sale", label: "Sale" }, { key: "text", label: "Text" }, { key: "surface", label: "Cards" }],
  themes: SHOP_THEMES,
  themePath: "theme",
  themeValues: storeThemeValues,
  prepare: prepareStore,
  summary: (c) => `${(c?.products || []).length} products`,
  checks: (c) => {
    const w: string[] = [];
    const p = c?.payments || {};
    const live = (p.upi?.enabled && vpaOk(p.upi.vpa)) || (p.razorpay?.enabled && httpsOk(p.razorpay.link)) || (p.stripe?.enabled && httpsOk(p.stripe.link)) || (p.paypal?.enabled && paypalOk(p.paypal.username)) || p.cod?.enabled
      // A gateway whose keys are on the shop's own database: the editor can't see the keys, so the switch counts.
      || ((p.razorpay?.enabled || p.cashfree?.enabled || p.phonepe?.enabled || p.stripe?.enabled || p.paypal?.enabled));
    if (!live) w.push("No payment method is switched on with valid details.");
    if (!c?.orders?.whatsapp && !c?.orders?.email) w.push("No WhatsApp number or email is set to receive orders.");
    if (!(c?.products || []).length) w.push("The shop has no products.");
    const samples = (c?.products || []).filter((x: any) => x.sample).length;
    if (samples) w.push(`${samples} sample product${samples > 1 ? "s are" : " is"} still in the catalogue.`);
    return [...w, ...legalChecks("store", c)];
  },
};

/** A shop's products without a photo show a stand-in picture with the element pack's sticker: this lets the owner hide the sticker. */
function withSticker<T extends { title: string; fields: any[] }>(cards: T[]): T[] { return cards.map((c) => (c.title === "Element pack" ? { ...c, fields: [...c.fields, { t: "toggle", path: "theme.noSticker", label: "Hide the sticker on product pictures that stand in for a missing photo" }] } : c)); }

