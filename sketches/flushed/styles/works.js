// "The Works": a wobbly-pen, flat-ink picture-book confectionery sewer.
(function () {
  const K = '#1c1613', PAPER = '#fbf5e4', CY = '#2fb7c3', CYL = '#bfe6e2', YE = '#ffd83a',
    RD = '#ee4460', PK = '#f9a3b1', BR = '#7b4424', TAN = '#b97a48';
  // each ink plate is printed slightly out of register with the black line
  const PLATE = { [CY]: [3, -2], [CYL]: [3, -2], [YE]: [3.5, 2.5], [RD]: [-3, 2], [PK]: [-3, 2], [BR]: [2, 2.5], [TAN]: [2, 2.5], [K]: [0, 0], [PAPER]: [0, 0] };
  const TAU = Math.PI * 2;
  let g, seed, ncur;

  // ---------- chance ----------
  function rnd() { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const R = (a, b) => a + (b - a) * rnd();
  const TAB = new Float32Array(2048);
  function noise(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return TAB[i & 2047] * (1 - u) + TAB[(i + 1) & 2047] * u; }

  // ---------- curves ----------
  function resample(p, step) {
    const out = [p[0]]; let need = step;
    for (let i = 1; i < p.length; i++) {
      let [ax, ay] = p[i - 1]; const [bx, by] = p[i]; let d = Math.hypot(bx - ax, by - ay);
      while (d >= need) { const t = need / d; ax += (bx - ax) * t; ay += (by - ay) * t; out.push([ax, ay]); d -= need; need = step; }
      need -= d;
    }
    out.push(p[p.length - 1]); return out;
  }
  function cr(p, closed, step = 3) {
    const n = p.length, o = [], m = closed ? n : n - 1;
    const at = i => closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))];
    for (let i = 0; i < m; i++) {
      const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
      const k = Math.max(4, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 4));
      for (let j = 0; j < k; j++) {
        const t = j / k, t2 = t * t, t3 = t2 * t, q = [];
        for (let e = 0; e < 2; e++) q.push(0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t2 + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t3));
        o.push(q);
      }
    }
    o.push(closed ? o[0].slice() : p[n - 1].slice());
    return resample(o, step);
  }
  const oval = (x, y, rx, ry, rot = 0, lump = 0.04) => {
    const o = [], q = R(0, 900);
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, k = 1 + lump * noise(q + i * 0.9) * 2, u = Math.cos(a) * rx * k, v = Math.sin(a) * ry * k; o.push([x + u * Math.cos(rot) - v * Math.sin(rot), y + u * Math.sin(rot) + v * Math.cos(rot)]); }
    return cr(o, true, Math.max(1, Math.min(3, rx / 6)));
  };
  function trace(p, dx = 0, dy = 0) { g.beginPath(); g.moveTo(p[0][0] + dx, p[0][1] + dy); for (let i = 1; i < p.length; i++) g.lineTo(p[i][0] + dx, p[i][1] + dy); g.closePath(); }

  // ---------- pen ----------
  // springy variable-width line; swells and thins like a dip pen
  function ink(p, w = 3, o = {}) {
    if (p.length < 2) return;
    const n = p.length, amp = o.amp === undefined ? 1.1 : o.amp, q = R(0, 1500), q2 = R(0, 1500), L = [], Q = [];
    const tp = o.taper === undefined ? Math.min(0.2, 9 / n) : o.taper;
    for (let i = 0; i < n; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1]; const m = Math.hypot(tx, ty) || 1; tx /= m; ty /= m;
      const t = i / (n - 1), e = o.closed ? Math.min(1, t / 0.06, (1 - t) / 0.06) : 1;
      const d = amp * e * (noise(q + i * 0.09) * 1.5 + noise(q2 + i * 0.31) * 0.6);
      let ww = w * (0.72 + 0.42 * noise(q2 + i * 0.05) + 0.13 * noise(q + i * 0.5));
      if (tp > 0) ww *= Math.max(0.22, Math.min(1, t / tp, (1 - t) / tp));
      const x = p[i][0] - ty * d, y = p[i][1] + tx * d; ww = Math.max(0.35, ww / 2);
      L.push([x - ty * ww, y + tx * ww]); Q.push([x + ty * ww, y - tx * ww]);
    }
    g.fillStyle = o.col || K; trace(L.concat(Q.reverse())); g.fill();
  }
  const line = (p, w, o) => ink(cr(p, false, 2.5), w, o);
  // one quick tapered flick
  function tick(x0, y0, x1, y1, bend = 0, w = 1.4, col = K) {
    const dx = x1 - x0, dy = y1 - y0, m = Math.hypot(dx, dy) || 1, nx = -dy / m, ny = dx / m, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    g.fillStyle = col; g.beginPath(); g.moveTo(x0 + nx * w * .25, y0 + ny * w * .25);
    g.quadraticCurveTo(mx + nx * (bend * 2 + w), my + ny * (bend * 2 + w), x1, y1);
    g.quadraticCurveTo(mx + nx * (bend * 2 - w), my + ny * (bend * 2 - w), x0 - nx * w * .25, y0 - ny * w * .25); g.fill();
  }
  function flat(p, col, under = true) {
    if (under) { trace(p); g.fillStyle = PAPER; g.fill(); }
    if (col && (col !== PAPER || !under)) {
      let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const q of p) { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); }
      const s = PLATE[col], k = Math.max(.3, Math.min(1, Math.min(b - a, d - c) / 45)); trace(p, s[0] * k, s[1] * k); g.fillStyle = col; g.fill();
    }
  }
  // hatch from the shaded edge inwards. side: 1 / -1 = that end only, 0 = right across
  function hatch(P, o = {}) {
    const a = o.ang || 0, c = Math.cos(a), s = Math.sin(a), gap = o.gap || 6, side = o.side === undefined ? 1 : o.side, len = o.len || 24, w = o.w || 1.3, bend = o.bend || 0;
    const U = P.map(p => [p[0] * c + p[1] * s, -p[0] * s + p[1] * c]); let lo = 1e9, hi = -1e9; for (const u of U) { lo = Math.min(lo, u[1]); hi = Math.max(hi, u[1]); }
    const f = o.from === undefined ? 0 : o.from, t1 = o.to === undefined ? 1 : o.to, h = hi - lo;
    for (let t = lo + h * f + gap * .5; t < lo + h * t1; t += gap * R(.75, 1.25)) {
      const X = []; for (let i = 0; i < U.length; i++) { const A = U[i], B = U[(i + 1) % U.length]; if ((A[1] <= t) !== (B[1] <= t)) X.push(A[0] + (B[0] - A[0]) * (t - A[1]) / (B[1] - A[1])); }
      X.sort((x, y) => x - y);
      for (let i = 0; i + 1 < X.length; i += 2) {
        let u0 = X[i], u1 = X[i + 1]; const l = Math.min(u1 - u0, len * R(.55, 1.25));
        if (side > 0) { u0 = u1 - l; [u0, u1] = [u1, u0]; } else if (side < 0) u1 = u0 + l;
        const v = t + R(-1, 1);
        tick(u0 * c - t * s, u0 * s + t * c, u1 * c - v * s, u1 * s + v * c, bend * R(.7, 1.3), w, o.col);
      }
    }
  }
  function blob(p, o = {}) {
    const P = o.raw ? p : cr(p, true); flat(P, o.fill);
    if (o.inside) { g.save(); trace(P); g.clip(); o.inside(P); g.restore(); }
    for (const h of [].concat(o.hatch || [])) hatch(P, h);
    const k = Math.floor(R(0, P.length - 1)), Q = P.slice(k, -1).concat(P.slice(0, k), P.slice(k, k + 4));
    if (o.w !== 0) ink(Q, o.w || 3, { closed: true, amp: o.amp });
    return P;
  }

  // ---------- striped tube on a curved spine ----------
  function tube(sp, rf, o = {}) {
    const S = cr(sp, false, 3), n = S.length, len = n - 1, rad = [];
    for (let i = 0; i < n; i++) rad.push(typeof rf === 'function' ? rf(i / len) : rf);
    const N = S.map((_, i) => { const a = S[Math.max(0, i - 2)], b = S[Math.min(len, i + 2)], m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / m, (b[0] - a[0]) / m]; });
    const at = (s, u) => { s = Math.max(0, Math.min(len, s)); const i = Math.min(len - 1, Math.floor(s)), f = s - i, r = rad[i] * (1 - f) + rad[i + 1] * f; return [S[i][0] * (1 - f) + S[i + 1][0] * f + N[i][0] * u * r, S[i][1] * (1 - f) + S[i + 1][1] * f + N[i][1] * u * r]; };
    const bulge = o.bulge === undefined ? .35 : o.bulge, sl = o.slant || 0;
    const cross = s => { const c = [], i = Math.max(0, Math.min(len, Math.round(s))), k = rad[i] / 3; for (let u = -1; u <= 1.001; u += .125) c.push(at(s + k * (bulge * (1 - u * u) + sl * u), u)); return c; };
    const a = o.a || 0, b = o.b || len; // draw only part (so loops can pass over themselves)
    const A = Math.round(a * len), B = o.b ? Math.round(b * len) : len, Lf = [], Rt = [];
    for (let i = A; i <= B; i++) { Lf.push(at(i, -1)); Rt.push(at(i, 1)); }
    const body = Lf.concat(Rt.slice().reverse());
    flat(body, o.base || null);
    g.save(); trace(body); g.clip();
    if (o.stripe) {
      const w = (o.band || 22) / 3; let k = 0, bounds = [];
      for (let s = -w; s < len + w * 3; s += w * (o.even ? 1 : 1 + .3 * noise(k * 7.3 + len))) { bounds.push(s); k++; }
      for (let i = 0; i + 1 < bounds.length; i++) if (i % 2 === 0) { flat(cross(bounds[i]).concat(cross(bounds[i + 1]).reverse()), Array.isArray(o.stripe) ? o.stripe[(i / 2) % o.stripe.length] : o.stripe, false); }
      if (o.lines !== 0) for (const s of bounds) ink(cross(s), o.lines || (o.w || 3) * .5, { amp: .6 });
    }
    g.restore();
    if (o.hatch !== 0) { // cross-contour flicks along the shaded side
      const sd = o.side || 1, hl = o.hl || .55, k = o.gap || 2;
      for (let s = A + 1; s < B; s += k * R(.7, 1.3)) { const q = noise(s * .05 + len), l = hl * (.7 + .5 * q) * R(.7, 1.1); if (l < .1) continue; const e = at(s, sd), r = rad[Math.floor(s)] / 3, i = at(s + bulge * r * .5, sd * (1 - l)); tick(e[0], e[1], i[0], i[1], 0, o.hw || 1.1); }
    }
    ink(Lf, o.w || 3, { taper: 0 }); ink(Rt, (o.w || 3) * 1.25, { taper: 0 });
    return { at, cross, len, S, N, rad };
  }
  function spiral(x, y, r, turns, w, dir = 1, a0 = 0) { const p = []; for (let t = 0; t <= 1; t += .02) { const a = a0 + dir * t * turns * TAU, k = r * (1 - t * .95); p.push([x + Math.cos(a) * k, y + Math.sin(a) * k]); } ink(cr(p, false, 2), w, { amp: .5 }); }

  // ---------- fur ----------
  function pom(x, y, r, col, w = 2) {
    const tufts = Math.round(r * .75) + 7, P = []; const base = R(0, 9);
    for (let i = 0; i < tufts; i++) { const a = base + i / tufts * TAU, a2 = a + TAU / tufts, rr = r * R(.92, 1.2), v = r * .84; P.push([x + Math.cos(a) * v, y + Math.sin(a) * v, 0], [x + Math.cos(a + .1) * r, y + Math.sin(a + .1) * r, 0], [x + Math.cos(a2 - .02) * rr, y + Math.sin(a2 - .02) * rr, 1]); }
    flat(P, col);
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; tick(a[0], a[1], b[0], b[1], -r * .015, w * .75); }
    for (let k = 0; k < r * 1.1; k++) { const a = R(0, TAU), d = Math.sqrt(rnd()) * r * .82, sh = Math.cos(a - .9) > -.1; if (!sh && rnd() < .6) continue; const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, l = r * R(.14, .28); tick(px, py, px + Math.cos(a + .5) * l, py + Math.sin(a + .5) * l, 1.5, w * .55); }
  }
  // a shaggy valance: the sign, everywhere in the picture, that something can be stood on
  function fringe(top, len = 18, col = CY, w = 3) {
    const T = cr(top, false, 3), low = [], n = T.length; let i = 0, fl = [];
    while (i < n - 1) { const st = Math.max(2, Math.round(R(3, 5.4))), j = Math.min(n - 1, i + st), l = len * R(.65, 1.25) * (1 + .25 * noise(i * .07)); const a = T[i], b = T[j], m = [(a[0] + b[0]) / 2 + R(-3, 4), (a[1] + b[1]) / 2 + l]; low.push([a[0], a[1] + len * .38], m); fl.push([a[0], a[1] + len * .38, m[0], m[1], b[0], b[1] + len * .38]); i = j; }
    low.push([T[n - 1][0], T[n - 1][1] + len * .38]);
    flat(T.concat(low.reverse()), col);
    for (const f of fl) { tick(f[0], f[1], f[2], f[3], 1.6, w * .5); tick(f[4], f[5], f[2], f[3], -1.6, w * .6); if (rnd() < .6) tick(f[0] + 3, f[1] - len * .2, f[0] + 5, f[1] + len * .2, 1, 1); }
    ink(T, w * 1.45, { amp: 1.4 });
    for (let k = 4; k < n; k += Math.round(R(7, 26))) { const t = T[k]; tick(t[0], t[1], t[0] + R(-5, 5), t[1] - R(5, 10), 1.5, w * .55); if (rnd() < .6) tick(t[0] + 3, t[1], t[0] + R(3, 9), t[1] - R(3, 7), -1.5, w * .5); }
  }

  // ---------- lettering (own strokes, so signs wobble too) ----------
  const GL = { A: '0,1 .5,0 1,1|.2,.65 .8,.65', B: '0,1 0,0 .8,.1 .8,.4 0,.48 .95,.6 .9,.95 0,1', C: '1,.15 .5,0 0,.4 .2,.95 1,.85', D: '0,1 0,0 .8,.2 .95,.65 0,1', E: '1,0 0,.03 0,1 1,.97|0,.5 .7,.48', F: '1,0 0,.04 0,1|0,.5 .7,.46', G: '1,.12 .4,0 0,.5 .3,1 1,.9 1,.55 .6,.55', H: '0,0 0,1|1,0 1,1|0,.5 1,.48', I: '.5,0 .5,1', K: '0,0 0,1|1,0 0,.55 1,1', L: '0,0 0,1 .9,.97', M: '0,1 .1,0 .5,.6 .9,0 1,1', N: '0,1 .05,0 .95,1 1,0', O: '.5,0 0,.4 .3,1 .9,.8 .9,.2 .5,0', P: '0,1 0,0 .9,.12 .85,.5 0,.55', R: '0,1 0,0 .9,.12 .8,.48 0,.52 1,1', S: '1,.1 .3,0 .05,.3 .95,.65 .7,1 0,.9', T: '0,0 1,.03|.5,0 .5,1', U: '0,0 .05,.8 .5,1 .95,.8 1,0', W: '0,0 .2,1 .5,.4 .8,1 1,0', X: '0,0 1,1|1,0 0,1', Y: '0,0 .5,.5 1,0|.5,.5 .45,1', Z: '0,0 1,.02 0,1 1,.97', '!': '.5,0 .45,.65|.45,.92 .5,1', '?': '0,.2 .5,0 .9,.25 .45,.6|.45,.92 .5,1' };
  function text(s, x, y, h, w = 1.8, rot = 0) { g.save(); g.translate(x, y); g.rotate(rot); let cx = 0; for (const c of s) { if (GL[c]) { const dy = R(-.07, .07) * h, hh = h * R(.92, 1.1); for (const st of GL[c].split('|')) { const p = st.split(' ').map(q => { const a = q.split(',').map(Number); return [cx + a[0] * h * .58, dy + a[1] * hh]; }); ink(resample(p, 1.5), w, { amp: .35, taper: .06 }); } cx += h * (c === 'I' || c === '!' ? .6 : .8); } else cx += h * .5; } g.restore(); return cx; }
  function sign(s, x, y, h, rot, col) { const w = s.length * h * .8 + h * .7, H = h * 1.75; g.save(); g.translate(x, y); g.rotate(rot); blob([[-w / 2, -H / 2], [-w * .2, -H / 2 - 2], [w / 2, -H / 2 + 2], [w / 2 + 3, 0], [w / 2 - 2, H / 2], [0, H / 2 + 2], [-w / 2 + 1, H / 2 - 1], [-w / 2 - 3, 0]], { fill: col, w: 2.2 }); text(s, -w / 2 + h * .45, -h / 2, h, h * .15); g.restore(); }

  // ---------- props ----------
  function face4(q, col, w) { const p = []; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], nx = (b[1] - a[1]), ny = -(b[0] - a[0]), k = R(-.02, .06); p.push(a, [(a[0] * 2 + b[0]) / 3 + nx * k, (a[1] * 2 + b[1]) / 3 + ny * k], [(a[0] + b[0] * 2) / 3 + nx * k, (a[1] + b[1] * 2) / 3 + ny * k]); } const P = resample(p.concat([p[0]]), 2.5); flat(P, col); return P; }
  // wobbly box; (x, y) is the middle of its bottom front edge
  function cube(x, y, s, rot = 0, o = {}) {
    const h = s * R(.88, 1.0), d = s * .3, j = () => R(-s * .035, s * .035);
    g.save(); g.translate(x, y); g.rotate(rot);
    const a = [-s / 2 + j(), 0], b = [s / 2 + j(), j()], c = [s / 2 + s * .04 + j(), -h + j()], e = [-s / 2 - s * .03 + j(), -h + j()];
    const c2 = [c[0] + d, c[1] - d * .62], b2 = [b[0] + d * .94, b[1] - d * .7], e2 = [e[0] + d * 1.05, e[1] - d * .6], w = o.w || 3;
    const S = face4([b, b2, c2, c], BR, w); hatch(S, { ang: -.6, side: 0, gap: 3.4, len: s, w: 1.5 }); ink(S, w);
    const T = face4([e, c, c2, e2], o.top || TAN, w); ink(T, w);
    const F = face4([a, b, c, e], BR, w); hatch(F, { ang: 2.5, side: 1, gap: 4.2, len: s * .42, w: 1.4, from: .05, to: .95 }); hatch(F, { ang: .55, side: 1, gap: 4.5, len: s * .3, w: 1.2, from: .35, to: 1 });
    tick(e[0] + s * .13, e[1] + s * .45, e[0] + s * .15, e[1] + s * .14, 1, 3.2, PAPER); tick(e[0] + s * .2, e[1] + s * .12, e[0] + s * .42, e[1] + s * .11, -1, 2.6, PAPER);
    ink(F, w * 1.15); g.restore();
  }
  function lolly(x, y, r, col, turn = 0) { const P = oval(x, y, r, r * .96); blob(P, { raw: true, fill: col, w: 2.8 }); for (let i = 0; i < 6; i++) { const a = turn + i / 6 * TAU; if (i % 2) { const q = []; for (let t = 0; t <= 1; t += .1) q.push([x + Math.cos(a + t * 1.1) * r * .92 * t, y + Math.sin(a + t * 1.1) * r * .92 * t]); for (let t = 1; t >= 0; t -= .1) q.push([x + Math.cos(a + .95 + t * 1.1) * r * .92 * t, y + Math.sin(a + .95 + t * 1.1) * r * .92 * t]); trace(q); g.fillStyle = PAPER; g.fill(); } } for (let i = 0; i < 6; i++) { const a = turn + i / 6 * TAU, q = []; for (let t = 0; t <= 1.01; t += .1) q.push([x + Math.cos(a + t * 1.1) * r * .93 * t, y + Math.sin(a + t * 1.1) * r * .93 * t]); ink(cr(q, false, 2), 1.6, { amp: .4 }); } blob(oval(x, y, r * .17, r * .17), { raw: true, fill: YE, w: 1.8 }); }
  function gumdrop(x, y, r, col) { const P = blob([[x - r, y], [x - r * .9, y - r * .8], [x - r * .3, y - r * 1.45], [x + r * .4, y - r * 1.4], [x + r * .95, y - r * .7], [x + r, y], [x, y + r * .15]], { fill: col, w: 2, amp: .5 }); hatch(P, { ang: 0, side: 1, gap: 3, len: r * .6, w: .9 }); tick(x - r * .5, y - r * .5, x - r * .25, y - r * 1.05, 1, 2, PAPER); }
  function mouth(x, y, ang, r, k = .32, col = K) { const P = oval(x, y, r * k, r, ang, .02); flat(P, col); if (col === K) for (let i = 0; i < r * .5; i++) { const a = R(-1, 1), c = Math.cos(ang), s = Math.sin(ang), u = -r * k * Math.sqrt(1 - a * a) * .9, v = a * r * .95; tick(x + u * c - v * s, y + u * s + v * c, x + (u + r * k * .5) * c - v * s * .96, y + (u + r * k * .5) * s + v * c * .96, 0, 1.2, PAPER); } ink(P, 3.6, { amp: .7 }); }
  function pomPlant(pts, r, col, st, w = 6) { tube(pts, t => w * (1.15 - .45 * t), { stripe: st, band: w * 1.7, w: 2.2, lines: 1.1, hl: .5, gap: 2.5 }); const e = pts[pts.length - 1]; pom(e[0], e[1], r, col, 2.2); }
  function eye(x, y, r, lx, ly, o = {}) {
    const P = oval(x, y, r * (o.nar || .88), r, 0, .03); flat(P, o.col || PAPER);
    g.fillStyle = K; g.save(); trace(P); g.clip(); const px = x + lx * r * .45, py = y + ly * r * .45, pr = r * (o.pr || .46); g.beginPath(); g.ellipse(px, py, pr * .85, pr, 0, 0, TAU); g.fill(); g.fillStyle = PAPER; g.beginPath(); g.arc(px - pr * .3, py - pr * .35, pr * .33, 0, TAU); g.fill();
    if (o.lid) { const c = o.lidCol || CY, ly2 = y - r + r * 2 * o.lid; const q = [[x - r * 1.3, y - r * 1.4], [x + r * 1.3, y - r * 1.4], [x + r * 1.3, ly2 + r * .12], [x, ly2 + r * .12], [x - r * 1.3, ly2 - r * .1]]; trace(q); g.fillStyle = c; g.fill(); g.restore(); line([[x - r * .9, ly2 - r * .08], [x, ly2 + r * .14], [x + r * .92, ly2 + r * .1]], Math.max(1.4, r * .2), { amp: .2 }); } else g.restore();
    ink(P, Math.max(1.2, r * .17), { amp: .3 });
    if (o.lash !== 0) for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i - 1) * .5 + (o.la || 0), l = r * R(.5, .72); tick(x + Math.cos(a) * r * .95, y + Math.sin(a) * r, x + Math.cos(a + .15) * (r + l), y + Math.sin(a + .15) * (r + l), 1, Math.max(1, r * .13)); }
  }
  function fly(x, y, k = 1, trail) {
    if (trail) { const T = cr(trail.concat([[x, y]]), false, 3); for (let i = 0; i < T.length - 4; i += 5) tick(T[i][0], T[i][1], T[i + 2][0], T[i + 2][1], 0, 1.3); }
    for (const s of [-1, 1]) { const P = oval(x + s * 5 * k, y - 6 * k, 3.6 * k, 6.5 * k, s * .6); flat(P, null); ink(P, 1.3, { amp: .2 }); }
    const P = oval(x, y, 5.5 * k, 4 * k); trace(P); g.fillStyle = K; g.fill(); for (const s of [-1, 1]) { g.fillStyle = PAPER; g.beginPath(); g.arc(x + 3.5 * k + s * 1.8 * k, y - 2.5 * k, 1.9 * k, 0, TAU); g.fill(); g.fillStyle = K; g.beginPath(); g.arc(x + 4 * k + s * 1.8 * k, y - 2.5 * k, .8 * k, 0, TAU); g.fill(); } tick(x - 2 * k, y + 3 * k, x - 4 * k, y + 8 * k, 0, 1); tick(x + 1 * k, y + 3 * k, x + 2 * k, y + 8 * k, 0, 1);
  }
  function bubble(x, y, r, col) { const P = oval(x, y, r, r); flat(P, col); ink(P, 1.9, { amp: .4 }); tick(x - r * .6, y - r * .05, x - r * .1, y - r * .62, -r * .12, 1.6); }
  function bricks(x, y, cols, rows, rot, s = 1) { g.save(); g.translate(x, y); g.rotate(rot); for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const e = Math.hypot((c + .5) / cols - .5, (r + .5) / rows - .5); if (e > .33 + .2 * rnd()) continue; const w = 38 * s, h = 19 * s, X = c * (w + 5) + (r % 2) * w * .5, Y = r * (h + 5) + Math.sin(c * .7) * 5; const P = cr([[X, Y], [X + w * .5, Y - 1.5], [X + w, Y + R(-2, 2)], [X + w + 1, Y + h * .6], [X + w - 1, Y + h], [X + w * .4, Y + h + 1.5], [X, Y + h + R(-2, 2)], [X - 1.5, Y + h * .4]], true, 3); ink(P, 1.3, { amp: .8 }); if (rnd() < .4) hatch(P, { ang: 1.1, side: 0, gap: 4, len: 30, w: .7 }); } g.restore(); }
  function funnel(x, y, r, h, lean, col, neck) { // funnel on a bendy neck, bottom at neck[0]
    tube(neck, 7, { stripe: PAPER, base: null, band: 9, w: 2.2, lines: 1 });
    const P = blob([[x - r, y - h], [x - r * .72, y - h * .5], [x - 9, y - 4], [x - 8, y + 5], [x + 8, y + 5], [x + 9 + lean * .3, y - 4], [x + r * .75 + lean * .5, y - h * .5], [x + r + lean, y - h - 3], [x + lean * .5, y - h + 2]], { fill: col, w: 2.8, hatch: { ang: .1, side: 1, gap: 4, len: r * .6, w: 1.1, from: .1 } });
    const Q = oval(x + lean * .5, y - h - 2, r + 3, r * .26, .02 * Math.sign(lean || 1)); flat(Q, null); hatch(Q, { ang: 1.4, side: -1, gap: 4, len: 10, w: 1 }); ink(Q, 2.8);
  }
  function gauge(x, y, r, a, col) { blob(oval(x, y, r * 1.2, r * 1.16), { raw: true, fill: col, w: 2.6 }); blob(oval(x, y, r * .9, r * .88), { raw: true, w: 1.8 }); for (let i = 0; i <= 8; i++) { const t = Math.PI * (.8 + i * .175); tick(x + Math.cos(t) * r * .62, y + Math.sin(t) * r * .62, x + Math.cos(t) * r * .8, y + Math.sin(t) * r * .8, 0, 1.4); } line([[x, y], [x + Math.cos(a - .25) * r * .35, y + Math.sin(a - .25) * r * .35], [x + Math.cos(a) * r * .72, y + Math.sin(a) * r * .72]], 2.4, { amp: .2, col: RD }); g.fillStyle = K; g.beginPath(); g.arc(x, y, r * .12, 0, TAU); g.fill(); }
  function swirl(x, y, w, h, col, lw) { const p = []; for (let t = 0; t <= 1; t += .02) { const a = t * TAU * 1.8, k = 1 - t * .9; p.push([x + Math.cos(a) * w * k, y + Math.sin(a) * h * k]); } ink(cr(p, false, 2.5), lw, { amp: .8, col }); }
  function ripple(x, y, w) { for (const k of [1, 1.28]) { const p = []; for (let a = .15; a < Math.PI - .1; a += .15) p.push([x + Math.cos(a) * w * k, y + Math.sin(a) * w * .2 * k]); ink(cr(p, false, 3), 2.6, { col: PAPER }); } }

  // ---------- creatures ----------
  function hero(x, y, k) {
    g.save(); g.translate(x, y); g.scale(k, k);
    // tail tuft, held clear
    for (const a of [-2.7, -2.35, -2.0]) tick(-44, -24, -44 + Math.cos(a) * 21, -24 + Math.sin(a) * 21, 3, 2.6);
    // ears
    for (const [ex, ey, r] of [[-13, -80, .5], [25, -84, .2]]) { const E = blob([[ex - 9, ey + 11], [ex - 11, ey - 3], [ex - 2, ey - 12], [ex + 9, ey - 4], [ex + 9, ey + 11]], { fill: CY, w: 3 }); flat(oval(ex, ey, 4.2, 5.5, r), RD, false); tick(ex - 6, ey - 8, ex - 11, ey - 15, 1, 1.6); tick(ex, ey - 11, ex - 1, ey - 19, 1, 1.6); }
    // body: one round shape, all bottom
    const B = [[-26, 0], [-46, -12], [-53, -34], [-45, -58], [-24, -76], [6, -84], [34, -76], [49, -58], [53, -40], [48, -20], [36, -4], [6, 1]];
    blob(B, { fill: CY, w: 4.2, inside: () => { flat(oval(12, -12, 30, 23, -.1), PAPER, false); for (let i = 0; i < 9; i++) { const a = Math.PI + .3 + i * .3; tick(12 + Math.cos(a) * 30, -12 + Math.sin(a) * 23, 12 + Math.cos(a) * 22, -12 + Math.sin(a) * 16, 0, 1.4); } }, hatch: [{ ang: Math.PI + .5, side: 1, gap: 3.8, len: 19, w: 1.5, bend: 1.5, from: .02, to: .8 }, { ang: Math.PI - .35, side: 1, gap: 4.5, len: 12, w: 1.3, from: .1, to: .6 }] });
    for (const [a, b] of [[-28, -52], [-18, -40], [-30, -34], [-14, -58], [-20, -24], [-6, -30]]) { tick(a, b, a - 7, b + 7, 1.5, 1.5); }
    g.save(); g.translate(31, -62); g.scale(.86, .86); g.translate(-31, 57);
    // muzzle, nose, mouth
    blob([[24, -42], [32, -54], [50, -56], [62, -46], [60, -34], [44, -28], [28, -32]], { w: 2.8, amp: .5 });
    blob(oval(56, -52, 12, 8.5, .15), { raw: true, fill: K, w: 2 }); tick(53, -55, 59, -56, -1, 2.2, PAPER);
    line([[32, -37], [42, -33], [54, -36], [59, -41]], 2.3, { amp: .3 }); tick(32, -37, 29, -41, 0, 2);
    // cheek
    flat(oval(17, -38, 7.5, 5.5), RD, false);
    // enormous smug eyes, fixed on the way out
    eye(12, -63, 13.5, .75, -.35, { lid: .3, lidCol: CY, la: -.2, pr: .42 }); eye(35, -66, 12.5, .75, -.35, { lid: .3, lidCol: CY, la: .25, pr: .42 });
    tick(3, -84, 16, -82, -2, 2.6); tick(31, -84, 43, -79, -2, 2.6);
    g.restore();
    // paws folded on the belly, feet
    for (const [ax, d] of [[-8, 1], [34, -1]]) blob([[ax - d * 9, -36], [ax + d * 4, -33], [ax + d * 15, -25], [ax + d * 13, -18], [ax + d * 3, -22], [ax - d * 8, -26]], { fill: CY, w: 2.6, amp: .4 });
    for (const f of [-20, 26]) { blob([[f - 15, 2], [f - 14, -8], [f, -13], [f + 15, -8], [f + 19, 1], [f + 2, 4]], { fill: CY, w: 3 }); tick(f + 8, 2, f + 8, -5, 0, 1.7); tick(f + 14, 1, f + 13, -5, 0, 1.7); }
    // forelock
    for (const [a, l] of [[-2.2, 13], [-1.75, 19], [-1.3, 15]]) tick(7, -83, 7 + Math.cos(a) * l, -83 + Math.sin(a) * l, 3, 2.6);
    g.restore();
  }
  function beetle(x, y) { // doing a handstand to push with its back feet
    const bx = x + 58; blob(oval(x, y - 27, 28, 27), { raw: true, fill: BR, w: 3.4, hatch: [{ ang: .7, side: 1, gap: 4, len: 26, w: 1.5, bend: 2 }, { ang: 1.6, side: 1, gap: 4.5, len: 16, w: 1.2 }] }); tick(x - 17, y - 27, x - 6, y - 45, -3, 3, PAPER); swirl(x - 3, y - 27, 10, 8, K, 1.4);
    // hind legs up on the ball, front legs on the floor
    for (const l of [[[bx + 2, y - 46], [bx - 10, y - 66], [bx - 24, y - 60], [bx - 34, y - 48]], [[bx + 2, y - 36], [bx - 12, y - 46], [bx - 28, y - 34]], [[bx + 12, y - 22], [bx, y - 16], [bx - 4, y]], [[bx + 30, y - 18], [bx + 36, y - 10], [bx + 32, y]], [[bx + 26, y - 30], [bx + 48, y - 26], [bx + 54, y]]]) line(l, 4, { amp: .6 });
    blob([[bx - 6, y - 50], [bx + 6, y - 61], [bx + 26, y - 53], [bx + 40, y - 34], [bx + 40, y - 18], [bx + 22, y - 15], [bx + 4, y - 28]], { fill: RD, w: 3.6, hatch: { ang: 1.1, side: 1, gap: 3.6, len: 12, w: 1.3 } }); line([[bx - 2, y - 54], [bx + 16, y - 40], [bx + 36, y - 20]], 2.4);
    for (const [dx, dy, r] of [[14, -50, 4.2], [28, -40, 3.8], [8, -38, 3.4], [21, -26, 3.6]]) flat(oval(bx + dx, y + dy, r, r), PAPER, false);
    blob(oval(bx + 43, y - 19, 13, 12), { raw: true, fill: YE, w: 2.8 }); eye(bx + 41, y - 25, 7.5, -.7, -.5, { lash: 0 }); eye(bx + 53, y - 24, 7.5, -.7, -.5, { la: .3 }); line([[bx + 40, y - 13], [bx + 46, y - 11], [bx + 52, y - 14]], 1.8); for (const d of [0, 6]) line([[bx + 50 + d, y - 13], [bx + 58 + d, y - 8], [bx + 60 + d, y - 1]], 1.7);
  }
  function frog(x, y) {
    for (const s of [-1, 1]) { blob([[x + s * 12, y], [x + s * 18, y - 16], [x + s * 31, y - 17], [x + s * 34, y - 5], [x + s * 42, y], [x + s * 26, y + 2]], { fill: YE, w: 2.6 }); }
    blob([[x - 21, y - 2], [x - 24, y - 20], [x - 27, y - 35], [x - 13, y - 44], [x + 13, y - 44], [x + 27, y - 35], [x + 23, y - 18], [x + 20, y - 2], [x, y + 1]], { fill: YE, w: 3, inside: () => { flat(oval(x, y - 6, 14, 14), PAPER, false); }, hatch: { ang: .3, side: 1, gap: 3.6, len: 11, w: 1.1 } });
    eye(x - 13, y - 49, 11, .5, -.5, { la: -.3 }); eye(x + 13, y - 50, 11, .5, -.5, { la: .3 }); line([[x - 20, y - 30], [x - 8, y - 25], [x + 9, y - 25], [x + 22, y - 31]], 2.2); for (const s of [-1, 1]) for (const q of [-4, 0, 4]) tick(x + s * 9, y - 8, x + s * 9 + q, y + 1, 0, 1.6); for (const d of [[-17, -36], [18, -36], [-20, -14]]) tick(x + d[0], y + d[1], x + d[0] + 3, y + d[1] + 1, 0, 3);
  }
  function fish(x, y, rot) {
    g.save(); g.translate(x, y); g.rotate(rot);
    blob([[-24, 0], [-40, -18], [-56, -20], [-48, -4], [-58, 14], [-40, 14]], { fill: YE, w: 2.6, hatch: { ang: .2, side: -1, gap: 4, len: 18, w: 1 } });
    blob([[-10, -16], [-14, -32], [4, -36], [14, -18]], { fill: YE, w: 2.4, hatch: { ang: 1.3, side: -1, gap: 4, len: 12, w: 1 } });
    blob([[-28, 0], [-14, -17], [8, -22], [28, -12], [35, 1], [26, 13], [6, 19], [-14, 13]], { fill: RD, w: 3.2, hatch: { ang: 1.4, side: 1, gap: 4, len: 11, w: 1.2 } });
    for (const q of [[-14, -4], [-6, 5], [-4, -8], [3, 0]]) line([[q[0], q[1] - 4], [q[0] + 4, q[1]], [q[0], q[1] + 4]], 1.5, { amp: .2 });
    blob([[2, 8], [-8, 22], [6, 22], [12, 10]], { fill: YE, w: 2 }); eye(17, -9, 10, .3, .3, { la: -.2, pr: .34 }); blob(oval(35, 3, 4.5, 6), { raw: true, w: 2.4 }); g.restore();
  }
  function snail(x, y) {
    blob([[x - 34, y], [x - 20, y - 9], [x + 12, y - 11], [x + 22, y - 27], [x + 34, y - 27], [x + 37, y - 14], [x + 28, y], [x, y + 1]], { fill: PK, w: 2.8, hatch: { ang: 1.57, side: 1, gap: 3.6, len: 6, w: 1 } });
    blob(oval(x - 3, y - 26, 23, 22), { raw: true, fill: YE, w: 3, hatch: { ang: .5, side: 1, gap: 3.6, len: 12, w: 1.1 } }); spiral(x - 3, y - 26, 20, 2.3, 2.2, 1, 1); line([[x + 25, y - 26], [x + 22, y - 38], [x + 26, y - 44]], 2); line([[x + 32, y - 26], [x + 37, y - 36], [x + 42, y - 40]], 2); eye(x + 25, y - 47, 6.5, .8, 0, {}); eye(x + 42, y - 43, 6.5, .8, 0, {}); line([[x + 26, y - 14], [x + 31, y - 12], [x + 36, y - 16]], 1.6, { amp: .2 });
  }
  function batHang(x, y, k, col) { // (x, y) is where its toes hold on
    g.save(); g.translate(x, y); g.scale(k, k); tick(-4, 0, -5, 12, 0, 2.4); tick(4, 0, 5, 12, 0, 2.4);
    blob([[-9, 10], [9, 10], [14, 30], [10, 50], [-10, 50], [-14, 30]], { w: 2.4 }); for (const s of [-1, 1]) blob([[s * 3, 9], [s * 17, 14], [s * 22, 36], [s * 15, 57], [s * 10, 48], [s * 5, 54], [s * 1, 44]], { fill: col, w: 2.5, hatch: { ang: s > 0 ? .2 : Math.PI - .2, side: 1, gap: 4, len: 9, w: 1.1 } });
    blob(oval(0, 60, 14, 12), { raw: true, fill: col, w: 2.6 }); for (const s of [-1, 1]) blob([[s * 5, 68], [s * 16, 84], [s * 14, 62]], { fill: col, w: 2.2 }); eye(-6, 60, 6.5, .2, .4, { la: Math.PI, lid: 0 }); eye(7, 60, 6.5, .2, .4, { la: Math.PI }); g.restore();
  }
  function batFly(x, y, k, col, rot = 0) {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(k, k);
    for (const s of [-1, 1]) { blob([[s * 8, -6], [s * 22, -24], [s * 40, -26], [s * 58, -8], [s * 50, 2], [s * 42, -2], [s * 34, 9], [s * 26, 2], [s * 16, 11]], { fill: col, w: 2.6, hatch: { ang: 1.57, side: 1, gap: 4.5, len: 9, w: 1 } }); line([[s * 10, -4], [s * 26, -12], [s * 40, -25]], 1.5); line([[s * 24, -12], [s * 34, -4], [s * 35, 7]], 1.3); }
    for (const s of [-1, 1]) blob([[s * 4, -10], [s * 13, -26], [s * 12, -6]], { fill: col, w: 2.2 }); pom(0, 0, 14, col, 2.2); eye(-6, -3, 6.5, .6, .3, { lash: 0 }); eye(7, -3, 6.5, .6, .3, { lash: 0 }); tick(-2, 7, 0, 11, 0, 2, K); tick(4, 7, 3, 11, 0, 2, K); g.restore();
  }

  // ================= the picture =================
  function paint() {
    g.fillStyle = PAPER; g.fillRect(0, 0, 1600, 900);
    // --- flat colour fields: one big scoop of yellow that cups the hero, pale blue on the left
    flat(cr([[-30, -30], [820, -30], [760, 60], [625, 170], [560, 330], [575, 520], [520, 720], [380, 800], [-30, 800]], true), CYL, false);
    flat(cr([[1640, -40], [1120, -40], [985, 30], [905, 150], [890, 300], [935, 440], [1060, 545], [1260, 590], [1640, 560]], true), YE, false);
    // contour sweeps of the vault, all bending round towards the hero
    for (let i = 0; i < 6; i++) line([[620 - i * 20, 720 - i * 14], [560 - i * 24, 430 - i * 10], [640 - i * 26, 190 - i * 26], [790 - i * 12, 20 - i * 26]], 1.2, { amp: 2 });
    for (let i = 0; i < 4; i++) line([[1640, 575 + i * 13], [1290, 612 + i * 13], [1060, 566 + i * 13], [925 - i * 13, 450], [878 - i * 13, 300], [893 - i * 12, 145], [985 - i * 18, 14 - i * 5], [1010 - i * 18, -20]], 1.3, { amp: 2 });
    bricks(560, 560, 7, 5, .05); bricks(905, 600, 5, 5, -.05, .8); bricks(20, 215, 5, 4, .06, .85); bricks(1130, 70, 4, 4, -.1, .8); bricks(1500, 395, 5, 5, .05, .8);

    // --- back row chimneys, thin line
    tube([[650, 800], [668, 600], [640, 480], [655, 360]], t => 17 - 5 * t, { stripe: YE, band: 30, w: 1.9, lines: 1, hw: .8 });
    tube([[900, 800], [925, 640], [900, 560], [918, 500]], t => 20 - 7 * t, { stripe: PK, band: 24, w: 1.9, lines: 1, hw: .8 });
    pom(920, 488, 17, PAPER, 1.6);

    // --- the stairs to nowhere, with a small door
    const st = cr([[628, 292], [700, 262], [760, 214], [808, 160], [862, 104], [905, 78]], false, 3), N = 10; let prev = null;
    const under = []; for (let i = 0; i <= N; i++) { const p = st[Math.floor(i / N * (st.length - 1))]; under.push([p[0] + 14, p[1] + 26 + Math.sin(i * 1.4) * 5]); }
    const top = []; for (let i = 0; i <= N; i++) { const p = st[Math.floor(i / N * (st.length - 1))], q = st[Math.floor(Math.min(1, (i + 1) / N) * (st.length - 1))]; const s = Math.sin(i * 2.3) * 8; top.push([p[0], p[1] + s], [q[0], p[1] + s + 2]); }
    const body = resample(top.concat(under.slice().reverse(), [top[0]]), 3); flat(body, RD); hatch(body, { ang: 1.2, side: 1, gap: 5, len: 14, w: 1.1 }); ink(body, 2.8, { amp: .8 });
    for (let i = 0; i <= N; i++) { const a = top[i * 2], b = top[i * 2 + 1]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 8) continue; const P = cr([[a[0] - 5, a[1] - 3], [(a[0] + b[0]) / 2, a[1] - 1], [b[0] + 2, b[1] - 5], [b[0] + 9, b[1] - 13], [(a[0] + b[0]) / 2 + 8, a[1] - 10], [a[0] + 4, a[1] - 11]], true, 2.5); flat(P, null); ink(P, 2.2, { amp: .5 }); }
    { const rail = []; for (let i = 0; i < N - 1; i += 1) { const a = top[i * 2], h = 40 + 9 * Math.sin(i * 2.7), x = a[0] + 8 + 5 * Math.sin(i * 1.9); line([[a[0] + 12, a[1] - 8], [x + 9, a[1] - h * .5], [x, a[1] - h]], 2.4); rail.push([x, a[1] - h + (i % 2 ? 9 : 0)]); } rail[rail.length - 1] = [882, 40]; const c = rail[0]; line([[c[0] - 10, c[1] + 3], [c[0] - 17, c[1] - 4], [c[0] - 9, c[1] - 10], ...rail], 3); }
    blob([[884, 66], [879, 32], [888, 8], [908, 0], [926, 12], [930, 40], [926, 68], [906, 70]], { fill: YE, w: 2.8 }); blob([[892, 64], [888, 36], [896, 16], [908, 12], [919, 22], [921, 64]], { fill: CY, w: 2.2, hatch: { ang: 0, side: 1, gap: 4, len: 12, w: 1 } }); blob(oval(914, 44, 2.6, 2.6), { raw: true, fill: YE, w: 1.4 });
    batHang(716, 290, .72, CY); batHang(772, 250, .8, RD); batHang(832, 184, .64, CY);

    // --- culvert with somebody in it
    g.save(); g.translate(770, 440); g.rotate(-.06); g.scale(.9, .94); g.translate(-772, -448);
    const cx = 772, cy = 448, ring = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU + 1.7, k = 1 + .05 * Math.sin(a * 2 + 1) + .03 * Math.sin(a * 3); ring.push([cx + Math.cos(a) * 102 * k, cy + Math.sin(a) * 96 * k]); }
    { const P = cr(ring.slice(0, 18), true); trace(P); g.fillStyle = K; g.fill(); for (let i = 0; i < 90; i++) { const a = R(0, TAU), r0 = R(74, 86), l = R(8, 26) * (1 + Math.cos(a - .8) * .7); tick(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * .95, cx + Math.cos(a + .1) * (r0 - l), cy + Math.sin(a + .1) * (r0 - l) * .95, 1, 1.5, PAPER); } }
    eye(cx - 22, cy + 6, 21, .75, -.45, { col: YE, lid: .22, lidCol: K, pr: .42, lash: 0 }); eye(cx + 27, cy + 2, 24, .75, -.45, { col: YE, lid: .16, lidCol: K, pr: .4, lash: 0 });
    for (const [ex, r] of [[cx - 22, 21], [cx + 27, 24]]) for (let i = 0; i < 4; i++) { const a = -2.2 + i * .42; tick(ex + Math.cos(a) * r * 1.02, cy + 4 + Math.sin(a) * r, ex + Math.cos(a) * (r + 13), cy + 4 + Math.sin(a) * (r + 13), 1.5, 2, PAPER); }
    tube(ring, t => 21 + 5 * Math.sin(t * 9), { stripe: CY, band: 38, w: 3.2, lines: 2, bulge: .15, side: -1, hl: .45 });
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .25; blob(oval(cx + Math.cos(a) * 104, cy + Math.sin(a) * 98, 4.5, 4.5), { raw: true, fill: YE, w: 1.7 }); }
    // what it is dribbling
    for (const [dx, l] of [[-34, 34], [-14, 62], [8, 44], [26, 22]]) { const y0 = cy + 88; blob([[cx + dx - 9, y0], [cx + dx + 9, y0], [cx + dx + 5, y0 + l * .5], [cx + dx + 8, y0 + l], [cx + dx, y0 + l + 9], [cx + dx - 8, y0 + l], [cx + dx - 5, y0 + l * .5]], { fill: BR, w: 2.4 }); tick(cx + dx - 3, y0 + 10, cx + dx - 3, y0 + l, 0, 2, PAPER); }
    g.restore();

    // --- the river
    const surf = []; for (let x = 420; x <= 1080; x += 60) surf.push([x, 768 + Math.sin(x * .021) * 5]);
    const riv = cr(surf, false).concat([[1080, 920], [420, 920]]); flat(riv, BR); ink(cr(surf, false), 4);
    for (const [x, y, w, h] of [[560, 822, 44, 13], [716, 860, 54, 14], [905, 838, 42, 12], [820, 800, 30, 7]]) { swirl(x, y, w, h, PAPER, 2.8); swirl(x + 4, y + 4, w, h, K, 1.6); }
    for (let i = 0; i < 44; i++) { const x = R(500, 960), y = R(785, 895), l = R(18, 62); line([[x, y], [x + l * .3, y - R(2, 5)], [x + l * .7, y + R(1, 4)], [x + l, y - 1]], rnd() < .3 ? 2.2 : 1.3, { col: rnd() < .34 ? PAPER : K }); }

    // --- the great spout: one long candy pipe, a loop, a horn, a pour
    const P1 = [[-50, 196], [90, 206], [240, 190], [380, 196], [490, 186], [545, 118], [500, 42], [420, 46], [392, 120], [440, 196], [540, 232], [592, 292], [592, 368]];
    const pr = t => 25 + 7 * Math.sin(t * 17) + (t > .9 ? Math.pow((t - .9) / .1, 1.6) * 30 : 0);
    // pour first, so the horn sits over it
    { const t = tube([[592, 360], [586, 440], [600, 530], [588, 630], [600, 720], [598, 782]], t => 33 - 13 * Math.sin(Math.min(1, t * 1.25) * Math.PI) + 26 * Math.pow(t, 5), { base: BR, w: 4, hatch: 0 });
      const run = (a, b, u, w, col, tw = 0) => { const q = []; for (let s = a; s <= b; s += .02) q.push(t.at(s * t.len, u + tw * Math.sin(s * 9))); ink(cr(q, false, 3), w, { col }); };
      run(.05, .42, -.42, 17, PAPER, .08); run(.47, .53, -.36, 12, PAPER); run(.58, .82, -.42, 14, PAPER, .08); run(.12, .3, .16, 6, PAPER, .05);
      for (const [a, b, u, w] of [[.02, .3, .45, 2.4], [.44, .8, .4, 2.4], [.02, .16, 0, 2]]) run(a, b, u, w, K, .16);
      for (let s = 3; s < t.len; s += R(1.4, 2.6)) { const a = t.at(s, 1), b = t.at(s + 3, 1 - R(.15, .5)); tick(a[0], a[1], b[0], b[1], 0, 1.5); }
      // it lands in thick lazy folds
      for (const [x, y, w, h] of [[602, 776, 66, 17], [594, 754, 51, 15], [602, 734, 38, 13], [594, 717, 27, 10]]) { const Q = oval(x, y, w, h, R(-.08, .08), .05); flat(Q, BR); hatch(Q, { ang: 1.2, side: 1, gap: 4, len: h * .9, w: 1.4, from: .05, to: .95 }); ink(Q, 3.4); line([[x - w * .84, y + h * .05], [x - w * .6, y + h * .45], [x - w * .2, y + h * .62]], 5.5, { col: PAPER }); } }
    tube(P1, pr, { stripe: RD, band: 30, slant: .55, w: 4, lines: 1.8, a: 0, b: .56 }); tube(P1, pr, { stripe: RD, band: 30, slant: .55, w: 4, lines: 1.8, a: .55 });
    { const M = oval(592, 370, 60, 17, 0, .03); flat(M, BR); hatch(M, { ang: 1.57, side: -1, gap: 5, len: 14, w: 1.4 }); ink(M, 4); for (const [x, l] of [[544, 24], [554, 12], [640, 18]]) blob([[x - 5, 374], [x + 5, 374], [x + 4, 374 + l], [x, 380 + l], [x - 4, 374 + l]], { fill: BR, w: 2 }); }
    for (const [x, y] of [[548, 780], [570, 791], [602, 796], [634, 789], [656, 778], [530, 774], [674, 774]]) { const Q = oval(x, y, R(13, 20), R(9, 13)); flat(Q, null); ink(Q, 2.6); tick(x - 6, y - 2, x, y - 6, -1, 1.4); }
    // valve wheels, rivets, notices
    line([[292, 176], [289, 164], [294, 150]], 5); lolly(294, 146, 18, YE, .5); line([[612, 268], [640, 250], [650, 246]], 5); lolly(656, 243, 21, YE, 1.2);
    sign('GLOOP', 462, 251, 13, .12, YE); sign('NOT SOUP', 108, 209, 12, .05, PAPER);

    // --- left bank, a striped bolster
    const cap = (r, L, e) => t => { const d = (1 - t) * L; return d < e ? r * Math.sqrt(Math.max(.02, 1 - Math.pow(1 - d / e, 2))) : r; };
    tube([[-40, 838], [150, 834], [330, 840], [512, 832]], cap(88, 555, 78), { stripe: YE, band: 46, w: 4, lines: 2.4, bulge: .5, hl: .5, gap: 2 });

    // --- THE EDIBLE HILL
    const hillPts = [[-60, 760], [-60, 410], [-14, 340], [56, 306], [130, 292], [215, 288], [300, 300], [376, 334], [424, 388], [438, 446], [424, 482], [400, 494], [412, 516], [452, 540], [500, 584], [512, 640], [488, 668], [456, 656], [462, 700], [474, 748], [200, 764]];
    const H = cr(hillPts, true); // furry silhouette
    const F = [], E = []; for (let i = 0; i < H.length - 1;) { const s = Math.round(R(4, 7.5)), j = Math.min(H.length - 1, i + s), a = H[i], b = H[j], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1, l = a[1] > 735 ? 3 : a[0] > 385 && a[0] < 460 && a[1] > 462 && a[1] < 548 ? R(2, 5) : R(13, 25), tip = [b[0] - dx * .1 + dy / m * l, b[1] - dy * .1 - dx / m * l + 5]; const mid = [a[0] + dx * .35 + dy / m * l * .72, a[1] + dy * .35 - dx / m * l * .72]; F.push(a, mid, tip); E.push([a, mid, tip, b]); i = j; }
    flat(F, RD);
    g.save(); trace(F); g.clip(); // sagging bands, like something iced
    for (let k = 0; k < 6; k++) { const y = 372 + k * 72, up = [], dn = []; for (let x = -40; x <= 520; x += 28) { const s = y + 34 * Math.pow((x - 190) / 190, 2) * (1 - k * .11) + 9 * Math.sin(x * .03 + k * 1.7); up.push([x, s]); dn.push([x, s + 30 + 7 * Math.sin(x * .05 + k)]); } const jag = []; const U = cr(up, false, 9), D = cr(dn, false, 9); U.forEach((p, i) => jag.push([p[0], p[1] + (i % 2 ? 7 : -5) + R(-2, 2)])); const low = D.map((p, i) => [p[0], p[1] + (i % 2 ? 11 : -3) + R(-3, 3)]); flat(jag.concat(low.slice().reverse()), k % 2 ? PAPER : PK, false); for (const e of [jag, low]) for (let i = 0; i + 1 < e.length; i++) tick(e[i][0], e[i][1], e[i + 1][0], e[i + 1][1], i % 2 ? 1.5 : -1.5, 1.7); }
    for (let i = 0; i < 620; i++) { const x = R(-20, 470), y = R(300, 750), e = (x - 190) / 260, dark = x > 260 + 60 * noise(y * .02) || y > 660; if (!dark && rnd() < .55) continue; const l = R(9, 18); tick(x, y, x + e * l * .9 + 2, y + l, e > 0 ? -2.5 : 2.5, 1.35); }
    g.restore();
    for (const e of E) { line([e[0], e[1], e[2]], 3.6, { amp: .3, taper: .15 }); tick(e[2][0], e[2][1], e[3][0], e[3][1], -1.5, 2.6); }
    // the tunnel: a string of bites, each a toothy circle. Layers give a thick, torn rim.
    const eat = (bites, floor) => {
      const teeth = bites.map(b => { const p = [], q = R(0, 800), n = Math.round(b[2] / 5); for (let i = 0; i < n * 8; i++) { const a = i / (n * 8) * TAU, k = b[2] * (1 + .05 * noise(q + a * 1.4)) + 4.6 * Math.abs(Math.sin(a * n / 2)) - 2.5; p.push([Math.cos(a) * k, Math.sin(a) * k]); } return p; });
      const lay = (grow, col, dx = 0, dy = 0) => { g.fillStyle = col; bites.forEach((b, i) => { const k = 1 + grow / b[2]; trace(teeth[i].map(p => [b[0] + p[0] * k + dx, b[1] + p[1] * k + dy])); g.fill(); }); };
      const free = (x, y, i, m) => bites.every((c, j) => j === i || Math.hypot(x - c[0], y - c[1]) > c[2] + m);
      lay(0, CYL); // eats the fur off the silhouette
      g.save(); trace(F); g.clip();
      lay(20, K, 1, -2); lay(15.5, PAPER, 1, -2); // thick torn rim
      bites.forEach((b, i) => { for (let a = 0; a < TAU; a += 7 / b[2]) { const c = Math.cos(a), q = Math.sin(a), r = b[2] + 14; if (!free(b[0] + c * r, b[1] + q * r, i, 12)) continue; const l = R(4, 11); tick(b[0] + c * r, b[1] + q * r - 2, b[0] + c * (r - l), b[1] + q * (r - l), 0, 1.4); } });
      lay(3.6, K); g.restore(); lay(0, CYL);
      g.save(); g.beginPath(); bites.forEach((b, i) => { teeth[i].forEach((p, j) => g[j ? 'lineTo' : 'moveTo'](b[0] + p[0] * .99, b[1] + p[1] * .99)); g.closePath(); }); g.clip();
      if (floor) { bricks(60, 560, 4, 4, .04, .9); bricks(255, 600, 4, 4, .1, .8); }
      g.beginPath(); trace(F); g.clip();
      if (floor) bites.forEach((b, i) => { for (let a = Math.PI * .95; a < TAU + .3; a += 3.6 / b[2]) { const c = Math.cos(a), q = Math.sin(a); let gap = 99; bites.forEach((o, j) => { if (j !== i) gap = Math.min(gap, Math.hypot(b[0] + c * b[2] - o[0], b[1] + q * b[2] - o[1]) - o[2]); }); if (gap < 0) continue; const l = Math.min(1, .15 + gap / 16) * (12 + 14 * Math.max(0, Math.cos(a - 5.2))) * R(.6, 1.2); tick(b[0] + c * (b[2] + 2), b[1] + q * (b[2] + 2), b[0] + c * (b[2] - l) - 2, b[1] + q * (b[2] - l) + 2, 0, 1.7); } });
      g.restore();
    };
    eat([[494, 704, 50], [424, 692, 59], [350, 664, 60], [272, 634, 64], [192, 606, 61], [114, 606, 62], [36, 622, 58], [-34, 640, 56], [388, 622, 34], [232, 560, 37], [78, 556, 32], [318, 716, 27], [150, 664, 28]], true);
    eat([[446, 404, 27], [424, 372, 22]]);
    for (const [x, y, r, c] of [[372, 730, 9, RD], [390, 737, 6, PK], [430, 742, 8, RD], [282, 690, 8, RD], [298, 692, 5, PK], [200, 658, 7, PK], [96, 658, 7, RD], [462, 772, 6, PK], [474, 432, 6, RD], [482, 462, 5, PK]]) pom(x, y, r, c, 1.8);
    snail(176, 288);
    // left bank edge you can stand on, and the old dropping that sprouted
    fringe([[430, 750], [470, 746], [520, 750], [560, 762]], 17);

    // --- frog's perch, one bendy stalk
    tube([[682, 800], [668, 740], [690, 690], [676, 634]], t => 9 - 2 * t, { stripe: RD, band: 13, w: 2.8, lines: 1.4 }); ripple(682, 800, 22);
    blob([[624, 622], [628, 640], [655, 652], [690, 652], [722, 642], [730, 622], [676, 618]], { fill: YE, w: 3, hatch: { ang: 1.57, side: 1, gap: 5, len: 12, w: 1.2 } }); fringe([[618, 622], [650, 618], [690, 623], [734, 619]], 14); frog(676, 618);

    // --- stepping stones
    ripple(762, 812, 48); cube(762, 812, 50, -.05); cube(768, 764, 45, .08);
    ripple(872, 824, 52); cube(850, 824, 46, .05); cube(898, 822, 44, -.07); cube(870, 778, 47, -.1);
    fish(812, 682, -.65); for (const [a, b, c, d] of [[770, 744, 778, 722], [786, 740, 790, 716], [758, 736, 762, 726]]) { tick(a, b, c, d, 1, 5, BR); } for (const [x, y] of [[778, 712], [764, 716], [792, 734], [838, 728]]) blob(oval(x, y, 4, 5), { raw: true, fill: BR, w: 1.7 });

    // --- right bank
    tube([[1640, 836], [1400, 842], [1170, 834], [946, 838]], cap(90, 695, 80), { stripe: YE, band: 46, w: 4, lines: 2.4, bulge: .5, side: -1, hl: .5, gap: 2 });

    machine();
    line([[1181, 846], [1174, 812], [1184, 768]], 7); lolly(1180, 846, 26, RD, .3); sign('NO PLUNGING', 1420, 842, 18, -.03, CY);
    { const P = oval(250, 846, 34, 31); flat(P, CY); ink(P, 3.4); const Q = oval(250, 846, 23, 21); trace(Q); g.fillStyle = K; g.fill(); for (let a = .2; a < TAU; a += .3) tick(250 + Math.cos(a) * 21, 846 + Math.sin(a) * 19, 250 + Math.cos(a) * 13, 846 + Math.sin(a) * 12, 0, 1.5, PAPER); for (const k of [-1, 0, 1]) line([[250 + k * 11, 826 + Math.abs(k) * 4], [252 + k * 12, 846], [250 + k * 10, 866 - Math.abs(k) * 4]], 4.5, { col: PAPER }); }

    // --- ledge on a single stalk
    tube([[1284, 752], [1278, 660], [1204, 560], [1236, 450], [1272, 372]], t => 17 + 9 * Math.pow(t, 4) + 5 * Math.pow(1 - t, 5), { stripe: CY, band: 26, slant: .3, w: 3.6, lines: 1.8 });
    tube([[1640, 388], [1480, 372], [1350, 386], [1220, 370], [1150, 380], [1112, 356]], cap(28, 525, 42), { stripe: RD, band: 30, w: 4, lines: 2, side: -1, bulge: .5 });
    spiral(1128, 372, 13, 1.6, 2.6, -1, 2);
    fringe([[1098, 336], [1124, 352], [1210, 342], [1330, 354], [1470, 344], [1620, 361]], 20);
    exit();
    fringe([[930, 752], [1010, 746], [1150, 750], [1300, 746], [1460, 751], [1620, 746]], 19);

    // --- plants leaning in to look
    pomPlant([[960, 750], [968, 680], [930, 610], [946, 560]], 20, RD, CY, 6);
    pomPlant([[1098, 750], [1118, 670], [1096, 600], [1128, 552]], 22, CY, RD, 6);
    pomPlant([[1582, 352], [1604, 310], [1574, 262], [1590, 222]], 17, RD, CY, 5); pomPlant([[1560, 352], [1558, 330], [1566, 312]], 11, CY, RD, 4);
    pomPlant([[336, 372], [366, 330], [360, 296], [394, 276]], 17, YE, CY, 5); pomPlant([[66, 322], [50, 296], [66, 272], [52, 258]], 13, CY, RD, 4);

    // --- THE TOWER
    const T = [[998, 750, 62, .02], [1062, 751, 56, -.05], [1020, 692, 63, -.05], [1002, 634, 57, .09], [1018, 580, 60, -.06], [1038, 524, 52, .1], [1024, 476, 56, -.09], [1012, 426, 48, .06]];
    for (const c of T) cube(...c);
    hero(1017, 380, 1);
    // fresh: whiffs and flies
    for (const [x, y, s] of [[962, 470, 1], [1084, 520, -1], [968, 600, 1]]) line([[x, y], [x - 8 * s, y - 12], [x + 3 * s, y - 22], [x - 6 * s, y - 36], [x + 1 * s, y - 44]], 2);
    fly(936, 400, 1.05, [[966, 440], [940, 452], [928, 428], [958, 420]]); fly(948, 322, .95, [[905, 372], [922, 340], [908, 318], [900, 338], [926, 346]]); fly(1090, 446, 1, [[1066, 494], [1092, 498], [1104, 474], [1080, 466]]); fly(1072, 262, .9, [[1022, 236], [1046, 222], [1060, 246], [1042, 256], [1040, 236]]);
    g.save(); g.translate(1132, 749); g.scale(1.05, 1.05); beetle(0, 0); g.restore();
    vine();
    batFly(1068, 118, .95, RD, -.12);
    for (const [x, y, r] of [[1008, 170, 7], [985, 128, 10], [960, 98, 6], [1310, 470, 8], [690, 40, 9], [720, 66, 5], [740, 30, 6]]) bubble(x, y, r);
    hud();
  }

  function machine() {
    // conveyor behind
    const vx = 1440, vy = 626;
    // back pipes
    tube([[1640, 470], [1570, 480], [1545, 540], [1560, 600], [1640, 612]], t => 17 + 4 * Math.sin(t * 9), { stripe: RD, band: 20, slant: .4, w: 2.8, lines: 1.3 });
    // bellows
    tube([[1300, 640], [1330, 634], [1372, 630]], 7, { stripe: PAPER, band: 8, w: 2.2 });
    g.save(); g.translate(26, 0);
    { const P = []; for (let i = 0; i <= 5; i++) P.push([1298 + (i % 2 ? 12 : 0) + i, 604 + i * 15]); for (let i = 5; i >= 0; i--) P.push([1262 - (i % 2 ? 10 : 0) - i, 608 + i * 15]); const Q = resample(P.concat([P[0]]), 3); flat(Q, CY); hatch(Q, { ang: 0, side: 1, gap: 4, len: 14, w: 1.1 }); ink(Q, 2.8); for (let i = 0; i <= 5; i++) line([P[i], [(P[i][0] + P[11 - i][0]) / 2, P[i][1] + 5], P[11 - i]], 1.7); blob([[1248, 606], [1250, 595], [1282, 591], [1312, 594], [1312, 606], [1280, 603]], { fill: YE, w: 2.6 }); line([[1282, 592], [1284, 576], [1276, 566]], 4); blob(oval(1276, 562, 7, 7), { raw: true, fill: RD, w: 2.4 }); }
    g.restore();
    // too many funnels
    funnel(1376, 504, 28, 40, -8, RD, [[1392, 570], [1370, 545], [1380, 505]]); funnel(1512, 508, 25, 36, 8, YE, [[1492, 580], [1520, 550], [1512, 510]]); funnel(1444, 484, 34, 44, 6, CY, [[1440, 560], [1454, 525], [1444, 486]]);
    // belly
    const V = blob([[1362, 640], [1370, 580], [1402, 548], [1450, 540], [1500, 552], [1528, 592], [1530, 650], [1506, 700], [1450, 716], [1392, 700]], {
      w: 4, inside: () => { for (const x of [-1, 0, 1]) { const X = vx + 6 + x * 62; flat(cr([[X - 13 + x * -8, 530], [X + 13 + x * -8, 530], [X + 17 + x * 12, 630], [X + 12 + x * -4, 725], [X - 12 + x * -4, 725], [X - 17 + x * 12, 630]], true), x ? RD : CY, false); } }, hatch: [{ ang: .15, side: 1, gap: 4.4, len: 36, w: 1.4, bend: 3 }, { ang: .9, side: 1, gap: 5, len: 24, w: 1.1 }]
    });
    for (let i = 0; i < 7; i++) gumdrop(1386 + i * 21, 572 - Math.sin(i / 6 * Math.PI) * 12, 5.5, i % 2 ? YE : CY);
    gauge(1414, 620, 24, -2.3, YE); gauge(1477, 612, 30, -.7, CY); sign('OOMPH', 1448, 670, 12, -.05, YE);
    // crank
    line([[1532, 640], [1550, 652], [1562, 640]], 6); lolly(1564, 640, 24, RD, .2); line([[1580, 624], [1594, 610]], 5); blob(oval(1596, 606, 8, 8), { raw: true, fill: YE, w: 2.4 });
    // spout
    tube([[1378, 676], [1346, 668], [1330, 682], [1330, 698]], t => 10 + 6 * t, { stripe: CY, band: 12, w: 2.8, lines: 1.2 }); mouth(1330, 699, Math.PI / 2, 17, .3);
    tick(1330, 700, 1331, 712, 0, 6, BR);
    // belt
    const belt = [[1296, 726], [1310, 716], [1400, 720], [1500, 716], [1640, 720], [1640, 744], [1500, 742], [1400, 746], [1310, 742]]; blob(belt, { fill: null, w: 3.4 });
    for (let x = 1312; x < 1610; x += 34) { blob(oval(x, 731, 9, 9), { raw: true, fill: x % 4 ? YE : RD, w: 2.2 }); g.fillStyle = K; g.beginPath(); g.arc(x, 731, 2, 0, TAU); g.fill(); }
    gumdrop(1364, 716, 10, RD); gumdrop(1530, 716, 11, CY); gumdrop(1580, 716, 10, YE); cube(1328, 720, 15, .06, { w: 1.8 });
    for (const [x, y, r] of [[1448, 420, 9], [1464, 408, 5], [1376, 446, 7], [1520, 452, 6], [1434, 402, 5]]) bubble(x, y, r);
  }

  function exit() {
    // glass tube, bell-mouthed; everything inside is on its way up
    const p = [[1318, 280], [1372, 280], [1450, 276], [1520, 238], [1532, 160], [1470, 108], [1404, 80], [1402, 16], [1440, -50]];
    const rf = t => 40 + 5 * Math.sin(t * 12) + (t < .16 ? Math.pow((.16 - t) / .16, 1.7) * 32 : 0);
    // feet
    for (const [x, d] of [[1392, -1], [1478, 1]]) { line([[x, 312], [x + d * 5, 330], [x, 344], [x + d * 12, 348], [x + d * 16, 338]], 6); }
    const t = tube(p, rf, { base: CYL, w: 4.4, hatch: 0 });
    // things in transit
    g.save(); cube(1412, 292, 24, -.35, { w: 2.2 }); g.restore(); cube(1486, 262, 21, .5, { w: 2.2 }); fish2(1528, 182); cube(1452, 112, 19, .8, { w: 2 }); gumdrop(1428, 22, 11, RD);
    for (const [x, y, r] of [[1448, 290, 6], [1510, 222, 7], [1504, 142, 6], [1420, 100, 5], [1452, 2, 6], [1384, 262, 5]]) bubble(x, y, r, PAPER);
    // glass: white streaks, a few follow-the-form flicks, collars
    for (const [a, b, u] of [[.12, .3, -.66], [.34, .42, -.66], [.46, .66, -.66], [.72, .86, -.66], [.2, .27, -.45], [.55, .62, -.45]]) { const q = []; for (let s = a; s <= b; s += .01) q.push(t.at(s * t.len, u)); ink(cr(q, false, 3), 6.5, { col: PAPER }); }
    for (let s = 6; s < t.len; s += R(1.6, 3)) { if (noise(s * .06) < -.2) continue; const a = t.at(s, 1), b = t.at(s + 2, 1 - R(.1, .3)); tick(a[0], a[1], b[0], b[1], 0, 1.2); }
    for (const s of [.22, .5, .76]) { const c = t.cross(s * t.len), d = t.cross(s * t.len + 5); const B = c.concat(d.reverse()); flat(B, RD); ink(B.concat([B[0]]), 2.8); }
    // the mouth, open towards the hero
    { const M = oval(1318, 280, 25, 71, .02, .02); flat(M, PAPER); const I = oval(1321, 280, 18, 60, .02, .02); trace(I); g.fillStyle = K; g.fill(); for (let a = 1.75; a < 4.5; a += .1) tick(1321 + Math.cos(a) * 17, 280 + Math.sin(a) * 58, 1321 + Math.cos(a) * 17 + R(8, 18), 280 + Math.sin(a) * 52, 0, 1.6, PAPER); ink(M, 4.4); ink(I, 2); for (let a = 0; a < TAU; a += .3) tick(1318 + Math.cos(a) * 24, 280 + Math.sin(a) * 69, 1321 + Math.cos(a) * 19, 280 + Math.sin(a) * 61, 0, 1.3); }
    // suction: curls being drawn in
    for (const [y, l, b] of [[232, 84, -12], [262, 128, -8], [296, 116, 8], [322, 70, 7]]) { const x0 = 1290 - l; line([[x0 + 13, y + b * .3], [x0 + 6, y - 7], [x0 - 3, y], [x0 + 8, y + 9], [x0 + l * .5, y + b * .5], [1294, 280 + (y - 280) * .55]], 2.6); }
    // sign
    line([[1190, 348], [1186, 316], [1191, 288]], 5); g.save(); g.translate(1190, 268); g.rotate(-.12); blob([[-32, -16], [12, -18], [12, -28], [40, -2], [13, 24], [12, 14], [-31, 15], [-28, 0]].map(q => q), { fill: RD, w: 3.2, amp: .5 }); g.restore(); text('UP!', 1168, 262, 19, 3.2, -.12);
  }
  function fish2(x, y) { g.save(); g.translate(x, y); g.scale(.55, .55); fish(0, 0, -1.7); g.restore(); }

  function vine() {
    // an old, crusted dropping by the river and what came of it
    cube(500, 751, 32, -.06, { top: CY });
    const s = [[504, 722], [494, 690], [516, 660], [500, 628], [482, 596], [500, 566], [528, 560], [536, 580], [522, 588]];
    tube(s, t => 5.5 - 3 * t, { stripe: CY, band: 11, w: 2.4, lines: 1.1, hl: .4 });
    for (const [x, y, a] of [[494, 692, 2.9], [514, 662, -.4], [498, 628, 3.3], [484, 600, 2.8], [506, 562, -1.4]]) { const c = Math.cos(a), q = Math.sin(a); blob([[x, y], [x + c * 12 - q * 7, y + q * 12 + c * 7], [x + c * 27, y + q * 27], [x + c * 12 + q * 7, y + q * 12 - c * 7]], { fill: YE, w: 2, amp: .4 }); tick(x, y, x + c * 20, y + q * 20, 0, 1.2); }
  }

  function hud() {
    // a paper label tied on with string
    line([[60, -4], [56, 10], [60, 22]], 2.2); line([[290, -4], [296, 8], [290, 20]], 2.2);
    const P = blob([[18, 26], [90, 18], [200, 22], [334, 17], [344, 60], [338, 116], [230, 120], [110, 115], [20, 121], [11, 72]], { w: 3.6 });
    // hearts
    for (let i = 0; i < 3; i++) { const x = 52 + i * 44, y = 47, k = [1, 1.08, .96][i]; const H = blob([[x, y - 9 * k], [x + 8 * k, y - 17 * k], [x + 18 * k, y - 10 * k], [x + 14 * k, y + 4 * k], [x + 2, y + 17 * k], [x - 13 * k, y + 4 * k], [x - 18 * k, y - 9 * k], [x - 9 * k, y - 17 * k]], { fill: i < 2 ? RD : null, w: 2.8, amp: .5 }); hatch(H, { ang: .8, side: i < 2 ? 1 : 0, gap: 3.6, len: i < 2 ? 10 : 40, w: 1.1 }); if (i < 2) tick(x - 11, y - 3, x - 7, y - 11, 1, 2.6, PAPER); }
    text('GUT', 186, 38, 17, 2.8, -.04); line([[238, 48], [258, 42], [276, 50], [300, 46]], 1.8); tick(300, 46, 291, 41, 0, 2); tick(300, 46, 293, 52, 0, 2);
    // the gut: a sagging sausage of eight pockets, five full
    const G = [[26, 88], [80, 96], [150, 88], [220, 96], [300, 88], [326, 92]], t = tube(G, u => 14 + 4.5 * Math.abs(Math.sin(u * Math.PI * 8.0)), { base: PK, w: 3, hatch: 0 });
    for (let i = 0; i <= 8; i++) ink(t.cross(i / 8 * t.len), 2.4, { amp: .3 });
    for (let i = 0; i < 8; i++) { const c = t.at((i + .5) / 8 * t.len, 0); if (i < 5) cube(c[0] - 2, c[1] + 10, 17, R(-.12, .12), { w: 1.8 }); else for (const q of [-4, 0, 4]) tick(c[0] + q - 3, c[1] + 6, c[0] + q + 3, c[1] - 5, 0, 1.1); }
  }

  // paper tooth and dry-ink flecks over everything
  function grain(c) {
    const im = g.getImageData(0, 0, 1600, 900), d = im.data; let s = 99;
    for (let i = 0; i < d.length; i += 4) { s = (s * 1664525 + 1013904223) >>> 0; const r = s >>> 24, dark = d[i] + d[i + 1] + d[i + 2] < 140; let v = (r - 128) * .045; if (!dark && (s & 0xfffff) < 2600) v += 26; d[i] += v; d[i + 1] += v; d[i + 2] += v; }
    g.putImageData(im, 0, 0);
  }

  (window.Frames = window.Frames || {}).works = {
    draw(canvas) {
      canvas.width = 1600; canvas.height = 900; g = canvas.getContext('2d'); seed = 20417;
      for (let i = 0; i < 2048; i++) TAB[i] = rnd() * 2 - 1;
      g.lineJoin = 'round'; paint(); grain();
    }
  };
})();
