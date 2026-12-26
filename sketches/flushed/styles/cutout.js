/* "Cut-out" styleframe for Flushed.
   A paper theatre: every object is a little engraving, tinted by hand, cut out with scissors and laid on a stage set.

   How it works: E() engraves any silhouette. It inflates the silhouette into a rounded form, lights it, and turns the
   light into ruled ink lines that swell in the shadows and bend over the form, with a colour wash slightly off register.
   piece() gathers engraved parts into one paper cut-out with a cream scissor edge and a drop shadow. */
(function () {
  'use strict';
  const W = 1600, H = 900, TAU = Math.PI * 2;
  const INK = [36, 25, 22];
  const PAPER = [247, 237, 213];
  const C = {
    brass: [226, 180, 74], brass2: [205, 150, 62], brown: [170, 108, 60], brown2: [146, 88, 50], rose: [226, 150, 138],
    red: [190, 62, 50], sage: [150, 176, 112], leaf: [128, 164, 88], pale: [222, 222, 150], blue: [140, 186, 200],
    sea: [104, 160, 172], skin: [244, 208, 182], cream: [250, 240, 214], stone: [232, 214, 176], gold: [246, 216, 120],
    orange: [236, 132, 52], slate: [120, 128, 140], brick: [212, 134, 108], plum: [138, 104, 122], wood: [196, 148, 92]
  };
  const SERIF = '"Bodoni MT","Didot","Bodoni 72","Times New Roman",Georgia,serif';

  let seed = 1;
  function R() { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const rr = (a, b) => a + (b - a) * R();
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  /* a tile of smooth noise, 256 x 256 */
  const NT = new Float32Array(65536);
  function makeNoise() {
    seed = 77;
    for (const [cell, amp] of [[64, 0.4], [32, 0.3], [16, 0.2], [4, 0.1]]) {
      const n = 256 / cell, g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = R();
      for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
        const gx = x / cell, gy = y / cell, xi = gx | 0, yi = gy | 0; let fx = gx - xi, fy = gy - yi;
        fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        const a = g[yi * n + xi], b = g[yi * n + (xi + 1) % n], c = g[((yi + 1) % n) * n + xi], d = g[((yi + 1) % n) * n + (xi + 1) % n];
        NT[y * 256 + x] += amp * (a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy);
      }
    }
  }
  const noise = (x, y) => NT[((y & 255) << 8) | (x & 255)];

  /* ---------- transform ---------- */
  let M = [1, 0, 0, 1, 0, 0];
  function at(x, y, r, s, fn, sx) {
    const o = M, c = Math.cos(r || 0), n = Math.sin(r || 0), k = s === undefined ? 1 : s, kx = k * (sx || 1);
    const m = [c * kx, n * kx, -n * k, c * k, x, y];
    M = [o[0] * m[0] + o[2] * m[1], o[1] * m[0] + o[3] * m[1], o[0] * m[2] + o[2] * m[3], o[1] * m[2] + o[3] * m[3], o[0] * m[4] + o[2] * m[5] + o[4], o[1] * m[4] + o[3] * m[5] + o[5]];
    fn(); M = o;
  }
  const tp = (p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];

  /* ---------- shapes: plain lists of points ---------- */
  function smooth(p, open, n) {          // curve through points; a third value of 1 makes a sharp corner
    n = n || 8; const out = [], N = p.length, last = open ? N - 1 : N;
    const tan = (i) => {
      if (p[(i + N) % N][2]) return [0, 0];
      const a = open ? p[Math.max(0, i - 1)] : p[(i - 1 + N) % N], b = open ? p[Math.min(N - 1, i + 1)] : p[(i + 1) % N];
      return [(b[0] - a[0]) * 0.5, (b[1] - a[1]) * 0.5];
    };
    for (let i = 0; i < last; i++) {
      const a = p[i], b = p[(i + 1) % N], ta = tan(i), tb = tan((i + 1) % N);
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t, h1 = 2 * t3 - 3 * t2 + 1, h2 = t3 - 2 * t2 + t, h3 = -2 * t3 + 3 * t2, h4 = t3 - t2;
        out.push([h1 * a[0] + h2 * ta[0] + h3 * b[0] + h4 * tb[0], h1 * a[1] + h2 * ta[1] + h3 * b[1] + h4 * tb[1]]);
      }
    }
    if (open) out.push(p[N - 1].slice(0, 2));
    return out;
  }
  const blob = (...p) => smooth(p, false);
  function ell(cx, cy, rx, ry, r) {
    const n = Math.max(20, Math.min(90, (rx + (ry || rx)) * 0.7 | 0)), o = [], c = Math.cos(r || 0), s = Math.sin(r || 0); if (ry === undefined) ry = rx;
    for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.cos(a) * rx, y = Math.sin(a) * ry; o.push([cx + x * c - y * s, cy + x * s + y * c]); }
    return o;
  }
  const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  function tube(pts, w0, w1, round) {    // a thick line with changing width
    const p = smooth(pts, true, 9), n = p.length, l = [], r = []; if (w1 === undefined) w1 = w0;
    const f = typeof w0 === 'function' ? w0 : (t) => w0 + (w1 - w0) * t;
    for (let i = 0; i < n; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy) || 1, w = f(i / (n - 1)) / 2;
      l.push([p[i][0] - dy / q * w, p[i][1] + dx / q * w]); r.push([p[i][0] + dy / q * w, p[i][1] - dx / q * w]);
      if (round && (i === 0 || i === n - 1)) {
        const an = Math.atan2(dy, dx), arc = [];
        for (let k = 1; k < 7; k++) { const t = i === 0 ? an - Math.PI / 2 - k / 7 * Math.PI : an + Math.PI / 2 - k / 7 * Math.PI; arc.push([p[i][0] + Math.cos(t) * w, p[i][1] + Math.sin(t) * w]); }
        if (i === 0) r.unshift(...arc.reverse()); else l.push(...arc);
      }
    }
    return l.concat(r.reverse());
  }
  const isRings = (s) => Array.isArray(s[0][0]);
  function inPoly(x, y, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }

  /* ---------- the engraver ---------- */
  const mk = (w, h, read) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: !!read }); return { c, g }; };
  let sc, sd, cur, out;
  function trace(g, rings, close) { g.beginPath(); for (const r of rings) { g.moveTo(r[0][0], r[0][1]); for (let i = 1; i < r.length; i++) g.lineTo(r[i][0], r[i][1]); if (close !== false) g.closePath(); } }
  const LX = -0.5, LY = -0.62, LZ = 0.605;

  /* o: t tint, ta tint strength, sp line spacing, a line angle, bu how far lines bend over the form, R roundness in px,
        d base darkness, k contrast, cross threshold for cross hatching, o outline width, clip shape,
        tone(x,y,D) and phase(x,y,h) and col(x,y) overrides in picture coordinates */
  function E(shape, o) {
    o = o || {};
    const rings = (isRings(shape) ? shape : [shape]).map((r) => r.map(tp));
    const clip = o.clip ? (isRings(o.clip) ? o.clip : [o.clip]).map((r) => r.map(tp)) : null;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const r of rings) for (const p of r) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    x0 = Math.max(cur.x, Math.floor(x0) - 2); y0 = Math.max(cur.y, Math.floor(y0) - 2); x1 = Math.min(cur.x + cur.w, Math.ceil(x1) + 2); y1 = Math.min(cur.y + cur.h, Math.ceil(y1) + 2);
    const w = x1 - x0, h = y1 - y0; if (w < 2 || h < 2) return;
    const g = sc.g;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.save(); g.translate(-x0, -y0);
    if (clip) { trace(g, clip); g.clip('evenodd'); }
    trace(g, rings); g.fillStyle = '#000'; g.fill('evenodd'); g.restore();
    const im = g.getImageData(0, 0, w, h), px = im.data, n = w * h;
    const minD = Math.min(w, h), Rd = Math.max(1.5, o.R === undefined ? Math.min(60, minD * 0.5) : o.R);
    const hh = new Float32Array(n);
    if (o.R !== 0) {
      const lim = Rd + 2, D2 = 1.4142;
      for (let i = 0; i < n; i++) hh[i] = px[i * 4 + 3] > 127 ? lim : 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x; let v = hh[i]; if (!v) continue;
        const l = x ? hh[i - 1] + 1 : lim, u = y ? hh[i - w] + 1 : lim, ul = x && y ? hh[i - w - 1] + D2 : lim, ur = y && x < w - 1 ? hh[i - w + 1] + D2 : lim;
        if (l < v) v = l; if (u < v) v = u; if (ul < v) v = ul; if (ur < v) v = ur; hh[i] = v;
      }
      for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
        const i = y * w + x; let v = hh[i]; if (!v) continue;
        const l = x < w - 1 ? hh[i + 1] + 1 : lim, u = y < h - 1 ? hh[i + w] + 1 : lim, ul = x < w - 1 && y < h - 1 ? hh[i + w + 1] + D2 : lim, ur = y < h - 1 && x ? hh[i + w - 1] + D2 : lim;
        if (l < v) v = l; if (u < v) v = u; if (ul < v) v = ul; if (ur < v) v = ur; hh[i] = v;
      }
      for (let i = 0; i < n; i++) if (hh[i]) { const q = 1 - Math.min(1, hh[i] / Rd); hh[i] = Rd * Math.sqrt(1 - q * q); }
      blur(hh, w, h, Math.max(1, Math.round(Rd / 7)));
    }
    const sp = o.sp || 3.4, ca = Math.cos(o.a || 0) / sp, sa = Math.sin(o.a || 0) / sp, bu = (o.bu === undefined ? 0.55 : o.bu) / sp;
    const d0 = o.d === undefined ? 0.3 : o.d, k = o.k === undefined ? 0.95 : o.k, cr = o.cross === undefined ? 0.62 : o.cross;
    const U = new Float32Array(n), t = o.t || PAPER, ta = o.ta === undefined ? 1 : o.ta, ia = o.ia === undefined ? 0.94 : o.ia, ink = o.ink || INK;
    const wob = o.wob === undefined ? 1.6 : o.wob;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const X = x + x0, Y = y + y0;
      U[i] = (o.phase ? o.phase(X, Y, hh[i]) / sp : -X * sa + Y * ca - hh[i] * bu) + (noise(X, Y) - 0.5) * wob;
    }
    const tx = o.ox === undefined ? 2 : o.ox, ty = o.oy === undefined ? -2 : o.oy;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const al = px[i * 4 + 3]; if (!al) continue;
      const X = x + x0, Y = y + y0;
      const xl = x ? i - 1 : i, xr = x < w - 1 ? i + 1 : i, yu = y ? i - w : i, yd = y < h - 1 ? i + w : i;
      let lam = LZ;
      if (o.R !== 0) { const gx = (hh[xr] - hh[xl]) * 0.5, gy = (hh[yd] - hh[yu]) * 0.5; lam = (-gx * LX - gy * LY + LZ) / Math.sqrt(gx * gx + gy * gy + 1); }
      let D = d0 + (LZ - lam) * k; if (o.tone) D = o.tone(X, Y, D);
      D += (noise(X * 3 | 0, Y * 3 | 0) - 0.5) * 0.12; D = clamp(D, 0, 1);
      let c = 0;
      if (D > 0.05) {
        const ux = Math.abs(U[xr] - U[xl]) * 0.5, uy = Math.abs(U[yd] - U[yu]) * 0.5, gr = clamp(Math.sqrt(ux * ux + uy * uy), 0.08, 0.9);
        const f = U[i] - Math.floor(U[i]), s = Math.abs(f - 0.5), hw = D * 0.52;
        c = clamp((hw - s) / gr + 0.5, 0, 1) * clamp((D - 0.05) * 9, 0, 1);
        if (gr > 0.55) c = c * 0.5 + D * 0.5;
        if (D > cr) {
          const v = (X * 0.8 + Y * 0.6) / sp + hh[i] * bu * 0.6, q = Math.abs(v - Math.floor(v) - 0.5);
          c = Math.max(c, clamp(((D - cr) * 1.05 - q) * sp + 0.5, 0, 1));
        }
      }
      c *= ia;
      const sx = clamp(x - tx, 0, w - 1), sy = clamp(y - ty, 0, h - 1), m = px[(sy * w + sx) * 4 + 3] / 255;
      const tt = o.col ? o.col(X, Y) : t, am = Math.min(1, m * ta * (0.78 + noise(X + 90, Y + 40) * 0.45)), sh = 1 - D * 0.2;
      const p = i * 4;
      for (let q = 0; q < 3; q++) { const b = (PAPER[q] + (tt[q] - PAPER[q]) * am) * sh; px[p + q] = b + (ink[q] - b) * c; }
    }
    sd.g.clearRect(0, 0, w, h); sd.g.putImageData(im, 0, 0);
    cur.g.setTransform(1, 0, 0, 1, 0, 0);
    cur.g.drawImage(sd.c, 0, 0, w, h, x0 - cur.x, y0 - cur.y, w, h);
    const ow = o.o === undefined ? 1.5 : o.o;
    if (ow) {
      const G = cur.g; G.save(); G.translate(-cur.x, -cur.y); if (clip) { trace(G, clip); G.clip('evenodd'); }
      G.lineJoin = 'round'; G.strokeStyle = 'rgb(' + ink + ')'; G.globalAlpha = o.oa === undefined ? 1 : o.oa;
      trace(G, rings); G.lineWidth = ow; G.stroke(); G.translate(0.5, 0.7); G.lineWidth = ow * 0.7; G.stroke(); G.restore();
    }
  }
  function blur(a, w, h, r) {
    const b = new Float32Array(Math.max(w, h)), q = 1 / (2 * r + 1);
    for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x <= r; x++) s += a[o + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { b[x] = s * q; s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } for (let x = 0; x < w; x++) a[o + x] = b[x]; }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += a[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { b[y] = s * q; s += a[Math.min(h - 1, y + r + 1) * w + x] - a[Math.max(0, y - r) * w + x]; } for (let y = 0; y < h; y++) a[y * w + x] = b[y]; }
  }
  /* an engraver's stroke: swells in the middle, tapers at the ends */
  function L(pts, w, col, flat) {
    const s = tube(pts, flat ? () => w : (t) => w * (0.25 + 0.85 * Math.pow(Math.sin(Math.PI * clamp(t, 0.02, 0.98)), 0.7))).map(tp), g = cur.g;
    g.setTransform(1, 0, 0, 1, -cur.x, -cur.y); trace(g, [s]); g.fillStyle = col || 'rgb(' + INK + ')'; g.fill();
  }
  function F(shape, col) { const g = cur.g; g.setTransform(1, 0, 0, 1, -cur.x, -cur.y); trace(g, [shape.map(tp)]); g.fillStyle = col || 'rgb(' + INK + ')'; g.fill(); }
  function fur(shape, n, len, dir, w, col) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of shape) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    for (let i = 0; i < n; i++) { const x = rr(x0, x1), y = rr(y0, y1); if (!inPoly(x, y, shape)) continue; const a = dir(x, y) + rr(-0.3, 0.3), l = len * rr(0.6, 1.3); L([[x, y], [x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5 + 0.6], [x + Math.cos(a) * l, y + Math.sin(a) * l]], w || 1, col); }
  }
  function txt(s, x, y, size, o) {
    o = o || {}; const g = cur.g; g.save(); g.setTransform(1, 0, 0, 1, -cur.x, -cur.y); g.transform(...M);
    g.font = (o.i ? 'italic ' : '') + (o.b ? 'bold ' : '') + size + 'px ' + SERIF; g.textAlign = o.al || 'center'; g.fillStyle = o.c || 'rgb(' + INK + ')';
    if (o.ls && 'letterSpacing' in g) g.letterSpacing = o.ls + 'px'; g.fillText(s, x, y); g.restore();
  }
  /* one paper cut-out */
  function piece(x, y, w, h, o, fn) {
    const c = mk(w, h, true), keep = cur; cur = { x, y, w, h, g: c.g, c: c.c }; fn(); cur = keep;
    const b = o.b === undefined ? 2.4 : o.b, s = o.s === undefined ? [5, 7, 5, 0.42] : o.s, e = mk(w, h);
    if (b) { for (let i = 0; i < 14; i++) e.g.drawImage(c.c, Math.cos(i / 14 * TAU) * b, Math.sin(i / 14 * TAU) * b); e.g.globalCompositeOperation = 'source-in'; e.g.fillStyle = o.bc || '#fbf4e0'; e.g.fillRect(0, 0, w, h); e.g.globalCompositeOperation = 'source-over'; }
    e.g.drawImage(c.c, 0, 0);
    out.save(); if (s) { out.shadowColor = 'rgba(40,24,18,' + s[3] + ')'; out.shadowOffsetX = s[0]; out.shadowOffsetY = s[1]; out.shadowBlur = s[2]; }
    out.drawImage(e.c, x, y); out.restore();
  }
  function around(x, y, r, o, fn) { piece(Math.floor(x - r), Math.floor(y - r), r * 2, r * 2, o, () => at(x, y, 0, 1, fn)); }

  /* ---------- stock parts ---------- */
  function rivet(x, y, r) { E(ell(x, y, r || 4), { t: C.brass, sp: 2.4, d: 0.2, o: 1.1, ox: 0, oy: 0 }); L([[x - (r || 4) * 0.6, y + 0.8], [x + (r || 4) * 0.6, y - 0.8]], 1.2, null, true); }
  function slip(x, y, s, w) { const h = 17; E(box(x - w / 2, y - h / 2, w, h), { R: 0, d: 0, t: C.cream, o: 0.8 }); txt(s, x, y + 4.5, 13, { i: 1 }); }
  function wheel(x, y, r, t, n) {
    at(x, y, 0.2, 1, () => {
      for (let i = 0; i < (n || 5); i++) { const a = i / (n || 5) * TAU; E(tube([[0, 0], [Math.cos(a + 0.12) * r * 0.5, Math.sin(a + 0.12) * r * 0.5], [Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88]], r * 0.2, r * 0.13), { t, sp: 2.6 }); }
      const o = []; for (let i = 0; i < 80; i++) { const a = i / 80 * TAU, q = r * (1 + 0.045 * Math.cos(a * 10)); o.push([Math.cos(a) * q, Math.sin(a) * q]); }
      E([o, ell(0, 0, r * 0.77)], { t, sp: 2.8, d: 0.26 }); E(ell(0, 0, r * 0.24), { t, sp: 2.6, d: 0.2 }); E(ell(0, 0, r * 0.1), { t: C.cream, sp: 2.4 });
    });
  }
  function gauge(x, y, r, lab, v) {
    E(ell(x, y, r), { t: C.brass, R: r * 0.25, sp: 2.8 }); E(ell(x, y, r * 0.78), { t: C.cream, R: 0, d: 0.02 });
    for (let i = 0; i <= 12; i++) { const a = 2.3 + i / 12 * 4.8, q = i % 3 ? 0.66 : 0.58; L([[x + Math.cos(a) * r * q, y + Math.sin(a) * r * q], [x + Math.cos(a) * r * 0.74, y + Math.sin(a) * r * 0.74]], i % 3 ? 1 : 1.8, null, true); }
    txt(lab, x, y + r * 0.5, r * 0.24, { ls: 1 }); const a = 2.3 + v * 4.8; F([[x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62], [x + Math.cos(a + 2) * 4, y + Math.sin(a + 2) * 4], [x + Math.cos(a - 2) * 4, y + Math.sin(a - 2) * 4]], '#8e2a22'); rivet(x, y, r * 0.09);
  }
  function eye(x, y, w, look, iris, lash) {    // an engraved eye, straight out of an anatomy plate
    const h = w * 0.36, lid = blob([-w / 2, 2, 1], [-w * 0.25, -h * 0.8], [w * 0.05, -h], [w * 0.32, -h * 0.55], [w / 2, 1, 1], [w * 0.22, h * 0.62], [-w * 0.15, h * 0.68]);
    at(x, y, 0, 1, () => {
      E(blob([-w * 0.58, 4], [-w * 0.35, -h * 1.15], [w * 0.05, -h * 1.55], [w * 0.42, -h * 1.0], [w * 0.6, 3], [w * 0.3, h * 1.1], [-w * 0.2, h * 1.15]), { t: C.skin, sp: 2.5, d: 0.28, a: 0.1 });
      E(lid, { t: [255, 250, 236], sp: 2.6, d: 0.05, k: 0.4 });
      E(ell(look[0], look[1], h * 0.72), { clip: lid, t: iris, sp: 2.2, d: 0.4, phase: (X, Y) => { const c = tp([look[0], look[1]]); return Math.atan2(Y - c[1], X - c[0]) * 8; } });
      E(ell(look[0], look[1], h * 0.36), { clip: lid, R: 0, d: 1, t: INK, ox: 0, oy: 0 }); F(ell(look[0] - h * 0.24, look[1] - h * 0.28, h * 0.16), '#fffaf0');
      L([[-w * 0.52, 3], [-w * 0.25, -h * 0.84], [w * 0.05, -h * 1.04], [w * 0.32, -h * 0.6], [w * 0.52, 2]], w * 0.055);
      if (lash) for (let i = 0; i < 9; i++) { const t = i / 8, X = -w * 0.42 + t * w * 0.84, Y = -Math.sin((t * 0.86 + 0.1) * Math.PI) * h * 0.98; L([[X, Y], [X + (t - 0.5) * 10, Y - h * 0.3], [X + (t - 0.5) * 22, Y - h * 0.48]], 1.6); }
    });
  }

  /* ---------- the set ---------- */
  function sky() {
    const im = out.createImageData(W, H), d = im.data;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
      const t = clamp(y / 640, 0, 1), n = noise(x, y) - 0.5, n2 = noise(x >> 1, y >> 1) - 0.5, a = 1 - t * 0.72 + n2 * 0.3;
      const u = (y + n * 9) / 5.2, s = Math.abs(u - Math.floor(u) - 0.5), wd = 0.24 * (1 - t) + 0.05 + n2 * 0.1, c = clamp((wd - s) * 5.2 + 0.4, 0, 1) * 0.46;
      const col = [118, 176, 198], ik = [62, 88, 112];
      for (let q = 0; q < 3; q++) { const b = PAPER[q] + (col[q] - PAPER[q]) * clamp(a, 0, 1); d[i + q] = b + (ik[q] - b) * c; } d[i + 3] = 255;
    }
    out.putImageData(im, 0, 0);
  }
  function cloud(x, y, s, sd2) {
    seed = sd2; const l = [];
    for (let i = 0; i < 11; i++) { const t = i / 10 * 2 - 1, r = (34 + 22 * (1 - t * t)) * rr(0.8, 1.15); l.push([t * 125, -28 * (1 - t * t) - rr(0, 34) * (1 - Math.abs(t)), r]); }
    l.sort((a, b) => a[1] - b[1]);
    piece(Math.max(0, x - 210 * s | 0), Math.max(0, y - 150 * s | 0), 420 * s | 0, 230 * s | 0, { b: 2.4, s: [4, 6, 5, 0.25] }, () => at(x, y, 0, s, () => {
      for (const c of l) {
        E(ell(c[0], c[1], c[2], c[2] * 0.86), { t: [252, 232, 214], sp: 3.8, d: 0.12, k: 0.62, a: 0.1, o: 1.3, ink: [66, 62, 78], bu: 0.8 });
        const q = c[2]; L([[c[0] - q * 0.5, c[1] + q * 0.1], [c[0] - q * 0.36, c[1] - q * 0.42], [c[0] + q * 0.1, c[1] - q * 0.5], [c[0] + q * 0.24, c[1] - q * 0.12], [c[0], c[1] + q * 0.02]], 1.4, 'rgb(66,62,78)');
      }
      E(blob([-165, 14], [-120, 4], [-40, 12], [50, 2], [130, 8], [168, 18], [110, 32], [0, 36], [-110, 32]), { t: [240, 206, 200], sp: 3.8, d: 0.3, k: 0.6, o: 1.2, ink: [66, 62, 78] });
    }));
  }
  function glory(x, y) {                       // the sunburst behind the hero
    const p = [], n = 44; for (let i = 0; i < n; i++) { const a = i / n * TAU, r = i % 4 === 0 ? 268 : i % 2 === 0 ? 214 : 118; p.push([Math.cos(a) * r, Math.sin(a) * r]); }
    around(x, y, 284, { s: [5, 7, 6, 0.3] }, () => {
      E(p, { R: 0, t: C.gold, sp: 4, d: 0.24, o: 1.4, phase: (X, Y) => Math.atan2(Y - y, X - x) * 176 / TAU * 4, tone: (X, Y, D) => { const r = Math.hypot(X - x, Y - y); return r < 116 ? 0 : 0.46 - (r - 116) * 0.0021; }, wob: 0.1 });
      E(ell(0, 0, 112), { R: 0, d: 0, t: [253, 236, 178], o: 1.4 }); E([ell(0, 0, 106), ell(0, 0, 100)], { t: C.gold, R: 0, d: 0.7, o: 0.7, sp: 3, phase: (X, Y) => Math.atan2(Y - y, X - x) * 80 });
    });
  }
  const BW = 46, BH = 20;
  function bricks(shape, o) {
    const inf = (X, Y) => { const r = Math.floor(Y / BH), sx = X + (r & 1 ? BW / 2 : 0) + (noise(r * 31, 7) - 0.5) * 10, c = Math.floor(sx / BW); return [r, c, sx - c * BW, Y - r * BH]; };
    const v = (r, c) => noise(r * 53 + 11, c * 37 + 5);
    E(shape, Object.assign({
      R: 0, sp: 3.6, wob: 1.2, o: 1.6,
      tone: (X, Y) => { const [r, c, fx, fy] = inf(X, Y), q = v(r, c); if (fx < 2.5 || fy < 2.5) return 0; if (fx < 4 || fy < 4) return 0.85; return (o.d || 0.22) + (q - 0.5) * 0.7 + (fy > BH - 3 ? 0.25 : 0) + (fx > BW - 4 ? 0.2 : 0) + (o.sh ? o.sh(X, Y) : 0); },
      phase: (X, Y) => { const [r, c] = inf(X, Y), q = v(r + 3, c); return q > 0.56 ? Y * 0.9 + X * 0.45 : q < 0.42 ? Y * 0.9 - X * 0.4 : Y; },
      col: (X, Y) => { const [r, c, fx, fy] = inf(X, Y), q = v(r, c + 9); return fx < 2.5 || fy < 2.5 ? PAPER : q > 0.6 ? [204, 118, 96] : q < 0.38 ? [232, 176, 140] : C.brick; }
    }, o));
  }
  function coping(x, y, w) {                    // the pale stone lip that says "you can stand here"
    E(box(x, y, w, 20), { t: C.cream, R: 7, sp: 3, d: 0.1, k: 0.75, o: 2.4 });
    for (let i = x + 58; i < x + w - 20; i += 74) { L([[i, y + 1], [i + 1, y + 10], [i, y + 19]], 1.8, null, true); F(ell(i + 9, y + 7, 1.2)); F(ell(i + 13, y + 11, 0.9)); }
    E(box(x + 5, y + 20, w - 10, 9), { t: C.stone, R: 3, sp: 2.4, d: 0.5, o: 1.4 });
    for (let i = x + 12; i < x + w - 14; i += 15) E(box(i, y + 21, 8, 10), { t: C.cream, R: 3, sp: 2.4, d: 0.2, o: 1 });
  }

  /* ---------- the edible thing: a prize cabbage ---------- */
  function leaf(x, y, a, len, wid, t, dk) {
    const e = [], n = 26; const ph = rr(0, 9);
    for (let i = 0; i <= n; i++) { const s = i / n, an = (s - 0.5) * 2 * 2.5, f = 1 + 0.045 * Math.sin(s * 46 + ph) + 0.03 * Math.sin(s * 91 + ph * 2); e.push([Math.sin(an) * wid * f * (0.82 + 0.18 * Math.cos(an)), -len * 0.52 - Math.cos(an) * len * 0.5 * f]); }
    e.push([wid * 0.12, 4], [-wid * 0.12, 4]);
    at(x, y, a, 1, () => {
      const s = smooth(e, false, 5);
      E(s, { t, sp: 3.5, d: dk, a: a + 0.35, bu: 0.8, R: 34, k: 0.8, o: 1.7 });
      const vein = 'rgba(246,240,200,.95)', G = cur.g; G.save(); G.setTransform(1, 0, 0, 1, -cur.x, -cur.y); trace(G, [s.map(tp)]); G.clip();
      for (const c of [[vein, 1, 0], ['rgb(' + INK + ')', 0.28, 1.4]]) {
        L([[c[2], 0], [2 + c[2], -len * 0.45], [c[2], -len * 0.9]], wid * 0.1 * c[1], c[0]);
        for (let i = 1; i < 6; i++) for (const q of [-1, 1]) { const Y = -len * (0.1 + i * 0.13), r = wid * (0.82 - Math.abs(i - 3) * 0.12); L([[c[2], Y], [q * r * 0.5 + c[2], Y - len * 0.12], [q * r + c[2], Y - len * 0.2]], wid * 0.05 * c[1], c[0]); L([[q * r * 0.45, Y - len * 0.11], [q * r * 0.62, Y - len * 0.02], [q * r * 0.8, Y]], wid * 0.022 * c[1] + 0.3, c[0]); }
      }
      G.restore();
    });
  }
  const TUN = [[62, 652, 56], [138, 626, 54], [214, 640, 50], [286, 618, 58], [366, 640, 52], [442, 622, 57], [520, 650, 52]];
  const inTun = (x, y, g) => { let m = 1e9; for (const c of TUN) m = Math.min(m, Math.hypot(x - c[0], y - c[1]) - c[2] - g); return m; };
  function bites(list, grow, sdv) {             // outline of a chain of mouthfuls: union of circles, each edge nibbled by teeth
    seed = sdv; const o = [];
    const dist = (x, y) => { let m = 1e9; for (const c of list) m = Math.min(m, Math.hypot(x - c[0], y - c[1]) - c[2] - grow); return m; };
    for (const c of list) { const n = 64, r = c[2] + grow, arc = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, q = r - 0.5, x = c[0] + Math.cos(a) * q, y = c[1] + Math.sin(a) * q; if (dist(x, y) > -1.2) arc.push([Math.atan2(y - 640, x - 287), x + Math.cos(a) * 4.4 * Math.abs(Math.sin(a * 9)), y + Math.sin(a) * 4.4 * Math.abs(Math.sin(a * 9))]); } o.push(arc); }
    // walk the top edges left to right, then the bottom edges back
    const top = [], bot = []; for (let k = 0; k < list.length; k++) for (const p of o[k]) (p[2] < list[k][1] ? top : bot).push([p[1], p[2]]);
    top.sort((a, b) => a[0] - b[0]); bot.sort((a, b) => b[0] - a[0]); return top.concat(bot);
  }
  function cabbage() {
    piece(20, 270, 560, 500, { s: [8, 9, 8, 0.45] }, () => {
      seed = 5; const cx = 287, cy = 566;
      for (const q of [[2.7, 190, 100], [-2.7, 190, 100], [-2.2, 232, 104], [2.2, 232, 104], [-1.72, 226, 112], [1.72, 226, 112], [-1.25, 238, 112], [1.25, 238, 112], [-0.8, 252, 112], [0.82, 250, 112], [-0.36, 262, 112], [0.4, 262, 112], [0.02, 268, 108]]) leaf(cx, cy, q[0], q[1], q[2], R() < 0.5 ? C.sage : C.leaf, 0.3);
      for (const q of [[2.5, 160, 96], [-2.5, 160, 96], [-1.7, 176, 96], [1.7, 176, 96], [-1.1, 186, 96], [1.15, 186, 96], [-0.55, 200, 96], [0.6, 200, 96], [0.03, 206, 96]]) leaf(cx, cy, q[0], q[1], q[2], [172, 192, 112], 0.24);
      const hd = ell(cx, cy - 6, 138, 132);
      E(hd, { t: [200, 212, 136], sp: 3.6, d: 0.2, k: 0.9, R: 100, bu: 0.7, o: 2 });
      leaf(cx - 34, cy + 118, -0.2, 250, 104, [204, 214, 140], 0.18); leaf(cx + 46, cy + 122, 0.3, 214, 92, [218, 224, 156], 0.14);
      // the tunnel: pale bitten rim first, then the hollow behind it
      const rim = bites(TUN, 13, 3), hole = bites(TUN, 0, 4);
      cur.g.globalCompositeOperation = 'source-atop';
      E(rim, { t: [244, 238, 176], R: 0, sp: 4, d: 0.12, o: 2.2, phase: (X, Y) => inTun(X, Y, 0) * 1.0, tone: (X, Y, D) => 0.16 + (noise(X * 2, Y * 2) - 0.5) * 0.3 });
      for (const c of TUN) for (const s of [-1, 1]) for (let k = -2; k <= 2; k++) { const a = s * Math.PI / 2 + k * 0.26, x = c[0] + Math.cos(a) * (c[2] + 1), y = c[1] + Math.sin(a) * (c[2] + 1); if (inTun(x, y, 0) > -1) L([[x, y], [x + Math.cos(a) * 6, y + Math.sin(a) * 6], [x + Math.cos(a) * 11, y + Math.sin(a) * 11]], 1.3); }
      E(hole, { t: [116, 124, 66], R: 0, sp: 4.2, o: 2.4, cross: 0.5, phase: (X, Y) => Y + 14 * Math.sin(X * 0.021) + 5 * Math.sin(X * 0.06), tone: (X, Y) => clamp(1.0 - (Y - 565) / 125 * 0.7 + (Math.abs(X - 287) > 170 ? -(Math.abs(X - 287) - 170) * 0.007 : 0), 0.22, 0.96) });
      // the hollow is cabbage all the way through: pale layers, one behind another
      { const G = cur.g; G.save(); G.setTransform(1, 0, 0, 1, -cur.x, -cur.y); trace(G, [hole]); G.clip(); for (let k = 0; k < 7; k++) { const p = [], rr0 = 60 + k * 36; for (let i = 0; i <= 20; i++) { const a = -Math.PI + i / 20 * Math.PI, q = rr0 + 5 * Math.sin(i * 1.9 + k); p.push([287 + Math.cos(a) * q * 1.05, 716 + Math.sin(a) * q * 0.62]); } L(p, 5, 'rgba(214,214,138,.6)'); L(p.map((v) => [v[0] + 1, v[1] + 3]), 2.4); }
        for (const e of TUN) L([[e[0] - e[2] * 0.7, e[1] + e[2] * 0.74], [e[0], e[1] + e[2] * 0.93], [e[0] + e[2] * 0.7, e[1] + e[2] * 0.74]], 9, 'rgba(236,230,164,.75)'); G.restore(); }
      // floor of the tunnel catches light
      for (let i = 0; i < 24; i++) { const c = TUN[i % 7], a = Math.PI / 2 + rr(-0.5, 0.5); L([[c[0] + Math.cos(a) * c[2] * 0.6 - 10, c[1] + c[2] * 0.86], [c[0] + Math.cos(a) * c[2] * 0.6, c[1] + c[2] * 0.9], [c[0] + Math.cos(a) * c[2] * 0.6 + 14, c[1] + c[2] * 0.87]], 1.6, 'rgba(250,240,190,.8)'); }
      // a couple of mouthfuls out of the crown
      for (const l of [[[404, 372, 36], [450, 414, 38], [474, 462, 28]]]) {
        cur.g.globalCompositeOperation = 'source-atop'; const u = l.map((c) => ell(c[0], c[1], c[2] + 9));
        for (const e of u) E(e, { clip: null, t: [244, 238, 176], R: 0, sp: 3.4, d: 0.2, o: 0, phase: (X, Y) => Math.hypot(X - l[0][0], Y - l[0][1]) });
        const g = cur.g; g.globalCompositeOperation = 'destination-out'; F(ell(500, 376, 74)); F(ell(524, 440, 46)); for (const c of l) { const t = []; for (let i = 0; i < 70; i++) { const a = i / 70 * TAU, r = c[2] + 2.6 * Math.abs(Math.sin(a * 6)) * 1.5; t.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]); } F(t, '#000'); } g.globalCompositeOperation = 'source-over';
      }
      cur.g.globalCompositeOperation = 'source-over'; cutTo(box(0, 740, 700, 60)); slip(300, 722, 'Fig. 4.  Breakfast.', 118);
    });
  }
  function cutTo(s) { const g = cur.g; g.globalCompositeOperation = 'destination-out'; F(s, '#000'); g.globalCompositeOperation = 'source-over'; }

  /* ---------- poo, by the block ---------- */
  function cube(x, y, s, r, sd2, o) {           // x,y = middle of the base
    o = o || {}; seed = sd2; const d = s * 0.24, j = () => rr(-1.6, 1.6), q = s / 2;
    at(x, y, r, 1, () => {
      const f = blob([-q + 3, -s + 2 + j()], [0, -s + j()], [q - 3, -s + 2 + j()], [q + 1, -s / 2 + j()], [q - 3, -2], [0, j() * 0.5], [-q + 3, -2], [-q - 1, -s / 2 + j()]);
      E(blob([-q + 4, -s + 2, 1], [-q + d + 2, -s - d * 0.8], [d, -s - d * 0.9], [q + d - 2, -s - d * 0.8], [q - 2, -s + 3, 1]), { t: [206, 150, 92], R: 5, sp: 3, d: 0.12 });
      E(blob([q - 3, -s + 3, 1], [q + d - 2, -s - d * 0.75], [q + d, -s / 2], [q + d - 2, -d * 0.9], [q - 3, -1, 1]), { t: C.brown2, R: 5, sp: 2.8, d: 0.62, a: -0.6, cross: 0.55 });
      E(f, { t: o.t || C.brown, R: s * 0.2, sp: 3.1, d: 0.3, k: 0.9, bu: 0.9 });
      // the maker's coil
      const c = []; for (let i = 0; i < 30; i++) { const a = i * 0.46 + sd2, w = 2 + i * s * 0.0098; c.push([Math.cos(a) * w * 1.12, -s * 0.5 + Math.sin(a) * w * 0.92]); }
      L(c, 3, 'rgba(248,214,160,.85)'); L(c.map((p) => [p[0] + 1.2, p[1] + 1.8]), 1.9);
      for (let i = 0; i < 9; i++) { const X = rr(-q + 6, q - 6), Y = rr(-s + 6, -5); F(ell(X, Y, rr(0.8, 1.8)), 'rgb(' + INK + ')'); }
      if (o.lab) { E(box(-13, -14, 26, 13), { R: 0, d: 0, t: C.cream, o: 0.8, ox: 0, oy: 0 }); txt(o.lab, 0, -4, 11, { i: 1 }); }
    });
  }

  /* ---------- the hero ---------- */
  function hero(x, y, s) {
    piece(x - 90, y - 140, 200, 160, { b: 3.2, s: [5, 6, 4, 0.5] }, () => at(x, y, 0, s, () => {
      seed = 21; const hide = [214, 158, 116], hide2 = [232, 186, 144];
      // far limbs
      E(tube([[26, -46], [46, -44], [62, -52]], 13, 10, true), { t: hide, sp: 2.4, d: 0.5 }); E(ell(27, -5, 15, 7), { t: hide, sp: 2.4, d: 0.5 });
      E(ell(35, -99, 9, 10, 0.3), { t: hide, sp: 2.2, d: 0.5 });
      const body = blob([-44, -24], [-50, -50], [-34, -76], [-6, -86], [24, -80], [36, -50], [30, -16], [2, -5], [-28, -7]);
      E(body, { t: hide, sp: 2.5, d: 0.24, k: 0.85, a: 1.2 });
      // a striped bathing costume, because it was a very sudden flush
      const suit = blob([-37, -72, 1], [-46, -50], [-46, -26], [-30, -8], [2, -5], [30, -14], [38, -46], [38, -90, 1], [-20, -90, 1]);
      E(suit, { t: C.cream, sp: 2.6, d: 0.08, k: 0.6, o: 1.3, a: 1.2, clip: body });
      for (let i = 0; i < 4; i++) { const Y = -66 + i * 17; E(tube([[-56, Y + 5], [-20, Y + 9], [14, Y + 7], [44, Y - 2]], 8.5), { t: [208, 44, 38], sp: 2.4, d: 0.18, k: 0.8, clip: suit, o: 0.9, a: 1.2, ox: 1, oy: -1 }); }
      E(ell(-49, -22, 5, 4), { t: hide, sp: 2.2 });
      // near leg, folded in a proper squat
      E(ell(-13, -20, 19, 15, -0.5), { t: hide2, sp: 2.4, d: 0.22, a: 0.6 }); E(blob([-26, -8], [-10, -12], [8, -9], [13, -3], [4, 0], [-22, 0]), { t: hide2, sp: 2.4, d: 0.22 });
      for (const q of [2, 7, 11]) L([[q, -4], [q + 3, -2], [q + 4, 0]], 1.3); rivet(-15, -21, 3.6);
      // head
      const head = blob([2, -74], [6, -94], [26, -104], [48, -101], [64, -92], [74, -80], [75, -64], [64, -53], [40, -49], [14, -54]);
      E(ell(10, -98, 10, 12, -0.4), { t: hide2, sp: 2.3, d: 0.2 }); E(ell(11, -96, 5, 7, -0.4), { t: C.rose, sp: 2, d: 0.2, o: 0.8 });
      E(head, { t: hide2, sp: 2.7, d: 0.08, k: 0.7, a: 0.5, cross: 0.8, o: 1.8 });
      seed = 23; fur(blob([4, -74], [8, -92], [26, -101], [36, -90], [30, -60], [14, -56]), 60, 6, () => Math.PI + 0.35, 0.9);
      E(blob([63, -86], [70, -89], [79, -82], [81, -72], [74, -67], [65, -73]), { t: [88, 60, 62], sp: 2.2, d: 0.6, o: 1.4 }); F(ell(70, -83, 4, 2, 0.4), '#fff4e4'); F(ell(75, -73, 2.2, 1.6));
      L([[74, -67], [72, -61], [62, -57], [54, -60]], 2.4); E(blob([64, -60], [71, -61], [71, -53], [65, -53]), { t: [255, 250, 236], R: 0, d: 0, o: 1.1 }); E(ell(45, -63, 7, 5), { t: C.rose, R: 0, d: 0, o: 0, ta: 0.75 });
      // eye on the prize
      E(ell(46, -83, 10.5, 11), { t: [255, 252, 240], sp: 2.4, d: 0, k: 0.2, o: 1.8 }); F(ell(50, -84, 5.4, 6)); F(ell(51.8, -86.6, 1.9), '#fff');
      L([[33, -97], [42, -101], [57, -95]], 3.4);
      // near arm, stretched out for balance
      E(tube([[10, -46], [26, -36], [42, -40]], 14, 11, true), { t: hide2, sp: 2.4, d: 0.2 }); E(ell(46, -41, 8, 7), { t: hide2, sp: 2.2, d: 0.15 });
      for (const q of [-4, 0, 4]) L([[49, -41 + q], [53, -41 + q], [56, -40 + q * 1.3]], 1.4); rivet(11, -46, 3.6);
    }));
  }

  /* ---------- plumbing ---------- */
  function exitPipe() {
    piece(1370, 0, 230, 345, { s: [7, 8, 7, 0.45] }, () => {
      const el = tube([[1440, 252], [1455, 252], [1470, 252], [1499, 246], [1523, 230], [1539, 206], [1545, 177], [1545, 158], [1545, 130], [1545, 70], [1545, -10]], 104);
      E(el, { t: C.brass, sp: 3.6, d: 0.24, k: 1.1, bu: 0.45, o: 2, R: 52 });
      for (const y of [30, 150]) { E(blob([1486, y, 1], [1545, y + 9], [1604, y, 1], [1604, y + 20, 1], [1545, y + 29], [1486, y + 20, 1]), { t: C.brass2, sp: 3, d: 0.3, R: 9 }); for (let i = 0; i < 5; i++) rivet(1497 + i * 24, y + 13 + Math.sin((i + 0.4) / 5 * Math.PI) * 7, 4); }
      E(blob([1462, 184], [1484, 206], [1488, 252], [1484, 298], [1462, 320], [1440, 316], [1440, 188]), { t: C.brass2, sp: 3, d: 0.4, R: 14 });
      E(ell(1436, 252, 42, 76), { t: C.brass, sp: 3, d: 0.18, R: 12, o: 2 });
      E(ell(1434, 252, 30, 58), { t: [70, 48, 40], R: 0, sp: 4, d: 0.8, cross: 0.5, o: 2, phase: (X, Y) => Math.hypot((X - 1450) * 1.8, Y - 252), tone: (X) => clamp(0.98 - (X - 1405) * 0.004 - (X > 1446 ? (X - 1446) * 0.045 : 0), 0.25, 1) });
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.3; rivet(1435 + Math.cos(a) * 36, 252 + Math.sin(a) * 67, 3.8); }
      slip(1506, 262, 'Fig. 1', 46);
    });
  }
  function manicule(x, y, r, s, t) {
    at(x, y, r, s, () => {
      E(box(-62, -21, 30, 44), { t: t || C.red, R: 6, sp: 2.6, a: 1.57, d: 0.3 }); E(box(-36, -18, 9, 38), { t: C.cream, R: 3, sp: 2.4, d: 0.1 }); rivet(-49, 1, 3.4);
      E(blob([-28, -16], [-8, -20], [16, -19], [30, -14], [30, 10], [18, 20], [-10, 21], [-28, 16]), { t: C.skin, sp: 2.7, d: 0.16, a: 0.3 });
      E(tube([[10, -11], [36, -12], [64, -11]], 13, 10, true), { t: C.skin, sp: 2.5, d: 0.14, a: 1.4 }); L([[58, -15], [64, -15], [67, -11]], 1.2);
      E(tube([[18, 14], [30, 15], [34, 14]], 9, 9, true), { t: C.skin, sp: 2.5, d: 0.3 }); E(tube([[14, 6], [32, 8], [38, 6]], 10, 10, true), { t: C.skin, sp: 2.5, d: 0.25 }); E(tube([[12, -2], [32, 0], [39, -2]], 10, 10, true), { t: C.skin, sp: 2.5, d: 0.2 });
      E(tube([[-12, -14], [8, -22], [26, -19]], 12, 9, true), { t: C.skin, sp: 2.5, d: 0.14 });
    });
  }
  function ribbon(x, y, w, s, size) {
    const q = w / 2, h = size * 1.5;
    E(blob([-q - 26 + x, y - 4, 1], [-q + 14 + x, y + 4, 1], [-q + 14 + x, y + h + 3, 1], [-q - 26 + x, y + h - 6, 1], [-q - 14 + x, y + h / 2, 1]), { t: C.rose, R: 4, sp: 2.6, d: 0.5 });
    E(blob([q + 26 + x, y - 4, 1], [q - 14 + x, y + 4, 1], [q - 14 + x, y + h + 3, 1], [q + 26 + x, y + h - 6, 1], [q + 14 + x, y + h / 2, 1]), { t: C.rose, R: 4, sp: 2.6, d: 0.5 });
    E(box(x - q, y - 4, w, h), { t: C.cream, R: 0, d: 0, o: 1.5 }); for (let i = 0; i < 7; i++) for (const e of [-1, 1]) L([[x + e * (q - 2), y + i * h / 7], [x + e * (q - 8), y + i * h / 7], [x + e * (q - 15 + i % 2 * 5), y + i * h / 7]], 1);
    txt(s, x, y + h * 0.5 - 4 + size * 0.35, size, { b: 1, ls: 2 });
  }
  function gent(x, y, s) {
    piece(x - 160 * s | 0, y - 165 * s | 0, 300 * s | 0, 300 * s | 0, { s: [6, 8, 6, 0.45] }, () => at(x, y, 0, s, () => {
      seed = 9;
      wheel(4, -124, 34, C.red, 5); E(box(-4, -108, 16, 26), { t: C.brass, sp: 2.6 }); E(blob([-20, -92], [4, -98], [28, -92], [30, -82], [-22, -82]), { t: C.brass, sp: 2.6 });
      // collar
      E(blob([-36, 126, 1], [-20, 92], [20, 84], [66, 88], [92, 126, 1]), { t: C.slate, sp: 3, d: 0.5 });
      E(blob([8, 58], [6, 96], [18, 110], [60, 104], [62, 40]), { t: C.skin, sp: 3, d: 0.42 });
      E(blob([-14, 84, 1], [20, 100], [66, 78, 1], [70, 104, 1], [20, 124], [-10, 110, 1]), { t: C.cream, sp: 3, d: 0.1 });
      const face = blob([10, -90], [-30, -84], [-56, -60], [-62, -36], [-57, -22], [-70, -4], [-79, 8], [-72, 16], [-59, 17], [-62, 30], [-60, 42], [-60, 56], [-56, 72], [-38, 84], [-12, 80], [14, 64], [50, 50], [68, 10], [66, -40], [44, -78]);
      E(face, { t: C.skin, sp: 3.1, d: 0.17, k: 0.85, a: 0.25, R: 50, o: 2 });
      E(blob([12, -88], [44, -78], [68, -42], [72, 6], [60, 46], [40, 58], [34, 30], [28, 6], [6, 2], [2, -20], [14, -44], [2, -70]), { t: [150, 104, 70], sp: 3, d: 0.36, a: 1.2, bu: 1 });
      for (let i = 0; i < 9; i++) L([[14 + i * 3, -80 + i * 4], [34 + i * 3, -44 + i * 6], [36 + i * 3, 4 + i * 5]], 1.5);
      E(blob([4, 0], [26, 4], [30, 30], [12, 58], [-12, 62], [-14, 40], [0, 26]), { t: [150, 104, 70], sp: 2.8, d: 0.4, a: 1.1 });
      E(blob([12, -20], [28, -26], [36, -10], [28, 8], [18, 14], [12, 2]), { t: C.skin, sp: 2.6, d: 0.2 }); L([[17, -12], [26, -17], [28, -6], [21, 2]], 2);
      // eye, half shut with disappointment
      E(blob([-54, -24, 1], [-44, -34], [-30, -30], [-22, -22, 1], [-36, -16]), { t: [255, 250, 238], R: 3, d: 0.05, sp: 2.4 }); F(ell(-44, -24, 4.6, 5.4)); E(blob([-57, -26, 1], [-44, -40], [-28, -36], [-19, -23, 1], [-36, -27]), { t: C.skin, sp: 2.4, d: 0.36 });
      L([[-60, -46], [-46, -55], [-26, -52], [-14, -44]], 6, 'rgb(90,56,40)'); L([[-48, -10], [-36, -8], [-24, -14]], 1.6); L([[-52, -6], [-38, -2], [-26, -8]], 1.2); L([[-60, 10], [-54, 6], [-50, 12]], 2);
      for (let i = 0; i < 4; i++) L([[-50 + i, -64 - i * 6], [-30, -68 - i * 6], [-8, -64 - i * 5]], 1.1);
      E(ell(-34, 16, 13, 9), { t: C.rose, R: 0, d: 0.1, o: 0, ta: 0.7, a: 0.6 });
      // brass spout
      E(tube([[-54, 34], [-84, 34], [-104, 40], [-108, 66]], 19, 22), { t: C.brass, sp: 2.7, d: 0.24 }); E(blob([-122, 62], [-96, 62], [-94, 74], [-124, 74]), { t: C.brass2, sp: 2.4 }); E(box(-86, 14, 8, 14), { t: C.brass }); E(tube([[-98, 12], [-82, 9], [-66, 12]], 9, 9, true), { t: C.red, sp: 2.4 });
      L([[-60, 48], [-50, 53], [-40, 50]], 2); L([[-58, 60], [-48, 63], [-42, 60]], 1.6);
      // moustache over the lot
      E(blob([-64, 20], [-50, 14], [-30, 24], [-10, 34], [8, 26], [16, 12], [22, 22], [10, 42], [-14, 50], [-42, 44], [-62, 34], [-76, 38], [-86, 30], [-88, 18], [-78, 26], [-70, 24]), { t: [122, 72, 44], sp: 2.6, d: 0.35, a: 0.4, bu: 1, o: 1.8 });
      for (let i = 0; i < 6; i++) L([[-58, 20 + i * 3], [-30, 28 + i * 3], [0, 34 + i * 1.4]], 1.2);
      slip(24, 116, 'Fig. 7', 46);
    }));
  }
  function hand() {                             // the Management
    piece(640, 0, 400, 400, { s: [10, 13, 9, 0.42], b: 3 }, () => at(782, 158, -0.86, 1, () => {
      seed = 14;
      E(box(-9, -96, 18, 306), { t: C.wood, sp: 3, a: 1.5, d: 0.26 }); E(ell(0, -98, 13, 11), { t: C.wood, sp: 2.8 });
      // the rubber end
      E(blob([-12, 196, 1], [12, 196, 1], [22, 214], [44, 230], [52, 256], [54, 264, 1], [-54, 264, 1], [-52, 256], [-44, 230], [-22, 214]), { t: [204, 74, 54], sp: 3.2, d: 0.28, k: 1.05, o: 2 });
      E(blob([-60, 258], [0, 252], [60, 258], [62, 270], [0, 278], [-62, 270]), { t: [178, 56, 44], sp: 2.8, d: 0.4, R: 8, o: 2 }); E([ell(0, 204, 17, 7)], { t: [178, 56, 44], sp: 2.4 });
      // sleeve and cuff, along the arm
      at(52, -28, 0.76, 1, () => { E(blob([-58, -260, 1], [74, -260, 1], [60, -52, 1], [-44, -48, 1]), { t: [92, 100, 122], sp: 3.4, d: 0.42, a: 0.1, bu: 0.8, o: 2 }); E(blob([-40, -56, 1], [54, -60, 1], [50, -18, 1], [4, -12], [-36, -14, 1]), { t: C.cream, sp: 3.2, d: 0.1, o: 2 }); rivet(30, -38, 6); });
      E(blob([-14, -56], [20, -66], [54, -60], [82, -34], [76, 0], [58, 34], [30, 56], [0, 56]), { t: C.skin, sp: 3.3, d: 0.24, k: 0.9, a: -0.5, o: 2 });
      for (const q of [[42, 26], [17, 28], [-9, 29], [-35, 27]]) { E(tube([[42, q[0] - 6], [8, q[0]], [-22, q[0] + 3]], q[1], q[1] - 3, true), { t: C.skin, sp: 3, d: 0.18, a: 1.3, o: 2 }); E(ell(-28, q[0] + 2, 6, 7.5), { t: [255, 226, 206], sp: 2.4, d: 0.1, o: 1.3 }); for (const e of [8, 13]) L([[e, q[0] - 8], [e + 3, q[0]], [e, q[0] + 8]], 1.4); }
      E(tube([[56, -46], [24, -66], [-16, -60]], 32, 24, true), { t: C.skin, sp: 3, d: 0.16, a: 0.9, o: 2 }); E(ell(-22, -61, 9, 8), { t: [255, 226, 206], sp: 2.4, d: 0.08, o: 1.3 }); L([[8, -72], [12, -64], [10, -56]], 1.5); L([[15, -73], [19, -65], [17, -57]], 1.3);
    }));
  }

  /* ---------- inhabitants ---------- */
  function fly(x, y, s, r) {
    piece(x - 26, y - 26, 52, 52, { b: 1.6, s: [3, 4, 3, 0.35] }, () => at(x, y, r, s, () => {
      E(ell(-7, -9, 11, 5, 0.7), { t: [206, 226, 228], sp: 2.4, d: 0.1, o: 1.1 }); E(ell(6, -10, 11, 5, -0.8), { t: [206, 226, 228], sp: 2.4, d: 0.1, o: 1.1 });
      E(ell(0, 0, 10, 6.5), { t: [96, 120, 110], sp: 2.2, a: 1.57, d: 0.6 }); E(ell(10, -1, 5), { t: C.red, sp: 2, d: 0.3 }); for (const q of [-5, 0, 5]) L([[q, 5], [q + 1, 9], [q - 2, 12]], 1.2);
    }));
  }
  function frog(x, y, s) {
    piece(x - 60, y - 80, 130, 92, {}, () => at(x, y, 0, s, () => {
      const t = [146, 178, 84];
      E(tube([[16, -22], [24, -10], [20, -2]], 9, 7), { t, sp: 2.5, d: 0.4 });
      E(blob([-34, -4], [-36, -20], [-16, -38], [6, -50], [28, -50], [40, -40], [37, -31], [26, -24], [18, -6], [-6, 0]), { t, sp: 2.7, d: 0.22, a: 0.6, o: 1.7 });
      E(blob([18, -29], [37, -32], [27, -16], [14, -4], [6, -8]), { t: C.cream, sp: 2.5, d: 0.15, o: 0.9 });
      L([[40, -39], [26, -34], [12, -38]], 2); E(ell(16, -53, 8.5), { t: C.gold, sp: 2.4, d: 0.05 }); F(ell(18, -53, 5.5, 2.6)); for (let i = 0; i < 9; i++) E(ell(rr(-28, 4), rr(-34, -18), rr(1.5, 3)), { t: [92, 122, 56], R: 0, d: 0.4, o: 0.7, sp: 2 });
      E(ell(-15, -13, 20, 11, -0.35), { t, sp: 2.5, d: 0.26 }); E(tube([[-30, -5], [-10, -3], [4, -2]], 7, 5, true), { t, sp: 2.4, d: 0.26 }); rivet(-3, -17, 3.6);
      E(tube([[12, -22], [6, -12], [14, -2]], 9, 6), { t, sp: 2.4, d: 0.2 }); for (const q of [0, 5, 10]) L([[12, -2], [17, -1], [16 + q, 0]], 1.8); rivet(12, -21, 3.2);
    }));
  }
  function beetle(x, y) {
    piece(x - 90, y - 84, 180, 92, {}, () => at(x, y, 0, 1, () => {
      const b = ell(-36, -31, 31); E(b, { t: C.brown, sp: 2.8, d: 0.26, a: 0.5 }); for (let i = 0; i < 5; i++) L([[-60 + i * 9, -34 + i * 3], [-47 + i * 7, -44 + i * 5], [-32 + i * 7, -40 + i * 6]], 1.4); fur(b, 40, 5, () => 0.6, 1.3);
      const t = [88, 120, 148];
      E(tube([[34, -26], [46, -16], [48, 0]], 6, 4), { t, sp: 2.2, d: 0.6, o: 1.2 }); E(tube([[14, -34], [2, -50], [-14, -56]], 6, 4), { t, sp: 2.2, d: 0.6, o: 1.2 });
      at(26, -27, 0.34, 1, () => { E(ell(-4, 0, 27, 17), { t, sp: 2.5, d: 0.3, a: 1.3, o: 1.7 }); L([[-31, -2], [-8, -5], [14, -3]], 2); for (const q of [-10, 6]) L([[-26, q * 0.6], [-6, q], [12, q * 0.8]], 1); E(ell(22, 1, 11, 13), { t: C.plum, sp: 2.3, d: 0.3 }); E(blob([30, -9], [41, -11], [39, -3], [44, 3], [38, 9], [29, 9]), { t, sp: 2.2, d: 0.35 }); L([[38, -8], [48, -14], [54, -10]], 1.6); F(ell(33, -4, 3), '#fff4dd'); F(ell(33.8, -4, 1.4)); });
      for (const q of [[[8, -24], [-2, -34], [-10, -30]], [[16, -20], [6, -8], [-4, -12]], [[32, -16], [30, -7], [36, 0]]]) { E(tube(q, 6, 4), { t, sp: 2.2, d: 0.35, o: 1.3 }); rivet(q[0][0], q[0][1], 2.6); }
    }));
  }
  function snail(x, y, s) {
    piece(x - 60, y - 70, 120, 80, {}, () => at(x, y, 0, s, () => {
      E(blob([-46, 0], [-20, -10], [16, -12], [28, -26], [40, -34], [50, -28], [46, -14], [34, 0]), { t: [232, 208, 150], sp: 2.4, d: 0.2 });
      for (const q of [[[42, -32], [44, -44], [42, -52]], [[47, -30], [54, -40], [56, -48]]]) { L(q, 3); F(ell(q[2][0], q[2][1], 3.4)); }
      E(ell(-6, -29, 27, 25), { t: C.rose, sp: 2.6, d: 0.2, a: 0.8 }); const c = []; for (let i = 0; i < 34; i++) { const a = i * 0.5 + 0.6, r = 1 + i * 0.7; c.push([-6 + Math.cos(a) * r, -29 + Math.sin(a) * r * 0.93]); } L(c, 3.4);
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; L([[-6 + Math.cos(a) * 18, -29 + Math.sin(a) * 17], [-6 + Math.cos(a + 0.1) * 21, -29 + Math.sin(a + 0.1) * 20], [-6 + Math.cos(a) * 24, -29 + Math.sin(a) * 23]], 1.1); } L([[42, -20], [46, -18], [49, -21]], 1.4);
    }));
  }
  function fish(x, y, r, s) {
    piece(x - 70, y - 70, 150, 150, {}, () => at(x, y, r, s, () => {
      for (const q of [[-14, 10, -26, 28, -20, 46], [2, 10, 4, 32, -8, 46]]) { E(tube([[q[0], q[1]], [q[2], q[3]], [q[4], q[5]]], 11, 8, true), { t: C.slate, sp: 2.3, d: 0.3, a: 1 }); E(blob([q[4] - 6, q[5] - 3], [q[4] + 4, q[5] - 4], [q[4] + 15, q[5] + 4], [q[4] + 14, q[5] + 9], [q[4] - 6, q[5] + 8]), { t: [90, 60, 50], sp: 2.2, d: 0.5 }); rivet(q[2], q[3], 2.6); }
      E(blob([-22, 0], [-40, -16], [-56, -24], [-50, -4], [-58, 18], [-40, 12]), { t: [248, 178, 84], sp: 2.4, d: 0.2 }); for (const q of [-12, -4, 6]) L([[-26, 0], [-38, q * 0.7], [-50, q * 1.4]], 1);
      E(blob([-14, -14], [-4, -30], [12, -26], [16, -14]), { t: [248, 178, 84], sp: 2.4, a: 1.3, d: 0.2 });
      E(blob([-28, 0], [-8, -17], [18, -16], [36, -2], [20, 14], [-6, 15]), { t: C.orange, sp: 2.5, d: 0.2, a: 1.4 });
      for (let i = 0; i < 4; i++) for (let j = -1; j < 2; j++) { const X = -14 + i * 9, Y = j * 8 + 0; L([[X, Y - 4], [X - 4, Y], [X, Y + 4]], 1.2); }
      E(blob([2, 6], [-8, 18], [-14, 24], [4, 20], [10, 10]), { t: [248, 178, 84], sp: 2.2, d: 0.2 }); rivet(5, 7, 3); L([[20, -13], [15, 0], [20, 12]], 1.7); E(ell(26, -4, 5), { t: [255, 252, 240], d: 0, sp: 2.2, k: 0 }); F(ell(27, -4, 2.6)); L([[36, 0], [32, 4], [30, 6]], 1.5);
    }));
  }
  function bat(x, y, s, r, len) {
    out.save(); out.strokeStyle = 'rgba(50,34,28,.8)'; out.lineWidth = 1.1; for (const q of [-30, 30]) { out.beginPath(); out.moveTo(x + q * 0.4, y - len); out.lineTo(x + q * s, y - 8 * s); out.stroke(); } out.restore();
    piece(x - 80, y - 60, 160, 120, {}, () => at(x, y, r, s, () => {
      const t = [170, 132, 136];
      for (const q of [-1, 1]) at(0, 0, q * 0.12, 1, () => {
        E(blob([6, -8, 1], [24, -24], [40, -26, 1], [56, -14], [68, 8, 1], [56, 4], [48, 16, 1], [38, 8], [28, 20, 1], [20, 10], [7, 12, 1]), { t, sp: 2.6, d: 0.3, a: 0.9 });
        for (const e of [[68, 8], [48, 16], [28, 20]]) L([[40, -26], [(40 + e[0]) / 2 + 3, -8], e], 2); rivet(40, -24, 3);
      }, q);
      E(ell(0, 2, 11, 17), { t: [128, 92, 88], sp: 2.4, d: 0.4 }); for (const q of [-1, 1]) E(blob([q * 2, -20, 1], [q * 11, -34, 1], [q * 12, -18, 1]), { t: C.rose, sp: 2.2, d: 0.3 });
      E(ell(0, -16, 11, 9.5), { t: [150, 110, 100], sp: 2.3, d: 0.24 }); for (const q of [-1, 1]) { F(ell(q * 4.4, -18, 3.4), '#fff8e6'); F(ell(q * 4.4 + 1, -18, 1.7)); } F([[-4, -11], [-1, -11], [-2.5, -7]], '#fff'); F([[1, -11], [4, -11], [2.5, -7]], '#fff'); L([[-5, -11], [0, -10], [5, -11]], 1.4); rivet(-9, -4, 3); rivet(9, -4, 3);
    }));
  }
  function vine(x, y) {
    piece(x - 90, y - 360, 135, 368, {}, () => {
      seed = 31; cube(x - 8, y, 36, 0.05, 3, { t: [176, 142, 104] });
      const p = [[x - 6, y - 40], [x + 14, y - 90], [x - 14, y - 145], [x + 14, y - 205], [x - 10, y - 265], [x + 8, y - 325], [x + 2, y - 352]];
      E(tube(p, 9, 4), { t: C.leaf, sp: 2.4, d: 0.3 });
      const s = smooth(p, true, 6); let k = 0;
      for (let i = 4; i < s.length - 2; i += 4) { const q = k++ % 2 ? 1 : -1, c = s[i], a = q * rr(1.0, 1.4); at(c[0], c[1], a, rr(0.85, 1.15), () => { E(blob([0, 0, 1], [-10, -12], [-8, -26], [0, -36, 1], [9, -24], [10, -11]), { t: k % 3 ? C.sage : C.leaf, sp: 2.5, d: 0.2, a: a + 0.6 }); L([[0, -2], [1, -16], [0, -32]], 1.6); }); }
      at(x - 40, y - 262, 0, 1, () => { L([[32, 8], [18, 4], [4, 0]], 3, 'rgb(90,120,60)'); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; E(ell(Math.cos(a) * 11, Math.sin(a) * 11, 10, 7, a), { t: [240, 150, 150], sp: 2.3, d: 0.15 }); } E(ell(0, 0, 6.5), { t: C.gold, sp: 2.2 }); });
    });
  }
  function cherub(x, y, s) {                    // provides the draught
    piece(x - 160 * s | 0, y - 110 * s | 0, 290 * s | 0, 230 * s | 0, { s: [6, 8, 6, 0.38] }, () => at(x, y, -0.05, s, () => {
      seed = 40;
      const fan = (cx, cy, a0, a1, n, len, t, w) => { for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / (n - 1), l = len * (0.78 + 0.3 * Math.sin(i / (n - 1) * 2.6)); E(tube([[cx, cy], [cx + Math.cos(a - 0.12) * l * 0.55, cy + Math.sin(a - 0.12) * l * 0.55], [cx + Math.cos(a) * l, cy + Math.sin(a) * l]], w * 0.5, w, true), { t, sp: 2.7, d: 0.16, a: a + 0.5, o: 1.4 }); L([[cx + Math.cos(a) * l * 0.5, cy + Math.sin(a) * l * 0.5], [cx + Math.cos(a) * l * 0.75, cy + Math.sin(a) * l * 0.75], [cx + Math.cos(a) * l * 0.96, cy + Math.sin(a) * l * 0.96]], 1.2); } };
      fan(-24, 34, 2.35, 3.75, 9, 104, [206, 218, 218], 22); fan(-22, 36, 2.3, 3.6, 7, 68, C.cream, 20); fan(2, 44, 1.25, 0.35, 6, 62, [206, 218, 218], 19); fan(0, 42, 1.4, 0.6, 5, 40, C.cream, 17);
      const face = blob([-46, -4], [-40, -36], [-12, -53], [18, -48], [34, -32], [37, -18], [34, -10], [46, -1], [43, 7], [36, 10], [45, 17], [47, 23], [42, 26], [46, 31], [41, 37], [36, 42], [28, 52], [4, 56], [-26, 47], [-43, 24]);
      E(face, { t: C.skin, sp: 3, d: 0.04, k: 0.75, R: 44, a: 0.3, o: 1.9 });
      E(ell(14, 20, 21, 18), { clip: face, t: [246, 190, 172], sp: 2.7, d: 0, a: 0.5, k: 0.5, o: 0, ta: 0.8 }); L([[30, 6], [37, 20], [28, 36], [10, 41], [-6, 32]], 1.8);
      E(ell(45, 23, 4.2, 5), { t: [240, 180, 160], sp: 2.2, d: 0.1, o: 1.2 }); F(ell(46.6, 23, 1.5, 2.4)); L([[36, 1], [39, 6], [43, 5]], 1.6);
      E(blob([12, -14, 1], [20, -23], [32, -17, 1], [22, -9]), { t: [255, 252, 240], R: 0, d: 0 }); F(ell(26, -16, 4, 4.8)); L([[9, -12], [20, -24], [34, -17]], 2.8); L([[8, -31], [20, -37], [32, -31]], 2.6);
      const cs = []; for (let i = 0; i < 34; i++) { const a = -Math.PI * 1.36 + (i % 12) / 11 * Math.PI * 1.02, q = 55 - (i / 12 | 0) * 13 + rr(-3, 3); cs.push([-8 + Math.cos(a) * q, -4 + Math.sin(a) * q, rr(9, 12.5)]); }
      for (const c of cs.reverse()) { const a = rr(0, 6), k = []; E(ell(c[0], c[1], c[2], c[2] * 0.9), { t: [250, 222, 146], sp: 2.7, d: 0.08, k: 0.7, a, o: 1.2 }); for (let i = 0; i < 9; i++) k.push([c[0] + Math.cos(a + i * 0.8) * (1 + i * 0.8), c[1] + Math.sin(a + i * 0.8) * (1 + i * 0.8)]); L(k, 1.2, 'rgb(120,80,40)'); }
    }));
    out.save(); out.strokeStyle = 'rgba(40,40,60,.9)'; out.lineCap = 'round'; for (let i = 0; i < 8; i++) { const a = -0.24 + i * 0.075; out.lineWidth = i % 2 ? 1 : 1.8; out.beginPath(); out.moveTo(x + 72 * s, y + 30 * s + i * 1.4); out.quadraticCurveTo(x + 105 * s, y + 30 * s + a * 60, x + (140 + (i % 3) * 16) * s, y + 34 * s + a * 130); out.stroke(); } out.restore();
  }

  function wc(x, y, s) {                        // the destination, seen as in a vision
    piece(x - 110 * s | 0, y - 90 * s | 0, 220 * s | 0, 170 * s | 0, { s: [6, 8, 6, 0.38] }, () => at(x, y, 0.08, s, () => {
      for (const e of [-1, 1]) at(e * 14 - 4, -8, 0, 1, () => { for (const q of [0, 1]) for (let i = 0; i < 6; i++) { const a = -1.25 + i * 0.25 + q * 0.1, r = (q ? 58 : 88) - i * 4; E(tube([[0, 0], [Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.62], [Math.cos(a) * r, Math.sin(a) * r * 0.8]], 8, 18, true), { t: q ? C.cream : [214, 224, 222], sp: 2.7, d: 0.16, a: e * a + 0.6, o: 1.3 }); } }, e);
      E(box(-9, -52, 9, 56), { t: C.brass, sp: 2.4 }); E(box(-34, -78, 60, 28), { t: C.wood, sp: 2.7, d: 0.24, R: 6 }); E(box(-38, -82, 68, 7), { t: C.brass, sp: 2.4, R: 3 }); E(box(-25, -74, 42, 20), { t: C.cream, R: 0, d: 0, o: 1 }); txt('W.C.', -4, -58, 17, { b: 1 });
      L([[24, -52], [25, -34], [24, -20]], 1.4, null, true); E(blob([21, -20], [27, -20], [29, -8], [19, -8]), { t: C.red, sp: 2.2 });
      E(blob([-20, 34, 1], [-12, 26], [14, 26], [20, 46], [28, 58, 1], [-28, 58, 1], [-20, 46]), { t: C.cream, sp: 2.7, d: 0.24 });
      E(blob([-34, 2, 1], [38, 2, 1], [35, 18], [20, 32], [-6, 35], [-28, 24]), { t: [250, 244, 230], sp: 2.7, d: 0.16 }); L([[-20, 14], [-8, 20], [0, 14], [8, 20], [20, 13]], 2.4, 'rgb(70,120,150)'); E(ell(2, 1, 39, 7), { t: C.wood, sp: 2.4, d: 0.2 }); E(ell(3, 1, 25, 3.6), { t: INK, R: 0, d: 0.9 });
      E(ell(2, 48, 3), { t: C.blue, o: 1 });
    }));
  }

  /* ---------- water, worked by a man with a crank ---------- */
  function waves(x0, x1, y, per, off, t, bot) {
    const p = [[x0, bot], [x0, y]]; for (let x = x0 - off; x < x1; x += per) { const q = per / 60; for (const v of [[0, 8], [14, 6], [26, -2], [34, -13], [44, -19], [54, -15], [57, -7], [51, -9], [47, -4], [50, 4]]) if (x + v[0] * q >= x0 && x + v[0] * q <= x1) p.push([x + v[0] * q, y + v[1]]); } p.push([x1, y], [x1, bot]);
    piece(x0 - 4, y - 28, x1 - x0 + 8, bot - y + 32, { s: [3, 6, 5, 0.4] }, () => {
      E(p, { t, R: 12, sp: 4, d: 0.24, k: 0.6, o: 1.8, phase: (X, Y, h) => Y + 5 * Math.sin((X + off) / per * TAU) - h * 0.4, tone: (X, Y, D) => D + (Y - y) * 0.004 });
      for (let x = x0 - off; x < x1; x += per) for (let i = 0; i < 3; i++) if (x + 8 > x0 && x + per < x1) L([[x + 12 + i * 5, y + 12 + i * 5], [x + 28 + i * 4, y + 4 + i * 6], [x + 42 + i * 2, y - 9 + i * 7]], 1.8, i ? null : '#fbf6e4');
    });
  }

  /* ---------- curtains, stage, HUD ---------- */
  function sideCurtain(l) {
    const X = l ? 0 : W, d = l ? 0.9 : -0.62;
    piece(l ? 0 : W - 80, 0, 80, 900, { s: [d * 7, 6, 9, 0.5] }, () => E(blob([X - d * 30, -20, 1], [X + d * 66, -20, 1], [X + d * 60, 200], [X + d * 36, 420], [X + d * 20, 500], [X + d * 34, 620], [X + d * 44, 800], [X + d * 46, 910, 1], [X - d * 30, 910, 1]), {
      t: C.red, R: 10, sp: 3.6, o: 2, phase: (x, y) => y + 6 * Math.sin(x * 0.42), tone: (x, y, D) => D * 0.6 + 0.2 + 0.4 * Math.sin((x - X) * (0.42 + Math.exp(-Math.pow((y - 500) / 130, 2)) * 0.5))
    }));
    piece(l ? 0 : W - 60, 480, 60, 60, {}, () => { E(tube([[X - d * 10, 510], [X + d * 12, 500], [X + d * 30, 488]], 12), { t: C.gold, sp: 2.6 }); E(blob([X + d * 24, 494], [X + d * 34, 504], [X + d * 38, 530], [X + d * 18, 530]), { t: C.gold, sp: 2.4, a: 1.5 }); });
  }
  function pelmet() {
    const n = 8, w = W / n;
    for (let i = 0; i < n; i++) {
      const x = i * w, s = blob([x - 6, -10, 1], [x + w + 6, -10, 1], [x + w + 4, 16, 1], [x + w * 0.8, 44], [x + w / 2, 57], [x + w * 0.2, 44], [x - 4, 16, 1]);
      piece(Math.max(0, x - 10), 0, w + 20, 84, { s: [3, 7, 7, 0.45] }, () => {
        for (let k = 1; k < 24; k++) { const t = k / 24, X = x + w * t, Y = 16 + 41 * Math.pow(Math.sin(Math.PI * t), 0.8); L([[X, Y - 2], [X + 1, Y + 6], [X, Y + 11]], 4.2, 'rgb(226,176,70)', true); L([[X + 2, Y - 2], [X + 3, Y + 6], [X + 2, Y + 11]], 1); }
        E(s, { t: C.red, R: 10, sp: 3.4, o: 1.8, phase: (X, Y) => X * 0.7 + 14 * Math.sin((Y + X) * 0.03), tone: (X, Y, D) => { const v = (Y + 26) / (0.25 + Math.pow(Math.sin(Math.PI * clamp((X - x) / w, 0.02, 0.98)), 0.8)); return D * 0.5 + 0.22 + 0.36 * Math.sin(v * 0.42); } });
      });
    }
    for (let i = 1; i < n; i++) around(i * w, 14, 40, {}, () => { E(blob([-7, 4], [7, 4], [11, 32], [-11, 32]), { t: C.gold, sp: 2.4, a: 1.57, d: 0.3 }); E(ell(0, 0, 13), { t: C.gold, sp: 2.4, d: 0.2 }); E(ell(0, 0, 5), { t: C.red, sp: 2.2 }); });
  }
  function heart(x, y, s, t) {                 // the anatomical sort
    at(x, y, 0.12, s, () => {
      E(tube([[-3, -12], [-6, -24], [4, -31], [14, -26]], 8, 7), { t: C.rose, sp: 2.2, d: 0.2 }); E(tube([[6, -12], [8, -22], [4, -28]], 6, 5), { t: C.blue, sp: 2.2, d: 0.2 }); E(tube([[-10, -10], [-14, -20]], 6, 6), { t: C.blue, sp: 2.2 });
      E(blob([-18, -6], [-10, -16], [2, -13], [13, -14], [20, -2], [14, 14], [2, 24], [-12, 12]), { t, sp: 2.4, d: 0.18, a: 0.7, o: 1.7 }); L([[4, -12], [0, 2], [4, 18]], 1.8); L([[1, 0], [-6, 4], [-10, 2]], 1.2); L([[2, 6], [9, 8], [12, 5]], 1.2);
    });
  }
  function hud() {
    out.save(); out.strokeStyle = 'rgb(90,60,40)'; out.lineWidth = 2; for (const x of [120, 460]) { out.beginPath(); out.moveTo(x, 20); out.lineTo(x, 92); out.stroke(); } out.restore();
    piece(66, 68, 450, 130, { s: [6, 8, 7, 0.45] }, () => {
      E(blob([84, 80, 1], [290, 80, 1], [498, 80, 1], [508, 92, 1], [504, 130, 1], [508, 172, 1], [498, 184, 1], [290, 184, 1], [84, 184, 1], [74, 172, 1], [78, 130, 1], [74, 92, 1]), { t: C.cream, R: 0, d: 0, o: 2.2 });
      const g = cur.g; g.setTransform(1, 0, 0, 1, -cur.x, -cur.y); g.strokeStyle = 'rgb(' + INK + ')'; g.lineWidth = 0.9; g.strokeRect(84, 86, 412, 92); rivet(120, 90, 4); rivet(460, 90, 4);
      heart(112, 134, 0.92, [214, 62, 54]); heart(154, 134, 0.92, [214, 62, 54]); heart(196, 134, 0.92, [214, 62, 54]); txt('VITALS', 154, 172, 12, { ls: 3 });
      txt('GUT', 361, 172, 12, { ls: 5 });
      // eight portholes along a length of bowel
      E(tube([[230, 118], [244, 126], [300, 126], [360, 126], [420, 126], [474, 126], [486, 136], [484, 152]], (t) => 33 + 2.4 * Math.sin(t * 58), 0), { t: C.rose, sp: 2.7, d: 0.26, a: 1.57, R: 16 });
      for (let i = 0; i < 8; i++) {
        const x = 256 + i * 30.5, y = 126, full = i > 2; E(ell(x, y, 11.6), { t: full ? [250, 232, 190] : [160, 100, 92], R: 0, sp: 2.6, d: full ? 0.06 : 0.62, o: 1.7 });
        if (i === 4 || i === 5) at(x, y, 0.5, 1, () => { E(blob([0, 8, 1], [-7, 0], [0, -9, 1], [7, 0]), { t: C.leaf, sp: 2.2, d: 0.2, o: 1.1 }); L([[0, 7], [1, 0], [0, -7]], 1.1); });
        else if (full) E(blob([x - 6, y - 6], [x + 6, y - 6], [x + 7, y], [x + 6, y + 6], [x - 6, y + 6], [x - 7, y]), { t: C.brown, sp: 2.2, d: 0.3, o: 1.2 });
      }
    });
  }
  function agedPaper() {
    const im = out.getImageData(0, 0, W, H), d = im.data; seed = 99; const sp = []; for (let i = 0; i < 70; i++) sp.push([R() * W, R() * H, rr(2, 9), rr(0.04, 0.16)]);
    const fx = new Float32Array(W * H); for (const s of sp) for (let y = Math.max(0, s[1] - s[2] | 0); y < Math.min(H, s[1] + s[2]); y++) for (let x = Math.max(0, s[0] - s[2] | 0); x < Math.min(W, s[0] + s[2]); x++) { const r = Math.hypot(x - s[0], y - s[1]) / s[2]; if (r < 1) fx[y * W + x] += s[3] * (1 - r * r); }
    for (let y = 0, i = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4, k++) {
      const e = Math.max(Math.abs(x - 800) / 800, Math.abs(y - 450) / 450), v = 1 - Math.pow(e, 7) * 0.16, g = (R() - 0.5) * 11 + (noise(x * 5, y * 3) - 0.5) * 14, st = fx[k] + (noise(x >> 2, y >> 2) - 0.45) * 0.1;
      const lu = (d[i] * 0.4 + d[i + 1] * 0.45 + d[i + 2] * 0.15) * 0.14; d[i] = d[i] * 0.86 + lu * 1.03; d[i + 1] = d[i + 1] * 0.86 + lu; d[i + 2] = d[i + 2] * 0.86 + lu * 0.9;
      d[i] = (d[i] * v + g) * (1 - st * 0.25); d[i + 1] = (d[i + 1] * v + g) * (1 - st * 0.5); d[i + 2] = (d[i + 2] * v + g) * (0.985 - st * 0.95);
    }
    out.putImageData(im, 0, 0);
  }

  function draw(canvas) {
    canvas.width = W; canvas.height = H; out = canvas.getContext('2d', { willReadFrequently: true });
    sc = mk(W, H, true); sd = mk(W, H, true); NT.fill(0); makeNoise(); M = [1, 0, 0, 1, 0, 0]; cur = null;

    sky();
    cloud(660, 320, 0.95, 4); cloud(1330, 190, 0.8, 8); cloud(330, 290, 0.9, 12);
    glory(1118, 322);

    // back flat with the culvert
    piece(520, 330, 540, 480, { s: [6, 6, 8, 0.4] }, () => {
      const p = [[540, 800], [540, 440], [563, 440], [563, 420], [609, 420], [609, 400], [655, 400], [655, 380], [701, 380], [701, 360], [839, 360], [839, 380], [885, 380], [885, 420], [931, 420], [931, 440], [977, 440], [977, 500], [1023, 500], [1023, 560], [1040, 560], [1040, 800]];
      bricks(p, { d: 0.12, ia: 0.72, ta: 0.72 });
      const cx = 770, cy = 556;
      for (let i = 0; i < 22; i++) { const a0 = i / 22 * TAU, a1 = (i + 1) / 22 * TAU, q = []; for (let k = 0; k <= 4; k++) { const a = a0 + (a1 - a0) * k / 4; q.push([cx + Math.cos(a) * 142, cy + Math.sin(a) * 142]); } for (let k = 4; k >= 0; k--) { const a = a0 + (a1 - a0) * k / 4; q.push([cx + Math.cos(a) * 112, cy + Math.sin(a) * 112]); } E(q, { t: i % 2 ? C.stone : C.cream, R: 6, sp: 3.2, d: 0.2, a: a0, o: 1.6 }); }
      E(ell(cx, cy, 114), { t: C.brass, R: 9, sp: 2.8, d: 0.28, o: 2 });
      E(ell(cx, cy, 98), { t: [84, 74, 84], R: 0, sp: 4.4, o: 2.2, cross: 0.7, phase: (X, Y) => Math.hypot(X - cx - 8, Y - cy + 6), tone: (X, Y) => clamp(0.97 - Math.pow(Math.hypot(X - cx, Y - cy) / 98, 3) * 0.42, 0, 1) });
      for (let i = 0; i < 12; i++) rivet(cx + Math.cos(i / 12 * TAU + 0.2) * 106, cy + Math.sin(i / 12 * TAU + 0.2) * 106, 4.4);
    });
    piece(690, 500, 170, 100, { b: 2, s: [3, 5, 6, 0.6] }, () => { eye(735, 556, 58, [8, -4], [96, 150, 160], true); eye(808, 556, 58, [8, -4], [96, 150, 160], true); });

    // right-hand flat, pipes and the gentleman
    piece(1206, 340, 394, 420, { s: [4, 6, 8, 0.35] }, () => bricks([[1230, 750], [1230, 560], [1276, 560], [1276, 460], [1299, 460], [1299, 350], [1610, 350], [1610, 750]], { d: 0.1, ia: 0.66, ta: 0.62, sh: (X, Y) => (Y < 420 ? (420 - Y) * 0.006 : 0) }));
    piece(1240, 370, 360, 130, {}, () => {
      E(tube([[1262, 482], [1262, 466], [1262, 452], [1266, 437], [1276, 425], [1292, 420], [1308, 420], [1330, 420], [1370, 420], [1440, 420], [1530, 420], [1620, 420]], 24), { t: C.brass, sp: 3, d: 0.26 });
      for (const x of [1318, 1478]) { E(box(x, 403, 14, 34), { t: C.brass2, sp: 2.6, R: 6 }); rivet(x + 7, 410, 2.8); rivet(x + 7, 430, 2.8); }
      E(box(1246, 470, 32, 14), { t: C.brass2, sp: 2.6 }); gauge(1366, 426, 32, 'PONG', 0.82);
    });
    gent(1428, 596, 0.95);
    out.save(); out.strokeStyle = 'rgba(64,120,140,.9)'; for (const q of [-3, 0, 3]) { out.lineWidth = q ? 1.2 : 2.4; out.beginPath(); out.moveTo(1325 + q, 662); out.lineTo(1324 + q, 734); out.stroke(); } out.restore();
    piece(1280, 714, 90, 34, { b: 2 }, () => at(11, 0, 0, 1, () => E(blob([1284, 736], [1300, 730], [1312, 720], [1326, 731], [1344, 736], [1314, 742]), { t: C.blue, sp: 2.4, d: 0.1 })));

    // the high ledge
    piece(1240, 318, 360, 150, { s: [5, 10, 7, 0.5] }, () => {
      for (const x of [1296, 1540]) at(0, 143, 0, 0.6, () => { E(blob([x - 24, 358, 1], [x + 24, 358, 1], [x + 20, 380], [x + 24, 400], [x + 6, 424], [x - 8, 440], [x - 14, 424], [x - 2, 404], [x - 18, 386]), { t: C.stone, sp: 2.8, d: 0.24, a: 0.5 }); const c = []; for (let i = 0; i < 18; i++) c.push([x + 4 + Math.cos(i * 0.6) * i * 0.8, 382 + Math.sin(i * 0.6) * i * 0.8]); L(c, 2); }, 1 / 0.6);
      coping(1258, 330, 360);
    });
    exitPipe();
    piece(1206, 140, 210, 120, {}, () => { manicule(1306, 178, -0.1, 0.92); ribbon(1306, 210, 118, 'WAY UP', 18); });

    // floors
    piece(0, 730, 600, 170, { s: [6, 6, 7, 0.5] }, () => { bricks(box(-10, 768, 588, 140), { d: 0.34, ia: 0.9 }); coping(-20, 740, 608); });
    piece(1000, 730, 600, 170, { s: [-3, 6, 7, 0.5] }, () => { bricks(box(1024, 768, 590, 140), { d: 0.34, ia: 0.9 }); coping(1014, 740, 610); });
    cabbage();
    // crumbs
    seed = 61; piece(490, 700, 90, 50, { b: 1.6, s: [2, 3, 2, 0.4] }, () => { for (const q of [[506, 735, 7], [520, 737, 4], [498, 738, 4]]) E(blob([q[0] - q[2], q[1]], [q[0], q[1] - q[2]], [q[0] + q[2], q[1] - 1], [q[0], q[1] + q[2] * 0.5]), { t: C.sage, sp: 2.2 }); });

    // the drink
    waves(580, 1022, 776, 64, 10, [150, 196, 200], 900);
    piece(610, 640, 350, 260, {}, () => { cube(676, 868, 58, -0.03, 11); cube(674, 810, 58, 0.03, 12); cube(850, 872, 58, 0.03, 14); cube(853, 814, 58, -0.02, 15); cube(850, 756, 58, 0.04, 16); });
    waves(580, 1022, 806, 72, 40, [120, 176, 188], 900);
    fish(935, 752, -0.75, 1);
    waves(580, 1022, 838, 80, 12, C.sea, 900);

    // the tower
    piece(1050, 300, 170, 450, { s: [7, 8, 6, 0.5] }, () => { const j = [0, 5, -4, 3, -3, 2]; for (let i = 0; i < 6; i++) cube(1112 + j[i], 741 - i * 62, 63, [0.01, -0.03, 0.03, -0.02, 0.035, -0.02][i], 30 + i, { lab: ['No.1', 'No.2', 'No.3', 'No.4', 'No.5', ''][i], t: i === 5 ? [190, 122, 62] : null }); });

    cherub(626, 278, 0.74);
    wc(448, 284, 0.84);
    hand();
    bat(568, 152, 0.62, 0.12, 140); bat(650, 116, 0.46, -0.1, 100);
    snail(250, 330, 0.8); frog(544, 741, 0.92); beetle(1226, 741); vine(1538, 741);
    hero(1108, 356, 0.98);
    piece(1040, 290, 40, 80, { b: 1.6, s: null }, () => { for (const q of [0, 12]) L([[1052 + q, 362], [1046 + q, 350], [1056 + q, 338], [1048 + q, 326], [1055 + q, 314 - q * 0.6]], 3); });
    // flies and their itineraries
    out.save(); out.setLineDash([2, 5]); out.strokeStyle = 'rgba(40,26,22,.7)'; out.lineWidth = 1.3; for (const p of [[1040, 402, 1000, 440, 1040, 470, 1022, 380], [1196, 420, 1240, 450, 1200, 500, 1186, 440], [1030, 262, 1060, 236, 1080, 262, 1050, 280]]) { out.beginPath(); out.moveTo(p[0], p[1]); out.bezierCurveTo(...p.slice(2)); out.stroke(); } out.restore();
    fly(1040, 404, 0.95, -0.3); fly(1196, 418, 0.95, 0.25); fly(1030, 264, 0.8, 0.5); fly(1052, 520, 0.8, -0.5);

    // front of house
    piece(0, 852, W, 48, { s: [0, -5, 7, 0.45] }, () => {
      E(box(-10, 862, W + 20, 50), { t: C.wood, R: 0, sp: 3.6, d: 0.3, o: 2.2, phase: (X, Y) => Y + 9 * noise(X >> 2, Y * 2) }); E(box(-10, 858, W + 20, 9), { t: C.brass, R: 4, sp: 2.4, o: 1.6 });
      E(box(520, 868, 560, 27), { t: C.cream, R: 0, d: 0, o: 1.8 }); txt('PLATE IX.  \u2014  THE LOWER CLOSET, shewing the Ascent by Personal Effort.', 800, 887, 15, { i: 1 }); rivet(530, 881, 4); rivet(1070, 881, 4);
    });
    sideCurtain(true); sideCurtain(false); pelmet(); hud();
    agedPaper();
  }
  (window.Frames = window.Frames || {}).cutout = { draw };
})();
