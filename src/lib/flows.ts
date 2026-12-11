// Settings → Website flows: for each website type, the journeys a visitor takes on a site (buying, an account, an enquiry,
// a booking) as an ordered list of steps, some of them only under a condition. Saved with the Studio's settings
// (StudioIndex.flows, so in the Studio's database on a hosted Studio) and recorded in Settings → History.
// This file is the vocabulary and the rules: which steps exist (each one is something sites can already do), which
// conditions a step can wait on, ready-made flows, the checks a flow must pass, and a test run.
// Sites follow a flow once its journey is connected (lib/flowlink.ts); the page says which are.

export const FLOW_KINDS = ["store", "restaurant", "events", "business", "portfolio"] as const;
export type FlowKind = (typeof FLOW_KINDS)[number];
export const FLOW_KIND_LABEL: Record<FlowKind, string> = { store: "Store", restaurant: "Restaurant", events: "Events", business: "Business", portfolio: "Portfolio" };
export type Journey = "purchase" | "account" | "enquiry" | "booking";
export const JOURNEY_LABEL: Record<Journey, string> = { purchase: "Purchase", account: "Account", enquiry: "Enquiry", booking: "Booking" };
/** Which journeys a website type has. */
export const KIND_JOURNEYS: Record<FlowKind, Journey[]> = { store: ["purchase", "account"], restaurant: ["booking", "purchase", "account", "enquiry"], events: ["booking", "enquiry"], business: ["enquiry", "purchase", "account"], portfolio: ["enquiry"] };

/** A step a journey can have: what it is called, what it does, and its icon (ui: SettingsFlows). */
export const STEPS: Record<Journey, Record<string, [label: string, about: string, icon: string]>> = {
  purchase: {
    cart: ["Cart", "The visitor reviews what they are buying.", "cart"], dishnotes: ["Special instructions per dish", "A line under each dish: “no onions”.", "note"], tips: ["Tip for the team", "Offered in the cart, except for pick-up.", "plus"], cutlery: ["Cutlery question", "“Send cutlery?”, except when dining in.", "pick"], signin: ["Sign in", "An account, with an emailed code.", "user"],
    contact: ["Contact details", "Name, email and phone.", "ask"], phone: ["Phone number", "Asked with their name and email.", "ask"], address: ["Delivery address", "Where the order goes.", "pin"], notes: ["Order notes", "A box for anything they want to add.", "note"],
    verify: ["Verify phone or email", "A code proves the contact is theirs.", "shield"], pay: ["Payment", "They choose a way to pay and pay.", "pay"], thanks: ["Thank-you message", "What the page says after ordering.", "ok"],
    tellme: ["Tell you about the order", "The order reaches you by WhatsApp or email.", "bell"], mailcust: ["Email the customer", "Their copy of the order.", "mail"], remind: ["Abandoned-cart reminder", "A nudge when a cart is left behind.", "wait"], paylater: ["Pay later", "They can order now and you contact them about paying.", "wait"],
  },
  account: {
    askmail: ["Ask for their email or mobile", "The only thing needed to start.", "ask"], code: ["Send a 6-digit code", "They type it to prove the contact is theirs.", "shield"],
    profile: ["Name and the other contact", "Kept so checkout is quicker next time.", "user"], addresses: ["Several saved addresses", "Up to six, each with a name such as Home or Office.", "pin"],
    dob: ["Date of birth", "Asked in the profile.", "wait"], gender: ["Gender", "Asked in the profile, with “prefer not to say”.", "user"], orders: ["Show their orders", "The order in progress, past orders and bills.", "cart"], docs: ["Documents", "Files and links shared both ways, each with comments.", "note"],
  },
  enquiry: {
    form: ["The form's questions", "What the visitor is asked.", "ask"], consent: ["Consent tick box", "They agree to how their details are used.", "ok"], spam: ["Spam check", "Stops forms filled by robots.", "shield"],
    tellme: ["Send it to you", "The enquiry reaches you by email or WhatsApp.", "bell"], thanks: ["Thank-you on the page", "What the page says after sending.", "ok"], mailcust: ["Thank-you note by email", "A copy to the visitor.", "mail"],
  },
  booking: {
    bdate: ["Date", "The day they want to come.", "wait"], btime: ["Time", "The time, from the times you offer.", "wait"], guests: ["Number of guests", "How many are coming.", "user"],
    ticket: ["Choose a ticket", "Which ticket, and how many.", "pick"], contact: ["Name and phone", "Who is booking.", "ask"], bemail: ["Email address", "Asked on the booking form.", "mail"],
    occasion: ["Occasion", "A birthday, an anniversary…", "note"], btype: ["What the request is for", "A table, a private event, catering.", "pick"],
    pay: ["Payment", "They pay for the ticket online.", "pay"], paylater: ["Pay later at the venue", "They can register now and pay when they arrive.", "pin"],
    confirm: ["Confirmation on the page", "What the page says once it is booked.", "ok"], getticket: ["Ticket to download", "A PDF ticket with a code to scan.", "note"], getbill: ["Invoice to download", "A PDF invoice for what was paid or is due.", "note"], tellme: ["Tell you about it", "The booking reaches you.", "bell"], mailcust: ["Email the visitor", "Their confirmation.", "mail"],
  },
};
/** Steps a website type doesn't have in a journey (a restaurant has no tickets; an event has no table to pick). */
const NOT_FOR: Partial<Record<FlowKind, Partial<Record<Journey, string[]>>>> = { portfolio: { enquiry: ["mailcust"] }, store: { purchase: ["dishnotes", "tips", "cutlery", "phone", "paylater"], account: ["docs"] }, business: { purchase: ["dishnotes", "tips", "cutlery", "signin", "verify", "remind"], account: ["addresses", "dob", "gender"] }, restaurant: { account: ["docs"], booking: ["ticket", "pay", "paylater", "getticket", "getbill"], purchase: ["address", "verify", "phone", "paylater"] }, events: { booking: ["bdate", "btime", "guests", "bemail", "occasion", "btype"] } };
export const stepsFor = (kind: FlowKind, j: Journey) => Object.keys(STEPS[j]).filter((k) => !NOT_FOR[kind]?.[j]?.includes(k));

/** What a step can wait on. Conditions come in pairs: a visitor is one or the other. */
export const CONDS: Record<string, [label: string, pair: string]> = {
  signedout: ["the visitor isn't signed in", "signedin"], signedin: ["the visitor is signed in", "signedout"],
  online: ["they pay online", "cod"], cod: ["they pay on delivery", "online"],
  paid: ["the ticket has a price", "free"], free: ["the ticket is free", "paid"],
};
export const condsFor = (kind: FlowKind, j: Journey): string[] => j === "purchase" ? (kind === "store" ? ["signedout", "signedin", "online", "cod"] : []) : j === "booking" && kind === "events" ? ["paid", "free"] : [];

/** A step, or a split (k: "@if"): on `when` the visitor takes the `yes` steps, otherwise the `no` steps, then both rejoin.
 *  A step on the main line may wait on a condition of its own (`when`); steps inside a split are plain. */
export type FlowStep = { k: string; when?: string; yes?: FlowStep[]; no?: FlowStep[] };
export const SPLIT = "@if";
export const isSplit = (s: FlowStep) => s.k === SPLIT;
/** What tells one entry of a flow from another: a step's name, or a split's condition (one split per condition). */
export const stepId = (s: FlowStep) => (isSplit(s) ? SPLIT + ":" + s.when : s.k);
/** Every step of a flow, wherever it sits (the main line and both sides of every split). */
export const allSteps = (f: Flow): FlowStep[] => f.steps.flatMap((s) => (isSplit(s) ? [...(s.yes || []), ...(s.no || [])] : [s]));
export const inFlow = (f: Flow, k: string) => allSteps(f).some((s) => s.k === k);
/** The line one visitor walks: each split resolved by what is true of them (a step's own condition stays with it). */
export const pathOf = (f: Flow, facts: string[]): FlowStep[] => f.steps.flatMap((s) => (isSplit(s) ? (facts.includes(s.when || "") ? s.yes || [] : s.no || []) : [s]));
/** The steps that visitor really meets. */
export const walks = (f: Flow, facts: string[]): string[] => pathOf(f, facts).filter((s) => !s.when || facts.includes(s.when)).map((s) => s.k);
export type Flow = { steps: FlowStep[] };
export type Flows = Partial<Record<FlowKind, Partial<Record<Journey, Flow>>>>;

/** Ready-made flows for a journey (the first is what a type starts with). */
export function recipes(kind: FlowKind, j: Journey): { name: string; about: string; flow: Flow }[] {
  const f = (name: string, about: string, steps: (string | [string, string])[]) => ({ name, about, flow: cleanFlow(kind, j, { steps: steps.map((s) => (typeof s === "string" ? { k: s } : { k: s[0], when: s[1] })) }) });
  // (a business site that sells: its own short payment page)
  if (j === "purchase" && kind === "business") return [f("Standard order", "Their details with a phone number, a notes box, payment; both sides are told.", ["cart", "contact", "phone", "notes", "pay", "thanks", "tellme", "mailcust"]), f("Quickest order", "Name and email only, then payment.", ["cart", "contact", "pay", "thanks", "tellme", "mailcust"]),
    f("With a delivery address", "For things that are sent or done at the customer's place.", ["cart", "contact", "phone", "address", "notes", "pay", "thanks", "tellme", "mailcust"]), f("Order now, pay later", "Customers can also place the order and be contacted about paying.", ["cart", "contact", "phone", "notes", "pay", "paylater", "thanks", "tellme", "mailcust"])];
  if (j === "purchase") return kind === "restaurant"
    ? [f("Standard order", "Dish instructions, cutlery and a tip are offered; a note for the kitchen; both sides are told.", ["cart", "dishnotes", "tips", "cutlery", "contact", "notes", "pay", "thanks", "tellme", "mailcust"]), f("Quickest order", "Nothing extra in the cart: the fewest steps to an order.", ["cart", "contact", "pay", "thanks", "tellme"]), f("Account first", "Guests sign in (or sign up) with a code before checkout.", ["cart", "dishnotes", "tips", "cutlery", "signin", "contact", "notes", "pay", "thanks", "tellme", "mailcust"]), f("Kitchen notes only", "Dish instructions and a note for the kitchen, no tip or cutlery question.", ["cart", "dishnotes", "contact", "notes", "pay", "thanks", "tellme", "mailcust"])]
    : [f("Standard checkout", "Details, address, payment, and both sides are told.", ["cart", "contact", "address", "notes", "pay", "thanks", "tellme", "mailcust"]), f("Guest checkout, quickest", "No account, no notes: the fewest steps to an order.", ["cart", "contact", "address", "pay", "thanks", "tellme"]),
       f("Account first", "Visitors who aren't signed in sign in before checkout.", ["cart", ["signin", "signedout"], "address", "notes", "pay", "thanks", "tellme", "mailcust"]), f("Verified orders", "The phone or email is proved before the order is taken, and left carts get a reminder.", ["cart", "contact", "verify", "address", "pay", "thanks", "tellme", "mailcust", "remind"])];
  if (j === "account" && kind === "business") return [f("Client area", "A code to sign in, their name, their orders, and documents shared both ways.", ["askmail", "code", "profile", "orders", "docs"]), f("Orders only", "Customers sign in to see their orders; nothing is shared.", ["askmail", "code", "profile", "orders"])];
  if (j === "account") return [f("Standard account", "A code to sign in, a profile with saved addresses, and their orders.", ["askmail", "code", "profile", "addresses", "orders"]), f("Quick account", "One address only: the least to fill in.", ["askmail", "code", "profile", "orders"]), f("Full profile", "Also asks for the date of birth and gender.", ["askmail", "code", "profile", "addresses", "dob", "gender", "orders"])];
  if (j === "enquiry") return [f("Standard enquiry", "The form, the checks, and it reaches you.", ["form", "consent", "spam", "tellme", "thanks"]), f("With a note back", "The visitor also gets a thank-you by email.", ["form", "consent", "spam", "tellme", "thanks", "mailcust"])];
  return kind === "events"
    ? [f("Standard registration", "A ticket, their details, payment online when the ticket has a price, or later at the venue; a ticket and an invoice to download.", ["ticket", "contact", ["pay", "paid"], "paylater", "confirm", "getticket", "getbill", "tellme", "mailcust"]), f("Pay online only", "A ticket with a price is paid for before the registration is taken.", ["ticket", "contact", ["pay", "paid"], "confirm", "getticket", "getbill", "tellme", "mailcust"]), f("Free events only", "No payment step at all.", ["ticket", "contact", "confirm", "getticket", "tellme", "mailcust"])]
    : [f("Standard booking", "When, how many, who, and what it is for; both sides are told.", ["bdate", "btime", "guests", "contact", "bemail", "occasion", "btype", "confirm", "tellme", "mailcust"]), f("Quickest booking", "Only when, how many and who.", ["bdate", "btime", "guests", "contact", "confirm", "tellme"])];
}
/** A flow with only steps and conditions that exist for this type and journey. A step is on the main line or inside
 *  splits, never both; it may be on both sides of a split; a split with nothing on either side is dropped, and there is
 *  one split per condition (a condition and its opposite count as one). */
export function cleanFlow(kind: FlowKind, j: Journey, f: unknown): Flow {
  const ok = new Set(stepsFor(kind, j)), cs = new Set(condsFor(kind, j)), line = new Set<string>(), sides = new Set<string>(), asked = new Set<string>(), steps: FlowStep[] = [];
  const side = (a: unknown): FlowStep[] => { const seen = new Set<string>(), out: FlowStep[] = []; for (const x of Array.isArray(a) ? a : []) { const k = String(x?.k || ""); if (!ok.has(k) || seen.has(k) || line.has(k)) continue; seen.add(k); out.push({ k }); } return out; };
  for (const s of Array.isArray((f as any)?.steps) ? (f as any).steps : []) {
    const k = String(s?.k || "");
    if (k === SPLIT) { const w = String(s.when || ""); if (!cs.has(w) || asked.has(w) || asked.has(CONDS[w][1])) continue; const yes = side(s.yes), no = side(s.no); if (!yes.length && !no.length) continue; asked.add(w); [...yes, ...no].forEach((x) => sides.add(x.k)); steps.push({ k: SPLIT, when: w, yes, no }); continue; }
    if (!ok.has(k) || line.has(k) || sides.has(k)) continue; line.add(k); steps.push(typeof s.when === "string" && cs.has(s.when) ? { k, when: s.when } : { k });
  }
  return { steps };
}
export function cleanFlows(v: unknown): Flows {
  const out: Flows = {};
  for (const kind of FLOW_KINDS) for (const j of KIND_JOURNEYS[kind]) { const f = (v as any)?.[kind]?.[j]; if (f && Array.isArray(f.steps)) (out[kind] ||= {})[j] = cleanFlow(kind, j, f); }
  return out;
}
/** The flow in use for a type and journey: the saved one, or the standard one. */
export const flowOf = (all: Flows | undefined, kind: FlowKind, j: Journey): Flow => all?.[kind]?.[j] || recipes(kind, j)[0].flow;

/** The rules a flow must keep, whatever is dragged where. Each: what it says, and whether this flow keeps it. */
export function checks(kind: FlowKind, j: Journey, f: Flow): { text: string; ok: boolean }[] {
  // a flow with splits is several lines, one per kind of visitor: every one of them must keep every rule
  const asks = f.steps.filter(isSplit).map((s) => s.when || "");
  const combos = asks.reduce<string[][]>((all, w) => all.flatMap((c) => [[...c, w], [...c, CONDS[w][1]]]), [[]]);
  const each = combos.map((facts) => lineChecks(kind, j, { steps: pathOf(f, facts) }, facts));
  return each[0].map((c, i) => { const bad = each.findIndex((l) => !l[i].ok); return bad < 0 ? c : { text: c.text + (combos[bad].length ? ` (not when ${combos[bad].map((x) => CONDS[x][0]).join(" and ")})` : ""), ok: false }; });
}
/** The rules, on one line of plain steps (`facts`: what is true of the visitor who walks it). */
function lineChecks(kind: FlowKind, j: Journey, f: Flow, facts: string[]): { text: string; ok: boolean }[] {
  const at = (k: string) => f.steps.findIndex((s) => s.k === k), has = (k: string) => at(k) >= 0, always = (k: string) => has(k) && !f.steps[at(k)].when;
  const before = (a: string, b: string) => !has(a) || !has(b) || at(a) < at(b);
  const L = (k: string) => STEPS[j][k][0];
  const need = (k: string, why: string) => ({ text: `“${L(k)}” is always there: ${why}`, ok: always(k) });
  const order = (a: string, b: string) => ({ text: `“${L(a)}” comes before “${L(b)}”`, ok: before(a, b) });
  if (j === "purchase") return [
    { text: "“Cart” is the first step", ok: at("cart") === 0 && always("cart") },
    { text: "Every order is paid for or marked pay-on-delivery: “Payment” is there, and only ever skipped for pay on delivery", ok: has("pay") ? [undefined, "online"].includes(f.steps[at("pay")].when) : facts.includes("cod") },
    need("tellme", "an order you never hear about is lost"), order("pay", "thanks"), order("pay", "tellme"), order("contact", "verify"),
    ...(kind === "store" ? [{ text: "The shop knows who is ordering: “Contact details” or “Sign in” is there", ok: always("contact") || has("signin") || facts.includes("signedin") }] : [need("contact", "you need to know who ordered")]),
  ];
  if (j === "account") return [need("askmail", "it is how an account starts"), need("code", "it proves the email is theirs"), order("askmail", "code"), order("code", "profile"), order("code", "orders")];
  if (j === "enquiry") return [need("form", "there is nothing to send without it"), need("tellme", "an enquiry you never see is lost"), order("form", "tellme"), order("consent", "tellme"), order("spam", "tellme")];
  if (kind !== "events") return [need("contact", "you need to know who booked"), need("tellme", "a booking you never see is lost"), order("contact", "confirm"), order("bdate", "confirm"), order("btime", "confirm"), order("guests", "confirm")];
  return [need("ticket", "it is what is being booked"), need("contact", "you need to know who booked"), need("tellme", "a booking you never see is lost"), order("ticket", "confirm"), order("contact", "confirm"), order("pay", "confirm"),
    { text: "A ticket with a price is paid for or can be paid at the venue: “Payment” is only ever skipped for a free ticket", ok: has("pay") ? [undefined, "paid"].includes(f.steps[at("pay")].when) : true }];
}
export const flowOk = (kind: FlowKind, j: Journey, f: Flow) => checks(kind, j, f).every((c) => c.ok);
/** The steps one visitor would meet, given what is true of them (condition ids). */
export const runFlow = (f: Flow, facts: string[]): { k: string; met: boolean }[] => f.steps.flatMap((s) => {
  if (!isSplit(s)) return [{ k: s.k, met: !s.when || facts.includes(s.when) }];
  const yes = facts.includes(s.when || ""), taken = yes ? s.yes || [] : s.no || [], other = (yes ? s.no || [] : s.yes || []).filter((x) => !taken.some((t) => t.k === x.k));
  return [...taken.map((x) => ({ k: x.k, met: true })), ...other.map((x) => ({ k: x.k, met: false }))];
});
