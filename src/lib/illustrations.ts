// Pictures drawn in-house when there's no photo (no Unsplash/Pexels key, or the photo service didn't answer): a flat
// illustration of what the site is about (a plate of food for a restaurant, a stage for a concert, a shop's bags…), in the
// theme's own colours, so a theme or a new site never shows an empty picture.

type Pal = { c1: string; c2: string; bg: string };

const hex = (h: string) => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ""); const n = m ? parseInt(m[1], 16) : 0x777777; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (c: number[]) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const mix = (a: string, b: string, t: number) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
const lum = (h: string) => { const [r, g, b] = hex(h); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };

/** The colours a scene is painted with, from the theme's: a soft backdrop, a floor, two accents and their light/dark sides. */
function paints(p: Pal) {
  const dark = lum(p.bg) < 0.45, ink = dark ? "#f4f1ea" : "#1d1b2b";
  return {
    sky: mix(p.bg, p.c1, 0.14), sky2: mix(p.bg, p.c2, 0.22), floor: mix(p.bg, p.c1, 0.3), a: p.c1, b: p.c2,
    aL: mix(p.c1, "#ffffff", 0.45), bL: mix(p.c2, "#ffffff", 0.5), aD: mix(p.c1, "#000000", 0.3), bD: mix(p.c2, "#000000", 0.3),
    paper: dark ? mix(p.bg, "#ffffff", 0.82) : "#ffffff", ink, night: "#17141f", hair: "#2b1f1a", soft: mix(ink, p.bg, 0.55), wood: mix("#b07a4a", p.c1, 0.2), green: mix("#3f9a62", p.c2, 0.25), skin: "#e9b896",
  };
}
type P = ReturnType<typeof paints>;

// ---- the scenes (800 × 640; drawn shapes only)
const S: Record<string, (c: P) => string> = {
  food: (c) => `<rect y="430" width="800" height="210" fill="${c.wood}"/><rect y="430" width="800" height="14" fill="${c.aD}" opacity=".25"/>
    <ellipse cx="400" cy="470" rx="250" ry="58" fill="#000" opacity=".12"/><ellipse cx="400" cy="450" rx="240" ry="62" fill="${c.paper}"/><ellipse cx="400" cy="446" rx="170" ry="40" fill="${c.sky}"/>
    <ellipse cx="400" cy="438" rx="130" ry="30" fill="${c.a}"/><circle cx="360" cy="425" r="22" fill="${c.bL}"/><circle cx="420" cy="420" r="18" fill="${c.green}"/><circle cx="455" cy="432" r="15" fill="${c.b}"/><circle cx="390" cy="440" r="12" fill="${c.aL}"/>
    <path d="M370 380q-14-30 4-60t-2-58M400 376q-12-30 6-62t-2-56M430 380q-14-30 4-60t-2-58" stroke="${c.soft}" stroke-width="6" fill="none" stroke-linecap="round" opacity=".45"/>
    <rect x="120" y="400" width="12" height="110" rx="6" fill="${c.soft}"/><path d="M114 400v-40M126 400v-40M138 400v-40" stroke="${c.soft}" stroke-width="7" stroke-linecap="round"/>
    <rect x="668" y="352" width="14" height="158" rx="7" fill="${c.soft}"/><ellipse cx="675" cy="360" rx="16" ry="40" fill="${c.soft}"/>
    <rect x="560" y="320" width="70" height="110" rx="14" fill="${c.bL}" opacity=".85"/><rect x="560" y="370" width="70" height="60" rx="10" fill="${c.b}" opacity=".7"/>`,
  cafe: (c) => `<rect y="440" width="800" height="200" fill="${c.wood}"/><ellipse cx="330" cy="470" rx="120" ry="24" fill="#000" opacity=".12"/>
    <ellipse cx="330" cy="455" rx="120" ry="26" fill="${c.paper}"/><path d="M250 330h160l-14 120h-132z" fill="${c.a}"/><path d="M410 350q58 0 46 50t-58 40" stroke="${c.a}" stroke-width="18" fill="none"/>
    <ellipse cx="330" cy="332" rx="80" ry="16" fill="${c.aD}"/><path d="M300 300q-14-28 4-56M340 296q-14-28 4-56" stroke="${c.soft}" stroke-width="6" fill="none" stroke-linecap="round" opacity=".5"/>
    <path d="M520 440q0-70 70-70t70 70z" fill="${c.bL}"/><path d="M540 440q0-50 50-50t50 50" fill="${c.b}"/><circle cx="590" cy="366" r="8" fill="${c.bD}"/>`,
  shop: (c) => `<rect y="470" width="800" height="170" fill="${c.floor}"/>
    <path d="M200 250h190l22 260h-234z" fill="${c.a}"/><path d="M250 250q0-70 45-70t45 70" stroke="${c.aD}" stroke-width="12" fill="none"/><rect x="230" y="330" width="130" height="60" rx="8" fill="${c.paper}" opacity=".9"/><rect x="250" y="350" width="90" height="10" rx="5" fill="${c.a}"/>
    <path d="M420 300h170l20 210h-210z" fill="${c.b}"/><path d="M465 300q0-60 40-60t40 60" stroke="${c.bD}" stroke-width="11" fill="none"/>
    <rect x="600" y="400" width="120" height="110" rx="10" fill="${c.aL}"/><rect x="600" y="440" width="120" height="16" fill="${c.a}"/><rect x="652" y="400" width="16" height="110" fill="${c.a}"/>
    <path d="M630 400q-30-40 30-18q60-22 30 18" stroke="${c.a}" stroke-width="10" fill="none"/>
    <path d="M110 420l60-60 40 40-60 60z" fill="${c.bL}"/><circle cx="150" cy="400" r="9" fill="${c.paper}"/>`,
  wedding: (c) => `<rect y="480" width="800" height="160" fill="${c.floor}"/>
    <path d="M250 480v-220q150-150 300 0v220" stroke="${c.paper}" stroke-width="26" fill="none"/>
    ${[...Array(14)].map((_, i) => { const t = (i / 13) * Math.PI, x = 400 - 150 * Math.cos(t), y = 260 - 110 * Math.sin(t); return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${i % 2 ? 20 : 26}" fill="${i % 3 ? c.aL : c.bL}"/><circle cx="${(x + 12).toFixed(0)}" cy="${(y + 10).toFixed(0)}" r="10" fill="${c.green}" opacity=".7"/>`; }).join("")}
    <circle cx="370" cy="420" r="34" fill="none" stroke="${c.a}" stroke-width="10"/><circle cx="420" cy="420" r="34" fill="none" stroke="${c.b}" stroke-width="10"/>
    <rect x="140" y="400" width="22" height="80" fill="${c.paper}"/><rect x="638" y="400" width="22" height="80" fill="${c.paper}"/><ellipse cx="151" cy="388" rx="34" ry="20" fill="${c.aL}"/><ellipse cx="649" cy="388" rx="34" ry="20" fill="${c.bL}"/>`,
  concert: (c) => `<rect width="800" height="640" fill="${mix(c.night, c.aD, 0.35)}"/>
    <path d="M140 0l120 470h-90zM400 0l80 470h-160zM660 0l-120 470h90z" fill="${c.aL}" opacity=".22"/>
    <rect y="470" width="800" height="170" fill="${c.aD}"/><rect x="120" y="440" width="560" height="34" fill="${c.a}"/>
    <rect x="395" y="300" width="10" height="140" fill="${c.soft}"/><ellipse cx="400" cy="296" rx="18" ry="24" fill="${c.paper}"/>
    ${[...Array(9)].map((_, i) => `<circle cx="${70 + i * 82}" cy="${560 + (i % 2) * 18}" r="38" fill="${c.night}" opacity=".9"/><path d="M${52 + i * 82} ${520 + (i % 2) * 18}l-20-60" stroke="${c.night}" stroke-width="12" stroke-linecap="round" opacity="${i % 3 ? 0 : .85}"/>`).join("")}
    <circle cx="180" cy="70" r="16" fill="${c.bL}"/><circle cx="620" cy="70" r="16" fill="${c.aL}"/><circle cx="400" cy="50" r="16" fill="${c.paper}"/>`,
  conference: (c) => `<rect y="460" width="800" height="180" fill="${c.floor}"/>
    <rect x="150" y="110" width="500" height="260" rx="14" fill="${c.paper}"/><rect x="180" y="140" width="200" height="22" rx="8" fill="${c.a}"/>
    <path d="M190 330l70-70 60 40 80-90 90 60 70-40" stroke="${c.b}" stroke-width="10" fill="none" stroke-linejoin="round"/><rect x="430" y="140" width="190" height="12" rx="6" fill="${c.soft}" opacity=".5"/><rect x="430" y="164" width="140" height="12" rx="6" fill="${c.soft}" opacity=".35"/>
    <rect x="340" y="380" width="120" height="110" rx="10" fill="${c.a}"/><rect x="330" y="372" width="140" height="18" rx="8" fill="${c.aD}"/>
    ${[...Array(7)].map((_, i) => `<circle cx="${100 + i * 100}" cy="580" r="30" fill="${c.night}" opacity=".7"/><rect x="${66 + i * 100}" y="604" width="68" height="40" rx="20" fill="${c.night}" opacity=".7"/>`).join("")}`,
  sports: (c) => `<rect y="300" width="800" height="340" fill="${c.green}"/>${[0, 1, 2, 3].map((i) => `<path d="M0 ${360 + i * 70}h800" stroke="${c.paper}" stroke-width="6" opacity=".8"/>`).join("")}
    <path d="M560 300v-190" stroke="${c.soft}" stroke-width="8"/><path d="M564 112h120l-26 34 26 34h-120z" fill="${c.a}"/>
    <circle cx="260" cy="250" r="30" fill="${c.skin}"/><path d="M260 280l-10 90-50 60M250 330l60 40M255 300l-60-10M260 300l60-40" stroke="${c.b}" stroke-width="22" stroke-linecap="round" fill="none"/>
    <circle cx="140" cy="90" r="50" fill="${c.aL}"/>`,
  market: (c) => `<rect y="470" width="800" height="170" fill="${c.floor}"/>
    ${[0, 1, 2].map((i) => { const x = 60 + i * 250, col = i % 2 ? c.b : c.a; return `<rect x="${x + 10}" y="260" width="12" height="220" fill="${c.soft}"/><rect x="${x + 198}" y="260" width="12" height="220" fill="${c.soft}"/>
      <path d="M${x} 270h220l-20-80h-180z" fill="${col}"/>${[0, 1, 2, 3, 4].map((k) => `<path d="M${x + k * 44} 270q22 30 44 0" fill="${k % 2 ? c.paper : col}"/>`).join("")}
      <rect x="${x + 20}" y="400" width="180" height="70" fill="${c.wood}"/>${[0, 1, 2, 3].map((k) => `<circle cx="${x + 50 + k * 40}" cy="392" r="18" fill="${k % 2 ? c.aL : c.green}"/>`).join("")}`; }).join("")}`,
  party: (c) => `<rect y="490" width="800" height="150" fill="${c.floor}"/>
    ${[[180, 180, c.a], [270, 130, c.b], [560, 150, c.aL], [640, 210, c.bL]].map(([x, y, col]) => `<ellipse cx="${x}" cy="${y}" rx="48" ry="58" fill="${col}"/><path d="M${x} ${+y + 58}q-14 60 10 140" stroke="${c.soft}" stroke-width="3" fill="none"/>`).join("")}
    <rect x="300" y="380" width="200" height="110" rx="12" fill="${c.paper}"/><rect x="300" y="380" width="200" height="30" rx="12" fill="${c.aL}"/><rect x="330" y="310" width="140" height="74" rx="10" fill="${c.b}"/>
    ${[350, 400, 450].map((x) => `<rect x="${x - 4}" y="270" width="8" height="40" fill="${c.a}"/><ellipse cx="${x}" cy="262" rx="7" ry="12" fill="#f5b942"/>`).join("")}`,
  gallery: (c) => `<rect y="500" width="800" height="140" fill="${c.wood}"/>
    <rect x="90" y="120" width="230" height="290" fill="${c.aD}"/><rect x="108" y="138" width="194" height="254" fill="${c.aL}"/><circle cx="205" cy="230" r="50" fill="${c.b}"/><path d="M108 392l90-110 104 110z" fill="${c.a}"/>
    <rect x="380" y="160" width="160" height="200" fill="${c.bD}"/><rect x="394" y="174" width="132" height="172" fill="${c.paper}"/><path d="M394 346q60-120 132-60v60z" fill="${c.bL}"/>
    <rect x="590" y="130" width="140" height="140" fill="${c.aD}"/><rect x="603" y="143" width="114" height="114" fill="${c.sky2}"/><circle cx="660" cy="200" r="34" fill="${c.a}"/>
    <rect x="590" y="300" width="140" height="100" fill="${c.bD}"/><rect x="603" y="313" width="114" height="74" fill="${c.bL}"/>`,
  health: (c) => `<rect y="470" width="800" height="170" fill="${c.floor}"/>
    <rect x="160" y="150" width="260" height="260" rx="40" fill="${c.paper}"/><rect x="255" y="190" width="70" height="180" rx="16" fill="${c.a}"/><rect x="200" y="245" width="180" height="70" rx="16" fill="${c.a}"/>
    <path d="M460 300h60l26-60 36 120 30-80 22 20h90" stroke="${c.b}" stroke-width="12" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
    <rect x="520" y="370" width="90" height="120" rx="18" fill="${c.bL}"/><rect x="530" y="350" width="70" height="30" rx="8" fill="${c.b}"/>
    <rect x="640" y="420" width="70" height="70" rx="35" fill="${c.aL}"/><rect x="640" y="420" width="35" height="70" rx="35" fill="${c.a}"/>`,
  office: (c) => `<rect x="80" y="80" width="250" height="230" rx="10" fill="${c.sky2}"/><path d="M205 80v230M80 195h250" stroke="${c.paper}" stroke-width="10"/><circle cx="150" cy="140" r="30" fill="${c.aL}"/>
    <rect y="420" width="800" height="220" fill="${c.floor}"/><rect x="200" y="380" width="480" height="20" rx="8" fill="${c.wood}"/><rect x="230" y="400" width="16" height="140" fill="${c.wood}"/><rect x="634" y="400" width="16" height="140" fill="${c.wood}"/>
    <rect x="360" y="250" width="200" height="130" rx="10" fill="${c.ink}"/><rect x="372" y="262" width="176" height="104" rx="4" fill="${c.a}"/><rect x="390" y="282" width="90" height="10" rx="5" fill="${c.paper}" opacity=".8"/><rect x="390" y="302" width="130" height="10" rx="5" fill="${c.paper}" opacity=".5"/>
    <rect x="610" y="300" width="40" height="80" rx="8" fill="${c.b}"/><path d="M630 300q-40-60 0-100q40 40 0 100" fill="${c.green}"/><path d="M630 290q-60-30-50-80q50 10 50 80" fill="${c.green}" opacity=".8"/>`,
  tech: (c) => `<rect y="440" width="800" height="200" fill="${c.floor}"/>
    <rect x="170" y="150" width="460" height="290" rx="18" fill="${c.ink}"/><rect x="190" y="170" width="420" height="250" rx="8" fill="${mix(c.ink, c.a, 0.25)}"/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${215 + (i % 3) * 20}" y="${195 + i * 34}" width="${120 + ((i * 53) % 160)}" height="14" rx="7" fill="${i % 2 ? c.b : c.aL}"/>`).join("")}
    <path d="M120 460h560l40 40h-640z" fill="${c.soft}"/><circle cx="660" cy="200" r="46" fill="${c.bL}"/><path d="M640 200l14 14 28-30" stroke="${c.bD}" stroke-width="10" fill="none" stroke-linecap="round"/>`,
  build: (c) => `<rect y="480" width="800" height="160" fill="${c.floor}"/>
    <path d="M150 480v-190l140-110 140 110v190z" fill="${c.paper}"/><path d="M130 300l160-130 160 130" stroke="${c.a}" stroke-width="22" fill="none" stroke-linejoin="round"/><rect x="255" y="380" width="70" height="100" fill="${c.a}"/><rect x="180" y="320" width="56" height="50" fill="${c.sky2}"/><rect x="344" y="320" width="56" height="50" fill="${c.sky2}"/>
    <path d="M560 480v-380M560 110h200M560 160l60-50" stroke="${c.b}" stroke-width="16" fill="none"/><path d="M720 110v120" stroke="${c.soft}" stroke-width="4"/><rect x="696" y="230" width="48" height="36" fill="${c.bD}"/>`,
  beauty: (c) => `<rect y="470" width="800" height="170" fill="${c.floor}"/>
    <ellipse cx="300" cy="260" rx="130" ry="170" fill="${c.paper}" stroke="${c.aL}" stroke-width="18"/><ellipse cx="300" cy="260" rx="96" ry="134" fill="${c.sky2}"/>
    <rect x="490" y="330" width="70" height="140" rx="20" fill="${c.a}"/><rect x="505" y="300" width="40" height="36" rx="8" fill="${c.aD}"/>
    <rect x="590" y="380" width="60" height="90" rx="14" fill="${c.bL}"/><rect x="603" y="360" width="34" height="24" rx="6" fill="${c.b}"/>
    <path d="M690 470q-30-90 20-150q30 70-20 150" fill="${c.green}"/><circle cx="160" cy="440" r="26" fill="${c.bL}"/>`,
  fitness: (c) => `<rect y="470" width="800" height="170" fill="${c.floor}"/>
    <rect x="170" y="290" width="460" height="24" rx="12" fill="${c.soft}"/><rect x="130" y="220" width="54" height="164" rx="14" fill="${c.a}"/><rect x="184" y="245" width="40" height="114" rx="12" fill="${c.aD}"/>
    <rect x="616" y="220" width="54" height="164" rx="14" fill="${c.a}"/><rect x="576" y="245" width="40" height="114" rx="12" fill="${c.aD}"/>
    <rect x="300" y="400" width="200" height="70" rx="35" fill="${c.b}"/><circle cx="620" cy="110" r="44" fill="${c.bL}"/>`,
  school: (c) => `<rect y="470" width="800" height="170" fill="${c.wood}"/>
    <rect x="180" y="390" width="330" height="40" rx="6" fill="${c.a}"/><rect x="200" y="350" width="300" height="40" rx="6" fill="${c.b}"/><rect x="170" y="310" width="320" height="40" rx="6" fill="${c.aL}"/><rect x="190" y="430" width="300" height="40" rx="6" fill="${c.bD}"/>
    <path d="M520 220l130-50 130 50-130 50z" fill="${c.ink}"/><path d="M580 245v60q70 40 140 0v-60" fill="${c.ink}"/><path d="M770 225v90" stroke="${c.a}" stroke-width="6"/><circle cx="770" cy="320" r="10" fill="${c.a}"/>
    <circle cx="640" cy="420" r="40" fill="${c.aL}"/><path d="M640 380v-20" stroke="${c.green}" stroke-width="8"/>`,
  travel: (c) => `<circle cx="600" cy="170" r="70" fill="${c.aL}"/><path d="M0 470l170-220 130 150 120-190 200 260h180v180h-800z" fill="${c.b}"/><path d="M300 400l120-190 60 90-40 0z" fill="${c.paper}" opacity=".6"/>
    <path d="M0 520q200-60 400 0t400 0v120h-800z" fill="${c.a}"/><path d="M120 150l200 40-20 20-60-6-40 40-16-6 24-44-70-16z" fill="${c.paper}"/>`,
  car: (c) => `<rect y="460" width="800" height="180" fill="${c.soft}" opacity=".5"/><path d="M0 540h800" stroke="${c.paper}" stroke-width="10" stroke-dasharray="60 50"/>
    <path d="M150 440l60-110h300l90 110h70v60h-560v-60z" fill="${c.a}"/><path d="M230 340h120v90h-170zM370 340h130l70 90h-200z" fill="${c.sky2}"/>
    <circle cx="250" cy="500" r="48" fill="${c.ink}"/><circle cx="250" cy="500" r="20" fill="${c.paper}"/><circle cx="560" cy="500" r="48" fill="${c.ink}"/><circle cx="560" cy="500" r="20" fill="${c.paper}"/>`,
  photo: (c) => `<rect y="470" width="800" height="170" fill="${c.floor}"/>
    <rect x="210" y="200" width="380" height="250" rx="30" fill="${c.ink}"/><rect x="270" y="170" width="120" height="44" rx="10" fill="${c.ink}"/>
    <circle cx="400" cy="325" r="96" fill="${c.soft}"/><circle cx="400" cy="325" r="72" fill="${c.a}"/><circle cx="400" cy="325" r="40" fill="${c.aD}"/><circle cx="378" cy="303" r="14" fill="${c.paper}" opacity=".8"/>
    <circle cx="540" cy="240" r="12" fill="${c.b}"/>`,
  person: (c) => `<circle cx="400" cy="320" r="250" fill="${c.sky2}"/><circle cx="560" cy="170" r="60" fill="${c.aL}" opacity=".8"/>
    <path d="M190 640q0-190 210-190t210 190z" fill="${c.a}"/><rect x="370" y="380" width="60" height="80" rx="20" fill="${mix(c.skin, c.aD, 0.15)}"/>
    <ellipse cx="400" cy="300" rx="92" ry="108" fill="${c.skin}"/><path d="M308 300q-6-140 100-146q100 2 92 140q-20-80-96-84q-70 4-96 90z" fill="${c.hair}"/>`,
  scene: (c) => `<circle cx="600" cy="190" r="80" fill="${c.aL}"/><path d="M0 430q150-120 300-40t300-60 200 30v280h-800z" fill="${c.b}" opacity=".8"/>
    <path d="M0 500q200-90 400-20t400-30v190h-800z" fill="${c.a}"/><path d="M130 470q0-90 40-90t40 90z" fill="${c.green}"/><rect x="166" y="470" width="8" height="40" fill="${c.wood}"/>`,
};

// Words in a theme's category, business type or event → the scene that shows it.
const MATCH: [RegExp, string][] = [
  [/wedding|marriage|bride|engagement|reception|nikah|shaadi/i, "wedding"],
  [/concert|music|gig|festival|dj|band|live|club|night/i, "concert"],
  [/conference|summit|meetup|seminar|talk|webinar|expo|launch|hackathon|tech event|workshop|corporate/i, "conference"],
  [/race|marathon|run|sport|match|tournament|cricket|football|cycling|league/i, "sports"],
  [/market|fair|bazaar|flea|mela|stall/i, "market"],
  [/party|birthday|anniversary|celebration|gala|reunion|baby|shower/i, "party"],
  [/exhibition|art|gallery|museum|design|studio|illustrat|creative/i, "gallery"],
  [/cafe|coffee|tea|bakery|dessert|patisserie|juice/i, "cafe"],
  [/restaurant|food|kitchen|dine|dining|bistro|grill|pizza|burger|sushi|indian|thai|chinese|italian|mexican|biryani|cuisine|cloud kitchen|caterer|bar/i, "food"],
  [/clinic|health|medical|doctor|dental|pharma|hospital|care|physio|therap|wellness|vet/i, "health"],
  [/salon|beauty|spa|cosmetic|skin|hair|makeup|nail|bridal/i, "beauty"],
  [/gym|fitness|yoga|sport|trainer|crossfit|martial/i, "fitness"],
  [/school|education|tutor|coach|academy|course|learning|training|college/i, "school"],
  [/travel|tour|holiday|hotel|resort|stay|homestay|trek|adventure/i, "travel"],
  [/car|auto|garage|motor|bike|taxi|transport|logistic|mechanic/i, "car"],
  [/photo|camera|film|video|wedding photo/i, "photo"],
  [/construct|builder|real estate|property|architect|interior|home|plumb|electric|repair|clean/i, "build"],
  [/tech|software|app|it |saas|digital|web|developer|agency|marketing|startup|data|ai\b/i, "tech"],
  [/shop|store|boutique|fashion|clothing|jewel|gift|product|retail|ecommerce|craft|handmade/i, "shop"],
  [/law|legal|finance|account|consult|insurance|bank|tax|office|business|company|services/i, "office"],
];
export function sceneFor(subject: string, shape: "scene" | "person"): string {
  if (shape === "person") return "person";
  for (const [re, k] of MATCH) if (re.test(subject)) return k;
  return "scene";
}

/** A flat illustration of the subject, in the theme's colours, as an SVG data URL (any width:height ratio; the scene is
 *  drawn 800 × 640 and fills the frame, centred). */
export function illustration(subject: string, pal: Pal, shape: "scene" | "person" = "scene", ratio = 800 / 640): string {
  const c = paints(pal), k = sceneFor(subject || "", shape);
  const W = 800, H = Math.round(W / ratio), sc = Math.max(W / 800, H / 640), ox = (W - 800 * sc) / 2, oy = (H - 640 * sc) / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.sky}"/><stop offset="1" stop-color="${c.sky2}"/></linearGradient></defs>`
    + `<rect width="${W}" height="${H}" fill="url(#s)"/><g transform="translate(${ox.toFixed(1)} ${oy.toFixed(1)}) scale(${sc.toFixed(4)})">${S[k](c)}</g></svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg.replace(/\s{2,}/g, " "));
}
export const SCENES = Object.keys(S);
