/* A QR code made in the browser with no library (assets/qr.js), for tickets.
   window.SiteQR.matrix(text) → rows of 0/1 (true = dark), or null when the text is too long (42 letters at most);
   window.SiteQR.svg(text, px) → an <svg> of it, "" when too long.
   Byte mode, error correction M, versions 1 to 3, mask 0: enough for a registration number or a short code. */
(function () {
  "use strict";
  if (typeof window === "undefined" || window.SiteQR) return;
  // [data codewords, error-correction codewords] for versions 1, 2, 3 at level M (one block each)
  var V = [[16, 10], [28, 16], [44, 26]];
  var EXP = [], LOG = [];
  (function () { var x = 1; for (var i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; } })();
  var mul = function (a, b) { return a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0; };
  function ecc(data, n) {
    var gen = [1], i, j;
    for (i = 0; i < n; i++) { var nx = []; for (j = 0; j <= gen.length; j++) nx[j] = (j < gen.length ? mul(gen[j], EXP[i]) : 0) ^ (j > 0 ? gen[j - 1] : 0); gen = nx; }   // gen[k]: coefficient of x^k
    var rem = []; for (i = 0; i < n; i++) rem[i] = 0;
    data.forEach(function (b) { var f = b ^ rem.shift(); rem.push(0); for (j = 0; j < n; j++) rem[j] ^= mul(gen[n - 1 - j], f); });
    return rem;
  }
  function utf8(s) { var o = [], e = unescape(encodeURIComponent(String(s))); for (var i = 0; i < e.length; i++) o.push(e.charCodeAt(i)); return o; }
  function matrix(text) {
    var bytes = utf8(text), v = -1, i;
    for (i = 0; i < V.length; i++) if (bytes.length <= Math.floor((V[i][0] * 8 - 12) / 8)) { v = i; break; }
    if (v < 0 || !bytes.length) return null;
    var nd = V[v][0], bits = [], put = function (val, len) { for (var k = len - 1; k >= 0; k--) bits.push((val >> k) & 1); };
    put(4, 4); put(bytes.length, 8); bytes.forEach(function (b) { put(b, 8); });
    put(0, Math.min(4, nd * 8 - bits.length)); while (bits.length % 8) bits.push(0);
    var cw = []; for (i = 0; i < bits.length; i += 8) { var b = 0; for (var k = 0; k < 8; k++) b = (b << 1) | bits[i + k]; cw.push(b); }
    for (var pad = 0xec; cw.length < nd; pad ^= 0xec ^ 0x11) cw.push(pad);
    var all = cw.concat(ecc(cw, V[v][1])), n = 21 + 4 * v, M = [], F = [], x, y;
    for (y = 0; y < n; y++) { M[y] = []; F[y] = []; for (x = 0; x < n; x++) { M[y][x] = 0; F[y][x] = 0; } }
    var set = function (xx, yy, d) { if (xx < 0 || yy < 0 || xx >= n || yy >= n) return; M[yy][xx] = d ? 1 : 0; F[yy][xx] = 1; };
    var finder = function (cx, cy) { for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) { var d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); } };
    for (i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    finder(3, 3); finder(n - 4, 3); finder(3, n - 4);
    if (v > 0) { var c = n - 7; for (y = -2; y <= 2; y++) for (x = -2; x <= 2; x++) set(c + x, c + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); }
    // format: level M (00), mask 0
    var fd = 0, rem = fd; for (i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
    var fb = ((fd << 10) | rem) ^ 0x5412, bit = function (k) { return (fb >> k) & 1; };
    for (i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i));
    for (i = 8; i < 15; i++) set(8, n - 15 + i, bit(i));
    set(8, n - 8, 1);
    // the data, zigzag from the bottom right, then mask 0
    var at = 0;
    for (var right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5;
      for (var vert = 0; vert < n; vert++) for (var j = 0; j < 2; j++) { x = right - j; y = ((right + 1) & 2) === 0 ? n - 1 - vert : vert;
        if (!F[y][x] && at < all.length * 8) { M[y][x] = (all[at >> 3] >> (7 - (at & 7))) & 1; at++; } } }
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) if (!F[y][x] && (x + y) % 2 === 0) M[y][x] ^= 1;
    return M;
  }
  function svg(text, px) {
    var m = matrix(text); if (!m) return ""; var n = m.length, q = 4, s = n + q * 2, d = "";
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (m[y][x]) d += "M" + (x + q) + " " + (y + q) + "h1v1h-1z";
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + s + " " + s + '" width="' + (px || 160) + '" height="' + (px || 160) + '" shape-rendering="crispEdges" role="img" aria-label="Code to scan"><rect width="' + s + '" height="' + s + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }
  window.SiteQR = { matrix: matrix, svg: svg };
})();
