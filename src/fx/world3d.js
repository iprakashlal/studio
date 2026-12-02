/* 3D worlds (content.theme.world → html[data-world], with html[data-look=world]): a real-time 3D place behind the page —
   a city, a home, a café, a studio desk, hills, the sea, mountains, a workshop, a shop, a gym, a clinic, a library, a stage,
   a garden or space — drawn with three.js in the site's own colours, at day, dusk or night. The camera travels through it as
   the visitor scrolls, leans with the mouse (or the phone's tilt), and labelled spots in the world jump to the page's sections.
   With a scroll video (content.worldVideo → html[data-world-video], else /videos/path-flythrough.mp4) the film is scrubbed by
   scroll instead and three.js isn't loaded. A still picture or frame when the visitor asks for less motion, and a plain
   gradient when the browser can't draw 3D.
   Rendering: textured physically based materials (procedural canvas albedo, bump and roughness maps), bevelled geometry,
   a sky dome with image-based light, soft sun shadows, ACES filmic tone mapping, exponential fog and a gentle bloom.
   Source of truth: src/fx/world3d.js (synced to the templates as assets/world3d.js; three.js r128 is assets/three.min.js and
   its post-processing and environment extras are assets/three-fx.js, both MIT). */
(function () {
  "use strict";
  if (typeof document === "undefined" || window.SiteWorld) return;
  var H = document.documentElement, ME = document.currentScript, BASE = ME && ME.src ? ME.src.replace(/[^/]*$/, "") : "assets/";
  var STILL = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var PHONE = window.matchMedia && matchMedia("(max-width: 760px), (pointer: coarse)").matches;
  var css = function (n) { var v = getComputedStyle(H).getPropertyValue(n).trim(); return /^#|^rgb/.test(v) ? v : ""; };

  /* ---------------- small helpers ---------------- */
  var T, rnd = (function () { var s = 7; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();
  var HI = !PHONE; // a computer gets sharper textures, smoother bevels, 2048 shadows and bloom
  /** Colours are written as sRGB hex; three.js lights in linear light, so convert once here. */
  function col(c) { return c && c.isColor ? c.clone() : new T.Color(c).convertSRGBToLinear(); }
  function mix(a, b, t) { return col(a).lerp(col(b), t); }

  /* ---------------- procedural surface textures ----------------
     Each surface is drawn once into small tileable canvases: an albedo (a light grey pattern the material's colour tints),
     a height map for bumpMap and a roughness map. Geometry UVs are in metres, and each texture repeats every `s` metres. */
  var TEX = {}, TS = HI ? 256 : 128;
  function hash(i, j, s) { var h = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); }
  /** Tileable value noise on an n×n grid, sampled at (u, v) in 0..1. */
  function vn(u, v, n, s) { var x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); var i1 = (i + 1) % n, j1 = (j + 1) % n; i %= n; j %= n; var a = hash(i, j, s), b = hash(i1, j, s), c = hash(i, j1, s), d = hash(i1, j1, s); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; }
  function fbm(u, v, n, oct, s) { var t = 0, a = 0.5, w = 0; for (var o = 0; o < oct; o++) { t += vn(u, v, n << o, s + o) * a; w += a; a *= 0.5; } return t / w; }
  var KINDS = {
    // [metres per repeat, base roughness, bump scale, fn(u, v) → [albedo 0..1, height 0..1, roughness factor 0..1]]
    matte: [3, 0.75, 0.01, function (u, v) { var n = fbm(u, v, 4, 4, 1); return [0.9 + 0.1 * n, n, 0.85 + 0.15 * n]; }],
    plaster: [4, 0.85, 0.015, function (u, v) { var n = fbm(u, v, 6, 5, 2), b = fbm(u, v, 2, 3, 9); return [0.88 + 0.08 * n + 0.04 * b, n, 0.85 + 0.15 * n]; }],
    concrete: [6, 0.88, 0.02, function (u, v) { var n = fbm(u, v, 8, 5, 3), sp = hash(Math.floor(u * 256), Math.floor(v * 256), 4) > 0.97 ? -0.18 : 0, st = fbm(u, v, 2, 3, 5); return [0.74 + 0.16 * n + 0.1 * st + sp, n + sp, 0.8 + 0.2 * n]; }],
    asphalt: [5, 0.92, 0.012, function (u, v) { var gr = hash(Math.floor(u * 512), Math.floor(v * 512), 6), n = fbm(u, v, 6, 4, 7); return [0.45 + 0.25 * gr * n + 0.2 * n, gr, 0.85 + 0.15 * gr]; }],
    wood: [3, 0.55, 0.015, function (u, v) { var pl = Math.floor(v * 5), pv = v * 5 - pl, tone = hash(pl, 1, 8), off = hash(pl, 2, 8), x = (u + off) % 1, seam = pv < 0.03 || pv > 0.97 || Math.abs(((x * 2) % 1) - 0.5) > 0.495 ? 1 : 0, gn = fbm(x, v, 3, 3, 9), grain = 0.5 + 0.5 * Math.sin((pv * 18 + gn * 6 + x * 2) * 3.14); return [seam ? 0.45 : 0.72 + 0.12 * tone + 0.14 * grain, seam ? 0 : 0.6 + 0.4 * grain, seam ? 1 : 0.75 + 0.25 * grain]; }],
    tile: [2.4, 0.3, 0.02, function (u, v) { var tu = u * 4 % 1, tv = v * 4 % 1, gt = tu < 0.025 || tu > 0.975 || tv < 0.025 || tv > 0.975, t = hash(Math.floor(u * 4), Math.floor(v * 4), 10), n = fbm(u, v, 8, 3, 11); return gt ? [0.6, 0, 1] : [0.9 + 0.06 * t + 0.04 * n, 0.9, 0.6 + 0.3 * n]; }],
    brick: [2.4, 0.85, 0.04, function (u, v) { var row = Math.floor(v * 8), bu = u * 4 + (row % 2) * 0.5, bi = Math.floor(bu), fu = bu - bi, fv = v * 8 - row, mortar = fu < 0.04 || fv < 0.08, t = hash(bi % 4, row, 12), n = fbm(u, v, 16, 3, 13); return mortar ? [0.78 + 0.08 * n, 0.1, 1] : [0.62 + 0.22 * t + 0.16 * n, 0.8 + 0.2 * n, 0.8 + 0.2 * n]; }],
    metal: [2, 0.35, 0.004, function (u, v) { var s = fbm(u * 0.02, v, 64, 3, 14), n = fbm(u, v, 4, 3, 15); return [0.86 + 0.1 * s + 0.04 * n, s, 0.7 + 0.3 * s * n]; }],
    fabric: [0.6, 0.95, 0.01, function (u, v) { var w = 0.5 + 0.25 * Math.sin(u * 3.14 * 96) + 0.25 * Math.sin(v * 3.14 * 96), n = fbm(u, v, 8, 3, 16); return [0.82 + 0.1 * w + 0.08 * n, w, 0.9 + 0.1 * n]; }],
    grass: [4, 0.95, 0.04, function (u, v) { var bl = hash(Math.floor(u * 256), Math.floor(v * 256), 17), n = fbm(u, v, 6, 5, 18), p = fbm(u, v, 2, 2, 19); return [0.55 + 0.25 * n + 0.15 * bl + 0.1 * p, bl * 0.6 + n * 0.4, 0.85 + 0.15 * bl]; }],
    sand: [5, 0.95, 0.03, function (u, v) { var gr = hash(Math.floor(u * 512), Math.floor(v * 512), 20), rp = 0.5 + 0.5 * Math.sin((v * 7 + fbm(u, v, 4, 3, 21) * 2) * 6.283), n = fbm(u, v, 8, 3, 22); return [0.82 + 0.08 * gr + 0.1 * n, rp * 0.7 + gr * 0.3, 0.9 + 0.1 * gr]; }],
    rock: [8, 0.9, 0.06, function (u, v) { var n = fbm(u, v, 4, 6, 23), r = 1 - Math.abs(fbm(u, v, 8, 3, 24) * 2 - 1), cr = r > 0.95 ? -0.12 : 0; return [0.72 + 0.26 * n + cr, n + cr * 2, 0.8 + 0.2 * n]; }],
    bark: [1.5, 0.9, 0.06, function (u, v) { var s = fbm(u, v * 0.1, 24, 3, 25), n = fbm(u, v, 8, 3, 26); return [0.5 + 0.35 * s + 0.15 * n, s, 0.85 + 0.15 * n]; }],
    leaf: [2, 0.7, 0.05, function (u, v) { var c = fbm(u, v, 16, 3, 27), n = fbm(u, v, 4, 3, 28); return [0.6 + 0.3 * c + 0.1 * n, c, 0.6 + 0.4 * c]; }],
    water: [14, 0.06, 0.06, function (u, v) { var w = 0.5 + 0.2 * Math.sin((u + fbm(u, v, 4, 2, 29) * 0.4) * 6.283 * 6) + 0.3 * fbm(u, v, 8, 4, 30); return [0.92 + 0.08 * w, w, 0.7 + 0.3 * w]; }],
  };
  function canvasTex(px, size, srgb) { var cv = document.createElement("canvas"); cv.width = cv.height = size; var x = cv.getContext("2d"), im = x.createImageData(size, size); im.data.set(px); x.putImageData(im, 0, 0); var t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = HI ? 8 : 2; if (srgb) t.encoding = T.sRGBEncoding; return t; }
  function tex(k) {
    if (TEX[k]) return TEX[k];
    var K = KINDS[k], n = TS, a = new Uint8ClampedArray(n * n * 4), h = new Uint8ClampedArray(n * n * 4), r = new Uint8ClampedArray(n * n * 4);
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) { var o = K[3](i / n, j / n), p = (j * n + i) * 4, A = Math.max(0, Math.min(1, o[0])) * 255, Hh = Math.max(0, Math.min(1, o[1])) * 255, Rr = Math.max(0.05, Math.min(1, o[2])) * 255; a[p] = a[p + 1] = a[p + 2] = A; h[p] = h[p + 1] = h[p + 2] = Hh; r[p] = r[p + 1] = r[p + 2] = Rr; a[p + 3] = h[p + 3] = r[p + 3] = 255; }
    var t = { map: canvasTex(a, n, true), bump: canvasTex(h, n), rough: canvasTex(r, n), r: K[1], bs: K[2] };
    [t.map, t.bump, t.rough].forEach(function (x) { x.repeat.set(1 / K[0], 1 / K[0]); });
    return (TEX[k] = t);
  }
  /** A city facade: wall panels with a grid of glazed windows; some windows lit at night (emissiveMap). 4×4 windows per 8 m. */
  function facade() {
    if (TEX.facade) return TEX.facade;
    var n = HI ? 512 : 256, a = new Uint8ClampedArray(n * n * 4), h = new Uint8ClampedArray(n * n * 4), r = new Uint8ClampedArray(n * n * 4), e = new Uint8ClampedArray(n * n * 4);
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
      var u = i / n, v = j / n, cu = u * 4 % 1, cv = v * 4 % 1, wi = Math.floor(u * 4), wj = Math.floor(v * 4), p = (j * n + i) * 4, nz = fbm(u, v, 8, 3, 31);
      var glass = cu > 0.16 && cu < 0.84 && cv > 0.2 && cv < 0.86, frame = !glass && cu > 0.13 && cu < 0.87 && cv > 0.17 && cv < 0.89, mull = glass && Math.abs(cu - 0.5) < 0.012, sill = cv > 0.12 && cv <= 0.17 && cu > 0.1 && cu < 0.9;
      var A, Hh, Rr, E = 0;
      if (glass && !mull) { var refl = 0.25 + 0.35 * (1 - (cv - 0.2) / 0.66) + 0.08 * hash(wi, wj, 32); A = refl; Hh = 0.2; Rr = 0.08; E = hash(wi, wj, 33) > 0.55 ? 0.75 + 0.25 * (1 - Math.abs(cu - 0.5) * 1.6) : 0; }
      else if (frame || mull) { A = 0.3; Hh = 0.55; Rr = 0.4; }
      else if (sill) { A = 0.95; Hh = 0.9; Rr = 0.7; }
      else { A = 0.82 + 0.12 * nz; Hh = 0.75 + 0.25 * nz; Rr = 0.8 + 0.2 * nz; }
      a[p] = a[p + 1] = a[p + 2] = A * 255; h[p] = h[p + 1] = h[p + 2] = Hh * 255; r[p] = r[p + 1] = r[p + 2] = Rr * 255; e[p] = E * 255; e[p + 1] = E * 200; e[p + 2] = E * 140; a[p + 3] = h[p + 3] = r[p + 3] = e[p + 3] = 255;
    }
    var t = { map: canvasTex(a, n, true), bump: canvasTex(h, n), rough: canvasTex(r, n), em: canvasTex(e, n, true) };
    [t.map, t.bump, t.rough, t.em].forEach(function (x) { x.repeat.set(1 / 8, 1 / 8); });
    return (TEX.facade = t);
  }

  /* ---------------- materials ----------------
     mat(colour, { t: surface, r: roughness, m: metalness, e: glow colour, ei: glow strength, op: opacity }).
     Without a surface: metal when metalness ≥ .5, cloth when very rough, else a fine matte grain. Glowing parts stay clean. */
  var ENVI = 1, MATS = [];
  function mat(c, o) {
    o = o || {};
    var k = o.t || (o.m >= 0.5 ? "metal" : o.r >= 0.9 ? "fabric" : "matte"), p = { color: col(c), metalness: o.m || 0 };
    if (k === "glass") { var gm = new T.MeshPhysicalMaterial({ color: col(c), metalness: 0, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: o.op == null ? 0.35 : o.op, envMapIntensity: 1.6 }); MATS.push(gm); return gm; }
    if (o.e) { p.emissive = col(o.e); p.emissiveIntensity = o.ei == null ? 1 : o.ei; p.roughness = o.r == null ? 0.4 : o.r; }
    else if (k !== "none") { var t = tex(k); p.map = t.map; p.bumpMap = t.bump; p.bumpScale = t.bs; p.roughnessMap = t.rough; p.roughness = o.r == null ? t.r : o.r; }
    else p.roughness = o.r == null ? 0.8 : o.r;
    if (o.op != null) { p.transparent = true; p.opacity = o.op; }
    var m = o.cc ? new T.MeshPhysicalMaterial(Object.assign(p, { clearcoat: o.cc, clearcoatRoughness: 0.15 })) : new T.MeshStandardMaterial(p); MATS.push(m); return m;
  }

  /* ---------------- geometry with real-world detail ----------------
     UVs are in metres so a texture keeps its scale on any size. Boxes get rounded edges (a bevel of a few cm) with smooth
     normals, so light catches the edges as it does on real furniture and buildings. */
  var GEO = {};
  function uvScale(geo, sx, sy) { var uv = geo.attributes.uv; for (var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy); return geo; }
  function rbox(w, h, d) {
    var key = "b" + w.toFixed(3) + "," + h.toFixed(3) + "," + d.toFixed(3); if (GEO[key]) return GEO[key];
    var hs = [w / 2, h / 2, d / 2], r = Math.min(0.12, Math.min(w, h, d) * 0.18), n = HI ? 5 : 3;
    if (r < 0.008) return (GEO[key] = boxUv(new T.BoxGeometry(w, h, d), w, h, d));
    var geo = new T.BoxGeometry(w, h, d, n, n, n), P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, per = (n + 1) * (n + 1);
    var off = n === 5 ? [0, 0.29, 1, -1, -0.29, 0] : [0, 1, -1, 0]; // distance in from each edge, in bevel radii (negative: from the far edge)
    var v = [0, 0, 0], q = [0, 0, 0];
    for (var i = 0; i < P.count; i++) {
      v[0] = P.getX(i); v[1] = P.getY(i); v[2] = P.getZ(i);
      for (var a = 0; a < 3; a++) { var f = Math.round((v[a] / hs[a] + 1) / 2 * n), e = off[f]; v[a] = f === 0 || f === n ? v[a] : e > 0 ? -hs[a] + e * r : hs[a] + e * r; }
      var face = Math.floor(i / per); // +x −x +y −y +z −z
      if (face < 2) U.setXY(i, v[2] * (face ? 1 : -1), v[1]); else if (face < 4) U.setXY(i, v[0], v[2] * (face === 2 ? -1 : 1)); else U.setXY(i, v[0] * (face === 4 ? 1 : -1), v[1]);
      for (var b = 0; b < 3; b++) q[b] = Math.max(-hs[b] + r, Math.min(hs[b] - r, v[b]));
      var dx = v[0] - q[0], dy = v[1] - q[1], dz = v[2] - q[2], L = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (L > 1e-6) { dx /= L; dy /= L; dz /= L; P.setXYZ(i, q[0] + dx * r, q[1] + dy * r, q[2] + dz * r); N.setXYZ(i, dx, dy, dz); } else P.setXYZ(i, v[0], v[1], v[2]);
    }
    return (GEO[key] = geo);
  }
  function boxUv(geo, w, h, d) { var U = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (var i = 0; i < U.count; i++) { var f = Math.floor(i / 4); U.setXY(i, U.getX(i) * dims[f][0], U.getY(i) * dims[f][1]); } return geo; }
  /** Smooth 3D noise, for natural lumps on foliage, rocks and ground. */
  function n3(x, y, z) { var i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), fx = x - i, fy = y - j, fz = z - k; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz); var l = function (a, b, t) { return a + (b - a) * t; }, h = function (a, b, c) { return hash(a + c * 57, b, 41); }; return l(l(l(h(i, j, k), h(i + 1, j, k), fx), l(h(i, j + 1, k), h(i + 1, j + 1, k), fx), fy), l(l(h(i, j, k + 1), h(i + 1, j, k + 1), fx), l(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), fx), fy), fz); }
  function lumpy(geo, amt, fr, seed) { var P = geo.attributes.position, v = new T.Vector3(); for (var i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); var L = v.length() || 1, k = 1 + (n3(v.x * fr + seed, v.y * fr, v.z * fr) - 0.5) * 2 * amt + (n3(v.x * fr * 3 + seed, v.y * fr * 3, v.z * fr * 3) - 0.5) * amt * 0.5; v.multiplyScalar(k); P.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); return geo; }

  function shadowy(m) { m.castShadow = m.receiveShadow = true; return m; }
  /** Many copies of one shape in one draw: items are [x, y, z, sx, sy, sz, colour?, rotY?]; y is the bottom of each copy. */
  function inst(g, geo, m, items) {
    var im = new T.InstancedMesh(geo, m, items.length), o = new T.Object3D(), c = new T.Color();
    items.forEach(function (it, i) { o.position.set(it[0], it[1] + (it[4] || 1) / 2 * (it[8] == null ? 1 : it[8]), it[2]); o.scale.set(it[3] || 1, it[4] || 1, it[5] || 1); o.rotation.set(0, it[7] || 0, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (it[6] && im.setColorAt) im.setColorAt(i, it[6].isColor ? it[6] : col(it[6])); });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; g.add(shadowy(im)); return im;
  }
  function box(g, w, h, d, c, x, y, z, o) { var m = new T.Mesh(rbox(w, h, d), c.isMaterial || Array.isArray(c) ? c : mat(c, o)); m.position.set(x, y + h / 2, z); g.add(shadowy(m)); return m; }
  function cylGeo(r1, r2, h, seg) { var key = "c" + [r1, r2, h, seg].join(); if (GEO[key]) return GEO[key]; return (GEO[key] = uvScale(new T.CylinderGeometry(r1, r2, h, seg), Math.PI * (r1 + r2), h)); }
  function cyl(g, r1, r2, h, c, x, y, z, o, seg) { var m = new T.Mesh(cylGeo(r1, r2, h, Math.max(seg || 10, HI ? 24 : 12)), c.isMaterial ? c : mat(c, o)); m.position.set(x, y + h / 2, z); g.add(shadowy(m)); return m; }
  function ball(g, r, c, x, y, z, o, seg) { var s = Math.max(seg || 12, HI ? 28 : 14), key = "s" + r + "," + s, geo = GEO[key] || (GEO[key] = uvScale(new T.SphereGeometry(r, s, Math.round(s * 0.7)), Math.PI * 2 * r, Math.PI * r)); var m = new T.Mesh(geo, c.isMaterial ? c : mat(c, o)); m.position.set(x, y, z); g.add(shadowy(m)); return m; }
  function cone(g, r, h, c, x, y, z, o, seg) { var s = seg && seg < 6 ? seg : Math.max(seg || 7, HI ? 28 : 14), key = "k" + [r, h, s].join(), geo = GEO[key] || (GEO[key] = uvScale(new T.ConeGeometry(r, h, s), Math.PI * 2 * r, h)); var m = new T.Mesh(geo, c.isMaterial ? c : mat(c, o)); m.position.set(x, y + h / 2, z); g.add(shadowy(m)); return m; }
  function plane(g, w, d, c, y, o) { var m = new T.Mesh(uvScale(new T.PlaneGeometry(w, d), w, d), c.isMaterial ? c : mat(c, o)); m.rotation.x = -Math.PI / 2; m.position.y = y || 0; m.receiveShadow = true; g.add(m); return m; }
  /** Trees go into one batch per world (see plantForest): a tapered bark trunk and three lumpy leaf clusters, or a pine. */
  var FOREST = null;
  function tree(g, x, z, s, leaf, trunk, pine) { (FOREST || (FOREST = [])).push({ x: x, z: z, s: s, leaf: leaf, trunk: trunk || "#6b4a32", pine: pine, r: rnd(), g: g }); }
  function plantForest() {
    if (!FOREST || !FOREST.length) return; var byG = new Map();
    FOREST.forEach(function (t) { if (!byG.has(t.g)) byG.set(t.g, []); byG.get(t.g).push(t); }); FOREST = null;
    byG.forEach(function (list, g) {
      var trunks = [], crowns = [[], [], []], pines = [], leafM = mat("#ffffff", { t: "leaf" }), barkM = mat("#ffffff", { t: "bark" });
      list.forEach(function (t) {
        var s = t.s, lc = col(t.leaf), tc = col(t.trunk);
        if (t.pine) { trunks.push([t.x, 0, t.z, 0.14 * s, 1.4 * s, 0.14 * s, tc, t.r * 6]); for (var k = 0; k < 3; k++) pines.push([t.x, (0.9 + k * 0.85) * s, t.z, (1.05 - k * 0.28) * s, (1.5 - k * 0.2) * s, (1.05 - k * 0.28) * s, lc.clone().multiplyScalar(0.85 + 0.25 * hash(k, t.r * 99, 50)), t.r * 6 + k]); return; }
        trunks.push([t.x, 0, t.z, 0.16 * s, 1.7 * s, 0.16 * s, tc, t.r * 6]);
        for (var c = 0; c < 3; c++) { var a = t.r * 6.28 + c * 2.1, rr = c ? 0.45 * s : 0, cs = (c ? 0.75 : 1) * s * (0.9 + 0.2 * hash(c, t.r * 77, 51)); crowns[c].push([t.x + Math.cos(a) * rr, (c ? 1.7 : 2.1) * s, t.z + Math.sin(a) * rr, cs, cs * 0.9, cs, lc.clone().multiplyScalar(0.8 + 0.35 * hash(c, t.r * 91, 52)), a, 0]); }
      });
      inst(g, cylGeo(0.6, 1, 1, HI ? 10 : 7), barkM, trunks);
      crowns.forEach(function (it, c) { if (it.length) inst(g, lumpy(uvScale(new T.SphereGeometry(1, HI ? 18 : 10, HI ? 14 : 8), 6, 3), 0.22, 1.3, c * 7), leafM, it); });
      if (pines.length) inst(g, lumpy(uvScale(new T.ConeGeometry(1, 1, HI ? 16 : 9, 3), 6, 3), 0.12, 2.2, 3), leafM, pines);
    });
  }
  function plant(g, x, y, z, leaf, pot) { cyl(g, 0.22, 0.17, 0.4, pot || "#c96f4a", x, y, z, { t: "concrete" }); var lg = GEO.plantLeaf || (GEO.plantLeaf = lumpy(uvScale(new T.SphereGeometry(0.22, 14, 10), 1.4, 0.7), 0.25, 6, 4)), lm = mat(leaf, { t: "leaf" }); for (var i = 0; i < 5; i++) { var l = new T.Mesh(lg, lm); l.position.set(x + Math.cos(i * 1.3) * 0.18, y + 0.55 + (i % 2) * 0.18, z + Math.sin(i * 1.3) * 0.18); l.scale.set(1, 1.5, 1); l.rotation.y = i; g.add(shadowy(l)); } }
  /** Uneven ground: broad hills plus small lumps, so nothing is perfectly flat. */
  function hills(w, d, amp, c, seg, fn, t) { var geo = new T.PlaneGeometry(w, d, seg * (HI ? 2 : 1), seg * (HI ? 2 : 1)), p = geo.attributes.position; for (var i = 0; i < p.count; i++) { var x = p.getX(i), y = p.getY(i); p.setZ(i, (fn ? fn(x, y) : (Math.sin(x * 0.08) * Math.cos(y * 0.06) + Math.sin(x * 0.21 + y * 0.13) * 0.4) * amp) + (n3(x * 0.35, y * 0.35, 1) - 0.5) * 0.5 + (n3(x * 1.3, y * 1.3, 2) - 0.5) * 0.12); } geo.computeVertexNormals(); uvScale(geo, w, d); var m = new T.Mesh(geo, c.isMaterial ? c : mat(c, { t: t || "grass" })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m; }
  function sprite(c, size) { var cv = document.createElement("canvas"); cv.width = cv.height = 64; var x = cv.getContext("2d"), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new T.PointsMaterial({ size: size, map: new T.CanvasTexture(cv), color: col(c), transparent: true, depthWrite: false, blending: T.AdditiveBlending }); }
  function points(n, c, size, fn) { var g = new T.BufferGeometry(), a = new Float32Array(n * 3); for (var i = 0; i < n; i++) { var p = fn(i); a[i * 3] = p[0]; a[i * 3 + 1] = p[1]; a[i * 3 + 2] = p[2]; } g.setAttribute("position", new T.BufferAttribute(a, 3)); return new T.Points(g, sprite(c, size)); }

  /* ---------------- sky, sun and atmosphere for day, dusk and night ----------------
     sky: [zenith, horizon, ground]; sun: direction the light comes from; fog: FogExp2 density per metre; bloom strength. */
  var TOD = {
    day: { sky: ["#3f86d9", "#cfe4f6", "#8d9aa6"], fog: "#c8dcef", den: 0.0055, sun: "#fff1d8", sunI: 2.6, sunDir: [0.45, 0.75, 0.35], hemi: ["#cfe6ff", "#6b6152"], hemiI: 0.35, exp: 1.0, bloom: 0.22, env: 1, night: 0 },
    dusk: { sky: ["#2b2f6b", "#ff9a5c", "#3b2a3a"], fog: "#d98a72", den: 0.0075, sun: "#ffb070", sunI: 2.2, sunDir: [-0.25, 0.22, -0.95], hemi: ["#ffc6a0", "#40304a"], hemiI: 0.4, exp: 1.08, bloom: 0.45, env: 0.8, night: 0.45 },
    night: { sky: ["#03050c", "#16224a", "#05060b"], fog: "#0e1630", den: 0.009, sun: "#9fb6ff", sunI: 0.55, sunDir: [-0.35, 0.8, -0.4], hemi: ["#33437e", "#07080f"], hemiI: 0.35, exp: 1.25, bloom: 0.7, env: 0.35, night: 1 },
  };
  /** A sky dome: a gradient from zenith to horizon to ground, the sun's disc and glow, and stars at night. */
  function skyDome(d) {
    var sd = new T.Vector3().fromArray(d.sunDir).normalize();
    var m = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, depthTest: false, fog: false,
      uniforms: { top: { value: col(d.sky[0]) }, hor: { value: col(d.sky[1]) }, bot: { value: col(d.sky[2]) }, sunDir: { value: sd }, sunCol: { value: col(d.sun) }, night: { value: d.night } },
      vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }",
      fragmentShader: "uniform vec3 top, hor, bot, sunCol, sunDir; uniform float night; varying vec3 vDir;" +
        "float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }" +
        "void main(){ vec3 d = normalize(vDir); float y = d.y; vec3 c = y > 0.0 ? mix(hor, top, pow(y, 0.55)) : mix(hor, bot, pow(-y, 0.4));" +
        " float s = max(dot(d, normalize(sunDir)), 0.0); c += sunCol * (pow(s, 900.0) * (night > 0.9 ? 1.2 : 18.0) + pow(s, 12.0) * 0.35 * (1.0 - night * 0.6) + pow(s, 3.0) * 0.08);" +
        " if (night > 0.3 && y > 0.0) { vec3 q = floor(d * 380.0); float st = step(0.9965, h3(q)) * smoothstep(0.0, 0.25, y); c += vec3(st) * night * (0.6 + 0.8 * h3(q + 3.1)); }" +
        " gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}",
    });
    var dome = new T.Mesh(new T.SphereGeometry(500, 48, 24), m); dome.frustumCulled = false; dome.renderOrder = -1; return dome;
  }

  /* ---------------- the worlds ----------------
     Each gets (group, palette, time of day) and returns { path: camera stops, look: what the camera looks at,
     spots: places for the section labels, tick(t): what moves }. The camera goes from the first stop to the last. */
  var W = {};
  W.city = function (g, P, d) {
    plane(g, 1200, 1200, d.night ? "#2a2d35" : "#9aa0a8", 0, { t: "concrete" }); plane(g, 10, 400, d.night ? "#1b1d23" : "#4a4f57", 0.01, { t: "asphalt" });
    [-1, 1].forEach(function (s) { box(g, 3, 0.18, 400, d.night ? "#3a3d45" : "#b9bcc1", s * 6.5, 0, -100, { t: "concrete" }); box(g, 0.25, 0.22, 400, "#d4d6d8", s * 5.1, 0, -100, { t: "concrete" }); });
    for (var i = -30; i < 30; i++) box(g, 0.3, 0.02, 1.6, "#f5f0e0", 0, 0.01, i * 4, { e: "#f5f0e0", ei: 0.15 });
    var F = facade();
    for (var z = 30; z > -170; z -= 9) for (var s = -1; s <= 1; s += 2) {
      for (var row = 0; row < 3; row++) {
        var h = 6 + rnd() * (row ? 30 : 18), w = 5 + rnd() * 3, x = s * (10 + row * 9 + rnd() * 2);
        var c = mix([P.c1, P.c2, "#cfd6de", "#a9b4c2", "#e8e2d6", P.deep][Math.floor(rnd() * 6)], d.night ? "#59606e" : "#ffffff", 0.35);
        var wall = new T.MeshStandardMaterial({ color: c, map: F.map, bumpMap: F.bump, bumpScale: 0.05, roughnessMap: F.rough, roughness: 1, emissive: col("#ffc98a"), emissiveMap: F.em, emissiveIntensity: d.night >= 1 ? 1.6 : d.night * 0.6 });
        var roof = mat(mix(c, "#000", 0.25), { t: "concrete" }); MATS.push(wall);
        box(g, w, h, 6, [wall, wall, roof, roof, wall, wall], x, 0, z);
        box(g, w + 0.3, 1.1, 6.3, mix(c, "#000", 0.35), x, 0, z, { t: "concrete" }); // plinth
        box(g, w + 0.25, 0.45, 6.25, mix(c, "#fff", 0.1), x, h, z, { t: "concrete" }); // parapet
        if (rnd() < 0.5) box(g, 1.4, 0.9, 1.2, "#8a8f98", x + (rnd() - 0.5) * (w - 2), h + 0.45, z + (rnd() - 0.5) * 3, { m: 0.6, r: 0.45 }); // a rooftop unit
      }
      if (rnd() < 0.5) { cyl(g, 0.07, 0.1, 4.2, "#2c2f38", s * 5.6, 0, z + 2, { m: 0.7, r: 0.4 }); box(g, 0.9, 0.08, 0.2, "#2c2f38", s * 5.2, 4.1, z + 2, { m: 0.7, r: 0.4 }); ball(g, 0.18, "#fff3c4", s * 4.8, 4.0, z + 2, { e: "#ffe08a", ei: 0.4 + d.night * 3 }); }
      if (rnd() < 0.4) tree(g, s * 6.6, z - 3, 1.1, mix(P.c3, "#3f8f4f", 0.6));
    }
    var cars = [], tyre = mat("#15161a", { t: "fabric", r: 0.9 }), glass = mat("#1a2230", { t: "glass", op: 0.75 });
    for (var k = 0; k < 14; k++) {
      var lane = k % 2 ? 2 : -2, dir = k % 2 ? 1 : -1, car = new T.Group(), paint = mat([P.c1, P.c3, "#e9ecef", "#2b2f3a"][k % 4], { r: 0.25, cc: 1, t: "none" });
      box(car, 1.7, 0.7, 3.6, paint, 0, 0.3, 0); box(car, 1.5, 0.55, 1.9, glass, 0, 1.0, -0.15 * dir);
      [[-0.8, 1.15], [0.8, 1.15], [-0.8, -1.15], [0.8, -1.15]].forEach(function (wp) { var wh = cyl(car, 0.33, 0.33, 0.24, tyre, wp[0], 0, wp[1]); wh.rotation.z = Math.PI / 2; wh.position.y = 0.33; });
      [-0.55, 0.55].forEach(function (hx) { ball(car, 0.11, "#fff7d6", hx, 0.65, 1.8 * dir, { e: "#fff3b0", ei: 0.4 + 3 * d.night }); ball(car, 0.09, "#ff3b30", hx, 0.65, -1.8 * dir, { e: "#ff2a1f", ei: 0.4 + 2 * d.night }); });
      car.position.set(lane, 0, -k * 14); car.userData = { v: dir * (6 + rnd() * 4) }; g.add(car); cars.push(car);
    }
    return { path: [[0, 26, 60], [0, 9, 26], [-1, 5, 2], [1, 6, -30], [0, 8, -62], [0, 22, -100]], look: [[0, 8, 0], [0, 6, -10], [0, 5, -30], [0, 6, -60], [0, 6, -90], [0, 4, -140]],
      spots: [[-10, 14, -8], [10, 16, -26], [-11, 12, -48], [10, 18, -70], [-9, 10, -92], [0, 8, -120]],
      tick: function (t, dt) { cars.forEach(function (c) { c.position.z += c.userData.v * dt; if (c.position.z > 40) c.position.z = -170; if (c.position.z < -170) c.position.z = 40; }); } };
  };
  W.interior = function (g, P, d) {
    var floor = d.night ? "#6b4c36" : "#b98a5e", wall = d.night ? "#3a3f4f" : "#f2ece2";
    plane(g, 30, 140, floor, 0, { t: "wood" }); box(g, 0.4, 7, 140, wall, -8, 0, -50, { t: "plaster" }); box(g, 0.4, 7, 140, mix(wall, P.c3, 0.12), 8, 0, -50, { t: "plaster" });
    for (var z = 10; z > -110; z -= 24) { box(g, 16, 0.3, 0.4, wall, 0, 6.7, z - 12, { t: "plaster" }); for (var wz = z - 4; wz > z - 20; wz -= 7) box(g, 0.1, 3, 4, d.night ? "#1c2a4a" : "#cfe8ff", 7.75, 2, wz, { e: d.night ? "#22355e" : "#bfe2ff", ei: 0.5 }); }
    // living room
    box(g, 6, 1, 2.2, P.c1, -3, 0, -2, { r: 0.9 }); box(g, 6, 1.6, 0.6, mix(P.c1, "#000", 0.15), -3, 0.5, -3, { t: "fabric" }); box(g, 3, 0.5, 1.6, "#6f4e37", -3, 0, 1.6, { t: "wood" }); box(g, 8, 0.04, 6, mix(P.c3, "#fff", 0.4), -2, 0, 0, { t: "fabric" });
    cyl(g, 0.05, 0.05, 3.4, "#222", 2.5, 0, -2.5); cone(g, 0.55, 0.6, "#fff1cc", 2.5, 3.2, -2.5, { e: "#ffe2a0", ei: 0.4 + d.night * 1.5 }); plant(g, 5.5, 0, -4, "#4f8f5a");
    // dining
    box(g, 4, 0.15, 2, "#7a5536", 0, 1.5, -26, { t: "wood" }); [-1.4, 0, 1.4].forEach(function (x) { box(g, 0.6, 1.1, 0.6, P.c2, x, 0, -24.6); box(g, 0.6, 1.1, 0.6, P.c2, x, 0, -27.4); });
    for (var l = -1; l <= 1; l++) { cyl(g, 0.02, 0.02, 2, "#222", l * 1.3, 4.6, -26); ball(g, 0.35, "#fff3c4", l * 1.3, 4.4, -26, { e: "#ffd98a", ei: 0.5 + d.night * 2 }); }
    // kitchen
    box(g, 10, 1.8, 1.4, mix(P.deep, "#fff", 0.3), 0, 0, -52); box(g, 10, 0.15, 1.5, "#e6e2da", 0, 1.8, -52, { t: "concrete", r: 0.25 }); box(g, 10, 2, 0.8, mix(P.deep, "#fff", 0.45), 0, 3.6, -53); plant(g, -4, 1.95, -52, "#5b9e5f", "#ffffff");
    // bedroom
    box(g, 4.5, 1, 6, "#ffffff", 2, 0, -78, { t: "fabric" }); box(g, 4.5, 2.4, 0.4, P.c1, 2, 0, -81, { t: "fabric" }); box(g, 4.6, 0.3, 3, P.c3, 2, 1, -76.5, { t: "fabric" }); plant(g, -5, 0, -80, "#4f8f5a");
    var dust = points(220, d.night ? "#ffd98a" : "#ffffff", 0.18, function () { return [(rnd() - 0.5) * 14, rnd() * 6, -rnd() * 100]; }); g.add(dust);
    return { path: [[0, 4.5, 12], [1, 3.6, 4], [-1, 3.6, -18], [1, 3.6, -44], [-1, 3.8, -70], [0, 4.4, -96]], look: [[-2, 1.5, -4], [-2, 1.5, -10], [0, 1.6, -28], [0, 1.8, -54], [2, 1.2, -80], [0, 2, -110]],
      spots: [[-3, 2.4, -2], [2.5, 3.7, -2.5], [0, 2.5, -26], [0, 3.2, -52], [2, 2.2, -78], [-5, 1.8, -80]], tick: function (t) { dust.position.y = Math.sin(t * 0.3) * 0.2; } };
  };
  W.cafe = function (g, P, d) {
    plane(g, 40, 120, d.night ? "#4a3326" : "#a8754e", 0, { t: "wood" }); box(g, 0.4, 7, 120, d.night ? "#6a4638" : "#c98a6a", -10, 0, -40, { t: "brick" }); box(g, 0.4, 7, 120, d.night ? "#3a2e3a" : "#f4ead8", 10, 0, -40, { t: "plaster" });
    box(g, 12, 1.6, 1.6, mix(P.c1, "#3b2a20", 0.35), -2, 0, -6, { t: "wood" }); box(g, 12.2, 0.15, 1.8, "#e9dfcf", -2, 1.6, -6, { t: "concrete", r: 0.3 });
    box(g, 1.4, 1.2, 0.9, "#c0c4ca", -5, 1.75, -6.2, { m: 0.8, r: 0.3 }); box(g, 1.6, 0.3, 1, "#2b2b2b", -2, 1.75, -6.2);
    var steam = [];
    for (var k = 0; k < 5; k++) { var cx = -1 + k * 1.1; cyl(g, 0.18, 0.14, 0.32, "#ffffff", cx, 1.75, -5.6); steam.push(cx); }
    for (var z = -18; z > -90; z -= 12) for (var s = -1; s <= 1; s += 2) { var x = s * 5; cyl(g, 1.1, 1.1, 0.12, "#e9dfcf", x, 1.45, z, { t: "concrete", r: 0.3 }); cyl(g, 0.12, 0.12, 1.45, "#3b2a20", x, 0, z, { m: 0.7, r: 0.4 }); [-1.6, 1.6].forEach(function (o) { box(g, 0.9, 0.9, 0.9, P.c2, x + o, 0, z, { t: "fabric" }); box(g, 0.9, 1.2, 0.15, P.c2, x + o * 1.25, 0.9, z, { t: "fabric" }); }); cyl(g, 0.02, 0.02, 2.5, "#222", x, 4.2, z); cone(g, 0.6, 0.5, P.c1, x, 3.8, z, { e: "#ffcf80", ei: 0.2 + d.night * 0.6 }); ball(g, 0.18, "#fff3c4", x, 3.75, z, { e: "#ffd98a", ei: 1 + d.night * 2 }); plant(g, s * 9, 0, z - 6, "#4f8f5a"); }
    var st = points(160, "#ffffff", 0.35, function (i) { return [steam[i % 5] + (rnd() - 0.5) * 0.2, 2 + rnd() * 2, -5.6]; }); st.material.opacity = 0.35; g.add(st);
    return { path: [[0, 5, 14], [0.5, 3.6, 4], [0, 3.4, -14], [-0.8, 3.4, -38], [0.8, 3.6, -62], [0, 4.6, -86]], look: [[-2, 2, -6], [-2, 2, -6], [0, 1.8, -24], [0, 1.8, -48], [0, 1.8, -72], [0, 2, -100]],
      spots: [[-5, 3.2, -6], [-1, 2.6, -5.6], [5, 2.3, -18], [-5, 2.3, -42], [5, 2.3, -66], [-9, 2, -84]],
      tick: function (t, dt) { var p = st.geometry.attributes.position; for (var i = 0; i < p.count; i++) { var y = p.getY(i) + dt * 0.6; if (y > 4.2) y = 2; p.setY(i, y); p.setX(i, steam[i % 5] + Math.sin(t * 2 + i) * 0.12 * (y - 2)); } p.needsUpdate = true; } };
  };
  W.nature = function (g, P, d) {
    var land = hills(400, 400, 6, d.night ? "#1f3a2b" : mix("#7fbf6a", P.c3, 0.15), 90); g.add(land);
    var river = plane(g, 8, 400, d.night ? "#1d3a6a" : "#3f86b8", 0.3, { t: "water", r: 0.05, m: 0.1 }); river.position.x = 4;
    for (var i = 0; i < 160; i++) { var x = (rnd() - 0.5) * 120, z = 40 - rnd() * 220; if (Math.abs(x - 4) < 7) continue; tree(g, x, z, 0.9 + rnd() * 1.4, d.night ? "#1f5a3a" : mix("#3f8f4f", P.c3, 0.2)); }
    for (var c = 0; c < 14; c++) { var cl = new T.Group(); for (var j = 0; j < 4; j++) ball(cl, 2 + rnd() * 2, d.night ? "#3a4566" : "#ffffff", j * 2.4, rnd(), 0, { op: 0.9, t: "none", r: 1 }); cl.position.set((rnd() - 0.5) * 140, 26 + rnd() * 10, -rnd() * 200); g.add(cl); }
    var birds = []; for (var b = 0; b < 9; b++) { var bd = cone(g, 0.3, 0.9, "#2a2a2a", 0, 18 + rnd() * 6, -20 - b * 9); bd.rotation.x = Math.PI / 2; birds.push(bd); }
    box(g, 4, 3, 4, P.c1, -14, 0, -60, { t: "plaster" }); cone(g, 3.6, 2.4, P.deep, -14, 3, -60, null, 4).rotation.y = Math.PI / 4;
    var ff = d.night ? points(200, "#fff6a0", 0.3, function () { return [(rnd() - 0.5) * 60, 1 + rnd() * 4, -rnd() * 160]; }) : null; if (ff) g.add(ff);
    return { path: [[0, 30, 60], [0, 14, 20], [-6, 9, -10], [8, 10, -45], [-8, 12, -80], [0, 26, -120]], look: [[0, 4, 0], [0, 4, -20], [0, 3, -45], [-10, 3, -70], [0, 3, -110], [0, 2, -170]],
      spots: [[-14, 6, -60], [4, 2, -20], [-20, 8, -30], [18, 7, -60], [-12, 8, -100], [6, 6, -130]],
      tick: function (t) { birds.forEach(function (b, i) { b.position.x = Math.sin(t * 0.3 + i) * 30; b.position.z = -20 - i * 9 + Math.cos(t * 0.3 + i) * 10; }); if (ff) ff.material.opacity = 0.6 + Math.sin(t * 3) * 0.4; } };
  };
  W.ocean = function (g, P, d) {
    var wg = new T.PlaneGeometry(400, 400, 80, 80), water = new T.Mesh(uvScale(wg, 400, 400), mat(d.night ? "#0c1d3c" : mix("#1f6fa8", P.c1, 0.12), { t: "water", r: 0.06, m: 0.1 })); water.receiveShadow = true; water.rotation.x = -Math.PI / 2; g.add(water);
    var sand = hills(60, 40, 1.5, d.night ? "#8a7a5a" : "#d6bf8c", 20, function (x, y) { return Math.max(-1, 2.2 - (x * x + y * y) / 90); }, "sand"); sand.position.set(-30, 0, -62); g.add(sand);
    for (var p = 0; p < 4; p++) { var px = -34 + p * 3.4, pz = -60 - (p % 2) * 3; var tr = cyl(g, 0.16, 0.24, 5, "#8a6a45", px, 1, pz, { t: "bark" }); tr.rotation.z = 0.12 * (p % 2 ? 1 : -1);
      for (var l = 0; l < 7; l++) { var crown = new T.Group(); crown.position.set(px + (p % 2 ? -0.3 : 0.3), 6, pz); crown.rotation.y = l * 0.9; var lf = box(crown, 0.5, 0.06, 2.6, "#2f8f4f", 0, 0, 1.3, { t: "leaf" }); lf.rotation.x = 0.45; g.add(crown); } }
    var boats = []; for (var b = 0; b < 5; b++) { var bt = new T.Group(); box(bt, 3, 0.8, 1.2, "#ffffff", 0, 0, 0, { r: 0.3, cc: 1, t: "none" }); cone(bt, 1.2, 3.2, [P.c1, P.c3, "#ffffff"][b % 3], 0.2, 0.8, 0, null, 3); bt.position.set(10 + b * 6, 0.1, -20 - b * 18); g.add(bt); boats.push(bt); }
    var sun = ball(g, 9, d.night ? "#e8eeff" : "#fff2c4", 30, d.night ? 34 : 14, -190, { e: d.night ? "#cfd9ff" : "#ffd27a", ei: 1 }); sun.scale.z = 0.2;
    for (var k = 0; k < 18; k++) cyl(g, 0.15, 0.15, 1.6, "#6b5038", 6, -0.4, 10 - k * 2.2, { t: "wood" }); box(g, 2.4, 0.2, 40, "#8a6a45", 6, 1.2, -9, { t: "wood" });
    return { path: [[0, 12, 40], [3, 6, 14], [1, 5, -12], [-4, 6, -34], [4, 8, -70], [0, 14, -110]], look: [[0, 3, 0], [6, 2, -10], [-20, 3, -55], [-28, 3, -62], [10, 2, -100], [20, 8, -190]],
      spots: [[6, 3.2, -6], [-30, 7, -62], [16, 3, -38], [22, 3, -56], [-8, 4, -90], [30, 14, -170]],
      tick: function (t) { var a = wg.attributes.position; for (var i = 0; i < a.count; i++) { var x = a.getX(i), y = a.getY(i); a.setZ(i, Math.sin(x * 0.12 + t) * 0.35 + Math.cos(y * 0.1 + t * 0.8) * 0.35); } a.needsUpdate = true; wg.computeVertexNormals(); boats.forEach(function (b, i) { b.position.y = Math.sin(t + i) * 0.2; b.rotation.z = Math.sin(t * 0.8 + i) * 0.05; }); } };
  };
  W.mountains = function (g, P, d) {
    var geo = new T.PlaneGeometry(500, 500, HI ? 200 : 110, HI ? 200 : 110), pa = geo.attributes.position, cols = [];
    for (var i = 0; i < pa.count; i++) { var x = pa.getX(i), y = pa.getY(i), dd = Math.abs(x) / 40, h = Math.max(0, dd - 0.35) * (18 + 14 * Math.sin(y * 0.03 + x * 0.02)) * (0.75 + 0.5 * n3(x * 0.05, y * 0.05, 3)) + Math.sin(x * 0.2) * Math.cos(y * 0.15) + (n3(x * 0.4, y * 0.4, 4) - 0.5) * (1 + dd * 2); pa.setZ(i, h); var c = h > 18 ? col("#ffffff") : h > 9 ? col(d.night ? "#4a5068" : "#8a8f9c") : col(d.night ? "#1f3a2b" : "#5f9a5a"); cols.push(c.r, c.g, c.b); }
    geo.setAttribute("color", new T.Float32BufferAttribute(cols, 3)); geo.computeVertexNormals();
    var rk = tex("grass"); uvScale(geo, 500, 500); var mm = new T.MeshStandardMaterial({ vertexColors: true, map: rk.map, bumpMap: rk.bump, bumpScale: 0.08, roughnessMap: rk.rough, roughness: 0.95 }); MATS.push(mm); var m = new T.Mesh(geo, mm); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; g.add(m);
    for (var t = 0; t < 120; t++) { var x2 = (rnd() - 0.5) * 50, z2 = 40 - rnd() * 240; tree(g, x2, z2, 0.8 + rnd(), d.night ? "#1d4a33" : "#2f6f45", "#5a3d2a", true); }
    box(g, 4, 2.6, 3.4, "#8a5a3a", 6, 0, -40, { t: "wood" }); cone(g, 3.2, 2, P.c1, 6, 2.6, -40, null, 4).rotation.y = Math.PI / 4; box(g, 0.8, 0.8, 0.05, "#ffd98a", 6, 1, -38.28, { e: "#ffcf70", ei: 0.4 + d.night * 2 });
    var snow = d.night || rnd() < 0.5 ? points(400, "#ffffff", 0.25, function () { return [(rnd() - 0.5) * 80, rnd() * 30, 20 - rnd() * 200]; }) : null; if (snow) g.add(snow);
    return { path: [[0, 20, 50], [0, 9, 10], [3, 6, -20], [-3, 8, -55], [2, 12, -95], [0, 26, -140]], look: [[0, 10, -40], [4, 4, -40], [6, 2, -40], [0, 8, -110], [0, 14, -180], [0, 20, -250]],
      spots: [[6, 4, -40], [-26, 22, -60], [28, 24, -80], [-8, 3, -70], [24, 20, -130], [0, 30, -200]],
      tick: function (tt, dt) { if (!snow) return; var a = snow.geometry.attributes.position; for (var i = 0; i < a.count; i++) { var y = a.getY(i) - dt * 1.2; if (y < 0) y = 30; a.setY(i, y); } a.needsUpdate = true; } };
  };
  W.studio = function (g, P, d) {
    plane(g, 60, 60, d.night ? "#2a2d36" : "#d9d4cc", 0, { t: "concrete" }); box(g, 60, 12, 0.4, d.night ? "#1d2030" : "#efeae2", 0, 0, -12, { t: "plaster" });
    box(g, 14, 0.25, 6, d.night ? "#3a2f2a" : "#c79a6a", 0, 3, -3, { t: "wood", r: 0.4 }); [-6.5, 6.5].forEach(function (x) { box(g, 0.3, 3, 5, "#2a2a2a", x, 0, -3, { m: 0.8, r: 0.35 }); });
    var screens = [];
    [[-3.2, -0.25], [0, 0], [3.2, 0.25]].forEach(function (p, i) { var sc = box(g, 3, 1.9, 0.12, "#111", p[0], 4.3, -4.6, { m: 0.6, r: 0.3 }); sc.rotation.y = p[1]; var gl = box(g, 2.8, 1.7, 0.02, [P.c1, P.c2, P.c3][i], p[0], 4.4, -4.52, { e: [P.c1, P.c2, P.c3][i], ei: 0.6 }); gl.rotation.y = p[1]; screens.push(gl); cyl(g, 0.08, 0.08, 1, "#222", p[0], 3.25, -4.7); });
    box(g, 3.2, 0.12, 1, "#e9e9e9", 0, 3.25, -1.6); box(g, 0.5, 0.06, 0.8, "#e9e9e9", 2.4, 3.25, -1.6); cyl(g, 0.3, 0.25, 0.6, P.c3, -4.6, 3.25, -1.5); plant(g, 5.4, 3.25, -4.2, "#4f8f5a");
    cyl(g, 0.05, 0.05, 2.4, "#222", -6, 3.25, -4.6); cone(g, 0.45, 0.6, "#fff1cc", -5.6, 5.4, -4.4, { e: "#ffe2a0", ei: 0.4 + d.night * 1.5 });
    for (var s = 0; s < 3; s++) { box(g, 6, 0.15, 1.2, "#6f4e37", -12, 3 + s * 2.2, -11, { t: "wood" }); for (var b = 0; b < 8; b++) box(g, 0.5, 1.2 + rnd() * 0.6, 0.9, [P.c1, P.c2, P.c3, "#ffffff"][b % 4], -14.5 + b * 0.7, 3.15 + s * 2.2, -11); }
    var cards = []; for (var c = 0; c < 7; c++) { var cd = box(g, 2.2, 1.4, 0.05, "#ffffff", -8 + c * 2.8, 7 + (c % 2) * 1.6, -6 - (c % 3), { t: "glass", op: 0.55 }); box(g, 1.6, 0.2, 0.06, [P.c1, P.c2, P.c3][c % 3], cd.position.x, cd.position.y - 0.2, cd.position.z + 0.02); cards.push(cd); }
    return { path: [[0, 9, 16], [0, 6, 6], [-3, 5, 2], [3, 5.5, 1], [-6, 6, 4], [0, 9, 10]], look: [[0, 4, -4], [0, 4.2, -4], [-2, 4, -4], [2, 4, -4], [-12, 5, -11], [0, 7, -6]],
      spots: [[-3.2, 5.6, -4.6], [0, 5.7, -4.6], [3.2, 5.6, -4.6], [-12, 8.6, -11], [5.4, 4.6, -4.2], [6, 9, -7]],
      tick: function (t) { cards.forEach(function (c, i) { c.position.y = 7 + (i % 2) * 1.6 + Math.sin(t + i) * 0.25; }); screens.forEach(function (s, i) { s.material.emissiveIntensity = 0.5 + Math.sin(t * 2 + i) * 0.15; }); } };
  };
  W.tech = function (g, P, d) {
    var grid = new T.GridHelper(400, 160, col(P.c1), col(mix(P.c1, d.night ? "#000" : "#fff", 0.6))); grid.material.transparent = true; grid.material.opacity = 0.5; g.add(grid);
    plane(g, 400, 400, d.night ? "#05070d" : "#dfe5ee", -0.02, { t: "tile", r: 0.15 });
    var nodes = [], lineP = [];
    for (var i = 0; i < 70; i++) { var x = (rnd() - 0.5) * 50, y = 2 + rnd() * 16, z = 30 - rnd() * 180, c = [P.c1, P.c2, P.c3][i % 3]; var n = box(g, 1, 1, 1, c, x, y, z, { e: c, ei: 0.35 + d.night * 0.5, r: 0.3, m: 0.4 }); n.userData.s = 0.3 + rnd(); nodes.push(n); if (i) { var p = nodes[i - 1].position; lineP.push(p.x, p.y + 0.5, p.z, x, y + 0.5, z); } }
    var lg = new T.BufferGeometry(); lg.setAttribute("position", new T.Float32BufferAttribute(lineP, 3)); g.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: col(P.c1), transparent: true, opacity: 0.35 })));
    var data = points(500, P.c2, 0.25, function () { return [(rnd() - 0.5) * 60, rnd() * 20, 30 - rnd() * 180]; }); g.add(data);
    for (var t = 0; t < 10; t++) { box(g, 3, 8 + rnd() * 20, 3, d.night ? "#1a2030" : "#c8d2e2", (t % 2 ? 1 : -1) * (24 + rnd() * 8), 0, 20 - t * 18, { t: "glass", op: 0.6 }); }
    return { path: [[0, 10, 50], [0, 7, 20], [-4, 9, -10], [4, 8, -45], [-3, 10, -85], [0, 16, -125]], look: [[0, 6, 0], [0, 7, -10], [0, 8, -40], [0, 8, -75], [0, 8, -115], [0, 6, -170]],
      spots: [[-8, 10, -4], [8, 12, -24], [-10, 8, -52], [10, 11, -74], [-6, 13, -100], [0, 10, -135]],
      tick: function (tt, dt) { nodes.forEach(function (n, i) { n.rotation.x += dt * n.userData.s; n.rotation.y += dt * n.userData.s * 0.7; }); var a = data.geometry.attributes.position; for (var i = 0; i < a.count; i++) { var z = a.getZ(i) + dt * 8; if (z > 30) z = -150; a.setZ(i, z); } a.needsUpdate = true; } };
  };
  W.workshop = function (g, P, d) {
    plane(g, 80, 200, d.night ? "#2b2d33" : "#a7a9ad", 0, { t: "concrete" }); box(g, 0.4, 14, 200, d.night ? "#4a3a36" : "#a8705a", -16, 0, -60, { t: "brick" }); box(g, 0.4, 14, 200, d.night ? "#4a3a36" : "#a8705a", 16, 0, -60, { t: "brick" });
    for (var r = 10; r > -130; r -= 14) { box(g, 32, 0.6, 0.6, "#5a5f6a", 0, 13, r, { m: 0.8, r: 0.45 }); }
    var belt = box(g, 3, 0.4, 120, "#2c2f36", -6, 1.2, -45, { t: "asphalt" }); box(g, 3.4, 1.2, 120, "#4a4f59", -6, 0, -45, { m: 0.7, r: 0.45 });
    var crates = []; for (var c = 0; c < 18; c++) crates.push(box(g, 1.4, 1.2, 1.4, [P.c1, "#c79a5a", P.c3][c % 3], -6, 1.6, 10 - c * 7, { t: c % 3 === 1 ? "wood" : "matte" }));
    var gears = []; for (var k = 0; k < 5; k++) { var gr = new T.Group(); var tor = new T.Mesh(new T.TorusGeometry(1.6, 0.45, 16, 40), mat(k % 2 ? P.c1 : "#b8bcc6", { m: 0.7, r: 0.35 })); gr.add(tor); for (var tth = 0; tth < 10; tth++) { var tb = box(gr, 0.5, 0.6, 0.5, k % 2 ? P.c1 : "#b8bcc6", Math.cos(tth / 10 * 6.28) * 2.1, -0.3 + Math.sin(tth / 10 * 6.28) * 2.1, 0, { m: 0.7 }); tb.rotation.z = tth / 10 * 6.28; } gr.position.set(10, 5 + (k % 2) * 3, -10 - k * 22); gr.rotation.y = Math.PI / 2; g.add(gr); gears.push(gr); }
    for (var s = 0; s < 6; s++) for (var lv = 0; lv < 3; lv++) { box(g, 4, 0.2, 2, "#6b5a45", 13, lv * 3, -20 - s * 18, { t: "wood" }); for (var b = 0; b < 3; b++) box(g, 1, 1, 1, ["#c79a5a", P.c2, "#8a6a45"][(b + lv) % 3], 11.8 + b * 1.2, lv * 3 + 0.2, -20 - s * 18, { t: "wood" }); }
    var lamps = []; for (var l = 0; l < 8; l++) { cone(g, 1, 0.8, "#2a2a2a", 0, 11.5, -l * 16, { m: 0.8, r: 0.4 }); lamps.push(ball(g, 0.35, "#fff3c4", 0, 11.6, -l * 16, { e: "#ffe2a0", ei: 0.6 + d.night * 2 })); }
    return { path: [[0, 9, 24], [2, 6, 8], [-1, 5, -16], [2, 6, -44], [-1, 6, -74], [0, 9, -104]], look: [[-6, 2, -6], [-6, 2, -14], [8, 4, -24], [10, 5, -54], [0, 3, -90], [0, 4, -130]],
      spots: [[-6, 3.4, -4], [10, 9, -10], [13, 7, -38], [10, 9, -54], [-6, 3.4, -70], [13, 7, -110]],
      tick: function (t, dt) { crates.forEach(function (c) { c.position.z += dt * 3; if (c.position.z > 14) c.position.z = -104; }); gears.forEach(function (gr, i) { gr.rotation.x += dt * (i % 2 ? -0.6 : 0.6); }); } };
  };
  W.shop = function (g, P, d) {
    plane(g, 40, 140, d.night ? "#3a3a44" : "#ece7df", 0, { t: "tile" }); box(g, 0.4, 7, 140, d.night ? "#2a2c36" : "#ffffff", -11, 0, -50, { t: "plaster" }); box(g, 0.4, 7, 140, d.night ? "#2a2c36" : "#ffffff", 11, 0, -50, { t: "plaster" });
    var prods = [P.c1, P.c2, P.c3, "#ffffff", "#f4c95d", "#7bc4a4"];
    for (var z = -6; z > -100; z -= 10) for (var s = -1; s <= 1; s += 2) { var x = s * 7; for (var lv = 0; lv < 4; lv++) { box(g, 2, 0.12, 7, "#d9d2c6", x, 0.6 + lv * 1.3, z, { m: 0.5, r: 0.4 }); for (var p = 0; p < 6; p++) { var kind = (p + lv) % 3, c = prods[(p + lv + Math.abs(z)) % prods.length]; if (kind === 0) box(g, 0.8, 0.9, 0.8, c, x, 0.72 + lv * 1.3, z - 3 + p * 1.15); else if (kind === 1) cyl(g, 0.3, 0.3, 1, c, x, 0.72 + lv * 1.3, z - 3 + p * 1.15); else cyl(g, 0.22, 0.32, 0.85, c, x, 0.72 + lv * 1.3, z - 3 + p * 1.15, { t: "glass", op: 0.7 }); } } box(g, 2.3, 5.4, 0.3, mix(P.deep, "#fff", 0.4), x, 0, z - 3.6, { m: 0.5, r: 0.4 }); }
    box(g, 6, 1.4, 2, P.c1, 0, 0, 4, { t: "wood" }); box(g, 6.2, 0.12, 2.2, "#ffffff", 0, 1.4, 4, { t: "concrete", r: 0.25 }); box(g, 4, 1.2, 0.2, P.c1, 0, 5.4, -1, { e: P.c1, ei: 0.5 + d.night * 0.6 });
    var lights = []; for (var l = 0; l < 10; l++) lights.push(box(g, 3, 0.15, 0.5, "#ffffff", 0, 6.5, -l * 10, { e: "#fffbe8", ei: 0.6 + d.night }));
    var bag = new T.Group(); box(bag, 1.2, 1.4, 0.5, P.c1, 0, 0, 0); var hd = new T.Mesh(new T.TorusGeometry(0.35, 0.05, 6, 12, Math.PI), mat("#222")); hd.position.y = 1.4; bag.add(hd); bag.position.set(0, 2.4, -14); g.add(bag);
    return { path: [[0, 5, 16], [0, 3.6, 8], [1, 3.4, -10], [-1, 3.4, -34], [1, 3.6, -60], [0, 4.6, -86]], look: [[0, 2, 0], [0, 2.4, -14], [-6, 2, -20], [6, 2, -44], [-6, 2, -70], [0, 2, -110]],
      spots: [[0, 6.4, -1], [0, 4, -14], [-7, 5.8, -16], [7, 5.8, -36], [-7, 5.8, -66], [7, 5.8, -86]],
      tick: function (t) { bag.rotation.y = t * 0.6; bag.position.y = 2.4 + Math.sin(t * 1.5) * 0.15; } };
  };
  W.gym = function (g, P, d) {
    plane(g, 40, 120, d.night ? "#1b1d22" : "#3a3d44", 0, { t: "asphalt", r: 0.8 }); box(g, 0.4, 8, 120, d.night ? "#2a2d35" : "#e6e6e6", -12, 0, -40, { t: "concrete" }); box(g, 0.2, 6, 120, "#c9d6e2", 11.8, 1, -40, { m: 1, r: 0.04, t: "none" });
    for (var z = 0; z > -90; z -= 12) { box(g, 6, 0.2, 1.4, "#2a2a2a", -7, 1, z, { m: 0.8, r: 0.4 }); for (var k = 0; k < 5; k++) { var x = -9.4 + k * 1.2; cyl(g, 0.06, 0.06, 1, "#888", x, 1.5, z, { m: 0.8 }).rotation.z = Math.PI / 2; ball(g, 0.25 + k * 0.03, "#2a2b30", x - 0.45, 1.5, z, { m: 0.9, r: 0.3 }); ball(g, 0.25 + k * 0.03, "#2a2b30", x + 0.45, 1.5, z, { m: 0.9, r: 0.3 }); } box(g, 1.2, 0.7, 4.5, "#222", 3, 0, z - 4, { m: 0.8, r: 0.4 }); box(g, 1.2, 0.3, 4.5, P.c2, 3, 0.7, z - 4, { r: 0.5, t: "fabric" }); for (var b = 0; b < 3; b++) ball(g, 0.38, mix(P.c3, "#111", 0.6), -4.8 + b * 0.9, 0.38, z - 8, { t: "fabric", r: 0.7 }); }
    for (var r = 0; r < 4; r++) { box(g, 2.4, 1.3, 5, "#202226", 8, 0, -16 - r * 22, { m: 0.7, r: 0.4 }); box(g, 2.2, 0.2, 4, "#111", 8, 1.3, -16 - r * 22, { t: "asphalt" }); box(g, 1.8, 1, 0.2, P.c1, 8, 2.6, -18.3 - r * 22, { e: P.c1, ei: 0.4 }); }
    var lights = []; for (var l = 0; l < 9; l++) lights.push(box(g, 8, 0.12, 0.4, "#ffffff", 0, 7.6, -l * 11, { e: "#e8f0ff", ei: 0.7 + d.night }));
    var bell = new T.Group(); cyl(bell, 0.06, 0.06, 2.2, "#aaa", 0, -1.1, 0, { m: 0.8 }).rotation.z = Math.PI / 2; ball(bell, 0.45, P.c1, -1, 0, 0); ball(bell, 0.45, P.c1, 1, 0, 0); bell.position.set(-3, 3.2, -8); g.add(bell);
    return { path: [[0, 6, 14], [0, 4.4, 4], [3.6, 4, -16], [-1, 4, -38], [2, 3.8, -62], [0, 5, -84]], look: [[-2, 2, -8], [-2, 3, -8], [-7, 1.5, -24], [8, 1.5, -40], [-7, 1.5, -70], [0, 2, -110]],
      spots: [[-3, 4.4, -8], [-7, 2.6, -12], [3, 1.8, -28], [8, 3.6, -38], [-7, 2.6, -60], [8, 3.6, -82]],
      tick: function (t) { bell.rotation.y = t * 0.8; bell.position.y = 3.2 + Math.sin(t * 2) * 0.15; } };
  };
  W.clinic = function (g, P, d) {
    plane(g, 40, 130, d.night ? "#4a5262" : "#e9eef2", 0, { t: "tile", r: 0.2 }); box(g, 0.4, 7, 130, d.night ? "#3a4252" : "#f4f6f8", -10, 0, -45, { t: "plaster" }); box(g, 0.4, 7, 130, d.night ? "#3d4556" : mix(P.c1, "#fff", 0.85), 10, 0, -45, { t: "plaster" });
    box(g, 8, 1.4, 2, "#ffffff", 0, 0, -4, { t: "wood" }); box(g, 8.2, 0.12, 2.2, mix(P.c1, "#fff", 0.6), 0, 1.4, -4, { t: "concrete", r: 0.25 }); box(g, 1.6, 0.5, 0.5, P.c1, 0, 4.6, -10.2, { e: P.c1, ei: 0.5 }); box(g, 0.5, 1.6, 0.5, P.c1, 0, 4.05, -10.2, { e: P.c1, ei: 0.5 });
    for (var z = -16; z > -100; z -= 14) { for (var c = 0; c < 4; c++) { box(g, 1, 0.9, 1, mix(P.c1, "#fff", 0.35), -8.4, 0, z - c * 1.3, { t: "fabric" }); box(g, 0.2, 1, 1, mix(P.c1, "#fff", 0.35), -8.9, 0.9, z - c * 1.3, { t: "fabric" }); } plant(g, 8.4, 0, z, "#4f9e6a", "#ffffff"); for (var dr = 0; dr < 2; dr++) box(g, 0.1, 4.2, 2.4, mix(P.c3, "#fff", 0.5), 9.8, 0, z - 4 - dr * 5, { t: "wood" }); }
    for (var l = 0; l < 10; l++) box(g, 2.6, 0.1, 2.6, "#ffffff", 0, 6.9, -l * 12, { e: "#f4fbff", ei: 0.6 + d.night * 0.6 });
    var orbs = points(120, P.c1, 0.3, function () { return [(rnd() - 0.5) * 16, 1 + rnd() * 5, -rnd() * 110]; }); g.add(orbs);
    return { path: [[0, 4.6, 12], [0, 3.6, 4], [2, 3.4, -14], [-2, 3.4, -38], [2, 3.6, -62], [0, 4.4, -88]], look: [[0, 2.4, -6], [0, 3.6, -10], [-7, 1.4, -24], [8, 1.6, -44], [-7, 1.4, -70], [0, 2, -110]],
      spots: [[0, 2.8, -4], [0, 5.6, -10], [-8.4, 2.4, -20], [8.4, 2.4, -44], [9.6, 4.6, -60], [-8.4, 2.4, -86]],
      tick: function (t) { orbs.position.y = Math.sin(t * 0.5) * 0.3; } };
  };
  W.library = function (g, P, d) {
    plane(g, 40, 140, d.night ? "#3d2c22" : "#8b6346", 0, { t: "wood" });
    var bk = [P.c1, P.c2, P.c3, "#8a3b2b", "#2b4a6b", "#d8b46a", "#3f6b4a"];
    var books = [];
    for (var z = 0; z > -110; z -= 9) for (var s = -1; s <= 1; s += 2) { var x = s * 8; box(g, 1.6, 7, 8, "#5a3d2b", x, 0, z, { t: "wood" }); for (var lv = 0; lv < 5; lv++) { box(g, 1.2, 0.12, 8, "#6b4a33", x - s * 1.1, 0.08 + lv * 1.35, z, { t: "wood" }); var bz = z - 3.6; while (bz < z + 3.6) { var w = 0.25 + rnd() * 0.2, h = 0.9 + rnd() * 0.35; books.push([x - s * 1.05, 0.2 + lv * 1.35, bz + w / 2, 0.9, h, w, bk[Math.floor(rnd() * bk.length)]]); bz += w + 0.02; } } }
    inst(g, rbox(1, 1, 1), mat("#ffffff", { t: "fabric", r: 0.8 }), books);
    for (var t = -10; t > -90; t -= 20) { box(g, 5, 0.18, 2.2, "#6f4e37", 0, 1.6, t, { t: "wood", r: 0.4 }); [-2, 2].forEach(function (o) { box(g, 0.2, 1.6, 0.2, "#4a3324", o, 0, t, { t: "wood" }); }); cyl(g, 0.04, 0.04, 0.9, "#222", -1.6, 1.78, t); cone(g, 0.35, 0.4, P.c1, -1.6, 2.6, t, { e: "#ffd98a", ei: 0.4 + d.night * 1.6 }); box(g, 0.8, 0.12, 0.6, "#f2ead8", 0.8, 1.78, t); }
    var globe = ball(g, 0.6, P.c3, 1.8, 2.6, -10, { r: 0.35, cc: 1, t: "none" }, 16); cyl(g, 0.05, 0.08, 0.8, "#6b5038", 1.8, 1.78, -10);
    var motes = points(240, "#ffe7a8", 0.16, function () { return [(rnd() - 0.5) * 12, rnd() * 6, -rnd() * 110]; }); g.add(motes);
    return { path: [[0, 4.6, 12], [0, 3.4, 2], [1, 3.2, -14], [-1, 3.2, -36], [1, 3.4, -58], [0, 4.4, -84]], look: [[0, 2.2, -10], [1, 2.4, -10], [-7, 3, -24], [7, 3, -46], [-7, 3, -68], [0, 3, -110]],
      spots: [[1.8, 3.6, -10], [-7, 6.5, -18], [7, 6.5, -32], [0, 2.4, -50], [-7, 6.5, -64], [7, 6.5, -84]],
      tick: function (tt) { globe.rotation.y = tt * 0.4; motes.position.y = Math.sin(tt * 0.3) * 0.3; } };
  };
  W.stage = function (g, P, d) {
    plane(g, 80, 120, "#24222a", 0, { t: "concrete" }); box(g, 24, 1.4, 10, "#2a2420", 0, 0, -30, { t: "wood", r: 0.35 }); box(g, 24.4, 0.15, 10.4, P.c1, 0, 1.4, -30, { e: P.c1, ei: 0.4 });
    for (var tx = -12; tx <= 12; tx += 24) box(g, 0.5, 12, 0.5, "#6a6a74", tx, 0, -30, { m: 0.9, r: 0.35 }); box(g, 24.5, 0.5, 0.5, "#6a6a74", 0, 12, -30, { m: 0.9, r: 0.35 });
    var beams = [], bcol = [P.c1, P.c2, P.c3, "#ffffff"];
    for (var b = 0; b < 6; b++) { var bm = new T.Mesh(new T.ConeGeometry(2.4, 12, 16, 1, true), new T.MeshBasicMaterial({ color: col(bcol[b % 4]), transparent: true, opacity: 0.18, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })); bm.position.set(-10 + b * 4, 6, -30); g.add(bm); beams.push(bm); ball(g, 0.35, bcol[b % 4], -10 + b * 4, 12, -30, { e: bcol[b % 4], ei: 2 }); }
    [-10, 10].forEach(function (x) { box(g, 2.4, 4, 2, "#111", x, 1.4, -32, { t: "fabric" }); cyl(g, 0.6, 0.6, 0.1, "#333", x, 3.6, -30.95).rotation.x = Math.PI / 2; });
    var crowd = []; for (var c = 0; c < 90; c++) { var cx = (rnd() - 0.5) * 30, cz = -16 + rnd() * 24; var p = new T.Group(); ball(p, 0.32, "#0b0a10", 0, 1.9, 0, { t: "fabric" }, 10); cyl(p, 0.35, 0.45, 1.6, "#0b0a10", 0, 0, 0, { t: "fabric" }, 8); p.position.set(cx, 0, cz); g.add(p); crowd.push(p); }
    var conf = points(500, P.c2, 0.25, function () { return [(rnd() - 0.5) * 30, rnd() * 14, -40 + rnd() * 30]; }); g.add(conf);
    var fl = []; for (var f = 0; f < 60; f++) fl.push(ball(g, 0.08, "#fff3c4", -14 + f * 0.47, 9 + Math.sin(f * 0.5) * 0.6, -18, { e: "#ffe08a", ei: 2 }));
    return { path: [[0, 8, 26], [0, 5, 12], [-4, 4, 0], [4, 4.5, -12], [0, 6, -20], [0, 9, 6]], look: [[0, 5, -30], [0, 4, -30], [0, 4, -30], [0, 5, -30], [0, 7, -30], [0, 6, -30]],
      spots: [[-10, 6.8, -32], [0, 2.4, -30], [10, 6.8, -32], [-6, 12.5, -30], [6, 12.5, -30], [0, 9.6, -18]],
      tick: function (t, dt) { beams.forEach(function (b, i) { b.rotation.z = Math.sin(t * 0.9 + i) * 0.45; b.rotation.x = Math.cos(t * 0.7 + i) * 0.2; }); crowd.forEach(function (p, i) { p.position.y = Math.max(0, Math.sin(t * 4 + i) * 0.15); }); var a = conf.geometry.attributes.position; for (var i = 0; i < a.count; i++) { var y = a.getY(i) - dt * 1.5; if (y < 0) y = 14; a.setY(i, y); } a.needsUpdate = true; } };
  };
  W.garden = function (g, P, d) {
    var land = hills(300, 300, 1.2, d.night ? "#1d3a2a" : "#86c27a", 60); g.add(land);
    plane(g, 3, 300, d.night ? "#6b5a48" : "#c9b48e", 0.62, { t: "concrete" });
    var fc = [P.c1, P.c2, P.c3, "#ffffff", "#ff8fab", "#ffd43b"];
    var stems = [], heads = [];
    for (var i = 0; i < 900; i++) { var x = (rnd() - 0.5) * 40, z = 30 - rnd() * 170; if (Math.abs(x) < 2.2) continue; stems.push([x, 0.25, z]); heads.push([x, 0.65, z, 1, 1, 1, fc[i % fc.length]]); }
    inst(g, new T.CylinderGeometry(0.025, 0.035, 0.7, 5), mat("#3f7f45", { t: "leaf" }), stems);
    inst(g, lumpy(new T.SphereGeometry(0.18, 10, 8), 0.3, 18, 5), mat("#ffffff", { t: "leaf", r: 0.6 }), heads);
    for (var a = 0; a < 4; a++) { var z2 = -12 - a * 30, arch = shadowy(new T.Mesh(new T.TorusGeometry(3, 0.18, 12, 48, Math.PI), mat("#ffffff", { m: 0.6, r: 0.35 }))); arch.position.set(0, 0.6, z2); g.add(arch); for (var f = 0; f < 18; f++) ball(g, 0.25, fc[f % fc.length], Math.cos(f / 17 * Math.PI) * 3, 0.6 + Math.sin(f / 17 * Math.PI) * 3, z2, null, 6); }
    cyl(g, 2.2, 2.6, 0.8, "#e9e4da", 6, 0.4, -50, { t: "rock" }); cyl(g, 1.9, 1.9, 0.05, "#3f86b8", 6, 1.15, -50, { t: "water", r: 0.05 }); cyl(g, 0.3, 0.4, 2, "#e9e4da", 6, 1.2, -50, { t: "rock" }); var foun = points(160, "#bfe6ff", 0.22, function () { return [6, 3, -50]; }); g.add(foun);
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
    [[P.c1, 12, -30, 4, -80], [P.c2, 6, 26, -8, -40], [P.c3, 3, -14, 10, -10], ["#e9d8b4", 18, 40, 18, -170]].forEach(function (p, i) { var pl = ball(g, p[1], p[0], p[2], p[3], p[4], { t: "rock", r: 0.8 }, 48); planets.push(pl); if (i === 0) { var ring = new T.Mesh(new T.RingGeometry(p[1] * 1.4, p[1] * 2, 48), new T.MeshBasicMaterial({ color: col(P.c3), side: T.DoubleSide, transparent: true, opacity: 0.55 })); ring.position.copy(pl.position); ring.rotation.x = 1.2; g.add(ring); } });
    var neb = points(400, P.c1, 3.5, function () { return [(rnd() - 0.5) * 120, (rnd() - 0.5) * 40, -60 - rnd() * 120]; }); neb.material.opacity = 0.35; g.add(neb);
    var rocks = []; for (var r = 0; r < 40; r++) { var rk = shadowy(new T.Mesh(lumpy(uvScale(new T.IcosahedronGeometry(0.4 + rnd() * 0.9, 2), 2, 2), 0.35, 1.6, r), mat("#6b6f7a", { t: "rock" }))); rk.position.set((rnd() - 0.5) * 40, (rnd() - 0.5) * 16, 10 - rnd() * 120); rk.userData.s = rnd(); g.add(rk); rocks.push(rk); }
    var ship = new T.Group(); cone(ship, 0.6, 2.4, "#e9ecef", 0, 0, 0, { m: 0.8, r: 0.25 }).rotation.x = -Math.PI / 2; ball(ship, 0.3, P.c2, 0, 0, 1.4, { e: P.c2, ei: 2 }); ship.position.set(0, -1, -6); g.add(ship);
    return { path: [[0, 4, 30], [0, 2, 10], [-4, 4, -10], [6, 0, -40], [-6, 6, -80], [0, 10, -130]], look: [[0, 0, -40], [-10, 6, -20], [-20, 6, -60], [20, -4, -50], [-20, 2, -110], [40, 18, -170]],
      spots: [[-14, 14, -10], [26, 2, -40], [-30, 18, -80], [6, -3, -60], [40, 38, -170], [0, -1, -6]],
      tick: function (t, dt) { planets.forEach(function (p, i) { p.rotation.y += dt * (0.05 + i * 0.03); }); rocks.forEach(function (r) { r.rotation.x += dt * r.userData.s; r.rotation.y += dt * r.userData.s; }); stars.rotation.y += dt * 0.005; ship.position.x = Math.sin(t * 0.6) * 3; ship.position.y = -1 + Math.cos(t * 0.8) * 1; } };
  };
  var NAMES = Object.keys(W);


  /* ---------------- the page over the world: glass panels, labels and the section rail ---------------- */
  var R0 = ":root[data-look=world]";
  var CSS = [
    ".world-cv{position:fixed;inset:0;z-index:-1;display:block;pointer-events:none}",
    ".world-track{position:absolute;top:0;left:0;right:0;z-index:-1;pointer-events:none}",
    ".world-stage{position:sticky;top:0;height:100vh;height:100lvh;overflow:hidden;background:var(--deep)}",
    "#bg-scroll-video{position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:cover}",
    // a tint between the film and the page: darker at the top (menu), behind the hero copy on the left, and at the bottom
    ".world-tint{position:absolute;inset:0;background:linear-gradient(180deg,color-mix(in srgb,var(--deep) 58%,transparent) 0%,color-mix(in srgb,var(--deep) 18%,transparent) 30%,color-mix(in srgb,var(--deep) 22%,transparent) 68%,color-mix(in srgb,var(--deep) 62%,transparent) 100%),radial-gradient(120% 90% at 0% 55%,color-mix(in srgb,var(--deep) 45%,transparent),transparent 60%)}",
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


  /* ---------------- the scroll video ----------------
     A real-world video in place of the 3D world: a tall scroll track behind the page holds a sticky, full-screen stage; the
     video's time follows how far the visitor has scrolled through the track, eased every frame so it never jitters. Without
     the video (none set, missing or unplayable) the 3D world draws instead. */
  var VIDEO_DEFAULT = "/videos/path-flythrough.mp4", NO_VIDEO = {};
  function startVideo(src, key, fail) {
    stop();
    var track = document.createElement("div"), stage = document.createElement("div"), tint = document.createElement("div"), v = document.createElement("video");
    track.className = "world-track"; track.setAttribute("aria-hidden", "true"); stage.className = "world-stage"; tint.className = "world-tint";
    v.id = "bg-scroll-video"; v.muted = v.defaultMuted = true; v.playsInline = true; v.preload = "auto"; v.disablePictureInPicture = true; v.tabIndex = -1;
    ["muted", "playsinline", "webkit-playsinline"].forEach(function (a) { v.setAttribute(a, ""); }); v.src = src;
    stage.appendChild(v); stage.appendChild(tint); track.appendChild(stage); document.body.prepend(track);
    var raf = 0, cur = 0, ready = false, live = !document.hidden, done = false;
    // the track is as tall as the page (at least 400vh), so the stage stays on screen from the first section to the footer
    var fit = function () { track.style.height = "0px"; var h = Math.max(document.documentElement.scrollHeight, innerHeight * 4); track.style.height = h + "px"; };
    var progress = function () { var r = track.getBoundingClientRect(), span = Math.max(1, r.height - innerHeight); return Math.min(1, Math.max(0, -r.top / span)); };
    var end = function () { return Math.max(0, (v.duration || 0) - 0.04); };
    function tick() {
      raf = requestAnimationFrame(tick); if (!ready || !live) return;
      var target = progress() * end(); cur += (target - cur) * 0.12; if (Math.abs(target - cur) < 0.0005) cur = target;
      // one seek at a time: a browser still finding the last frame is not asked for another
      if (!v.seeking && Math.abs(v.currentTime - cur) > 0.008) v.currentTime = cur;
    }
    var onMeta = function () {
      if (ready || done) return; ready = true; fit(); H.classList.add("world-on", "world-video");
      // less motion: one still frame from early in the film, no scrubbing
      if (STILL) { v.currentTime = Math.min(end(), (v.duration || 0) * 0.12); return; }
      cur = progress() * end(); v.currentTime = cur; tick();
    };
    var onErr = function () { if (ready || done) return; cleanup(); fail(); };
    // phones only load and seek a video after a touch: play and pause it once, silently
    var unlock = function () { var p = v.play(); if (p && p.then) p.then(function () { v.pause(); }).catch(function () {}); else v.pause(); };
    var vis = function () { live = !document.hidden; };
    var ro = window.ResizeObserver ? new ResizeObserver(fit) : null;
    v.addEventListener("loadedmetadata", onMeta); v.addEventListener("error", onErr); if (v.readyState >= 1) onMeta();
    addEventListener("touchstart", unlock, { once: true, passive: true }); addEventListener("resize", fit); document.addEventListener("visibilitychange", vis); if (ro) ro.observe(document.body);
    var rail = sectionRail();
    function cleanup() { done = true; cancelAnimationFrame(raf); raf = 0; v.removeEventListener("loadedmetadata", onMeta); v.removeEventListener("error", onErr); removeEventListener("touchstart", unlock); removeEventListener("resize", fit); document.removeEventListener("visibilitychange", vis); if (ro) ro.disconnect(); v.pause(); v.removeAttribute("src"); v.load(); track.remove(); rail.remove(); H.classList.remove("world-on", "world-video"); }
    st = { spec: key, stop: cleanup };
  }
  /** The dot rail on the right: one dot for the top and one per titled section; the dot of the section in view is lit. */
  function sectionRail() {
    var secs = sections().filter(function (s) { return title(s); }).slice(0, 8), rail = document.createElement("nav"); rail.className = "world-rail"; rail.setAttribute("aria-label", "Sections");
    var go = function (s) { var el = (s.id && document.getElementById(s.id)) || s; el.scrollIntoView({ behavior: STILL ? "auto" : "smooth", block: "start" }); };
    var add = function (label, fn) { var b = document.createElement("button"); b.type = "button"; b.title = label; b.setAttribute("aria-label", label); b.addEventListener("click", fn); rail.appendChild(b); };
    add("Top", function () { scrollTo({ top: 0, behavior: STILL ? "auto" : "smooth" }); }); secs.forEach(function (s) { add(title(s), function () { go(s); }); });
    var mark = function () { var near = 0, nd = 1e9; secs.forEach(function (s, i) { var r = s.getBoundingClientRect(), dd = Math.abs(r.top + r.height / 2 - innerHeight / 2); if (dd < nd) { nd = dd; near = i + 1; } }); if (scrollY < innerHeight * 0.5) near = 0; [].forEach.call(rail.children, function (b, i) { b.classList.toggle("now", i === near); }); };
    addEventListener("scroll", mark, { passive: true }); document.body.appendChild(rail); mark();
    var remove = rail.remove.bind(rail); rail.remove = function () { removeEventListener("scroll", mark); remove(); }; return rail;
  }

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
    var dpr = Math.min(window.devicePixelRatio || 1, PHONE ? 1.5 : 1.75); R.setPixelRatio(dpr);
    // filmic colour: linear lighting, ACES tone mapping, sRGB output (r128's name for outputColorSpace = SRGBColorSpace)
    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = d.exp * ({ interior: 1, cafe: 1, shop: 1, gym: 1, clinic: 1, library: 1, workshop: 1, studio: 1 }[name] && !d.night ? 0.78 : 1);
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    var INDOOR = { interior: 1, cafe: 1, shop: 1, gym: 1, clinic: 1, library: 1, workshop: 1, studio: 1 }[name], DEN = { space: 0.0015, tech: 0.0055, stage: 0.012 }[name];
    var S = new T.Scene(), P = palette(), g = new T.Group(); S.add(g); MATS = [];
    var dome = skyDome(d); S.add(dome);
    S.fog = new T.FogExp2(col(d.fog), DEN || (INDOOR ? 0.016 : d.den));
    S.add(new T.HemisphereLight(col(d.hemi[0]), col(d.hemi[1]), d.hemiI));
    // the sun (or moon): warm, soft 2048 shadows that follow the camera along its path
    var sun = new T.DirectionalLight(col(d.sun), d.sunI * (INDOOR ? 0.8 : 1)), sunOff = new T.Vector3().fromArray(d.sunDir).normalize().multiplyScalar(120), ext = INDOOR ? 24 : 55;
    sun.castShadow = true; sun.shadow.mapSize.set(HI ? 2048 : 1024, HI ? 2048 : 1024); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
    var sc = sun.shadow.camera; sc.left = sc.bottom = -ext; sc.right = sc.top = ext; sc.near = 1; sc.far = 320; S.add(sun); S.add(sun.target);
    if (INDOOR) { var fill = new T.PointLight(col(d.night ? "#ffd7a0" : "#fff4e6"), d.night ? 1.1 : 0.6, 40, 2); fill.position.set(0, 5.5, 0); S.add(fill); }
    if (d.night) { var pl = new T.PointLight(col(P.c1), 1.4, 60, 2); pl.position.set(0, 8, -20); S.add(pl); }
    rnd = (function () { var s = 7 + name.length * 131 + tod.length * 17; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();
    var w = W[name](g, P, d);
    // rooms get a ceiling and an end wall, so no sky shows above or beyond them
    var ROOM = { interior: [16, 7, 30, -120], cafe: [20, 7, 22, -100], shop: [22, 7, 22, -110], gym: [24, 8, 22, -100], clinic: [20, 7, 22, -110], library: [18, 7.6, 22, -120], workshop: [32, 14, 30, -140] }[name];
    if (ROOM) { var cl = mix(P.deep, "#ffffff", d.night ? 0.12 : 0.75), len = ROOM[2] - ROOM[3]; box(g, ROOM[0] + 2, 0.3, len, cl, 0, ROOM[1], (ROOM[2] + ROOM[3]) / 2, { t: "plaster" }); box(g, ROOM[0] + 2, ROOM[1], 0.4, mix(cl, P.c1, 0.15), 0, 0, ROOM[3], { t: "plaster" }); box(g, ROOM[0] + 2, ROOM[1], 0.4, cl, 0, 0, ROOM[2], { t: "plaster" }); sun.castShadow = false; }
    plantForest();
    // image-based light: the sky itself outdoors, a softly lit room indoors, for natural ambient light and reflections
    var pm = new T.PMREMGenerator(R), envRT;
    if (INDOOR && T.RoomEnvironment) envRT = pm.fromScene(new T.RoomEnvironment(), 0.04);
    else { var es = new T.Scene(), ed = skyDome(d); ed.material.depthTest = true; es.add(ed); envRT = pm.fromScene(es, 0.02); }
    pm.dispose(); S.environment = envRT.texture;
    MATS.forEach(function (m) { if (m.envMapIntensity != null) m.envMapIntensity *= (INDOOR ? 0.55 : 1) * d.env; });
    // glowing parts and transparent beams don't throw shadows
    g.traverse(function (o) { if (o.material && (o.material.transparent || o.material.isMeshBasicMaterial || (o.material.emissive && o.material.emissiveIntensity > 0.8 && o.material.emissive.getHex()))) o.castShadow = false; });
    // post-processing on a computer: soft bloom on highlights, then the sRGB conversion
    var comp = null;
    if (HI && T.EffectComposer && T.UnrealBloomPass) {
      try {
        var gl2 = R.capabilities.isWebGL2, rtOpts = { type: gl2 ? T.HalfFloatType : T.UnsignedByteType, format: T.RGBAFormat };
        var rt = gl2 && T.WebGLMultisampleRenderTarget ? new T.WebGLMultisampleRenderTarget(innerWidth * dpr, innerHeight * dpr, rtOpts) : new T.WebGLRenderTarget(innerWidth * dpr, innerHeight * dpr, rtOpts);
        comp = new T.EffectComposer(R, rt); comp.addPass(new T.RenderPass(S, null));
        comp.bloom = new T.UnrealBloomPass(new T.Vector2(innerWidth, innerHeight), d.bloom, 0.55, d.night ? 0.8 : 0.9); comp.addPass(comp.bloom);
        comp.addPass(new T.ShaderPass(T.GammaCorrectionShader));
      } catch (e) { comp = null; }
    }
    var render = function () { if (comp) { comp.passes[0].camera = cam; comp.render(); } else R.render(S, cam); };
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
    var size = function () { var w2 = innerWidth, h2 = innerHeight; R.setSize(w2, h2, false); if (comp) { comp.setPixelRatio(R.getPixelRatio()); comp.setSize(w2, h2); } cv.style.width = w2 + "px"; cv.style.height = h2 + "px"; cam.aspect = w2 / h2; cam.updateProjectionMatrix(); if (STILL) draw(0); };
    var v = new T.Vector3(), lk = new T.Vector3(), active = -1;
    function draw(dt) {
      pr += (prT - pr) * (STILL ? 1 : Math.min(1, dt * 3)); mx += (tx - mx) * Math.min(1, dt * 2.5); my += (ty - my) * Math.min(1, dt * 2.5);
      path.getPoint(pr, v); look.getPoint(pr, lk);
      // in the hero the copy sits on the left: turn the camera so the world's subject sits on the right
      var side = !PHONE && innerWidth > 900 ? Math.max(0, 1 - pr / 0.1) * v.distanceTo(lk) * 0.22 : 0;
      cam.position.copy(v); cam.position.x += mx * 1.6; cam.position.y -= my * 0.8; cam.lookAt(lk.x + mx * 2.4 - side, lk.y - my * 1.2, lk.z);
      dome.position.copy(cam.position); sun.position.copy(lk).add(sunOff); sun.target.position.copy(lk); sun.target.updateMatrixWorld();
      render();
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
      frames++; var now = performance.now(); if (now - last > 2000) { var fps = frames * 1000 / (now - last); frames = 0; last = now; if (fps < 28) { slow++; if (slow === 1 && comp) comp = null; else if (slow <= 2) { R.setPixelRatio(1); sun.castShadow = false; } else if (slow === 3) R.setPixelRatio(0.75); else { cancelAnimationFrame(raf); STILL = true; draw(0); } size(); } }
    }
    var vis = function () { live = !document.hidden; clock.getDelta(); };
    addEventListener("resize", size); addEventListener("scroll", onScroll, { passive: true }); addEventListener("pointermove", onMove, { passive: true }); if (PHONE) addEventListener("deviceorientation", onTilt, { passive: true }); document.addEventListener("visibilitychange", vis);
    size(); onScroll(); pr = prT; if (STILL) draw(0); else loop();
    H.classList.add("world-on");
    st = { spec: spec, stop: function () { cancelAnimationFrame(raf); removeEventListener("resize", size); removeEventListener("scroll", onScroll); removeEventListener("pointermove", onMove); removeEventListener("deviceorientation", onTilt); document.removeEventListener("visibilitychange", vis); envRT.dispose(); if (comp && comp.renderTarget1) { comp.renderTarget1.dispose(); comp.renderTarget2.dispose(); } R.dispose(); cv.remove(); layer.remove(); rail.remove(); H.classList.remove("world-on"); } };
  }
  function stop() { if (st) { st.stop(); st = null; } }
  function run() {
    if (H.dataset.look !== "world" || !H.dataset.world) { stop(); return; }
    addCss();
    // a scroll video when there is one; the 3D world when it is missing or can't play
    var vsrc = H.dataset.worldVideo || VIDEO_DEFAULT;
    if (!NO_VIDEO[vsrc]) { if (!(st && st.spec === "video:" + vsrc)) startVideo(vsrc, "video:" + vsrc, function () { NO_VIDEO[vsrc] = 1; run(); }); return; }
    if (T) return start();
    if (window.THREE && window.THREE.EffectComposer) { T = window.THREE; return start(); }
    if (run.loading) return; run.loading = true; // the page and the theme observer can both ask before three has loaded
    var load = function (f, ok, bad) { var s = document.createElement("script"); s.src = BASE + f; s.onload = ok; s.onerror = bad; document.head.appendChild(s); };
    // three.js, then its extras (post-processing passes and the room environment); the world draws without the extras if they fail
    load("three.min.js", function () { if (!window.THREE) { H.classList.add("world-flat"); return; } var go = function () { T = window.THREE; start(); }; load("three-fx.js", go, go); }, function () { H.classList.add("world-flat"); });
  }
  // the page draws itself after this file loads: wait for the sections, and again whenever the theme changes
  var tries = 0; (function wait() { if (document.querySelector("main>section") || tries++ > 80) setTimeout(run, 60); else setTimeout(wait, 100); })();
  try { new MutationObserver(function () { setTimeout(run, 80); }).observe(H, { attributes: true, attributeFilter: ["data-look", "data-world", "data-world-video"] }); } catch (e) {}
  window.SiteWorld = { list: NAMES, times: Object.keys(TOD), run: run };
})();
