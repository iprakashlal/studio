/* UI skins (content.theme.skin → html[data-skin]): a whole visual language put over any page style and layout of the
   business, restaurant, events and shop sites, without moving anything: outlines, depth, glass, type and buttons.
   Chosen in the Studio under Theme & layout → Layout → Theme style. Loaded by the page's own script when a skin is set.
     nbsoft     Neubrutalism (Soft)       firm dark outlines, small hard shadows, rounded corners
     raw        Raw Brutalism             no rounding, plain rules, monospace buttons, uppercase headings
     clay       Claymorphism              puffy, rounded, soft inner light and deep shadows
     skeuo      Skeuomorphism             real-world material: lit gradients, bevels, pressed fields
     neu        Neumorphism (Soft UI)     drawn by assets/looks.js (loaded here when missing)
     spatial    Spatial UI                drawn by assets/looks.js (loaded here when missing)
     retro      Retro / Y2K               window frames, bevels, pixel-sharp corners, monospace
     memphis    Memphis Design            playful outlines, offset colour shadows, odd corners, confetti dots
     glass      Glassmorphism             frosted panels over a soft colour field
     modular    Bento Grid (Modular UI)   tinted tiles with large corners and hairline edges
     flat       Flat / Material           no outlines, quiet elevation, filled fields, uppercase buttons
     swiss      Swiss / International     no boxes: heavy top rules, square corners, tight bold type
     linear     Dark Tech / Linear        hairline edges lit from the top, a soft glow, precise type
     editorial  Editorial / Magazine      rules instead of boxes, small-caps labels, square buttons
   Business pages also load assets/uistyles.js, whose richer rules for the same styles win where both speak (these use :where(), so
   they carry no weight of their own). Colours stay the theme's: a skin only uses its colour variables.
   Source of truth: src/fx/skins.js (synced to every template as assets/skins.js). */
(function () {
  "use strict";
  if (typeof document === "undefined" || window.SiteSkins) return;
  var H = document.documentElement;
  // Shared parts of the four templates.
  var CARD = ".card,.pcard,.wcard,.ocard,.box,.cat,.quote,.sum,.banner,.ctaband,.cta-box,.stat,.step,.value,.person,.qa-i,.hp-card,.order-box,.offer",
    BTN = ".btn", FIELD = "input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]),textarea,select",
    CHIP = ".chip,.sch-tag,.dtag,.sp-tag", HEAD = ".h1,.h2,main h1,main h2", NAV = "header.nav .nav-in,body>header",
    // colour variables of every template (business-like: c1 c2 c3; shop: accent accent2 sale)
    C1 = "var(--c1,var(--accent,#5b5bd6))", C2 = "var(--c2,var(--sale,#ff5fa2))", C3 = "var(--c3,var(--accent2,#ffd23f))";
  // Plain cards (their text is the page's own): a skin may clear their fill. Panels such as a call-to-action box or a banner
  // carry their own dark or accent fill with light text, so they keep it.
  var PLAIN = ".card:not(.cta-box),.pcard,.wcard,.ocard,.box,.cat,.quote,.sum,.stat,.step,.value,.person,.qa-i,.hp-card";
  var css = [];
  var add = function (k, rules) { var r = ":where(:root[data-skin=" + k + "])"; rules.forEach(function (x) { css.push(x.replace(/&/g, r)); }); };
  var all = function (sel) { return sel.split(",").map(function (s) { return "& " + s; }).join(","); };

  add("nbsoft", [
    "&{--r:14px!important}",
    all(CARD) + "{border:2px solid var(--text)!important;box-shadow:4px 4px 0 var(--text)!important;border-radius:14px!important}",
    all(BTN) + "{border:2px solid var(--text)!important;box-shadow:3px 3px 0 var(--text)!important;border-radius:12px!important;font-weight:800!important;transition:transform .1s,box-shadow .1s!important}",
    "& .btn:hover{transform:translate(-1px,-1px)}& .btn:active{transform:translate(3px,3px);box-shadow:0 0 0 var(--text)!important}",
    all(FIELD) + "{border:2px solid var(--text)!important;border-radius:12px!important;box-shadow:none!important}" + all(FIELD.replace(/,/g, ":focus,") + ":focus") + "{box-shadow:3px 3px 0 var(--text)!important}",
    all(CHIP) + "{border:2px solid var(--text)!important;box-shadow:2px 2px 0 var(--text)!important;border-radius:8px!important}",
    all(NAV) + "{border-bottom:2px solid var(--text)!important}",
  ]);
  add("raw", [
    "&{--r:0px!important}",
    all(CARD) + "{border:1.5px solid var(--text)!important;border-radius:0!important;box-shadow:none!important}",
    all(BTN) + "{border:1.5px solid var(--text)!important;border-radius:0!important;box-shadow:none!important;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace!important;text-transform:uppercase;letter-spacing:.06em}",
    "& .btn:hover{background:var(--text)!important;color:var(--bg)!important}",
    all(FIELD) + "{border:1.5px solid var(--text)!important;border-radius:0!important;box-shadow:none!important;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace!important}",
    all(HEAD) + "{text-transform:uppercase;letter-spacing:-.01em}",
    all(CHIP) + "{border:1.5px solid var(--text)!important;border-radius:0!important;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace!important}",
    all(NAV) + "{border-bottom:1.5px solid var(--text)!important;box-shadow:none!important}& img{border-radius:0!important}",
  ]);
  add("clay", [
    "&{--r:24px!important}",
    all(CARD) + "{border:0!important;border-radius:28px!important;box-shadow:inset 6px 6px 14px rgb(255 255 255/.5),inset -8px -8px 16px rgb(0 0 0/.08),14px 20px 34px -14px rgb(0 0 0/.28)!important}",
    all(BTN) + "{border:0!important;border-radius:999px!important;box-shadow:inset 3px 3px 6px rgb(255 255 255/.45),inset -4px -4px 8px rgb(0 0 0/.16),6px 10px 18px -8px rgb(0 0 0/.35)!important}",
    all(FIELD) + "{border:0!important;border-radius:18px!important;box-shadow:inset 4px 4px 10px rgb(0 0 0/.1),inset -4px -4px 10px rgb(255 255 255/.5)!important}",
    all(CHIP) + "{border:0!important;border-radius:999px!important;box-shadow:inset 2px 2px 4px rgb(255 255 255/.45),inset -2px -2px 5px rgb(0 0 0/.12)!important}",
  ]);
  add("skeuo", [
    "&{--r:12px!important}",
    all(CARD) + "{background-image:linear-gradient(180deg,rgb(255 255 255/.14),rgb(0 0 0/.06))!important;border:1px solid color-mix(in srgb,var(--text) 22%,transparent)!important;border-radius:12px!important;box-shadow:inset 0 1px 0 rgb(255 255 255/.55),0 1px 1px rgb(0 0 0/.12),0 10px 20px -12px rgb(0 0 0/.45)!important}",
    all(BTN) + "{background-image:linear-gradient(180deg,rgb(255 255 255/.32),rgb(0 0 0/.1))!important;border:1px solid rgb(0 0 0/.28)!important;border-radius:10px!important;box-shadow:inset 0 1px 0 rgb(255 255 255/.5),0 2px 3px rgb(0 0 0/.28)!important}",
    "& .btn:active{box-shadow:inset 0 2px 5px rgb(0 0 0/.35)!important;background-image:linear-gradient(180deg,rgb(0 0 0/.08),rgb(255 255 255/.1))!important}",
    all(FIELD) + "{border:1px solid rgb(0 0 0/.28)!important;border-radius:8px!important;box-shadow:inset 0 2px 4px rgb(0 0 0/.16),0 1px 0 rgb(255 255 255/.45)!important}",
    all(CHIP) + "{background-image:linear-gradient(180deg,rgb(255 255 255/.3),rgb(0 0 0/.08))!important;border:1px solid rgb(0 0 0/.2)!important;box-shadow:inset 0 1px 0 rgb(255 255 255/.5)!important}",
    all(NAV) + "{background-image:linear-gradient(180deg,rgb(255 255 255/.16),rgb(0 0 0/.06))!important;box-shadow:0 1px 0 rgb(255 255 255/.3),0 2px 6px rgb(0 0 0/.2)!important}",
  ]);
  add("retro", [
    "&{--r:0px!important}",
    all(CARD) + "{border:2px solid #000!important;border-radius:0!important;box-shadow:inset -2px -2px 0 rgb(0 0 0/.25),inset 2px 2px 0 rgb(255 255 255/.7),4px 4px 0 #000!important}",
    all(BTN) + "{border:2px solid #000!important;border-radius:0!important;box-shadow:inset -2px -2px 0 rgb(0 0 0/.3),inset 2px 2px 0 rgb(255 255 255/.6)!important;font-family:\"Courier New\",ui-monospace,monospace!important;font-weight:700!important}",
    "& .btn:active{box-shadow:inset 2px 2px 0 rgb(0 0 0/.3)!important}",
    all(FIELD) + "{border:2px solid #000!important;border-radius:0!important;box-shadow:inset 2px 2px 0 rgb(0 0 0/.2)!important}",
    all(CHIP) + "{border:2px solid #000!important;border-radius:0!important;font-family:\"Courier New\",ui-monospace,monospace!important}",
    all(HEAD) + "{letter-spacing:-.01em;text-shadow:2px 2px 0 color-mix(in srgb," + C2 + " 55%,transparent)}",
  ]);
  add("memphis", [
    "&{--r:6px!important}",
    "& body{background-image:radial-gradient(circle at 12px 12px,color-mix(in srgb," + C1 + " 30%,transparent) 2.5px,transparent 3.5px),radial-gradient(circle at 34px 30px,color-mix(in srgb," + C3 + " 40%,transparent) 2px,transparent 3px)!important;background-size:46px 46px,46px 46px!important}",
    all(CARD) + "{border:2.5px solid var(--text)!important;border-radius:4px 24px 4px 24px!important;box-shadow:6px 6px 0 " + C2 + "!important}",
    all(CARD.split(",").map(function (s) { return s + ":nth-child(3n+2)"; }).join(",")) + "{box-shadow:6px 6px 0 " + C1 + "!important}",
    all(CARD.split(",").map(function (s) { return s + ":nth-child(3n)"; }).join(",")) + "{box-shadow:6px 6px 0 " + C3 + "!important}",
    all(BTN) + "{border:2.5px solid var(--text)!important;border-radius:999px!important;box-shadow:4px 4px 0 " + C3 + "!important;font-weight:800!important}",
    all(FIELD) + "{border:2.5px solid var(--text)!important;border-radius:14px!important}",
    all(CHIP) + "{border:2px solid var(--text)!important;border-radius:999px!important;transform:rotate(-2deg);display:inline-block}",
  ]);
  add("glass", [
    "& body{background-image:radial-gradient(55% 45% at 10% 6%,color-mix(in srgb," + C1 + " 38%,transparent),transparent 70%),radial-gradient(50% 50% at 92% 30%,color-mix(in srgb," + C2 + " 32%,transparent),transparent 70%),radial-gradient(60% 55% at 40% 100%,color-mix(in srgb," + C3 + " 30%,transparent),transparent 70%)!important;background-attachment:fixed!important}",
    all(PLAIN) + "{background:color-mix(in srgb,var(--surface) 30%,transparent)!important;-webkit-backdrop-filter:blur(18px) saturate(1.5);backdrop-filter:blur(18px) saturate(1.5);border:1px solid rgb(255 255 255/.35)!important;border-radius:22px!important;box-shadow:inset 0 1px 0 rgb(255 255 255/.4),0 20px 40px -24px rgb(0 0 0/.45)!important}",
    all(BTN) + "{border-radius:999px!important;border:1px solid rgb(255 255 255/.4)!important;box-shadow:inset 0 1px 0 rgb(255 255 255/.35),0 8px 20px -10px rgb(0 0 0/.4)!important}",
    all(FIELD) + "{background:color-mix(in srgb,var(--surface) 35%,transparent)!important;border:1px solid rgb(255 255 255/.35)!important;border-radius:14px!important}",
    all(NAV) + "{background:color-mix(in srgb,var(--surface) 30%,transparent)!important;-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px)}",
  ]);
  add("modular", [
    "&{--r:22px!important}",
    all(PLAIN) + "{border:0!important;border-radius:24px!important;background:color-mix(in srgb,var(--surface) 88%," + C1 + ")!important;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--text) 9%,transparent)!important}",
    all(PLAIN.split(",").map(function (s) { return s + ":nth-child(4n+2)"; }).join(",")) + "{background:color-mix(in srgb,var(--surface) 86%," + C2 + ")!important}",
    all(PLAIN.split(",").map(function (s) { return s + ":nth-child(4n+3)"; }).join(",")) + "{background:color-mix(in srgb,var(--surface) 86%," + C3 + ")!important}",
    all(BTN) + "{border-radius:14px!important}" + all(FIELD) + "{border-radius:14px!important}" + all(CHIP) + "{border-radius:10px!important}",
  ]);
  add("flat", [
    "&{--r:8px!important}",
    all(CARD) + "{border:0!important;border-radius:8px!important;box-shadow:0 1px 2px rgb(0 0 0/.12),0 2px 6px rgb(0 0 0/.07)!important;transition:box-shadow .2s}",
    all(BTN) + "{border:0!important;border-radius:6px!important;box-shadow:0 2px 4px rgb(0 0 0/.2)!important;text-transform:uppercase;letter-spacing:.05em;font-weight:600!important}",
    "& .btn:hover{box-shadow:0 4px 10px rgb(0 0 0/.24)!important}",
    all(FIELD) + "{border:0!important;border-bottom:2px solid color-mix(in srgb,var(--text) 35%,transparent)!important;border-radius:6px 6px 0 0!important;background:color-mix(in srgb,var(--text) 5%,transparent)!important;box-shadow:none!important}",
    all(FIELD.replace(/,/g, ":focus,") + ":focus") + "{border-bottom-color:" + C1 + "!important}",
    all(NAV) + "{box-shadow:0 2px 6px rgb(0 0 0/.12)!important;border-bottom:0!important}",
  ]);
  add("swiss", [
    "&{--r:0px!important}",
    all(CARD) + "{border:0!important;border-top:3px solid var(--text)!important;border-radius:0!important;box-shadow:none!important}" + all(PLAIN) + "{background:transparent!important}",
    all(BTN) + "{border-radius:0!important;box-shadow:none!important;font-weight:700!important}",
    all(FIELD) + "{border-radius:0!important;box-shadow:none!important}",
    all(HEAD) + "{letter-spacing:-.04em;font-weight:800;line-height:.98}",
    all(CHIP) + "{border-radius:0!important;font-weight:800}",
  ]);
  add("linear", [
    "& body{background-image:radial-gradient(60% 38% at 50% 0%,color-mix(in srgb," + C1 + " 16%,transparent),transparent 70%)!important;background-repeat:no-repeat!important}",
    all(CARD) + "{border:1px solid color-mix(in srgb,var(--text) 11%,transparent)!important;border-top-color:color-mix(in srgb,var(--text) 22%,transparent)!important;border-radius:12px!important;box-shadow:0 24px 44px -26px rgb(0 0 0/.6)!important}",
    all(BTN) + "{border-radius:8px!important;border:1px solid color-mix(in srgb,var(--text) 16%,transparent)!important;box-shadow:inset 0 1px 0 rgb(255 255 255/.08)!important;font-weight:600!important}",
    all(FIELD) + "{border:1px solid color-mix(in srgb,var(--text) 14%,transparent)!important;border-radius:8px!important;box-shadow:none!important}",
    all(HEAD) + "{letter-spacing:-.035em}",
    all(CHIP) + "{border:1px solid color-mix(in srgb,var(--text) 16%,transparent)!important;border-radius:999px!important}",
    all(NAV) + "{border-bottom:1px solid color-mix(in srgb,var(--text) 10%,transparent)!important;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}",
  ]);
  add("editorial", [
    "&{--r:0px!important}",
    all(CARD) + "{border:0!important;border-top:1px solid var(--text)!important;border-radius:0!important;box-shadow:none!important}" + all(PLAIN) + "{background:transparent!important}",
    all(BTN) + "{border-radius:0!important;box-shadow:none!important;letter-spacing:.04em}",
    "& .btn:not(.pri){background:transparent!important;border:0!important;border-bottom:1.5px solid currentColor!important}",
    all(HEAD) + "{letter-spacing:-.02em;font-weight:600}",
    all(CHIP) + "{background:none!important;color:var(--text)!important;border:0!important;box-shadow:none!important;padding-inline:0!important;text-transform:uppercase;letter-spacing:.2em;font-size:11px!important}",
    all(NAV) + "{border-bottom:1px solid var(--text)!important;box-shadow:none!important}",
  ]);
  // Skins that box every value, step, person and question: the text inside keeps a margin from the edge.
  var boxed = ["nbsoft", "raw", "clay", "skeuo", "retro", "memphis", "glass", "modular", "flat", "linear"].map(function (k) { return ":root[data-skin=" + k + "]"; }).join(","), gap = "clamp(16px,2vw,22px)";
  css.push(":where(" + boxed + ") :is(.value,.step,.person){padding:" + gap + "}:where(" + boxed + ") .qa-i{padding-inline:" + gap + "}:where(" + boxed + ") .qa-list{display:grid;gap:14px;border-top:0}");

  var st = document.createElement("style"); st.id = "site-skins"; st.textContent = css.join("\n");
  (document.head || document.documentElement).appendChild(st);

  // Neumorphism and Spatial UI are drawn by assets/looks.js: brought in when the page doesn't load it itself.
  function looks() {
    var k = H.dataset.skin;
    if ((k === "neu" || k === "spatial") && !window.SiteLooks && !document.getElementById("looks-js")) { var s = document.createElement("script"); s.id = "looks-js"; s.src = "assets/looks.js"; document.head.appendChild(s); }
  }
  looks();
  try { new MutationObserver(looks).observe(H, { attributes: true, attributeFilter: ["data-skin"] }); } catch (e) {}

  window.SiteSkins = {
    list: [["nbsoft", "Neubrutalism (Soft)"], ["raw", "Raw Brutalism"], ["clay", "Claymorphism"], ["skeuo", "Skeuomorphism"], ["neu", "Neumorphism (Soft UI)"], ["spatial", "Spatial UI"], ["retro", "Retro / Y2K"],
      ["memphis", "Memphis Design"], ["glass", "Glassmorphism"], ["modular", "Bento Grid (Modular UI)"], ["flat", "Flat / Material Design"], ["swiss", "Swiss / International Typographic"], ["linear", "Dark Tech / Linear"], ["editorial", "Editorial / Magazine"]],
  };
})();
