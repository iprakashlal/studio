// The "Effortless" genre: 50 simple, modern looks (2026), offered to every type of site (portfolio, shop, business, restaurant,
// events). Quiet neutrals or soft darks with one confident accent, generous space, modern type and gentle motion.
// Each type builds its own themes from these rows with its own style options (see effortlessPick), and adds them at the END
// of its list, so no existing theme code moves. Keep the order: a theme's code follows its place here.
//
// slug | name | moods | colours (bg surface deep text soft line c1 c2 c3) | heading font | text font | corners | blurb

export const EFFORTLESS_TAG = "Effortless";

export type EffRow = [string, string, string, string, string, string, number, string];
export const EFFORTLESS: EffRow[] = [
  ["linen-day", "Linen Day", "Light Calm Minimal", "#F6F3EE #FFFFFF #23201C #1F1C18 #625B52 #E5DFD6 #2F5D50 #C9A27E #E8D9C4", "Fraunces", "Instrument Sans", 14, "Linen white and deep green, a soft serif."],
  ["paper-sky", "Paper Sky", "Light Calm Modern", "#F3F6F9 #FFFFFF #13263A #132233 #526072 #DCE4EC #2F6FDE #8FB8E8 #F2B84B", "Plus Jakarta Sans", "Inter", 16, "Airy blue on paper white, clean and bright."],
  ["oat-milk", "Oat Milk", "Light Warm Minimal", "#F5EFE6 #FCF9F4 #3A2E24 #2E241C #6B5E52 #E6DCCE #8C5A3C #C7A98A #5F7A61", "Instrument Serif", "DM Sans", 20, "Oat and cocoa, gentle curves, quiet type."],
  ["sage-room", "Sage Room", "Light Nature Calm", "#EEF2EC #FAFCF9 #22342A #1E2B23 #55655A #D6DFD3 #3E6B4F #A8BFA0 #D98E5B", "Young Serif", "Manrope", 18, "Sage and cream with a clay-orange spark."],
  ["cloud-white", "Cloud White", "Light Minimal Modern", "#FAFAFA #FFFFFF #111111 #141414 #5A5A5A #E8E8E8 #111111 #7A7A7A #FF5A36", "Inter", "Inter", 12, "All white and black, one red-orange accent."],
  ["blush-hour", "Blush Hour", "Light Warm Elegant", "#FAF1EF #FFFAF9 #3B2226 #33201F #73595B #EFDCD8 #A84B5F #E8A89A #3F5D6B", "DM Serif Display", "DM Sans", 22, "Soft blush and berry, an elegant serif."],
  ["mist-blue", "Mist Blue", "Light Calm Classy", "#EEF3F6 #FAFCFD #1C2E3B #1A2A36 #526572 #D5E0E7 #335C7A #9BB8CC #C58B5B", "Cormorant Garamond", "Work Sans", 6, "Morning-mist blue with refined serif headings."],
  ["sunday-lemon", "Sunday Lemon", "Light Playful Modern", "#FBF8EC #FFFEF8 #2A2A1F #23231A #63614B #EDE8CF #2D2D24 #F2C94C #5AA08C", "Bricolage Grotesque", "DM Sans", 24, "Butter-lemon brightness, rounded and friendly."],
  ["clay-pot", "Clay Pot", "Light Warm Nature", "#F4ECE4 #FBF7F3 #3A2219 #301E16 #6E584D #E6D7CA #A8512F #6E8B6B #E2B670", "Fraunces", "Karla", 16, "Terracotta and olive on warm sand."],
  ["quiet-ink", "Quiet Ink", "Light Minimal Classy", "#F7F7F4 #FFFFFF #1B1D22 #1B1D22 #5C5F6A #E3E3DE #1B1D22 #8A8F9C #2E5BFF", "Instrument Serif", "Inter", 4, "Ink on white, a single electric-blue link."],
  ["matcha-latte", "Matcha Latte", "Light Nature Calm", "#F1F3E8 #FBFCF6 #26301C #212A18 #5C654F #DCE1CC #546E34 #B8C79A #C98B4E", "Outfit", "Figtree", 20, "Matcha green and latte, soft and fresh."],
  ["coral-calm", "Coral Calm", "Light Warm Modern", "#FBF3EF #FFFFFF #2D1D18 #2A1B16 #6E5C55 #F0DFD8 #BB4B31 #F3B6A0 #2F6E73", "Sora", "Manrope", 14, "Coral and teal on white, modern and warm."],
  ["lavender-note", "Lavender Note", "Light Calm Elegant", "#F4F2F9 #FDFCFF #2A2440 #251F38 #615B76 #E2DEEE #6B5BD2 #B8AEE8 #E2A15C", "Lexend", "Nunito Sans", 18, "Lavender haze with a honey accent."],
  ["stone-and-sea", "Stone & Sea", "Light Calm Nature", "#F0F1EE #FAFAF8 #1E2B2E #1C272A #545F61 #DADDD8 #2C6E74 #9DBFC0 #C99A5E", "Space Grotesk", "Work Sans", 10, "Pebble grey and sea teal, crisp grotesk."],
  ["honey-glow", "Honey Glow", "Light Warm Playful", "#FCF5E9 #FFFCF6 #3A2A12 #312410 #6F6046 #F0E2C6 #9C6A0C #F2CD7E #4E6E8E", "Young Serif", "Mulish", 20, "Golden honey tones, cosy and inviting."],
  ["porcelain", "Porcelain", "Light Classy Minimal", "#F8F8F6 #FFFFFF #1F2A44 #1F2A44 #58617A #E4E6EA #1F3A8A #A7B4D6 #D4A24C", "Playfair Display", "Source Serif 4", 2, "Porcelain white, cobalt and a touch of gold."],
  ["mint-paper", "Mint Paper", "Light Modern Calm", "#EEF6F2 #FAFDFB #173229 #152D24 #4F6359 #D4E6DD #1B7A5C #9FD5BF #F08A5D", "Figtree", "Figtree", 16, "Cool mint and pine, light as paper."],
  ["sand-dune", "Sand Dune", "Light Warm Minimal", "#F3EDE3 #FAF7F1 #2F2A22 #2A251D #686054 #E2D9CB #8E6236 #D9BF94 #3D5A6C", "Josefin Sans", "Karla", 8, "Desert sand and dusk blue, clean lines."],
  ["petal-grey", "Petal Grey", "Light Elegant Calm", "#F5F3F3 #FFFFFF #2B2628 #2B2628 #665F62 #E6E1E2 #9C4F63 #D7B3BD #5C7C74", "Cormorant Garamond", "Manrope", 12, "Dove grey with a rose petal accent."],
  ["fresh-cut", "Fresh Cut", "Light Nature Playful", "#F2F7EC #FBFDF8 #1E3315 #1B2D13 #56654C #DCE8CF #377D28 #A7D88E #F2A93B", "Bricolage Grotesque", "Inter", 22, "Fresh-cut green, sunny and lively."],
  ["graph-paper", "Graph Paper", "Light Minimal Modern", "#F6F7F9 #FFFFFF #121826 #121826 #555E6E #E2E6EC #3355FF #A9B8FF #FF7A59", "Space Grotesk", "IBM Plex Sans", 6, "Precise and light, a bright blue accent."],
  ["apricot-sun", "Apricot Sun", "Light Warm Playful", "#FFF4EA #FFFBF6 #3B2213 #331E11 #735A4B #F3DFCC #B85E22 #F6B887 #2F6F62", "Outfit", "DM Sans", 26, "Apricot warmth with deep teal, soft corners."],
  ["fog-harbour", "Fog Harbour", "Light Calm Classy", "#EEF0F2 #F9FAFB #1D2530 #1D2530 #565F6A #D9DDE2 #2B4C6F #8BA2BA #C7783D", "Libre Baskerville", "Work Sans", 4, "Harbour fog and navy, a classic serif."],
  ["butter-cream", "Butter Cream", "Light Warm Classy", "#FBF6E8 #FFFDF6 #2E2717 #2A2315 #69614E #EEE5CB #6D5A2B #D9C27F #8E3B46", "DM Serif Display", "Lora", 10, "Cream and brass with a wine-red note."],
  ["pebble", "Pebble", "Light Minimal Calm", "#F1F0EE #FAF9F8 #262523 #232220 #605D59 #DEDCD8 #3F3D39 #A39F98 #3F7A6A", "Plus Jakarta Sans", "Plus Jakarta Sans", 20, "Smooth pebble greys, rounded and calm."],
  ["sky-pop", "Sky Pop", "Light Playful Bold", "#F2F7FF #FFFFFF #0F1F3D #0E1C38 #4C5B7E #D8E4F7 #2B6CF6 #FFB648 #FF5C7A", "Sora", "Figtree", 18, "Sky blue with sunny pops of colour."],
  ["soft-terracotta", "Soft Terracotta", "Light Warm Nature", "#F7EEE8 #FDF9F6 #3A1F17 #331B14 #73594F #EBD9CE #A64C33 #8A9A6E #E9B98A", "Instrument Serif", "Instrument Sans", 12, "Sun-baked terracotta and sage, editorial."],
  ["glacier-mint", "Glacier Mint", "Light Calm Modern", "#EFF7F8 #FBFEFE #143036 #132B30 #4E6367 #D3E6E8 #12788A #9AD4DB #F2A65A", "Lexend", "Lexend", 14, "Glacier blues, cool and composed."],
  ["olive-press", "Olive Press", "Light Nature Classy", "#F3F2EA #FCFBF6 #2B2D1C #262818 #606249 #E1E0CF #5D6B2E #BFC48A #A3563A", "Young Serif", "Work Sans", 6, "Olive and parchment, quietly classic."],
  ["lilac-air", "Lilac Air", "Light Playful Calm", "#F7F3FB #FFFFFF #2D2140 #281D39 #655978 #E8DFF2 #7B47C9 #F0A7C8 #3FA38B", "Poppins", "Nunito Sans", 24, "Lilac and pink, light and cheerful."],
  ["brick-and-linen", "Brick & Linen", "Light Classy Warm", "#F6F2EC #FFFFFF #2C1A15 #2A1914 #695C54 #E6DDD2 #9E3B2B #D5B79A #2F4F5E", "Playfair Display", "Karla", 4, "Brick red on linen, a timeless pairing."],
  ["morning-tea", "Morning Tea", "Light Calm Warm", "#F5F1EA #FCFAF6 #2C3326 #272D22 #62685A #E3DDD1 #5F7A4D #D4B48C #B5664A", "Fraunces", "Nunito Sans", 18, "Green tea and biscuit tones, easy-going."],
  ["chalk-blue", "Chalk Blue", "Light Minimal Modern", "#F4F6FA #FFFFFF #182033 #182033 #575F73 #E1E5EE #4058D6 #B6C2F2 #19A974", "Figtree", "Inter", 10, "Chalky blue on white, crisp and simple."],
  ["peach-fuzz", "Peach Fuzz", "Light Warm Playful", "#FFF1EA #FFF9F5 #3A2118 #331C14 #735950 #F5DCD0 #B85A38 #FFBE98 #4F6D8C", "Bricolage Grotesque", "Manrope", 20, "Peach fuzz softness with a denim accent."],
  ["ivory-lane", "Ivory Lane", "Light Elegant Classy", "#FAF8F3 #FFFFFF #1E1C18 #1E1C18 #605C54 #E8E4DA #7D6235 #CDB78C #2D4A43", "Cormorant Garamond", "DM Sans", 0, "Ivory and bronze, square and refined."],
  ["seaglass", "Seaglass", "Light Nature Calm", "#ECF4F1 #F9FCFB #16302A #142B25 #4E645D #D1E3DC #257A65 #A6D3C4 #E5A05A", "Outfit", "Work Sans", 16, "Seaglass greens, washed and serene."],
  // ---- dark
  ["night-linen", "Night Linen", "Dark Calm Minimal", "#171614 #211F1C #0E0D0C #EEE9E0 #ABA396 #34312C #D9B98C #7F9C86 #E07A5F", "Fraunces", "Instrument Sans", 14, "Linen tones after dark, warm and hushed."],
  ["deep-sage", "Deep Sage", "Dark Nature Calm", "#131A16 #1B241F #0A0F0C #E6EEE8 #A0B0A5 #2D3B33 #8CC5A0 #D9B26F #6FA3C2", "Young Serif", "Manrope", 16, "Deep green night with soft sage light."],
  ["ink-blue", "Ink Blue", "Dark Classy Calm", "#0F1522 #172033 #080C15 #E8EDF6 #9EA9BE #283550 #8DB4FF #E8C07D #7ED3C1", "Instrument Serif", "Inter", 10, "Ink-blue evening, cool serif headings."],
  ["espresso-foam", "Espresso Foam", "Dark Warm Classy", "#1A1410 #241C17 #100C09 #F1E8DE #B3A596 #3A2F27 #E0B07A #A86F4C #9FB89A", "DM Serif Display", "DM Sans", 12, "Espresso brown with a crema glow."],
  ["midnight-plum", "Midnight Plum", "Dark Elegant Calm", "#18121D #221A29 #0E0A12 #F1EAF5 #AE9FBA #382C42 #C9A2F0 #F0B38C #8CC7C0", "Cormorant Garamond", "Nunito Sans", 8, "Plum night, lilac light, graceful type."],
  ["graphite-calm", "Graphite Calm", "Dark Minimal Modern", "#141518 #1C1E22 #0B0C0E #ECEDEF #A1A5AD #2E3137 #F2F2F2 #8E949E #5B8CFF", "Inter", "Inter", 12, "Graphite and white, one calm blue."],
  ["forest-dusk", "Forest Dusk", "Dark Nature Warm", "#12170F #1A2116 #0A0D08 #EAEFE3 #A5B09A #2C3626 #C4D98A #E39A5C #8FB7A8", "Bricolage Grotesque", "Work Sans", 20, "Forest at dusk, lime light and amber."],
  ["harbour-night", "Harbour Night", "Dark Calm Modern", "#0E1719 #152124 #071012 #E4F0F1 #98ADB0 #243538 #5FD0C9 #F2B36B #A7B8F5", "Sora", "Figtree", 14, "Harbour lights on dark teal water."],
  ["cocoa-velvet", "Cocoa Velvet", "Dark Warm Elegant", "#1C1412 #271C19 #120C0B #F4E9E4 #B8A49C #3D2E2A #E8A58A #C9B37E #8FB2B0", "Playfair Display", "Lora", 6, "Cocoa velvet with rose-gold accents."],
  ["slate-glow", "Slate Glow", "Dark Modern Playful", "#121420 #1A1D2D #0A0B13 #ECEEFA #A2A6C2 #2B2F47 #9C8CFF #6EE7C8 #FFB86B", "Outfit", "Plus Jakarta Sans", 22, "Slate night with gentle neon glows."],
  ["charcoal-saffron", "Charcoal Saffron", "Dark Bold Warm", "#151413 #1F1D1B #0C0B0A #F2EEE8 #ABA59C #33302C #F2A93B #E2614A #7FB5A0", "Space Grotesk", "DM Sans", 8, "Charcoal with a saffron flame."],
  ["moonlit-sand", "Moonlit Sand", "Dark Calm Classy", "#191815 #23211D #0F0E0C #EFEBE2 #ADA79B #37342E #D8C3A0 #8DA6B8 #C98F7A", "Libre Baskerville", "Work Sans", 4, "Sand under moonlight, classic and still."],
  ["soft-aurora", "Soft Aurora", "Dark Playful Modern", "#0F1418 #172025 #080C0F #E6F1F2 #9DB0B4 #26343A #7FE0C2 #B79CFF #FFA3B5", "Lexend", "Lexend", 18, "A soft aurora: mint, violet and pink."],
  ["quiet-ember", "Quiet Ember", "Dark Minimal Warm", "#16110F #201916 #0D0A09 #F3EAE5 #B0A39C #382D28 #F07B52 #E8C9A0 #7DA0B8", "Josefin Sans", "Karla", 10, "Low embers on charcoal, simple and warm."],
];

/** A design's parts, ready for any type. */
export type Eff = { slug: string; name: string; tags: string[]; dark: boolean; colors: { bg: string; surface: string; deep: string; text: string; soft: string; line: string; c1: string; c2: string; c3: string }; display: string; body: string; radius: number; blurb: string; i: number };
export const EFF: Eff[] = EFFORTLESS.map(([slug, name, moods, cols, display, body, radius, blurb], i) => {
  const c = cols.split(" ");
  if (c.length !== 9) throw new Error("Bad Effortless row: " + slug);
  const m = moods.split(" ");
  return { slug, name, tags: [EFFORTLESS_TAG, ...m], dark: m.includes("Dark"), colors: { bg: c[0], surface: c[1], deep: c[2], text: c[3], soft: c[4], line: c[5], c1: c[6], c2: c[7], c3: c[8] }, display, body, radius, blurb, i };
});

/** A value for theme i from a type's own options, preferring the calm ones (in `like` order), spread so neighbours differ.
 *  Only values the type really offers are ever returned. */
export function effortlessPick(options: [string, string][], like: string[], i: number, mul: number, add = 0): string {
  const have = new Set(options.map(([v]) => v)), list = like.filter((v) => have.has(v));
  const from = list.length ? list : options.map(([v]) => v);
  return from[(i * mul + add) % from.length];
}
