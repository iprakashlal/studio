/* Business / professional portfolio runtime. Renders every page from content.json.
   One page with all sections, or several pages (Home, Services, Work, About, Contact).
   The enquiry form saves to Supabase when the site has it (hosted sites, or the form's own
   settings), otherwise it opens the visitor's email app addressed to the business. */
(() => {
"use strict";
/* Code Update (content.code): when a site runs its own copy of this code, SiteCode (fx.js) takes the page over before
   anything is drawn. Inside that copy SiteCode is empty, so the copy never hands over again. */
const SC = typeof SiteCode === "undefined" || !SiteCode ? null : SiteCode;
if (SC) SC.track();

/* ============================================================
   DEFAULT CONTENT (also exported as content.json)
   ============================================================ */
const DEFAULT = {
  theme: {
    bg: "#F7F8FA", surface: "#FFFFFF", deep: "#0E1B2C", text: "#0E1B2C", soft: "#5A6678", line: "#DDE2EA", c1: "#1D4ED8", c2: "#0E7490", c3: "#F59E0B",
    fontDisplay: "Plus Jakarta Sans", fontBody: "Inter", radius: 12, preset: "biz-meridian",
    layout: "split", nav: "bar", cards: "outline", buttons: "rounded", heading: "normal", shead: "label", pattern: "none", width: "normal", motionStyle: "rise", bands: "soft", heroArt: "panel",
    cursor: "none", loader: "none", textfx: "none", hoverfx: "none", scrollfx: "none", overlay: "none", herofx: "none", loaderOn: "both",
    introBg: "", introFg: "", introTitle: "", introFont: "display", introCase: "upper", logoRadius: 22, scrollEase: "light", lineBreaks: "typed",
  },
  cms: { adminPage: "studio" },
  poweredBy: { show: true },
  brand: { name: "Picaffectz", tagline: "Strategy, design and engineering for growing companies", logo: null, showName: true },
  site: { multiPage: false, crumbs: true, pageLabels: { home: "Home", services: "Services", products: "Products", work: "Work", about: "About", contact: "Contact" } },
  nav: { cta: "Book a call", ctaTarget: "contact", ctaTargetUrl: "" },
  sections: [
    { id: "hero", label: "Home", show: true, inNav: false },
    { id: "clients", label: "Clients", show: true, inNav: false },
    { id: "services", label: "Services", show: true, inNav: true },
    { id: "stats", label: "Numbers", show: true, inNav: false },
    { id: "products", label: "Products", show: true, inNav: true },
    { id: "work", label: "Work", show: true, inNav: true },
    { id: "about", label: "About", show: true, inNav: true },
    { id: "process", label: "Process", show: true, inNav: false },
    { id: "team", label: "Team", show: true, inNav: true },
    { id: "testimonials", label: "Testimonials", show: true, inNav: false },
    { id: "pricing", label: "Pricing", show: true, inNav: false },
    { id: "faq", label: "FAQ", show: true, inNav: false },
    { id: "cta", label: "Call to action", show: true, inNav: false },
    { id: "wall", label: "Social wall", show: false, inNav: false },
    { id: "contact", label: "Contact", show: true, inNav: true },
  ],
  hero: {
    eyebrow: "Consulting · Design · Engineering",
    title: "We help growing companies\nbuild what's next.",
    lede: "Picaffectz is an independent team of strategists, designers and engineers. We plan, design and ship digital products for banks, insurers and healthcare companies.",
    ctaPrimary: "Book a consultation", ctaPrimaryTarget: "contact", ctaPrimaryTargetUrl: "", ctaSecondary: "See our work", ctaSecondaryTarget: "work", ctaSecondaryTargetUrl: "",
    image: null, badges: ["ISO 27001 certified", "120+ projects delivered", "Offices in Mumbai & London"],
    slides: { enabled: false, items: [], effect: "fade", interval: 6, speed: 1.2, overlay: 45, overlayColor: "#0E1B2C", overlayStyle: "left", textColor: "light", height: "tall", dots: true, arrows: false, pause: true, hideArt: true, artOpacity: 100 },
    panel: { show: true, source: "auto", aLabel: "", aValue: "", bars: true, rows: [], cLabel: "", cValue: "", dot: true },
  },
  products: { eyebrow: "Catalogue", title: "Products", lede: "", homeCount: 6, enquire: "Enquire", more: "View more", all: "View all products", showPrice: true, filter: true, related: true, items: [] },
  /* Selling (optional): products, services and packages marked "Sell online" get a price, Add to cart and Buy now, their
     own page, a cart and a payment page; orders are saved in the site's database and emailed. Off: the site is as before. */
  shop: { on: false, currency: "INR", taxPercent: 0, taxIncluded: true, maxQty: 10, orderPrefix: "ORD", add: "Add to cart", buy: "Buy now", cartLabel: "Cart", details: "View details", enquire: true,
    payTitle: "Payment", payLede: "Your order and how you'd like to pay.", button: "Place order", askPhone: true, askAddress: false, notes: true, payLater: false, payLaterLabel: "Pay later (we'll contact you)",
    success: "Thank you! Your order is placed. We've emailed you the details.", delivery: "Your order is delivered by email.", consent: "" },
  payments: { upi: { enabled: false, vpa: "", payeeName: "", label: "UPI" }, razorpay: { enabled: false, label: "Razorpay (UPI, cards, netbanking)" }, cashfree: { enabled: false, label: "Cashfree (UPI, cards, netbanking)" }, phonepe: { enabled: false, label: "PhonePe" }, stripe: { enabled: false, label: "Card (Stripe)" }, paypal: { enabled: false, label: "PayPal" } },
  clients: { title: "Trusted by teams at", logos: [{ name: "Arcadia Bank", logo: null }, { name: "Helix Health", logo: null }, { name: "Orbit Insurance", logo: null }, { name: "Lumen Retail", logo: null }, { name: "Stratus Cloud", logo: null }, { name: "Vertex Labs", logo: null }] },
  services: {
    eyebrow: "What we do", title: "Services built around outcomes", lede: "Pick one engagement or bring us in end to end. Every project has a single lead who owns delivery.",
    items: [
      { icon: "compass", title: "Strategy & discovery", body: "Research, roadmaps and business cases that get a project funded and pointed the right way.", points: ["Customer research", "Product roadmaps", "Business cases"] },
      { icon: "layers", title: "Product design", body: "Interfaces people understand at first glance, tested with real users before a line of code.", points: ["UX & UI design", "Design systems", "Usability testing"] },
      { icon: "code", title: "Engineering", body: "Web and mobile platforms built to last: secure, accessible and easy for your team to run.", points: ["Web & mobile apps", "Cloud platforms", "Integrations & APIs"] },
      { icon: "chart", title: "Data & analytics", body: "Dashboards and data pipelines that turn day-to-day numbers into decisions.", points: ["Dashboards", "Data pipelines", "Reporting automation"] },
      { icon: "shield", title: "Security & compliance", body: "Reviews, hardening and documentation for regulated industries.", points: ["Security reviews", "Compliance readiness", "Access controls"] },
      { icon: "people", title: "Team augmentation", body: "Senior specialists who join your team for a quarter or a year.", points: ["Tech leads", "Designers", "QA engineers"] },
    ],
  },
  about: {
    eyebrow: "About us", title: "Independent, senior and accountable",
    body: "We started Picaffectz in 2014 with a simple idea: small senior teams deliver better work than large junior ones.\n\nToday we're 45 people across Mumbai and London. We work with a handful of clients at a time, so every engagement gets our full attention.",
    image: null, mission: "Help organisations make better products with less risk.", vision: "Be the partner companies call first when the work really matters.",
    values: [{ title: "Clarity", body: "Plain language, honest estimates, no surprises." }, { title: "Craft", body: "We sweat the details our clients' customers notice." }, { title: "Ownership", body: "One lead, accountable from kickoff to launch." }, { title: "Care", body: "For the people we work with and the people they serve." }],
  },
  stats: { items: [{ value: "12+", label: "Years in business" }, { value: "120+", label: "Projects delivered" }, { value: "45", label: "Specialists" }, { value: "98%", label: "Clients who return" }] },
  work: {
    eyebrow: "Case studies", title: "Selected work", lede: "A few recent engagements. More on request, under NDA.",
    items: [
      { title: "Digital onboarding for a retail bank", client: "Arcadia Bank", sector: "Banking", summary: "Rebuilt account opening from a 40-minute branch visit into a 7-minute mobile journey.", result: "3.2× more accounts opened online", image: null, url: "" },
      { title: "Claims portal for 40,000 agents", client: "Orbit Insurance", sector: "Insurance", summary: "Replaced four legacy tools with one portal for agents, adjusters and partners.", result: "Claim processing time down 46%", image: null, url: "" },
      { title: "Patient app and care dashboard", client: "Helix Health", sector: "Healthcare", summary: "A patient app linked to a clinician dashboard for remote monitoring.", result: "28% fewer missed appointments", image: null, url: "" },
    ],
  },
  process: {
    eyebrow: "How we work", title: "A clear path from first call to launch",
    steps: [
      { title: "Discover", body: "Two weeks of interviews, data and workshops to agree on the problem and the goal." },
      { title: "Plan", body: "A roadmap, budget and team you can take to your board." },
      { title: "Build", body: "Fortnightly releases you can see and test, with one lead accountable." },
      { title: "Launch & grow", body: "Go-live support, training and a plan for what comes next." },
    ],
  },
  team: {
    eyebrow: "Leadership", title: "The people you'll work with", lede: "Senior leads on every project, from first call to launch.",
    members: [
      { name: "Ananya Rao", role: "Managing Partner", photo: null, linkedin: "" },
      { name: "David Mercer", role: "Head of Design", photo: null, linkedin: "" },
      { name: "Karan Mehta", role: "Head of Engineering", photo: null, linkedin: "" },
      { name: "Sara Lindqvist", role: "Head of Strategy", photo: null, linkedin: "" },
    ],
  },
  testimonials: {
    eyebrow: "Client stories", title: "What clients say",
    items: [
      { quote: "Picaffectz took a project three vendors had failed at and shipped it in six months. They're the first team I call now.", name: "Priya Nair", role: "Chief Digital Officer", company: "Arcadia Bank" },
      { quote: "Senior people, honest estimates and no surprises. Exactly what a regulated business needs from a partner.", name: "James Whitfield", role: "COO", company: "Orbit Insurance" },
    ],
  },
  pricing: {
    eyebrow: "Engagements", title: "Ways to work with us", lede: "Fixed scopes for a clear start; retainers when you want a team on call.",
    plans: [
      { name: "Discovery sprint", price: "₹4.5L", period: "fixed, 2 weeks", blurb: "Research, workshops and a costed roadmap.", features: ["Stakeholder interviews", "User research", "Roadmap & estimate"], cta: "Start a sprint", featured: false },
      { name: "Product build", price: "From ₹25L", period: "per project", blurb: "Design and engineering to launch.", features: ["Dedicated lead", "Fortnightly releases", "Launch support"], cta: "Plan a project", featured: true },
      { name: "Retainer", price: "₹6L", period: "per month", blurb: "A senior team on call for improvements.", features: ["Design + engineering hours", "Monthly roadmap review", "Priority support"], cta: "Talk to us", featured: false },
    ],
    note: "Prices exclude GST. Every engagement starts with a free 30-minute call.",
  },
  faq: {
    eyebrow: "FAQ", title: "Questions we're often asked",
    items: [
      { q: "How quickly can you start?", a: "Usually within two to three weeks of signing. Discovery sprints can often start the following week." },
      { q: "Do you work with companies outside India?", a: "Yes. About a third of our clients are in the UK, Europe and the Middle East. We overlap with their working hours." },
      { q: "Who owns the work?", a: "You do. All designs, code and documents are yours once invoices are paid." },
      { q: "Can you work with our in-house team?", a: "Most of our projects are joint teams. We can lead, support or hand over, whichever suits you." },
    ],
  },
  cta: { title: "Have a project in mind?", body: "Tell us where you are and where you want to be. We'll reply within one working day.", button: "Start a conversation", target: "contact", targetUrl: "" },
  contact: {
    eyebrow: "Contact", title: "Let's talk about your project", lede: "Send a few details and we'll set up a 30-minute call. No obligation.",
    email: "hello@picaffectz.example", phone: "+91 22 4000 1234", whatsapp: "", address: "Level 9, One BKC\nBandra Kurla Complex, Mumbai 400051", hours: "Mon–Fri, 9:30 am – 6:30 pm IST", mapUrl: "", linkedin: "https://www.linkedin.com/",
    form: {
      enabled: true, title: "Tell us about your project", askPhone: true, askCompany: true, askService: true, askBudget: true,
      budgets: ["Under ₹5L", "₹5L – ₹25L", "₹25L – ₹1Cr", "Above ₹1Cr"], submit: "Send enquiry",
      success: "Thank you. We've received your enquiry and will reply within one working day.", consent: "I agree to be contacted about this enquiry.",
      saveTo: "auto", fileUrl: "", sbUrl: "", sbKey: "", site: "", notify: false, notifyTo: "", notifySubject: "",
    },
  },
  warranty: { enabled: false, title: "Warranty & service status", intro: "Enter the number on your invoice or product to see its warranty and service status.", navLabel: "Warranty", inNav: true, inFooter: true,
    label: "Serial or invoice number", placeholder: "", verify: "none", verifyLabel: "", button: "Check status", notFound: "We couldn't find that number. Check it and try again.", help: "Need help? Contact us and we'll look it up.",
    showWarranty: true, showHistory: true, showCustomer: false,
    statuses: [{ id: "registered", label: "Registered", tone: "info" }, { id: "received", label: "Received for service", tone: "progress" }, { id: "in-repair", label: "In repair", tone: "progress" }, { id: "ready", label: "Ready for pickup", tone: "ok" }, { id: "delivered", label: "Delivered", tone: "ok" }, { id: "not-covered", label: "Not covered", tone: "bad" }] },
  footer: { text: "Strategy, design and engineering for growing companies.", legal: "© {year} Picaffectz. All rights reserved.", links: [{ label: "Privacy", url: "" }, { label: "Terms", url: "" }] },
  seo: { title: "Picaffectz · Strategy, design and engineering", description: "Independent consultancy helping banks, insurers and healthcare companies plan, design and ship digital products.", titlePattern: "{page} · {site}", keywords: "", author: "", image: null, siteUrl: "", themeColor: "", noindex: false, googleVerification: "", meta: [] },
};

const FONTS = {
  "Unbounded": "Unbounded:wght@400;600;800", "Bricolage Grotesque": "Bricolage+Grotesque:opsz,wght@12..96,400;12..96,600;12..96,800", "Syne": "Syne:wght@400;600;800",
  "Sora": "Sora:wght@400;600;800", "Fraunces": "Fraunces:opsz,wght@9..144,400;9..144,600;9..144,800", "Archivo Black": "Archivo+Black", "DM Serif Display": "DM+Serif+Display",
  "Playfair Display": "Playfair+Display:ital,wght@0,400;0,600;0,800;1,400", "Space Grotesk": "Space+Grotesk:wght@400;600;700", "Outfit": "Outfit:wght@400;500;600;800",
  "Oswald": "Oswald:wght@400;600;700", "Bebas Neue": "Bebas+Neue", "Cormorant Garamond": "Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400", "Libre Baskerville": "Libre+Baskerville:ital,wght@0,400;0,700;1,400",
  "Lexend": "Lexend:wght@400;500;600;800", "Rubik": "Rubik:wght@400;500;700;800", "Instrument Serif": "Instrument+Serif:ital@0;1", "Young Serif": "Young+Serif",
  "Josefin Sans": "Josefin+Sans:wght@400;600;700", "Poppins": "Poppins:wght@400;500;600;800",
  "Manrope": "Manrope:wght@400;500;600;700;800", "Instrument Sans": "Instrument+Sans:wght@400;500;600;700", "IBM Plex Sans": "IBM+Plex+Sans:wght@400;500;600;700", "DM Sans": "DM+Sans:wght@400;500;700",
  "Work Sans": "Work+Sans:wght@400;500;600;700", "Inter": "Inter:wght@400;500;600;700;800", "Nunito Sans": "Nunito+Sans:wght@400;600;700", "Karla": "Karla:wght@400;500;700",
  "Lora": "Lora:ital,wght@0,400;0,500;0,600;0,700;1,400", "Source Serif 4": "Source+Serif+4:wght@400;600;700", "Figtree": "Figtree:wght@400;500;600;700", "Plus Jakarta Sans": "Plus+Jakarta+Sans:wght@400;500;600;700;800",
  "Rozha One": "Rozha+One", "Yatra One": "Yatra+One", "Eczar": "Eczar:wght@400;500;600;700;800", "Kalam": "Kalam:wght@400;700", "Baloo 2": "Baloo+2:wght@400;500;600;700;800", "Martel": "Martel:wght@400;600;700;800", "Mukta": "Mukta:wght@400;500;600;700;800", "Hind": "Hind:wght@400;500;600;700", "Space Mono": "Space+Mono:wght@400;700", "Chakra Petch": "Chakra+Petch:wght@400;600;700", "Anton": "Anton", "Alfa Slab One": "Alfa+Slab+One", "Orbitron": "Orbitron:wght@400;600;800", "Quicksand": "Quicksand:wght@400;600;700", "Righteous": "Righteous", "JetBrains Mono": "JetBrains+Mono:wght@400;500;700", "Mulish": "Mulish:wght@400;600;700",
};

/* Line icons for services (24px grid, stroke = currentColor). */
const ICONS = {
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  shield: '<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.5c2.4 0 4 1.5 4.6 4.5"/>',
  cloud: '<path d="M7 18h10.5a4 4 0 0 0 .4-8A6 6 0 0 0 6.3 9.5 4.3 4.3 0 0 0 7 18z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/>',
  cog: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 13h18"/>',
  scale: '<path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3.5 3.5 0 0 0 6 0zM19 7l-3 7a3.5 3.5 0 0 0 6 0z"/>',
  building: '<path d="M4 21V5l8-2v18M12 8h8v13M8 8v.01M8 12v.01M8 16v.01M16 12v.01M16 16v.01M2 21h20"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  leaf: '<path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15M5 19 13 11"/>',
  rocket: '<path d="M5 15c-1 1.5-1.5 3.5-1.5 5.5 2 0 4-.5 5.5-1.5M9 15l-3-3c1.5-5 6-8.5 12-9-.5 6-4 10.5-9 12zM14.5 9.5v.01"/>',
};
const icon = (k, cls = "ic") => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k] || ICONS.spark}</svg>`;

/* ============================================================
   UTILITIES
   ============================================================ */
const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ml = (s) => esc(String(s ?? "").replace(/\r\n?/g, "\n").trim()).replace(/\n/g, "<br>");
/** *words* become highlighted. */
const rich = (s) => ml(s).replace(/\*([^*]+)\*/g, "<em>$1</em>");
const paras = (s) => String(s || "").split(/\n\s*\n/).filter((x) => x.trim()).map((p) => `<p>${rich(p.trim())}</p>`).join("");
const safeUrl = (u) => { u = String(u || "").trim(); return /^(https?:|mailto:|tel:)/i.test(u) ? u : ""; };
/** A button that goes to "a custom link": the typed address becomes its target (only web, mail and phone links). */
function norm(c) {
  try {
    const link = (o, k) => { if (o && o[k] === "url") { const u = String(o[k + "Url"] || "").trim(); o[k] = /^(https?:|mailto:|tel:)/i.test(u) ? u : /^[\w-]+(\.[\w-]+)+/.test(u) ? "https://" + u : ""; } };
    link(c.nav, "ctaTarget"); link(c.hero, "ctaPrimaryTarget"); link(c.hero, "ctaSecondaryTarget"); link(c.cta, "target");
  } catch (e) {}
  return c;
}
function merge(def, val) {
  if (Array.isArray(def)) return Array.isArray(val) ? val : def;
  if (def && typeof def === "object") { const out = {}, v = val && typeof val === "object" && !Array.isArray(val) ? val : {}; for (const k of Object.keys(def)) out[k] = merge(def[k], v[k]); for (const k of Object.keys(v)) if (!(k in out)) out[k] = v[k]; return out; }
  return val === undefined ? def : val;
}
function hexRgb(h) { h = String(h || "#000").replace("#", ""); if (h.length === 3) h = h.split("").map((c) => c + c).join(""); const n = parseInt(h, 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function lum(h) { const [r, g, b] = hexRgb(h).map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * g + .0722 * b; }
// White until it would fall under 3:1 (bold button text); dark text on lighter colours.
const onColor = (h) => (lum(h) > .3 ? "#10141C" : "#FFFFFF");
const contrastOf = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
function readableOn(c, bg, tx) { try { const A = hexRgb(c), B = hexRgb(tx); for (let w = 0; w <= 1.001; w += .1) { const m = "#" + A.map((v, i) => Math.round(v + (B[i] - v) * w).toString(16).padStart(2, "0")).join(""); if (contrastOf(m, bg) >= 3.2) return m; } } catch (e) {} return tx; }
const initials = (s) => String(s || "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "•";
let ASSETS = {};
const HOST = (() => { try { const e = document.getElementById("site-host"); return e ? JSON.parse(e.textContent) : null; } catch (e) { return null; } })();
const hostPhoto = (p) => (HOST && /^assets\/uploads\//.test(p) ? HOST.assets + p.split("/").map(encodeURIComponent).join("/") : p);
const imgUrl = (img) => (!img ? "" : img.path ? ASSETS[img.path] || hostPhoto(img.path) : img.url || "");
let C = norm(merge(DEFAULT, {}));
const PAGE = document.body.dataset.page || "home";
const PREVIEW = window.name === "cms-preview" && window.parent !== window;
const PAGES = { home: "index.html", services: "services.html", products: "products.html", product: "product.html", work: "work.html", about: "about.html", contact: "contact.html", warranty: "warranty.html", page: "page.html", section: "section.html", offer: "offer.html", cart: "cart.html", pay: "pay.html" };
/* Static pages (privacy, terms…): content.staticPages, shown by assets/pages.js at page.html?p=<name>. */
const spSlug = (p) => String(p.slug || p.title || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || p.id || "";
const spList = () => (C.staticPages || []).filter((p) => p && p.show !== false && String(p.title || "").trim() && spSlug(p));
const spHref = (p) => PAGES.page + "?p=" + encodeURIComponent(spSlug(p));
const spCur = () => { try { return new URLSearchParams(location.search).get("p") || ""; } catch (e) { return ""; } };
/** Which sections each page shows when the site has several pages (home follows the section order). */
const PAGE_SECTIONS = {
  home: ["hero", "clients", "services", "products", "stats", "work", "testimonials", "cta", "wall"],
  products: ["products", "cta"],
  services: ["services", "process", "pricing", "faq", "cta"],
  work: ["work", "clients", "testimonials", "cta"],
  about: ["about", "stats", "team", "process", "cta"],
  contact: ["contact", "faq"],
};
/** The page a section lives on in several-page mode. */
const HOME_OF = { products: "products", services: "services", process: "services", pricing: "services", faq: "services", work: "work", about: "about", team: "about", contact: "contact", testimonials: "work", clients: "work" };
const multi = () => !!C.site.multiPage;
/** On one-page sites, section links from the products pages go back to the home page. */
const AT = PAGE === "home" ? "" : PAGES.home;
const shown = (id) => { const s = C.sections.find((x) => x.id === id); return !s || s.show !== false; };
/** A link to a section: an anchor on one page, or its page when the site has several. */
/** On a one-page site, a section whose link in the owner's own menu has "Open in a new tab" on gets a page of its own
    (section.html?s=<id>) and leaves the main page. */
function soloSections() {
  const out = new Set(); if (multi() || !(C.menu && C.menu.custom)) return out;
  const walk = (L) => (L || []).forEach((i) => { if (!i || i.show === false) return; if (i.newTab && i.to && i.to !== "hero" && RENDER[i.to] && shown(i.to)) out.add(i.to); walk(i.children); });
  walk(C.menu.items); return out;
}
const soloCur = () => { try { return new URLSearchParams(location.search).get("s") || ""; } catch (e) { return ""; } };
const soloHref = (id) => PAGES.section + "?s=" + encodeURIComponent(id);
function href(id) {
  if (!id) return "#top";
  if (/^(https?:|mailto:|tel:)/i.test(id)) return id;
  if (!multi() && soloSections().has(id)) return soloHref(id);
  if (!multi()) return (PAGE === "home" ? "" : PAGES.home) + "#" + id;
  if (id === "hero" || id === "home") return PAGES.home;
  const pg = HOME_OF[id] || "home";
  return PAGES[pg] + (PAGE === pg ? "#" + id : pg === id ? "" : "#" + id);
}
addEventListener("hashchange", () => { if (location.hash === "#warranty" && C.warranty && C.warranty.enabled && !C.site.multiPage && !document.querySelector(".sw-ov")) swOpen(); });
let toastT;
function toast(html) { let t = $("#toast"); if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); } t.innerHTML = html; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 3600); }

/* ============================================================
   THEME
   ============================================================ */
let MOTIF = "geometric";
function applyTheme(t) {
  if (window.SiteNatural) t = SiteNatural.theme(t);
  const r = document.documentElement.style;
  r.background = t.bg; r.colorScheme = onColor(t.bg) === "#FFFFFF" ? "dark" : "light";
  if (!PREVIEW) try { localStorage.setItem("site-bg:" + location.pathname.replace(/[^/]*$/, ""), t.bg); } catch (e) {}
  ["bg", "surface", "deep", "text", "soft", "line", "c1", "c2", "c3"].forEach((k) => r.setProperty("--" + k, t[k]));
  ["c1", "c2", "c3", "deep", "surface"].forEach((k) => r.setProperty("--on-" + k, onColor(t[k])));
  // The accent as small text (eyebrows): moved toward the text colour until it reads on the page (a pale accent on a pale page).
  r.setProperty("--c1t", readableOn(t.c1, t.bg, t.text)); r.setProperty("--c3d", readableOn(t.c3, t.deep, onColor(t.deep)));
  const ib = t.introBg || t.deep; r.setProperty("--intro-bg", ib); r.setProperty("--intro-fg", t.introFg || onColor(ib));
  r.setProperty("--logo-r", Math.max(0, Math.min(50, t.logoRadius ?? 22)) + "%");
  r.setProperty("--r", (+t.radius || 0) + "px");
  r.setProperty("--fd", `"${t.fontDisplay}",Georgia,serif`); r.setProperty("--fb", `"${t.fontBody}","Helvetica Neue",Arial,sans-serif`);
  if (window.SiteFonts) { const cd = SiteFonts.use(t, "display", imgUrl), cb = SiteFonts.use(t, "body", imgUrl); if (cd) r.setProperty("--fd", `"${cd}","${t.fontDisplay}",Georgia,serif`); if (cb) r.setProperty("--fb", `"${cb}","${t.fontBody}","Helvetica Neue",Arial,sans-serif`); }
  const d = document.documentElement.dataset;
  for (const k of ["look", "skin", "patternColor", "patternAlpha", "headerBg", "fontColor", "btnBg", "btnBorder", "btn2Bg", "btn2Border", "world", "layout", "heroArt", "nav", "cards", "buttons", "motionStyle", "pattern", "heading", "shead", "width", "bands", "cursor", "loader", "textfx", "hoverfx", "scrollfx", "overlay", "herofx", "loaderOn"]) d[k] = String(t[k] || "");
  // A UI skin over the page style (Theme & layout → Theme style): its rules load only when one is set.
  if (t.skin && !window.SiteSkins && !document.getElementById("skins-js")) { const s = document.createElement("script"); s.id = "skins-js"; s.src = "assets/skins.js"; document.head.appendChild(s); }
  // Page DNA (assets/dna.js): seven layout genes over the sections; with none set, nothing changes.
  { const dn = t.dna && typeof t.dna === "object" ? t.dna : null, dd = document.documentElement.dataset;
    if (dn) dd.dna = "1"; else delete dd.dna;
    for (const k of ["head", "cards", "flow", "pics", "rhythm", "edge", "mark"]) { const key = "dna" + k[0].toUpperCase() + k.slice(1), v = dn && /^[a-z]{2,10}$/.test(String(dn[k] || "")) ? String(dn[k]) : ""; if (v) dd[key] = v; else delete dd[key]; }
    if (dn && !window.SiteDNA && !document.getElementById("dna-js")) { const s = document.createElement("script"); s.id = "dna-js"; s.src = "assets/dna.js"; document.head.appendChild(s); } }
  // the scroll video for the 3D world page style (world3d.js): an uploaded file, else a link
  { const wv = C.worldVideo || {}; d.worldVideo = imgUrl(wv.file) || String(wv.url || "").trim(); }
  d.scrollease = t.scrollEase || "light"; d.linebreaks = t.lineBreaks || "typed"; d.menu = String(t.navMode || ""); d.menumob = String(t.navModeMob || "");
  d.crumbs = (C.site || {}).crumbs === false ? "off" : "on"; d.introfont = t.introFont || "display"; d.introcase = t.introCase || "upper"; d.dark = String(onColor(t.bg) === "#FFFFFF");
  const FOK = !(window.SiteFX && window.SiteFX.fontsOk) || window.SiteFX.fontsOk(C); // Google Fonts wait for consent when the site says so
  [[FONTS[t.fontDisplay], "fontlink"], [FONTS[t.fontBody], "fontlink2"]].forEach(([f, id]) => {
    let l = document.getElementById(id); if (!l) { l = document.createElement("link"); l.id = id; l.rel = "stylesheet"; document.head.appendChild(l); }
    const h = f && FOK ? "https://fonts.googleapis.com/css2?family=" + f + "&display=swap" : ""; if (h && l.getAttribute("href") !== h) l.setAttribute("href", h); if (!FOK) l.removeAttribute("href");
  });
  if (!PREVIEW) try { localStorage.setItem("site-fonts:" + location.pathname.replace(/[^/]*$/, ""), JSON.stringify(["fontlink", "fontlink2"].map((id) => [id, (document.getElementById(id) || {}).href || ""]))); } catch (e) {}
}
function setTitle() {
  const one = (x) => String(x || "").replace(/\s*\n\s*/g, " ").trim();
  const pr = PAGE === "product" ? curProduct() : null;
  const off = PAGE === "offer" ? (() => { try { const id = new URLSearchParams(location.search).get("o"); return (sellItems().find((x) => x.id === id) || {}).name || ""; } catch (e) { return ""; } })() : "";
  const label = off ? off : PAGE === "cart" ? C.shop.cartLabel || "Cart" : PAGE === "pay" ? C.shop.payTitle || "Payment" : pr ? pr.name : PAGE === "products" ? (C.site.pageLabels || {}).products || C.products.title || "Products" : PAGE === "section" ? (C.sections.find((x) => x.id === soloCur()) || {}).label || "" : PAGE === "home" || !multi() ? "" : PAGE === "warranty" ? C.warranty.navLabel || "Warranty" : PAGE === "page" ? ((window.SitePages && window.SitePages.find(C, spCur(), PREVIEW)) || {}).title || "" : (C.site.pageLabels || {})[PAGE] || "";
  document.title = !label ? one(C.seo.title || C.brand.name) : one((C.seo.titlePattern || "{page} · {site}").replace(/\{page\}/g, label).replace(/\{site\}/g, one(C.brand.name)));
  // Search listing paused from the admin's Home: the page says "noindex" straight away, without waiting for a publish.
  { const m = document.head.querySelector('meta[name="robots"][data-seo]'); if (C.seo.noindex && !PREVIEW) { if (!m) { const r = document.createElement("meta"); r.name = "robots"; r.content = "noindex, nofollow"; r.setAttribute("data-seo", ""); document.head.appendChild(r); } } else if (m) m.remove(); }
}

/* ============================================================
   SECTIONS
   ============================================================ */
const head = (s, cls = "") => (s.eyebrow || s.title || s.lede) ? `<header class="sh ${cls}">${s.eyebrow ? `<p class="eyebrow">${esc(s.eyebrow)}</p>` : ""}${s.title ? `<h2 class="h2">${rich(s.title)}</h2>` : ""}${s.lede ? `<p class="lede">${rich(s.lede)}</p>` : ""}</header>` : "";
const btn = (label, to, kind = "pri") => label ? `<a class="btn ${kind}" href="${esc(href(to))}">${esc(label)}</a>` : "";
const arrow = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

/** Without a hero image: a calm composition of the business's own numbers and services, in the theme's colours. */
function heroPanel() {
  const P = C.hero.panel || {}, own = P.source === "own";
  const st = own ? [{ label: P.aLabel, value: P.aValue }, { label: P.cLabel, value: P.cValue }] : C.stats.items.slice(0, 2).map((s) => ({ label: s.label || "", value: s.value || "" }));
  const sv = (own ? P.rows || [] : C.services.items.slice(0, 3)).filter((s) => s && s.title);
  const a = st[0] || {}, c = st[1] || {}, bars = P.bars !== false;
  return `<div class="hp" aria-hidden="true">
    ${a.label || a.value || (bars && own) ? `<div class="hp-card hp-a">${a.label ? `<span class="hp-k">${esc(a.label)}</span>` : ""}${a.value ? `<b>${esc(a.value)}</b>` : ""}${bars ? `<i class="hp-bars">${[38, 54, 46, 70, 62, 84, 96].map((h) => `<span style="--h:${h}%"></span>`).join("")}</i>` : ""}</div>` : ""}
    ${sv.length ? `<div class="hp-card hp-b">${sv.map((s) => `<span class="hp-row">${icon(s.icon, "hp-ic")}<span>${esc(s.title)}</span></span>`).join("")}</div>` : ""}
    ${c.label || c.value ? `<div class="hp-card hp-c">${c.label ? `<span class="hp-k">${esc(c.label)}</span>` : ""}${c.value ? `<b>${esc(c.value)}</b>` : ""}</div>` : ""}
    ${P.dot !== false ? `<span class="hp-dot"></span>` : ""}
  </div>`;
}
function heroHTML() {
  const HG = window.SiteHeroGfx ? SiteHeroGfx.pick(C.hero.graphic) : "";
  const H = C.hero, vid = HG ? "" : imgUrl(H.video), im = HG ? "" : imgUrl(H.image);
  // A hero video plays silently on a loop in the picture's place (the picture is its cover); still for visitors who asked for less motion.
  const film = vid ? `<video src="${esc(vid)}"${im ? ` poster="${esc(im)}"` : ""}${matchMedia("(prefers-reduced-motion: reduce)").matches ? "" : " autoplay"} muted loop playsinline aria-hidden="true"></video>` : "";
  const media = HG === "none" ? "" : HG ? SiteHeroGfx.block(HG, { name: C.brand.name, role: C.brand.tagline, eyebrow: H.eyebrow, items: ((C.services || {}).items || []).map((x) => x.title), stats: ((C.stats || {}).items || []).map((x) => ({ value: x.value, label: x.label })), city: String((C.contact || {}).address || "").split(/[,\n]/).map((x) => x.trim()).filter(Boolean).slice(-1)[0] || "" }) : vid ? `<div class="hero-media" data-edit="hero.video">${film}</div>` : im ? `<div class="hero-media" data-edit="hero.image"><img src="${esc(im)}" alt=""></div>` : (H.panel || {}).show === false ? "" : `<div class="hero-media none" data-edit="hero.panel.show">${heroPanel()}</div>`;
  const badges = (H.badges || []).filter(Boolean).length ? `<ul class="badges">${H.badges.filter(Boolean).map((b) => `<li>${icon("shield", "bi")}${esc(b)}</li>`).join("")}</ul>` : "";
  const pic = im || vid;
  return `<section class="hero${HG ? " has-gfx" : ""}${HG === "none" ? " hero-solo" : ""}${pic ? " has-img" : ""}" id="hero">${C.theme.layout === "full" && pic ? `<div class="hero-bg" data-edit="${vid ? "hero.video" : "hero.image"}"${im ? ` style="background-image:url('${esc(im)}')"` : ""}>${film}</div>` : ""}
    <div class="wrap hero-in"><div class="hero-text">${H.eyebrow ? `<p class="eyebrow">${esc(H.eyebrow)}</p>` : ""}<h1 class="h1 fit">${rich(H.title)}</h1>${H.lede ? `<p class="hero-lede">${rich(H.lede)}</p>` : ""}
      <div class="cta-row">${btn(H.ctaPrimary, H.ctaPrimaryTarget)}${btn(H.ctaSecondary, H.ctaSecondaryTarget, "sec")}</div>${badges}</div>
      ${C.theme.layout === "full" && pic ? "" : media}</div></section>`;
}
function clientsHTML() {
  const L = C.clients.logos.filter((l) => l.name || l.logo);
  if (!L.length) return "";
  return `<section class="clients" id="clients"><div class="wrap">${C.clients.title ? `<p class="clients-t">${esc(C.clients.title)}</p>` : ""}<ul class="logos">${L.map((l) => `<li title="${esc(l.name)}">${l.logo ? `<img src="${esc(imgUrl(l.logo))}" alt="${esc(l.name)}">` : `<span>${esc(l.name)}</span>`}</li>`).join("")}</ul></div></section>`;
}
function servicesHTML(full) {
  const S = C.services, items = full || !multi() ? S.items : S.items.slice(0, 3);
  return `<section class="services band" id="services"><div class="wrap">${head(S)}<div class="svc-grid">${items.map((s, i) => `<article class="card svc rv" style="--i:${i}">
      <span class="svc-ic">${icon(s.icon)}</span><h3 class="h3">${(() => { const it = sellItems().find((x) => x.kind === "service" && x.i === S.items.indexOf(s)); return it ? `<a href="${esc(it.url)}">${esc(s.title)}</a>` : esc(s.title); })()}</h3><p>${rich(s.body)}</p>${(s.points || []).length ? `<ul class="ticks">${s.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}${(() => { const it = sellItems().find((x) => x.kind === "service" && x.i === S.items.indexOf(s)); return it ? `<p class="prod-price sell-price">${esc(money(it.price))}</p>${sellBtns(it, `<a class="link sell-more" href="${esc(it.url)}">${esc(C.shop.details || "View details")} ${arrow}</a>`)}` : ""; })()}</article>`).join("")}</div>
    ${multi() && !full && S.items.length > items.length ? `<p class="more"><a class="link" href="${PAGES.services}">${esc((C.site.pageLabels || {}).services || "All services")} ${arrow}</a></p>` : ""}</div></section>`;
}
function statsHTML() {
  const I = C.stats.items.filter((s) => s.value || s.label);
  if (!I.length) return "";
  return `<section class="stats" id="stats"><div class="wrap"><dl class="stat-row">${I.map((s) => `<div class="stat rv"><dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd></div>`).join("")}</dl></div></section>`;
}
function workHTML(full) {
  const W = C.work, items = full || !multi() ? W.items : W.items.slice(0, 3);
  return `<section class="work band" id="work"><div class="wrap">${head(W)}<div class="cases">${items.map((w, i) => {
    const im = imgUrl(w.image), u = safeUrl(w.url), tag = u ? "a" : "article";
    return `<${tag} class="card case rv"${u ? ` href="${esc(u)}" target="_blank" rel="noopener"` : ""} style="--i:${i}"><div class="case-media">${im ? `<img src="${esc(im)}" alt="" loading="lazy">` : `<span class="case-ph" aria-hidden="true"><b>${esc(initials(w.client || w.title))}</b></span>`}</div>
      <div class="case-body"><p class="case-meta">${[w.client, w.sector].filter(Boolean).map(esc).join(" · ")}</p><h3 class="h3">${esc(w.title)}</h3><p>${rich(w.summary)}</p>${w.result ? `<p class="case-result">${icon("chart", "ri")}${esc(w.result)}</p>` : ""}${u ? `<span class="link">View case study ${arrow}</span>` : ""}</div></${tag}>`;
  }).join("")}</div>
    ${multi() && !full && W.items.length > items.length ? `<p class="more"><a class="link" href="${PAGES.work}">All case studies ${arrow}</a></p>` : ""}</div></section>`;
}
function aboutHTML() {
  const A = C.about, im = imgUrl(A.image);
  return `<section class="about" id="about"><div class="wrap"><div class="about-grid">
      <div class="about-text">${head(A, "left")}<div class="prose">${paras(A.body)}</div></div>
      <div class="about-side">${im ? `<div class="about-img"><img src="${esc(im)}" alt="" loading="lazy"></div>` : ""}
        ${A.mission || A.vision ? `<div class="mv">${A.mission ? `<div class="card mv-i"><span class="mv-k">Mission</span><p>${rich(A.mission)}</p></div>` : ""}${A.vision ? `<div class="card mv-i"><span class="mv-k">Vision</span><p>${rich(A.vision)}</p></div>` : ""}</div>` : ""}</div></div>
    ${(A.values || []).length ? `<div class="values">${A.values.map((v, i) => `<div class="value rv" style="--i:${i}"><span class="vn">${String(i + 1).padStart(2, "0")}</span><h3 class="h3">${esc(v.title)}</h3><p>${rich(v.body)}</p></div>`).join("")}</div>` : ""}</div></section>`;
}
function processHTML() {
  const P = C.process;
  return `<section class="process band" id="process"><div class="wrap">${head(P)}<ol class="steps">${P.steps.map((s, i) => `<li class="step rv" style="--i:${i}"><span class="sn">${i + 1}</span><h3 class="h3">${esc(s.title)}</h3><p>${rich(s.body)}</p></li>`).join("")}</ol></div></section>`;
}
function teamHTML() {
  const T = C.team;
  return `<section class="team" id="team"><div class="wrap">${head(T)}<div class="people">${T.members.map((m, i) => {
    const ph = imgUrl(m.photo), li = safeUrl(m.linkedin);
    return `<article class="person rv" style="--i:${i}"><div class="pp">${ph ? `<img src="${esc(ph)}" alt="${esc(m.name)}" loading="lazy">` : `<span>${esc(initials(m.name))}</span>`}</div><h3 class="h3">${esc(m.name)}</h3><p class="role">${esc(m.role)}</p>${li ? `<a class="pl" href="${esc(li)}" target="_blank" rel="noopener" aria-label="${esc(m.name)} on LinkedIn">in</a>` : ""}</article>`;
  }).join("")}</div></div></section>`;
}
/** Five stars, filled up to the rating. */
const starRow = (n) => { const r = Math.max(0, Math.min(5, Math.round(+n || 0))); return "★".repeat(r) + `<span class="off">${"★".repeat(5 - r)}</span>`; };
function testimonialsHTML() {
  const T = C.testimonials;
  if (!T.items.length) return "";
  const G = T.google && T.google.rating && T.items.some((q) => q.source === "google") ? T.google : null;
  return `<section class="testimonials band" id="testimonials"><div class="wrap">${head(T)}${G ? `<p class="g-sum"><a href="${esc(G.url || "#")}" target="_blank" rel="noopener"><span class="stars" aria-hidden="true">${starRow(G.rating)}</span> <b>${(+G.rating).toFixed(1)}</b> from ${esc(String(G.count))} reviews on Google</a></p>` : ""}<div class="quotes">${T.items.map((q, i) => `<figure class="card quote rv" style="--i:${i}"><span class="qm" aria-hidden="true">“</span>${q.rating ? `<span class="stars" role="img" aria-label="${+q.rating} out of 5 stars">${starRow(q.rating)}</span>` : ""}<blockquote>${rich(q.quote)}</blockquote>
      <figcaption><span class="qa">${esc(initials(q.name))}</span><span><b>${esc(q.name)}</b><small>${[q.role, q.company].filter(Boolean).map(esc).join(", ")}</small></span></figcaption></figure>`).join("")}</div></div></section>`;
}
function pricingHTML() {
  const P = C.pricing;
  if (!P.plans.length) return "";
  return `<section class="pricing" id="pricing"><div class="wrap">${head(P)}<div class="plans">${P.plans.map((p, i) => `<article class="card plan rv${p.featured ? " featured" : ""}" style="--i:${i}">${p.featured ? `<span class="plan-flag">Most chosen</span>` : ""}
      <h3 class="h3">${esc(p.name)}</h3><p class="plan-blurb">${rich(p.blurb)}</p><p class="price"><b>${esc(p.price)}</b><span>${esc(p.period)}</span></p>
      <ul class="ticks">${(p.features || []).map((f) => `<li>${esc(f)}</li>`).join("")}</ul>${(() => { const it = sellItems().find((x) => x.kind === "package" && x.i === i); return it ? `<p class="sell-price-note">${esc(money(it.price))}</p>${sellBtns(it, `<a class="link sell-more" href="${esc(it.url)}">${esc(C.shop.details || "View details")} ${arrow}</a>`)}` : btn(p.cta, "contact", p.featured ? "pri" : "sec"); })()}</article>`).join("")}</div>
    ${P.note ? `<p class="plan-note">${rich(P.note)}</p>` : ""}</div></section>`;
}
function faqHTML() {
  const F = C.faq;
  if (!F.items.length) return "";
  return `<section class="faq band" id="faq"><div class="wrap faq-grid">${head(F, "left")}<div class="qa-list">${F.items.map((q) => `<details class="qa-i"><summary>${esc(q.q)}<span class="pm" aria-hidden="true"></span></summary><div class="qa-a">${paras(q.a)}</div></details>`).join("")}</div></div></section>`;
}
function ctaHTML() {
  const X = C.cta;
  if (!X.title) return "";
  return `<section class="cta" id="cta"><div class="wrap"><div class="cta-box"><div><h2 class="h2">${rich(X.title)}</h2>${X.body ? `<p>${rich(X.body)}</p>` : ""}</div>${btn(X.button, X.target || "contact", "inv")}</div></div></section>`;
}
function contactHTML() {
  const K = C.contact, F = K.form, svc = C.services.items.map((s) => s.title).filter(Boolean);
  const line = (ic, label, val, link) => val ? `<li>${icon(ic, "ci")}<span><small>${esc(label)}</small>${link ? `<a href="${esc(link)}">${/^mailto:/.test(link) ? ml(val).replace("@", "@<wbr>") : ml(val)}</a>` : ml(val)}</span></li>` : "";
  const field = (id, label, input, req) => `<label class="fld" for="f-${id}"><span>${esc(label)}${req ? ' <i aria-hidden="true">*</i>' : ""}</span>${input}</label>`;
  const form = F.enabled ? `<form class="card form" id="enquiry" novalidate>
      ${F.title ? `<h3 class="h3">${esc(F.title)}</h3>` : ""}
      <div class="row2">${field("name", "Name", `<input id="f-name" name="name" required autocomplete="name">`, 1)}${field("email", "Work email", `<input id="f-email" name="email" type="email" required autocomplete="email">`, 1)}</div>
      ${F.askPhone || F.askCompany ? `<div class="row2">${F.askPhone ? field("phone", "Phone", `<input id="f-phone" name="phone" type="tel" autocomplete="tel">`) : ""}${F.askCompany ? field("company", "Company", `<input id="f-company" name="company" autocomplete="organization">`) : ""}</div>` : ""}
      ${F.askService || F.askBudget ? `<div class="row2">${F.askService && svc.length ? field("service", "Interested in", `<select id="f-service" name="service"><option value="">Choose…</option>${svc.map((s) => `<option>${esc(s)}</option>`).join("")}<option>Something else</option></select>`) : ""}${F.askBudget && (F.budgets || []).length ? field("budget", "Budget", `<select id="f-budget" name="budget"><option value="">Choose…</option>${F.budgets.map((b) => `<option>${esc(b)}</option>`).join("")}</select>`) : ""}</div>` : ""}
      ${field("message", "How can we help?", `<textarea id="f-message" name="message" rows="5" required></textarea>`, 1)}
      <input class="hp-f" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      ${consentWords(F.consent) ? `<label class="consent"><input type="checkbox" name="consent" required> <span>${esc(consentWords(F.consent))}</span></label>` : ""}
      <p class="form-msg" role="status" aria-live="polite"></p>
      <button class="btn pri" type="submit">${esc(F.submit || "Send")} ${arrow}</button></form>` : "";
  return `<section class="contact band" id="contact"><div class="wrap">${head(K)}<div class="contact-grid">
      <aside class="contact-info"><ul class="cl">${line("briefcase", "Email", K.email, K.email ? "mailto:" + K.email : "")}${line("people", "Phone", K.phone, K.phone ? "tel:" + K.phone.replace(/[^\d+]/g, "") : "")}${line("building", "Office", K.address, safeUrl(K.mapUrl))}${line("cog", "Hours", K.hours, "")}</ul>
        ${K.whatsapp || K.linkedin ? `<div class="cta-row">${K.whatsapp ? `<a class="btn sec" href="https://wa.me/${esc(String(K.whatsapp).replace(/\D/g, ""))}" target="_blank" rel="noopener">WhatsApp</a>` : ""}${safeUrl(K.linkedin) ? `<a class="btn sec" href="${esc(safeUrl(K.linkedin))}" target="_blank" rel="noopener">LinkedIn</a>` : ""}</div>` : ""}</aside>
      ${form}</div></div></section>`;
}
/* ---------- Products (catalogue): a section, a page listing them all, and a page per product. ---------- */
const slug = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "item";
/** The products with a unique id each (the one set in the content, or one made from the name). */
function products() {
  const seen = new Set();
  return (C.products.items || []).filter((p) => p && (p.name || "").trim()).map((p) => {
    let id = slug(p.id || p.name), n = 2; while (seen.has(id)) id = slug(p.id || p.name) + "-" + n++; seen.add(id);
    return { ...p, id, pics: (Array.isArray(p.images) ? p.images : []).map(imgUrl).filter(Boolean) };
  });
}
const prodShown = () => shown("products") && products().length > 0 && C.sections.some((s) => s.id === "products");
const prodUrl = (p) => PAGES.product + "?p=" + encodeURIComponent(p.id);
function curProduct() { const L = products(); if (!L.length) return null; const q = new URLSearchParams(location.search).get("p"); return L.find((p) => p.id === q) || (PREVIEW || !q ? L[0] : null); }
/** Where "Enquire" goes: the enquiry form with the product filled in, else WhatsApp, else email. */
function enquireUrl(p) {
  const K = C.contact, msg = `Hello, I'd like to know more about ${p.name}.`;
  if (K.form.enabled && shown("contact")) return (multi() ? PAGES.contact : PAGES.home) + "?enquire=" + encodeURIComponent(p.id) + "#contact";
  if (K.whatsapp) return "https://wa.me/" + String(K.whatsapp).replace(/\D/g, "") + "?text=" + encodeURIComponent(msg);
  if (K.email) return "mailto:" + K.email + "?subject=" + encodeURIComponent("Enquiry: " + p.name) + "&body=" + encodeURIComponent(msg);
  return href("contact");
}
const enqBtn = (p, kind = "pri") => { const u = enquireUrl(p), ext = /^https:/.test(u); return `<a class="btn ${kind}" href="${esc(u)}" data-enquire="${esc(p.id)}"${ext ? ' target="_blank" rel="noopener"' : ""}>${esc(C.products.enquire || "Enquire")}</a>`; };
/* ---------- Selling (content.shop.on): what's for sale, with the same ids the site's database prices them by. ---------- */
const shopOn = () => !!(C.shop && C.shop.on);
/** Everything for sale: products (p-), services (s-) and packages (k-) with "Sell online" and a price. */
function sellItems() {
  if (!shopOn()) return [];
  const out = [], take = (L, pre, kind, nameOf, idOf, pic, url) => { const seen = new Set(); (Array.isArray(L) ? L : []).forEach((x, i) => {
    if (!x || !String(nameOf(x) || "").trim()) return; let id = slug(idOf(x)), n = 2; while (seen.has(id)) id = slug(idOf(x)) + "-" + n++; seen.add(id);
    const pr = Number(x.sell && x.sell.price); if (!(x.sell && x.sell.on) || !isFinite(pr) || pr < 0 || String(x.sell.price ?? "").trim() === "") return;
    out.push({ id: pre + id, key: id, kind, name: String(nameOf(x)).trim(), price: pr, pic: pic(x), url: url(id, x), i }); }); };
  take(C.products.items, "p-", "product", (x) => x.name, (x) => x.id || x.name, (x) => imgUrl((x.images || [])[0]), (id) => PAGES.product + "?p=" + encodeURIComponent(id));
  take(C.services.items, "s-", "service", (x) => x.title, (x) => x.id || x.title, (x) => imgUrl(x.image), (id) => PAGES.offer + "?o=s-" + encodeURIComponent(id));
  take(C.pricing.plans, "k-", "package", (x) => x.name, (x) => x.id || x.name, (x) => imgUrl(x.image), (id) => PAGES.offer + "?o=k-" + encodeURIComponent(id));
  return out;
}
const sellOf = (id) => sellItems().find((x) => x.id === id) || null;
/** A price in the shop's currency (whole numbers without decimals). */
function money(n) { const cur = String((C.shop && C.shop.currency) || "INR").toUpperCase(); try { return new Intl.NumberFormat(cur === "INR" ? "en-IN" : undefined, { style: "currency", currency: cur, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n); } catch (e) { return cur + " " + n; } }
/** Add to cart and Buy now for an item for sale (and Enquire when the shop keeps it). */
const sellBtns = (it, enq) => `<div class="prod-acts sell-acts"><button type="button" class="btn sec" data-add="${esc(it.id)}">${esc(C.shop.add || "Add to cart")}</button><button type="button" class="btn pri" data-buy="${esc(it.id)}">${esc(C.shop.buy || "Buy now")}</button>${enq && C.shop.enquire !== false ? enq : ""}</div>`;
function prodCard(p, i) {
  const P = C.products, im = p.pics[0];
  return `<article class="card prod rv" style="--i:${i}"><a class="prod-media" href="${esc(prodUrl(p))}" tabindex="-1" aria-hidden="true">${im ? `<img src="${esc(im)}" alt="" loading="lazy">` : `<span class="case-ph"><b>${esc(initials(p.name))}</b></span>`}${p.badge ? `<span class="prod-badge">${esc(p.badge)}</span>` : ""}</a>
    <div class="prod-body">${p.category ? `<p class="case-meta">${esc(p.category)}</p>` : ""}<h3 class="h3"><a href="${esc(prodUrl(p))}">${esc(p.name)}</a></h3>${p.summary ? `<p>${rich(p.summary)}</p>` : ""}${(() => { const it = sellOf("p-" + p.id); return it ? `<p class="prod-price sell-price">${esc(money(it.price))}</p>` : P.showPrice !== false && p.price ? `<p class="prod-price">${esc(p.price)}</p>` : ""; })()}
      ${sellOf("p-" + p.id) ? sellBtns(sellOf("p-" + p.id), `<a class="link sell-more" href="${esc(prodUrl(p))}">${esc(P.more || "View more")} ${arrow}</a>`) : `<div class="prod-acts"><a class="btn sec" href="${esc(prodUrl(p))}">${esc(P.more || "View more")}</a>${enqBtn(p)}</div>`}</div></article>`;
}
function productsHTML() {
  const P = C.products, L = products();
  if (!L.length) return "";
  const full = PAGE === "products", n = Math.max(1, +P.homeCount || 6), items = full ? L : L.slice(0, n);
  const cats = full && P.filter !== false ? [...new Set(L.map((p) => (p.category || "").trim()).filter(Boolean))] : [];
  return `<section class="products band" id="products"><div class="wrap">${full ? "" : head(P)}
    ${cats.length > 1 ? `<div class="chips" role="group" aria-label="Filter by category"><button type="button" class="chip" aria-pressed="true" data-cat="">All</button>${cats.map((c) => `<button type="button" class="chip" aria-pressed="false" data-cat="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : ""}
    <div class="pgrid">${items.map(prodCard).join("")}</div>
    ${!full && L.length > items.length ? `<p class="more"><a class="link" href="${PAGES.products}">${esc(P.all || "View all products")} (${L.length}) ${arrow}</a></p>` : ""}</div></section>`;
}
function productsPage() {
  const P = C.products, home = C.site.pageLabels.home || "Home", label = C.site.pageLabels.products || P.title || "Products";
  return `<section class="phead" id="page"><div class="wrap"><p class="crumbs"><a href="${PAGES.home}">${esc(home)}</a> / ${esc(label)}</p><h1 class="h1">${rich(P.title || label)}</h1>${P.lede ? `<p class="hero-lede">${rich(P.lede)}</p>` : ""}</div></section>${productsHTML()}${shown("cta") ? ctaHTML() : ""}`;
}
function productPage() {
  const P = C.products, p = curProduct(), home = C.site.pageLabels.home || "Home", label = C.site.pageLabels.products || P.title || "Products";
  const crumbs = `<p class="crumbs"><a href="${PAGES.home}">${esc(home)}</a> / <a href="${PAGES.products}">${esc(label)}</a>${p ? " / " + esc(p.name) : ""}</p>`;
  if (!p) return `<section class="phead" id="page"><div class="wrap">${crumbs}<h1 class="h1">This product isn't listed any more</h1><p class="hero-lede"><a class="link" href="${PAGES.products}">${esc(P.all || "View all products")} ${arrow}</a></p></div></section>`;
  const specs = (p.specs || []).filter((x) => x && (x.label || x.value)), feats = (p.features || []).filter(Boolean);
  const rel = P.related !== false ? products().filter((x) => x.id !== p.id && (!p.category || x.category === p.category)).slice(0, 3) : [];
  return `<section class="pd-wrap" id="page"><div class="wrap">${crumbs}<div class="pd">
      <div class="pd-gal">${p.pics.length ? `<div class="pd-main"><img id="pd-img" src="${esc(p.pics[0])}" alt="${esc(p.name)}"></div>${p.pics.length > 1 ? `<div class="pd-thumbs">${p.pics.map((u, i) => `<button type="button" class="pd-th" aria-label="Photo ${i + 1}" aria-pressed="${i === 0}" data-src="${esc(u)}"><img src="${esc(u)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}` : `<div class="pd-main"><span class="case-ph"><b>${esc(initials(p.name))}</b></span></div>`}</div>
      <div class="pd-info">${p.category ? `<p class="eyebrow">${esc(p.category)}</p>` : ""}<h1 class="h1">${esc(p.name)}</h1>${p.badge ? `<span class="prod-badge static">${esc(p.badge)}</span>` : ""}
        ${p.summary ? `<p class="hero-lede">${rich(p.summary)}</p>` : ""}${sellOf("p-" + p.id) ? `<p class="prod-price big sell-price">${esc(money(sellOf("p-" + p.id).price))}</p>` : P.showPrice !== false && p.price ? `<p class="prod-price big">${esc(p.price)}</p>` : ""}
        ${sellOf("p-" + p.id) ? sellBtns(sellOf("p-" + p.id), enqBtn(p, "sec")) : `<div class="cta-row">${enqBtn(p)}${C.contact.phone ? `<a class="btn sec" href="tel:${esc(C.contact.phone.replace(/[^\d+]/g, ""))}">${esc(C.contact.phone)}</a>` : ""}</div>`}
        ${feats.length ? `<ul class="ticks">${feats.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}</div></div>
      ${p.details || specs.length ? `<div class="pd-more">${p.details ? `<div class="prose">${paras(p.details)}</div>` : ""}${specs.length ? `<dl class="pd-specs">${specs.map((x) => `<div><dt>${esc(x.label)}</dt><dd>${ml(x.value)}</dd></div>`).join("")}</dl>` : ""}</div>` : ""}
    </div></section>
    ${rel.length ? `<section class="products band" id="related"><div class="wrap"><header class="sh"><h2 class="h2">More ${p.category ? esc(p.category.toLowerCase()) : "products"}</h2></header><div class="pgrid">${rel.map(prodCard).join("")}</div></div></section>` : ""}`;
}
/** A service or package of its own (offer.html?o=s-<id> / k-<id>): what it includes, its price, Add to cart and Buy now. */
function offerPage() {
  const home = C.site.pageLabels.home || "Home", id = (() => { try { return new URLSearchParams(location.search).get("o") || ""; } catch (e) { return ""; } })();
  const L = sellItems().filter((x) => x.kind !== "product"), it = L.find((x) => x.id === id) || (PREVIEW ? L[0] : null);
  const back = it && it.kind === "package" ? { label: C.pricing.title ? String(C.pricing.title).replace(/\*/g, "") : "Pricing", url: href("pricing") } : { label: C.site.pageLabels.services || "Services", url: href("services") };
  const crumbs = `<p class="crumbs"><a href="${PAGES.home}">${esc(home)}</a> / <a href="${esc(back.url)}">${esc(back.label)}</a>${it ? " / " + esc(it.name) : ""}</p>`;
  if (!it) return `<section class="phead" id="page"><div class="wrap">${crumbs}<h1 class="h1">This isn't for sale any more</h1><p class="hero-lede"><a class="link" href="${esc(back.url)}">${esc(back.label)} ${arrow}</a></p></div></section>`;
  const x = it.kind === "service" ? C.services.items[it.i] : C.pricing.plans[it.i], pts = (it.kind === "service" ? x.points : x.features) || [];
  const im = it.pic, others = L.filter((o) => o.id !== it.id && o.kind === it.kind).slice(0, 3);
  return `<section class="pd-wrap" id="page"><div class="wrap">${crumbs}<div class="pd offer">
      <div class="pd-gal">${im ? `<div class="pd-main"><img src="${esc(im)}" alt="${esc(it.name)}"></div>` : `<div class="pd-main offer-ph"><span class="svc-ic big">${icon(it.kind === "service" ? x.icon : "spark")}</span></div>`}</div>
      <div class="pd-info"><p class="eyebrow">${esc(it.kind === "service" ? C.site.pageLabels.services || "Service" : "Package")}</p><h1 class="h1">${esc(it.name)}</h1>
        ${(it.kind === "service" ? x.body : x.blurb) ? `<p class="hero-lede">${rich(it.kind === "service" ? x.body : x.blurb)}</p>` : ""}
        <p class="prod-price big sell-price">${esc(money(it.price))}${it.kind === "package" && x.period ? ` <small>${esc(x.period)}</small>` : ""}</p>
        ${sellBtns(it, C.contact.form.enabled && shown("contact") ? `<a class="btn sec" href="${esc(href("contact"))}">${esc(C.products.enquire || "Enquire")}</a>` : "")}
        ${pts.length ? `<ul class="ticks">${pts.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}
        ${x.sell && x.sell.details ? `<div class="prose">${paras(x.sell.details)}</div>` : ""}</div></div></div></section>
    ${others.length ? `<section class="services band" id="more"><div class="wrap"><header class="sh"><h2 class="h2">More ${it.kind === "service" ? "services" : "packages"}</h2></header><div class="pgrid">${others.map((o, i) => `<article class="card prod rv" style="--i:${i}"><div class="prod-body"><h3 class="h3"><a href="${esc(o.url)}">${esc(o.name)}</a></h3><p class="prod-price sell-price">${esc(money(o.price))}</p>${sellBtns(o, "")}</div></article>`).join("")}</div></div></section>` : ""}`;
}
/** The cart and the payment page: drawn by assets/sell.js into these places. */
const cartPage = () => `<section class="phead" id="page"><div class="wrap"><p class="crumbs"><a href="${PAGES.home}">${esc(C.site.pageLabels.home || "Home")}</a> / ${esc(C.shop.cartLabel || "Cart")}</p><h1 class="h1">${esc(C.shop.cartLabel || "Cart")}</h1></div></section><section class="sell-page"><div class="wrap" id="sell-cart" aria-live="polite"></div></section>`;
const payPage = () => `<section class="phead" id="page"><div class="wrap"><p class="crumbs"><a href="${PAGES.home}">${esc(C.site.pageLabels.home || "Home")}</a> / <a href="${PAGES.cart}">${esc(C.shop.cartLabel || "Cart")}</a> / ${esc(C.shop.payTitle || "Payment")}</p><h1 class="h1">${esc(C.shop.payTitle || "Payment")}</h1>${C.shop.payLede ? `<p class="hero-lede">${rich(C.shop.payLede)}</p>` : ""}</div></section><section class="sell-page"><div class="wrap" id="sell-pay"></div></section>`;
/* The client area (content.account, assets/acct.js): a customer signs in with a one-time code and opens "My account":
   their orders, and Documents, where they and the business share files and links with comments. It is only offered
   when the site's database can send the code; until then its link in the menu stays hidden. */
let acctP, acctReady = false;
const acctOn = () => !!(C.account && C.account.on);
// The editor's "Show it in the live preview" buttons: index.html?preview=signin | account | documents (sample data).
const PV = PREVIEW ? (new URLSearchParams(location.search).get("preview") || "") : "", PVA = /^(signin|account|documents)$/.test(PV);
let pvOpened = false;
function clientArea() {
  if (!acctOn() && !PVA) return;
  const A = C.account || {}, base = { kind: "business", addresses: false, ask: {}, ui: A.ui || {}, docs: !!(A.docs && A.docs.on), bizName: C.brand.name, money: (n) => money(n), biz: { name: C.brand.name } };
  const start = (opts) => (acctP ||= new Promise((ok, no) => { if (window.SiteAcct) return ok(); const s = document.createElement("script"); s.src = "assets/acct.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); }))
    .then(() => { window.SiteAcct.init(opts); acctReady = true; $$("[data-acct]").forEach((a) => { a.hidden = false; }); if (location.hash === "#account") window.SiteAcct.open(); }).catch(() => {});
  // In the preview every change is shown at once: the sample account takes the new words and looks each time.
  if (PREVIEW) return void start({ ...base, docs: base.docs || PV === "documents", demo: true, signedIn: PV === "account" || PV === "documents", api: "", site: "preview", acct: { by: A.by || "email", phone: [], email: true } })
    .then(() => { if (PVA && !pvOpened && window.SiteAcct) { pvOpened = true; window.SiteAcct.open(PV === "documents" ? "docs" : undefined); } });
  if (acctReady) return void $$("[data-acct]").forEach((a) => { a.hidden = false; });
  if (!(HOST && HOST.api && HOST.site)) return;
  // the account's script is fetched while the site is asked whether accounts can work, not after
  acctP ||= new Promise((ok, no) => { if (window.SiteAcct) return ok(); const s = document.createElement("script"); s.src = "assets/acct.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  acctP.catch(() => {});
  fetch(HOST.api + "/site/" + encodeURIComponent(HOST.site) + "/can", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && j.acct) start({ ...base, api: HOST.api, site: HOST.site, acct: j.acct }); }).catch(() => {});
}
document.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest("[data-acct]"); if (!a || !window.SiteAcct) return; e.preventDefault(); window.SiteAcct.open(); });
/* Cart, payment page and the buttons (assets/sell.js, loaded once something is for sale). */
let sellP;
function sell() {
  if (!shopOn()) return;
  (sellP ||= new Promise((ok, no) => { if (window.SiteSell) return ok(window.SiteSell); const s = document.createElement("script"); s.src = "assets/sell.js"; s.onload = () => ok(window.SiteSell); s.onerror = no; document.head.appendChild(s); }))
    .then((w) => w && w.mount({ C, HOST, PREVIEW, PAGE, PAGES, items: sellItems(), money, esc, rich, toast, consentWords })).catch(() => {});
}
const RENDER = { wall: wallSlot, products: productsHTML, hero: heroHTML, clients: clientsHTML, services: () => servicesHTML(PAGE === "services"), stats: statsHTML, work: () => workHTML(PAGE === "work"), about: aboutHTML, process: processHTML, team: teamHTML, testimonials: testimonialsHTML, pricing: pricingHTML, faq: faqHTML, cta: ctaHTML, contact: contactHTML };

/* ============================================================
   PAGE
   ============================================================ */
/** The pages in the menu when the site has several (Products only when there are products to show). */
const mpages = () => ["services", ...(prodShown() ? ["products"] : []), "work", "about", "contact"];
/* The logo's size and shape in the menu (Brand → Logo): a square icon of the chosen height, or a wide logo that keeps
   its own proportions (never cropped, no rounded corners). */
function logoCss(def) {
  const B = C.brand, h = Math.max(20, Math.min(96, +B.logoSize || def));
  return B.logoFit === "wide" ? `height:${h}px;width:auto;max-width:min(${h * 6}px,52vw);object-fit:contain;border-radius:0` : `width:${h}px;height:${h}px${h !== def ? `;font-size:${Math.round(h * 0.36)}px` : ""}`;
}
function heroLogo() {
  const B = C.brand, on = PAGE === "home" && B.logoOnHero, src = on ? imgUrl(B.logo) : "";
  if (window.SiteLogo) window.SiteLogo.hero(src, { video: on ? imgUrl(B.logoVideo) : "", at: "#hero h1", size: B.heroLogoSize, radius: C.theme.logoRadius, wide: B.logoFit === "wide", edit: "brand.logo" });
}
function navHTML() {
  const B = C.brand, logo = imgUrl(B.logo);
  const items = multi()
    ? mpages().map((p) => ({ label: C.site.pageLabels[p] || p, url: PAGES[p], on: PAGE === p || (p === "products" && PAGE === "product") }))
    : C.sections.filter((s) => s.show !== false && s.inNav && RENDER[s.id] && (s.id !== "wall" || wallSlot())).map((s) => ({ label: s.label, url: AT + "#" + s.id }));
  if (swOn() && C.warranty.inNav) items.push({ label: C.warranty.navLabel || "Warranty", url: multi() ? PAGES.warranty : "#warranty", on: PAGE === "warranty" });
  spList().filter((p) => p.inNav).forEach((p) => items.push({ label: p.navLabel || p.title, url: spHref(p), on: PAGE === "page" && spSlug(p) === spSlug({ slug: spCur() }) }));
  return `<header class="nav" id="top"><div class="wrap nav-in">
      <a class="brand" href="${multi() || PAGE !== "home" ? PAGES.home : "#top"}">${imgUrl(B.logoVideo) ? `<video class="logo" src="${esc(imgUrl(B.logoVideo))}"${logo ? ` poster="${esc(logo)}"` : ""} autoplay muted loop playsinline aria-hidden="true" style="${logoCss(36)}"></video>` : logo ? `<img class="logo" src="${esc(logo)}" alt="" style="${logoCss(36)}">` : `<span class="logo mark" style="${logoCss(36).replace(/height:(\d+)px;width:auto.*/, "width:$1px;height:$1px")}">${esc(initials(B.name))}</span>`}${B.showName !== false ? `<span class="bn">${esc(B.name)}</span>` : ""}</a>
      <nav class="links" aria-label="Main">${items.map((i) => `<a href="${esc(i.url)}"${i.on ? ' aria-current="page"' : ""}>${esc(i.label)}</a>`).join("")}</nav>
      ${shopOn() && sellItems().length ? `<a class="nav-cart" href="${PAGES.cart}" data-cart aria-label="${esc(C.shop.cartLabel || "Cart")}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6"/><circle cx="10" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/></svg><span class="nav-cart-n" data-cart-n hidden>0</span></a>` : ""}
      ${acctOn() && C.account.inNav !== false ? `<a class="nav-acct" href="#account" data-acct${acctReady ? "" : " hidden"}>${esc(C.account.label || "My account")}</a>` : ""}
      ${C.nav.cta ? `<a class="btn pri nav-cta" href="${esc(href(C.nav.ctaTarget || "contact"))}">${esc(C.nav.cta)}</a>` : ""}
      <button class="burger" type="button" aria-expanded="false" aria-controls="mnav" aria-label="Menu"><span></span><span></span></button></div>
    <nav class="mnav" id="mnav" aria-label="Main">${items.map((i) => `<a href="${esc(i.url)}">${esc(i.label)}</a>`).join("")}${acctOn() && C.account.inNav !== false && !menuOn() ? `<a href="#account" data-acct${acctReady ? "" : " hidden"}>${esc(C.account.label || "My account")}</a>` : ""}${C.nav.cta ? `<a class="btn pri" href="${esc(href(C.nav.ctaTarget || "contact"))}">${esc(C.nav.cta)}</a>` : ""}</nav></header>`;
}
function pageHead() {
  const S = { services: C.services, work: C.work, about: C.about, contact: C.contact }[PAGE];
  if (!S) return "";
  return `<section class="phead" id="page"><div class="wrap"><p class="crumbs"><a href="${PAGES.home}">${esc(C.site.pageLabels.home || "Home")}</a> / ${esc(C.site.pageLabels[PAGE] || PAGE)}</p><h1 class="h1">${rich(S.title)}</h1>${S.lede ? `<p class="hero-lede">${rich(S.lede)}</p>` : ""}</div></section>`;
}
function footerHTML() {
  const F = C.footer, B = C.brand, K = C.contact;
  const cols = multi() ? mpages().map((p) => `<a href="${PAGES[p]}">${esc(C.site.pageLabels[p] || p)}</a>`) : C.sections.filter((s) => s.show !== false && s.inNav && RENDER[s.id] && (s.id !== "wall" || wallSlot())).map((s) => `<a href="${AT}#${s.id}">${esc(s.label)}</a>`);
  if (swOn() && C.warranty.inFooter) cols.push(`<a href="${multi() ? PAGES.warranty : "#warranty"}">${esc(C.warranty.navLabel || "Warranty")}</a>`);
  spList().filter((p) => p.inFooter !== false).forEach((p) => cols.push(`<a href="${esc(spHref(p))}">${esc(p.navLabel || p.title)}</a>`));
  if (ckOn()) cols.push(`<a href="#cookie-settings">${esc(C.consent.reopenLabel || "Cookie settings")}</a>`);
  return `<footer class="foot" id="footer"><div class="wrap"><div class="foot-grid">
      <div><a class="brand" href="${multi() || PAGE !== "home" ? PAGES.home : "#top"}">${imgUrl(B.logo) ? `<img class="logo" src="${esc(imgUrl(B.logo))}" alt=""${B.logoFit === "wide" ? ` style="height:36px;width:auto;max-width:200px;object-fit:contain;border-radius:0"` : ""}>` : `<span class="logo mark">${esc(initials(B.name))}</span>`}<span class="bn">${esc(B.name)}</span></a><p>${rich(F.text)}</p></div>
      <nav aria-label="Footer">${cols.join("")}</nav>
      <div class="fc">${K.email ? `<a href="mailto:${esc(K.email)}">${esc(K.email)}</a>` : ""}${K.phone ? `<a href="tel:${esc(K.phone.replace(/[^\d+]/g, ""))}">${esc(K.phone)}</a>` : ""}${K.address ? `<span>${ml(K.address)}</span>` : ""}</div></div>
    <div class="foot-legal"><span>${esc(String(F.legal || "").replace(/\{year\}/g, new Date().getFullYear()))}</span><span>${(F.links || []).filter((l) => l.label).map((l) => safeUrl(l.url) ? `<a href="${esc(safeUrl(l.url))}">${esc(l.label)}</a>` : `<span>${esc(l.label)}</span>`).join("")}</span></div></div></footer>`;
}
/** One section on a page of its own (see soloSections). */
function sectionPage() {
  const id = soloCur(), sec = C.sections.find((x) => x.id === id), body = sec && RENDER[id] && id !== "hero" && shown(id) ? RENDER[id]() : "";
  const crumbs = `<p class="crumbs"><a href="${PAGES.home}">${esc((C.site.pageLabels || {}).home || "Home")}</a> / ${esc((sec && sec.label) || "")}</p>`;
  if (!body) return `<section class="phead"><div class="wrap">${crumbs}<h1 class="h1">${esc((sec && sec.label) || "Page")}</h1><p class="hero-lede">${PREVIEW ? "This section is hidden or has nothing to show yet." : "There is nothing here right now."}</p></div></section>`;
  return `<div class="solo-top"><div class="wrap">${crumbs}</div></div>${body}`;
}
function staticPage() {
  const S = window.SitePages; if (!S) return "";
  const p = S.find(C, spCur(), PREVIEW), o = { home: PAGES.home, homeLabel: C.site.pageLabels.home || "Home", preview: PREVIEW };
  return p ? S.article(p, o) : S.missing(o);
}
function warrantyPage() {
  const W = C.warranty;
  return `<section class="phead" id="page"><div class="wrap"><p class="crumbs"><a href="${PAGES.home}">${esc(C.site.pageLabels.home || "Home")}</a> / ${esc(W.navLabel || "Warranty")}</p><h1 class="h1">${esc(W.title)}</h1>${W.intro ? `<p class="hero-lede">${esc(W.intro)}</p>` : ""}</div></section>
    <section class="about" id="warranty"><div class="wrap"><div id="sw-page" style="max-width:720px"></div></div></section>`;
}
/* Warranty & service status (assets/warranty.js, loaded when needed). Records: assets/data/warranty.json, next to the
   photos (on the Studio's database for hosted sites). */
let swP;
const SW = () => (swP ||= new Promise((ok, no) => { if (window.SiteWarranty) return ok(window.SiteWarranty); const s = document.createElement("script"); s.src = "assets/warranty.js"; s.onload = () => ok(window.SiteWarranty); s.onerror = no; document.head.appendChild(s); }));
const swOn = () => !!(C.warranty && C.warranty.enabled);
const swOpts = () => ({ cfg: C.warranty, url: (HOST && HOST.assets ? HOST.assets : "") + "assets/data/warranty.json", preview: PREVIEW, esc });
const swOpen = () => SW().then((w) => w.open(swOpts())).catch(() => {});
const swMount = () => { const el = document.getElementById("sw-page"); if (el) SW().then((w) => w.mount(el, swOpts())).catch(() => {}); };
/** The browser-tab icon: the uploaded logo, else the name's initials in the accent colour. The logo is used as it
 *  is straight away, then swapped for a square copy (the whole logo, centred) so a wide logo isn't squashed. */
let iconKey = "";
function setIcon() {
  const B = C.brand, t = C.theme, acc = t.c1, rad = Math.max(0, Math.min(50, t.logoRadius ?? 22)), src = imgUrl(B.logo), key = [src, B.name, rad, acc].join("|");
  if (key === iconKey) return; iconKey = key;
  let l = document.querySelector("link[rel=icon]"); if (!l) { l = document.createElement("link"); l.rel = "icon"; document.head.appendChild(l); }
  document.querySelectorAll('link[rel="shortcut icon"], link[rel="apple-touch-icon"]').forEach((x) => x.remove());
  if (src) {
    l.removeAttribute("type"); l.href = src;
    const im = new Image(); im.crossOrigin = "anonymous";
    im.onload = () => { try {
      if (iconKey !== key || !im.width || Math.abs(im.width - im.height) < 3) return;
      const cv = document.createElement("canvas"); cv.width = cv.height = 128; const s = Math.min(128 / im.width, 128 / im.height);
      cv.getContext("2d").drawImage(im, (128 - im.width * s) / 2, (128 - im.height * s) / 2, im.width * s, im.height * s);
      const u = cv.toDataURL("image/png"); if (iconKey === key) { l.type = "image/png"; l.href = u; }
    } catch (e) { /* the photo host doesn't allow copying: the logo itself stays as the icon */ } };
    im.src = src;
    return;
  }
  const ini = String(B.name || "").split(/\s+/).map((w) => w[0] || "").join("").slice(0, 2).toUpperCase() || "•";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${(rad * 0.64).toFixed(1)}" fill="${esc(acc)}"/><text x="32" y="34" dominant-baseline="middle" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="${ini.length > 1 ? 26 : 34}" fill="${onColor(acc)}">${esc(ini)}</text></svg>`;
  l.type = "image/svg+xml"; l.href = "data:image/svg+xml," + encodeURIComponent(svg);
}
/* Features (assets/addons.js): chat button, badge, custom code and the custom API for form entries. */
let adP;
function addons() {
  const A = C.addons || {}, any = (A.chat && A.chat.on) || (A.badge && A.badge.on) || (A.api && A.api.on) || (A.code || []).some((x) => x && x.on !== false && x.code);
  if (!any && !window.SiteAddons) return;
  (adP ||= new Promise((ok, no) => { if (window.SiteAddons) return ok(); const s = document.createElement("script"); s.src = "assets/addons.js"; s.onload = () => ok(); s.onerror = no; document.head.appendChild(s); }))
    .then(() => window.SiteAddons.mount(C, { preview: PREVIEW, home: PAGE === "home", site: C.brand.name })).catch(() => {});
}
/* Festival overlay (assets/festival.js): greetings on India's festivals, when the Studio offered it to this site. */
let fsP;
function festival() {
  const F = C.festival || {};
  if (!(F.on !== false && (F.v >= 2 || F.allowed)) && !window.SiteFestival) return;
  (fsP ||= new Promise((ok, no) => { if (window.SiteFestival) return ok(); const s = document.createElement("script"); s.src = "assets/festival.js"; s.onload = () => ok(); s.onerror = no; document.head.appendChild(s); }))
    .then(() => window.SiteFestival.mount(C, { preview: PREVIEW, site: C.brand.name })).catch(() => {});
}
/* Social links in the footer (assets/social.js). */
let ssP;
function social() {
  const S = C.social || {};
  if (!S.on && !window.SiteSocial) return;
  (ssP ||= new Promise((ok, no) => { if (window.SiteSocial) return ok(); const s = document.createElement("script"); s.src = "assets/social.js"; s.onload = () => ok(); s.onerror = no; document.head.appendChild(s); }))
    .then(() => window.SiteSocial.mount(C, { footer: "footer.foot", before: ".foot-legal", imgUrl })).catch(() => {});
}
/* The social photo wall (assets/wall.js): the owner's Instagram or Pinterest photos. It is one of the page's sections: its row under
   Sections & order switches it on and sets where it stands; the script fills the empty slot drawn there, with this page's own
   section heading, wrapper and button, so it wears the theme like the other sections. */
const wallOn = () => { const s = C.sections.find((x) => x.id === "wall"); return s ? s.show !== false : !!(C.wall && C.wall.on); };
function wallSlot() { return wallOn() && C.wall && ((Array.isArray(C.wall.items) && C.wall.items.length) || /^(instagram|pinterest)$/.test(C.wall.auto)) ? `<section id="wall" data-wall-slot hidden></section>` : ""; }
let wallP = null;
function wall() {
  if (!wallOn() && !window.SiteWall) return;
  (wallP ||= new Promise((ok, no) => { if (window.SiteWall) return ok(); const s = document.createElement("script"); s.src = "assets/wall.js"; s.onload = () => ok(); s.onerror = no; document.head.appendChild(s); }))
    // A site saved before the wall became a row in the list has no row for it: it keeps its old place on the home page.
    .then(() => window.SiteWall.mount(C, C.sections.some((x) => x.id === "wall") ? { on: wallOn(), slot: "only", imgUrl, head: head({ eyebrow: C.wall.eyebrow, title: C.wall.title, lede: C.wall.text }), wrap: "wrap", cls: "sw-ctr", btn: "btn pri" } : { sections: "#main > section", home: PAGE === "home", imgUrl })).catch(() => {});
}
/* The video section (assets/video.js): one video on the home page, placed among its sections. */
let svP;
function video() {
  const V = C.video || {};
  if (!V.on && !window.SiteVideo) return;
  (svP ||= new Promise((ok, no) => { if (window.SiteVideo) return ok(); const s = document.createElement("script"); s.src = "assets/video.js"; s.onload = () => ok(); s.onerror = no; document.head.appendChild(s); }))
    .then(() => window.SiteVideo.mount(C, { sections: "#main > section", home: PAGE === "home", imgUrl })).catch(() => {});
}
/** The footer's link that reopens the consent choices (while the banner is on). */
/* Legal & privacy: the privacy policy's address, and the words of the consent tick box on forms (content.privacy). */
const policyUrl = () => { const K = C.consent || {}; if (safeUrl(K.policyUrl)) return safeUrl(K.policyUrl); const L = spList(), p = L.find((x) => x.id === K.policyPage) || L.find((x) => x.id === "pg-privacy" || /privacy/i.test(String(x.title || ""))); return p ? spHref(p) : ""; };
/* (switched off under Form consent: no tick box at all, whatever wording a form has of its own) */
const consentWords = (own) => (C.privacy || {}).formConsent === false ? "" : String(own || "").trim() || String((C.privacy || {}).formText || "").trim() || "I agree to my details being used to respond to me, as described in the Privacy policy.";
const ckOn = () => !!(C.consent && C.consent.on && C.consent.footerLink !== false);
/* Regional languages (assets/lang.js): the chosen language is put into the content before the page is drawn, then
   the page's fixed wording is translated and the language switcher added. */
let lgP, lgFail = false;
// Also loaded for the owner's own words for the page's fixed wording (content.words).
const langOn = () => { const n = C.i18n || {}; return (!!n.on && (n.langs || []).some((l) => l && l.on !== false)) || (!!C.words && Object.values(C.words).some((v) => typeof v === "string" && v.trim())); };
function langGate() {
  if (window.SiteLang) { if (PREVIEW) window.SiteLang.force((C.i18n || {}).preview || ""); window.SiteLang.apply(C); return false; }
  if (!langOn() || lgFail) return false;
  (lgP ||= new Promise((ok, no) => { const s = document.createElement("script"); s.src = "assets/lang.js"; s.onload = () => ok(); s.onerror = no; document.head.appendChild(s); })).then(render, () => { lgFail = true; render(); });
  return true;
}
function lang() { if (window.SiteLang) window.SiteLang.mount(C, { navs: [".nav .links", "#mnav"], keep: "a.btn", again: render }); }
/* Cookie consent (assets/consent.js): the banner that asks before analytics, marketing and other optional code runs. */
let csP;
function consent() {
  if (!(C.consent || {}).on && !window.SiteConsent) return;
  (csP ||= new Promise((ok, no) => { if (window.SiteConsent) return ok(); const s = document.createElement("script"); s.src = "assets/consent.js"; s.onload = () => ok(); s.onerror = no; document.head.appendChild(s); }))
    .then(() => window.SiteConsent.mount(C, { preview: PREVIEW, pageUrl: (id) => { const p = spList().find((x) => x.id === id); return p ? spHref(p) : ""; } })).catch(() => {});
}
/* The owner's own menu with sub-menus (assets/menu.js), in place of the automatic links. */
let mnP;
const menuOn = () => !!(C.menu && C.menu.custom && (C.menu.items || []).some((i) => i && i.show !== false && String(i.label || "").trim()));
function menuGo(it) {
  const t = it.to || "";
  if (t === "none") return { url: "" };
  if (t === "url") { const u = String(it.url || "").trim(); return { url: safeUrl(u) || (/^(#|\/|\.\/|[\w-]+\.html)/.test(u) ? u : "") }; }
  if (t === "page") { const p = spList().find((x) => x.id === it.page); return p ? { url: spHref(p), on: PAGE === "page" && spSlug(p) === spSlug({ slug: spCur() }) } : { url: "" }; }
  if (t === "warranty") return swOn() ? { url: multi() ? PAGES.warranty : "#warranty", on: PAGE === "warranty" } : { url: "" };
  if (t === "cart") return { url: PAGES.cart, on: PAGE === "cart" };
  if (t === "account") return { url: "#account" };
  const url = href(t === "home" ? "hero" : t);
  if (!multi() && soloSections().has(t)) return { url, on: PAGE === "section" && soloCur() === t, self: true };
  return { url: t === "home" && !multi() ? AT + "#top" : url, on: (multi() && (url === PAGES[PAGE] || (PAGE === "product" && url === PAGES.products))) || (PAGE === "section" && soloCur() === t) };
}
function menu() {
  if (!menuOn()) return;
  const done = () => { const w = document.getElementById("sm-wait"); if (w) w.remove(); };
  if (!window.SiteMenu && !document.getElementById("sm-wait")) { const w = document.createElement("style"); w.id = "sm-wait"; w.textContent = ".nav .links,#mnav{visibility:hidden}"; document.head.appendChild(w); setTimeout(done, 2500); }
  (mnP ||= new Promise((ok, no) => { if (window.SiteMenu) return ok(); const s = document.createElement("script"); s.src = "assets/menu.js"; s.onload = () => ok(); s.onerror = no; document.head.appendChild(s); }))
    .then(() => {
      window.SiteMenu.mount(C, { navs: [".nav .links", "#mnav"], keep: "a.btn", resolve: menuGo, onPick: (a, e) => {
        const b = $(".burger"), m = $("#mnav"); b && b.setAttribute("aria-expanded", "false"); m && m.classList.remove("open");
        if (a.getAttribute("href") === "#warranty" && swOn() && !multi()) { e.preventDefault(); swOpen(); }
      }, special: {
        // The cart and "My account" as links of the owner's menu (see assets/menu.js for where each is drawn).
        cart: { on: () => shopOn() && sellItems().length > 0, fixed: ".nav .nav-cart", dress: (a) => { a.setAttribute("data-cart", ""); } },
        account: { on: () => acctOn() && C.account.inNav !== false, fixed: ".nav .nav-acct", tailIn: "#mnav", dress: (a) => { a.setAttribute("data-acct", ""); a.hidden = !acctReady; } },
      } });
      if (window.SiteSell && window.SiteSell.badge) window.SiteSell.badge();
      done();
    }).catch(done);
}
/* Maintenance mode (assets/maint.js): while content.maintenance.on, visitors see the maintenance page instead of the
   site. The editor's preview shows it too (with a button to see the site), and on its "Maintenance page" entry
   (?maintenance=1) while it is off. */
const MNT_Q = /[?&]maintenance=1(&|$)/.test(location.search);
let mntP, mntPass = false;
function maintGate(again) {
  const on = (PREVIEW && MNT_Q) || !!(C.maintenance || {}).on;
  if (!on || mntPass) { if (window.SiteMaint) window.SiteMaint.hide(); return false; }
  (mntP ||= new Promise((ok, no) => { if (window.SiteMaint) return ok(); const s = document.createElement("script"); s.src = "assets/maint.js"; s.onload = () => ok(); s.onerror = no; document.head.appendChild(s); }))
    .then(() => {
      if (window.SiteMaint.wanted(C, PREVIEW)) window.SiteMaint.show(C, { name: C.brand.name, logo: imgUrl(C.brand.logo), preview: PREVIEW, again });
      else { mntPass = true; again(); }
    }).catch(() => { mntPass = true; again(); });
  return true;
}
let lastHtml = "", drawn = false;
function render() {
  if (window.SiteNatural) SiteNatural.content(C); // real photos and natural backgrounds (assets/natural.js)
  // A several-page link opened while the site is one page goes to that section.
  // A section's own page: only while its link still says so; otherwise the visitor goes to that section on the main page.
  if (PAGE === "section" && !PREVIEW && !soloSections().has(soloCur())) { location.replace(multi() ? href(soloCur()) : PAGES.home + (RENDER[soloCur()] ? "#" + soloCur() : "")); return; }
  if (!PREVIEW && !shopOn() && ["offer", "cart", "pay"].includes(PAGE)) { location.replace(PAGES.home); return; }
  if (!PREVIEW && !multi() && !["home", "products", "product", "page", "section", "offer", "cart", "pay"].includes(PAGE)) { location.replace(PAGES.home + "#" + (PAGE === "work" ? "work" : PAGE)); return; }
  if (langGate()) return;
  applyTheme(C.theme); setTitle(); setIcon();
  if (maintGate(render)) return;
  if (!PREVIEW && PAGE === "warranty" && !swOn()) { location.replace(PAGES.home); return; }
  const special = { warranty: warrantyPage, products: productsPage, product: productPage, page: staticPage, section: sectionPage, offer: offerPage, cart: cartPage, pay: payPage }[PAGE];
  const solo = soloSections();
  const ids = special ? [] : multi() ? (PAGE === "home" ? C.sections.map((s) => s.id).filter((id) => PAGE_SECTIONS.home.includes(id)) : PAGE_SECTIONS[PAGE]) : C.sections.map((s) => s.id).filter((id) => !solo.has(id));
  const body = special ? special() : ids.filter((id) => RENDER[id] && shown(id)).map((id) => RENDER[id]()).join("");
  const html = `<a class="skip" href="#main">Skip to content</a>${navHTML()}<main id="main">${multi() && !special && PAGE !== "home" ? pageHead() : ""}${body}</main>${footerHTML()}`;
  /* A redraw that gives what is already on screen is skipped, and one that lands while the entrance is still running carries on from where it was: both used to make the page blink. */
  if (!PREVIEW && html === lastHtml && $("#app").firstChild) return;
  lastHtml = html; const pend = drawn ? new Set($$(".rv").map((e, i) => (e.classList.contains("in") ? -1 : i))) : null; drawn = true;
  $("#app").innerHTML = html;
  if (pend) $$(".rv").forEach((e, i) => { if (!pend.has(i)) e.classList.add("in"); });
  if (SC && SC.drawn) SC.drawn($("#app"), C);
  bind();
  if (PAGE === "warranty") swMount();
  if (PAGE === "page" && window.SitePages) window.SitePages.after(window.SitePages.find(C, spCur(), PREVIEW));
  slides(); heroLogo(); video(); social(); wall(); menu(); lang(); consent(); addons(); festival(); sell(); clientArea();
  if (window.SiteFX) try { window.SiteFX.init({ root: $("#app"), brand: C.theme.introTitle || C.brand.name, badge: C.poweredBy, bgs: C.sectionBg, asset: imgUrl, fonts: FONTS, c: C, policy: policyUrl(), again: render }); } catch (e) {}
}

/* ============================================================
   BEHAVIOUR
   ============================================================ */
function bind() {
  const b = $(".burger"), m = $("#mnav");
  if (b) b.onclick = () => { const o = b.getAttribute("aria-expanded") !== "true"; b.setAttribute("aria-expanded", String(o)); m.classList.toggle("open", o); };
  $$("#mnav a").forEach((a) => a.addEventListener("click", () => { b && b.setAttribute("aria-expanded", "false"); m.classList.remove("open"); }));
  const nav = $(".nav"); const onS = () => nav && nav.classList.toggle("scrolled", scrollY > 8); addEventListener("scroll", onS, { passive: true }); onS();
  // Reveal on scroll
  const rv = $$(".rv");
  if (C.theme.motionStyle === "none" || matchMedia("(prefers-reduced-motion: reduce)").matches || /[?&]lite=1\b/.test(location.search) || !("IntersectionObserver" in window)) rv.forEach((e) => e.classList.add("in"));
  else { const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" }); rv.forEach((e) => io.observe(e)); }
  const f = $("#enquiry"); if (f) f.addEventListener("submit", submit);
  bindProducts();
  if (swOn() && !multi()) {
    $$('a[href="#warranty"]').forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); const b = $(".burger"), m = $("#mnav"); b && b.setAttribute("aria-expanded", "false"); m && m.classList.remove("open"); swOpen(); }));
    if (location.hash === "#warranty" && !$(".sw-ov")) swOpen();
  }
}

/* Hero background slides (assets/slides.js, loaded when switched on). */
let slP, slGen = 0;
function slides() {
  const S = C.hero.slides, g = ++slGen, host = $("#hero");
  const H = document.documentElement;
  if (!host || !S || !S.enabled || !(S.items || []).some((x) => x && (x.image || x.video))) { if (window.SiteSlides) window.SiteSlides.stop(); H.classList.remove("hs-top", "hs-top-light"); return; }
  (slP ||= new Promise((ok, no) => { if (window.SiteSlides) return ok(window.SiteSlides); const s = document.createElement("script"); s.src = "assets/slides.js"; s.onload = () => ok(window.SiteSlides); s.onerror = no; document.head.appendChild(s); }))
    .then((w) => {
      if (g !== slGen) return;
      w.mount(host, S, { imgUrl, title: ".h1", text: ".hero-lede", hide: ".hero-media,.hero-bg" });
      // The photos run up behind the header, so the header and the hero read as one piece (not a strip above the photos).
      const nav = $(".nav"), top = !!nav && !host.previousElementSibling && H.dataset.nav !== "dark" && H.dataset.layout !== "panel" && host.classList.contains("hs-host");
      H.classList.toggle("hs-top", top); H.classList.toggle("hs-top-light", top && host.classList.contains("hs-light"));
      if (top) { const fit = () => H.style.setProperty("--nav-h", nav.offsetHeight + "px"); fit(); if (!slides.bound) { slides.bound = true; addEventListener("resize", fit); } }
    }).catch(() => {});
}
/** Product filters and photos, and "Enquire": fills the enquiry form with the product. */
function bindProducts() {
  $$(".chips .chip").forEach((b) => b.addEventListener("click", () => {
    const c = b.dataset.cat; $$(".chips .chip").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    const L = products(); $$(".pgrid .prod").forEach((el, i) => { el.hidden = !!c && (L[i] || {}).category !== c; });
  }));
  $$(".pd-th").forEach((b) => b.addEventListener("click", () => { const im = $("#pd-img"); if (im) im.src = b.dataset.src; $$(".pd-th").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); }));
  const form = $("#enquiry");
  if (form) $$("a[data-enquire]").forEach((a) => a.addEventListener("click", (e) => { if (!a.getAttribute("href").includes("?enquire=") || !$("#contact")) return; e.preventDefault(); prefill(a.dataset.enquire, true); }));
  const q = new URLSearchParams(location.search).get("enquire");
  if (q && form) prefill(q, false);
}
function prefill(id, scroll) {
  const p = products().find((x) => x.id === id), f = $("#enquiry"); if (!p || !f) return;
  let h = f.querySelector('input[name="product"]'); if (!h) { h = document.createElement("input"); h.type = "hidden"; h.name = "product"; f.prepend(h); } h.value = p.name;
  let chip = $(".enq-about", f); if (!chip) { chip = document.createElement("p"); chip.className = "enq-about"; const t = $(".h3", f); t ? t.after(chip) : f.prepend(chip); }
  chip.innerHTML = `<span>About: <b>${esc(p.name)}</b></span><button type="button" aria-label="Not about this product">×</button>`;
  chip.querySelector("button").onclick = () => { chip.remove(); h.remove(); const m = $("#f-message", f); if (m && m.dataset.auto === m.value) m.value = ""; };
  const m = $("#f-message", f); if (m && (!m.value.trim() || m.dataset.auto === m.value)) { m.value = `Hello, I'd like to know more about ${p.name}.`; m.dataset.auto = m.value; }
  if (scroll) { $("#contact").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); setTimeout(() => { const n = $("#f-name", f); n && n.focus({ preventScroll: true }); }, 500); }
  else setTimeout(() => $("#contact") && $("#contact").scrollIntoView(), 60);
}
/** Where enquiries go: the hosted site's Supabase, the form's own Supabase settings, or email. */
function backend() {
  const F = C.contact.form;
  if (F.saveTo === "file") return /^https:\/\//.test(F.fileUrl || "") ? { file: F.fileUrl } : null;
  if (HOST && HOST.api && HOST.site) return { cf: HOST.api, site: HOST.site };
  if (HOST && HOST.db && HOST.key && HOST.site) return { url: HOST.db, key: HOST.key, site: HOST.site };
  if (/^https:\/\//.test(F.sbUrl || "") && F.sbKey && F.site) return { url: String(F.sbUrl).replace(/\/+$/, ""), key: F.sbKey, site: F.site };
  return null;
}
let FORM_T0 = 0; // when the page was last drawn (performance.now)
async function submit(e) {
  e.preventDefault();
  const f = e.currentTarget, msg = $(".form-msg", f), btnEl = $("button[type=submit]", f);
  const data = Object.fromEntries(new FormData(f).entries());
  // spam traps: the hidden box only robots fill in; and the time since the page opened goes with the entry (the database drops one sent faster than anyone types)
  const guard = (C.privacy || {}).spam !== false, took = Math.max(1600, Math.round(performance.now() - FORM_T0));
  if (data.website) return;
  delete data.website; data.consent = data.consent ? "Agreed on " + new Date().toISOString() + ": " + consentWords(C.contact.form.consent) : "";
  const bad = [...f.querySelectorAll("[required]")].find((i) => (i.type === "checkbox" ? !i.checked : !String(i.value).trim()) || (i.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(i.value)));
  if (bad) { msg.className = "form-msg bad"; msg.textContent = bad.type === "email" ? "Please enter a valid email address." : "Please fill in the required fields."; bad.focus(); return; }
  if (PREVIEW) { msg.className = "form-msg ok"; msg.textContent = "Preview: the form works on the live site. " + (backend() ? (backend().file ? "Enquiries are saved as JSON files and listed under Enquiries in the admin page. No email is sent." : "Enquiries are saved to Enquiries in the admin page.") : C.contact.form.saveTo === "file" ? "Set up the enquiry inbox in the Studio, then publish." : "It opens the visitor's email app addressed to " + (C.contact.email || "your email") + "."); return; }
  btnEl.disabled = true; msg.className = "form-msg"; msg.textContent = "Sending…";
  const cfg = backend();
  if (!cfg && C.contact.form.saveTo === "file") { msg.className = "form-msg bad"; msg.textContent = "This form isn't connected yet. Please contact us another way."; btnEl.disabled = false; return; }
  try {
    if (cfg && cfg.file) {
      const r = await fetch(cfg.file, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "submit", data, page: location.pathname }) });
      if (!r.ok) throw new Error("save " + r.status);
      f.reset(); msg.className = "form-msg ok"; msg.textContent = C.contact.form.success || "Thank you. We'll be in touch.";
    } else if (cfg && cfg.cf) {
      const r = await fetch(cfg.cf + "/enquire/" + encodeURIComponent(cfg.site), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data, page: location.pathname, ...(guard ? { took } : {}) }) });
      if (!r.ok) throw new Error("save " + r.status);
      f.reset(); msg.className = "form-msg ok"; msg.textContent = C.contact.form.success || "Thank you. We'll be in touch.";
    } else if (cfg) {
      const r = await fetch(cfg.url + "/rest/v1/site_enquiries", { method: "POST", headers: { apikey: cfg.key, ...(/^sb_/.test(cfg.key) ? {} : { Authorization: "Bearer " + cfg.key }), "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify({ site: cfg.site, data, page: location.pathname }) });
      if (!r.ok) throw new Error("save " + r.status);
      f.reset(); msg.className = "form-msg ok"; msg.textContent = C.contact.form.success || "Thank you. We'll be in touch.";
    } else {
      const to = C.contact.email || "";
      const body = Object.entries(data).filter(([, v]) => v).map(([k, v]) => `${k[0].toUpperCase() + k.slice(1)}: ${v}`).join("\n");
      location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent("Enquiry from " + (data.name || "the website"))}&body=${encodeURIComponent(body)}`;
      msg.className = "form-msg ok"; msg.textContent = "Your email app should open with the enquiry filled in. Press Send there to reach us.";
    }
  } catch (x) {
    msg.className = "form-msg bad"; msg.innerHTML = C.contact.email ? `Couldn't send just now. Please email us at <a href="mailto:${esc(C.contact.email)}">${esc(C.contact.email)}</a>.` : "Couldn't send just now. Please try again in a moment.";
  }
  btnEl.disabled = false;
  if (/ok/.test(msg.className) && cfg) { const c = $(".enq-about", f), h = f.querySelector('input[name="product"]'); c && c.remove(); h && h.remove(); }
}

/* ============================================================
   BOOT
   ============================================================ */
const SCO = { css: 'link[href*="assets/biz.css"]', js: "assets/biz.js" }; let DREW = false, HAND = false;
if (PREVIEW) {
  addEventListener("message", (e) => {
    if (e.origin !== location.origin || e.source !== window.parent) return;
    const d = e.data || {};
    if (d.type === "cms:content" && d.content && typeof d.content === "object") { if (SC && SC.take(d.content, { ...SCO, drawn: DREW })) return; DREW = true; ASSETS = d.assets || {}; const y = scrollY; C = norm(merge(DEFAULT, d.content)); render(); scrollTo(0, y); }
  });
  window.parent.postMessage({ type: "cms:ready", page: (location.pathname.split("/").pop() || "index.html") + (PAGE === "page" && spCur() ? "?p=" + encodeURIComponent(spCur()) : MNT_Q ? "?maintenance=1" : "") }, location.origin);
  // the Studio sends the project's content at once: drawing the default first would flash another theme
  setTimeout(() => { if (!DREW && !(SC && SC.wait())) { DREW = true; render(); } }, 2500);
} else {
  const CKEY = "site-content:" + location.pathname.replace(/[^/]*$/, "");
  let shownTxt = "";
  let early = 0, cached = false, fromCache = () => {};
  // The copy from this tab's last visit is drawn only when the fresh content is slow (450 ms): an older look never shows first and is then swapped.
  try { const c = sessionStorage.getItem(CKEY); if (c) { const j = JSON.parse(c); if (SC && SC.take(j, SCO)) { HAND = true; if (window.SiteLoader) window.SiteLoader.hide(); } else { cached = true; fromCache = () => { if (shownTxt) return; C = norm(merge(DEFAULT, j)); render(); shownTxt = c; done(); }; early = setTimeout(fromCache, 450); } } } catch (e) {}
  // A first visit: the page's outline shows while the content is fetched (the first render replaces it).
  if (!shownTxt && !cached && !HAND && window.SiteLoader) window.SiteLoader.show();
  const done = () => { if (window.SiteLoader) window.SiteLoader.hide(); }, fail = () => { if (window.SiteLoader) window.SiteLoader.fail(); else location.reload(); };
  // The template's sample content is never drawn on a live site: the Picaffectz loader stays until the site's own content is in.
  const giveUp = 0;
  const fromFile = () => fetch("content.json", { cache: "no-store" }).then((r) => (r.ok ? r.text() : null));
  // Hosted on the Studio's Cloudflare database: content is a public file there.
  const fromCf = () => fetch(HOST.api + "/p/" + encodeURIComponent(HOST.site) + "/content.json", { cache: "no-store" }).then((r) => (r.ok ? r.text() : null)).catch(() => null).then((t) => t || fromFile());
  const fromDb = () => HOST.api ? fromCf() : fetch(HOST.db + "/rest/v1/site_content?select=content&site=eq." + encodeURIComponent(HOST.site), { cache: "no-store", headers: { apikey: HOST.key, ...(/^sb_/.test(HOST.key) ? {} : { Authorization: "Bearer " + HOST.key }) } })
    .then((r) => (r.ok ? r.json() : null)).then((j) => (j && j[0] && j[0].content ? JSON.stringify(j[0].content) : null)).catch(() => null).then((t) => t || fromFile());
  if (!HAND) (HOST ? fromDb() : fromFile()).then((txt) => {
    clearTimeout(giveUp); clearTimeout(early);
    if (!txt) { if (cached) fromCache(); if (!shownTxt) fail(); return; }
    try { sessionStorage.setItem(CKEY, txt); } catch (e) {}
    if (txt === shownTxt) { done(); return; }
    const j = JSON.parse(txt); if (SC && SC.take(j, { ...SCO, drawn: !!shownTxt, text: txt })) { done(); return; }
    C = norm(merge(DEFAULT, j)); render(); done();
  }).catch(() => { clearTimeout(giveUp); clearTimeout(early); if (cached) fromCache(); if (!shownTxt) fail(); });
}
if (SC) SC.untrack();
})();

// Menu when scrolling (theme.navMode; theme.navModeMob for phones): "" theme default, fixed, hide (hide on scroll down, show on scroll up), scroll (scrolls away)
(function(){let lastY=scrollY;const de=document.documentElement;
  addEventListener("scroll",()=>{const y=scrollY,d=y-lastY;
    if(((matchMedia("(max-width:760px)").matches&&de.dataset.menumob)||de.dataset.menu)!=="hide"||document.querySelector(".nav [aria-expanded=true]")){de.classList.remove("menu-away");lastY=y;return}
    if(Math.abs(d)<6)return;de.classList.toggle("menu-away",d>0&&y>140);lastY=y},{passive:true});
  document.addEventListener("focusin",e=>{if(e.target.closest&&e.target.closest(".nav"))de.classList.remove("menu-away")});
})();
