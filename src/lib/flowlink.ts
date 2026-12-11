// How a flow reaches sites. A connected journey is not a second set of switches: its steps ARE the Studio's Project
// defaults for that website type (the same values Settings → Project defaults shows), which sites already follow when
// they are opened, published or rebuilt by Push updates, unless a site's own admin switched that section off.
// So saving a connected flow writes those defaults, and opening the flows page reads them back: one truth, two views.
//
// Connected so far: Store → Purchase, Restaurant → Purchase (ordering), Enquiry on every website type that has it, and the
// two Booking journeys and Store → Account (through Project defaults → Booking form and Customer accounts, sections
// that are off until the Studio switches them on).
//   Delivery address        ↔ checkout.askAddress            (Project defaults → Checkout rules)
//   Order notes             ↔ checkout.askNotes
//   Verify phone or email   ↔ checkout.verifyPhone / checkout.verifyEmail
//   Abandoned-cart reminder ↔ recovery.on
//   Payment "only when they pay online" ↔ payments.cod.enabled (Project defaults → Payment config)
//   The order of Contact details, Delivery address, Order notes and Payment ↔ checkout.order (the shop's script lays the
//   checkout form out in that order)
// Always part of a shop (not switches): Cart, Contact details, Payment, Thank-you message, Tell you about the order.
//   Email the customer ↔ emails.order.on (Project defaults → Email templates).
//   Sign in ↔ account.on (Project defaults → Customer accounts, once that section is switched on; the shop's database
//   only offers sign-in when it can send a code).
//
// Enquiry (Business, Portfolio, Events, Restaurant):
//   Consent tick box ↔ privacy.formConsent, Spam check ↔ privacy.spam   (Project defaults → Form consent & spam)
//   Thank-you note by email ↔ emails.reply.on (Project defaults → Email templates; a portfolio's form sends none).
//   Always there: The form's questions, Send it to you, Thank-you on the page.
//   The same two switches cover every form on the site (a booking form too), and a form with consent wording of its own
//   keeps its tick box.
//
// Restaurant → Purchase (Project defaults → Checkout rules):
//   Special instructions per dish ↔ ordering.dishNotes, Tip for the team ↔ ordering.tips, Cutlery question ↔ ordering.cutlery,
//   Order notes ↔ ordering.notes (all on until switched off), Abandoned-cart reminder ↔ recovery.on.
//   Verifying the number or email is left to Project defaults: which code can be sent depends on the restaurant's accounts.
import { allSteps, inFlow, isSplit, walks, type Flow, type FlowKind, type FlowStep, type Journey } from "./flows";
import { getP, setP } from "./util";

/** What a connected journey is connected to: the Project defaults sections it reads and writes, its steps that sites
 *  follow ("live"), those that are always there ("fixed"), and what the page says about it. */
export type FlowLink = { sections: string[]; live: string[]; fixed: string[]; usual: string[]; fixedLabel: string; says: string; notYet: string; where: string; /** Simple links: each live step is one switch in the first section (on: on until switched off). */ switches?: Record<string, [path: string, on: boolean, section?: string]>;
  /** Steps that follow a section which is off until the Studio switches it on: step → that section. The rest of the journey
   *  works without it. */ optional?: Record<string, string>;
  /** Steps that are not switches because sites do them by themselves, and what to say of them. */ auto?: string[]; autoLabel?: string };
const STORE_BUY: FlowLink = { optional: { signin: "accounts" }, sections: ["checkout", "pay", "emails"], live: ["address", "notes", "verify", "remind", "mailcust", "signin"], fixed: ["cart", "contact", "pay", "thanks", "tellme"], usual: ["cart", "signin", "contact", "verify", "address", "notes", "pay", "thanks", "tellme", "mailcust", "remind"], fixedLabel: "Always part of a shop",
  says: "Delivery address, Order notes, Verify phone or email, the Abandoned-cart reminder, the order confirmation emailed to the customer, whether pay on delivery is offered, and the order of the checkout page's parts follow this flow. Sign in follows it once Project defaults → Customer accounts is switched on; a shop that can't send a sign-in code simply doesn't ask.", notYet: "", where: "Checkout rules, Payment config and Email templates" };
const ENQUIRY: FlowLink = { switches: { consent: ["privacy.formConsent", true], spam: ["privacy.spam", true], mailcust: ["emails.reply.on", false, "emails"] }, sections: ["formprivacy", "emails"], live: ["consent", "spam", "mailcust"], fixed: ["form", "tellme", "thanks"], usual: ["form", "consent", "spam", "tellme", "thanks", "mailcust"], fixedLabel: "Always part of a form",
  says: "The Consent tick box, the Spam check and the Thank-you note by email follow this flow. Consent and the spam check cover every form on the site.", notYet: "", where: "Form consent & spam and Email templates" };
/** A portfolio's form sends no thank-you email, so only its consent and spam check are linked. */
const ENQUIRY_PLAIN: FlowLink = { ...ENQUIRY, switches: { consent: ["privacy.formConsent", true], spam: ["privacy.spam", true] }, sections: ["formprivacy"], live: ["consent", "spam"], says: "The Consent tick box and the Spam check follow this flow. They cover every form on the site.", where: "Form consent & spam" };
const DINER_ORDER: FlowLink = { optional: { signin: "accounts" }, switches: { dishnotes: ["ordering.dishNotes", true], tips: ["ordering.tips", true], cutlery: ["ordering.cutlery", true], notes: ["ordering.notes", true], remind: ["recovery.on", false], mailcust: ["emails.order.on", false, "emails"], signin: ["account.on", false, "accounts"] }, sections: ["checkout", "emails"], live: ["dishnotes", "tips", "cutlery", "notes", "remind", "mailcust", "signin"], fixed: ["cart", "contact", "pay", "thanks", "tellme"], usual: ["cart", "dishnotes", "tips", "cutlery", "signin", "contact", "notes", "pay", "thanks", "tellme", "mailcust", "remind"], fixedLabel: "Always part of ordering",
  says: "Special instructions per dish, the tip, the cutlery question, the note for the kitchen, the Abandoned-cart reminder and the order confirmation emailed to the customer follow this flow. Sign in follows it once Project defaults → Customer accounts is switched on; a restaurant that can't send a sign-in code simply doesn't ask. Dragging these steps changes nothing on the ordering page, which lays its parts out itself.", notYet: "", where: "Checkout rules and Email templates" };
const BOOK_TABLE: FlowLink = { switches: { bdate: ["contact.form.askDate", true], btime: ["contact.form.askTime", true], guests: ["contact.form.askGuests", true], bemail: ["contact.form.askEmail", true], occasion: ["contact.form.askOccasion", false], btype: ["contact.form.askType", true], mailcust: ["emails.reply.on", false, "emails"] }, sections: ["booking", "emails"], live: ["bdate", "btime", "guests", "bemail", "occasion", "btype", "mailcust"], fixed: ["contact", "confirm", "tellme"], usual: ["bdate", "btime", "guests", "contact", "bemail", "occasion", "btype", "confirm", "tellme", "mailcust"], fixedLabel: "Always part of a booking",
  says: "Which questions the table-booking form asks (date, time, guests, email, occasion, what the request is for) follow this flow. The form is one screen with its own layout, so dragging these steps changes nothing on the page. The form's wording, the times offered and who is told stay each site's own. The thank-you email to the visitor follows this flow too.", notYet: "", where: "Booking form" };
const EVENT_REG: FlowLink = { auto: ["pay"], autoLabel: "Happens by itself", switches: { paylater: ["register.payLater", true], mailcust: ["register.confirmMail", true], getticket: ["docs.ticket.on", true, "docs"], getbill: ["docs.bill.on", true, "docs"] }, sections: ["booking", "docs"], live: ["paylater", "mailcust", "getticket", "getbill"], fixed: ["ticket", "contact", "confirm", "tellme"], usual: ["ticket", "contact", "pay", "paylater", "confirm", "getticket", "getbill", "tellme", "mailcust"], fixedLabel: "Always part of registering",
  says: "Whether people can register now and pay later at the venue, whether they are emailed their registration, and whether the ticket and the invoice are offered to download (PDF templates), follow this flow. Online payment happens by itself whenever a ticket has a price and a payment method is set up. The questions the registration form asks stay each site's own.", notYet: "", where: "Booking form and PDF templates" };
/** A business site that sells (Selling online): what its payment page asks, and whether paying later is offered. */
const BIZ_BUY: FlowLink = { switches: { phone: ["shop.askPhone", true], address: ["shop.askAddress", false], notes: ["shop.notes", true], paylater: ["shop.payLater", false, "pay"] }, sections: ["selling", "pay"], live: ["phone", "address", "notes", "paylater"], fixed: ["cart", "contact", "pay", "thanks", "tellme", "mailcust"], usual: ["cart", "contact", "phone", "address", "notes", "pay", "paylater", "thanks", "tellme", "mailcust"], fixedLabel: "Always part of ordering",
  says: "Whether the payment page asks for a phone number, an address and notes, and whether customers can order now and pay later, follow this flow. This is for business sites with Selling online switched on; the payment page lays its parts out itself, so dragging these steps changes nothing on the page.", notYet: "", where: "Selling online and Payment config" };
/** A business's client area (Website Account Settings): signing in, their orders, and documents shared both ways. */
const BIZ_ACCOUNT: FlowLink = { switches: { docs: ["account.docs.on", true] }, sections: ["accounts"], live: ["docs"], fixed: ["askmail", "code", "profile", "orders"], usual: ["askmail", "code", "profile", "orders", "docs"], fixedLabel: "Always part of the client area",
  says: "Whether customers and the business can share files and links (Documents) follows this flow. Whether the client area is offered at all is the Login accounts switch above.", notYet: "", where: "Customer accounts" };
const SHOP_ACCOUNT: FlowLink = { switches: { addresses: ["account.addresses", true], dob: ["account.dob", false], gender: ["account.gender", false] }, sections: ["accounts"], live: ["addresses", "dob", "gender"], fixed: ["askmail", "code", "profile", "orders"], usual: ["askmail", "code", "profile", "addresses", "dob", "gender", "orders"], fixedLabel: "Always part of an account",
  says: "What a shopper's profile asks for (several saved addresses, the date of birth, the gender) follows this flow. My account lays its parts out itself, so dragging these steps changes nothing on the page. Whether shoppers must sign in before checkout, and whether the code goes by email or to the phone, stay each shop's own: they depend on that shop's database and on how its codes are sent.", notYet: "nothing else in this journey", where: "Customer accounts" };
export const linkOf = (kind: FlowKind, j: Journey): FlowLink | null => (kind === "business" && j === "account" ? BIZ_ACCOUNT : kind === "business" && j === "purchase" ? BIZ_BUY : (kind === "store" || kind === "restaurant") && j === "account" ? SHOP_ACCOUNT : kind === "store" && j === "purchase" ? STORE_BUY : kind === "restaurant" && j === "purchase" ? DINER_ORDER : kind === "restaurant" && j === "booking" ? BOOK_TABLE : kind === "events" && j === "booking" ? EVENT_REG : j === "enquiry" ? (kind === "portfolio" ? ENQUIRY_PLAIN : ENQUIRY) : null);
export const isLinked = (kind: FlowKind, j: Journey) => !!linkOf(kind, j);
/** A step's standing on sites: "live" follows the flow, "fixed" is always there, "auto" is done by sites themselves, "wait"
 *  follows once its own section (one of `off`) is switched on, "later" is not connected. */
export type StepState = "live" | "fixed" | "auto" | "wait" | "later";
export function stepLink(kind: FlowKind, j: Journey, k: string, off: string[] = []): StepState { const l = linkOf(kind, j); return !l ? "later" : l.optional?.[k] && off.includes(l.optional[k]) ? "wait" : l.live.includes(k) ? "live" : l.fixed.includes(k) ? "fixed" : l.auto?.includes(k) ? "auto" : "later"; }
const SWITCH: Record<string, string> = { address: "checkout.askAddress", notes: "checkout.askNotes", remind: "recovery.on" };
const on = (v: any, p: string) => getP(v, p) === true || getP(v, p) === "true";
/** A switch that counts as on until it is switched off. */
const notOff = (v: any, p: string) => getP(v, p) !== false && getP(v, p) !== "false";
/** The parts of the checkout form whose order a shop follows, in their usual order. */
const PARTS = ["contact", "address", "notes", "pay"];
const partsOf = (order: unknown) => { const o = String(order || "").split(",").map((x) => x.trim()).filter((k, i, a) => PARTS.includes(k) && a.indexOf(k) === i); return [...o, ...PARTS.filter((k) => !o.includes(k))]; };
/** Steps in or out as wanted (a missing one goes back to its usual place on the main line), and the always-there steps put
 *  back. A step counts as in the flow wherever it sits: on the main line or on either side of a split. */
function settle(flow: Flow, standard: Flow, l: FlowLink, want: Record<string, boolean>): FlowStep[] {
  let steps: FlowStep[] = JSON.parse(JSON.stringify(flow.steps));
  const has = (k: string) => inFlow({ steps }, k);
  const drop = (k: string) => { steps = steps.filter((s) => s.k !== k).map((s) => (isSplit(s) ? { ...s, yes: (s.yes || []).filter((x) => x.k !== k), no: (s.no || []).filter((x) => x.k !== k) } : s)); };
  const put = (k: string) => { const after = l.usual.slice(0, l.usual.indexOf(k)).reverse().find((x) => steps.some((s) => s.k === x)); steps.splice(after ? steps.findIndex((s) => s.k === after) + 1 : 0, 0, { k }); };
  for (const k of Object.keys(want)) { if (has(k) && !want[k]) drop(k); if (!has(k) && want[k]) put(k); }
  for (const k of l.fixed) if (!has(k) && standard.steps.some((s) => s.k === k) && !(k === "contact" && has("signin"))) put(k);
  return steps;
}

/** The flow as the Studio's defaults have it (`vals`: the values of the link's sections): a connected step is in the flow
 *  exactly when its switch is on, and for a shop the order of the form's parts and pay on delivery are as the defaults say. */
export function flowFromDefaults(kind: FlowKind, j: Journey, flow: Flow, standard: Flow, vals: Record<string, any>): Flow {
  const l = linkOf(kind, j); if (!l) return flow;
  if (l.switches) { const want: Record<string, boolean> = {}; for (const k of Object.keys(l.switches)) { const sw: [string, boolean, string?] = l.switches[k]; const sv = vals[sw[2] || l.sections[0]]; want[k] = sw[1] ? notOff(sv, sw[0]) : on(sv, sw[0]); } return { steps: settle(flow, standard, l, want) }; }
  const checkout = vals.checkout, pay = vals.pay;
  let steps = settle(flow, standard, l, { address: on(checkout, SWITCH.address), notes: on(checkout, SWITCH.notes), remind: on(checkout, SWITCH.remind), verify: on(checkout, "checkout.verifyPhone") || on(checkout, "checkout.verifyEmail"), mailcust: on(vals.emails, "emails.order.on"), ...(vals.accounts !== undefined ? { signin: on(vals.accounts, "account.on") } : {}) });
  // the four parts of the form, in the order the defaults give
  // (when one of them sits inside a split the main line is left as it is: the order is then the flow's own)
  if (!allSteps({ steps }).some((x) => PARTS.includes(x.k) && !steps.includes(x))) {
    const seats = steps.map((s, i) => (PARTS.includes(s.k) ? i : -1)).filter((i) => i >= 0), inOrder = partsOf(getP(checkout, "checkout.order")).filter((k) => steps.some((s) => s.k === k));
    const moved = inOrder.map((k) => steps.find((s) => s.k === k)!); seats.forEach((at, n) => { steps[at] = moved[n]; });
  }
  // Payment on the main line waits on "they pay online" exactly when pay on delivery is offered (inside a split, the split says it)
  steps = steps.map((s) => (s.k === "pay" ? (on(pay, "payments.cod.enabled") ? { k: "pay", when: "online" } : { k: "pay" }) : s));
  return { steps };
}
/** Writes a flow into copies of the defaults it is connected to. Only the connected switches are touched. */
export function flowToDefaults(kind: FlowKind, j: Journey, flow: Flow, vals: Record<string, any>): Record<string, any> {
  const l = linkOf(kind, j), copy = (v: any) => JSON.parse(JSON.stringify(v ?? {})), has = (k: string) => inFlow(flow, k); if (!l) return {};
  // Sites switch a step on or off for everyone: they can't yet send visitors down the two sides of a split. So a step
  // anywhere in the flow, on either side, is switched on.
  if (l.switches) { const out: Record<string, any> = {}; for (const k of Object.keys(l.switches)) { const sw: [string, boolean, string?] = l.switches[k]; const at = sw[2] || l.sections[0];
      if (l.optional?.[k] === at && vals[at] === undefined) continue;   // a part that is off until the Studio switches it on is not written
      setP((out[at] ||= copy(vals[at])), sw[0], has(k)); } return out; }
  const c = copy(vals.checkout), p = copy(vals.pay);
  for (const k of Object.keys(SWITCH)) setP(c, SWITCH[k], has(k));
  if (!has("verify")) { setP(c, "checkout.verifyPhone", false); setP(c, "checkout.verifyEmail", false); }
  else if (!on(c, "checkout.verifyPhone") && !on(c, "checkout.verifyEmail")) setP(c, "checkout.verifyEmail", true); // the email code needs no WhatsApp or SMS account
  // the order of the form's parts: as in the flow; a part not in the flow keeps its usual place after the one before it
  const mine = allSteps(flow).map((s) => s.k).filter((k, i, a) => PARTS.includes(k) && a.indexOf(k) === i);
  for (const k of PARTS) if (!mine.includes(k)) { const before = PARTS.slice(0, PARTS.indexOf(k)).reverse().find((x) => mine.includes(x)); mine.splice(before ? mine.indexOf(before) + 1 : 0, 0, k); }
  if (mine.join() === PARTS.join()) { if (c.checkout && "order" in c.checkout) delete c.checkout.order; } else setP(c, "checkout.order", mine.join(","));
  // pay on delivery is offered exactly when someone who chooses it doesn't meet Payment (its own condition, or a split)
  setP(p, "payments.cod.enabled", walks(flow, ["online"]).includes("pay") && !walks(flow, ["cod"]).includes("pay"));
  const e = copy(vals.emails); setP(e, "emails.order.on", has("mailcust"));
  // (Customer accounts is only written when the Studio has switched that section on)
  if (vals.accounts !== undefined) { const a = copy(vals.accounts); setP(a, "account.on", has("signin")); return { checkout: c, pay: p, emails: e, accounts: a }; }
  return { checkout: c, pay: p, emails: e };
}

/* ---- The features a type of website can have switched on or off as a whole, shown above its journeys: customers signing
   in (the Account journey), and paying online. Each is one switch in a part of Project defaults, with what it needs. ---- */
export type Feature = { id: "accounts" | "payment"; label: string; /** The part of Project defaults it lives in, and its switch there. */ sec: string; path: string; /** The value of that switch that means on. */ on: boolean; about: string; whenOff: string; needs: string[] };
const NEED_DB = "The website keeps its data in its own database (Host to External Services).";
const NEED_PUBLISH = "The website is published or pushed again after the switch changes.";
export function featuresOf(kind: FlowKind): Feature[] {
  const pay = (path: string, off: string): Feature => ({ id: "payment", label: "Payment", sec: "pay", path, on: false, about: "Customers pay online when they order, through the payment companies you have set up.", whenOff: `Off: customers still order, and ${off}. The payment companies keep their settings.`,
    needs: [NEED_DB, "At least one payment company (Razorpay, Cashfree, PhonePe, Stripe, PayPal or UPI) is switched on under Payments, with its keys saved.", "Prices are in a currency that company accepts (Razorpay, Cashfree, PhonePe and UPI: rupees only).", NEED_PUBLISH] });
  const acct = (who: string): Feature => ({ id: "accounts", label: "Login accounts", sec: "accounts", path: "account.on", on: true, about: `${who} sign in (or sign up) with a one-time code before checkout, and get “My account” with their orders. This is the Account journey.`, whenOff: `Off: ${who.toLowerCase()} order as guests; nobody is asked to sign in.`,
    needs: [NEED_DB, "A way to send the sign-in code: email sending set up, or WhatsApp / SMS (Connections).", "Project defaults → Customer accounts is switched on for this type (switching this on does that).", NEED_PUBLISH, "A website that can't send a code simply doesn't ask, so its checkout keeps working."] });
  return kind === "store" ? [acct("Shoppers"), pay("payments.off", "pay by cash on delivery")] : kind === "restaurant" ? [acct("Guests"), pay("ordering.pay.off", "pay on delivery, at the counter or at the table")] : kind === "business" ? [{ ...acct("Customers"), about: "Customers sign in with a one-time code and open “My account”: their orders, and documents shared both ways. This is the Account journey.", whenOff: "Off: there is no client area; customers order and enquire without signing in." }, pay("payments.off", "pay later (you contact them about paying)")] : [];
}
