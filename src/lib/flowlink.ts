// How a flow reaches sites. A connected journey is not a second set of switches: its steps ARE the Studio's Project
// defaults for that website type (the same values Settings → Project defaults shows), which sites already follow when
// they are opened, published or rebuilt by Push updates, unless a site's own admin switched that section off.
// So saving a connected flow writes those defaults, and opening the flows page reads them back: one truth, two views.
//
// Connected so far: Store → Purchase.
//   Delivery address        ↔ checkout.askAddress            (Project defaults → Checkout rules)
//   Order notes             ↔ checkout.askNotes
//   Verify phone or email   ↔ checkout.verifyPhone / checkout.verifyEmail
//   Abandoned-cart reminder ↔ recovery.on
//   Payment "only when they pay online" ↔ payments.cod.enabled (Project defaults → Payment config)
//   The order of Contact details, Delivery address, Order notes and Payment ↔ checkout.order (the shop's script lays the
//   checkout form out in that order)
// Always part of a shop (not switches): Cart, Contact details, Payment, Thank-you message, Tell you about the order.
// Not connected yet: Sign in, Email the customer.
import type { Flow, FlowKind, Journey } from "./flows";
import { getP, setP } from "./util";

export const isLinked = (kind: FlowKind, j: Journey) => kind === "store" && j === "purchase";
/** A step's standing on sites: "live" follows the flow, "fixed" is always there, "later" is not connected yet. */
export function stepLink(kind: FlowKind, j: Journey, k: string): "live" | "fixed" | "later" {
  if (!isLinked(kind, j)) return "later";
  return ["address", "notes", "verify", "remind"].includes(k) ? "live" : ["cart", "contact", "pay", "thanks", "tellme"].includes(k) ? "fixed" : "later";
}
const SWITCH: Record<string, string> = { address: "checkout.askAddress", notes: "checkout.askNotes", remind: "recovery.on" };
/** The parts of the checkout form whose order a shop follows, in their usual order. */
const PARTS = ["contact", "address", "notes", "pay"];
const partsOf = (order: unknown) => { const o = String(order || "").split(",").map((x) => x.trim()).filter((k, i, a) => PARTS.includes(k) && a.indexOf(k) === i); return [...o, ...PARTS.filter((k) => !o.includes(k))]; };
const on = (v: any, p: string) => getP(v, p) === true || getP(v, p) === "true";

/** The flow as the Studio's defaults have it: a connected step is in the flow exactly when its switch is on (put back at
 *  its usual place when it was missing), and Payment waits on "they pay online" exactly when pay on delivery is offered. */
export function flowFromDefaults(flow: Flow, standard: Flow, checkout: any, pay: any): Flow {
  let steps = flow.steps.map((s) => ({ ...s }));
  const want: Record<string, boolean> = { address: on(checkout, SWITCH.address), notes: on(checkout, SWITCH.notes), remind: on(checkout, SWITCH.remind), verify: on(checkout, "checkout.verifyPhone") || on(checkout, "checkout.verifyEmail") };
  const usual = ["cart", "signin", "contact", "verify", "address", "notes", "pay", "thanks", "tellme", "mailcust", "remind"];
  for (const k of Object.keys(want)) {
    const has = steps.some((s) => s.k === k);
    if (has && !want[k]) steps = steps.filter((s) => s.k !== k);
    if (!has && want[k]) { const after = usual.slice(0, usual.indexOf(k)).reverse().find((x) => steps.some((s) => s.k === x)); const at = after ? steps.findIndex((s) => s.k === after) + 1 : 0; steps.splice(at, 0, { k }); }
  }
  for (const k of ["cart", "contact", "pay", "thanks", "tellme"]) if (!steps.some((s) => s.k === k) && standard.steps.some((s) => s.k === k) && !(k === "contact" && steps.some((s) => s.k === "signin"))) { const after = usual.slice(0, usual.indexOf(k)).reverse().find((x) => steps.some((s) => s.k === x)); steps.splice(after ? steps.findIndex((s) => s.k === after) + 1 : 0, 0, { k }); }
  // the four parts of the form, in the order the defaults give
  const seats = steps.map((s, i) => (PARTS.includes(s.k) ? i : -1)).filter((i) => i >= 0), inOrder = partsOf(getP(checkout, "checkout.order")).filter((k) => steps.some((s) => s.k === k));
  const moved = inOrder.map((k) => steps.find((s) => s.k === k)!); seats.forEach((at, n) => { steps[at] = moved[n]; });
  steps = steps.map((s) => (s.k === "pay" ? (on(pay, "payments.cod.enabled") ? { k: "pay", when: "online" } : { k: "pay" }) : s));
  return { steps };
}
/** Writes a flow into copies of the defaults it is connected to. Only the connected switches are touched. */
export function flowToDefaults(flow: Flow, checkout: any, pay: any): { checkout: any; pay: any } {
  const c = JSON.parse(JSON.stringify(checkout ?? {})), p = JSON.parse(JSON.stringify(pay ?? {})), has = (k: string) => flow.steps.some((s) => s.k === k);
  for (const k of Object.keys(SWITCH)) setP(c, SWITCH[k], has(k));
  if (!has("verify")) { setP(c, "checkout.verifyPhone", false); setP(c, "checkout.verifyEmail", false); }
  else if (!on(c, "checkout.verifyPhone") && !on(c, "checkout.verifyEmail")) setP(c, "checkout.verifyEmail", true); // the email code needs no WhatsApp or SMS account
  // the order of the form's parts: as in the flow; a part not in the flow keeps its usual place after the one before it
  const mine = flow.steps.map((s) => s.k).filter((k) => PARTS.includes(k));
  for (const k of PARTS) if (!mine.includes(k)) { const before = PARTS.slice(0, PARTS.indexOf(k)).reverse().find((x) => mine.includes(x)); mine.splice(before ? mine.indexOf(before) + 1 : 0, 0, k); }
  if (mine.join() === PARTS.join()) { if (c.checkout && "order" in c.checkout) delete c.checkout.order; } else setP(c, "checkout.order", mine.join(","));
  setP(p, "payments.cod.enabled", flow.steps.find((s) => s.k === "pay")?.when === "online");
  return { checkout: c, pay: p };
}
