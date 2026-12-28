// The clay menu kit, its script (see /menu/CLAY-UI.md; the look itself is /menu/clay-ui.css). A plain script: <script src="/menu/clay-ui.js?v=N">.
//
// It presses five little pictures of relief and hands them to the style sheet: light and shade without a colour of their own, laid over
// whatever colour a thing has (the same five as PooToones, pootoones/js/art/icons.js pressMatter):
//   --pf-m-skin  the surface of a slab, with fingerprints; a tile that repeats        --pf-m-dome  a round lump     --pf-m-pad   a squarish one
//   --pf-m-dent  a round hollow pressed by a thumb                                     --pf-m-slot  a squarish hollow
// PooToones presses them on the graphics card. Here it is plain arithmetic on small pictures: no graphics context is taken from the game
// whose page this is, there are no shaders to compile, and it is done in a few milliseconds.
// It also puts two SVG filters in the page: --pf-wob (uneven edges, for slabs) and --pf-emboss (letters as lumps, for .pf-title).
// If any of it fails the page never hears of it, and the style sheet alone still looks like clay.
//
//   window.pfClay = { home(), ready, cost }
//     home()   the way back to the main page, a new <a class="pf-home" href="/"> each time. The only one there is: do not draw your own.
//     ready    a promise: the pictures are set (or cannot be made)
//     cost     milliseconds the pressing took on the page's own thread
(function () {
  'use strict';
  if (window.pfClay) return;
  var doc = document, root = doc.documentElement, api = window.pfClay = { home: home, ready: null, cost: 0 };

  /* ---------- the way back ---------- */
  var POO = '<svg class="pf-home-poo" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><path d="M32 6c5 3 7 7 5 12 7 1 11 5 11 11 0 2-.5 3.5-1.5 5 6 2 9.5 6 9.5 11.500C56 53 49 58 32 58S8 53 8 45.500C8 40 11.5 36 17.5 34c-1-1.5-1.5-3-1.5-5 0-6 4-10 11-11-1-5 1-9 5-12z" fill="#7a4a22"/><path d="M19 33c8 3 18 3 26 0M14 45c11 4 25 4 36 0" fill="none" stroke="#5a3416" stroke-width="2.5" stroke-linecap="round"/><circle cx="25" cy="41" r="4" fill="#fff"/><circle cx="39" cy="41" r="4" fill="#fff"/><circle cx="26" cy="41.5" r="2" fill="#2a1a12"/><circle cx="40" cy="41.5" r="2" fill="#2a1a12"/><path d="M27 49c3 3 7 3 10 0" fill="none" stroke="#2a1a12" stroke-width="2.2" stroke-linecap="round"/></svg>';
  var ARROW = '<svg class="pf-home-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15.5 4.5 7.5 12l8 7.5" fill="none" stroke="currentColor" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function home() {
    var a = doc.createElement('a');
    a.className = 'pf-home'; a.href = '/'; a.title = 'Back to the main page'; a.draggable = false;
    a.innerHTML = ARROW + POO + '<span class="pf-home-word">Poop Friends</span>';
    // In the main page's full-screen frame (menu/home.js) the plain link works too, but leaves a step in the history that goes nowhere; closing the frame does not.
    // It answers only a press that began on it. A game's Back button often sits in this same corner and acts when the finger lifts: the title
    // appears under the finger, and the late click of that same tap would land here and leave the game. (A keyboard's click has detail 0.)
    var began = 0;
    a.addEventListener('pointerdown', function () { began = Date.now(); });
    a.addEventListener('click', function (e) {
      var mine = !e.detail || Date.now() - began < 3000; began = 0;
      if (!mine) { e.preventDefault(); return; }
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      try { var shell = window.parent !== window && window.parent.pfShell; if (shell && shell.isOpen) { e.preventDefault(); shell.close(); } } catch (x) { /* another site's frame: the link will do */ }
    });
    // A game must not take these for its own ("tap anywhere to start", Enter to play). The link itself still works: only the news of it stops here.
    var own = function (e) { e.stopPropagation(); };
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click'].forEach(function (k) { a.addEventListener(k, own); });
    ['keydown', 'keyup'].forEach(function (k) { a.addEventListener(k, function (e) { if (e.key === 'Enter') e.stopPropagation(); }); });
    return a;
  }

  /* ---------- the filters ---------- */
  // They hang on <html>, outside <body>, so that a game that rewrites its body does not lose them.
  function filters() {
    if (doc.getElementById('pf-filters')) return;
    var box = doc.createElement('div');
    box.innerHTML = '<svg id="pf-filters" class="pf-filters" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false"><defs>'
      + '<filter id="pf-wobble" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".013" numOctaves="1" seed="5"/><feDisplacementMap in="SourceGraphic" scale="8" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation=".45"/></filter>'
      + '<filter id="pf-letters" x="-6%" y="-14%" width="114%" height="136%" color-interpolation-filters="sRGB">'
      + '<feTurbulence type="fractalNoise" baseFrequency=".02" numOctaves="1" seed="8" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation=".4" result="g"/>'
      + '<feGaussianBlur in="g" stdDeviation="2.6" result="b"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .5 .5 0 0 -.2" result="na"/><feComposite in="b" in2="na" operator="arithmetic" k2="1" k3=".12" result="h"/>'
      + '<feDiffuseLighting in="h" surfaceScale="5" diffuseConstant="1.25" lighting-color="#fff"><feDistantLight azimuth="228" elevation="53"/></feDiffuseLighting><feColorMatrix type="matrix" values=".56 0 0 0 .44  0 .64 0 0 .34  0 0 .58 0 .41  0 0 0 1 0" result="d"/>'
      + '<feComposite in="g" in2="d" operator="arithmetic" k1="1" result="lit"/>'
      + '<feSpecularLighting in="h" surfaceScale="3" specularConstant=".2" specularExponent="11" lighting-color="#fff6e0" result="s"><feDistantLight azimuth="228" elevation="50"/></feSpecularLighting>'
      + '<feComposite in="lit" in2="s" operator="arithmetic" k2="1" k3="1" result="l2"/><feComposite in="l2" in2="g" operator="in" result="top"/>'
      + '<feColorMatrix in="g" type="matrix" values="0 0 0 0 .19  0 0 0 0 .055  0 0 0 0 .157  0 0 0 1 0" result="k"/><feGaussianBlur in="k" stdDeviation=".9" result="k1"/><feOffset in="k1" dx="1.4" dy="2.2" result="s1"/>'
      + '<feGaussianBlur in="k" stdDeviation="4" result="k2"/><feOffset in="k2" dx="4" dy="7" result="s2"/><feComponentTransfer in="s2" result="s3"><feFuncA type="linear" slope=".5"/></feComponentTransfer>'
      + '<feMerge><feMergeNode in="s3"/><feMergeNode in="s1"/><feMergeNode in="top"/></feMerge></filter></defs></svg>';
    root.appendChild(box.firstChild);
    root.style.setProperty('--pf-wob', 'url(#pf-wobble)');
    root.style.setProperty('--pf-emboss', 'url(#pf-letters)');
  }

  /* ---------- the press ---------- */
  var seed = 20261228;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  // adds smooth noise to an N x N field; `cells` is how many lumps across: a whole number, so the picture repeats without a seam
  function noise(f, N, cells, amp) {
    var g = new Float32Array(cells * cells), i, x, y, xi = new Uint16Array(N), xj = new Uint16Array(N), xf = new Float32Array(N);
    for (i = 0; i < g.length; i++) g[i] = (rnd() - 0.5) * amp;
    for (x = 0; x < N; x++) { var p = x / N * cells, q = p | 0, t = p - q; xi[x] = q; xj[x] = (q + 1) % cells; xf[x] = t * t * (3 - 2 * t); }
    for (y = 0, i = 0; y < N; y++) {
      var a = xi[y] * cells, b = xj[y] * cells, v = xf[y];
      for (x = 0; x < N; x++, i++) { var l = xi[x], r = xj[x], u = xf[x], top = g[a + l] + (g[a + r] - g[a + l]) * u, low = g[b + l] + (g[b + r] - g[b + l]) * u; f[i] += top + (low - top) * v; }
    }
  }
  // fingerprints: patches of whorls, here and there (one to a cell, 4 x 4 cells to a tile)
  function prints(f, N, amp) {
    var C = 4, S = N / C, k = 16 / S;
    for (var cy = 0; cy < C; cy++) for (var cx = 0; cx < C; cx++) {
      var on = rnd() > 0.3, ox = 4 + rnd() * 8, oy = 4 + rnd() * 8, an = rnd() * 6.283, ca = Math.cos(an), sa = Math.sin(an), w1 = rnd() * 6;
      if (!on) continue;
      for (var i = 0, wx = [], wy = []; i < S; i++) { wx[i] = Math.sin(i * k * 0.5 + w1); wy[i] = Math.sin(i * k * 0.6); }
      for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
        var u = x * k, v = y * k, e = (u - 8) * (u - 8) + (v - 8) * (v - 8); if (e > 62) continue; e = Math.sqrt(e);
        var win = (7.9 - e) / 5.5; win = win > 1 ? 1 : win * win * (3 - 2 * win);
        var dx = u - ox, dy = v - oy, a = (ca * dx + sa * dy) * 0.62, b = ca * dy - sa * dx + 3;
        f[(cy * S + y) * N + cx * S + x] += Math.sin(Math.sqrt(a * a + b * b) * 4.4 + wx[x] + wy[y]) * win * amp;
      }
    }
  }
  // Light from the upper left on a field of heights (px: pixels to a unit), as the difference from a level piece of clay: white where lighter, plum where darker.
  function light(h, N, px, inside, up, down) {
    var cv = doc.createElement('canvas'); cv.width = cv.height = N;
    var c = cv.getContext('2d', { willReadFrequently: true }), im = c.createImageData(N, N), d = im.data, L = 1 / Math.sqrt(0.55 * 0.55 + 0.62 * 0.62 + 0.72 * 0.72), wrap = !inside;
    var i = 0, m = N - 1, level = 1 / ((0.72 * L * 0.86 + 0.14) * 0.97 + 0.31), grow = px / 2;
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++, i++) {
      if (inside && !inside[i]) continue;
      var x0 = x ? i - 1 : (wrap ? i + N - 1 : i), x1 = x < m ? i + 1 : (wrap ? i - N + 1 : i), y0 = y ? i - N : (wrap ? i + N * m : i), y1 = y < m ? i + N : (wrap ? i - N * m : i);
      // gx, gy: how steeply it rises to the right and downward; n: the third part of the surface's direction
      var gx = (h[x1] - h[x0]) * grow, gy = (h[y1] - h[y0]) * grow, n = 1 / Math.sqrt(gx * gx + gy * gy + 1), dif = (0.55 * gx + 0.62 * gy + 0.72) * n * L * 0.86 + 0.14;
      var q = Math.sqrt(((dif > 0 ? dif : 0) * 0.97 + 0.31 + gy * n * 0.11) * level) - 1, j = i * 4, a = q > 0 ? q * up : -q * down;
      if (q > 0) { d[j] = 255; d[j + 1] = 250; d[j + 2] = 235; } else { d[j] = 58; d[j + 1] = 18; d[j + 2] = 48; }
      a *= inside ? inside[i] : 1; d[j + 3] = a > 215 ? 215 : a;
    }
    c.putImageData(im, 0, 0);
    return cv;
  }
  function skin() {
    var N = 256, f = new Float32Array(N * N);
    noise(f, N, 7, 1.5); noise(f, N, 15, 0.5); noise(f, N, 38, 0.19); noise(f, N, 85, 0.12);
    prints(f, N, 0.062);
    return light(f, N, 4, null, 285, 200);
  }
  // A lump or a hollow in a 48 x 48 box: r the rounding of its corners (24: a circle), t how thick, w how far in its edge goes on curving.
  function lump(r, t, w, uneven) {
    var N = 96, px = N / 48, f = new Float32Array(N * N), ins = new Float32Array(N * N), i = 0, half = 24 - r;
    if (uneven) { noise(f, N, 5, uneven); noise(f, N, 11, uneven * 0.4); noise(f, N, 30, uneven * 0.1); }
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++, i++) {
      var u = Math.abs((x + 0.5) / px - 24) - half, v = Math.abs((y + 0.5) / px - 24) - half, a = u > 0 ? u : 0, b = v > 0 ? v : 0, m = u > v ? u : v;
      var e = r - (Math.sqrt(a * a + b * b) + (m < 0 ? m : 0)), k = 1 - (e < 0 ? 0 : e > w ? w : e) / w;      // e: how far in from the edge
      ins[i] = e <= 0 ? 0 : e * px > 1 ? 1 : e * px; f[i] += t * Math.sqrt(1.03 - k * k);
    }
    return light(f, N, px, ins, 330, 300);
  }

  // The picture is loaded before it is set, so that nothing blinks.
  function hand(k, cv) {
    return new Promise(function (done) {
      cv.toBlob(function (b) {
        if (!b) return done();
        var u = URL.createObjectURL(b), im = new Image();
        im.onerror = done; im.onload = function () { root.style.setProperty('--pf-m-' + k, 'url("' + u + '")'); done(); }; im.src = u;
      }, 'image/png');
    });
  }
  // In two sittings, so that the page is never held up for long: the skin, then the four lumps.
  var SITTINGS = [
    function () { return [hand('skin', skin())]; },
    function () { return [hand('dome', lump(24, 7, 9.5, 0.8)), hand('pad', lump(15, 6, 8, 0)), hand('dent', lump(24, -4.6, 6.5, 0.5)), hand('slot', lump(15, -3.6, 5, 0))]; }
  ];
  function sit(n) {
    return new Promise(function (done) {
      setTimeout(function () {
        try { var t0 = performance.now(), jobs = SITTINGS[n](); api.cost = Math.round((api.cost + performance.now() - t0) * 10) / 10; Promise.all(jobs).then(done, done); } catch (e) { done(); }
      }, 0);
    });
  }

  try { filters(); } catch (e) { /* straight edges, then */ }
  try {
    api.ready = Promise.all([sit(0), sit(1)]).then(function () {});
  } catch (e) { api.ready = { then: function (f) { if (f) f(); return this; } }; }
})();
