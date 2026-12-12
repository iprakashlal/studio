/* Picaffectz business sites: selling (content.shop.on). The cart, the payment page and the Add to cart / Buy now buttons
   for products, services and packages marked "Sell online". Orders are saved in the site's database (listed under Enquiries
   in the admin page, as orders) and emailed to the customer and the owner. Online payment goes through the site's own
   payment accounts (kept by its database): Razorpay, Cashfree, PhonePe, Stripe, PayPal; UPI and Pay later need none.
   Copyright (c) Picaffectz. All rights reserved. */
(function () {
  "use strict";
  const GW = { razorpay: "rz", cashfree: "cf", phonepe: "pe", stripe: "st", paypal: "pp" };
  const GWNAME = { razorpay: "Razorpay", cashfree: "Cashfree", phonepe: "PhonePe", stripe: "Stripe", paypal: "PayPal", upi: "UPI", later: "Pay later" };
  const RZP_JS = "https://checkout.razorpay.com/v1/checkout.js";
  let X = null, CAN = null, mounted = false;
  const $ = (s, el) => (el || document).querySelector(s), $$ = (s, el) => [...(el || document).querySelectorAll(s)];
  const key = () => "biz-cart:" + location.pathname.replace(/[^/]*$/, "");
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode: the cart lasts this page */ } };
  const loadScript = (src) => new Promise((ok, no) => { if ($(`script[src="${src}"]`)) return ok(); const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  const vpaOk = (v) => /^[\w.\-]{2,256}@[a-zA-Z]{2,64}$/.test(String(v || "").trim());
  const hosted = () => !!(X.HOST && X.HOST.api && X.HOST.site);

  /* ---- the cart: [{ id, qty }] on this device; only what's still for sale counts ---- */
  let cart = [];
  const item = (id) => X.items.find((x) => x.id === id) || null;
  const max = () => Math.max(1, Number(X.C.shop.maxQty) || 10);
  function lines() {
    const L = cart.map((l) => ({ ...l, it: item(l.id) })).filter((l) => l.it);
    if (X.PREVIEW && !L.length && X.items[0]) return [{ id: X.items[0].id, qty: 1, it: X.items[0] }];
    return L;
  }
  /* Offers & coupons (content.coupons): a code typed or tapped in the cart comes off the goods, before tax. The site's
     database works it out again for an online payment. */
  const coupons = () => (Array.isArray(X.C.coupons) ? X.C.coupons : []).filter((c) => c && c.on !== false && String(c.code || "").trim() && +c.value > 0);
  const cpKey = () => "biz-coupon:" + location.pathname.replace(/[^/]*$/, "");
  const cpCode = () => String(load(cpKey(), "") || "").trim().toUpperCase();
  function couponFor(sub) {
    const code = cpCode(); if (!code || !coupons().length) return { code: "", disc: 0, bad: "" };
    const c = coupons().find((x) => String(x.code).trim().toUpperCase() === code);
    if (!c) return { code: "", disc: 0, bad: `“${code}” isn't a code we have right now.` };
    if (sub < (+c.min || 0)) return { code: "", disc: 0, bad: `${code} works on orders of ${X.money(+c.min)} or more.` };
    const d = Math.min(sub, c.kind === "flat" ? +c.value : Math.min((sub * +c.value) / 100, +c.max > 0 ? +c.max : Infinity));
    return { code, disc: Math.round(d * 100) / 100, bad: "" };
  }
  function totals(L) {
    const S = X.C.shop, gross = L.reduce((n, l) => n + l.it.price * l.qty, 0), pct = Number(S.taxPercent) || 0;
    const cp = couponFor(gross), sub = gross - cp.disc;
    const tax = pct ? (S.taxIncluded === false ? Math.round(sub * pct) / 100 : Math.round((sub - sub / (1 + pct / 100)) * 100) / 100) : 0;
    return { sub: gross, tax, add: S.taxIncluded === false ? tax : 0, total: Math.round((sub + (S.taxIncluded === false ? tax : 0)) * 100) / 100, pct, ...(cp.disc ? { code: cp.code, disc: cp.disc } : {}), cpBad: cp.bad };
  }
  /** The coupon box beside the summary: a code to type, or one of the active codes to tap. */
  function couponBox(t) {
    const cps = coupons(); if (!cps.length) return "";
    const on = t.code || "";
    return `<div class="sell-cp"><label for="sell-cp-code">Coupon code</label>
      <div class="sell-cp-in"><input id="sell-cp-code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Enter a code" value="${X.esc(on || cpCode())}">${on ? `<button type="button" class="btn sec" data-cp="off">Remove</button>` : `<button type="button" class="btn sec" data-cp="apply">Apply</button>`}</div>
      ${on ? `<p class="sell-cp-ok" role="status">${X.esc(on)} applied: you save ${X.esc(X.money(t.disc))}.</p>` : t.cpBad ? `<p class="sell-cp-bad" role="alert">${X.esc(t.cpBad)}</p>` : ""}
      ${on ? "" : `<ul class="sell-cp-list" aria-label="Offers">${cps.map((c) => { const k = String(c.code).trim().toUpperCase(); return `<li><button type="button" data-cp="use" data-code="${X.esc(k)}"><b>${X.esc(k)}</b><span>${X.esc(c.note || (c.kind === "flat" ? X.money(+c.value) + " off" : c.value + "% off") + (+c.min > 0 ? ` on orders of ${X.money(+c.min)} or more` : ""))}</span></button></li>`; }).join("")}</ul>`}</div>`;
  }
  /** A coupon applied, changed or removed: the summary and the box are drawn again (the payment form keeps what was typed). */
  function cpSet(code) {
    save(cpKey(), String(code || "").trim().toUpperCase().slice(0, 30));
    if ($("#sell-cart")) return drawCart();
    const t = totals(lines()), rows = $("#sell-pay .sell-rows"), box = $("#sell-pay .sell-cpbox"), go = $("#sell-form button[type=submit]");
    if (rows) rows.outerHTML = sumRows(t); if (box) box.innerHTML = couponBox(t); if (go && !go.disabled) go.textContent = `${X.C.shop.button || "Place order"} · ${X.money(t.total)}`;
  }
  function wireCp(el) {
    el.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-cp]"); if (!b) return; const a = b.getAttribute("data-cp"); if (a === "off") cpSet(""); else if (a === "use") cpSet(b.getAttribute("data-code")); else { const i = $("#sell-cp-code"); cpSet(i ? i.value : ""); } });
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target && e.target.id === "sell-cp-code") { e.preventDefault(); cpSet(e.target.value); } });
  }
  const keep = () => { save(key(), cart); badge(); };
  function add(id, qty, quiet) {
    const it = item(id); if (!it) return;
    const l = cart.find((x) => x.id === id);
    if (l) l.qty = Math.min(max(), l.qty + qty); else cart.push({ id, qty: Math.min(max(), qty) });
    keep(); if (!quiet) X.toast(`${X.esc(it.name)} added. <a href="${X.PAGES.cart}">${X.esc(X.C.shop.cartLabel || "Cart")}</a>`);
  }
  function badge() {
    const n = lines().reduce((a, l) => a + l.qty, 0);
    $$("[data-cart]").forEach((a) => { let b = $(".nav-cart-n", a); if (!b) { b = document.createElement("span"); b.className = "nav-cart-n"; a.appendChild(b); } b.textContent = n ? String(n) : ""; b.hidden = !n || X.PREVIEW && !cart.length; a.setAttribute("aria-label", `${X.C.shop.cartLabel || "Cart"}${n ? `, ${n} item${n === 1 ? "" : "s"}` : ""}`); });
  }

  /* ---- the cart page ---- */
  function drawCart() {
    const el = $("#sell-cart"); if (!el) return;
    if (!el.dataset.cpw) { el.dataset.cpw = "1"; wireCp(el); }
    const L = lines(), t = totals(L), S = X.C.shop;
    if (!L.length) { el.innerHTML = `<div class="sell-empty"><p>Your ${X.esc((S.cartLabel || "cart").toLowerCase())} is empty.</p><a class="btn pri" href="${X.PAGES.home}">Continue browsing</a></div>`; return; }
    el.innerHTML = `<div class="sell-grid"><ul class="sell-lines" aria-label="In your ${X.esc((S.cartLabel || "cart").toLowerCase())}">${L.map((l) => `<li class="sell-line" data-id="${X.esc(l.id)}">
        ${l.it.pic ? `<img src="${X.esc(l.it.pic)}" alt="" loading="lazy">` : `<span class="sell-ph" aria-hidden="true">${X.esc(l.it.name.slice(0, 1))}</span>`}
        <div class="sell-l-main"><a href="${X.esc(l.it.url)}" class="sell-l-name">${X.esc(l.it.name)}</a><span class="sell-l-kind">${l.it.kind === "service" ? "Service" : l.it.kind === "package" ? "Package" : "Product"} · ${X.esc(X.money(l.it.price))}</span></div>
        <div class="sell-qty" role="group" aria-label="How many of ${X.esc(l.it.name)}"><button type="button" data-q="-1" aria-label="One less">−</button><span aria-live="polite">${l.qty}</span><button type="button" data-q="1" aria-label="One more"${l.qty >= max() ? " disabled" : ""}>+</button></div>
        <b class="sell-l-sum">${X.esc(X.money(l.it.price * l.qty))}</b>
        <button type="button" class="sell-rm" data-rm aria-label="Remove ${X.esc(l.it.name)}">×</button></li>`).join("")}</ul>
      <aside class="sell-sum card">${sumRows(t)}<div class="sell-cpbox">${couponBox(t)}</div><a class="btn pri sell-go" href="${X.PAGES.pay}">${X.esc(S.checkout || "Continue to payment")}</a>${S.delivery ? `<p class="sell-note">${X.esc(S.delivery)}</p>` : ""}</aside></div>`;
    $$(".sell-line", el).forEach((li) => {
      const id = li.dataset.id;
      $$("[data-q]", li).forEach((b) => b.addEventListener("click", () => { const l = cart.find((x) => x.id === id) || (X.PREVIEW ? null : null); if (!l) return; l.qty += +b.dataset.q; if (l.qty < 1) cart = cart.filter((x) => x !== l); else l.qty = Math.min(max(), l.qty); keep(); drawCart(); }));
      $("[data-rm]", li).addEventListener("click", () => { cart = cart.filter((x) => x.id !== id); keep(); drawCart(); });
    });
  }
  const sumRows = (t) => `<dl class="sell-rows"><div><dt>Subtotal</dt><dd>${X.esc(X.money(t.sub))}</dd></div>${t.disc ? `<div class="sell-cp-row"><dt>Coupon ${X.esc(t.code)}</dt><dd>− ${X.esc(X.money(t.disc))}</dd></div>` : ""}${t.pct ? `<div><dt>${X.esc(X.C.shop.taxLabel || "Tax")} ${t.pct}%${X.C.shop.taxIncluded === false ? "" : " (included)"}</dt><dd>${X.esc(X.money(t.tax))}</dd></div>` : ""}<div class="sell-total"><dt>Total</dt><dd>${X.esc(X.money(t.total))}</dd></div></dl>`;

  /* ---- the payment page ---- */
  const P = () => X.C.payments || {};
  function methods() {
    const p = P(), out = [], db = (k) => (k === "razorpay" ? !!(CAN && CAN.rz) : !!(CAN && (CAN.pg || []).includes(GW[k])));
    const cur = String(X.C.shop.currency || "INR").toUpperCase(), inr = cur === "INR";
    // Online payment switched off for this site (payments.off): orders are still taken, and paid for later.
    if (p.off) return [{ id: "later", label: X.C.shop.payLaterLabel || "Pay later (we'll contact you)", desc: "Place the order now; we'll be in touch about paying." }];
    if (p.upi && p.upi.enabled && vpaOk(p.upi.vpa) && inr) out.push({ id: "upi", label: p.upi.label || "UPI", desc: "Pay with your UPI app, then enter the payment's reference number." });
    for (const k of ["razorpay", "cashfree", "phonepe", "stripe", "paypal"]) {
      const m = p[k]; if (!m || !m.enabled || !(X.PREVIEW || db(k))) continue;
      if (["razorpay", "cashfree", "phonepe"].includes(k) && !inr) continue; if (k === "paypal" && inr) continue;
      out.push({ id: k, label: m.label || GWNAME[k], desc: k === "razorpay" ? "Card, UPI, netbanking or wallet, in Razorpay's secure window." : `You pay on ${GWNAME[k]}'s secure page and come back here.` });
    }
    if (X.C.shop.payLater || !out.length) out.push({ id: "later", label: X.C.shop.payLaterLabel || "Pay later (we'll contact you)", desc: out.length ? "Place the order now; we'll be in touch about paying." : "Online payment isn't set up yet: place the order and we'll contact you about paying." });
    return out;
  }
  function drawPay(err) {
    const el = $("#sell-pay"); if (!el) return;
    if (!el.dataset.cpw) { el.dataset.cpw = "1"; wireCp(el); }
    const L = lines(), t = totals(L), S = X.C.shop, M = methods(), me = load("biz-me", {});
    if (!L.length) { el.innerHTML = `<div class="sell-empty"><p>Nothing to pay for yet.</p><a class="btn pri" href="${X.PAGES.home}">Continue browsing</a></div>`; return; }
    const cw = X.consentWords(S.consent);
    el.innerHTML = `<form class="sell-grid" id="sell-form" novalidate>
      <div class="sell-form card form">
        <h2 class="h3">Your details</h2>
        <div class="row2"><label class="fld"><span>Name <i aria-hidden="true">*</i></span><input name="name" autocomplete="name" required value="${X.esc(me.name || "")}"></label>
        <label class="fld"><span>Email <i aria-hidden="true">*</i></span><input name="email" type="email" autocomplete="email" required value="${X.esc(me.email || "")}"></label></div>
        ${S.askPhone !== false ? `<label class="fld"><span>Phone${S.needPhone ? ' <i aria-hidden="true">*</i>' : ""}</span><input name="phone" type="tel" autocomplete="tel" ${S.needPhone ? "required" : ""} value="${X.esc(me.phone || "")}"></label>` : ""}
        ${S.askAddress ? `<label class="fld"><span>Address</span><textarea name="address" rows="2" autocomplete="street-address">${X.esc(me.address || "")}</textarea></label>` : ""}
        ${S.notes !== false ? `<label class="fld"><span>Notes (optional)</span><textarea name="notes" rows="2"></textarea></label>` : ""}
        <h2 class="h3">How you'd like to pay</h2>
        <div class="sell-methods" role="radiogroup" aria-label="How you'd like to pay">${M.map((m, i) => `<label class="sell-m"><input type="radio" name="method" value="${m.id}"${i ? "" : " checked"}><span><b>${X.esc(m.label)}</b><small>${X.esc(m.desc)}</small></span></label>`).join("")}</div>
        <input name="website" tabindex="-1" autocomplete="off" class="hp-f" aria-hidden="true">
        ${cw ? `<label class="consent"><input type="checkbox" name="consent" required> <span>${X.esc(cw)}</span></label>` : ""}
        <p class="form-msg${err ? " bad" : ""}" id="sell-err" role="alert">${err ? X.esc(err) : ""}</p>
      </div>
      <aside class="sell-sum card"><h2 class="h3">Your order</h2><ul class="sell-mini">${L.map((l) => `<li><span>${l.qty} × ${X.esc(l.it.name)}</span><b>${X.esc(X.money(l.it.price * l.qty))}</b></li>`).join("")}</ul>${sumRows(t)}<div class="sell-cpbox">${couponBox(t)}</div>
        <button class="btn pri sell-go" type="submit">${X.esc(S.button || "Place order")} · ${X.esc(X.money(t.total))}</button>${S.delivery ? `<p class="sell-note">${X.esc(S.delivery)}</p>` : ""}<a class="link sell-back" href="${X.PAGES.cart}">← ${X.esc(S.cartLabel || "Cart")}</a></aside></form>`;
    $("#sell-form").addEventListener("submit", place);
  }
  const newNo = () => (String(X.C.shop.orderPrefix || "ORD").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || "ORD") + "-" + Date.now().toString(36).toUpperCase().slice(-6) + Math.floor(Math.random() * 36).toString(36).toUpperCase();
  const say = (t) => { const e = $("#sell-err"); if (e) { e.className = "form-msg bad"; e.textContent = t; e.scrollIntoView({ block: "center" }); } $$("#sell-form button[type=submit]").forEach((b) => { b.disabled = false; }); };
  function orderOf(f) {
    const d = Object.fromEntries(new FormData(f).entries()), L = lines(), t = totals(L), m = methods().find((x) => x.id === d.method) || methods()[0];
    return { no: newNo(), c: { name: String(d.name || "").trim(), email: String(d.email || "").trim(), phone: String(d.phone || "").trim(), address: String(d.address || "").trim(), notes: String(d.notes || "").trim() },
      L: L.map((l) => ({ id: l.id, qty: l.qty, name: l.it.name, price: l.it.price })), t, method: m.id, methodLabel: m.label, consent: d.consent ? "Agreed on " + new Date().toISOString() + ": " + X.consentWords(X.C.shop.consent) : "" };
  }
  const dataOf = (o) => ({ ...(o.consent ? { consent: o.consent } : {}), type: "Order", order_no: o.no, name: o.c.name, email: o.c.email, phone: o.c.phone, mode: "Online order", address: o.c.address,
    items: o.L.map((i) => `${i.qty} × ${i.name} = ${X.money(i.price * i.qty)}`).join("\n"), ...(o.t.disc ? { coupon: `${o.t.code}: − ${X.money(o.t.disc)}` } : {}), total: X.money(o.t.total),
    payment: o.utr ? "UPI, paid before ordering" : o.rz || o.pg ? `Paid online (${GWNAME[o.method]})` : o.methodLabel, utr: o.utr || "", notes: o.c.notes,
    ...(o.rz ? { rz_order: o.rz.razorpay_order_id, rz_payment: o.rz.razorpay_payment_id, rz_sig: o.rz.razorpay_signature } : {}), ...(o.pg ? { pay_gw: o.pg.gw, pay_ref: o.pg.ref } : {}),
    message: `Order ${o.no}: ${o.L.map((i) => `${i.qty} × ${i.name}`).join(", ")}. Total ${X.money(o.t.total)}.` });
  const cartOf = (o) => ({ items: o.L.map((i) => ({ id: i.id, qty: i.qty, opt: "" })), coupon: (o.t && o.t.code) || "" });
  const send = (o) => fetch(X.HOST.api + "/enquire/" + encodeURIComponent(X.HOST.site), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ page: X.PAGES.pay, data: dataOf(o), cart: cartOf(o) }) });
  async function place(e) {
    e.preventDefault();
    const f = e.currentTarget, btn = $("button[type=submit]", f);
    if (f.website && f.website.value) return;
    const bad = [...f.querySelectorAll("[required]")].find((i) => (i.type === "checkbox" ? !i.checked : !String(i.value).trim()) || (i.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(i.value)));
    if (bad) { say(bad.type === "email" ? "Please enter a valid email address: your order is delivered there." : bad.type === "checkbox" ? "Please tick the box to agree." : "Please fill in the required fields."); bad.focus(); return; }
    const o = orderOf(f); save("biz-me", { name: o.c.name, email: o.c.email, phone: o.c.phone, address: o.c.address });
    if (X.PREVIEW) { say("Preview: orders and payments work on the live site."); return; }
    if (!hosted()) { say("This site can't take orders yet: its database isn't connected. Please contact us another way."); return; }
    btn.disabled = true; btn.textContent = "Working…";
    if (o.method === "upi") return upiFirst(o);
    if (GW[o.method]) return gateway(o);
    finish(o);
  }
  async function finish(o) {
    try {
      const r = await send(o), j = await r.json().catch(() => null);
      if (!r.ok) return say((j && j.error) || "The order couldn't be placed. Please try again.");
      cart = []; keep(); save(cpKey(), ""); save("biz-last", { no: o.no, at: Date.now(), total: o.t.total, email: o.c.email, paid: !!(o.rz || o.pg || o.utr), items: o.L.map((i) => `${i.qty} × ${i.name}`) });
      history.replaceState(null, "", X.PAGES.pay + "?done=" + encodeURIComponent(o.no)); done();
    } catch (x) { say("We couldn't reach the shop just now. Check your connection and try again; nothing was charged twice."); }
  }
  function done() {
    const el = $("#sell-pay"), last = load("biz-last", null); if (!el) return;
    const S = X.C.shop;
    el.innerHTML = `<div class="sell-done card" role="status"><span class="sell-tick" aria-hidden="true">✓</span><h2 class="h2">${X.esc(S.doneTitle || "Order placed")}</h2>
      <p>${X.esc(S.success || "Thank you! Your order is placed. We've emailed you the details.")}</p>
      ${last ? `<p class="sell-no">Order <b>${X.esc(last.no)}</b> · ${X.esc(X.money(last.total))}${last.paid ? " · paid" : ""}</p><ul class="sell-mini">${(last.items || []).map((x) => `<li>${X.esc(x)}</li>`).join("")}</ul>${last.email ? `<p class="sell-note">The confirmation goes to <b>${X.esc(last.email)}</b>.</p>` : ""}` : ""}
      <a class="btn pri" href="${X.PAGES.home}">Back to the site</a></div>`;
  }
  /* Online payment through the site's own account (its database starts it and checks it). */
  async function gateway(o) {
    const g = GW[o.method];
    try {
      const r = await fetch(X.HOST.api + "/pay/" + g + "/" + encodeURIComponent(X.HOST.site), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ back: location.origin + location.pathname, order_no: o.no, total: o.t.total, name: o.c.name, email: o.c.email, phone: o.c.phone, items: cartOf(o).items, coupon: cartOf(o).coupon }) });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j || !(j.order_id || j.go || j.session)) return say((j && j.error) || "Online payment couldn't start. Please try again, or choose another way to pay.");
      if (g === "rz") {
        await loadScript(RZP_JS);
        (() => { /* a dark, blurred backdrop behind Razorpay's checkout, removed when the checkout closes */ let b = document.getElementById("rz-blur"); if (!b) { b = document.createElement("div"); b.id = "rz-blur"; b.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:rgba(6,8,18,.45);-webkit-backdrop-filter:blur(12px) saturate(1.1);backdrop-filter:blur(12px) saturate(1.1)"; document.body.appendChild(b); } const t0 = Date.now(); let seen = false; const iv = setInterval(() => { const c = document.querySelector(".razorpay-container"), on = !!c && getComputedStyle(c).display !== "none"; if (on) { seen = true; const z = parseInt(getComputedStyle(c).zIndex, 10); if (z > 1) b.style.zIndex = String(z - 1); } else if (seen || Date.now() - t0 > 20000) { clearInterval(iv); b.remove(); } }, 250); })(); new window.Razorpay({ theme: { backdrop_color: "rgba(6,8,18,0.55)" }, key: j.key, order_id: j.order_id, amount: j.amount, currency: j.currency, name: j.name || X.C.brand.name, description: "Order " + o.no, prefill: { name: o.c.name, email: o.c.email || undefined, contact: o.c.phone || undefined }, notes: { order_no: o.no },
          handler: (resp) => { o.rz = resp; finish(o); }, modal: { ondismiss: () => say("The payment wasn't completed, so the order isn't placed yet. You can try again.") } }).open();
        return;
      }
      save("biz-pend", { o, ref: j.ref, at: Date.now() });
      if (g === "cf") { await loadScript("https://sdk.cashfree.com/js/v3/cashfree.js"); window.Cashfree({ mode: j.mode }).checkout({ paymentSessionId: j.session, redirectTarget: "_self" }); }
      else location.href = j.go;
    } catch (x) { say("Online payment couldn't open. Check your connection and try again, or choose another way to pay."); }
  }
  /* Back from a gateway's page: the waiting order goes with the payment's reference; the database asks the gateway. */
  function cameBack() {
    let q; try { q = new URLSearchParams(location.search); } catch (e) { return false; }
    if (q.get("done")) { done(); return true; }
    const gw = q.get("paid"), no = q.get("o"), pend = load("biz-pend", null); if (!gw || !no) return false;
    history.replaceState(null, "", X.PAGES.pay);
    if (!pend || !pend.o || pend.o.no !== no || GW[pend.o.method] !== gw) return false;
    drawPay();
    if (q.get("x")) { save("biz-pend", null); say("The payment wasn't completed, so the order isn't placed yet. You can try again."); return true; }
    const o = pend.o; o.pg = { gw, ref: pend.ref };
    const e = $("#sell-err"); if (e) { e.className = "form-msg"; e.textContent = "Confirming your payment…"; }
    send(o).then(async (r) => {
      const j = await r.json().catch(() => null);
      if (r.status === 502) return say((j && j.error) || "We couldn't confirm the payment just now. Reload this page in a moment; your order is kept.");
      save("biz-pend", null);
      if (!r.ok) return say((j && j.error) || "The payment wasn't completed, so the order isn't placed yet. You can try again.");
      cart = []; keep(); save(cpKey(), ""); save("biz-last", { no: o.no, at: Date.now(), total: o.t.total, email: o.c.email, paid: true, items: o.L.map((i) => `${i.qty} × ${i.name}`) });
      history.replaceState(null, "", X.PAGES.pay + "?done=" + encodeURIComponent(o.no)); done();
    }).catch(() => say("We couldn't confirm the payment just now. Check your connection and reload this page; your order is kept."));
    return true;
  }
  /* UPI: the customer pays first in their UPI app (the amount filled in), then gives the payment's reference number. */
  function upiFirst(o) {
    const u = P().upi, amt = o.t.total.toFixed(2), link = `upi://pay?pa=${encodeURIComponent(u.vpa.trim())}&pn=${encodeURIComponent(u.payeeName || X.C.brand.name || "")}&am=${amt}&cu=INR&tn=${encodeURIComponent("Order " + o.no)}`;
    const d = document.createElement("div"); d.className = "sell-modal"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", "Pay with UPI");
    d.innerHTML = `<form class="card form"><h2 class="h3">Pay ${X.esc(X.money(o.t.total))} with UPI</h2><p>To <b>${X.esc(u.vpa)}</b>${u.payeeName ? ` (${X.esc(u.payeeName)})` : ""}. Open your UPI app, pay, then enter the payment's reference number (UTR) below.</p>
      <a class="btn sec" href="${X.esc(link)}">Open my UPI app</a>
      <label class="fld"><span>Reference number (UTR)</span><input name="utr" inputmode="numeric" autocomplete="off" required pattern="[0-9A-Za-z]{6,30}"></label>
      <p class="form-msg" role="alert"></p><div class="sell-row"><button type="button" class="btn sec" data-x>Cancel</button><button type="submit" class="btn pri">I've paid · place the order</button></div></form>`;
    document.body.appendChild(d);
    const close = () => { d.remove(); $$("#sell-form button[type=submit]").forEach((b) => { b.disabled = false; b.textContent = `${X.C.shop.button || "Place order"} · ${X.money(o.t.total)}`; }); };
    $("[data-x]", d).addEventListener("click", close);
    d.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    $("form", d).addEventListener("submit", (e) => { e.preventDefault(); const v = String($("input", d).value || "").trim(); if (!/^[0-9A-Za-z]{6,30}$/.test(v)) { $(".form-msg", d).className = "form-msg bad"; $(".form-msg", d).textContent = "Enter the reference number from your UPI app (6 to 30 letters or digits)."; return; } o.utr = v; d.remove(); finish(o); });
    $("input", d).focus();
  }

  /* ---- buttons on every page ---- */
  function wire() {
    document.addEventListener("click", (e) => {
      const a = e.target.closest && e.target.closest("[data-add],[data-buy]"); if (!a) return;
      e.preventDefault();
      if (a.dataset.add) add(a.dataset.add, 1);
      else { const id = a.dataset.buy; if (!cart.some((x) => x.id === id)) add(id, 1, true); keep(); location.href = X.PAGES.pay; }
    });
  }
  function askCan() {
    if (X.PREVIEW || !hosted()) { CAN = { rz: "", pg: [] }; return Promise.resolve(); }
    return fetch(X.HOST.api + "/site/" + encodeURIComponent(X.HOST.site) + "/can", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => { CAN = j ? { rz: String(j.rz || ""), pg: Array.isArray(j.pg) ? j.pg : [] } : { rz: "", pg: [] }; }).catch(() => { CAN = { rz: "", pg: [] }; });
  }
  window.SiteSell = {
    /** Count the cart again (a cart link was drawn after the page). */
    badge() { if (X) badge(); },
    mount(x) {
      X = x; cart = load(key(), []).filter((l) => l && typeof l.id === "string" && +l.qty > 0).map((l) => ({ id: l.id, qty: Math.min(max(), Math.floor(+l.qty)) }));
      if (!mounted) { mounted = true; wire(); }
      badge();
      if (X.PAGE === "cart") drawCart();
      if (X.PAGE === "pay") { const el = $("#sell-pay"); if (el) el.innerHTML = `<p class="soft">Loading…</p>`; askCan().then(() => { if (!cameBack()) drawPay(); }); }
    },
  };
})();
