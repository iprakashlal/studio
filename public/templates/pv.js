/* Studio only (taken out of every published site): a project's preview link, as a real page.
   #/preview/<key> in the Studio forwards to <template>/index.html?pv=<key>. This script then answers the page's own
   request for content.json with the project's draft as last saved (from the Studio's database), with its pictures,
   so the site runs full width at the top of the window, like the published one. It does nothing anywhere else. */
(function () {
  try {
    if (window.name === "cms-preview") return;
    var K = "studio-pv", dir = location.pathname.replace(/[^/]*$/, ""), q = new URLSearchParams(location.search), t = q.get("pv");
    var ok = function (s) { return /^[a-f0-9]{32}$/.test(s || ""); };
    if (ok(t)) { try { sessionStorage.setItem(K, t); } catch (e) {} }
    else {
      // Another page of the same site, reached from a preview page: still the preview.
      var s = null; try { s = sessionStorage.getItem(K); } catch (e) {}
      var r = document.referrer || "";
      if (!ok(s) || r.indexOf(location.origin + dir) !== 0 || r.indexOf("pv=") < 0) return;
      t = s;
      try { var u = new URL(location.href); u.searchParams.set("pv", t); history.replaceState(history.state, "", u.pathname + u.search + u.hash); } catch (e) {}
    }
    var m = document.createElement("meta"); m.name = "robots"; m.content = "noindex, nofollow"; document.head.appendChild(m);
    var of = window.fetch.bind(window), api = "";
    var fix = function (o, base) {
      if (!o || typeof o !== "object") return o;
      if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) fix(o[i], base); return o; }
      if (typeof o.path === "string" && /^assets\/uploads\//.test(o.path)) { o.url = base + o.path.split("/").map(encodeURIComponent).join("/"); delete o.path; }
      for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) fix(o[k], base);
      return o;
    };
    var load = of("../../studio.config.json", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (c) { if (!c || c.kind !== "cloudflare" || !c.api) throw new Error("none"); api = String(c.api).replace(/\/+$/, ""); return of(api + "/pv/" + t, { cache: "no-store" }); })
      .then(function (r) { if (!r.ok) throw new Error(r.status === 410 ? "off" : "none"); return r.json(); })
      .then(function (j) {
        var c = fix(j.content || {}, api + "/pv/" + t + "/f/");
        // The Studio's "Powered by" badge look, as a published site gets it in assets/badge.js.
        if (c.__studioBadge && typeof c.__studioBadge === "object") window.SITE_BADGE = c.__studioBadge;
        delete c.__studioBadge;
        // The preview shows the site itself, never its maintenance page.
        if (c.maintenance && typeof c.maintenance === "object") c.maintenance = Object.assign({}, c.maintenance, { on: false });
        if (j.name) document.title = j.name + " · Preview";
        return JSON.stringify(c);
      });
    var said = false, stop = function (e) {
      if (said) return; said = true;
      var msg = e && e.message === "off" ? "This preview link is turned off." : "This preview link doesn't work. Ask for a new one.";
      var show = function () { document.title = "Preview"; document.body.style.cssText = "margin:0;background:#fff"; document.body.innerHTML = '<div style="min-height:100vh;display:grid;place-items:center;font:16px system-ui,sans-serif;background:#fff;color:#111827;padding:24px;text-align:center"><div><span style="display:inline-grid;place-items:center;width:56px;height:56px;border-radius:10px;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.15)"><img src="../studio-mark.svg" alt="" style="height:44px;width:auto;display:block"></span><h1 style="font-size:20px;margin:16px 0 8px">Preview</h1><p role="alert" style="margin:0;color:#4b5563">' + msg + "</p></div></div>"; };
      if (document.body) show(); else addEventListener("DOMContentLoaded", show);
    };
    load.catch(stop);
    var own = dir + "content.json";
    window.fetch = function (u, o) {
      var s = typeof u === "string" ? u : u && u.url ? u.url : String(u || "");
      var p = ""; try { p = new URL(s, location.href).pathname; } catch (e) {}
      if (p !== own) return of(u, o);
      return load.then(function (txt) { return new Response(txt, { status: 200, headers: { "content-type": "application/json" } }); }, function () { return new Promise(function () {}); });
    };
    // Links to the site's other pages keep the preview.
    document.addEventListener("click", function (e) {
      var a = e.target && e.target.closest && e.target.closest("a[href]"); if (!a) return;
      try { var u = new URL(a.getAttribute("href"), location.href); if (u.origin !== location.origin || u.pathname.indexOf(dir) !== 0 || u.pathname === location.pathname && u.hash) return; if (!/\.html$|\/$/.test(u.pathname)) return; u.searchParams.set("pv", t); a.href = u.href; } catch (e2) {}
    }, true);
  } catch (e) {}
})();
