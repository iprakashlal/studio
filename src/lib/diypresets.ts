// DIY Studio → Page look → Theme: whole looks for the DIY Studio page, each a style of its own (not only colours): the page's
// background, the top bar, the chat's messages, the answer box, the choices and the buttons. A theme is a starting point:
// anything set by hand under Page look (a colour, the fonts, the corners, the message shape) is put on over it.
//
// The rules are written under :where(:root[data-diy-t=…]), which adds nothing to how strong a rule is: the owner's own colours
// (written later, as strong or stronger) and the chosen-choice styles always win over a theme's.

export type DiyPreset = {
  id: string; label: string; note: string; mode: "light" | "dark"; accent: string; font: string; head?: string;
  /** For the picker's little preview: the page, the assistant's message, the visitor's message, the answer box. */
  swatch: { bg: string; bot: string; you: string; field: string; ink: string };
  css: string;
};

const T = (id: string) => `:where(:root[data-diy-t=${id}])`;
/** The page itself, the top bar, the chat log, the messages, the answer box, the choices (not the chosen ones) and buttons. */
const parts = (id: string) => {
  const s = T(id), P = `${s} .diy-page.diy-page`;
  // The page's windows (previews, Connect, help and tours) open outside the page itself: they take the theme too, as the
  // messages (their panels), the answer box (their fields), the choices and the buttons do. Only while the page is open,
  // since data-diy-t is set by it.
  const D = `${s} [role=dialog]`, DC = `:is(${D}.card,${D} .card)`;
  return { s, P, H: `${P}>header`, L: `${P} [role=log]`, B: `:is(${P} .diy-bot,${DC})`, Y: `${P} .diy-you`, F: `:is(${P} .diy-field,${D} .input:not(.diy-join>.input))`, C: `:is(${P},${D}) .diy-chip:not([aria-pressed=true]):not([aria-checked=true])`, BP: `${s} :is(.diy-page,[role=dialog]) .btn-pri`, BT: `:is(${P},${D}) .btn:not(.btn-pri):not(.btn-ghost)`, CARD: `${P} .card:not(.diy-chip)` };
};

function light(): string {
  const { P, H, B, Y, F, C } = parts("light");
  return `${P}{background:#f7f8fb;--diy-bg:#f7f8fb}${H}{background:rgb(255 255 255/.86);border-bottom:1px solid #e6e8ef;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
${B}{background:#fff;border:1px solid #e6e8ef;color:#1d2433;box-shadow:0 1px 2px rgb(16 24 40/.06)}${Y}{background:#4f46e5;color:#fff;box-shadow:0 8px 20px -12px rgb(79 70 229/.8)}
${F}{background:#fff;border-color:#dfe3ec;box-shadow:0 12px 32px -18px rgb(16 24 40/.35)}${C}{background:#fff;border-color:#e3e6ee;box-shadow:0 1px 2px rgb(16 24 40/.05)}`;
}
function obsidian(): string {
  const { P, H, B, Y, F, C } = parts("obsidian");
  // Dark glassmorphism: charcoal-slate glass rgba(18,25,33,.55) with a 24px blur over a deep backdrop, 1px specular edges,
  // soft diffused shadows, icy-blue to soft-cyan highlights (#A5D8FF → #E0F2FE), off-white text and cool-grey labels.
  const glass = "background:rgba(18,25,33,.55);border:1px solid rgba(255,255,255,.12);-webkit-backdrop-filter:blur(24px) saturate(1.4);backdrop-filter:blur(24px) saturate(1.4);box-shadow:inset 0 1px 0 rgba(255,255,255,.05),0 24px 60px -28px rgba(0,0,0,.85),0 8px 24px -16px rgba(0,0,0,.6)";
  return `${P}{background:radial-gradient(40% 36% at 16% 14%,rgba(56,120,190,.35),transparent 70%),radial-gradient(34% 30% at 88% 10%,rgba(165,216,255,.16),transparent 70%),radial-gradient(44% 40% at 72% 94%,rgba(34,211,238,.14),transparent 70%) fixed,linear-gradient(180deg,#0b1016,#070a0f) fixed,#070a0f;--diy-bg:#070a0f;color:#F8FAFC}
${H}{background:rgba(12,17,23,.55);border-bottom:1px solid rgba(255,255,255,.1);-webkit-backdrop-filter:blur(24px);backdrop-filter:blur(24px)}
${B}{${glass};color:#F8FAFC}${Y}{background:linear-gradient(135deg,#A5D8FF,#E0F2FE);color:#0B1220;border:0;box-shadow:0 12px 30px -16px rgba(165,216,255,.8)}
${F}{${glass};color:#F8FAFC}${C}{background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.12);color:#F8FAFC;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
${P} :is(.text-ink-400,.text-ink-500,.label){color:#94A3B8}${P} :is(.text-brand-200,.text-brand-300){color:#A5D8FF}`;
}
function moonlit(): string {
  const { P, H, B, Y, F, C } = parts("moonlit");
  // Glass panels over a moonlit scene (pair it with Background → "Midnight valley"): cool silver text, moonlight edges, and
  // the messages and answer box rising into place the first time they appear.
  return `${P}{background:linear-gradient(180deg,#05081a,#0b1430 62%,#03050d) fixed,#05081a;--diy-bg:#05081a}${H}{background:rgb(5 8 22/.55);border-bottom:1px solid rgb(150 175 255/.14);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px)}
${B}{background:rgb(14 20 44/.62);border:1px solid rgb(150 175 255/.18);color:#e6ebff;-webkit-backdrop-filter:blur(14px) saturate(1.2);backdrop-filter:blur(14px) saturate(1.2);box-shadow:0 24px 60px -30px rgb(0 0 0/.9),inset 0 1px 0 rgb(200 215 255/.12);animation:diy-moon-up .7s cubic-bezier(.2,.8,.2,1) both}
${Y}{background:linear-gradient(135deg,#8ea2ff,#5b7cff 55%,#3b5bdb);color:#fff;box-shadow:0 12px 30px -14px rgb(91 124 255/.9);animation:diy-moon-up .6s cubic-bezier(.2,.8,.2,1) both}
${F}{background:rgb(10 15 34/.7);border-color:rgb(150 175 255/.22);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:0 24px 60px -26px rgb(0 0 0/.9)}${C}{background:rgb(14 20 44/.55);border-color:rgb(150 175 255/.2);color:#e6ebff}
@keyframes diy-moon-up{from{opacity:0;transform:translateY(14px) scale(.98);filter:blur(4px)}to{opacity:1;transform:none;filter:none}}
@media (prefers-reduced-motion:reduce){${B},${Y}{animation:none}}`;
}
function dark(): string {
  const { P, H, B, Y, F, C } = parts("dark");
  return `${P}{background:radial-gradient(80% 55% at 50% -8%,#1d2448,#0a0c14 62%) fixed,#0a0c14;--diy-bg:#0a0c14}${H}{background:rgb(10 12 20/.72);border-bottom:1px solid #1f2538;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
${B}{background:#141927;border:1px solid #232a3d;color:#e7eaf3}${Y}{background:linear-gradient(135deg,#7c5cff,#22b8e6);color:#fff;box-shadow:0 10px 28px -14px rgb(124 92 255/.9)}
${F}{background:#111523;border-color:#262d44;box-shadow:0 20px 50px -24px rgb(0 0 0/.8)}${C}{background:#121726;border-color:#252c42}`;
}
function clay(): string {
  const { P, H, B, Y, F, C, BP, BT, CARD } = parts("clay");
  const puff = (c: string) => `box-shadow:12px 14px 26px -8px ${c},inset -6px -8px 14px rgb(122 92 190/.16),inset 6px 8px 14px rgb(255 255 255/.92)`;
  return `${P}{background:linear-gradient(160deg,#f6efff,#eaf3ff 55%,#fff0f6) fixed,#f3ecff;--diy-bg:#f2ecff}${H}{background:rgb(255 255 255/.62);border:0;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:0 10px 26px -18px rgb(122 92 190/.6)}
${B}{background:#fff7fb;border:0;border-radius:28px;color:#3b2a5a;${puff("rgb(122 92 190/.32)")}}
${Y}{background:#a98bfa;border:0;border-radius:28px;color:#fff;box-shadow:12px 14px 26px -8px rgb(124 77 255/.45),inset -6px -8px 14px rgb(76 29 149/.28),inset 6px 8px 14px rgb(255 255 255/.42)}
${F}{background:#fff;border:0;border-radius:34px;${puff("rgb(122 92 190/.3)")}}${C}{background:#fff;border:0;border-radius:26px;${puff("rgb(122 92 190/.26)")};transition:transform .2s}${C}:hover{transform:translateY(-2px) scale(1.01)}
${BP}{border:0;border-radius:999px;box-shadow:0 12px 22px -8px rgb(139 92 246/.6),inset 0 -5px 10px rgb(76 29 149/.25),inset 0 5px 10px rgb(255 255 255/.45)}${BT}{border:0;border-radius:999px;background:#fff;${puff("rgb(122 92 190/.22)")}}${CARD}{border:0;border-radius:28px;${puff("rgb(122 92 190/.2)")}}`;
}
function spatial(): string {
  // The chat's own window only when "Chat in a framed panel" is ticked (Page look), like every other theme.
  const { P, H, L, B, Y, F, C, BP, BT } = parts("spatial");
  const pane = "background:rgb(52 56 70/.4);-webkit-backdrop-filter:blur(40px) saturate(1.6);backdrop-filter:blur(40px) saturate(1.6);border:1px solid rgb(255 255 255/.13)";
  return `${P}{background:radial-gradient(55% 45% at 18% 18%,#45689c,transparent 70%) fixed,radial-gradient(45% 45% at 86% 26%,#7a5288,transparent 70%) fixed,radial-gradient(65% 55% at 58% 100%,#2f7470,transparent 70%) fixed,#1a1f2b;--diy-bg:transparent}
${H}{${pane};border-radius:26px;margin:12px 12px 0;width:auto;box-shadow:0 22px 50px -22px rgb(0 0 0/.7),inset 0 1px 0 rgb(255 255 255/.14)}
${H}>[role=progressbar]{left:26px;right:26px;background:transparent}
${L.replace(T("spatial"), ":where(:root[data-diy-t=spatial][data-diy-frame])")}{${pane};border-radius:36px;margin-top:22px;padding:28px clamp(14px,2.6vw,32px);box-shadow:0 44px 90px -34px rgb(0 0 0/.75),inset 0 1px 0 rgb(255 255 255/.12)}
${B}{background:rgb(255 255 255/.08);border:1px solid rgb(255 255 255/.1);border-radius:24px;color:#f2f4f8}${Y}{background:rgb(10 132 255/.88);border:0;border-radius:24px;color:#fff;box-shadow:0 12px 30px -12px rgb(10 132 255/.75)}
${F}{${pane};border-radius:30px;box-shadow:0 30px 64px -26px rgb(0 0 0/.75),inset 0 1px 0 rgb(255 255 255/.14)}
${C}{background:rgb(255 255 255/.08);border:1px solid rgb(255 255 255/.12);border-radius:22px;-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);transition:transform .25s,background .25s}${C}:hover{background:rgb(255 255 255/.15);transform:translateY(-3px) scale(1.015)}
${BP}{border:0;border-radius:999px;box-shadow:0 10px 26px -10px rgb(10 132 255/.8)}${BT}{border-radius:999px;background:rgb(255 255 255/.1);border-color:rgb(255 255 255/.16)}${P} .input:not(.diy-field *){background:rgb(255 255 255/.08);border-color:rgb(255 255 255/.16)}`;
}
function glass(): string {
  const { P, H, B, Y, F, C, BT, CARD } = parts("glass");
  const frost = (a: number, b = 18) => `background:rgb(255 255 255/${a});-webkit-backdrop-filter:blur(${b}px) saturate(1.4);backdrop-filter:blur(${b}px) saturate(1.4);border:1px solid rgb(255 255 255/.28)`;
  return `${P}{background:radial-gradient(38% 38% at 14% 20%,#ff6ec7,transparent 62%) fixed,radial-gradient(42% 42% at 86% 14%,#6e8bff,transparent 62%) fixed,radial-gradient(48% 48% at 72% 88%,#22d3ee,transparent 62%) fixed,radial-gradient(40% 40% at 18% 86%,#a855f7,transparent 62%) fixed,#1d1036;--diy-bg:transparent}
${H}{${frost(0.08, 20)};border-width:0 0 1px}${B}{${frost(0.14)};color:#fff;border-radius:20px;box-shadow:0 8px 32px rgb(31 38 135/.25)}
${Y}{background:linear-gradient(135deg,rgb(255 110 199/.78),rgb(110 139 255/.78));-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);border:1px solid rgb(255 255 255/.38);color:#fff;border-radius:20px}
${F}{${frost(0.14, 22)};box-shadow:0 18px 50px -20px rgb(31 38 135/.5)}${C}{${frost(0.12, 16)};color:#fff}${C} :is(p,span,small,div){color:rgb(255 255 255/.78)}${C} :is(b,strong){color:#fff}${C}:hover{background:rgb(255 255 255/.22)}${BT}{${frost(0.12, 14)}}${CARD}{${frost(0.1, 20)}}${P} .input:not(.diy-field *){${frost(0.1, 12)};color:#fff}${P} .input::placeholder{color:rgb(255 255 255/.65)}`;
}
function neu(): string {
  const { P, H, B, Y, F, C, BP, BT, CARD } = parts("neu");
  const out = "box-shadow:7px 7px 16px #bec4cf,-7px -7px 16px #ffffff", inn = "box-shadow:inset 5px 5px 11px #bec4cf,inset -5px -5px 11px #ffffff";
  return `${P}{background:#e4e9f0;--diy-bg:#e4e9f0}${H}{background:#e4e9f0;border:0;box-shadow:0 8px 16px -10px #bec4cf}
${B}{background:#e4e9f0;border:0;border-radius:22px;color:#3a4458;${out}}${Y}{background:linear-gradient(145deg,#7c74ff,#5a52e4);border:0;border-radius:22px;color:#fff;${out}}
${F}{background:#e4e9f0;border:0;${inn}}${F} :is(input,textarea){background:transparent}${C}{background:#e4e9f0;border:0;border-radius:20px;${out};transition:box-shadow .2s}${C}:hover{box-shadow:3px 3px 8px #bec4cf,-3px -3px 8px #ffffff}${C}:active{${inn}}
${BP}{border:0;box-shadow:6px 6px 14px #bec4cf,-6px -6px 14px #ffffff}${BT}{background:#e4e9f0;border:0;${out}}${BT}:active{${inn}}${CARD}{background:#e4e9f0;border:0;${out}}`;
}
function notebook(): string {
  const { s, P, H, B, Y, F, C, BP, BT } = parts("notebook");
  return `${P}{background-color:#fdfbf4;background-image:linear-gradient(90deg,transparent 58px,#f1a7a7 58px,#f1a7a7 60px,transparent 60px),repeating-linear-gradient(#fdfbf4 0 31px,#cfdcf0 31px 32px);background-attachment:fixed;--diy-bg:#fdfbf4}
${H}{background:#fdfbf4;border-bottom:2px dashed #c7d5ec}${s} .diy-page :is(h1,h2,h3){color:#1f3f8f}
${B}{background:#fffef9;border:1px solid #e6dfc8;border-radius:3px;color:#2a2f45;box-shadow:2px 3px 0 #e8e1cb;position:relative}${B}::after{content:"";position:absolute;top:-9px;left:22px;width:62px;height:18px;background:rgb(255 226 120/.72);transform:rotate(-3deg);box-shadow:0 1px 1px rgb(0 0 0/.08)}
${Y}{background:#fff39a;border:0;border-radius:2px;color:#3d3200;box-shadow:3px 5px 0 rgb(0 0 0/.08);transform:rotate(-.7deg)}
${F}{background:#fff;border:2px solid #2b59c3;border-radius:6px;box-shadow:4px 4px 0 #2b59c3}${C}{background:#fff;border:1.5px solid #2a2f45;border-radius:6px;box-shadow:3px 3px 0 #2a2f45;transition:transform .15s,box-shadow .15s}${C}:hover{transform:translate(-1px,-1px);box-shadow:4px 4px 0 #2a2f45}
${BP}{border-radius:6px;box-shadow:3px 3px 0 #16306b}${BT}{border-radius:6px;border:1.5px solid #2a2f45;box-shadow:2px 2px 0 #2a2f45;background:#fff}`;
}
function montessori(): string {
  const { s, P, H, B, Y, F, C, BP, BT } = parts("montessori");
  const block = (bg: string, edge: string) => `background:${bg};border:0;box-shadow:0 5px 0 ${edge}`;
  const cols = [["#ffd8cc", "#efa08b"], ["#cfe3ff", "#8fb2e8"], ["#fff0b3", "#e2c458"], ["#d3f2d8", "#8fcd9b"]];
  return `${P}{background-color:#f7efe1;background-image:radial-gradient(rgb(160 120 70/.09) 1.5px,transparent 1.6px);background-size:22px 22px;background-attachment:fixed;--diy-bg:#f7efe1}
${H}{background:#fffaf1;border-bottom:6px solid transparent;border-image:linear-gradient(90deg,#e4572e 0 25%,#2f80ed 25% 50%,#f2c94c 50% 75%,#27ae60 75%) 1}${s} .diy-page :is(h1,h2,h3){color:#3b2f22}
${B}{background:#fffaf1;border:2px solid #e8d8bd;border-radius:18px;color:#3b2f22;box-shadow:0 5px 0 #e8d8bd}${Y}{${block("#2f80ed", "#1d5db5")};border-radius:18px;color:#fff}
${F}{background:#fff;border:3px solid #3b2f22;border-radius:20px;box-shadow:0 6px 0 #3b2f22}
${cols.map(([bg, e], i) => `${C}:nth-child(4n+${i + 1}){${block(bg, e)}}`).join("")}${C}{border-radius:16px;color:#3b2f22;transition:transform .12s,box-shadow .12s}${C}:hover{transform:translateY(-2px)}${C}:active{transform:translateY(4px);box-shadow:0 1px 0 rgb(0 0 0/.15)}
${BP}{border:0;border-radius:16px;box-shadow:0 5px 0 rgb(0 0 0/.28)}${BP}:active{transform:translateY(4px);box-shadow:0 1px 0 rgb(0 0 0/.28)}${BT}{border:2px solid #3b2f22;border-radius:14px;background:#fffaf1;box-shadow:0 4px 0 #3b2f22}`;
}

function flat(): string {
  const { s, P, H, B, Y, F, C, BP, BT, CARD } = parts("flat");
  const cols = ["#1abc9c", "#3498db", "#9b59b6", "#e67e22", "#e74c3c", "#2ecc71"];
  return `${P}{background:#ecf0f1;--diy-bg:#ecf0f1}${H}{background:#2c3e50;border:0}${H} :is(a,span,b,strong,p,div,h1,h2,button){color:#ecf0f1}${s} .diy-page :is(h1,h2,h3){color:#2c3e50}
${B}{background:#fff;border:0;border-radius:8px;color:#2c3e50;box-shadow:none}${Y}{background:#3498db;border:0;border-radius:8px;color:#fff;box-shadow:none}
${F}{background:#fff;border:2px solid #bdc3c7;border-radius:8px;box-shadow:none}${F}:focus-within{border-color:#3498db}
${cols.map((c, i) => `${C}:nth-child(6n+${i + 1}){background:${c}}`).join("")}${C}{border:0;border-radius:8px;box-shadow:none;transition:filter .15s}${C},${C} *{color:#fff}${C}:hover{filter:brightness(1.08)}
${BP}{border:0;border-radius:8px;box-shadow:none}${BT}{border:0;border-radius:8px;background:#bdc3c7;color:#2c3e50;box-shadow:none}${CARD}{border:0;border-radius:8px;box-shadow:none;background:#fff}`;
}
function crayon(): string {
  const { s, P, H, B, Y, F, C, BP, BT } = parts("crayon");
  const wob = "border-radius:255px 18px 225px 18px/18px 225px 18px 255px", wax = "background-image:repeating-linear-gradient(-35deg,rgb(255 255 255/.28) 0 2px,transparent 2px 6px)";
  const cols = ["#ff6b6b", "#4d96ff", "#6bcb77", "#ff9f1c", "#9d4edd"];
  return `${P}{background-color:#fffdf5;background-image:radial-gradient(30% 22% at 8% 12%,rgb(255 107 107/.12),transparent 70%),radial-gradient(26% 20% at 92% 30%,rgb(77 150 255/.12),transparent 70%),radial-gradient(30% 24% at 20% 92%,rgb(107 203 119/.14),transparent 70%);background-attachment:fixed;--diy-bg:#fffdf5}
${H}{background:#fffdf5;border-bottom:4px solid transparent;border-image:repeating-linear-gradient(90deg,#ff6b6b 0 40px,#ffd93d 40px 80px,#6bcb77 80px 120px,#4d96ff 120px 160px) 1}${s} .diy-page :is(h1,h2,h3){color:#3a3a6a}
${B}{background:#fff;border:3px solid #4d96ff;${wob};color:#2d2d4a;box-shadow:3px 4px 0 rgb(77 150 255/.25)}${Y}{background-color:#ffd93d;${wax};border:3px solid #f4a300;${wob};color:#4a3500;box-shadow:3px 4px 0 rgb(244 163 0/.3)}
${F}{background:#fff;border:3px solid #9d4edd;${wob};box-shadow:4px 5px 0 rgb(157 78 221/.25)}
${cols.map((c, i) => `${C}:nth-child(5n+${i + 1}){border-color:${c};box-shadow:3px 4px 0 ${c}55}`).join("")}${C}{background:#fff;border-width:3px;border-style:solid;${wob};color:#2d2d4a;transition:transform .15s}${C}:hover{transform:rotate(-.6deg) scale(1.01)}
${BP}{${wob};border:0;${wax};box-shadow:3px 4px 0 rgb(0 0 0/.18)}${BT}{${wob};border:3px solid #2d2d4a;background:#fff}`;
}
function formal(): string {
  const { s, P, H, B, Y, F, C, BP, BT, CARD } = parts("formal");
  return `${P}{background:#faf8f3;--diy-bg:#faf8f3}${H}{background:#fff;border-bottom:3px double #b08d57}${s} .diy-page :is(h1,h2,h3){color:#1f2a44;letter-spacing:.01em}
${B}{background:#fff;border:1px solid #e3ddd0;border-left:3px solid #b08d57;border-radius:2px;color:#262c3a;box-shadow:0 1px 2px rgb(31 42 68/.05)}${Y}{background:#1f2a44;border:0;border-radius:2px;color:#f6f1e6}
${F}{background:#fff;border:1px solid #c9bfa9;border-radius:2px;box-shadow:none}${F}:focus-within{border-color:#1f2a44}
${C}{background:#fff;border:1px solid #d8d0bf;border-radius:2px;box-shadow:none;transition:border-color .15s}${C}:hover{border-color:#1f2a44}${C} :is(b,strong){color:#1f2a44}
${BP}{border-radius:2px;border:0;letter-spacing:.04em;box-shadow:none}${BT}{border-radius:2px;border:1px solid #c9bfa9;background:#fff}${CARD}{border-radius:2px;border:1px solid #e3ddd0;box-shadow:none;background:#fff}`;
}

export const DIY_PRESETS: DiyPreset[] = [
  { id: "light", label: "Light · clean", note: "Bright and plain: white messages on a soft grey page.", mode: "light", accent: "#4f46e5", font: "Inter", swatch: { bg: "#f7f8fb", bot: "#ffffff", you: "#4f46e5", field: "#ffffff", ink: "#1d2433" }, css: light() },
  { id: "obsidian", label: "Frosted Obsidian · dark glass", note: "Dark glassmorphism: charcoal-slate frosted glass with a heavy blur, hairline light edges, soft shadows and icy-blue highlights.", mode: "dark", accent: "#A5D8FF", font: "Inter", swatch: { bg: "#070a0f", bot: "#12191f", you: "#A5D8FF", field: "#10161d", ink: "#F8FAFC" }, css: obsidian() },
  { id: "moonlit", label: "Moonlit · 3D glass", note: "Frosted glass panels over a moonlit night, with messages that rise into place. Pair it with Background → Midnight valley.", mode: "dark", accent: "#8ea2ff", font: "Plus Jakarta Sans", swatch: { bg: "#05081a", bot: "#0e142c", you: "#5b7cff", field: "#0a0f22", ink: "#e6ebff" }, css: moonlit() },
  { id: "dark", label: "Dark · midnight", note: "Deep navy with a soft glow at the top and violet-to-cyan messages.", mode: "dark", accent: "#8b7bff", font: "Plus Jakarta Sans", swatch: { bg: "#0d1020", bot: "#141927", you: "#7c5cff", field: "#111523", ink: "#e7eaf3" }, css: dark() },
  { id: "clay", label: "Claymorphism", note: "Puffy, rounded pastel shapes that look soft and squeezable.", mode: "light", accent: "#8b5cf6", font: "Nunito", head: "Baloo 2", swatch: { bg: "#f1ebff", bot: "#fff7fb", you: "#a98bfa", field: "#ffffff", ink: "#3b2a5a" }, css: clay() },
  { id: "spatial", label: "Spatial UI", note: "Floating frosted windows with depth over a soft landscape of colour, like a headset's screens.", mode: "dark", accent: "#0a84ff", font: "Inter", swatch: { bg: "#2a3550", bot: "#4a5064", you: "#0a84ff", field: "#3a4052", ink: "#f2f4f8" }, css: spatial() },
  { id: "glass", label: "Glassmorphism", note: "See-through frosted glass over bright blobs of colour.", mode: "dark", accent: "#f472b6", font: "Sora", swatch: { bg: "#5a2a8a", bot: "#8a6ab0", you: "#d56fc8", field: "#7a5aa6", ink: "#ffffff" }, css: glass() },
  { id: "neu", label: "Neumorphism", note: "One soft grey surface: everything is pressed out of it or into it.", mode: "light", accent: "#6c63ff", font: "DM Sans", swatch: { bg: "#e4e9f0", bot: "#e4e9f0", you: "#6c63ff", field: "#dde2ea", ink: "#3a4458" }, css: neu() },
  { id: "notebook", label: "Notebook · stationery", note: "Ruled paper with a margin line, taped notes, a sticky note for the visitor and pen-drawn boxes.", mode: "light", accent: "#2b59c3", font: "Patrick Hand", head: "Caveat", swatch: { bg: "#fdfbf4", bot: "#fffef9", you: "#fff39a", field: "#ffffff", ink: "#2a2f45" }, css: notebook() },
  { id: "montessori", label: "Montessori · tactile blocks", note: "Warm cream with chunky blocks in primary colours that press down when tapped.", mode: "light", accent: "#e4572e", font: "Lexend", head: "Fredoka", swatch: { bg: "#f7efe1", bot: "#fffaf1", you: "#2f80ed", field: "#ffffff", ink: "#3b2f22" }, css: montessori() },
  { id: "flat", label: "Flat UI colours", note: "Solid, bright flat colours with no shadows or gradients: each choice its own colour, a midnight-blue top bar.", mode: "light", accent: "#3498db", font: "Nunito Sans", swatch: { bg: "#ecf0f1", bot: "#ffffff", you: "#3498db", field: "#ffffff", ink: "#2c3e50" }, css: flat() },
  { id: "crayon", label: "Crayon", note: "Hand-drawn wobbly outlines in crayon colours, waxy strokes and a playful handwritten font.", mode: "light", accent: "#9d4edd", font: "Short Stack", head: "Gochi Hand", swatch: { bg: "#fffdf5", bot: "#ffffff", you: "#ffd93d", field: "#ffffff", ink: "#2d2d4a" }, css: crayon() },
  { id: "formal", label: "Formal", note: "Ivory and navy with gold rules, square corners and serif type: calm and professional.", mode: "light", accent: "#1f2a44", font: "Lora", head: "Playfair Display", swatch: { bg: "#faf8f3", bot: "#ffffff", you: "#1f2a44", field: "#ffffff", ink: "#262c3a" }, css: formal() },
];
export const diyPreset = (id?: string) => DIY_PRESETS.find((p) => p.id === id) || null;

/** The DIY Studio button somewhere else (the Themes gallery): the DIY page's own main button, the theme's shape and shadow with the
 *  page's colour (Page look's button colour, else its accent, else the theme's), its corners and its glow. Gives CSS for `.${cls}`. */
export function diyButtonCss(cls: string, ui: { preset?: string; accent?: string; btn?: string; radius?: string; glowBtn?: boolean } = {}): string {
  const pre = diyPreset(ui.preset), hex = /^#[0-9a-f]{6}$/i, col = [ui.btn, ui.accent, pre?.accent].find((x) => x && hex.test(x)) || "";
  const bp = pre ? parts(pre.id).BP : "", at = pre ? pre.css.indexOf(bp + "{") : -1;
  const shape = at >= 0 ? pre!.css.slice(at + bp.length + 1, pre!.css.indexOf("}", at + bp.length)) : "";
  const on = (h: string) => { const n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.6 ? "#111" : "#fff"; };
  const radius = ui.radius === "sharp" ? "border-radius:4px!important;" : ui.radius === "round" ? "border-radius:999px!important;" : "";
  const glow = ui.glowBtn && col ? `box-shadow:0 0 0 1px ${col}66,0 8px 26px -6px ${col}cc!important;` : "";
  // !important: the Studio's own layout (e.g. Frosted Obsidian) styles every main button strongly, and this one is the DIY page's.
  const imp = (css: string) => css.split(";").map((d) => d.trim()).filter(Boolean).map((d) => (/!important$/.test(d) ? d : d + "!important")).join(";");
  return `.${cls}.${cls}{${imp(shape + ";" + (col ? `background:${col};border-color:${col};color:${on(col)};text-shadow:none;font-weight:700` : "") + ";" + radius + glow)}}.${cls}.${cls}:hover{filter:brightness(1.08)}`;
}
