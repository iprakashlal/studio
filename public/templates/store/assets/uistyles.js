/* UI styles (content.theme.look → html[data-look]): twenty whole-page layouts and experiences, next to Neumorphism and
   Spatial UI (assets/looks.js). Each one changes how the page is built, not only its colours:
     hero      Hero-Centric          a full-screen hero with one giant message; the rest stays quiet and compact
     bento     Bento Grid            sections become bento boxes: mixed-size tiles in a tight grid
     split     Split-Screen          a two-halves hero and sticky left titles beside scrolling content
     broken    Asymmetrical / Broken Grid   offset columns, overlapping pictures, staggered cards
     column    Single-Column / Editorial    one reading column, big type, rules instead of boxes
     fpat      F-Pattern             strong left titles; content read across in rows, like a scanned page
     zpat      Z-Pattern             alternating left/right rows, the eye zig-zags down the page
     cards     Card-Based Grid       every section's items in even raised cards
     masonry   Masonry Grid          staggered columns of different heights
     sidebar   Sidebar + Workspace   a fixed side panel with the menu; the page as a workspace beside it
     immersive Full-Bleed / Immersive Canvas + Minimalism   edge-to-edge pictures, little chrome, lots of air
     swiss     Swiss / International Typographic Style   a visible grid, flush-left type, big numbers, one accent
     brutal    Neubrutalism          thick black outlines, hard offset shadows, flat bright fills
     glass     Glassmorphism         frosted panels over a vivid colour field
     clay      Claymorphism          puffy, rounded, pastel shapes with soft inner light
     cyber     Dark Mode / Cyber-Tech   neon on black, a grid floor, monospace details and glow
     kinetic   Kinetic Typography    huge words that move: the headline arrives word by word, a running word band
     scrolly   Scrollytelling        the hero holds still and fades as the story scrolls on; a progress line
     retro     Retro / Y2K / Pixel UI   window frames with title bars, pixel type, chunky bevels
     organic   Organic / Editorial Serif   warm paper, soft blobs, serif type and curved section edges
   Business pages first (public/templates/business): the other templates add their own rules below.
   Source of truth: src/fx/uistyles.js (synced to every template as assets/uistyles.js). */
(function () {
  "use strict";
  if (typeof document === "undefined" || window.SiteUiStyles) return;
  // The styles that only restyle are also worn as a skin over another page style (content.theme.skin → data-skin: Theme &
  // layout → Theme style). As a page style they give way to a skin, so two visual languages never mix.
  var VISUAL = ["brutal", "glass", "clay", "cyber", "retro", "organic", "swiss", "kinetic"];
  var L = function (k) { return VISUAL.indexOf(k) < 0 ? ":root[data-look=" + k + "]" : ":root:is([data-look=" + k + "]:is([data-skin=''],:not([data-skin])),[data-skin=" + k + "])"; };
  var css = [];
  var add = function (k, rules) { var r = L(k); rules.forEach(function (x) { css.push(x.replace(/&/g, r)); }); };
  var sec = "main>section";

  /* ---------------- Business ---------------- */
  // Hero-Centric: the hero fills the first screen, its words centred and huge; the sections after it are compact.
  add("hero", [
    "& .hero{min-height:calc(100svh - 74px);display:grid;align-items:center;padding-block:clamp(40px,6vw,80px)}",
    "& .hero-in{grid-template-columns:1fr!important;text-align:center;justify-items:center}",
    "& .hero .h1{font-size:clamp(46px,9vw,128px);line-height:.95;letter-spacing:-.045em;max-width:14ch}",
    "& .hero-lede{margin-inline:auto;font-size:clamp(17px,1.7vw,22px)}",
    "& .hero .cta-row{justify-content:center}& .hero .badges{justify-content:center}",
    "& .hero-media:not(.none){width:min(980px,100%);margin-top:clamp(24px,4vw,48px)}& .hero-media img{aspect-ratio:21/9;object-fit:cover;border-radius:calc(var(--r) + 8px)}",
    "& .hero::after{content:'';position:absolute;left:50%;bottom:22px;width:2px;height:44px;background:linear-gradient(var(--c1),transparent);animation:uiDrip 2.2s ease-in-out infinite}",
    "& .hero{position:relative}",
    "& " + sec + ":not(.hero){padding-block:clamp(48px,6vw,84px)}",
    "@keyframes uiDrip{0%,100%{opacity:.2;transform:translate(-50%,-6px)}50%{opacity:1;transform:translate(-50%,6px)}}",
  ]);
  // Bento Grid: tiles of different sizes in one tight grid.
  add("bento", [
    "& :is(.svc-grid,.cases,.quotes,.plans,.people,.steps,.values,.pgrid){grid-template-columns:repeat(6,minmax(0,1fr))!important;gap:14px!important}",
    "& :is(.svc-grid,.cases,.quotes,.plans,.people,.steps,.values,.pgrid)>*{grid-column:span 2;margin:0}",
    // the first tile is the feature (4 wide, 2 tall) with two tiles stacked beside it; the rest run three to a row and the last row is always filled
    "& :is(.svc-grid,.cases,.quotes,.pgrid)>:first-child:not(:only-child){grid-column:span 4;grid-row:span 2;display:flex;flex-direction:column;justify-content:flex-end}",
    "& :is(.svc-grid,.cases,.quotes,.pgrid)>:first-child:nth-last-child(2)~*{grid-row:span 2}",
    "& :is(.svc-grid,.cases,.quotes,.plans,.people,.steps,.values,.pgrid)>:only-child{grid-column:span 6}",
    "& :is(.svc-grid,.cases,.quotes,.pgrid)>:nth-child(3n+4):last-child{grid-column:span 6}",
    "& :is(.svc-grid,.cases,.quotes,.pgrid)>:nth-child(3n+4):nth-last-child(2),& :is(.svc-grid,.cases,.quotes,.pgrid)>:nth-child(3n+5):last-child{grid-column:span 3}",
    "& :is(.plans,.people,.steps,.values)>:nth-child(3n+1):last-child{grid-column:span 6}& :is(.plans,.people,.steps,.values)>:nth-child(3n+1):nth-last-child(2),& :is(.plans,.people,.steps,.values)>:nth-child(3n+2):last-child{grid-column:span 3}",
    "& .card{border-radius:calc(var(--r) + 10px);border:0;background:color-mix(in srgb,var(--surface) 92%,var(--c1));box-shadow:inset 0 0 0 1px var(--line)}",
    "& :is(.svc-grid,.cases,.quotes)>:first-child:not(:only-child){background:var(--deep);color:var(--on-deep);--text:var(--on-deep);--soft:color-mix(in srgb,var(--on-deep) 74%,transparent);--line:color-mix(in srgb,var(--on-deep) 22%,transparent);box-shadow:none}",
    "& :is(.svc-grid,.cases,.quotes)>:first-child:not(:only-child) a{color:inherit}& :is(.svc-grid,.cases,.quotes)>:first-child:not(:only-child) .btn.sec{color:var(--on-deep);border-color:color-mix(in srgb,var(--on-deep) 40%,transparent);background:transparent}& :is(.svc-grid,.cases,.quotes)>:first-child:not(:only-child) .h3{font-size:clamp(22px,2.2vw,32px)}",
    "& .stat-row{border:0;gap:14px}& .stat{background:var(--surface);border-radius:calc(var(--r) + 10px);border:0!important;box-shadow:inset 0 0 0 1px var(--line);padding:22px}",
    "& .hero-in{background:var(--surface);border-radius:calc(var(--r) + 14px);padding:clamp(22px,4vw,48px);box-shadow:inset 0 0 0 1px var(--line)}",
    "@media(max-width:860px){& :is(.svc-grid,.cases,.quotes,.people,.steps,.values,.pgrid,.plans){grid-template-columns:1fr 1fr!important}& :is(.svc-grid,.cases,.quotes,.people,.steps,.values,.pgrid,.plans)>*{grid-column:span 1!important;grid-row:auto!important}& :is(.svc-grid,.cases,.quotes,.pgrid)>:first-child{grid-column:1/-1!important}}",
    "@media(max-width:560px){& :is(.svc-grid,.cases,.quotes,.people,.steps,.values,.pgrid,.plans){grid-template-columns:1fr!important}}",
  ]);
  // Split-Screen: the hero is two full-height halves; section titles stick on the left while their content scrolls.
  add("split", [
    "& .hero{padding:0;overflow:hidden}& .hero>.wrap{width:auto;max-width:none;margin:0;padding:0}",
    "& .hero-in{grid-template-columns:1fr 1fr!important;gap:0;min-height:calc(100svh - 74px);align-items:stretch}",
    "& .hero-text{display:flex;flex-direction:column;justify-content:center;padding:clamp(28px,6vw,96px)}",
    "& .hero-media:not(.none){height:100%;margin:0;border-radius:0}& .hero-media img{height:100%;width:100%;object-fit:cover;border-radius:0;aspect-ratio:auto}",
    "& .hero-media.none{background:linear-gradient(135deg,var(--c1),var(--c2));min-height:320px}",
    "& " + sec + ">.wrap:has(>.sh){display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.6fr);gap:clamp(28px,5vw,72px);align-items:start}",
    "& " + sec + ">.wrap>.sh{position:sticky;top:96px;margin:0;text-align:left!important}",
    "& " + sec + ">.wrap:has(>.sh)>:not(.sh){grid-column:2}",
    "& .svc-grid,& .cases,& .quotes,& .people{grid-template-columns:repeat(auto-fill,minmax(240px,1fr))}",
    "@media(max-width:860px){& .hero-in{grid-template-columns:1fr!important;min-height:0}& .hero-media:not(.none){height:auto}& .hero-media img{aspect-ratio:4/3}& " + sec + ">.wrap:has(>.sh){grid-template-columns:1fr}& " + sec + ">.wrap>.sh{position:static}& " + sec + ">.wrap:has(>.sh)>:not(.sh){grid-column:1}}",
  ]);
  // Asymmetrical / Broken Grid: things are offset, overlap and break out of their column.
  add("broken", [
    "& .hero-in{grid-template-columns:minmax(0,1.25fr) minmax(0,.75fr)!important}",
    "& .hero-media:not(.none){translate:clamp(0px,3vw,48px) clamp(16px,4vw,56px);rotate:-2deg}& .hero-media img{box-shadow:-24px 24px 0 var(--c3)}",
    "& .hero .h1{margin-right:-12%;position:relative;z-index:2}& main{overflow-x:clip}",
    "& .sh{margin-left:clamp(0px,8vw,140px)}",
    "& :is(.svc-grid,.cases,.quotes,.people,.pgrid)>*:nth-child(3n+2){translate:0 clamp(18px,4vw,56px)}",
    "& :is(.svc-grid,.cases,.quotes,.people,.pgrid)>*:nth-child(3n){translate:0 calc(-1*clamp(10px,2vw,28px));rotate:.6deg}",
    "& :is(.svc-grid,.cases,.quotes,.pgrid){padding-bottom:clamp(20px,4vw,60px);row-gap:clamp(48px,7vw,100px)!important}",
    "& .about-img{rotate:2deg;translate:clamp(0px,3vw,40px) 0}& .about-img img{box-shadow:20px 20px 0 var(--c1)}",
    "& .card{border-radius:0}& .cta-box{transform:skewY(-1.5deg)}& .cta-box>*{transform:skewY(1.5deg)}",
    "@media(max-width:860px){& .hero-in{grid-template-columns:1fr!important}& .hero .h1{margin-right:0}& .hero-media:not(.none){translate:none;rotate:-1.5deg}& .sh{margin-left:0}& :is(.svc-grid,.cases,.quotes,.people,.pgrid)>*{translate:none!important;rotate:none!important}& .about-img{translate:none}}",
  ]);
  // Single-Column / Editorial: one reading column, big type, rules instead of boxes.
  add("column", [
    "& main>section>.wrap{width:min(760px,100% - 2*var(--gut))}",
    "& .hero-in{grid-template-columns:1fr!important}& .hero .h1{font-size:clamp(40px,6.4vw,84px)}",
    "& .hero-media:not(.none){margin-top:28px}& .hero-media img{aspect-ratio:16/9;object-fit:cover;border-radius:0}",
    "& :is(.svc-grid,.cases,.quotes,.plans,.steps,.values,.pgrid,.about-grid,.contact-grid,.faq-grid){grid-template-columns:1fr!important;gap:0!important}& .people{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))!important;gap:20px!important}",
    "& .card{background:transparent;border:0;border-top:1px solid var(--line);border-radius:0;box-shadow:none;padding:28px 0}",
    "& .sh{max-width:none;border-bottom:3px double var(--text);padding-bottom:18px}",
    "& .h2{font-size:clamp(30px,4vw,52px)}& p,& .prose{font-size:18px}",
    "& .case-media img,& .about-img img{border-radius:0}",
    "& .band:not(.has-sbg){background:transparent!important}& .stat-row{border-block:3px double var(--text)}",
  ]);
  // F-Pattern: strong left titles; items read across in full-width rows.
  add("fpat", [
    "& .hero-in{grid-template-columns:minmax(0,1.4fr) minmax(0,.6fr)!important;text-align:left!important;justify-items:start!important}",
    "& .sh{max-width:none;display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 24px;border-bottom:2px solid var(--text);padding-bottom:14px}",
    "& .sh .lede{margin:0;flex:1 1 320px}",
    "& :is(.svc-grid,.cases,.quotes,.steps){grid-template-columns:1fr!important;gap:0!important}",
    "& :is(.svc-grid,.steps)>*{display:grid;grid-template-columns:minmax(160px,.35fr) 1fr;gap:6px 32px;align-items:start;background:transparent;border:0;border-bottom:1px solid var(--line);border-radius:0;padding:22px 0;box-shadow:none}",
    "& :is(.svc-grid,.steps)>*>:not(.h3):not(.svc-ic):not(.sn){grid-column:2}& .svc .svc-ic{display:none}",
    "& .cases>.case{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:24px;align-items:center;margin-bottom:20px}",
    "& .quotes>*{border-radius:0;border:0;border-left:4px solid var(--c1);margin-bottom:14px}",
    "@media(max-width:760px){& .hero-in{grid-template-columns:1fr!important}& :is(.svc-grid,.steps)>*{grid-template-columns:1fr}& :is(.svc-grid,.steps)>*>:not(.h3):not(.svc-ic):not(.sn){grid-column:1}& .cases>.case{grid-template-columns:1fr}}",
  ]);
  // Z-Pattern: rows that alternate left and right.
  add("zpat", [
    "& :is(.svc-grid,.cases,.steps){grid-template-columns:1fr!important;gap:clamp(18px,3vw,36px)!important}",
    "& :is(.svc-grid,.steps)>*{width:min(640px,100%)}& :is(.svc-grid,.steps)>*:nth-child(even){justify-self:end;text-align:right}",
    "& :is(.svc-grid,.steps)>*:nth-child(even) :is(.ticks,.sell-acts){justify-items:end;justify-content:flex-end}& :is(.svc-grid,.steps)>*:nth-child(even) :is(.svc-ic,.sn){margin-left:auto}",
    "& .cases>.case{display:grid;grid-template-columns:1fr 1fr;gap:clamp(18px,4vw,48px);align-items:center;padding:0;overflow:hidden}",
    "& .cases>.case:nth-child(even) .case-media{order:2}& .case-body{padding:clamp(20px,3vw,36px)}& .case-media img{height:100%;object-fit:cover}",
    "& .hero-in{grid-template-columns:1fr 1fr!important}& .hero-text{align-self:start}& .hero-media:not(.none){align-self:end;margin-top:clamp(40px,8vw,120px)}",
    "& .about-grid{grid-template-columns:1fr 1fr}& .about-grid>:first-child{order:2}",
    "@media(max-width:760px){& :is(.svc-grid,.steps)>*:nth-child(even){justify-self:stretch;text-align:left}& :is(.svc-grid,.steps)>*:nth-child(even) :is(.svc-ic,.sn){margin-left:0}& .cases>.case{grid-template-columns:1fr}& .cases>.case:nth-child(even) .case-media{order:0}& .hero-in,& .about-grid{grid-template-columns:1fr!important}& .about-grid>:first-child{order:0}& .hero-media:not(.none){margin-top:0}}",
  ]);
  // Card-Based Grid: even raised cards everywhere, including the section intros.
  add("cards", [
    "& .svc-grid,& .cases,& .quotes,& .people,& .steps,& .values,& .pgrid{grid-template-columns:repeat(auto-fill,minmax(260px,1fr))!important;gap:20px!important}",
    "& .card,& .person,& .step,& .stat,& .value{background:var(--surface);border:1px solid var(--line);border-radius:calc(var(--r) + 6px);box-shadow:0 1px 2px rgba(16,24,40,.06),0 18px 36px -22px rgba(16,24,40,.35);transition:transform .25s,box-shadow .25s}",
    "& .person,& .step,& .stat,& .value{padding:20px}& .stat-row{border:0;gap:16px}& .stat+.stat{border-left:0!important}",
    "& .card:hover,& .person:hover,& .step:hover{transform:translateY(-4px);box-shadow:0 2px 4px rgba(16,24,40,.06),0 28px 48px -24px rgba(16,24,40,.45)}",
    "& .sh{background:var(--surface);border:1px solid var(--line);border-radius:calc(var(--r) + 6px);padding:clamp(20px,3vw,32px);max-width:none}",
    "& .hero-in{background:var(--surface);border:1px solid var(--line);border-radius:calc(var(--r) + 10px);padding:clamp(20px,4vw,52px);box-shadow:0 30px 60px -36px rgba(16,24,40,.4)}",
  ]);
  // Masonry Grid: columns of different heights.
  add("masonry", [
    "& :is(.svc-grid,.cases,.quotes,.people,.pgrid){display:block!important;columns:3 280px;column-gap:20px}",
    "& :is(.svc-grid,.cases,.quotes,.people,.pgrid)>*{break-inside:avoid;margin-bottom:20px;display:block;width:100%}",
    "& :is(.cases,.pgrid)>*:nth-child(3n+1) img{aspect-ratio:3/4!important;object-fit:cover}& :is(.cases,.pgrid)>*:nth-child(3n+2) img{aspect-ratio:1!important;object-fit:cover}",
    "& :is(.svc-grid)>*:nth-child(4n+1){padding-block:44px}& .quotes>*:nth-child(odd){font-size:1.08em}",
    "& .card{border-radius:calc(var(--r) + 4px)}",
  ]);
  // Sidebar + Workspace: the menu becomes a fixed side panel; the page is a workspace beside it.
  add("sidebar", [
    "@media(min-width:981px){& body{padding-left:260px}",
    "& header.nav{position:fixed!important;left:0;top:0;bottom:0;width:260px;height:100svh;background:var(--deep)!important;color:var(--on-deep);border:0!important;box-shadow:none!important;transform:none!important;z-index:60}",
    "& header.nav .nav-in{flex-direction:column;align-items:stretch;justify-content:flex-start;height:100%;width:auto;margin:0;padding:28px 22px;gap:28px;min-height:0;background:none!important;border:0!important;box-shadow:none!important;border-radius:0!important}",
    "& header.nav .links{display:flex!important;flex-direction:column;gap:2px;margin:0!important}",
    "& header.nav .links a{color:color-mix(in srgb,var(--on-deep) 72%,transparent)!important;padding:10px 12px;border-radius:10px}& header.nav .links a:hover,& header.nav .links a[aria-current]{background:color-mix(in srgb,var(--on-deep) 10%,transparent);color:var(--on-deep)!important}",
    "& header.nav .links a::after{display:none}& header.nav .brand{color:var(--on-deep)}",
    "& header.nav .nav-cta{display:flex!important;margin-top:auto;width:100%}& header.nav .nav-cart{color:var(--on-deep);border-color:color-mix(in srgb,var(--on-deep) 30%,transparent);margin:0}& header.nav .burger{display:none!important}",
    "& main>section,& .foot{margin-inline:clamp(10px,1.6vw,24px)}& main>section.band{border-radius:calc(var(--r) + 10px)}",
    "& .hero{margin-top:clamp(10px,1.6vw,24px);background:var(--surface);border-radius:calc(var(--r) + 12px);border:1px solid var(--line)}}",
  ]);
  // Full-Bleed / Immersive Canvas + Minimalism: pictures run edge to edge, the rest is calm and spare.
  add("immersive", [
    "& .hero{padding:0;position:relative;min-height:100svh;display:grid;align-items:end;overflow:hidden}",
    "& .hero>.wrap{position:static;padding-block:clamp(40px,8vw,120px)}& .hero-text{position:relative;z-index:2}",
    "& .hero-in{grid-template-columns:minmax(0,760px)!important}",
    "& .hero-media:not(.none){position:absolute!important;inset:0;margin:0!important;z-index:0;width:auto!important;height:auto!important;aspect-ratio:auto!important;max-width:none!important;border-radius:0!important;translate:none;rotate:none}& .hero-media:not(.none) :is(img,video){position:absolute;inset:0;width:100%!important;height:100%!important;max-height:none!important;object-fit:cover;border-radius:0!important;aspect-ratio:auto!important}",
    "& .hero.has-img .hero-text{color:#fff;--text:#fff;--soft:rgb(255 255 255 / .82);text-shadow:0 2px 24px rgb(0 0 0 / .35)}",
    "& .hero.has-img::after{content:'';position:absolute;inset:0;z-index:1;background:linear-gradient(180deg,rgb(0 0 0 / .12),rgb(0 0 0 / .35) 40%,rgb(0 0 0 / .72))}",
    "& .hero.has-img .btn.sec{color:#fff;border-color:rgb(255 255 255 / .6);background:transparent}& .hero.has-img .btn.pri{background:#fff;color:#111;border-color:#fff}& .hero.has-img .hero-text :is(.eyebrow,.badges,.bi){color:#fff}",
    "& .card{border:0;background:transparent;box-shadow:none;padding-inline:0}& .band:not(.has-sbg){background:transparent!important}",
    "& " + sec + ":not(.hero){padding-block:clamp(72px,11vw,160px)}",
    "& .cases>.case .case-media,& .about-img{margin-inline:calc(-1*var(--gut))}& .case-media img,& .about-img img{border-radius:0!important}",
    "& header.nav:not(.solid){background:transparent!important;box-shadow:none!important}",
  ]);
  // Swiss / International Typographic Style: a visible column grid, flush-left type, huge numbers, one red accent.
  add("swiss", [
    "& body{background-image:repeating-linear-gradient(90deg,color-mix(in srgb,var(--text) 6%,transparent) 0 1px,transparent 1px calc((min(var(--w),100vw - 2*var(--gut)))/12));background-position:center top;background-attachment:fixed}",
    "& .h1,& .h2{font-weight:800;letter-spacing:-.04em;text-transform:none}& .h1{font-size:clamp(44px,8vw,120px);line-height:.92}",
    "& .hero-in{grid-template-columns:minmax(0,2fr) minmax(0,1fr)!important;align-items:end}",
    "& .eyebrow{color:var(--text);font-weight:700;letter-spacing:.02em;text-transform:none;font-size:14px}& .eyebrow::before{content:'';width:12px;height:12px;background:var(--c1)}",
    "& .sh{max-width:none;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:12px 32px;border-top:4px solid var(--text);padding-top:18px}",
    "& .sh .eyebrow{grid-row:span 2}& .sh .lede{margin:0}",
    "& .card,& .btn{border-radius:0!important}& .card{border:0;border-top:2px solid var(--text);background:transparent;box-shadow:none;padding:20px 0 0}",
    "& .stat dd{font-size:clamp(48px,6vw,96px)!important;letter-spacing:-.05em;line-height:1}",
    "& .btn.pri{background:var(--c1);color:var(--on-c1)}& .svc-ic{display:none}",
    "@media(max-width:760px){& .hero-in,& .sh{grid-template-columns:1fr!important}& body{background-image:none}}",
  ]);
  // Neubrutalism: thick black outlines, hard offset shadows, flat bright fills.
  add("brutal", [
    "& .card,& .btn,& .hero-media img,& .about-img img,& .case-media img,& .person .pp,& .stat,& .step,& .value,& .fld input,& .fld textarea,& .fld select,& .nav-cart,& .qa-i{border:3px solid #111!important;box-shadow:6px 6px 0 #111!important;border-radius:min(var(--r),8px)!important}",
    "& .btn{transition:transform .12s,box-shadow .12s}& .btn:hover{transform:translate(-2px,-2px)!important;box-shadow:8px 8px 0 #111!important}& .btn:active{transform:translate(4px,4px)!important;box-shadow:2px 2px 0 #111!important}",
    "& .btn.pri{background:var(--c3);color:var(--on-c3,#111)}& .btn.sec{background:#fff;color:#111}",
    "& .card{background:var(--surface)}& :is(.svc-grid,.cases,.quotes,.plans)>*:nth-child(3n+1){background:color-mix(in srgb,var(--c1) 22%,#fff)}& :is(.svc-grid,.cases,.quotes,.plans)>*:nth-child(3n+2){background:color-mix(in srgb,var(--c2) 22%,#fff)}& :is(.svc-grid,.cases,.quotes,.plans)>*:nth-child(3n){background:color-mix(in srgb,var(--c3) 26%,#fff)}",
    "& :is(.svc-grid,.cases,.quotes,.plans)>*{color:#111;--text:#111;--soft:#333}",
    "& header.nav .nav-in{border-bottom:3px solid #111}& .h1,& .h2{text-transform:uppercase;letter-spacing:-.02em}",
    "& .eyebrow{background:var(--c3);color:var(--on-c3,#111);border:2px solid #111;padding:6px 10px;box-shadow:3px 3px 0 #111}",
    "& .stat-row{border:0;gap:16px}& .stat{padding:18px;background:#fff;color:#111}& .cta-box{border:3px solid #111;box-shadow:10px 10px 0 #111;border-radius:0}",
    "& .band:not(.has-sbg){background:color-mix(in srgb,var(--c1) 10%,var(--bg))!important}",
  ]);
  // Glassmorphism: frosted panels over a vivid colour field.
  add("glass", [
    "& body{background:radial-gradient(60% 50% at 12% 8%,color-mix(in srgb,var(--c1) 55%,transparent),transparent 70%),radial-gradient(50% 50% at 90% 30%,color-mix(in srgb,var(--c2) 50%,transparent),transparent 70%),radial-gradient(60% 60% at 40% 100%,color-mix(in srgb,var(--c3) 45%,transparent),transparent 70%),var(--bg);background-attachment:fixed}",
    "& .band:not(.has-sbg){background:transparent!important}",
    "& .card,& .hero-in,& .stat,& .step,& .person,& .value,& .cta-box,& .qa-i,& header.nav .nav-in{background:color-mix(in srgb,var(--surface) 22%,transparent)!important;-webkit-backdrop-filter:blur(22px) saturate(1.6);backdrop-filter:blur(22px) saturate(1.6);border:1px solid rgb(255 255 255 / .35)!important;box-shadow:inset 0 1px 0 rgb(255 255 255 / .4),0 24px 48px -28px rgb(0 0 0 / .45)!important}",
    "& .hero-in{border-radius:calc(var(--r) + 16px);padding:clamp(22px,4vw,56px)}& .card,& .stat,& .step,& .person,& .value{border-radius:calc(var(--r) + 10px)}",
    "& header.nav{background:transparent!important;box-shadow:none!important}& header.nav .nav-in{border-radius:999px;margin-top:12px;padding-inline:18px}",
    "& .stat-row{border:0;gap:14px}& .stat{padding:20px}& .btn.sec{background:rgb(255 255 255 / .16);border-color:rgb(255 255 255 / .45)}",
    "& .foot{background:color-mix(in srgb,var(--deep) 70%,transparent);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px)}",
  ]);
  // Claymorphism: puffy rounded shapes with soft inner light and a lifted shadow.
  add("clay", [
    "& .card,& .stat,& .step,& .person,& .value,& .hero-in,& .cta-box,& .qa-i,& .btn{border:0!important;border-radius:clamp(24px,3vw,36px)!important;box-shadow:inset 6px 6px 14px rgb(255 255 255 / .55),inset -8px -8px 16px color-mix(in srgb,var(--c1) 16%,transparent),0 22px 40px -18px color-mix(in srgb,var(--c1) 45%,transparent)!important}",
    "& .btn{border-radius:999px!important}& .btn.pri{background:var(--c1);color:var(--on-c1,#fff)!important}",
    "& :is(.svc-grid,.cases,.quotes,.plans,.people)>*:nth-child(4n+1){background:color-mix(in srgb,var(--c1) 14%,#fff)}& :is(.svc-grid,.cases,.quotes,.plans,.people)>*:nth-child(4n+2){background:color-mix(in srgb,var(--c2) 16%,#fff)}& :is(.svc-grid,.cases,.quotes,.plans,.people)>*:nth-child(4n+3){background:color-mix(in srgb,var(--c3) 18%,#fff)}& :is(.svc-grid,.cases,.quotes,.plans,.people)>*:nth-child(4n){background:#fff}",
    "& :is(.svc-grid,.cases,.quotes,.plans,.people)>*{color:#22263a;--text:#22263a;--soft:#5b6077}",
    "& .hero-in{background:#fff;padding:clamp(22px,4vw,56px)}& .hero-media img,& .about-img img,& .case-media img{border-radius:28px!important}",
    "& .svc-ic{border-radius:18px;box-shadow:inset 3px 3px 6px rgb(255 255 255 / .7),0 10px 18px -10px color-mix(in srgb,var(--c1) 60%,transparent)}",
    "& .stat-row{border:0;gap:16px}& .stat{background:#fff;padding:20px;color:#22263a}& .band:not(.has-sbg){background:transparent!important}",
  ]);
  // Dark Mode / Cyber-Tech: neon on black, a grid floor, monospace details and glow.
  add("cyber", [
    "& body{background:linear-gradient(transparent 0 calc(100% - 1px),color-mix(in srgb,var(--c1) 14%,transparent) 0) 0 0/100% 42px,linear-gradient(90deg,transparent 0 calc(100% - 1px),color-mix(in srgb,var(--c1) 14%,transparent) 0) 0 0/42px 100%,var(--bg);background-attachment:fixed}",
    "& .eyebrow,& .case-meta,& .role,& .stat small,& .sn{font-family:'JetBrains Mono','Space Mono',ui-monospace,monospace!important;letter-spacing:.04em}",
    "& .eyebrow::before{content:'>_';color:var(--c2)}",
    "& .h1,& .h2{text-shadow:0 0 22px color-mix(in srgb,var(--c1) 55%,transparent)}& .h1 em,& .h2 em{color:var(--c2)}",
    "& .card,& .stat,& .step,& .person,& .value,& .cta-box,& .qa-i{background:color-mix(in srgb,var(--surface) 80%,transparent)!important;border:1px solid color-mix(in srgb,var(--c1) 40%,transparent)!important;border-radius:4px!important;box-shadow:0 0 0 1px rgb(0 0 0 / .3),0 0 24px -8px color-mix(in srgb,var(--c1) 55%,transparent)!important;clip-path:polygon(0 0,calc(100% - 14px) 0,100% 14px,100% 100%,14px 100%,0 calc(100% - 14px))}",
    "& .card:hover{box-shadow:0 0 0 1px var(--c1),0 0 36px -6px var(--c1)!important}",
    "& .btn{border-radius:2px!important;font-family:'JetBrains Mono','Space Mono',ui-monospace,monospace;text-transform:uppercase;letter-spacing:.06em;font-size:13.5px}",
    "& .btn.pri{background:var(--c1);color:var(--on-c1);box-shadow:0 0 22px -2px var(--c1)}",
    "& .band:not(.has-sbg){background:transparent!important}& .stat-row{border-color:color-mix(in srgb,var(--c1) 40%,transparent)}",
    "& header.nav{background:color-mix(in srgb,var(--bg) 70%,transparent)!important;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border-bottom:1px solid color-mix(in srgb,var(--c1) 35%,transparent)}",
    "& .hero-media img{border-radius:4px!important;box-shadow:0 0 0 1px var(--c1),0 0 60px -20px var(--c1)}",
  ]);
  // Kinetic Typography: giant words that move; a running band of words under the hero.
  add("kinetic", [
    "& .hero .h1{font-size:clamp(52px,11vw,168px);line-height:.86;letter-spacing:-.05em;text-transform:uppercase}",
    "& .hero-in{grid-template-columns:1fr!important}& .hero-media:not(.none){max-width:760px;justify-self:end}",
    "& .ui-w{display:inline-block;opacity:0;transform:translateY(.6em) rotate(4deg);animation:uiWord .8s cubic-bezier(.2,.8,.2,1) forwards}",
    "& .h2 .ui-w{animation:none;opacity:1;transform:none}& .h2.ui-in .ui-w{opacity:0;animation:uiWord .7s cubic-bezier(.2,.8,.2,1) forwards}",
    "@keyframes uiWord{to{opacity:1;transform:none}}",
    "& .ui-band{overflow:hidden;white-space:nowrap;border-block:2px solid var(--text);padding:14px 0;font:800 clamp(22px,3vw,40px)/1 var(--fd);text-transform:uppercase;letter-spacing:-.02em}",
    "& .ui-band span{display:inline-block;padding-right:2ch;animation:uiRun 26s linear infinite}",
    "& .ui-band em{font-style:normal;color:var(--c1)}",
    "@keyframes uiRun{to{transform:translateX(-50%)}}",
    "& .h2{font-size:clamp(36px,6vw,84px);text-transform:uppercase;line-height:.92}",
    "@media(prefers-reduced-motion:reduce){& .ui-w{animation:none!important;opacity:1!important;transform:none!important}& .ui-band span{animation:none}}",
  ]);
  // Scrollytelling: the hero holds still as a stage and fades away as the story scrolls; a progress line on top.
  add("scrolly", [
    "& .hero{position:sticky;top:0;z-index:0;min-height:100svh;display:grid;align-items:center;opacity:var(--ui-h,1);transform:scale(calc(.94 + .06*var(--ui-h,1)))}",
    "& main>section:not(.hero){position:relative;z-index:1}& main>section:not(.hero):not(.has-sbg){background:var(--bg)}",
    "& main>section:not(.hero)>.wrap{opacity:.25;transform:translateY(40px);transition:opacity .8s,transform .8s}",
    "& main>section.ui-seen:not(.hero)>.wrap{opacity:1;transform:none}",
    "& .ui-prog{position:fixed;left:0;top:0;height:3px;width:calc(var(--ui-p,0)*100%);background:linear-gradient(90deg,var(--c1),var(--c2));z-index:200}",
    "& main>section:not(.hero):first-of-type{border-radius:28px 28px 0 0;box-shadow:0 -30px 60px -30px rgb(0 0 0 / .3)}",
    "@media(prefers-reduced-motion:reduce){& .hero{position:relative;opacity:1;transform:none}& main>section:not(.hero)>.wrap{opacity:1;transform:none}}",
  ]);
  // Retro / Y2K / Pixel UI: window frames with title bars, pixel type, chunky bevels.
  add("retro", [
    "& .eyebrow,& .btn,& .case-meta,& .stat small{font-family:'Silkscreen',ui-monospace,monospace!important;letter-spacing:.02em}",
    "& .card,& .hero-in,& .cta-box,& .stat,& .step,& .person,& .value,& .qa-i{position:relative;border:2px solid #000!important;border-radius:0!important;box-shadow:inset -3px -3px 0 rgb(0 0 0 / .25),inset 3px 3px 0 rgb(255 255 255 / .7),4px 4px 0 #000!important;padding-top:44px!important}",
    "& .card::before,& .hero-in::before,& .cta-box::before,& .stat::before,& .step::before,& .person::before,& .value::before{content:'\\25A0  \\25A0  \\25A0';position:absolute;left:0;right:0;top:0;height:26px;line-height:26px;padding:0 10px;font-size:9px;letter-spacing:2px;color:var(--on-c1,#fff);background:linear-gradient(90deg,var(--c1),var(--c2));border-bottom:2px solid #000}",
    "& .hero-in{background:var(--surface);padding:44px clamp(18px,3vw,40px) clamp(18px,3vw,40px)!important}",
    "& .btn{border:2px solid #000!important;border-radius:0!important;box-shadow:inset -3px -3px 0 rgb(0 0 0 / .3),inset 3px 3px 0 rgb(255 255 255 / .6)!important;font-size:12px}",
    "& .btn.pri{background:var(--c3);color:var(--on-c3,#000)}& .btn:active{box-shadow:inset 3px 3px 0 rgb(0 0 0 / .3)!important}",
    "& .h1,& .h2{text-shadow:3px 3px 0 var(--c3)}",
    "& body{background-image:radial-gradient(color-mix(in srgb,var(--text) 14%,transparent) 1px,transparent 1px);background-size:14px 14px}",
    "& .hero-media img,& .about-img img,& .case-media img{border-radius:0!important;image-rendering:auto;border:2px solid #000}",
    "& .stat-row{border:0;gap:14px}",
  ]);
  // Organic / Editorial Serif: warm paper, soft blobs, serif type, curved section edges.
  add("organic", [
    "& body{background-image:radial-gradient(40% 30% at 92% 6%,color-mix(in srgb,var(--c2) 18%,transparent),transparent 70%),radial-gradient(36% 28% at 4% 40%,color-mix(in srgb,var(--c3) 16%,transparent),transparent 70%)}",
    "& .h1,& .h2{font-weight:500;letter-spacing:-.02em}& .h1 em,& .h2 em{font-style:italic}",
    "& .hero-media img,& .about-img img{border-radius:58% 42% 52% 48% / 46% 54% 46% 54%!important;aspect-ratio:1!important;object-fit:cover}",
    "& .band{border-radius:clamp(40px,8vw,120px) clamp(40px,8vw,120px) 0 0;position:relative}",
    "& .card{border-radius:clamp(22px,3vw,34px);border-color:color-mix(in srgb,var(--line) 70%,transparent)}",
    "& .case-media img{border-radius:clamp(22px,3vw,34px) clamp(22px,3vw,34px) 0 0}",
    "& .btn{border-radius:999px!important}& .eyebrow{font-style:italic;text-transform:none;letter-spacing:.01em;font-size:15px;font-family:var(--fd)}",
    "& .svc-ic{border-radius:50% 40% 55% 45%}& .person .pp{border-radius:50% 44% 56% 46%}",
  ]);

  // (A section given its own background in the editor, .has-sbg, keeps it: no look's band colour goes over it.)
  // Looks that draw each value, step, person and question as a box of its own (an outline, a frosted or puffy panel, a
  // window): the text inside keeps a margin from the edge, and the questions sit apart instead of touching.
  var BOXED = ":is(" + ["brutal", "glass", "clay", "cyber", "retro"].map(L).join(",") + ")", GAP = "clamp(16px,2vw,22px)";
  css.push(BOXED + " :is(.value,.step,.person){padding-inline:" + GAP + ";padding-bottom:" + GAP + "}" + BOXED + " :is(.value,.person){padding-top:" + GAP + "}");
  css.push(BOXED + " .qa-i{padding-inline:" + GAP + "}" + BOXED + " .qa-list{display:grid;gap:14px;border-top:0}");

  var st = document.createElement("style"); st.id = "site-uistyles"; st.textContent = css.join("\n");
  (document.head || document.documentElement).appendChild(st);

  /* ---------------- Behaviour (only for the styles that move) ---------------- */
  var H = document.documentElement, still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Kinetic: the hero headline arrives word by word; section titles do when they come into view; a running word band.
  function words(el, delay) {
    if (!el || el.dataset.uiw) return; el.dataset.uiw = "1";
    var i = 0, walk = function (n) {
      [].slice.call(n.childNodes).forEach(function (c) {
        if (c.nodeType === 3 && c.textContent.trim()) {
          var f = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach(function (w) { if (!w) return; if (/^\s+$/.test(w)) { f.appendChild(document.createTextNode(w)); return; } var s = document.createElement("span"); s.className = "ui-w"; s.style.animationDelay = (delay + i++ * 0.07).toFixed(2) + "s"; s.textContent = w; f.appendChild(s); });
          n.replaceChild(f, c);
        } else if (c.nodeType === 1 && !/^(svg|img|video)$/i.test(c.tagName)) walk(c);
      });
    };
    walk(el);
  }
  function kinetic() {
    var h = document.querySelector(".hero .h1"); if (!h) return;
    words(h, 0.1);
    var hero = document.querySelector("main>.hero, .hero");
    if (hero && !document.querySelector(".ui-band")) {
      var t = String((document.querySelector(".hero .eyebrow") || {}).textContent || document.title || "").trim().replace(/\s+/g, " ");
      var bits = [t].concat([].slice.call(document.querySelectorAll(".svc .h3, .case .h3")).slice(0, 5).map(function (e) { return e.textContent.trim(); })).filter(Boolean);
      if (bits.length) { var b = document.createElement("div"); b.className = "ui-band"; b.setAttribute("aria-hidden", "true"); var line = bits.map(function (x, k) { return k % 2 ? "<em>" + x.replace(/[<>&]/g, "") + "</em>" : x.replace(/[<>&]/g, ""); }).join(" ✦ ") + " ✦ "; b.innerHTML = "<span>" + line + line + "</span>"; hero.insertAdjacentElement("afterend", b); }
    }
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { words(e.target, 0); e.target.classList.add("ui-in"); io.unobserve(e.target); } }); }, { threshold: 0.4 });
      [].slice.call(document.querySelectorAll("main .h2")).forEach(function (x) { io.observe(x); });
    }
  }
  // Scrollytelling: the hero fades as the page scrolls past it; each section comes in when reached; a progress line.
  var sraf = 0;
  function scrolly() {
    if (!document.querySelector(".ui-prog")) { var p = document.createElement("div"); p.className = "ui-prog"; p.setAttribute("aria-hidden", "true"); document.body.appendChild(p); }
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("ui-seen"); io.unobserve(e.target); } }); }, { threshold: 0.12 });
      [].slice.call(document.querySelectorAll("main>section:not(.hero)")).forEach(function (x) { io.observe(x); });
    } else [].slice.call(document.querySelectorAll("main>section")).forEach(function (x) { x.classList.add("ui-seen"); });
    var on = function () { sraf = 0; if (H.dataset.look !== "scrolly") return; var y = scrollY, vh = innerHeight || 1, max = Math.max(1, document.documentElement.scrollHeight - vh); H.style.setProperty("--ui-h", Math.max(0, 1 - y / (vh * 0.9)).toFixed(3)); H.style.setProperty("--ui-p", Math.min(1, y / max).toFixed(4)); };
    addEventListener("scroll", function () { if (!sraf) sraf = requestAnimationFrame(on); }, { passive: true }); on();
  }
  var done = {};
  function run() {
    var has = function (k) { return H.dataset.skin ? H.dataset.skin === k : H.dataset.look === k; };
    if (has("kinetic") && !done.k && !still) { done.k = 1; kinetic(); }
    if (has("scrolly") && !done.s && !still) { done.s = 1; scrolly(); }
  }
  // The page draws itself after this file loads: wait for the main content, and again whenever the style changes.
  var tries = 0; (function wait() { if (document.querySelector("main .h1, main .h2") || tries++ > 60) run(); else setTimeout(wait, 100); })();
  try { new MutationObserver(function () { setTimeout(run, 60); }).observe(H, { attributes: true, attributeFilter: ["data-look", "data-skin"] }); } catch (e) {}

  window.SiteUiStyles = {
    list: [["hero", "Hero-Centric"], ["bento", "Bento Grid"], ["split", "Split-Screen"], ["broken", "Asymmetrical / Broken Grid"], ["column", "Single-Column / Editorial"], ["fpat", "F-Pattern"], ["zpat", "Z-Pattern"], ["cards", "Card-Based Grid"], ["masonry", "Masonry Grid"], ["sidebar", "Sidebar + Workspace"], ["immersive", "Full-Bleed / Immersive + Minimal"], ["swiss", "Swiss / International Typographic"], ["brutal", "Neubrutalism"], ["glass", "Glassmorphism"], ["clay", "Claymorphism"], ["cyber", "Dark Mode / Cyber-Tech"], ["kinetic", "Kinetic Typography"], ["scrolly", "Scrollytelling"], ["retro", "Retro / Y2K / Pixel UI"], ["organic", "Organic / Editorial Serif"]],
  };
})();
