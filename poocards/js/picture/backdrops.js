// Card Shop, PICTURE: the backdrops that are cut from paper. Each is a function (g, W, H, colours, chance): g.ctx is already scaled so that
// one unit is a thousandth of the face's short side, W x H is the face in units. Same seed, same picture, at any size.
import { rng, mix, light, dark, deep, luma, INK, path, ellipse, poly, rect, rrect, star, put, wobble, union, cloud, HEART, PILE, CREASES, DROP, lay, draw, paint, pilePieces, place, grain } from './kit.js';

const POO = '#96603C';
/** rows of places, every other row pushed half a step, with a border of its own so that nothing thin is left at the edges */
function lattice(W, H, step, { row = 0.87, push = 0.5 } = {}) {
  const n = Math.max(1, Math.round(W / step)), dx = W / n, m = Math.max(1, Math.round(H / (dx * row))), dy = H / m, out = [];
  for (let j = 0; j <= m; j++) for (let i = -1; i <= n; i++) { const x = (i + 0.5 + (j % 2 ? push : 0)) * dx, y = j * dy; if (x > -dx && x < W + dx) out.push({ x, y, i, j }); }
  return out;
}
/** scattered places at least `gap` apart */
function scatter(W, H, gap, r, max = 900, m = 20) { const out = []; let miss = 0; while (out.length < max && miss < 60) { const p = { x: r.in(-m, W + m), y: r.in(-m, H + m) }; if (out.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > gap)) { out.push(p); miss = 0; } else miss++; } return out; }
const fill = (g, W, H, c) => { g.ctx.fillStyle = c; g.ctx.fillRect(-2, -2, W + 4, H + 4); };
const hills = (W, H, y, a, seed, wave = 520) => { const pts = []; for (let x = -40; x <= W + 40; x += 10) pts.push([x, y + Math.sin(x / wave * 6.28 + seed) * a + Math.sin(x / wave * 2.7 + seed * 2) * a * 0.6]); return [poly([...pts, [W + 40, H + 60], [-40, H + 60]], 1e4)]; };

export const DRAW = {
  color(g, W, H, [a]) { fill(g, W, H, a); },
  fade(g, W, H, [a, b], r) {
    const n = 9; fill(g, W, H, a);
    for (let i = 1; i < n; i++) { const y = H * i / n, s = r() * 7; lay(g, wobble(hills(W, H, y, r.in(9, 16), s, r.in(560, 900)), 2.5, i + 3), mix(a, b, i / (n - 1)), { sh: 7, rim: 2, deep: 0.17 }); }
  },
  burst(g, W, H, [a, b], r) {
    fill(g, W, H, a); const n = 14, x = W / 2, y = H * 0.56, R = Math.hypot(W, H), o = r() * 360 / n, cs = [];
    for (let i = 0; i < n; i++) { const p = (o + i * 360 / n) * Math.PI / 180, q = p + Math.PI / n * r.in(0.9, 1.08); cs.push(wobble(poly([[x, y], [x + Math.cos(p) * R, y + Math.sin(p) * R], [x + Math.cos(q) * R, y + Math.sin(q) * R]], 14), 3, i + 1, 160)); }
    lay(g, cs, b, { sh: 6, rim: 2.2, deep: 0.2 });
  },
  stripes(g, W, H, [a, b], r) { fill(g, W, H, a); const n = Math.max(3, Math.round(W / 210)), d = W / n, cs = []; for (let i = 0; i < n; i++) cs.push(wobble(rect(i * d + d * 0.25, -30, d * 0.5, H + 60, 14), 3.2, i + 1 + r() * 99, 190)); lay(g, cs, b, { sh: 6, rim: 2.2, deep: 0.2 }); },
  slant(g, W, H, [a, b], r) { fill(g, W, H, a); const d = 190, n = Math.ceil((W + H) / d) + 1, cs = []; for (let i = 0; i < n; i++) { const x = i * d - 40; cs.push(wobble(poly([[x, -40], [x + d * 0.5, -40], [x + d * 0.5 - H - 80, H + 40], [x - H - 80, H + 40]], 14), 3.2, i + 1 + r() * 99, 190)); } lay(g, cs, b, { sh: 6, rim: 2.2, deep: 0.2 }); },
  dots(g, W, H, [a, b], r) { fill(g, W, H, a); lay(g, lattice(W, H, 150).map((p, i) => wobble(ellipse(p.x + r.in(-3, 3), p.y + r.in(-3, 3), 33 + r.in(-2, 2)), 1.6, i + 1)), b, { sh: 5, rim: 2, deep: 0.24 }); },
  tiles(g, W, H, [a, b], r) {
    const n = Math.max(3, Math.round(W / 143)), m = Math.max(3, Math.round(H / (W / n))), w = W / n, h = H / m, gap = 5, took = new Set();
    fill(g, W, H, dark(b, 0.1));
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const x = i * w + gap, y = j * h + gap, c = mix(a, r() < 0.5 ? '#ffffff' : dark(a, 0.3), r.in(0, 0.13)), near = [[1, 0], [0, 1], [1, 1], [-1, 1]].some(([p, q]) => took.has((i - p) + ',' + (j - q)));
      lay(g, [wobble(rrect(x, y, w - gap * 2, h - gap * 2, 11, 6), 1.1, i * 31 + j + 1)], c, { sh: 2.4, rim: 3, deep: 0.3 });
      lay(g, wobble(path(`M${x + 13} ${y + h * 0.4} L${x + 13} ${y + 22} Q${x + 13} ${y + 13} ${x + 24} ${y + 13} L${x + w * 0.36} ${y + 13} Q${x + 24} ${y + 24} ${x + 13} ${y + h * 0.4} Z`), 0.8, i + j), '#ffffff', { al: 0.42 });
      if (!near && r() < 0.17) {
        took.add(i + ',' + j); const k = r(), cx = x + w / 2 - gap, cy = y + h / 2 - gap, ink = luma(a) > 0.25 ? deep(a) : light(a, 0.3), at = (cs, s, dy = 0) => wobble(put(cs, { x: cx, y: cy + dy, s }), 0.8, i + j);
        if (k < 0.5) paint(g, place(pilePieces(mix(POO, a, 0.2), { face: r.of([1, 1, 2, 3]), seed: i + j, sh: 0, rim: 1.5 }), { x: cx, y: cy + h * 0.27, s: h * 0.0056 }));
        else if (k < 0.7) lay(g, at(DROP, h * 0.0056), ink); else if (k < 0.86) lay(g, at(HEART, h * 0.0056), ink);
        else { const s = h * 0.0058, q = (cs) => put(cs, { x: cx, y: cy, s }); lay(g, q(union([ellipse(-4, 12, 40, 25), ellipse(20, -20, 21, 20)])), '#F8BC34'); lay(g, q(path('M38 -22 L56 -15 L37 -10 Z')), '#E27B3A'); lay(g, q([ellipse(25, -24, 4, 4)]), INK); draw(g, q(path('M-24 8 C-16 22 0 22 8 10')), '#E27B3A', 4 * s); }
      }
    }
  },
  checks(g, W, H, [a, b], r) { fill(g, W, H, a); const n = Math.max(4, Math.round(W / 125)), d = W / n, m = Math.max(3, Math.round(H / d)), e = H / m, cs = []; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) if ((i + j) % 2 === 0) cs.push(wobble(rect(i * d - 1, j * e - 1, d + 2, e + 2, 12), 2, i * 17 + j + r() * 9, 110)); lay(g, cs, b, { sh: 4, rim: 2, deep: 0.25 }); },
  confetti(g, W, H, [a, ...c], r) {
    fill(g, W, H, a);
    for (const [i, p] of scatter(W, H, 74, r).entries()) {
      const s = r.in(0.8, 1.2), k = r(), f = c[i % c.length], o = { x: p.x, y: p.y, s, rot: r() * 360 }, w = (q) => wobble(put(q, o), 1.2, i + 1, 30), e = { sh: 4, rim: 1.6, deep: 0.25 };
      if (k < 0.28) lay(g, w([ellipse(0, 0, 12, 12)]), f, e); else if (k < 0.52) lay(g, w([rect(-7, -17, 14, 34)]), f, e); else if (k < 0.7) lay(g, w([poly([[-15, 12], [15, 12], [0, -15]])]), f, e);
      else if (k < 0.88) draw(g, put(path('M-24 0 C-16 -16 -8 -16 0 0 C8 16 16 16 24 0'), o), f, 7 * s); else lay(g, wobble(put(PILE, { ...o, s: 0.4 * s, rot: r.in(-40, 40) }), 1, i + 1), f, e);
    }
  },
  hearts(g, W, H, [a, b], r) { fill(g, W, H, a); for (const [i, p] of lattice(W, H, 170).entries()) { const big = (p.i * 2 + p.j) % 3 === 0; lay(g, wobble(put(HEART, { x: p.x, y: p.y, s: big ? 0.82 : 0.48, rot: r.in(-16, 16) }), 1.6, i + 1), big ? b : mix(b, a, 0.35), { sh: 5, rim: 2, deep: 0.22 }); } },
  stars(g, W, H, [a, b], r) {
    fill(g, W, H, a);
    lay(g, wobble(hills(W, H, H * 0.62, 60, r() * 7, 900), 3, 4), light(a, 0.05), { sh: 6, deep: 0.3 }); lay(g, wobble(hills(W, H, H * 0.84, 40, r() * 7, 700), 3, 5), light(a, 0.1), { sh: 6, deep: 0.3 });
    lay(g, scatter(W, H, 62, r).map((p) => ellipse(p.x, p.y, r.in(1.6, 3.6), undefined, 2)), light(b, 0.5), { al: 0.75 });
    const mx = r() < 0.5 ? W * 0.17 : W * 0.83, my = 150, s = 1.05, keep = [[mx, my, 170]];
    lay(g, wobble(put(path('M20 -70 C-24 -66 -56 -34 -56 6 C-56 48 -22 78 18 78 C44 78 64 66 76 46 C36 56 2 34 -4 -4 C-8 -32 2 -56 20 -70 Z'), { x: mx, y: my, s, rot: -12 }), 1.6, 9), b, { sh: 8, rim: 3, deep: 0.4 });
    // a constellation nobody has admitted to finding
    const cw = 225, cx = mx > W / 2 ? 185 : W - 185, cy = 265, P = [[-0.5, 0], [0.5, 0], [0.46, -0.3], [0.3, -0.34], [0.26, -0.56], [0.12, -0.6], [0.03, -0.92], [-0.18, -0.6], [-0.3, -0.56], [-0.32, -0.33], [-0.48, -0.28]].map(([x, y]) => [cx + x * cw, cy + y * cw]);
    keep.push([cx, cy - 90, 190]); draw(g, [poly(P, 1e4)], light(b, 0.3), 2.4, { dash: [3, 9], al: 0.95 });
    lay(g, P.map(([x, y], i) => star(x, y, 4, i % 3 ? 10 : 15, i % 3 ? 4 : 5)), light(b, 0.55));
    for (const [i, p] of scatter(W, H, 190, r, 60, 0).entries()) if (keep.every(([x, y, d]) => Math.hypot(x - p.x, y - p.y) > d)) lay(g, wobble([star(p.x, p.y, 5, r.in(16, 34), r.in(7, 14), r() * 72)], 1.2, i + 1, 25), i % 3 ? b : light(b, 0.5), { sh: 5, rim: 1.6, deep: 0.4 });
  },
  poops(g, W, H, [a, b], r) {
    fill(g, W, H, a);
    for (const [i, p] of lattice(W, H, 178, { row: 0.8 }).entries()) {
      const k = (p.i * 3 + p.j * 5 + 40) % 7, face = k === 0 ? 1 : k === 3 ? 2 : k === 5 ? 3 : 0, s = face ? 0.98 : 0.74, c = mix(b, a, face ? 0.1 : 0.34);
      paint(g, place(pilePieces(c, { face, seed: i + 1, sh: 5 }), { x: p.x, y: p.y + 44 * s, s, sx: r() < 0.5 ? -1 : 1, rot: r.in(-14, 14) }));
    }
  },
  roll(g, W, H, [a, b], r) {
    const L = W * 0.09, w = W * 0.82, top = 118, end = H - 58, sheet = 330; fill(g, W, H, b);
    lay(g, lattice(W, H, 92).map((p) => ellipse(p.x, p.y, 7, 7)), dark(b, 0.1));
    const z = []; for (let x = L + w; x >= L; x -= 17) z.push([x, end + r.in(-6, 6) + (z.length % 2 ? 11 : -4)]);
    lay(g, [poly([...wobble(poly([[L, 40], [L + w, 40]], 12, true), 0, 1), ...wobble(poly([[L + w, 40], [L + w, end - 10]], 14, true), 2, 2, 200), ...z, ...wobble(poly([[L, end - 10], [L, 40]], 14, true), 2, 3, 200)], 1e4)], a, { sh: 13, rim: 2.5, deep: 0.28 });
    // quilting: pressed-in diamonds with a small swirl or a heart in each, so pale that words sit on it
    const q = mix(a, b, 0.42), hi = light(a, 0.8), n = Math.max(4, Math.round(w / 160)), d = w / n; g.ctx.save(); g.ctx.beginPath(); g.ctx.rect(L + 8, top, w - 16, end - top - 14); g.ctx.clip();
    const dia = []; for (let i = -Math.ceil(H / d); i < n + Math.ceil(H / d); i++) { dia.push(poly([[L + i * d, top], [L + i * d + (H - top), H]], 1e4, true), poly([[L + i * d, top], [L + i * d - (H - top), H]], 1e4, true)); }
    draw(g, put(dia, { y: 2.2 }), hi, 3.2, { dash: [7, 12] }); draw(g, dia, q, 3, { dash: [7, 12], al: 0.75 });
    const em = []; for (let j = 0; top + j * d / 2 < H; j++) for (let i = 0; i <= n; i++) { const x = L + (i + (j % 2 ? 0 : 0.5)) * d, y = top + j * d / 2; em.push(put((i + j) % 3 === 0 ? HEART : PILE, { x, y: y + ((i + j) % 3 === 0 ? 0 : 17), s: 0.38 })); }
    lay(g, put(em.flat(), { x: 0.8, y: 2.2 }), hi); lay(g, em.flat(), q, { al: 0.55 }); g.ctx.restore();
    for (let y = end - sheet; y > top + 60; y -= sheet) { draw(g, [poly([[L + 10, y + 2.5], [L + w - 10, y + 2.5]], 1e4, true)], hi, 5, { dash: [13, 13] }); draw(g, [poly([[L + 10, y], [L + w - 10, y]], 1e4, true)], mix(b, '#432536', 0.18), 3.4, { dash: [13, 13] }); }
    // the roll itself, over the top edge
    lay(g, [rrect(L - 46, 12, w + 92, 62, 22, 8)], '#8f6a4c', { sh: 6, rim: 3 }); lay(g, [wobble(rrect(L - 6, -70, w + 12, top + 74, 26, 9), 2, 7, 160)], mix(a, b, 0.14), { sh: 14, rim: 3, deep: 0.36 });
    for (const [y, t] of [[20, 0.3], [52, 0.22], [84, 0.3]]) draw(g, wobble([poly([[L + 16, y], [L + w - 16, y]], 14, true)], 2, y, 220), mix(a, b, t + 0.12), 3.4);
  },
  sky(g, W, H, [a, b], r) {
    fill(g, W, H, a); const all = [], n = Math.round(W * H / 170000) + 2; lay(g, wobble(hills(W, H, H * 0.55, 40, r() * 7, 1100), 3, 4), light(a, 0.13), { sh: 0 });
    for (let i = 0, t = 0; i < n && t < 400; t++) { const w = r.in(190, 380), p = { x: r.in(0, W), y: r.in(110, H - 20), w }; if (Math.abs(p.y / H - 0.44) < 0.14 || all.some((q) => Math.abs(q.x - p.x) < (q.w + w) * 0.6 && Math.abs(q.y - p.y) < 215)) continue; all.push(p); i++; }
    all.sort((p, q) => p.y - q.y); const pun = Math.max(0, all.findIndex((p) => p.y > H * 0.56 && p.x > 130 && p.x < W - 130));
    for (const [i, p] of all.entries()) {
      if (i === pun) { lay(g, wobble(put(PILE, { x: p.x, y: p.y + 40, s: 1.9 }), 2, i + 1), b, { sh: 11, rim: 3, deep: 0.2 }); draw(g, wobble(put(CREASES, { x: p.x, y: p.y + 40, s: 1.9 }), 1, 3), mix(b, a, 0.35), 5); continue; }
      const c = wobble(cloud(r, p.w), 2.5, i + 1); lay(g, put(c, { x: p.x, y: p.y }), b, { sh: 11, rim: 3, deep: 0.2 });
    }
  },
  hill(g, W, H, [a, b, c], r) {
    fill(g, W, H, a); const right = r() < 0.5, sx = right ? W * 0.8 : W * 0.2, sy = 190, X = right ? W * 0.24 : W * 0.76, rays = []; for (let i = 0; i < 12; i++) rays.push(put(poly([[-17, -118], [17, -118], [0, -162]], 6), { x: sx, y: sy, rot: i * 30 + 8 }));
    lay(g, wobble(rays, 1.5, 3, 30), c, { sh: 6, rim: 2, deep: 0.2 }); lay(g, [wobble(ellipse(sx, sy, 98, 98), 2.4, 2)], c, { sh: 8, rim: 3, deep: 0.22 });
    for (const [i, [x, y, w]] of [[W * (right ? 0.3 : 0.7), 150, 250], [W * (right ? 0.62 : 0.32), H * 0.36, 190]].entries()) lay(g, put(wobble(cloud(r, w), 2, i + 1), { x, y }), '#ffffff', { sh: 9, rim: 2.5, deep: 0.18 });
    const s = r() * 7, y0 = H * 0.66; lay(g, wobble(hills(W, H, y0, 34, s, 900), 3, 1), mix(b, a, 0.42), { sh: 9, rim: 3, deep: 0.2 });
    // the little house on the hill
    const o = { x: X, y: H * 0.735, s: 1.25, rot: right ? -2 : 2 }, q = (cs) => wobble(put(cs, o), 1, 6);
    lay(g, q([rect(-42, -130, 84, 150)]), '#C98F5C', { sh: 7, rim: 2.5 }); draw(g, q(path('M-14 -128 L-14 18 M14 -128 L14 18', 9)), dark('#C98F5C', 0.18), 3); lay(g, q([rect(-27, -104, 54, 124)]), '#96603C', { sh: 3, rim: 2 }); lay(g, q([poly([[-60, -122], [0, -168], [60, -122]])]), '#D93A32', { sh: 6, rim: 2.5 });
    lay(g, q(path('M6 -92 C-10 -90 -14 -70 2 -64 C8 -62 12 -64 14 -67 C2 -68 0 -84 6 -92 Z')), '#F6EBD6'); lay(g, q([ellipse(19, -44, 3.6)]), '#F8BC34');
    lay(g, wobble(hills(W, H, H * 0.76, 30, s + 2, 760), 3, 2), mix(b, a, 0.16), { sh: 9, rim: 3, deep: 0.22 }); lay(g, wobble(hills(W, H, H * 0.88, 22, s + 4, 640), 3, 3), b, { sh: 9, rim: 3, deep: 0.22 });
    for (const [i, p] of scatter(W, H * 0.1, 105, r, 40, 0).entries()) { const x = p.x, y = H * 0.9 + p.y, f = r.of(['#ffffff', '#F3B3BC', '#F8BC34']); if (i % 3) draw(g, put(path('M-9 0 L-12 -20 M0 0 L0 -27 M9 0 L13 -18'), { x, y }), dark(b, 0.22), 4.5); else { lay(g, [0, 1, 2, 3, 4].map((k) => ellipse(x + Math.cos(k * 1.257) * 9, y - 20 + Math.sin(k * 1.257) * 9, 7.5)), f, { sh: 3 }); lay(g, [ellipse(x, y - 20, 5.5)], '#E27B3A'); } }
  },
  room(g, W, H, [a, b], r) {
    fill(g, W, H, a); const n = Math.max(4, Math.round(W / 118)), d = W / n, fl = H * 0.72, cs = [], mo = [];
    for (let i = 0; i < n; i++) { cs.push(wobble(rect(i * d + d * 0.24, -20, d * 0.52, fl + 30, 14), 1.8, i + 1, 200)); for (let y = 60 + (i % 2) * 85; y < fl - 70; y += 170) mo.push(put(PILE, { x: (i + 0.5) * d, y: y + 19, s: 0.42 })); }
    lay(g, cs, light(a, 0.13), { sh: 2, deep: 0.16 }); lay(g, wobble(mo.flat(), 0.5, 2, 20), dark(a, 0.09));
    lay(g, [rect(-20, fl, W + 40, H - fl + 40, 20)], b); let y = fl + 22, k = 0;
    while (y < H + 40) { const h = 44 + k * 13; draw(g, wobble([poly([[-20, y + h], [W + 20, y + h]], 14, true)], 2, k + 1, 200), dark(b, 0.25), 3.6); for (let x = r.in(0, 300); x < W; x += r.in(260, 420)) draw(g, wobble([poly([[x, y + 3], [x, y + h - 3]], 8, true)], 1, k + x, 60), dark(b, 0.25), 3.6); for (let q = 0; q < 3; q++) { const x = r.in(0, W); draw(g, wobble([poly([[x, y + h * 0.5], [x + r.in(40, 120), y + h * 0.5]], 9, true)], 2.5, q + k * 5), light(b, 0.12), 3); } y += h; k++; }
    const sk = light(a, 0.62); lay(g, [wobble(rect(-20, fl - 62, W + 40, 78, 14), 1.8, 3, 200)], sk, { sh: 9, rim: 3 }); draw(g, wobble([poly([[-20, fl - 42], [W + 20, fl - 42]], 14, true)], 1.4, 5, 200), dark(sk, 0.14), 3.2);
    const mx = r() < 0.5 ? W * 0.12 : W * 0.88; lay(g, wobble(put(path('M-26 0 L-26 -26 C-26 -60 26 -60 26 -26 L26 0 Z'), { x: mx, y: fl + 15 }), 1.2, 4), '#2a1030'); for (const x of [-9, 9]) { lay(g, [ellipse(mx + x, fl - 10, 6.5, 7.5)], '#ffffff'); lay(g, [ellipse(mx + x + 1.5, fl - 9, 3, 3.6)], '#2a1030'); }
  },
  spot(g, W, H, [a, b], r) {
    fill(g, W, H, a); const fl = H * 0.8, cx = W / 2, rx = Math.min(W * 0.4, 560); lay(g, [rect(-20, fl, W + 40, H, 20)], light(a, 0.1), { sh: 5 });
    lay(g, [wobble(poly([[cx - 70, -40], [cx + 70, -40], [cx + rx, fl + 60], [cx - rx, fl + 60]], 14), 3, 1, 200)], mix(a, b, 0.24), { sh: 0 }); lay(g, [wobble(poly([[cx - 44, -40], [cx + 44, -40], [cx + rx * 0.72, fl + 60], [cx - rx * 0.72, fl + 60]], 14), 3, 2, 200)], mix(a, b, 0.38));
    lay(g, [wobble(ellipse(cx, fl + 60, rx, 74), 2.6, 3)], mix(a, b, 0.72), { sh: 5 }); lay(g, [wobble(ellipse(cx, fl + 60, rx * 0.72, 48), 2.2, 4)], b);
    lay(g, scatter(W, fl, 120, r, 40).filter((p) => Math.abs(p.x - cx) < 40 + rx * 0.8 * p.y / fl).map((p) => ellipse(p.x, p.y, r.in(2, 4.5), undefined, 2)), light(b, 0.4), { al: 0.55 });
    const cu = luma(a) < 0.4 ? mix(a, '#D93A32', 0.52) : dark(a, 0.3), w = Math.max(70, W * 0.085);
    for (const s of [-1, 1]) for (let i = 2; i >= 0; i--) { const x = s < 0 ? i * w * 0.42 : W - i * w * 0.42; lay(g, [wobble(poly([[x - s * w, -30], [x + s * w * 0.62, -30], [x + s * w * 0.42, H + 30], [x - s * w, H + 30]], 14), 6, i + 3 + s, 240)], i % 2 ? dark(cu, 0.14) : cu, { sh: 9, rim: 3, deep: 0.4 }); }
    const m = Math.max(4, Math.round(W / 190)), sw = W / m, sc = []; for (let i = 0; i < m; i++) sc.push(wobble(ellipse((i + 0.5) * sw, -8, sw * 0.56, 96 + (i % 2) * 8), 2, i + 1)); lay(g, sc, cu, { sh: 10, rim: 3, deep: 0.45 });
    lay(g, sc.map((_, i) => ellipse(i * sw + (i ? 0 : -40), 34, 10, 26)), b, { sh: 3 });
  },
  border(g, W, H, [a, b]) {
    fill(g, W, H, b); const m = 52, n = Math.max(6, Math.round((W - m * 2) / 74)), k = Math.max(6, Math.round((H - m * 2) / 74)), dx = (W - m * 2) / n, dy = (H - m * 2) / k, cs = [rect(m, m, W - m * 2, H - m * 2, 20)];
    for (let i = 0; i < n; i++) for (const y of [m, H - m]) cs.push(wobble(ellipse(m + (i + 0.5) * dx, y, dx * 0.5, 23), 1, i + y)); for (let j = 0; j < k; j++) for (const x of [m, W - m]) cs.push(wobble(ellipse(x, m + (j + 0.5) * dy, 23, dy * 0.5), 1, j + x));
    lay(g, union(cs), a, { sh: 9, rim: 2.5, deep: 0.3 }); const p = 82; draw(g, [rrect(p, p, W - p * 2, H - p * 2, 34, 6)], b, 6, { dash: [16, 15] });
    for (const [i, [x, y]] of [[p, p], [W - p, p], [W - p, H - p], [p, H - p]].entries()) { lay(g, [ellipse(x, y, 40)], a); paint(g, place(pilePieces(b, { seed: i + 1, sh: 3, crease: 0.24 }), { x, y: y + 27, s: 0.58, sx: i % 3 ? -1 : 1 })); }
  },
  paper(g, W, H, [a, b]) {
    fill(g, W, H, a); const n = Math.max(3, Math.round(W / 250)), d = W / n, m = Math.max(3, Math.round(H / (d * 0.72))), e = H / m, s = d / 250, c = mix(b, a, 0.42), c2 = mix(b, a, 0.66);
    const st = []; for (let i = 0; i <= n * 2; i++) { const p = []; for (let y = -e; y <= H + e; y += 9) p.push([i * d / 2 + Math.cos(y / e * Math.PI + (i % 2) * Math.PI) * d * 0.235, y]); p.open = true; st.push(p); }
    draw(g, st, c2, 9 * s); draw(g, st, a, 3 * s);
    const leaf = path('M0 0 C-14 -26 -44 -34 -66 -20 C-58 2 -28 14 0 0 Z M0 0 C14 -26 44 -34 66 -20 C58 2 28 14 0 0 Z M0 6 C-8 22 -26 30 -42 28 C-40 12 -20 0 0 6 Z M0 6 C8 22 26 30 42 28 C40 12 20 0 0 6 Z');
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const x = (i + (j % 2 ? 0.5 : 0)) * d, y = j * e, sd = i * 7 + j; lay(g, wobble(put(leaf, { x, y: y + 30 * s, s: s * 1.32 }), 1, sd), c2, { sh: 2, deep: 0.14 }); paint(g, place(pilePieces(c, { seed: sd + 1, sh: 3, crease: 0.12, face: (i * 2 + j) % 7 === 3 ? 2 : 0 }), { x, y: y + 36 * s, s: 0.86 * s })); lay(g, wobble([ellipse(x, y - 66 * s, 7 * s)], 0.5, sd), c); }
  },
  rainbow(g, W, H, [a]) {
    fill(g, W, H, a); const cs = ['#D93A32', '#E27B3A', '#F8BC34', '#6CC08C', '#3D9DC8', '#73397A'], R = Math.min(W * 0.44, H * 0.66), bw = R * 0.085, cy = H - 175, cx = W / 2, foot = H + 40;
    cs.forEach((c, i) => { const q = R - i * bw; lay(g, [wobble(path(`M${cx - q} ${foot} L${cx - q} ${cy} C${cx - q} ${cy - q * 1.325} ${cx + q} ${cy - q * 1.325} ${cx + q} ${cy} L${cx + q} ${foot} Z`, 10)[0], 2.4, i + 1, 160)], c, { sh: 6, rim: 2.4, deep: 0.22 }); });
    const q = R - cs.length * bw; lay(g, [wobble(path(`M${cx - q} ${foot + 9} L${cx - q} ${cy} C${cx - q} ${cy - q * 1.325} ${cx + q} ${cy - q * 1.325} ${cx + q} ${cy} L${cx + q} ${foot + 9} Z`, 10)[0], 2.4, 9, 160)], a, { sh: 6, deep: 0.16 });
    const r = rng(5), mid = R - bw * 3, w = bw * 11; paint(g, place(pilePieces(POO, { face: 1, seed: 4, sh: 4 }), { x: cx + mid, y: H - w * 0.52, s: R * 0.0036 }));
    for (const s of [-1, 1]) lay(g, put(wobble(cloud(r, w), 2.4, s + 3), { x: cx + s * mid, y: H + 6 }), '#ffffff', { sh: 10, rim: 3, deep: 0.24 });
  },
  snow(g, W, H, [a, b], r) {
    fill(g, W, H, a); const y0 = H * 0.78, fl = (R) => { const o = []; for (let i = 0; i < 6; i++) o.push(...put([rrect(-R * 0.07, -R, R * 0.14, R, R * 0.06, 4), put(rrect(-R * 0.055, -R * 0.38, R * 0.11, R * 0.38, R * 0.05, 4), { y: -R * 0.5, rot: 48 }), put(rrect(-R * 0.055, -R * 0.38, R * 0.11, R * 0.38, R * 0.05, 4), { y: -R * 0.5, rot: -48 })], { rot: i * 60 })); return union(o); };
    for (const [i, p] of scatter(W, y0 + 60, 88, r).entries()) { if (i % 6 === 0) lay(g, put(fl(r.in(30, 46)), { ...p, rot: r() * 60 }), b, { sh: 5, deep: 0.2 }); else lay(g, [wobble(ellipse(p.x, p.y, r.in(5, 12)), 0.8, i, 20)], b, { sh: 4, deep: 0.2, al: i % 3 ? 1 : 0.6 }); }
    const s = r() * 7, X = r() < 0.5 ? W * 0.2 : W * 0.8; lay(g, wobble(hills(W, H, y0, 26, s, 900), 3, 1), mix(b, a, 0.26), { sh: 10, rim: 3, deep: 0.2 });
    // somebody has built a snowman
    const o = { x: X, y: H * 0.885, s: 1.75 }, q = (cs) => put(cs, o); lay(g, wobble(q(PILE), 1.6, 3), b, { sh: 9, rim: 3, deep: 0.25 }); draw(g, wobble(q(CREASES), 1, 3), mix(b, a, 0.3), 5);
    lay(g, q([ellipse(-11, -46, 3.6), ellipse(9, -46, 3.6), ellipse(-2, -20, 3), ellipse(-2, -9, 3)]), INK); lay(g, q(path('M-2 -42 L24 -36 L-1 -35 Z')), '#E27B3A', { sh: 2 }); draw(g, q(path('M44 -22 L70 -46 M60 -37 L72 -34 M60 -37 L60 -50')), '#6B3B26', 5.5);
    lay(g, wobble(hills(W, H, H * 0.885, 18, s + 3, 700), 3, 2), b, { sh: 10, rim: 0, deep: 0.2 });
  },
  clay(g, W, H, [a], r) {
    fill(g, W, H, a); const { ctx } = g, blot = (n, c, al, R) => { for (let i = 0; i < n; i++) { const x = r.in(0, W), y = r.in(0, H), q = r.in(R, R * 2.4), f = ctx.createRadialGradient(x, y, 0, x, y, q); f.addColorStop(0, c); f.addColorStop(1, c.slice(0, 7) + '00'); ctx.globalAlpha = al; ctx.fillStyle = f; ctx.fillRect(x - q, y - q, q * 2, q * 2); } ctx.globalAlpha = 1; };
    blot(26, light(a, 0.5), 0.16, 60); blot(26, dark(a, 0.6), 0.13, 60);
    for (let i = 0; i < 9; i++) { const x = r.in(0, W), y = r.in(0, H), cs = [], t = r() * 180; for (let k = 1; k < 7; k++) cs.push(wobble(put(ellipse(0, 0, k * 8.5, k * 11), { x, y, rot: t }), 2, i * 9 + k, 60)); draw(g, put(cs, { y: 1.6 }), light(a, 0.6), 1.8, { al: 0.16 }); draw(g, cs, dark(a, 0.7), 1.8, { al: 0.13 }); }
    const d = lattice(W, H, 37, { row: 0.6 }).map((p, i) => wobble(ellipse(p.x + r.in(-2.2, 2.2), p.y + r.in(-2.2, 2.2), 5.4 * r.in(0.8, 1.15), undefined, 3), 0.6, i, 14));
    lay(g, put(d, { x: 1.4, y: 2.4 }), light(a, 0.55), { al: 0.5 }); lay(g, d, dark(a, 0.62), { al: 0.8 });
  },
};
/** draw backdrop `id` over the whole of ctx (w x h pixels) */
export function backdrop(ctx, id, colors, seed, w, h) {
  const U = Math.min(w, h) / 1000, f = DRAW[id]; if (!f) return false;
  ctx.save(); ctx.scale(U, U); f({ ctx, px: U }, w / U, h / U, colors, rng(seed + 1)); ctx.restore();
  grain(ctx, w, h, U, id === 'clay' ? 0.6 : 0.85); return true;
}
