// "Pink room": a software oil-paint engine, then one picture painted with it, back to front.
// Every mark is a loaded brush dragged over wet colour: bristles carry paint, pick up what is
// underneath, run dry on the canvas weave, and leave a height map that is lit at the end.
(function () {
  const W = 1600, H = 900;

  function paint(canvas) {
    // ---------- random ----------
    let seed = 90210;
    const rnd = () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const R = (a, b) => a + (b - a) * rnd();
    const pick = a => a[(rnd() * a.length) | 0];
    const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

    // ---------- canvas ----------
    const N = W * H;
    const pr = new Float32Array(N), pg = new Float32Array(N), pb = new Float32Array(N);
    const ht = new Float32Array(N), tooth = new Float32Array(N);
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const over = ((x >> 2) + (y >> 2)) & 1;
      const a = Math.abs(Math.sin(x * 0.785)), b = Math.abs(Math.sin(y * 0.785));
      const t = (over ? a : b) * 0.55 + rnd() * 0.45;
      tooth[i] = t; ht[i] = t * 0.5;
      pr[i] = 226 + t * 8; pg[i] = 188 + t * 8; pb[i] = 174 + t * 8;
    }

    // ---------- the brush ----------
    const PX = new Float32Array(6000), PY = new Float32Array(6000);
    const B = 260;
    const bl = new Float32Array(B), bh = new Float32Array(B), bs = new Float32Array(B), be = new Float32Array(B);
    const cr = new Float32Array(B), cg = new Float32Array(B), cb = new Float32Array(B);
    function stroke(pts, w, col, o) {
      o = o || {};
      let n = 0;
      const step = 0.8;
      for (let k = 0; k < pts.length - 1; k++) {
        const ax = pts[k][0], ay = pts[k][1], dx = pts[k + 1][0] - ax, dy = pts[k + 1][1] - ay;
        const m = Math.max(1, Math.round(Math.hypot(dx, dy) / step));
        for (let q = 0; q < m && n < 5999; q++, n++) { PX[n] = ax + dx * q / m; PY[n] = ay + dy * q / m; }
      }
      if (n < 3) return;
      const nb = clamp(Math.ceil(w / 0.72), 3, B);
      const load = o.load == null ? 1.15 : o.load, dry = (o.dry == null ? 0.003 : o.dry) * step;
      const alpha = o.alpha == null ? 0.93 : o.alpha, pickup = o.pick == null ? 0.012 : o.pick;
      const v = o.v == null ? 11 : o.v, body = o.body == null ? 1 : o.body, wv = o.wv == null ? 0.12 : o.wv;
      const rag = Math.min(o.rag == null ? w * 0.45 : o.rag, n * step * 0.3) / step;
      let a1 = 0, a2 = 0;
      for (let j = 0; j < nb; j++) {
        a1 = a1 * 0.55 + (rnd() - 0.5) * 1.5; a2 = a2 * 0.8 + (rnd() - 0.5) * 0.9;
        const u = (j + 0.5) / nb * 2 - 1, tint = (a1 * 0.7 + a2) * v;
        cr[j] = col[0] + tint; cg[j] = col[1] + tint * 0.95; cb[j] = col[2] + tint * 0.9;
        bl[j] = a1 * 0.28 - Math.pow(Math.abs(u), 5) * 0.28;
        bh[j] = body * (0.75 + a1 * 0.75 + (Math.abs(u) > 0.78 ? 0.55 : 0));
        const round = (1 - Math.sqrt(1 - u * u * 0.96)) * w * 0.34 / step;
        bs[j] = round + rnd() * rag * 0.5; be[j] = n - round - rnd() * rag;
      }
      const ph = rnd() * 9, fr = 0.012 + rnd() * 0.012;
      const sm = Math.max(3, Math.min(10, w * 0.3)) | 0;
      for (let s = 0; s < n; s++) {
        const i0 = s < sm ? 0 : s - sm, i1 = s + sm >= n ? n - 1 : s + sm;
        let tx = PX[i1] - PX[i0], ty = PY[i1] - PY[i0];
        const l = Math.sqrt(tx * tx + ty * ty) || 1; tx /= l; ty /= l;
        const hw = w * 0.5 * (1 + wv * (Math.sin(s * fr + ph) + 0.6 * Math.sin(s * fr * 2.7 + ph * 3)));
        const x0 = PX[s], y0 = PY[s], sl = load - s * dry, dab = s > n - 7 ? 0.5 : 0;
        for (let j = 0; j < nb; j++) {
          if (s < bs[j] || s > be[j]) continue;
          const off = ((j + 0.5) / nb * 2 - 1) * hw;
          const x = (x0 - ty * off) | 0, y = (y0 + tx * off) | 0;
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          const i = y * W + x;
          let c = (sl + bl[j] - tooth[i] * 0.85) * 3.2;
          if (c <= 0) continue;
          c = (c > 1 ? 1 : c) * alpha;
          const r = pr[i], g = pg[i], b = pb[i];
          pr[i] = r + (cr[j] - r) * c; pg[i] = g + (cg[j] - g) * c; pb[i] = b + (cb[j] - b) * c;
          cr[j] += (r - cr[j]) * pickup; cg[j] += (g - cg[j]) * pickup; cb[j] += (b - cb[j]) * pickup;
          const hn = bh[j] + dab + ht[i] * 0.33 + tooth[i] * 0.12;
          ht[i] += (hn - ht[i]) * c * 0.8;
        }
      }
    }

    // ---------- shapes ----------
    // Catmull-Rom through hand-placed points, with a slow hand tremor.
    function curve(p, closed, wob) {
      const out = [], n = p.length, m = closed ? n : n - 1, w = wob == null ? 2 : wob;
      const q1 = rnd() * 9, q2 = rnd() * 9;
      for (let k = 0; k < m; k++) {
        const g = d => closed ? p[(k + d + n) % n] : p[clamp(k + d, 0, n - 1)];
        const a = g(-1), b = g(0), c = g(1), d = g(2);
        const len = Math.hypot(c[0] - b[0], c[1] - b[1]), s = Math.max(2, Math.ceil(len / 9));
        for (let i = 0; i < s; i++) {
          const t = i / s, t2 = t * t, t3 = t2 * t;
          const f = e => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t2 + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t3);
          const x = f(0), y = f(1);
          out.push([x + w * (Math.sin(y * 0.043 + q1) + 0.6 * Math.sin(x * 0.09 + q2)), y + w * (Math.sin(x * 0.047 + q2) + 0.6 * Math.sin(y * 0.083 + q1))]);
        }
      }
      if (!closed) out.push(p[n - 1].slice());
      return out;
    }
    const blob = (cx, cy, rx, ry, lump, n) => {
      const p = []; n = n || 10;
      const a0 = rnd() * 6;
      for (let i = 0; i < n; i++) {
        const a = a0 + i / n * Math.PI * 2, k = 1 + (rnd() - 0.5) * (lump == null ? 0.12 : lump);
        p.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
      }
      return curve(p, true, Math.min(2, rx * 0.03));
    };
    // A four-sided slab with blunt corners.
    const slab = (a, b, c, d, wob) => {
      const p = [], q = [a, b, c, d];
      for (let k = 0; k < 4; k++) {
        const s = q[k], e = q[(k + 1) % 4], L = Math.hypot(e[0] - s[0], e[1] - s[1]), t = Math.min(0.2, 7 / L);
        for (const u of [t, 0.5, 1 - t]) p.push([s[0] + (e[0] - s[0]) * u + (u === 0.5 ? R(-1, 1) * L * 0.012 : 0), s[1] + (e[1] - s[1]) * u + (u === 0.5 ? R(-1, 1) * L * 0.012 : 0)]);
      }
      return curve(p, true, wob == null ? 1.5 : wob);
    };
    const rect = (x, y, w, h, wob) => slab([x, y], [x + w, y], [x + w, y + h], [x, y + h], wob);
    function inside(poly, x, y) {
      if (typeof poly === 'function') return poly(x, y);
      let c = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[i], b = poly[j];
        if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
      }
      return c;
    }
    // Fill with a rough weave of short loaded strokes that stop where the form stops.
    // cols: array of colours, or fn(x, y) -> colour.
    function fill(poly, cols, o) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of o.box || poly) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      x0 = Math.max(x0, -10); y0 = Math.max(y0, -10); x1 = Math.min(x1, W + 10); y1 = Math.min(y1, H + 10);
      const w = o.w, len = o.len, sp = o.sp || 0.62, g = Math.sqrt(w * len) * sp, list = [];
      for (let y = y0 + g * 0.3; y < y1 + g * 0.3; y += g) for (let x = x0 + g * 0.3; x < x1 + g * 0.3; x += g) list.push([x + R(-0.5, 0.5) * g, y + R(-0.5, 0.5) * g]);
      for (let i = list.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0, t = list[i]; list[i] = list[j]; list[j] = t; }
      const pad = w * 0.36;
      for (const [x, y] of list) {
        if (o.keep && rnd() > o.keep) continue;
        if (!inside(poly, x, y)) continue;
        const a = (typeof o.dir === 'function' ? o.dir(x, y) : o.dir || 0) + R(-1, 1) * (o.spread == null ? 0.4 : o.spread) + (rnd() < (o.cross == null ? 0.25 : o.cross) ? 1.4 : 0);
        const L = len * R(0.6, 1.25), bend = R(-0.35, 0.35), pts = [];
        const run = sgn => {
          let ang = a, px = x, py = y, r = [];
          for (let d = 0; d < L / 2; d += 6) {
            px += Math.cos(ang) * 6 * sgn; py += Math.sin(ang) * 6 * sgn; ang += bend * 6 / L * sgn;
            if (!inside(poly, px + Math.cos(ang) * pad * sgn, py + Math.sin(ang) * pad * sgn)) break;
            if (o.tight && (!inside(poly, px - Math.sin(ang) * pad, py + Math.cos(ang) * pad) || !inside(poly, px + Math.sin(ang) * pad, py - Math.cos(ang) * pad))) break;
            r.push([px, py]);
          }
          return r;
        };
        const f = run(1), b = run(-1);
        for (let i = b.length - 1; i >= 0; i--) pts.push(b[i]);
        pts.push([x, y]); for (const p of f) pts.push(p);
        if (pts.length < 2) continue;
        stroke(pts, w * R(0.7, 1.2), typeof cols === 'function' ? cols(x, y) : pick(cols), o);
      }
    }
    // The slow black line: reloaded every so often, swelling, breaking where the brush runs out.
    function line(p, w, col, o) {
      o = Object.assign({ load: 1.6, dry: 0.0028, v: 8, wv: 0.3, body: 1.35, pick: 0.0012, rag: w * 0.6 }, o);
      if (w >= 11) w *= 1.18;
      const every = o.every || 230;
      let part = [p[0]], L = 0, lim = every * R(0.6, 1.2);
      for (let k = 1; k < p.length; k++) {
        part.push(p[k]); L += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]);
        if (L > lim || k === p.length - 1) { if (part.length > 1) stroke(part, w * R(0.85, 1.15), col, o); part = p.slice(Math.max(0, k - 1), k + 1); L = 0; lim = every * R(0.7, 1.2); }
      }
    }
    const ring = (poly, w, col, o) => { const p = poly.concat(poly.slice(0, 3)); const k = (rnd() * poly.length) | 0; line(p.slice(k).concat(p.slice(3, k + 4)), w, col, o); };
    // wet colour dragged back over the line, the way a contour gets corrected
    const cutback = (poly, cols, w, keep) => fill(poly, cols, { w, len: w * 2.6, spread: 1.5, sp: 0.8, keep: keep || 0.3, load: 1.0, dry: 0.008, pick: 0.02 });
    const mark = (pts, w, col, o) => stroke(curve(pts, false, 0.8), w, col, Object.assign({ load: 1.3 }, o));
    const dab = (x, y, w, col, a, L) => { a = a == null ? 0.4 : a; L = L || w * 0.7; stroke([[x - Math.cos(a) * L / 2, y - Math.sin(a) * L / 2], [x + Math.cos(a) * L / 2, y + Math.sin(a) * L / 2]], w, col, { load: 1.6, rag: 1, wv: 0.05, body: 1.4 }); };
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

    // ---------- palette ----------
    const BLK = [34, 27, 30], DRED = [112, 20, 26], CAD = [204, 42, 34], CAD2 = [222, 66, 48];
    const SAL = [232, 140, 124], FLESH = [238, 170, 152], PALE = [243, 200, 184], ROSE = [214, 112, 106], DIRT = [224, 212, 200], WHT = [243, 235, 222];
    const GRY = [160, 150, 146], GG = [128, 138, 114], GG2 = [104, 116, 98], GG3 = [156, 160, 132];
    const TEAL = [72, 124, 124], TEAL2 = [92, 144, 140], TEAL3 = [54, 100, 104], OCH = [212, 156, 52], OCH2 = [230, 182, 84], OCH3 = [176, 116, 36];
    const POO = [124, 62, 46], POO2 = [104, 46, 38], POO3 = [146, 82, 58];

    const all = rect(-30, -30, W + 60, H + 60, 0);
    const heroX = 1078, heroFoot = 392;

    // ================= 1. THE WALL =================
    fill(all, [SAL, ROSE, CAD2, SAL, FLESH], { w: 46, len: 150, dir: 0.5, spread: 0.9, sp: 0.75, dry: 0.004, load: 1.1 });
    // first thoughts, soon half buried
    ring(blob(760, 330, 190, 170), 13, DRED);
    line(curve([[60, 420], [150, 240], [330, 210], [470, 380], [500, 700]], false), 14, BLK);
    line(curve([[1190, 0], [1194, 120], [1188, 250]], false), 9, DRED);
    const wall = (x, y) => {
      const d = Math.hypot((x - 1050) / 1.5, y - 280), low = clamp((y - 330) / 400 + 0.18 * Math.sin(x * 0.006) + clamp((Math.abs(x - 1000) - 380) / 1000, 0, 0.6), 0, 1);
      const k = rnd(), base = mix(mix(PALE, FLESH, 0.55), mix(SAL, ROSE, 0.25), low);
      if (d < 270 && k < 1.15 - d / 270) return mix(base, pick([WHT, DIRT, WHT]), R(0.6, 1));
      if (k < 0.035) return pick([GRY, DIRT]);
      if (k < 0.05 + low * 0.07) return mix(base, CAD2, 0.6);
      return mix(base, pick([SAL, PALE, FLESH, ROSE, DIRT]), R(0.1, 0.6));
    };
    fill(all, wall, { w: 38, len: 96, dir: (x, y) => 0.3 + Math.sin(x * 0.005) * 0.9 + Math.cos(y * 0.007) * 0.7, spread: 0.5, sp: 0.62, dry: 0.0065, load: 1.1, pick: 0.02, keep: 0.94 });
    fill(all, wall, { w: 24, len: 66, dir: (x, y) => 1.1 + Math.sin(x * 0.006 + 2) * 0.8, spread: 0.6, sp: 0.95, dry: 0.009, load: 1.0, pick: 0.03 });

    // loose brick grid scrawled on the pink, left of the culvert and running behind things
    const scrawl = (x0, y0, cols, rows, bw, bh2, w) => {
      for (let r = 0; r <= rows; r++) line(curve([[x0 + R(-12, 12), y0 + r * bh2 + R(-4, 4)], [x0 + cols * bw * 0.5, y0 + r * bh2 + R(-6, 6)], [x0 + cols * bw + R(-14, 14), y0 + r * bh2 + R(-4, 4)]], false), w, pick([CAD, CAD, DRED]), { load: 1.12, dry: 0.0028 });
      for (let r = 0; r < rows; r++) for (let c = 0; c <= cols; c++) {
        const x = x0 + (c + (r % 2) * 0.5) * bw + R(-5, 5); if (x > x0 + cols * bw + 8) continue;
        mark([[x, y0 + r * bh2 + 2], [x + R(-4, 4), y0 + (r + 1) * bh2 - 2]], w, pick([CAD, CAD, DRED]), { load: 1.15, dry: 0.004 });
      }
    };
    scrawl(880, 356, 3, 8, 62, 45, 8);
    fill(rect(860, 340, 250, 390), wall, { w: 26, len: 64, dir: 0.9, keep: 0.42, sp: 0.8, dry: 0.009, load: 1.05 });

    // clock with nothing on it
    {
      const c = blob(640, 128, 60, 58, 0.06);
      fill(c, [DIRT, WHT, PALE, DIRT], { w: 18, len: 42, dir: 0.8, tight: true });
      ring(c, 13, BLK);
      mark([[640, 130], [612, 100]], 9, BLK); mark([[640, 130], [676, 140]], 10, BLK); dab(640, 130, 13, BLK);
    }

    // ================= 2. CULVERT =================
    {
      const cx = 725, cy = 432, out = blob(cx, cy, 172, 162, 0.05, 12), inn = blob(cx + 2, cy + 6, 116, 108, 0.05, 11);
      fill(out, [CAD, CAD2, ROSE, DRED, SAL], { w: 24, len: 50, dir: (x, y) => Math.atan2(y - cy, x - cx) + 1.57, spread: 0.25, tight: true });
      fill(inn, [BLK, BLK, [50, 34, 38], [64, 30, 34]], { w: 30, len: 70, dir: 0.6, spread: 0.8, sp: 0.42, load: 1.4 });
      ring(out, 15, BLK); ring(inn, 15, BLK);
      cutback(out, (x, y) => Math.hypot(x - cx, y - cy) > 134 ? pick([CAD, CAD2, ROSE]) : BLK, 17, 0.28);
      for (const [x, y, l] of [[668, 594, 60], [690, 600, 24], [772, 596, 84], [790, 590, 34]]) mark([[x, y - 12], [x + 2, y + l * 0.5], [x + 1, y + l]], 8, pick([CAD, DRED]), { load: 1.25, dry: 0.007 });
      for (let i = 0; i < 15; i++) {
        const a = i / 15 * 6.283 + R(-0.05, 0.05), c = Math.cos(a), s = Math.sin(a);
        mark([[cx + c * 122, cy + 4 + s * 114], [cx + c * 164, cy + s * 154]], 9, BLK, { dry: 0.006 });
        const b = a + 0.2; mark([[cx + Math.cos(b - 0.07) * 150, cy + Math.sin(b - 0.07) * 141], [cx + Math.cos(b + 0.09) * 150, cy + Math.sin(b + 0.09) * 141]], 9, PALE, { load: 0.95 });
      }
      // the watcher
      for (const [ex, ey, r] of [[686, 438, 31], [752, 430, 35]]) {
        const e = blob(ex, ey, r, r * 0.92, 0.08, 8);
        fill(e, [WHT, DIRT, WHT], { w: 13, len: 26, dir: 0.4, tight: true, sp: 0.5 });
        dab(ex + 11, ey - 5, 20, BLK, 1.4, 16); dab(ex + 15, ey - 12, 5, WHT, 0.2, 4);
        const lid = curve([[ex - r - 4, ey - 4], [ex - r * 0.5, ey - r * 0.75], [ex + r * 0.3, ey - r * 0.86], [ex + r + 4, ey - 10]], false, 0.6);
        stroke(lid, 17, SAL, { load: 1.4 }); mark([[ex - r - 4, ey + 3], [ex, ey - r * 0.42], [ex + r + 4, ey - 4]], 6, DRED);
        mark([[ex - r * 0.7, ey + r * 0.75], [ex, ey + r + 1], [ex + r * 0.7, ey + r * 0.7]], 5, ROSE);
      }
    }

    // ================= 3. FLOOR AND POOL =================
    const FL = 726;
    const X0 = 482, X1 = 962;
    const floorCol = (x, y) => mix(DRED, pick([CAD, CAD, ROSE, [150, 34, 32], DRED]), clamp(1.05 - (y - FL) / 260, 0.25, 0.9));
    for (const [a, b] of [[-30, X0 + 30], [X1 - 24, 670]]) {
      fill(rect(a, FL, b, 220), floorCol, { w: 34, len: 100, dir: 0.05, spread: 0.3 });
      fill(rect(a, FL + 1, b, 25), [PALE, DIRT, FLESH, WHT], { w: 17, len: 90, dir: 0, spread: 0.06, cross: 0, sp: 0.5 });
    }
    fill(rect(X0 - 4, 742, X1 - X0 + 8, 190), [CAD, DRED, CAD], { w: 26, len: 70, dir: 0 });
    const water = rect(X0 + 16, 758, X1 - X0 - 32, 122, 2);
    fill(water, [TEAL, TEAL, mix(TEAL, TEAL3, 0.5), mix(TEAL, TEAL2, 0.6)], { w: 28, len: 130, dir: 0, spread: 0.06, cross: 0, sp: 0.42, load: 1.3 });
    fill(rect(X0 + 20, 758, X1 - X0 - 40, 20), [TEAL2, GG3, TEAL2], { w: 13, len: 90, dir: 0, spread: 0.05, cross: 0, sp: 0.5 });
    const rim = [[X0 + 2, 722], [X0 + 6, 800], [X0 + 6, 878], [X0 + 40, 886], [720, 888], [X1 - 40, 886], [X1 - 6, 878], [X1 - 6, 800], [X1 - 2, 722]];
    line(curve(rim, false), 19, CAD2, { load: 1.8 });
    line(curve([[X0 - 10, 722], [X0 - 8, 800], [X0 - 10, 905]], false), 11, BLK); line(curve([[X1 + 10, 722], [X1 + 7, 810], [X1 + 10, 905]], false), 11, BLK);
    for (const [a, b] of [[-20, X0 - 8], [X1 + 8, 1620]]) {
      line(curve([[a, FL - 1], [(a + b) / 2, FL + 2], [b, FL - 1]], false), 13, BLK, { dry: 0.0012 });
      line(curve([[a, FL + 30], [(a + b) / 2, FL + 27], [b, FL + 31]], false), 9, BLK, { dry: 0.0016 });
    }
    // a few bricks, no more than it needs
    for (const [x, y, w] of [[60, 806, 120], [214, 802, 110], [130, 856, 124], [1040, 806, 116], [1190, 850, 120], [1330, 804, 126], [1486, 852, 110]]) {
      const b = rect(x, y - 18, w, 38); fill(b, [CAD, CAD2, CAD], { w: 17, len: 50, dir: 0, tight: true, sp: 0.55 }); ring(b, 9, BLK); cutback(b, [CAD, DRED], 13, 0.35);
    }

    // ================= 4. BRICK PILLAR, LEDGE, EXIT PIPE =================
    {
      const pil = rect(1424, 440, 220, 290);
      fill(pil, [DIRT, PALE, FLESH, GRY], { w: 26, len: 60, dir: 1.3 });
      for (let r = 0; r < 6; r++) for (let c = -1; c < 3; c++) {
        const x = 1428 + c * 82 + (r % 2) * 40, y = 446 + r * 47, b = rect(Math.max(1430, x), y, Math.max(20, x + 72 - Math.max(1430, x)), 38, 1.4);
        if (x + 72 < 1450) continue;
        fill(b, [CAD, CAD, CAD2, ROSE, DRED], { w: 15, len: 40, dir: 0.1, tight: true, sp: 0.55 });
        ring(b, 6, BLK); mark([[Math.max(1430, x) + 10, y + 10], [x + 48, y + 9]], 6, FLESH, { load: 1 });
      }
      line(curve([[1422, 438], [1426, 560], [1421, 724]], false), 13, BLK);
      // plank ledge, studded with nails
      const top = slab([1206, 366], [1630, 362], [1630, 392], [1216, 394]), face = slab([1212, 392], [1630, 390], [1630, 440], [1220, 444]);
      fill(face, [ROSE, POO3, SAL, ROSE, GRY], { w: 18, len: 90, dir: 0, spread: 0.1, cross: 0.02, tight: true });
      fill(top, [WHT, DIRT, PALE, DIRT], { w: 15, len: 90, dir: 0, spread: 0.1, cross: 0.02, tight: true });
      ring(face, 12, BLK); ring(top, 12, BLK); cutback(face, [ROSE, SAL], 11, 0.12);
      for (let i = 0; i < 8; i++) { const x = 1240 + i * 48 + R(-6, 6), y = 416 + R(-5, 5); dab(x, y, 11, BLK); dab(x - 2, y - 3, 4, DIRT); }
      mark([[1300, 430], [1370, 427], [1440, 431]], 4, DRED); mark([[1470, 404], [1540, 406]], 4, DRED);
    }
    {
      // the way out: a fat pipe, mouth toward the tower, going up through the ceiling
      const body = curve([[1376, 198], [1430, 190], [1452, 170], [1448, 90], [1450, -30], [1580, -30], [1584, 90], [1582, 210], [1566, 306], [1500, 354], [1376, 356]], true, 2);
      const dir = (x, y) => y > 210 && x < 1500 ? 0 : 1.55;
      fill(body, (x, y) => { const t = x < 1470 && y > 230 ? (y - 200) / 150 : (x - 1450) / 130; return t < 0.22 ? pick([DIRT, PALE]) : t < 0.5 ? pick([GRY, DIRT, FLESH]) : t < 0.8 ? pick([GRY, [132, 124, 122], ROSE]) : pick([[112, 100, 100], GRY]); }, { w: 25, len: 80, dir, spread: 0.2, cross: 0.06, tight: true, sp: 0.55 });
      ring(body, 15, BLK); cutback(body, [GRY, DIRT, FLESH], 18, 0.16);
      const lip = blob(1366, 276, 52, 92, 0.05, 11), hole = blob(1361, 278, 33, 69, 0.05, 10);
      fill(lip, [CAD, CAD2, SAL, CAD], { w: 17, len: 40, dir: (x, y) => Math.atan2(y - 276, x - 1366) + 1.57, spread: 0.2, tight: true, sp: 0.5 });
      ring(lip, 12, BLK);
      fill(hole, [BLK, [54, 30, 34]], { w: 18, len: 44, dir: 1.5 }); ring(hole, 9, BLK);
      for (let i = 0; i < 4; i++) mark([[1344, 246 + i * 26], [1382, 243 + i * 26]], 7, OCH2, { load: 1.1 });
      mark([[1346, 228], [1343, 336]], 6, OCH3); mark([[1384, 226], [1384, 334]], 6, OCH3);
      // collar, bolts, the arrow somebody painted
      const col = rect(1432, 118, 168, 36); fill(col, [CAD, CAD2, ROSE], { w: 15, len: 60, dir: 0, spread: 0.1, cross: 0, tight: true, sp: 0.5 }); ring(col, 11, BLK);
      for (const x of [1454, 1496, 1538, 1580]) dab(x, 136, 10, BLK);
      line(curve([[1516, 286], [1518, 240], [1514, 192]], false), 17, CAD, { load: 1.9 }); mark([[1512, 184], [1484, 226]], 17, CAD, { load: 1.9 }); mark([[1514, 184], [1546, 224]], 17, CAD, { load: 1.9 });
      mark([[1470, 20], [1468, 100]], 12, WHT, { load: 1 });
    }

    // ================= 5. THE MOUND, BITTEN THROUGH =================
    {
      const m = curve([[-30, 760], [-40, 560], [-6, 440], [54, 356], [126, 318], [176, 326], [220, 296], [290, 306], [344, 356], [376, 440], [392, 560], [388, 660], [384, 760]], true, 3);
      const cut = FL - 7, box = [[-20, 280], [430, cut]];
      const bites = [], nib = [[346, 322, 44], [388, 388, 46], [398, 462, 34]];
      const path = curve([[-20, 556], [80, 560], [180, 590], [280, 640], [420, 662]], false, 0);
      let run = 99;
      for (let i = 1; i < path.length; i++) {
        run += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
        const [x, y] = path[i]; bites.push([x, y, 36, 0]);
        if (run > 80) { run = 0; bites.push([x + R(-5, 5), y - 33 + R(-9, 9), R(45, 52), 1], [x + 34, y + 27 + R(-6, 6), R(42, 49), 2]); }
      }
      const inU = (l, g) => (x, y) => { for (const b of l) { const dx = x - b[0], dy = y - b[1], r = b[2] + g; if (dx * dx + dy * dy < r * r) return true; } return false; };
      const inM = (x, y) => y < cut && inside(m, x, y), T = inU(bites, 0), T2 = inU(bites, 22), Nb = inU(nib, 0), Nb2 = inU(nib, 22);
      fill((x, y) => inside(m, x, y) && y < FL - 2, (x, y) => { const t = (x * 0.45 + y - 350) / 400; return mix(t < 0.15 ? pick([GG3, DIRT, GG3]) : t < 0.5 ? pick([GG, GG3, GG, GG2]) : pick([GG2, GG, GG2, [84, 92, 80]]), pick([GRY, ROSE, GG]), R(0, 0.22)); }, { w: 30, len: 70, box: [[-20, 280], [430, 740]], dir: (x, y) => Math.atan2(y - 760, x - 190) + 1.57, spread: 0.45, sp: 0.46, tight: true });
      for (let i = 0; i < 90; i++) { const x = R(8, 370), y = R(330, 715); if (!inM(x, y) || !inM(x + 16, y - 10)) continue; mark([[x - 9, y + 6], [x, y - 6], [x + 11, y - 1]], R(7, 12), pick([GG2, [76, 84, 72], GG3, GG3, [84, 92, 78]]), { load: 1.05 }); }
      // the raw inside of it, a thick pale rind of flesh, then the dark
      const both = (x, y) => inM(x, y) && (T2(x, y) || Nb2(x, y));
      fill(both, [FLESH, PALE, SAL, FLESH], { box, w: 13, len: 24, dir: 0.7, spread: 1, sp: 0.46, load: 1.4 });
      // edges = arcs of each bite that no other bite has swallowed
      const arcs = (l, g, w, c, keep, o) => {
        const U = inU(l, g - 1.2);
        for (const b of l) { let r = []; const a0 = 0.3; for (let k = 0; k <= 64; k++) { const a = a0 + k / 64 * 6.2832, x = b[0] + Math.cos(a) * (b[2] + g), y = b[1] + Math.sin(a) * (b[2] + g); if (k < 64 && keep(x, y) && !U(x, y)) r.push([x, y]); else { if (r.length > 1) line(r, w, c, o); r = []; } } }
      };
      arcs(bites, 22, 11, BLK, (x, y) => inM(x, y) && !Nb(x, y)); 
      arcs(nib, 22, 10, BLK, (x, y) => inM(x, y) && !T2(x, y));
      fill((x, y) => inM(x, y) && T(x, y), (x, y) => x > 330 || x < 16 ? pick([[142, 34, 34], DRED, [150, 44, 40]]) : pick([[82, 22, 28], [64, 22, 28], [96, 24, 30], DRED]), { box, w: 22, len: 56, dir: 0.2, spread: 0.6, sp: 0.42, load: 1.35 });
      fill((x, y) => x > 300 && x < 440 && y < 520 && Nb(x, y), wall, { box: [[300, 290], [440, 520]], w: 18, len: 40, dir: 1.1, sp: 0.42, load: 1.35 });
      arcs(bites, 0, 8, DRED, inM); arcs(nib, 0, 10, BLK, inM);
      // the mound's own outline, only where nobody has eaten it
      let r = [];
      for (const p of m.concat([m[0]])) { if (p[1] < cut && p[0] > -12 && !Nb(p[0], p[1]) && !T(p[0], p[1])) r.push(p); else { if (r.length > 2) line(r, 15, BLK); r = []; } }
      if (r.length > 2) line(r, 15, BLK);
      fill((x, y) => inside(m, x, y) && y < cut - 10 && !T2(x, y) && !Nb2(x, y), [GG, GG3, GG2], { box, w: 19, len: 48, dir: 0.9, spread: 1.4, sp: 0.8, keep: 0.22, load: 1.05, dry: 0.008 });
      for (const [x, y, w] of [[402, 712, 14], [424, 717, 10], [398, 696, 9]]) { dab(x, y, w + 5, BLK, 0.3); dab(x, y, w, pick([GG3, FLESH]), 0.3); }
    }

    // ================= 6. CUBES =================
    // front face, a lid that catches the light, a dark side
    function cube(x, y, s, tilt, big) {
      const c = Math.cos(tilt), n = Math.sin(tilt), P = (a, b) => [x + a * c - b * n, y + a * n + b * c];
      const h = s * 0.92, dx = s * 0.24, dy = -s * 0.2, k = s / 70;
      const bow = s * 0.045;
      const front = curve([P(-s * 0.42, -h), P(0, -h - bow * 0.4), P(s * 0.42, -h), P(s / 2 + 1, -h * 0.84), P(s * 0.47, -h * 0.66), P(s / 2 + bow, -h * 0.5), P(s * 0.47, -h * 0.34), P(s / 2 + bow, -h * 0.14), P(s * 0.42, 0), P(0, bow * 0.4), P(-s * 0.42, 0), P(-s / 2 - bow, -h * 0.16), P(-s * 0.46, -h * 0.34), P(-s / 2 - bow, -h * 0.5), P(-s * 0.46, -h * 0.67), P(-s / 2 - bow * 0.5, -h * 0.85)], true, 0.8);
      const lid = slab(P(-s / 2 + dx, -h + dy), P(s / 2 + dx, -h + dy), P(s / 2, -h), P(-s / 2, -h), 1);
      const side = slab(P(s / 2, -h), P(s / 2 + dx, -h + dy), P(s / 2 + dx, dy), P(s / 2, 0), 1);
      fill(side, [POO2, [74, 34, 32]], { w: 12 * k, len: 34 * k, dir: 1.5, tight: true, sp: 0.45 });
      fill(lid, [[176, 108, 84], [160, 92, 70], [196, 128, 104]], { w: 11 * k, len: 40 * k, dir: tilt, spread: 0.1, cross: 0, tight: true, sp: 0.42 });
      ring(side, 7 * k, BLK); ring(lid, 7 * k, BLK);
      fill(front, [POO, POO3, POO, POO2, [138, 66, 52]], { w: 17 * k, len: 44 * k, dir: tilt, spread: 0.12, cross: 0, tight: true, sp: 0.44 });
      ring(front, 9.5 * k, BLK);
      // squashed coils
      for (const f of [0.34, 0.67]) mark([P(-s * 0.45, -h * f), P(-s * 0.1, -h * (f - 0.05)), P(s * 0.25, -h * (f - 0.02)), P(s * 0.46, -h * (f + 0.02))], 6 * k, [58, 28, 28], { load: 1.3, dry: 0.006 });
      // a slab of highlight on the top coil, shorter ones below
      mark([P(-s * 0.36, -h * 0.84), P(s * R(0, 0.16), -h * 0.85)], 11 * k, FLESH, { load: 1.35, dry: 0.012 });
      mark([P(-s * 0.36, -h * 0.5), P(-s * 0.12, -h * 0.51)], 7 * k, SAL, { load: 1.1, dry: 0.014 });
      mark([P(-s * 0.36, -h * 0.19), P(-s * 0.2, -h * 0.18)], 6 * k, SAL, { load: 1.05, dry: 0.014 });
      if (rnd() < 0.6) { const q = P(s * R(0.1, 0.32), -h * pick([0.18, 0.5, 0.8])); dab(q[0], q[1], 9 * k, OCH, R(0, 3), 6 * k); }
    }
    // stepping stones
    cube(566, 872, 66, 0.02); cube(634, 874, 64, -0.03); cube(562, 812, 66, -0.04); cube(630, 813, 64, 0.03); cube(596, 752, 66, 0.05);
    cube(812, 874, 66, -0.02); cube(880, 872, 66, 0.03); cube(818, 812, 64, 0.04); cube(884, 811, 64, -0.03); cube(850, 752, 68, -0.05);
    // water closes over their feet
    for (let i = 0; i < 60; i++) { const x = R(506, 860), y = 782 + i * 1.55; mark([[x, y], [x + 25, y + 1], [x + R(50, 84), y]], R(9, 16), pick([TEAL, TEAL, TEAL3]), { load: 1.02, dry: 0.005, alpha: 0.86 }); }
    for (const [x, y, l] of [[506, 768, 44], [672, 766, 120], [908, 767, 36], [690, 786, 60], [560, 790, 70], [820, 792, 90], [700, 866, 70]]) mark([[x, y], [x + l / 2, y + 2], [x + l, y]], 7, pick([DIRT, WHT, GG3]), { load: 1.1, dry: 0.006 });
    // tower
    cube(998, 722, 76, 0.02); cube(1078, 724, 78, -0.02); cube(1156, 722, 72, 0.03);
    cube(1042, 652, 74, -0.04); cube(1120, 653, 74, 0.04);
    cube(1066, 584, 76, 0.05); cube(1140, 583, 60, 0.12);
    cube(1084, 516, 74, -0.06);
    cube(1072, 450, 72, 0.05);

    // ================= 7. THE BULB, THE HERO =================
    line(curve([[1074, -10], [1078, 60], [1073, 128]], false), 8, BLK);
    {
      const b = curve([[1060, 146], [1050, 166], [1036, 186], [1042, 214], [1074, 226], [1106, 212], [1112, 186], [1098, 164], [1088, 146]], true, 1);
      fill(b, [WHT, [250, 232, 176], OCH2, WHT], { w: 14, len: 30, dir: 0.9, tight: true, sp: 0.45 });
      ring(b, 9, BLK); mark([[1066, 150], [1062, 182], [1070, 194], [1076, 180], [1082, 194], [1088, 180], [1084, 150]], 4, CAD);
      const c = rect(1060, 122, 29, 28); fill(c, [GRY, BLK], { w: 9, len: 24, dir: 0, tight: true }); ring(c, 7, BLK);
      for (let i = 0; i < 8; i++) dab(1112 + Math.sin(i) * 1.5 + 16, 150 + i * 10, 5, BLK); dab(1128, 236, 12, CAD);
      mark([[1088, 142], [1118, 140], [1127, 150]], 5, BLK);
    }
    {
      const x = heroX, y = heroFoot - 14;
      const body = curve([[x - 56, y + 2], [x - 66, y - 24], [x - 56, y - 52], [x - 32, y - 74], [x - 8, y - 90], [x + 22, y - 92], [x + 46, y - 78], [x + 54, y - 56], [x + 50, y - 36], [x + 40, y - 24], [x + 42, y - 4], [x + 28, y + 5], [x - 28, y + 6]], true, 1);
      const furs = (px, py) => { const t = (px - x) * -0.3 + (py - y + 84); return t < 26 ? pick([OCH2, OCH, OCH2]) : t < 60 ? pick([OCH, OCH, OCH3, OCH]) : pick([OCH3, [150, 92, 38], OCH3, OCH]); };
      line(curve([[x - 68, y - 22], [x - 60, y - 56], [x - 34, y - 80], [x - 8, y - 96], [x + 24, y - 98], [x + 56, y - 80]], false), 28, WHT, { load: 1, every: 90 });
      mark([[x - 60, y - 14], [x - 74, y - 20], [x - 76, y - 32]], 10, BLK);
      for (const ex of [-14, 24]) { const ear = curve([[x + ex - 11, y - 82], [x + ex - 13, y - 102], [x + ex + 3, y - 106], [x + ex + 13, y - 84]], true, 0.4); fill(ear, [OCH3, OCH], { w: 10, len: 18, dir: 1.4, sp: 0.4 }); ring(ear, 7.5, BLK); }
      fill(body, furs, { w: 15, len: 32, dir: (px, py) => Math.atan2(py - y + 36, px - x) + 1.57, spread: 0.3, sp: 0.4, tight: true, load: 1.35 });
      ring(body, 10, BLK, { every: 200 });
      // haunch, stubby arm, back hatching
      line(curve([[x - 44, y - 2], [x - 40, y - 28], [x - 18, y - 36], [x + 2, y - 24], [x + 4, y - 2]], false, 0.5), 7, BLK);
      for (const [a, b] of [[-54, -32], [-46, -48], [-36, -60], [-26, -70], [-50, -14], [-24, -50]]) mark([[x + a, y + b], [x + a + 5, y + b + 6], [x + a + 7, y + b + 13]], 4.5, pick([BLK, [110, 62, 30]]), { load: 1.15, dry: 0.02 });
      // muzzle and a nose like a boot heel
      const mz = curve([[x + 34, y - 54], [x + 56, y - 60], [x + 76, y - 50], [x + 78, y - 34], [x + 60, y - 22], [x + 38, y - 26]], true, 0.4);
      fill(mz, [SAL, FLESH, SAL], { w: 11, len: 24, dir: 0.2, sp: 0.38, load: 1.4 }); ring(mz, 8, BLK);
      dab(x + 72, y - 53, 21, BLK, 0.5, 18); dab(x + 69, y - 59, 6, WHT, 0.3, 6); mark([[x + 74, y - 31], [x + 60, y - 35], [x + 48, y - 29]], 5, DRED);
      const e = blob(x + 16, y - 62, 22, 23, 0.05, 9);
      fill(e, [WHT, WHT, DIRT], { w: 11, len: 22, dir: 0.4, sp: 0.38, tight: true, load: 1.4 }); ring(e, 7, BLK);
      dab(x + 26, y - 65, 15, BLK, 1.5, 13); dab(x + 29, y - 69, 5, WHT, 0, 4);
      stroke([[x - 7, y - 74], [x + 4, y - 84], [x + 22, y - 85], [x + 36, y - 76]], 9, OCH2, { load: 1.5 }); mark([[x - 8, y - 67], [x + 4, y - 77], [x + 22, y - 79], [x + 38, y - 70]], 5.5, BLK);
      mark([[x + 24, y - 24], [x + 36, y - 15], [x + 46, y - 17]], 14, BLK, { load: 1.6 }); mark([[x + 25, y - 24], [x + 36, y - 16], [x + 44, y - 17]], 7, OCH, { load: 1.5 });
      for (const [lx, ly] of [[x - 26, y + 3], [x + 22, y + 4]]) { const f = curve([[lx - 15, ly - 5], [lx + 4, ly - 9], [lx + 25, ly], [lx + 24, ly + 12], [lx - 14, ly + 12]], true, 0.4); fill(f, [SAL, ROSE, SAL], { w: 10, len: 20, dir: 0, sp: 0.38 }); ring(f, 7, BLK); mark([[lx + 10, ly + 2], [lx + 10, ly + 9]], 3.5, BLK); }
    }

    // ================= 8. SMALL LIVES =================
    // flies
const fly = (x, y, a) => {
for (const d of [-1, 1]) {
        mark([[x + d * 2, y - 4], [x + d * 11, y - 11], [x + d * 19, y - 12]], 12, BLK, { load: 1.6 });
        mark([[x + d * 4, y - 5], [x + d * 11, y - 11], [x + d * 17, y - 12]], 7, pick([DIRT, GRY, WHT]), { load: 1.6 });
      }
      dab(x, y, 14, BLK, a, 14); dab(x + 5, y - 2, 4, CAD, 0, 3); mark([[x - 4, y + 5], [x - 7, y + 12]], 2.5, BLK); mark([[x + 4, y + 5], [x + 6, y + 12]], 2.5, BLK);
    };
    fly(966, 398, 0.3); fly(1004, 452, -0.4); fly(1172, 482, 0); fly(1190, 316, 0.6); fly(972, 306, 0.2);
    // dung beetle under the ledge
    {
      const bx = 1262, ball = blob(1326, 684, 37, 36, 0.06, 9);
      fill(ball, [POO, POO3, POO2], { w: 14, len: 32, dir: (x, y) => Math.atan2(y - 684, x - 1326) + 1.57, tight: true, sp: 0.45 }); ring(ball, 9, BLK); mark([[1304, 672], [1316, 658], [1332, 656]], 8, FLESH, { load: 1.1 });
      const b = blob(bx, 694, 30, 20, 0.06, 9);
      for (const [a, c, d, e] of [[-16, 706, -26, 722], [0, 710, 0, 722], [14, 706, 20, 722], [22, 690, 42, 676], [22, 698, 40, 696]]) mark([[bx + a, c], [bx + d, e]], 6, BLK);
      fill(b, [TEAL3, BLK, [60, 62, 70]], { w: 12, len: 28, dir: 0, tight: true, sp: 0.45 }); ring(b, 8, BLK); mark([[bx - 14, 686], [bx + 2, 682]], 7, DIRT); mark([[bx + 2, 676], [bx + 6, 710]], 4, BLK);
      dab(bx - 30, 700, 16, BLK, 1.3, 12); dab(bx - 33, 697, 6, WHT, 0, 5);
    }
    // frog on the second stone
    {
      const x = 856, y = 684, b = curve([[x - 36, y], [x - 34, y - 20], [x - 12, y - 34], [x + 16, y - 34], [x + 36, y - 20], [x + 36, y]], true, 0.8);
      fill(b, [GG, GG3, GG2], { w: 13, len: 30, dir: 0.2, tight: true, sp: 0.42 }); ring(b, 8, BLK);
      for (const d of [-14, 16]) { const e = blob(x + d, y - 38, 12, 12, 0.06, 7); fill(e, [WHT, DIRT], { w: 8, len: 14, dir: 0, sp: 0.4 }); ring(e, 5.5, BLK); dab(x + d + 3, y - 39, 8, BLK, 1.4, 5); }
      mark([[x - 24, y - 16], [x, y - 9], [x + 26, y - 17]], 5, DRED); mark([[x - 36, y], [x - 20, y - 3]], 7, BLK); mark([[x + 22, y - 3], [x + 40, y]], 7, BLK);
    }
    // goldfish in the slab of water
    {
      const x = 734, y = 826, b = curve([[x - 28, y], [x - 8, y - 15], [x + 18, y - 11], [x + 28, y + 1], [x + 14, y + 13], [x - 10, y + 13]], true, 0.4);
      const t = curve([[x - 22, y], [x - 46, y - 17], [x - 40, y], [x - 46, y + 16]], true, 0.4);
      fill(t, [CAD2, OCH], { w: 9, len: 20, dir: 0, sp: 0.4 }); ring(t, 5.5, BLK);
      fill(b, [[232, 104, 44], CAD2, OCH2], { w: 10, len: 24, dir: 0.1, sp: 0.4 }); ring(b, 6, BLK); dab(x + 14, y - 3, 9, WHT, 0, 6); dab(x + 16, y - 3, 5, BLK, 0, 3);
    }
    // snail on the crown of the mound
    {
      const x = 226, y = 294;
      line(curve([[x - 42, y + 2], [x, y + 3], [x + 38, y], [x + 50, y - 24]], false), 17, DIRT); line(curve([[x - 46, y + 10], [x, y + 11], [x + 42, y + 9], [x + 60, y - 22]], false), 6, BLK);
      mark([[x + 48, y - 28], [x + 44, y - 46]], 5, BLK); mark([[x + 53, y - 28], [x + 62, y - 44]], 5, BLK); dab(x + 44, y - 48, 8, BLK); dab(x + 63, y - 46, 8, BLK);
      const s = blob(x - 6, y - 22, 30, 28, 0.05, 9); fill(s, [CAD, ROSE, SAL], { w: 12, len: 26, dir: 1, tight: true, sp: 0.42 }); ring(s, 8, BLK);
      const sp = []; for (let a = 0; a < 11; a += 0.7) sp.push([x - 6 + Math.cos(a) * (2 + a * 1.75), y - 21 + Math.sin(a) * (2 + a * 1.65)]); line(curve(sp, false, 0), 5, BLK);
    }
    // bats, hung up like wet gloves
    const bat = (x, y, k) => {
      const b = curve([[x - 7 * k, y], [x - 24 * k, y + 26 * k], [x - 22 * k, y + 58 * k], [x - 8 * k, y + 72 * k], [x, y + 60 * k], [x + 9 * k, y + 72 * k], [x + 23 * k, y + 56 * k], [x + 23 * k, y + 24 * k], [x + 7 * k, y]], true, 0.8);
      fill(b, [BLK, [66, 56, 60], [84, 66, 68], BLK], { w: 13, len: 44, dir: 1.55, spread: 0.2, cross: 0, tight: true, sp: 0.42 }); ring(b, 7, BLK);
      mark([[x, y + 8 * k], [x + 1, y + 56 * k]], 4, ROSE);
      const h = blob(x, y + 76 * k, 14 * k, 13 * k, 0.05, 8); fill(h, [ROSE, SAL], { w: 9, len: 18, dir: 0, sp: 0.4 }); ring(h, 6, BLK);
      dab(x - 9 * k, y + 91 * k, 7, BLK, 1.8, 11); dab(x + 9 * k, y + 91 * k, 7, BLK, 1.3, 11);
      dab(x - 5 * k, y + 76 * k, 6, WHT, 0, 4); dab(x + 6 * k, y + 76 * k, 6, WHT, 0, 4); dab(x - 4 * k, y + 76 * k, 3, BLK, 0, 2); dab(x + 7 * k, y + 76 * k, 3, BLK, 0, 2);
      mark([[x - 4, y - 14], [x - 5, y + 4]], 5, BLK); mark([[x + 5, y - 14], [x + 4, y + 4]], 5, BLK);
    };
    // the rail they hang from: a cigar of a pipe across the ceiling
    {
      const p = curve([[752, 0], [752, 28], [960, 30], [972, 14], [960, -6], [770, -8]], true, 1); fill(p, [GRY, DIRT, ROSE], { w: 14, len: 70, dir: 0, spread: 0.1, cross: 0 }); ring(p, 10, BLK);
      dab(962, 12, 20, CAD, 1.5, 16);
    }
    bat(808, 42, 1); bat(886, 40, 0.86);
    // the vine, out of an old grey dropping
    {
      const x = 446; cube(x, 722, 38, -0.05);
      line(curve([[x + 2, 684], [x + 14, 640], [x - 10, 590], [x + 10, 540], [x - 4, 486]], false, 1), 9, GG2);
      for (const [a, b, s] of [[10, 652, 1], [-2, 610, -1], [-4, 574, 1], [8, 540, -1], [2, 508, 1]]) {
        const l = curve([[x + a, b], [x + a + s * 14, b - 20], [x + a + s * 38, b - 16], [x + a + s * 30, b + 3]], true, 0.4); fill(l, [GG, GG3, GG2], { w: 9, len: 24, dir: -0.4 * s, sp: 0.4 }); ring(l, 5.5, BLK);
      }
      const f = blob(x - 4, 474, 15, 14, 0.2, 7); fill(f, [CAD, CAD2], { w: 9, len: 16, dir: 1, sp: 0.4 }); ring(f, 6, BLK);
    }

    // ================= 9. HUD: a board nailed up in the corner =================
    {
      const bd = slab([26, 24], [470, 30], [464, 142], [30, 136]);
      fill(bd, [DIRT, WHT, DIRT, PALE], { w: 22, len: 90, dir: 0, spread: 0.12, cross: 0.05, tight: true, sp: 0.5 }); ring(bd, 11, BLK);
      for (const [x, y] of [[44, 42], [450, 46], [448, 124], [46, 120]]) dab(x, y, 9, BLK);
      for (let i = 0; i < 3; i++) {
        const x = 92 + i * 50, y = 62, h = curve([[x, y + 21], [x - 20, y + 2], [x - 18, y - 14], [x - 7, y - 16], [x, y - 7], [x + 8, y - 17], [x + 19, y - 12], [x + 19, y + 3]], true, 0.6);
        fill(h, [CAD, CAD2, CAD], { w: 10, len: 22, dir: 0.8, sp: 0.4 }); ring(h, 6.5, BLK); mark([[x - 11, y - 6], [x - 8, y - 9]], 6, PALE);
      }
      const gut = curve([[72, 92], [240, 90], [410, 92], [430, 108], [412, 125], [240, 126], [74, 124], [58, 108]], true, 1);
      fill(gut, [SAL, FLESH, SAL], { w: 13, len: 40, dir: 0, spread: 0.15, cross: 0, sp: 0.45 }); ring(gut, 7.5, BLK);
      mark([[430, 106], [448, 100], [444, 84]], 8, ROSE);
      for (let i = 1; i < 8; i++) mark([[62 + i * 45.5, 92], [64 + i * 45.5, 108], [61 + i * 45.5, 125]], 4.5, DRED);
      for (let i = 0; i < 5; i++) { const x = 407 - i * 45.5, c = rect(x - 12, 97, 24, 22, 0.6); fill(c, [POO, POO2, POO3], { w: 9, len: 18, dir: 0.2, sp: 0.4 }); ring(c, 4.5, BLK); mark([[x - 6, 102], [x + 2, 102]], 4, FLESH); }
    }

    // ================= 10. RAKING LIGHT OVER THE IMPASTO =================
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d'), img = ctx.createImageData(W, H), D = img.data;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const l = x > 0 ? i - 1 : i, r = x < W - 1 ? i + 1 : i, u = y > 0 ? i - W : i, d = y < H - 1 ? i + W : i;
      const s = clamp((ht[r] - ht[l]) * 0.45 + (ht[d] - ht[u]) * 0.6, -1.1, 1.1);
      const m = 1 + s * 0.15, sp = s > 0.35 ? (s - 0.35) * 26 : 0, q = i * 4;
      D[q] = pr[i] * m + sp; D[q + 1] = pg[i] * m + sp; D[q + 2] = pb[i] * m + sp; D[q + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  (window.Frames = window.Frames || {}).pink = { draw: paint };
})();
