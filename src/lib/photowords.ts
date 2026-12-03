// What photos a theme's preview (and a site made from it) is shown with: a search for the business, cuisine, event, profession or
// kind of shop the theme's card names. The database Worker only runs searches from this list (anyone can ask it for them).

const BIZ: Record<string, string> = {
  Clinic: "doctor clinic consultation", Doctor: "doctor patient consultation", Health: "healthcare clinic", Hospital: "hospital doctors", Dental: "dentist dental clinic", Dentist: "dentist dental clinic",
  Pharmacy: "pharmacy pharmacist medicines", Dietitian: "healthy meal nutrition", Nutrition: "healthy food nutrition", PCOS: "healthy woman wellness", Ayurveda: "ayurveda herbs therapy",
  Gym: "gym workout", Fitness: "fitness training", Trainer: "personal trainer workout", "Health-Club": "health club gym pool", Coach: "fitness coach training", "Weight-Loss": "healthy lifestyle workout",
  Sports: "sports training athletes", Bodybuilding: "bodybuilding weights gym", Wellness: "wellness spa relaxing", Yoga: "yoga practice", Meditation: "meditation calm", Spa: "spa massage", Salon: "hair salon",
  Restaurant: "restaurant dining", Café: "cafe coffee", Bakery: "bakery bread pastries", Catering: "catering buffet food", Dairy: "dairy farm milk", Agriculture: "farm vegetables harvest",
  Retail: "retail store shopping", Boutique: "fashion boutique clothes", Grocery: "grocery store vegetables", Jewellery: "gold jewellery", Electronics: "electronics store gadgets", Furniture: "furniture living room",
  Florist: "flower shop bouquet", Handicrafts: "handicrafts artisan", Textile: "textile fabric weaving", Printing: "printing press", Hotel: "hotel room", Hospitality: "hotel lobby hospitality", Travel: "travel landscape",
  School: "school classroom children", Coaching: "students studying classroom", Tutoring: "tutor student studying", Education: "students learning",
  Consulting: "business meeting office", Corporate: "corporate office team", Legal: "lawyer law office", Finance: "financial planning", Accounting: "accountant office", Insurance: "family insurance",
  Marketing: "marketing team laptop", Agency: "creative agency team", Design: "design studio", Photography: "photographer camera", Studio: "creative studio", Creative: "creative studio team",
  Freelancer: "freelancer laptop workspace", Blogger: "blogger writing laptop", Creator: "content creator camera", Gaming: "gaming setup", Music: "music recording studio",
  Software: "software developers office", SaaS: "team laptop dashboard", IT: "it support technician", Tech: "technology office",
  RealEstate: "modern home exterior", Property: "apartment building", Construction: "construction site", Interiors: "interior design living room", Manufacturing: "factory manufacturing",
  Industry: "industrial engineering", Factory: "factory production line", Automobile: "car showroom", Repair: "technician repair", Logistics: "logistics warehouse", Transport: "transport trucks",
  Events: "event celebration", Wedding: "indian wedding", Cleaning: "home cleaning", Laundry: "laundry clothes", Petcare: "dog grooming pets", NGO: "volunteers community",
};
const REST: Record<string, string> = {
  Indian: "indian food", Italian: "italian pasta pizza", "Fine dining": "fine dining plated", Bistro: "bistro restaurant", Asian: "asian food dim sum", Seafood: "seafood dish", Café: "cafe coffee",
  Vegan: "vegan bowl", Grill: "grilled meat barbecue", Bakery: "bakery bread pastries", Dessert: "desserts cake", "Street food": "indian street food", Bar: "cocktail bar", Brewery: "craft beer brewery",
  "Cloud kitchen": "food delivery meal", Family: "family dinner restaurant",
};
const PORT: Record<string, string> = { YouTuber: "youtuber filming camera", Influencer: "influencer lifestyle", Model: "fashion model portrait", Sports: "athlete training", Education: "teacher classroom", Trading: "stock market trading screens" };
const SHOP: Record<string, string> = { Craft: "handmade ceramics", Homemade: "homemade pickles jars", Products: "lifestyle products flat lay" };
const EVT: Record<string, string> = { Wedding: "indian wedding", Reception: "wedding reception", Engagement: "engagement ceremony", "Blood Donation Camp": "blood donation", "IT Seminar": "technology seminar", "LAN Party": "gaming tournament", "Esports Tournament": "esports gaming", "Open Mic Night": "open mic stage", "Fun Run": "fun run race", "Annual General Meeting": "business meeting", "All-Hands Meeting": "company meeting", "Civic Town Hall": "town hall meeting", "Public Hearing": "public meeting" };

const EVT_TYPES = new Set("Conference|Summit|Seminar|Symposium|Trade Show|Expo|Exhibition|Product Launch|Networking Event|Mixer|Corporate Retreat|Offsite|Town Hall|All-Hands Meeting|Annual General Meeting|Award Ceremony|Gala Dinner|Press Conference|Media Briefing|Workshop|Bootcamp|Training Session|Webinar|Panel Discussion|Fireside Chat|Lecture|Keynote|Hackathon|Ideathon|Case Competition|Job Fair|Career Expo|Concert|Live Music Gig|Festival|Music Festival|Arts Festival|Film Festival|Literature Festival|Theater|Musical|Dance Performance|Opera|Comedy Show|Open Mic Night|Art Exhibition|Gallery Opening|Film Screening|Premiere|Book Launch|Author Reading|Fashion Show|Wedding|Reception|Engagement|Birthday Party|Anniversary Party|Baby Shower|Bridal Shower|Reunion|Holiday Party|Seasonal Party|Graduation Party|Tournament|Championship|League Match|Marathon|Fun Run|Cycling Race|Fitness Class|Wellness Retreat|Esports Tournament|LAN Party|Watch Party|Fundraiser|Charity Auction|Benefit Gala|Community Meetup|Club Gathering|Volunteer Drive|Blood Donation Camp|Farmers Market|Pop-Up Market|Flea Market|Parade|Cultural Festival|Religious Festival|Public Hearing|Civic Town Hall|Food Festival|Street Food Fair|Tasting Event|Pop-Up Dining|Supper Club|Cooking Class|Culinary Demo|IT Seminar".split("|"));

type T = { tags?: string[]; evt?: { type?: string } } | null | undefined;
/** The card's type for a theme of this kind, the key photos are kept under ("business:Pharmacy"), or "" for none. */
export function photoKey(kind: string, t: T): string {
  if (kind === "events") return t?.evt?.type ? `events:${t.evt.type}` : "";
  const m = kind === "business" ? BIZ : kind === "restaurant" ? REST : kind === "portfolio" ? PORT : kind === "store" ? SHOP : null;
  const x = m && (t?.tags || []).find((g) => m[g]); return x ? `${kind}:${x}` : "";
}
/** The search for a key from photoKey ("" when it isn't one). */
export function photoKeyWords(key: string): string {
  const i = key.indexOf(":"), kind = key.slice(0, i), type = key.slice(i + 1); if (i < 1 || !type) return "";
  if (kind === "events") return EVT_TYPES.has(type) ? EVT[type] || type.toLowerCase() : "";
  const m = kind === "business" ? BIZ : kind === "restaurant" ? REST : kind === "portfolio" ? PORT : kind === "store" ? SHOP : null;
  return (m && Object.prototype.hasOwnProperty.call(m, type) && m[type]) || "";
}
