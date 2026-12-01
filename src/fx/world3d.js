/* 3D worlds (content.theme.world → html[data-world], with html[data-look=world]): a real-time 3D place behind the page —
   a city, a home, a café, a studio desk, hills, the sea, mountains, a workshop, a shop, a gym, a clinic, a library, a stage,
   a garden or space — drawn with three.js in the site's own colours, at day, dusk or night. The camera travels through it as
   the visitor scrolls, leans with the mouse (or the phone's tilt), and labelled spots in the world jump to the page's sections.
   A still picture of the world when the visitor asks for less motion, and a plain gradient when the browser can't draw 3D.
   Source of truth: src/fx/world3d.js (synced to the templates as assets/world3d.js; three.js is assets/three.min.js, MIT). */
(function () {
  "use strict";
  if (typeof document === "undefined" || window.SiteWorld) return;
  var H = document.documentElement, ME = document.currentScript, BASE = ME && ME.src ? ME.src.replace(/[^/]*$/, "") : "assets/";
  var STILL = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var PHONE = window.matchMedia && matchMedia("(max-width: 760px), (pointer: coarse)").matches;
  var css = function (n) { var v = getComputedStyle(H).getPropertyValue(n).trim(); return /^#|^rgb/.test(v) ? v : ""; };

  /* ---------------- small helpers ---------------- */
  var T, rnd = (function () { var s = 7; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();
  function col(c) { return new T.Color(c); }
  function mix(a, b, t) { return col(a).lerp(col(b), t); }
  function mat(c, o) { o = o || {}; var p = { color: col(c), roughness: o.r == null ? 0.8 : o.r, metalness: o.m || 0, flatShading: true }; if (o.e) { p.emissive = col(o.e); p.emissiveIntensity = o.ei == null ? 1 : o.ei; } if (o.op != null) { p.transparent = true; p.opacity = o.op; } return new T.MeshStandardMaterial(p); }
  /** Many copies of one shape in one draw: items are [x, y, z, sx, sy, sz, colour?]; y is the bottom of each copy. */
  function inst(g, geo, m, items) {
    var im = new T.InstancedMesh(geo, m, items.length), o = new T.Object3D(), c = new T.Color();
    items.forEach(function (it, i) { o.position.set(it[0], it[1] + (it[4] || 1) / 2, it[2]); o.scale.set(it[3] || 1, it[4] || 1, it[5] || 1); o.rotation.set(0, it[7] || 0, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (it[6] && im.setColorAt) im.setColorAt(i, c.set(it[6])); });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; g.add(im); return im;
  }
  function box(g, w, h, d, c, x, y, z, o) { var m = new T.Mesh(new T.BoxGeometry(w, h, d), c.isMaterial ? c : mat(c, o)); m.position.set(x, y + h / 2, z); g.add(m); return m; }
  function cyl(g, r1, r2, h, c, x, y, z, o, seg) { var m = new T.Mesh(new T.CylinderGeometry(r1, r2, h, seg || 10), c.isMaterial ? c : mat(c, o)); m.position.set(x, y + h / 2, z); g.add(m); return m; }
  function ball(g, r, c, x, y, z, o, seg) { var m = new T.Mesh(new T.SphereGeometry(r, seg || 12, seg ? seg - 2 : 10), c.isMaterial ? c : mat(c, o)); m.position.set(x, y, z); g.add(m); return m; }
  function cone(g, r, h, c, x, y, z, o, seg) { var m = new T.Mesh(new T.ConeGeometry(r, h, seg || 7), c.isMaterial ? c : mat(c, o)); m.position.set(x, y + h / 2, z); g.add(m); return m; }
  function plane(g, w, d, c, y, o) { var m = new T.Mesh(new T.PlaneGeometry(w, d), c.isMaterial ? c : mat(c, o)); m.rotation.x = -Math.PI / 2; m.position.y = y || 0; g.add(m); return m; }
  function tree(g, x, z, s, leaf, trunk) { cyl(g, 0.12 * s, 0.16 * s, 1 * s, trunk || "#7a5536", x, 0, z); cone(g, 0.8 * s, 1.6 * s, leaf, x, 0.8 * s, z); cone(g, 0.6 * s, 1.2 * s, leaf, x, 1.6 * s, z); }
  function plant(g, x, y, z, leaf, pot) { cyl(g, 0.22, 0.17, 0.4, pot || "#c96f4a", x, y, z); for (var i = 0; i < 5; i++) { var l = ball(g, 0.22, leaf, x + Math.cos(i * 1.3) * 0.18, y + 0.55 + (i % 2) * 0.18, z + Math.sin(i * 1.3) * 0.18); l.scale.set(1, 1.5, 1); } }
  function hills(w, d, amp, c, seg, fn) { var geo = new T.PlaneGeometry(w, d, seg, seg), p = geo.attributes.position; for (var i = 0; i < p.count; i++) { var x = p.getX(i), y = p.getY(i); p.setZ(i, fn ? fn(x, y) : (Math.sin(x * 0.08) * Math.cos(y * 0.06) + Math.sin(x * 0.21 + y * 0.13) * 0.4) * amp); } geo.computeVertexNormals(); var m = new T.Mesh(geo, c.isMaterial ? c : mat(c)); m.rotation.x = -Math.PI / 2; return m; }
  function sprite(c, size) { var cv = document.createElement("canvas"); cv.width = cv.height = 64; var x = cv.getContext("2d"), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new T.PointsMaterial({ size: size, map: new T.CanvasTexture(cv), color: col(c), transparent: true, depthWrite: false, blending: T.AdditiveBlending }); }
  function points(n, c, size, fn) { var g = new T.BufferGeometry(), a = new Float32Array(n * 3); for (var i = 0; i < n; i++) { var p = fn(i); a[i * 3] = p[0]; a[i * 3 + 1] = p[1]; a[i * 3 + 2] = p[2]; } g.setAttribute("position", new T.BufferAttribute(a, 3)); return new T.Points(g, sprite(c, size)); }

  /* ---------------- light and sky for day, dusk and night ---------------- */
  var TOD = {
    day: { sky: ["#6fb2f5", "#dcefff"], fog: "#cfe3f7", sun: "#fff4e0", sunI: 1.1, amb: "#ffffff", ambI: 0.6, hemi: ["#ffffff", "#9ab7a0"], glow: 0.15, night: 0 },
    dusk: { sky: ["#3b2a6b", "#ff9a6b"], fog: "#e9927a", sun: "#ffb07a", sunI: 1.0, amb: "#ffd6c4", ambI: 0.55, hemi: ["#ffc4a8", "#5b4a7a"], glow: 0.6, night: 0.45 },
    night: { sky: ["#05070f", "#1a2550"], fog: "#121a35", sun: "#9db4ff", sunI: 0.35, amb: "#6a7cff", ambI: 0.35, hemi: ["#3a4a90", "#0a0c18"], glow: 1, night: 1 },
  };
  function skyTex(a, b) { var cv = document.createElement("canvas"); cv.width = 2; cv.height = 256; var x = cv.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 2, 256); var t = new T.CanvasTexture(cv); return t; }

  /* ---------------- the worlds ----------------
     Each gets (group, palette, time of day) and returns { path: camera stops, look: what the camera looks at,
     spots: places for the section labels, tick(t): what moves }. The camera goes from the first stop to the last. */
  var W = {};
  W.city = function (g, P, d) {
    plane(g, 400, 400, d.night ? "#20232c" : "#9aa3ad", 0); plane(g, 10, 400, d.night ? "#15171d" : "#5d646e", 0.01);
    for (var i = -30; i < 30; i++) box(g, 0.3, 0.02, 1.6, "#f5f0e0", 0, 0.01, i * 4, { e: "#f5f0e0", ei: 0.2 });
    var winMat = mat("#ffd98a", { e: "#ffcf70", ei: 0.4 + d.night * 1.4 }), wins = [];
    for (var z = 30; z > -170; z -= 9) for (var s = -1; s <= 1; s += 2) {
      for (var row = 0; row < 3; row++) {
        var h = 6 + rnd() * (row ? 30 : 18), w = 5 + rnd() * 3, x = s * (10 + row * 9 + rnd() * 2);
        var c = [P.c1, P.c2, "#cfd6de", "#a9b4c2", "#e8e2d6", P.deep][Math.floor(rnd() * 6)];
        box(g, w, h, 6, mix(c, d.night ? "#1b2236" : "#ffffff", d.night ? 0.55 : 0.25), x, 0, z);
        if (row === 0) for (var fy = 2; fy < h - 1; fy += 2.2) for (var fx = -w / 2 + 1; fx < w / 2 - 0.5; fx += 1.6) if (rnd() < 0.35 + d.night * 0.35) wins.push([x + fx, fy, z + 3.03, 0.7, 0.9, 0.05]);
      }
      if (rnd() < 0.5) { cyl(g, 0.08, 0.08, 4, "#2c2f38", s * 5.6, 0, z + 2); ball(g, 0.35, "#fff3c4", s * 5.6, 4.1, z + 2, { e: "#ffe08a", ei: 0.3 + d.night * 2 }); }
      if (rnd() < 0.4) tree(g, s * 6.4, z - 3, 1.1, mix(P.c3, "#3f8f4f", 0.6));
    }
    inst(g, new T.BoxGeometry(1, 1, 1), winMat, wins);
    var cars = [];
    for (var k = 0; k < 14; k++) { var lane = k % 2 ? 2 : -2, car = box(g, 1.6, 1, 3.2, [P.c1, P.c3, "#e9ecef", "#2b2f3a"][k % 4], lane, 0.25, -k * 14, { r: 0.4 }); car.userData = { v: (k % 2 ? 1 : -1) * (6 + rnd() * 4), lane: lane }; ball(g, 0.18, "#fff7d6", lane - 0.5, 0.75, car.position.z + (k % 2 ? 1.65 : -1.65), { e: "#fff3b0", ei: 2 * d.night + 0.2 }); cars.push(car); }
    return { path: [[0, 26, 60], [0, 9, 26], [-1, 5, 2], [1, 6, -30], [0, 8, -62], [0, 22, -100]], look: [[0, 8, 0], [0, 6, -10], [0, 5, -30], [0, 6, -60], [0, 6, -90], [0, 4, -140]],
      spots: [[-10, 14, -8], [10, 16, -26], [-11, 12, -48], [10, 18, -70], [-9, 10, -92], [0, 8, -120]],
      tick: function (t, dt) { cars.forEach(function (c) { c.position.z += c.userData.v * dt; if (c.position.z > 40) c.position.z = -170; if (c.position.z < -170) c.position.z = 40; }); } };
  };
  W.interior = function (g, P, d) {
    var floor = d.night ? "#6b4c36" : "#b98a5e", wall = d.night ? "#3a3f4f" : "#f2ece2";
    plane(g, 30, 140, floor, 0); box(g, 0.4, 7, 140, wall, -8, 0, -50); box(g, 0.4, 7, 140, mix(wall, P.c3, 0.12), 8, 0, -50);
    for (var z = 10; z > -110; z -= 24) { box(g, 16, 0.3, 0.4, wall, 0, 6.7, z - 12); for (var wz = z - 4; wz > z - 20; wz -= 7) box(g, 0.1, 3, 4, d.night ? "#1c2a4a" : "#cfe8ff", 7.75, 2, wz, { e: d.night ? "#22355e" : "#bfe2ff", ei: 0.5 }); }
    // living room
    box(g, 6, 1, 2.2, P.c1, -3, 0, -2, { r: 0.9 }); box(g, 6, 1.6, 0.6, mix(P.c1, "#000", 0.15), -3, 0.5, -3); box(g, 3, 0.5, 1.6, "#6f4e37", -3, 0, 1.6); box(g, 8, 0.04, 6, mix(P.c3, "#fff", 0.4), -2, 0, 0);
    cyl(g, 0.05, 0.05, 3.4, "#222", 2.5, 0, -2.5); cone(g, 0.55, 0.6, "#fff1cc", 2.5, 3.2, -2.5, { e: "#ffe2a0", ei: 0.4 + d.night * 1.5 }); plant(g, 5.5, 0, -4, "#4f8f5a");
    // dining
    box(g, 4, 0.15, 2, "#7a5536", 0, 1.5, -26); [-1.4, 0, 1.4].forEach(function (x) { box(g, 0.6, 1.1, 0.6, P.c2, x, 0, -24.6); box(g, 0.6, 1.1, 0.6, P.c2, x, 0, -27.4); });
    for (var l = -1; l <= 1; l++) { cyl(g, 0.02, 0.02, 2, "#222", l * 1.3, 4.6, -26); ball(g, 0.35, "#fff3c4", l * 1.3, 4.4, -26, { e: "#ffd98a", ei: 0.5 + d.night * 2 }); }
    // kitchen
    box(g, 10, 1.8, 1.4, mix(P.deep, "#fff", 0.3), 0, 0, -52); box(g, 10, 0.15, 1.5, "#e6e2da", 0, 1.8, -52); box(g, 10, 2, 0.8, mix(P.deep, "#fff", 0.45), 0, 3.6, -53); plant(g, -4, 1.95, -52, "#5b9e5f", "#ffffff");
    // bedroom
    box(g, 4.5, 1, 6, "#ffffff", 2, 0, -78); box(g, 4.5, 2.4, 0.4, P.c1, 2, 0, -81); box(g, 4.6, 0.3, 3, P.c3, 2, 1, -76.5); plant(g, -5, 0, -80, "#4f8f5a");
    var dust = points(220, d.night ? "#ffd98a" : "#ffffff", 0.18, function () { return [(rnd() - 0.5) * 14, rnd() * 6, -rnd() * 100]; }); g.add(dust);
    return { path: [[0, 4.5, 12], [1, 3.6, 4], [-1, 3.6, -18], [1, 3.6, -44], [-1, 3.8, -70], [0, 4.4, -96]], look: [[-2, 1.5, -4], [-2, 1.5, -10], [0, 1.6, -28], [0, 1.8, -54], [2, 1.2, -80], [0, 2, -110]],
      spots: [[-3, 2.4, -2], [2.5, 3.7, -2.5], [0, 2.5, -26], [0, 3.2, -52], [2, 2.2, -78], [-5, 1.8, -80]], tick: function (t) { dust.position.y = Math.sin(t * 0.3) * 0.2; } };
  };
  W.cafe = function (g, P, d) {
    plane(g, 40, 120, d.night ? "#4a3326" : "#a8754e", 0); box(g, 0.4, 7, 120, d.night ? "#2a2230" : "#efe4d2", -10, 0, -40); box(g, 0.4, 7, 120, d.night ? "#2e2633" : "#f4ead8", 10, 0, -40);
    box(g, 12, 1.6, 1.6, mix(P.c1, "#3b2a20", 0.35), -2, 0, -6); box(g, 12.2, 0.15, 1.8, "#e9dfcf", -2, 1.6, -6);
    box(g, 1.4, 1.2, 0.9, "#c0c4ca", -5, 1.75, -6.2, { m: 0.8, r: 0.3 }); box(g, 1.6, 0.3, 1, "#2b2b2b", -2, 1.75, -6.2);
    var steam = [];
    for (var k = 0; k < 5; k++) { var cx = -1 + k * 1.1; cyl(g, 0.18, 0.14, 0.32, "#ffffff", cx, 1.75, -5.6); steam.push(cx); }
    for (var z = -18; z > -90; z -= 12) for (var s = -1; s <= 1; s += 2) { var x = s * 5; cyl(g, 1.1, 1.1, 0.12, "#e9dfcf", x, 1.45, z); cyl(g, 0.12, 0.12, 1.45, "#3b2a20", x, 0, z); [-1.6, 1.6].forEach(function (o) { box(g, 0.9, 0.9, 0.9, P.c2, x + o, 0, z); box(g, 0.9, 1.2, 0.15, P.c2, x + o * 1.25, 0.9, z); }); cyl(g, 0.02, 0.02, 2.5, "#222", x, 4.2, z); cone(g, 0.6, 0.5, P.c1, x, 3.8, z, { e: "#ffcf80", ei: 0.2 + d.night * 0.6 }); ball(g, 0.18, "#fff3c4", x, 3.75, z, { e: "#ffd98a", ei: 1 + d.night * 2 }); plant(g, s * 9, 0, z - 6, "#4f8f5a"); }
    var st = points(160, "#ffffff", 0.35, function (i) { return [steam[i % 5] + (rnd() - 0.5) * 0.2, 2 + rnd() * 2, -5.6]; }); st.material.opacity = 0.35; g.add(st);
    return { path: [[0, 5, 14], [0.5, 3.6, 4], [0, 3.4, -14], [-0.8, 3.4, -38], [0.8, 3.6, -62], [0, 4.6, -86]], look: [[-2, 2, -6], [-2, 2, -6], [0, 1.8, -24], [0, 1.8, -48], [0, 1.8, -72], [0, 2, -100]],
      spots: [[-5, 3.2, -6], [-1, 2.6, -5.6], [5, 2.3, -18], [-5, 2.3, -42], [5, 2.3, -66], [-9, 2, -84]],
      tick: function (t, dt) { var p = st.geometry.attributes.position; for (var i = 0; i < p.count; i++) { var y = p.getY(i) + dt * 0.6; if (y > 4.2) y = 2; p.setY(i, y); p.setX(i, steam[i % 5] + Math.sin(t * 2 + i) * 0.12 * (y - 2)); } p.needsUpdate = true; } };
  };
  W.nature = function (g, P, d) {
    var land = hills(400, 400, 6, d.night ? "#1f3a2b" : mix("#7fbf6a", P.c3, 0.15), 90); g.add(land);
    var river = plane(g, 8, 400, d.night ? "#1d3a6a" : "#5aa9e6", 0.3, { r: 0.2, m: 0.2 }); river.position.x = 4;
    for (var i = 0; i < 160; i++) { var x = (rnd() - 0.5) * 120, z = 40 - rnd() * 220; if (Math.abs(x - 4) < 7) continue; tree(g, x, z, 0.9 + rnd() * 1.4, d.night ? "#1f5a3a" : mix("#3f8f4f", P.c3, 0.2)); }
    for (var c = 0; c < 14; c++) { var cl = new T.Group(); for (var j = 0; j < 4; j++) ball(cl, 2 + rnd() * 2, d.night ? "#3a4566" : "#ffffff", j * 2.4, rnd(), 0, { op: 0.9 }); cl.position.set((rnd() - 0.5) * 140, 26 + rnd() * 10, -rnd() * 200); g.add(cl); }
    var birds = []; for (var b = 0; b < 9; b++) { var bd = cone(g, 0.3, 0.9, "#2a2a2a", 0, 18 + rnd() * 6, -20 - b * 9); bd.rotation.x = Math.PI / 2; birds.push(bd); }
    box(g, 4, 3, 4, P.c1, -14, 0, -60); cone(g, 3.6, 2.4, P.deep, -14, 3, -60, null, 4).rotation.y = Math.PI / 4;
    var ff = d.night ? points(200, "#fff6a0", 0.3, function () { return [(rnd() - 0.5) * 60, 1 + rnd() * 4, -rnd() * 160]; }) : null; if (ff) g.add(ff);
    return { path: [[0, 30, 60], [0, 14, 20], [-6, 9, -10], [8, 10, -45], [-8, 12, -80], [0, 26, -120]], look: [[0, 4, 0], [0, 4, -20], [0, 3, -45], [-10, 3, -70], [0, 3, -110], [0, 2, -170]],
      spots: [[-14, 6, -60], [4, 2, -20], [-20, 8, -30], [18, 7, -60], [-12, 8, -100], [6, 6, -130]],
      tick: function (t) { birds.forEach(function (b, i) { b.position.x = Math.sin(t * 0.3 + i) * 30; b.position.z = -20 - i * 9 + Math.cos(t * 0.3 + i) * 10; }); if (ff) ff.material.opacity = 0.6 + Math.sin(t * 3) * 0.4; } };
  };
  W.ocean = function (g, P, d) {
    var wg = new T.PlaneGeometry(400, 400, 80, 80), water = new T.Mesh(wg, mat(d.night ? "#10244a" : mix("#2f8fd6", P.c1, 0.15), { r: 0.25, m: 0.15 })); water.rotation.x = -Math.PI / 2; g.add(water);
    var sand = hills(60, 40, 1.5, d.night ? "#8a7a5a" : "#d6bf8c", 20, function (x, y) { return Math.max(-1, 2.2 - (x * x + y * y) / 90); }); sand.position.set(-30, 0, -62); g.add(sand);
    for (var p = 0; p < 4; p++) { var px = -34 + p * 3.4, pz = -60 - (p % 2) * 3; var tr = cyl(g, 0.16, 0.24, 5, "#8a6a45", px, 1, pz); tr.rotation.z = 0.12 * (p % 2 ? 1 : -1);
      for (var l = 0; l < 7; l++) { var crown = new T.Group(); crown.position.set(px + (p % 2 ? -0.3 : 0.3), 6, pz); crown.rotation.y = l * 0.9; var lf = box(crown, 0.5, 0.06, 2.6, "#2f8f4f", 0, 0, 1.3); lf.rotation.x = 0.45; g.add(crown); } }
    var boats = []; for (var b = 0; b < 5; b++) { var bt = new T.Group(); box(bt, 3, 0.8, 1.2, "#ffffff", 0, 0, 0); cone(bt, 1.2, 3.2, [P.c1, P.c3, "#ffffff"][b % 3], 0.2, 0.8, 0, null, 3); bt.position.set(10 + b * 6, 0.1, -20 - b * 18); g.add(bt); boats.push(bt); }
    var sun = ball(g, 9, d.night ? "#e8eeff" : "#fff2c4", 30, d.night ? 34 : 14, -190, { e: d.night ? "#cfd9ff" : "#ffd27a", ei: 1 }); sun.scale.z = 0.2;
    for (var k = 0; k < 18; k++) box(g, 0.3, 1.6, 0.3, "#6b5038", 6, -0.4, 10 - k * 2.2); box(g, 2.4, 0.2, 40, "#8a6a45", 6, 1.2, -9);
    return { path: [[0, 12, 40], [3, 6, 14], [1, 5, -12], [-4, 6, -34], [4, 8, -70], [0, 14, -110]], look: [[0, 3, 0], [6, 2, -10], [-20, 3, -55], [-28, 3, -62], [10, 2, -100], [20, 8, -190]],
      spots: [[6, 3.2, -6], [-30, 7, -62], [16, 3, -38], [22, 3, -56], [-8, 4, -90], [30, 14, -170]],
      tick: function (t) { var a = wg.attributes.position; for (var i = 0; i < a.count; i++) { var x = a.getX(i), y = a.getY(i); a.setZ(i, Math.sin(x * 0.12 + t) * 0.35 + Math.cos(y * 0.1 + t * 0.8) * 0.35); } a.needsUpdate = true; wg.computeVertexNormals(); boats.forEach(function (b, i) { b.position.y = Math.sin(t + i) * 0.2; b.rotation.z = Math.sin(t * 0.8 + i) * 0.05; }); } };
  };
  W.mountains = function (g, P, d) {
    var geo = new T.PlaneGeometry(500, 500, 110, 110), pa = geo.attributes.position, cols = [];
    for (var i = 0; i < pa.count; i++) { var x = pa.getX(i), y = pa.getY(i), dd = Math.abs(x) / 40, h = Math.max(0, dd - 0.35) * (18 + 14 * Math.sin(y * 0.03 + x * 0.02)) + Math.sin(x * 0.2) * Math.cos(y * 0.15); pa.setZ(i, h); var c = h > 18 ? col("#ffffff") : h > 9 ? col(d.night ? "#4a5068" : "#8a8f9c") : col(d.night ? "#1f3a2b" : "#5f9a5a"); cols.push(c.r, c.g, c.b); }
    geo.setAttribute("color", new T.Float32BufferAttribute(cols, 3)); geo.computeVertexNormals();
    var m = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 })); m.rotation.x = -Math.PI / 2; g.add(m);
    for (var t = 0; t < 120; t++) { var x2 = (rnd() - 0.5) * 50, z2 = 40 - rnd() * 240; tree(g, x2, z2, 0.8 + rnd(), d.night ? "#1d4a33" : "#2f6f45"); }
    box(g, 4, 2.6, 3.4, "#8a5a3a", 6, 0, -40); cone(g, 3.2, 2, P.c1, 6, 2.6, -40, null, 4).rotation.y = Math.PI / 4; box(g, 0.8, 0.8, 0.05, "#ffd98a", 6, 1, -38.28, { e: "#ffcf70", ei: 0.4 + d.night * 2 });
    var snow = d.night || rnd() < 0.5 ? points(400, "#ffffff", 0.25, function () { return [(rnd() - 0.5) * 80, rnd() * 30, 20 - rnd() * 200]; }) : null; if (snow) g.add(snow);
    return { path: [[0, 20, 50], [0, 9, 10], [3, 6, -20], [-3, 8, -55], [2, 12, -95], [0, 26, -140]], look: [[0, 10, -40], [4, 4, -40], [6, 2, -40], [0, 8, -110], [0, 14, -180], [0, 20, -250]],
      spots: [[6, 4, -40], [-26, 22, -60], [28, 24, -80], [-8, 3, -70], [24, 20, -130], [0, 30, -200]],
      tick: function (tt, dt) { if (!snow) return; var a = snow.geometry.attributes.position; for (var i = 0; i < a.count; i++) { var y = a.getY(i) - dt * 1.2; if (y < 0) y = 30; a.setY(i, y); } a.needsUpdate = true; } };
  };
  W.studio = function (g, P, d) {
    plane(g, 60, 60, d.night ? "#2a2d36" : "#d9d4cc", 0); box(g, 60, 12, 0.4, d.night ? "#1d2030" : "#efeae2", 0, 0, -12);
    box(g, 14, 0.25, 6, d.night ? "#3a2f2a" : "#c79a6a", 0, 3, -3); [-6.5, 6.5].forEach(function (x) { box(g, 0.3, 3, 5, "#2a2a2a", x, 0, -3); });
    var screens = [];
    [[-3.2, -0.25], [0, 0], [3.2, 0.25]].forEach(function (p, i) { var sc = box(g, 3, 1.9, 0.12, "#111", p[0], 4.3, -4.6); sc.rotation.y = p[1]; var gl = box(g, 2.8, 1.7, 0.02, [P.c1, P.c2, P.c3][i], p[0], 4.4, -4.52, { e: [P.c1, P.c2, P.c3][i], ei: 0.6 }); gl.rotation.y = p[1]; screens.push(gl); cyl(g, 0.08, 0.08, 1, "#222", p[0], 3.25, -4.7); });
    box(g, 3.2, 0.12, 1, "#e9e9e9", 0, 3.25, -1.6); box(g, 0.5, 0.06, 0.8, "#e9e9e9", 2.4, 3.25, -1.6); cyl(g, 0.3, 0.25, 0.6, P.c3, -4.6, 3.25, -1.5); plant(g, 5.4, 3.25, -4.2, "#4f8f5a");
    cyl(g, 0.05, 0.05, 2.4, "#222", -6, 3.25, -4.6); cone(g, 0.45, 0.6, "#fff1cc", -5.6, 5.4, -4.4, { e: "#ffe2a0", ei: 0.4 + d.night * 1.5 });
    for (var s = 0; s < 3; s++) { box(g, 6, 0.15, 1.2, "#6f4e37", -12, 3 + s * 2.2, -11); for (var b = 0; b < 8; b++) box(g, 0.5, 1.2 + rnd() * 0.6, 0.9, [P.c1, P.c2, P.c3, "#ffffff"][b % 4], -14.5 + b * 0.7, 3.15 + s * 2.2, -11); }
    var cards = []; for (var c = 0; c < 7; c++) { var cd = box(g, 2.2, 1.4, 0.05, "#ffffff", -8 + c * 2.8, 7 + (c % 2) * 1.6, -6 - (c % 3), { op: 0.85 }); box(g, 1.6, 0.2, 0.06, [P.c1, P.c2, P.c3][c % 3], cd.position.x, cd.position.y - 0.2, cd.position.z + 0.02); cards.push(cd); }
    return { path: [[0, 9, 16], [0, 6, 6], [-3, 5, 2], [3, 5.5, 1], [-6, 6, 4], [0, 9, 10]], look: [[0, 4, -4], [0, 4.2, -4], [-2, 4, -4], [2, 4, -4], [-12, 5, -11], [0, 7, -6]],
      spots: [[-3.2, 5.6, -4.6], [0, 5.7, -4.6], [3.2, 5.6, -4.6], [-12, 8.6, -11], [5.4, 4.6, -4.2], [6, 9, -7]],
      tick: function (t) { cards.forEach(function (c, i) { c.position.y = 7 + (i % 2) * 1.6 + Math.sin(t + i) * 0.25; }); screens.forEach(function (s, i) { s.material.emissiveIntensity = 0.5 + Math.sin(t * 2 + i) * 0.15; }); } };
  };
  W.tech = function (g, P, d) {
    var grid = new T.GridHelper(400, 160, col(P.c1), col(mix(P.c1, d.night ? "#000" : "#fff", 0.6))); grid.material.transparent = true; grid.material.opacity = 0.5; g.add(grid);
    plane(g, 400, 400, d.night ? "#05070d" : "#eef2f8", -0.02);
    var nodes = [], lineP = [];
    for (var i = 0; i < 70; i++) { var x = (rnd() - 0.5) * 50, y = 2 + rnd() * 16, z = 30 - rnd() * 180, c = [P.c1, P.c2, P.c3][i % 3]; var n = box(g, 1, 1, 1, c, x, y, z, { e: c, ei: 0.35 + d.night * 0.5, r: 0.3, m: 0.4 }); n.userData.s = 0.3 + rnd(); nodes.push(n); if (i) { var p = nodes[i - 1].position; lineP.push(p.x, p.y + 0.5, p.z, x, y + 0.5, z); } }
    var lg = new T.BufferGeometry(); lg.setAttribute("position", new T.Float32BufferAttribute(lineP, 3)); g.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: col(P.c1), transparent: true, opacity: 0.35 })));
    var data = points(500, P.c2, 0.25, function () { return [(rnd() - 0.5) * 60, rnd() * 20, 30 - rnd() * 180]; }); g.add(data);
    for (var t = 0; t < 10; t++) { var tw = box(g, 3, 8 + rnd() * 20, 3, d.night ? "#11151f" : "#dfe6f2", (t % 2 ? 1 : -1) * (24 + rnd() * 8), 0, 20 - t * 18, { e: P.c1, ei: 0.08 }); tw.material.transparent = true; tw.material.opacity = 0.9; }
    return { path: [[0, 10, 50], [0, 7, 20], [-4, 9, -10], [4, 8, -45], [-3, 10, -85], [0, 16, -125]], look: [[0, 6, 0], [0, 7, -10], [0, 8, -40], [0, 8, -75], [0, 8, -115], [0, 6, -170]],
      spots: [[-8, 10, -4], [8, 12, -24], [-10, 8, -52], [10, 11, -74], [-6, 13, -100], [0, 10, -135]],
      tick: function (tt, dt) { nodes.forEach(function (n, i) { n.rotation.x += dt * n.userData.s; n.rotation.y += dt * n.userData.s * 0.7; }); var a = data.geometry.attributes.position; for (var i = 0; i < a.count; i++) { var z = a.getZ(i) + dt * 8; if (z > 30) z = -150; a.setZ(i, z); } a.needsUpdate = true; } };
  };
  W.workshop = function (g, P, d) {
    plane(g, 80, 200, d.night ? "#2b2d33" : "#a7a9ad", 0); box(g, 0.4, 14, 200, d.night ? "#1f2229" : "#c9c4bb", -16, 0, -60); box(g, 0.4, 14, 200, d.night ? "#22252d" : "#cfcac1", 16, 0, -60);
    for (var r = 10; r > -130; r -= 14) { box(g, 32, 0.6, 0.6, "#5a5f6a", 0, 13, r); }
    var belt = box(g, 3, 0.4, 120, "#2c2f36", -6, 1.2, -45); box(g, 3.4, 1.2, 120, "#4a4f59", -6, 0, -45);
    var crates = []; for (var c = 0; c < 18; c++) crates.push(box(g, 1.4, 1.2, 1.4, [P.c1, "#c79a5a", P.c3][c % 3], -6, 1.6, 10 - c * 7));
    var gears = []; for (var k = 0; k < 5; k++) { var gr = new T.Group(); var tor = new T.Mesh(new T.TorusGeometry(1.6, 0.45, 6, 14), mat(k % 2 ? P.c1 : "#b8bcc6", { m: 0.7, r: 0.35 })); gr.add(tor); for (var tth = 0; tth < 10; tth++) { var tb = box(gr, 0.5, 0.6, 0.5, k % 2 ? P.c1 : "#b8bcc6", Math.cos(tth / 10 * 6.28) * 2.1, -0.3 + Math.sin(tth / 10 * 6.28) * 2.1, 0, { m: 0.7 }); tb.rotation.z = tth / 10 * 6.28; } gr.position.set(10, 5 + (k % 2) * 3, -10 - k * 22); gr.rotation.y = Math.PI / 2; g.add(gr); gears.push(gr); }
    for (var s = 0; s < 6; s++) for (var lv = 0; lv < 3; lv++) { box(g, 4, 0.2, 2, "#6b5a45", 13, lv * 3, -20 - s * 18); for (var b = 0; b < 3; b++) box(g, 1, 1, 1, ["#c79a5a", P.c2, "#8a6a45"][(b + lv) % 3], 11.8 + b * 1.2, lv * 3 + 0.2, -20 - s * 18); }
    var lamps = []; for (var l = 0; l < 8; l++) { cone(g, 1, 0.8, "#2a2a2a", 0, 11.5, -l * 16); lamps.push(ball(g, 0.35, "#fff3c4", 0, 11.6, -l * 16, { e: "#ffe2a0", ei: 0.6 + d.night * 2 })); }
    return { path: [[0, 9, 24], [2, 6, 8], [-1, 5, -16], [2, 6, -44], [-1, 6, -74], [0, 9, -104]], look: [[-6, 2, -6], [-6, 2, -14], [8, 4, -24], [10, 5, -54], [0, 3, -90], [0, 4, -130]],
      spots: [[-6, 3.4, -4], [10, 9, -10], [13, 7, -38], [10, 9, -54], [-6, 3.4, -70], [13, 7, -110]],
      tick: function (t, dt) { crates.forEach(function (c) { c.position.z += dt * 3; if (c.position.z > 14) c.position.z = -104; }); gears.forEach(function (gr, i) { gr.rotation.x += dt * (i % 2 ? -0.6 : 0.6); }); } };
  };
  W.shop = function (g, P, d) {
    plane(g, 40, 140, d.night ? "#2a2a33" : "#ece7df", 0); box(g, 0.4, 7, 140, d.night ? "#20222c" : "#ffffff", -11, 0, -50); box(g, 0.4, 7, 140, d.night ? "#20222c" : "#ffffff", 11, 0, -50);
    var prods = [P.c1, P.c2, P.c3, "#ffffff", "#f4c95d", "#7bc4a4"];
    for (var z = -6; z > -100; z -= 10) for (var s = -1; s <= 1; s += 2) { var x = s * 7; for (var lv = 0; lv < 4; lv++) { box(g, 2, 0.12, 7, "#d9d2c6", x, 0.6 + lv * 1.3, z); for (var p = 0; p < 6; p++) { var kind = (p + lv) % 3, c = prods[(p + lv + Math.abs(z)) % prods.length]; if (kind === 0) box(g, 0.8, 0.9, 0.8, c, x, 0.72 + lv * 1.3, z - 3 + p * 1.15); else if (kind === 1) cyl(g, 0.3, 0.3, 1, c, x, 0.72 + lv * 1.3, z - 3 + p * 1.15); else cyl(g, 0.22, 0.32, 0.85, c, x, 0.72 + lv * 1.3, z - 3 + p * 1.15, { r: 0.3 }); } } box(g, 2.3, 5.4, 0.3, mix(P.deep, "#fff", 0.4), x, 0, z - 3.6); }
    box(g, 6, 1.4, 2, P.c1, 0, 0, 4); box(g, 6.2, 0.12, 2.2, "#ffffff", 0, 1.4, 4); box(g, 4, 1.2, 0.2, P.c1, 0, 5.4, -1, { e: P.c1, ei: 0.5 + d.night * 0.6 });
    var lights = []; for (var l = 0; l < 10; l++) lights.push(box(g, 3, 0.15, 0.5, "#ffffff", 0, 6.5, -l * 10, { e: "#fffbe8", ei: 0.6 + d.night }));
    var bag = new T.Group(); box(bag, 1.2, 1.4, 0.5, P.c1, 0, 0, 0); var hd = new T.Mesh(new T.TorusGeometry(0.35, 0.05, 6, 12, Math.PI), mat("#222")); hd.position.y = 1.4; bag.add(hd); bag.position.set(0, 2.4, -14); g.add(bag);
    return { path: [[0, 5, 16], [0, 3.6, 8], [1, 3.4, -10], [-1, 3.4, -34], [1, 3.6, -60], [0, 4.6, -86]], look: [[0, 2, 0], [0, 2.4, -14], [-6, 2, -20], [6, 2, -44], [-6, 2, -70], [0, 2, -110]],
      spots: [[0, 6.4, -1], [0, 4, -14], [-7, 5.8, -16], [7, 5.8, -36], [-7, 5.8, -66], [7, 5.8, -86]],
      tick: function (t) { bag.rotation.y = t * 0.6; bag.position.y = 2.4 + Math.sin(t * 1.5) * 0.15; } };
  };
  W.gym = function (g, P, d) {
    plane(g, 40, 120, d.night ? "#1b1d22" : "#3a3d44", 0); box(g, 0.4, 8, 120, d.night ? "#14161c" : "#e6e6e6", -12, 0, -40); box(g, 0.2, 6, 120, "#9fb4c8", 11.8, 1, -40, { m: 0.8, r: 0.1 });
    for (var z = 0; z > -90; z -= 12) { box(g, 6, 0.2, 1.4, "#2a2a2a", -7, 1, z); for (var k = 0; k < 5; k++) { var x = -9.4 + k * 1.2; cyl(g, 0.06, 0.06, 1, "#888", x, 1.5, z, { m: 0.8 }).rotation.z = Math.PI / 2; ball(g, 0.25 + k * 0.03, P.c1, x - 0.45, 1.5, z); ball(g, 0.25 + k * 0.03, P.c1, x + 0.45, 1.5, z); } box(g, 1.2, 0.7, 4.5, "#222", 3, 0, z - 4); box(g, 1.2, 0.3, 4.5, P.c2, 3, 0.7, z - 4); for (var b = 0; b < 3; b++) ball(g, 0.45, "#2b2b2b", -2 + b * 1.3, 0.45, z - 8); }
    for (var r = 0; r < 4; r++) { box(g, 2.4, 1.3, 5, "#202226", 8, 0, -16 - r * 22); box(g, 2.2, 0.2, 4, "#111", 8, 1.3, -16 - r * 22); box(g, 1.8, 1, 0.2, P.c1, 8, 2.6, -18.3 - r * 22, { e: P.c1, ei: 0.4 }); }
    var lights = []; for (var l = 0; l < 9; l++) lights.push(box(g, 8, 0.12, 0.4, "#ffffff", 0, 7.6, -l * 11, { e: "#e8f0ff", ei: 0.7 + d.night }));
    var bell = new T.Group(); cyl(bell, 0.06, 0.06, 2.2, "#aaa", 0, -1.1, 0, { m: 0.8 }).rotation.z = Math.PI / 2; ball(bell, 0.45, P.c1, -1, 0, 0); ball(bell, 0.45, P.c1, 1, 0, 0); bell.position.set(0, 3.2, -6); g.add(bell);
    return { path: [[0, 6, 14], [0, 4, 4], [2, 3.6, -14], [-2, 3.6, -38], [2, 3.8, -62], [0, 5, -84]], look: [[0, 2, -6], [0, 3, -6], [-7, 1.5, -24], [8, 1.5, -40], [-7, 1.5, -70], [0, 2, -110]],
      spots: [[0, 4.4, -6], [-7, 2.6, -12], [3, 1.8, -28], [8, 3.6, -38], [-7, 2.6, -60], [8, 3.6, -82]],
      tick: function (t) { bell.rotation.y = t * 0.8; bell.position.y = 3.2 + Math.sin(t * 2) * 0.25; } };
  };
  W.clinic = function (g, P, d) {
    plane(g, 40, 130, d.night ? "#3a4150" : "#e9eef2", 0); box(g, 0.4, 7, 130, d.night ? "#2a3140" : "#ffffff", -10, 0, -45); box(g, 0.4, 7, 130, d.night ? "#2d3444" : "#f6f9fb", 10, 0, -45);
    box(g, 8, 1.4, 2, "#ffffff", 0, 0, -4); box(g, 8.2, 0.12, 2.2, mix(P.c1, "#fff", 0.6), 0, 1.4, -4); box(g, 1.6, 0.5, 0.5, P.c1, 0, 4.6, -10.2, { e: P.c1, ei: 0.5 }); box(g, 0.5, 1.6, 0.5, P.c1, 0, 4.05, -10.2, { e: P.c1, ei: 0.5 });
    for (var z = -16; z > -100; z -= 14) { for (var c = 0; c < 4; c++) { box(g, 1, 0.9, 1, mix(P.c1, "#fff", 0.35), -8.4, 0, z - c * 1.3); box(g, 0.2, 1, 1, mix(P.c1, "#fff", 0.35), -8.9, 0.9, z - c * 1.3); } plant(g, 8.4, 0, z, "#4f9e6a", "#ffffff"); for (var dr = 0; dr < 2; dr++) box(g, 0.1, 4.2, 2.4, mix(P.c3, "#fff", 0.5), 9.8, 0, z - 4 - dr * 5); }
    for (var l = 0; l < 10; l++) box(g, 2.6, 0.1, 2.6, "#ffffff", 0, 6.9, -l * 12, { e: "#f4fbff", ei: 0.6 + d.night * 0.6 });
    var orbs = points(120, P.c1, 0.3, function () { return [(rnd() - 0.5) * 16, 1 + rnd() * 5, -rnd() * 110]; }); g.add(orbs);
    return { path: [[0, 4.6, 12], [0, 3.6, 4], [2, 3.4, -14], [-2, 3.4, -38], [2, 3.6, -62], [0, 4.4, -88]], look: [[0, 2.4, -6], [0, 3.6, -10], [-7, 1.4, -24], [8, 1.6, -44], [-7, 1.4, -70], [0, 2, -110]],
      spots: [[0, 2.8, -4], [0, 5.6, -10], [-8.4, 2.4, -20], [8.4, 2.4, -44], [9.6, 4.6, -60], [-8.4, 2.4, -86]],
      tick: function (t) { orbs.position.y = Math.sin(t * 0.5) * 0.3; } };
  };
  W.library = function (g, P, d) {
    plane(g, 40, 140, d.night ? "#3d2c22" : "#8b6346", 0);
    var bk = [P.c1, P.c2, P.c3, "#8a3b2b", "#2b4a6b", "#d8b46a", "#3f6b4a"];
    var books = [];
    for (var z = 0; z > -110; z -= 9) for (var s = -1; s <= 1; s += 2) { var x = s * 8; box(g, 1.6, 7, 8, "#5a3d2b", x, 0, z); for (var lv = 0; lv < 5; lv++) { box(g, 1.2, 0.12, 8, "#6b4a33", x - s * 1.1, 0.08 + lv * 1.35, z); var bz = z - 3.6; while (bz < z + 3.6) { var w = 0.25 + rnd() * 0.2, h = 0.9 + rnd() * 0.35; books.push([x - s * 1.05, 0.2 + lv * 1.35, bz + w / 2, 0.9, h, w, bk[Math.floor(rnd() * bk.length)]]); bz += w + 0.02; } } }
    inst(g, new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true }), books);
    for (var t = -10; t > -90; t -= 20) { box(g, 5, 0.18, 2.2, "#6f4e37", 0, 1.6, t); [-2, 2].forEach(function (o) { box(g, 0.2, 1.6, 0.2, "#4a3324", o, 0, t); }); cyl(g, 0.04, 0.04, 0.9, "#222", -1.6, 1.78, t); cone(g, 0.35, 0.4, P.c1, -1.6, 2.6, t, { e: "#ffd98a", ei: 0.4 + d.night * 1.6 }); box(g, 0.8, 0.12, 0.6, "#f2ead8", 0.8, 1.78, t); }
    var globe = ball(g, 0.6, P.c3, 1.8, 2.6, -10, null, 16); cyl(g, 0.05, 0.08, 0.8, "#6b5038", 1.8, 1.78, -10);
    var motes = points(240, "#ffe7a8", 0.16, function () { return [(rnd() - 0.5) * 12, rnd() * 6, -rnd() * 110]; }); g.add(motes);
    return { path: [[0, 4.6, 12], [0, 3.4, 2], [1, 3.2, -14], [-1, 3.2, -36], [1, 3.4, -58], [0, 4.4, -84]], look: [[0, 2.2, -10], [1, 2.4, -10], [-7, 3, -24], [7, 3, -46], [-7, 3, -68], [0, 3, -110]],
      spots: [[1.8, 3.6, -10], [-7, 6.5, -18], [7, 6.5, -32], [0, 2.4, -50], [-7, 6.5, -64], [7, 6.5, -84]],
      tick: function (tt) { globe.rotation.y = tt * 0.4; motes.position.y = Math.sin(tt * 0.3) * 0.3; } };
  };
  W.stage = function (g, P, d) {
    plane(g, 80, 120, "#14121a", 0); box(g, 24, 1.4, 10, "#1f1c26", 0, 0, -30); box(g, 24.4, 0.15, 10.4, P.c1, 0, 1.4, -30, { e: P.c1, ei: 0.4 });
    for (var tx = -12; tx <= 12; tx += 24) box(g, 0.5, 12, 0.5, "#3a3a44", tx, 0, -30); box(g, 24.5, 0.5, 0.5, "#3a3a44", 0, 12, -30);
    var beams = [], bcol = [P.c1, P.c2, P.c3, "#ffffff"];
    for (var b = 0; b < 6; b++) { var bm = new T.Mesh(new T.ConeGeometry(2.4, 12, 16, 1, true), new T.MeshBasicMaterial({ color: col(bcol[b % 4]), transparent: true, opacity: 0.18, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })); bm.position.set(-10 + b * 4, 6, -30); g.add(bm); beams.push(bm); ball(g, 0.35, bcol[b % 4], -10 + b * 4, 12, -30, { e: bcol[b % 4], ei: 2 }); }
    [-10, 10].forEach(function (x) { box(g, 2.4, 4, 2, "#111", x, 1.4, -32); cyl(g, 0.6, 0.6, 0.1, "#333", x, 3.6, -30.95).rotation.x = Math.PI / 2; });
    var crowd = []; for (var c = 0; c < 90; c++) { var cx = (rnd() - 0.5) * 30, cz = -16 + rnd() * 24; var p = new T.Group(); ball(p, 0.32, "#0b0a10", 0, 1.9, 0); cyl(p, 0.35, 0.45, 1.6, "#0b0a10", 0, 0, 0); p.position.set(cx, 0, cz); g.add(p); crowd.push(p); }
    var conf = points(500, P.c2, 0.25, function () { return [(rnd() - 0.5) * 30, rnd() * 14, -40 + rnd() * 30]; }); g.add(conf);
    var fl = []; for (var f = 0; f < 60; f++) fl.push(ball(g, 0.08, "#fff3c4", -14 + f * 0.47, 9 + Math.sin(f * 0.5) * 0.6, -18, { e: "#ffe08a", ei: 2 }));
    return { path: [[0, 8, 26], [0, 5, 12], [-4, 4, 0], [4, 4.5, -12], [0, 6, -20], [0, 9, 6]], look: [[0, 5, -30], [0, 4, -30], [0, 4, -30], [0, 5, -30], [0, 7, -30], [0, 6, -30]],
      spots: [[-10, 6.8, -32], [0, 2.4, -30], [10, 6.8, -32], [-6, 12.5, -30], [6, 12.5, -30], [0, 9.6, -18]],
      tick: function (t, dt) { beams.forEach(function (b, i) { b.rotation.z = Math.sin(t * 0.9 + i) * 0.45; b.rotation.x = Math.cos(t * 0.7 + i) * 0.2; }); crowd.forEach(function (p, i) { p.position.y = Math.max(0, Math.sin(t * 4 + i) * 0.15); }); var a = conf.geometry.attributes.position; for (var i = 0; i < a.count; i++) { var y = a.getY(i) - dt * 1.5; if (y < 0) y = 14; a.setY(i, y); } a.needsUpdate = true; } };
  };
  W.garden = function (g, P, d) {
    var land = hills(300, 300, 1.2, d.night ? "#1d3a2a" : "#86c27a", 60); g.add(land);
    plane(g, 3, 300, d.night ? "#6b5a48" : "#d8c4a0", 0.6);
    var fc = [P.c1, P.c2, P.c3, "#ffffff", "#ff8fab", "#ffd43b"];
    var stems = [], heads = [];
    for (var i = 0; i < 900; i++) { var x = (rnd() - 0.5) * 40, z = 30 - rnd() * 170; if (Math.abs(x) < 2.2) continue; stems.push([x, 0.25, z]); heads.push([x, 0.65, z, 1, 1, 1, fc[i % fc.length]]); }
    inst(g, new T.CylinderGeometry(0.03, 0.03, 0.7, 4), mat("#3f7f45"), stems);
    inst(g, new T.SphereGeometry(0.18, 6, 5), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, flatShading: true, emissive: d.night ? col("#222") : col("#000") }), heads);
    for (var a = 0; a < 4; a++) { var z2 = -12 - a * 30, arch = new T.Mesh(new T.TorusGeometry(3, 0.18, 6, 20, Math.PI), mat("#ffffff")); arch.position.set(0, 0.6, z2); g.add(arch); for (var f = 0; f < 18; f++) ball(g, 0.25, fc[f % fc.length], Math.cos(f / 17 * Math.PI) * 3, 0.6 + Math.sin(f / 17 * Math.PI) * 3, z2, null, 6); }
    cyl(g, 2.2, 2.6, 0.8, "#e9e4da", 6, 0.4, -50); cyl(g, 0.3, 0.4, 2, "#e9e4da", 6, 1.2, -50); var foun = points(160, "#bfe6ff", 0.22, function () { return [6, 3, -50]; }); g.add(foun);
    var petals = points(260, P.c2, 0.3, function () { return [(rnd() - 0.5) * 30, rnd() * 10, 20 - rnd() * 140]; }); g.add(petals);
    for (var t = 0; t < 30; t++) tree(g, (t % 2 ? 1 : -1) * (14 + rnd() * 6), 20 - t * 6, 1.2 + rnd(), d.night ? "#1f5a3a" : "#3f8f4f");
    var lights = d.night ? points(160, "#fff3c4", 0.25, function (i) { return [(i % 2 ? 1 : -1) * 2.6, 2.4 + Math.sin(i) * 0.3, 20 - i]; }) : null; if (lights) g.add(lights);
    return { path: [[0, 9, 30], [0, 4, 10], [1, 3.2, -6], [-1, 3.2, -34], [1, 3.4, -62], [0, 6, -96]], look: [[0, 1.5, -10], [0, 2.5, -12], [0, 2.5, -24], [6, 1.5, -50], [0, 2.5, -80], [0, 2, -140]],
      spots: [[0, 4.2, -12], [-6, 2, -20], [6, 3.6, -50], [0, 4.2, -42], [-6, 2, -72], [0, 4.2, -102]],
      tick: function (tt, dt) { var p = petals.geometry.attributes.position; for (var i = 0; i < p.count; i++) { var y = p.getY(i) - dt * 0.5; if (y < 0) y = 10; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(tt + i) * dt * 0.3); } p.needsUpdate = true; var fp = foun.geometry.attributes.position; for (var j = 0; j < fp.count; j++) { var k = ((tt * 0.8 + j / fp.count) % 1); fp.setXYZ(j, 6 + Math.cos(j) * k * 1.6, 3 + k * 1.6 - k * k * 3, -50 + Math.sin(j) * k * 1.6); } fp.needsUpdate = true; } };
  };
  W.space = function (g, P, d) {
    var stars = points(2500, "#ffffff", 0.5, function () { var r = 200 + rnd() * 200, t = rnd() * 6.28, p = Math.acos(2 * rnd() - 1); return [r * Math.sin(p) * Math.cos(t), r * Math.cos(p), r * Math.sin(p) * Math.sin(t)]; }); g.add(stars);
    var planets = [];
    [[P.c1, 12, -30, 4, -80], [P.c2, 6, 26, -8, -40], [P.c3, 3, -14, 10, -10], ["#e9d8b4", 18, 40, 18, -170]].forEach(function (p, i) { var pl = ball(g, p[1], p[0], p[2], p[3], p[4], { r: 0.7 }, 24); planets.push(pl); if (i === 0) { var ring = new T.Mesh(new T.RingGeometry(p[1] * 1.4, p[1] * 2, 48), new T.MeshBasicMaterial({ color: col(P.c3), side: T.DoubleSide, transparent: true, opacity: 0.55 })); ring.position.copy(pl.position); ring.rotation.x = 1.2; g.add(ring); } });
    var neb = points(400, P.c1, 3.5, function () { return [(rnd() - 0.5) * 120, (rnd() - 0.5) * 40, -60 - rnd() * 120]; }); neb.material.opacity = 0.35; g.add(neb);
    var rocks = []; for (var r = 0; r < 40; r++) { var rk = new T.Mesh(new T.DodecahedronGeometry(0.4 + rnd() * 0.9), mat("#6b6f7a")); rk.position.set((rnd() - 0.5) * 40, (rnd() - 0.5) * 16, 10 - rnd() * 120); rk.userData.s = rnd(); g.add(rk); rocks.push(rk); }
    var ship = new T.Group(); cone(ship, 0.6, 2.4, "#e9ecef", 0, 0, 0, { m: 0.5 }).rotation.x = -Math.PI / 2; ball(ship, 0.3, P.c2, 0, 0, 1.4, { e: P.c2, ei: 2 }); ship.position.set(0, -1, -6); g.add(ship);
    return { path: [[0, 4, 30], [0, 2, 10], [-4, 4, -10], [6, 0, -40], [-6, 6, -80], [0, 10, -130]], look: [[0, 0, -40], [-10, 6, -20], [-20, 6, -60], [20, -4, -50], [-20, 2, -110], [40, 18, -170]],
      spots: [[-14, 14, -10], [26, 2, -40], [-30, 18, -80], [6, -3, -60], [40, 38, -170], [0, -1, -6]],
      tick: function (t, dt) { planets.forEach(function (p, i) { p.rotation.y += dt * (0.05 + i * 0.03); }); rocks.forEach(function (r) { r.rotation.x += dt * r.userData.s; r.rotation.y += dt * r.userData.s; }); stars.rotation.y += dt * 0.005; ship.position.x = Math.sin(t * 0.6) * 3; ship.position.y = -1 + Math.cos(t * 0.8) * 1; } };
  };
  var NAMES = Object.keys(W);


  /* ---------------- the page over the world: glass panels, labels and the section rail ---------------- */
  var R0 = ":root[data-look=world]";
  var CSS = [
    ".world-cv{position:fixed;inset:0;z-index:-1;display:block;pointer-events:none}",
    R0 + "{background:var(--deep)}" + R0 + " body{background:transparent!important}",
    R0 + ".world-flat body{background:radial-gradient(120% 80% at 70% 0%,color-mix(in srgb,var(--c1) 45%,var(--deep)),var(--deep) 70%) fixed}",
    R0 + " body>main," + R0 + " main>section," + R0 + " main>section.band," + R0 + " .band{background:transparent!important;border:0!important;box-shadow:none!important}",
    R0 + " main>section{padding-block:clamp(56px,16vh,180px)!important;position:relative}",
    R0 + " main>section:not(.hero)>.wrap{background:color-mix(in srgb,var(--surface) 78%,transparent);-webkit-backdrop-filter:blur(18px) saturate(1.35);backdrop-filter:blur(18px) saturate(1.35);border:1px solid color-mix(in srgb,var(--text) 12%,transparent);border-radius:calc(var(--r) + 10px);padding:clamp(22px,4vw,52px);box-shadow:0 30px 80px -30px rgba(0,0,0,.45),inset 0 1px 0 color-mix(in srgb,#fff 18%,transparent)}",
    R0 + " main>section.hero{min-height:calc(100vh - 70px);min-height:calc(100svh - 70px);display:flex;align-items:center;padding-block:clamp(40px,10vh,120px)!important}",
    R0 + " main>section.hero>.wrap{width:100%}",
    R0 + " .hero-in{max-width:620px;margin-inline:max(24px,calc((100vw - 1180px)/2)) auto!important;text-align:left;background:color-mix(in srgb,var(--surface) 66%,transparent);-webkit-backdrop-filter:blur(16px) saturate(1.3);backdrop-filter:blur(16px) saturate(1.3);border:1px solid color-mix(in srgb,var(--text) 12%,transparent);border-radius:calc(var(--r) + 14px);padding:clamp(24px,4vw,52px)!important;box-shadow:0 40px 90px -30px rgba(0,0,0,.5);display:block!important;grid-template-columns:none!important}",
    R0 + " .hero-in .h1{font-size:clamp(34px,4.6vw,64px)}",
    R0 + " .hero-in .cta-row," + R0 + " .hero-in .badges{justify-content:flex-start!important}" + R0 + " .hero-in .hero-lede{margin-inline:0!important}",
    "@media (max-width:760px){" + R0 + " .hero-in{margin-inline:14px!important;text-align:center;max-width:none}" + R0 + " .hero-in .cta-row," + R0 + " .hero-in .badges{justify-content:center!important}" + R0 + " .hero-in .hero-lede{margin-inline:auto!important}" + R0 + " main>section.hero{align-items:flex-end;min-height:calc(100svh - 64px);padding-block:24vh 22px!important}" + R0 + " .hero-in .badges{display:none!important}" + R0 + " .hero-in .h1{font-size:34px}" + R0 + " .hero-in .cta-row{margin-top:20px}}",
    R0 + " .hero-in>*:not(.hero-text){display:none}",
    R0 + " .nav{background:transparent!important}",
    R0 + " .nav-in{background:color-mix(in srgb,var(--surface) 70%,transparent);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);border:1px solid color-mix(in srgb,var(--text) 12%,transparent);border-radius:999px;margin-top:12px;padding-inline:20px 10px}",
    R0 + " body>footer,:root[data-look=world] .foot{background:color-mix(in srgb,var(--deep) 82%,transparent)!important;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}",
    ".world-spots{position:fixed;inset:0;z-index:30;pointer-events:none;overflow:hidden}",
    ".world-spot{position:absolute;left:0;top:0;display:flex;align-items:center;gap:8px;margin:-11px 0 0 -11px;padding:0;border:0;background:none;font:600 13px/1 var(--fb);color:#fff;cursor:pointer;opacity:0;transition:opacity .35s;pointer-events:none;white-space:nowrap}",
    ".world-spot.on{opacity:1;pointer-events:auto}",
    ".world-spot i{position:relative;width:22px;height:22px;border-radius:50%;background:var(--c1);box-shadow:0 0 0 4px color-mix(in srgb,var(--c1) 35%,transparent),0 6px 18px rgba(0,0,0,.4);flex:none}",
    ".world-spot i::after{content:'';position:absolute;inset:-8px;border-radius:50%;border:2px solid var(--c1);animation:worldPing 2.2s ease-out infinite}",
    ".world-spot span{padding:7px 12px;border-radius:999px;background:rgba(10,12,20,.62);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.18);transform:translateX(-4px);opacity:.92;transition:transform .25s,opacity .25s}",
    ".world-spot:hover span,.world-spot:focus-visible span{transform:none;opacity:1;background:var(--c1);color:var(--on-c1,#fff)}",
    ".world-spot:focus-visible{outline:none}.world-spot:focus-visible i{outline:2px solid #fff;outline-offset:4px}",
    "@keyframes worldPing{0%{transform:scale(.6);opacity:.9}100%{transform:scale(1.5);opacity:0}}",
    ".world-rail{position:fixed;right:clamp(10px,1.6vw,22px);top:50%;transform:translateY(-50%);z-index:40;display:flex;flex-direction:column;gap:12px;padding:12px 8px;border-radius:999px;background:color-mix(in srgb,var(--surface) 55%,transparent);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border:1px solid color-mix(in srgb,var(--text) 14%,transparent)}",
    ".world-rail button{width:10px;height:10px;padding:0;border-radius:50%;border:0;background:color-mix(in srgb,var(--text) 35%,transparent);cursor:pointer;transition:transform .25s,background .25s}",
    ".world-rail button:hover{transform:scale(1.35)}.world-rail button.now{background:var(--c1);transform:scale(1.35)}",
    "@media (max-width:760px){.world-rail{display:none}.world-spot span{font-size:12px;padding:6px 10px}" + R0 + " main>section:not(.hero){padding-block:18vh!important}" + R0 + " main>section:not(.hero)>.wrap{margin-inline:12px;width:auto}}",
    "@media (prefers-reduced-motion:reduce){.world-spot i::after{animation:none}}",
  ].join("\n");
  function addCss() { if (document.getElementById("world3d-css")) return; var st2 = document.createElement("style"); st2.id = "world3d-css"; st2.textContent = CSS; document.head.appendChild(st2); }

  /* ---------------- running a world ---------------- */
  var st = null;
  function palette() { return { c1: css("--c1") || "#5b7cff", c2: css("--c2") || "#ff8a5b", c3: css("--c3") || "#43c59e", deep: css("--deep") || "#1b2236", bg: css("--bg") || "#0b0f17" }; }
  function sections() { return [].slice.call(document.querySelectorAll("main>section")).filter(function (s) { return s.offsetHeight > 40 && !s.classList.contains("hero"); }); }
  function title(s) { var h = s.querySelector(".h2, h2, .eyebrow"); return h ? h.textContent.trim().replace(/\s+/g, " ").slice(0, 28) : ""; }
  function start() {
    var spec = H.dataset.world || "", parts = spec.split("-"), name = W[parts[0]] ? parts[0] : "city", tod = TOD[parts[1]] ? parts[1] : "dusk", d = TOD[tod];
    if (st && st.spec === spec) return; stop();
    var cv = document.createElement("canvas"); cv.className = "world-cv"; cv.setAttribute("aria-hidden", "true"); document.body.prepend(cv);
    var R; try { R = new T.WebGLRenderer({ canvas: cv, antialias: !PHONE, powerPreference: "high-performance" }); } catch (e) { cv.remove(); H.classList.add("world-flat"); return; }
    var dpr = Math.min(window.devicePixelRatio || 1, PHONE ? 1.5 : 1.75); R.setPixelRatio(dpr); R.outputEncoding = T.sRGBEncoding;
    var S = new T.Scene(), P = palette(), g = new T.Group(); S.add(g);
    S.background = skyTex(d.sky[0], d.sky[1]); S.fog = new T.Fog(col(d.fog), d.night ? 30 : 45, d.night ? 190 : 230);
    S.add(new T.HemisphereLight(col(d.hemi[0]), col(d.hemi[1]), d.ambI)); var sun = new T.DirectionalLight(col(d.sun), d.sunI); sun.position.set(30, 50, 20); S.add(sun);
    if (d.night) { var pl = new T.PointLight(col(P.c1), 1.2, 60); pl.position.set(0, 8, -20); S.add(pl); }
    rnd = (function () { var s = 7 + name.length * 131 + tod.length * 17; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();
    var w = W[name](g, P, d);
    // rooms get a ceiling and an end wall, so no sky shows above or beyond them
    var ROOM = { interior: [16, 7, 30, -120], cafe: [20, 7, 22, -100], shop: [22, 7, 22, -110], gym: [24, 8, 22, -100], clinic: [20, 7, 22, -110], library: [18, 7.6, 22, -120], workshop: [32, 14, 30, -140] }[name];
    if (ROOM) { var cl = mix(P.deep, "#ffffff", d.night ? 0.12 : 0.75), len = ROOM[2] - ROOM[3]; box(g, ROOM[0] + 2, 0.3, len, cl, 0, ROOM[1], (ROOM[2] + ROOM[3]) / 2); box(g, ROOM[0] + 2, ROOM[1], 0.4, mix(cl, P.c1, 0.15), 0, 0, ROOM[3]); box(g, ROOM[0] + 2, ROOM[1], 0.4, cl, 0, 0, ROOM[2]); }
    var cam = new T.PerspectiveCamera(PHONE ? 62 : 52, 1, 0.1, 600);
    var V = function (a) { return new T.Vector3(a[0], a[1], a[2]); };
    var path = new T.CatmullRomCurve3(w.path.map(V)), look = new T.CatmullRomCurve3(w.look.map(V));
    // the labels: one per section, placed on the world's spots
    // the page may be drawn again (the Studio's preview): find the section by its id when clicked
    var go = function (s) { var el = (s.id && document.getElementById(s.id)) || s; el.scrollIntoView({ behavior: STILL ? "auto" : "smooth", block: "start" }); };
    var layer = document.createElement("div"); layer.className = "world-spots"; document.body.appendChild(layer);
    var secs = sections().filter(function (s) { return title(s); }).slice(0, w.spots.length), spots = secs.map(function (s, i) { var b = document.createElement("button"); b.type = "button"; b.className = "world-spot"; b.innerHTML = "<i></i><span></span>"; b.lastChild.textContent = title(s); b.addEventListener("click", function () { go(s); }); layer.appendChild(b); return { el: b, p: V(w.spots[i]), sec: s }; });
    var rail = document.createElement("nav"); rail.className = "world-rail"; rail.setAttribute("aria-label", "Sections");
    var top = document.createElement("button"); top.type = "button"; top.title = "Top"; top.setAttribute("aria-label", "Top"); top.addEventListener("click", function () { scrollTo({ top: 0, behavior: STILL ? "auto" : "smooth" }); }); rail.appendChild(top);
    secs.forEach(function (s) { var b = document.createElement("button"); b.type = "button"; b.title = title(s); b.setAttribute("aria-label", title(s)); b.addEventListener("click", function () { go(s); }); rail.appendChild(b); }); document.body.appendChild(rail);
    var mx = 0, my = 0, tx = 0, ty = 0, pr = 0, prT = 0, clock = new T.Clock(), raf = 0, slow = 0, frames = 0, last = performance.now(), live = true;
    var onMove = function (e) { tx = (e.clientX / innerWidth - 0.5) * 2; ty = (e.clientY / innerHeight - 0.5) * 2; };
    var onTilt = function (e) { if (e.gamma == null) return; tx = Math.max(-1, Math.min(1, e.gamma / 30)); ty = Math.max(-1, Math.min(1, (e.beta - 40) / 30)); };
    var onScroll = function () { var max = Math.max(1, document.documentElement.scrollHeight - innerHeight); prT = Math.min(1, Math.max(0, scrollY / max)); if (STILL) draw(0); };
    var size = function () { var w2 = innerWidth, h2 = innerHeight; R.setSize(w2, h2, false); cv.style.width = w2 + "px"; cv.style.height = h2 + "px"; cam.aspect = w2 / h2; cam.updateProjectionMatrix(); if (STILL) draw(0); };
    var v = new T.Vector3(), lk = new T.Vector3(), active = -1;
    function draw(dt) {
      pr += (prT - pr) * (STILL ? 1 : Math.min(1, dt * 3)); mx += (tx - mx) * Math.min(1, dt * 2.5); my += (ty - my) * Math.min(1, dt * 2.5);
      path.getPoint(pr, v); look.getPoint(pr, lk);
      // in the hero the copy sits on the left: turn the camera so the world's subject sits on the right
      var side = !PHONE && innerWidth > 900 ? Math.max(0, 1 - pr / 0.1) * v.distanceTo(lk) * 0.22 : 0;
      cam.position.copy(v); cam.position.x += mx * 1.6; cam.position.y -= my * 0.8; cam.lookAt(lk.x + mx * 2.4 - side, lk.y - my * 1.2, lk.z);
      R.render(S, cam);
      // labels follow their spots; hidden behind the camera, off screen or under a panel
      var panels = [].slice.call(document.querySelectorAll("main>section>.wrap")).map(function (p) { return p.getBoundingClientRect(); });
      var near = -1, nd = 1e9, shown = [], lw = PHONE ? 130 : 190;
      spots.forEach(function (s, i) {
        var q = s.p.clone().project(cam), x = (q.x + 1) / 2 * innerWidth, y = (1 - q.y) / 2 * innerHeight, onS = q.z < 1 && x > 24 && x < innerWidth - lw - (PHONE ? 0 : 50) && y > 90 && y < innerHeight - 60;
        // not under a panel, and not on top of another label
        var under = panels.some(function (r) { return x + lw > r.left - 12 && x - 14 < r.right + 12 && y > r.top - 24 && y < r.bottom + 24; });
        var crowd = shown.some(function (o) { return Math.abs(o[0] - x) < lw && Math.abs(o[1] - y) < 40; }), on = onS && !under && !crowd;
        if (on) shown.push([x, y]);
        s.el.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)"; s.el.classList.toggle("on", on);
        var r = s.sec.getBoundingClientRect(), dd = Math.abs(r.top + r.height / 2 - innerHeight / 2); if (dd < nd) { nd = dd; near = i; }
      });
      if (near !== active) { active = near; [].forEach.call(rail.children, function (b, i) { b.classList.toggle("now", i === (scrollY < innerHeight * 0.5 ? 0 : near + 1)); }); }
    }
    function loop() {
      raf = requestAnimationFrame(loop); if (!live) return;
      var dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime; if (w.tick) w.tick(t, dt); draw(dt);
      // a slow device gets fewer pixels, then a still picture
      frames++; var now = performance.now(); if (now - last > 2000) { var fps = frames * 1000 / (now - last); frames = 0; last = now; if (fps < 28) { slow++; if (slow === 1) R.setPixelRatio(1); else if (slow === 2) R.setPixelRatio(0.75); else if (slow >= 4) { cancelAnimationFrame(raf); STILL = true; draw(0); } } }
    }
    var vis = function () { live = !document.hidden; clock.getDelta(); };
    addEventListener("resize", size); addEventListener("scroll", onScroll, { passive: true }); addEventListener("pointermove", onMove, { passive: true }); if (PHONE) addEventListener("deviceorientation", onTilt, { passive: true }); document.addEventListener("visibilitychange", vis);
    size(); onScroll(); pr = prT; if (STILL) draw(0); else loop();
    H.classList.add("world-on");
    st = { spec: spec, stop: function () { cancelAnimationFrame(raf); removeEventListener("resize", size); removeEventListener("scroll", onScroll); removeEventListener("pointermove", onMove); removeEventListener("deviceorientation", onTilt); document.removeEventListener("visibilitychange", vis); R.dispose(); cv.remove(); layer.remove(); rail.remove(); H.classList.remove("world-on"); } };
  }
  function stop() { if (st) { st.stop(); st = null; } }
  function run() {
    if (H.dataset.look !== "world" || !H.dataset.world) { stop(); return; }
    addCss();
    if (T) return start();
    if (window.THREE) { T = window.THREE; return start(); }
    var s = document.createElement("script"); s.src = BASE + "three.min.js"; s.onload = function () { T = window.THREE; if (T) start(); else H.classList.add("world-flat"); }; s.onerror = function () { H.classList.add("world-flat"); }; document.head.appendChild(s);
  }
  // the page draws itself after this file loads: wait for the sections, and again whenever the theme changes
  var tries = 0; (function wait() { if (document.querySelector("main>section") || tries++ > 80) setTimeout(run, 60); else setTimeout(wait, 100); })();
  try { new MutationObserver(function () { setTimeout(run, 80); }).observe(H, { attributes: true, attributeFilter: ["data-look", "data-world"] }); } catch (e) {}
  window.SiteWorld = { list: NAMES, times: Object.keys(TOD), run: run };
})();
