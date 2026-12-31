// The paintings that paint themselves. Every recipe is drawn in the sheet's own units (about 1035 x 1449 for a 5 x 7 face), sits
// inside a margin, and takes all its chances from p.rng, so the same seed is the same picture.
import { MAT, FX, curve, hex, light, mixc, wave } from './pen.js';
import { fit, glyph, letterGap, lineHeight, plain, width } from './glyphs.js';

const TAU = Math.PI * 2, { sin, cos, PI } = Math;
const POO = { brown: '#683E22', dark: '#4A2A16', mid: '#8A5630', caramel: '#C98F5C', green: '#688434', pink: '#E27896', white: '#ECE8DC', yellow: '#F8BC34', red: '#D93A32', blue: '#3D9DC8', purple: '#73397A', black: '#1B1B1B' };
const C = Object.fromEntries(Object.entries(POO).map(([k, v]) => [k, hex(v)]));
/** a colour that goes with c and can be told from it */
const mate = (c) => (light(c) > 0.55 ? mixc(c, C.brown, 0.75) : light(c) < 0.2 ? C.caramel : mixc(c, [1, 0.95, 0.82], 0.62));
const PARTY = [C.pink, C.yellow, C.blue, C.red, C.green, C.purple];
const party = (p, n) => { const a = PARTY.filter((c) => Math.hypot(c[0] - p.c[0], c[1] - p.c[1], c[2] - p.c[2]) > 0.25), k = p.rng.int(0, 5); return Array.from({ length: n }, (_, i) => a[(i + k) % a.length]); };
const heartAt = (a, x, y, s) => [x + (16 * sin(a) ** 3 * s) / 17, y - ((13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a) + 2.5) * s) / 17];
/** a coil on a disc: one line from the rim to the middle, n times round. at(a, q): the shape of it, for things that are not quite round */
const coil = (p, x, y, R, n, o = {}, at = (a, q) => [cos(a) * q, sin(a) * q]) => {
  const pitch = R / (n + 0.55), hw = pitch * 0.43, a0 = p.rng.range(0, TAU), pt = (a, q) => { const [u, v] = at(a, q); return [x + u, y + v]; };
  for (let q = R - pitch * 0.62, k = 0; q > 0; q -= pitch * 0.9, k++) p.tube(curve((t) => pt(t * TAU, q), 60), Math.min(q, pitch * 0.62), { shut: true, ...o, shade: -0.2, lump: 0.01 });
  p.set(); p.tube(curve((t) => pt(a0 + t * TAU * n, (R - hw * 1.5) * (1 - t * 0.97)), n * 44), hw, { nose: 0.2, nl: 5, tail: 0.7, ...o, shade: 0.03 }); p.set();
};
const crumbs = (p, y, half, n) => { for (let i = 0; i < n; i++) p.dot(p.cx + p.rng.signed() * half, y + p.rng.range(-0.01, 0.03) * p.S, p.S * p.rng.range(0.005, 0.012)); };

function pile(p) {
  const { S, rng } = p, H = S * rng.range(0.66, 0.74), y = p.cy + H * 0.52;
  p.pile(p.cx, y, H, { flip: rng.next() < 0.5, corn: rng.next() < 0.6 ? 1.1 : 0, cornR: S * 0.0085, mat: rng.pick([MAT.B4, MAT.B4, MAT.B3]) });
  crumbs(p, y - S * 0.01, H * 0.62, rng.int(3, 7));
}
function heart(p) {
  const { S, rng } = p, kind = rng.int(0, 2), x = p.cx, y = p.cy, R = S * 0.38, line = (s, dy = 0) => curve((t) => heartAt(PI + t * TAU, x, y + dy, s), 120);
  if (kind === 0) p.tube(line(R), S * 0.055, { corn: 0.9, cornR: S * 0.0085, nose: 0.8, tail: 0.6 });
  else if (kind === 1) { for (let i = 0; i < 5; i++) { p.tube(line(R * (1 - i * 0.215), -i * S * 0.006), S * 0.042, { shut: i < 4, shade: i & 1 ? 0.1 : -0.02 }); p.set(); } }
  else { // piped: a chain of little loops all the way round
    const n = 26; p.tube(line(R * 0.96), S * 0.03, { shut: true, shade: -0.12 }); p.set();
    p.tube(curve((t) => { const q = heartAt(PI + t * TAU, x, y, R), a = t * TAU * n; return [q[0] + cos(a) * S * 0.036, q[1] + sin(a) * S * 0.036]; }, n * 14), S * 0.0165);
  }
}
function ring(p) {
  const { S, rng, cx } = p, cy = p.cy - S * 0.045, R = S * 0.318, n = rng.int(20, 26), kind = rng.int(0, 1);
  p.tube(curve((t) => [cx + cos(t * TAU) * R, cy + sin(t * TAU) * R], 90), S * 0.05, { shut: true, shade: -0.14 }); p.set();
  if (kind) p.tube(curve((t) => { const a = t * TAU - PI / 2, b = t * TAU * n; return [cx + cos(a) * R + cos(b) * S * 0.052, cy + sin(a) * R + sin(b) * S * 0.052]; }, n * 14), S * 0.02);
  else for (let i = 0; i < n - 4; i++) { const a = (i / (n - 4)) * TAU, q = R + rng.signed() * S * 0.008; p.rosette(cx + cos(a) * q, cy + sin(a) * q, S * rng.range(0.052, 0.062), { shade: i & 1 ? 0.1 : -0.03 }); p.set(); }
  p.set();
  for (let i = 0; i < 9; i++) { const a = ((i + 0.5) / 9) * TAU + rng.signed() * 0.1; for (let j = 0; j < 3; j++) p.corn(cx + cos(a) * R + cos(j * 2.1 + i) * S * 0.014, cy + sin(a) * R + sin(j * 2.1 + i) * S * 0.014, S * 0.0095); }
  // a bow at the foot of it
  const b = mate(p.c), by = cy + R + S * 0.005, k = S * 0.115; p.set();
  for (const f of [-1, 1]) { p.tube(curve((t) => [cx + f * (S * 0.015 + t * k * 0.62), by + t * t * k * 1.1 + t * k * 0.25], 14), S * 0.019, { c: b, tail: 0.7 }); p.set(); }
  for (const f of [-1, 1]) { p.tube(curve((t) => { const a = t * TAU; return [cx + f * k * 0.62 * (1 - cos(a)), by - sin(a) * k * 0.42 * (1 - cos(a)) * 0.75]; }, 40), S * 0.021, { c: b }); p.set(); }
  p.blob(cx, by, S * 0.034, { c: b, shade: -0.06 });
}
/** once round the edge: t 0..1 -> [x, y, nx, ny] on a rounded frame, m in from the edge */
function frame(p, m, r) {
  const w = p.w - 2 * m, h = p.h - 2 * m, a = w - 2 * r, b = h - 2 * r, q = (PI / 2) * r, L = 2 * (a + b) + 4 * q;
  const seg = [[a, 0], [q, 1], [b, 2], [q, 3], [a, 4], [q, 5], [b, 6], [q, 7]];
  return { L, at(t) { let d = (((t % 1) + 1) % 1) * L; for (const [l, i] of seg) { if (d <= l || i === 7) { const side = i >> 1, f = (side * PI) / 2, X = [m + r, m + w, m + w - r, m][side], Y = [m, m + r, m + h, m + h - r][side], c = cos(f), s = sin(f); if (i & 1) { const u = d / r, ox = [m + w - r, m + w - r, m + r, m + r][side], oy = [m + r, m + h - r, m + h - r, m + r][side], g = f - PI / 2 + u; return [ox + cos(g) * r, oy + sin(g) * r, cos(g), sin(g)]; } return [X + c * d, Y + s * d, s, -c]; } d -= l; } return [0, 0, 0, 0]; } };
}
function border(p) {
  const { S, rng } = p, kind = rng.int(0, 2), F = frame(p, S * 0.085, S * 0.09);
  if (kind === 0) { const n = Math.round(F.L / (S * 0.088)); p.tube(curve((t) => { const [x, y] = F.at(t), a = t * TAU * n; return [x + cos(a) * S * 0.034, y + sin(a) * S * 0.034]; }, n * 14), S * 0.0155); }
  else if (kind === 1) { // a rope of two
    const n = Math.round(F.L / (S * 0.17)) * 2, c2 = mate(p.c); // at each crossing one goes under, the other over, turn about
    for (const over of [0, 1]) { for (let i = 0; i < n; i++) { const a = (i & 1) === over, up = (i & 1 ? -1 : 1) * (a ? 1 : -1); p.tube(curve((t) => { const v = t * 1.1 - 0.05, [x, y, nx, ny] = F.at((i + v) / n), q = sin((Math.min(1, Math.max(0, v)) - 0.5) * PI) * S * 0.026 * up; return [x + nx * q, y + ny * q]; }, 12), S * 0.0185, { c: a ? p.c : c2, nose: 0.9, tail: 0.9, lump: 0.02 }); } p.set(); }
  } else { const n = Math.round(F.L / (S * 0.1)); p.tube(curve((t) => { const [x, y, nx, ny] = F.at(t), q = sin(t * TAU * n) * S * 0.026; return [x + nx * q, y + ny * q]; }, n * 12), S * 0.02, { shut: true }); p.set(); for (let i = 0; i < n; i++) { const [x, y, nx, ny] = F.at((i + 0.75) / n); p.dot(x + nx * S * 0.03, y + ny * S * 0.03, S * 0.0135, { c: mate(p.c) }); } }
  p.set();
  const m = S * 0.1; for (const [x, y] of [[m, m], [p.w - m, m], [p.w - m, p.h - m], [m, p.h - m]]) { p.rosette(x, y, S * 0.068, { shade: 0.05 }); p.set(); p.corn(x, y, S * 0.011); }
}
function splat(p) {
  const { S, rng } = p, x = p.cx + rng.signed() * S * 0.03, y = p.cy + rng.signed() * S * 0.04, R = S * rng.range(0.15, 0.19), n = rng.int(11, 16), mat = MAT.B5, a0 = rng.range(0, TAU);
  p.blob(x, y, R, { mat, wob: 0.16 });
  for (let i = 0; i < n; i++) {
    const a = a0 + ((i + rng.signed() * 0.32) / n) * TAU, len = S * rng.pick([0.25, 0.29, 0.33, 0.37, 0.41]), hw = S * rng.range(0.012, 0.027), X = (d) => x + cos(a) * d, Y = (d) => y + sin(a) * d;
    p.tube([[X(R * 0.7), Y(R * 0.7)], [X(len * 0.75), Y(len * 0.75)]], hw * 1.5, { mat, nose: 1, tail: 0.3, swell: (t) => 1.25 - 0.85 * Math.sqrt(t) });
    p.blob(X(len * 0.78), Y(len * 0.78), hw * rng.range(1, 1.5), { mat, ry: hw * 0.95, rot: a });
    if (rng.next() < 0.75) p.dot(X(len + hw), Y(len + hw), hw * rng.range(0.45, 0.8), { mat });
  }
  p.drops(x, y, S * 0.43, rng.int(38, 60), S * 0.0125, { mat, pow: 0.45 });
  p.set(); for (let i = 0; i < rng.int(4, 9); i++) p.corn(x + rng.signed() * R * 0.75, y + rng.signed() * R * 0.75, S * 0.0095);
}
function smear(p) {
  const { S, rng } = p, up = rng.pick([-0.12, 0.1, -0.05]), W = p.w * 0.8, x0 = (p.w - W) / 2, y0 = p.cy, bow = rng.range(-0.06, 0.06) * S, n = 5, w2 = wave(rng.int(1, 9999)), at = (u, v) => [x0 + u * W, y0 + v * S + up * S * (u - 0.5) * 2 + bow * sin(u * PI) + w2(u * 0.7) * S * 0.008];
  // what was dropped, thick where it landed and thin where it was dragged to
  p.blob(...at(0.12, 0), S * 0.105, { wob: 0.16 });
  for (let i = 0; i < n; i++) { const v = (i / (n - 1) - 0.5) * 0.17, end = rng.range(0.78, 0.97); p.tube(curve((t) => at(0.12 + t * (end - 0.12), v * (1 - 0.15 * t)), 20), S * 0.024, { a: 0.8, tail: 0.15, tl: 9, swell: (t) => 1.15 - 0.6 * t }); }
  p.drops(...at(0.93, 0), S * 0.07, 9, S * 0.009, { sy: 1.3 });
  // four fingers go across it
  for (let i = 0; i < 4; i++) { const v = (i / 3 - 0.5) * 0.17, s = rng.range(0.05, 0.12), e = rng.range(0.86, 0.96); p.smear(curve((t) => at(s + t * (e - s), v + 0.006 * sin(t * 9 + i)), 46), S * 0.027, 0.9); }
  p.set(); for (let i = 0; i < 5; i++) { const [x, y] = at(rng.range(0.06, 0.3), rng.signed() * 0.07); p.corn(x, y, S * 0.0095); }
}
function star(p) {
  const { S, rng, cx, cy } = p, kind = rng.int(0, 2), rot = rng.signed() * 0.12, line = (R, k = 0.46) => { const v = Array.from({ length: 11 }, (_, i) => { const a = -PI / 2 + rot + (i / 10) * TAU, q = i & 1 ? R * k : R; return [cx + cos(a) * q, cy + S * 0.02 + sin(a) * q]; }); return v.slice(1).flatMap((b, i) => curve((t) => [v[i][0] + (b[0] - v[i][0]) * t, v[i][1] + (b[1] - v[i][1]) * t], 8)); };
  if (kind === 0) { p.tube(line(S * 0.4), S * 0.044, { shut: true, corn: 0.8, cornR: S * 0.0085 }); p.set(); p.tube(line(S * 0.21), S * 0.024, { shut: true, c: mate(p.c) }); }
  else if (kind === 1) for (let i = 0; i < 5; i++) { p.tube(line(S * (0.41 - i * 0.083), 0.5), S * 0.03, { shut: true, shade: i & 1 ? 0.1 : -0.03 }); p.set(); }
  else { // one line, over and under
    const v = Array.from({ length: 6 }, (_, i) => { const a = -PI / 2 + rot + ((i * 2) / 5) * TAU; return [cx + cos(a) * S * 0.41, cy + S * 0.02 + sin(a) * S * 0.41]; });
    for (let i = 0; i < 5; i++) { p.tube([v[i], v[i + 1]], S * 0.036, { nose: 0.7, tail: 0.6, shade: i & 1 ? 0.08 : 0 }); p.set(); }
  }
}
function smile(p) {
  const { S, rng, cx, cy } = p, R = S * 0.36, full = rng.next() < 0.6, wink = rng.next() < 0.35, mouth = rng.int(0, 2), face = full ? (light(p.c) < 0.2 ? mate(p.c) : light(p.c) < 0.45 && rng.next() < 0.5 ? C.yellow : p.c) : p.c, ink = full ? (light(face) > 0.3 ? C.dark : C.white) : p.c;
  if (full) coil(p, cx, cy, R, 5, { c: face }); else { const w2 = wave(rng.int(1, 9999)); p.tube(curve((t) => { const a = -PI / 2 + t * TAU * 1.02, q = R * (1 + 0.018 * w2(t)); return [cx + cos(a) * q, cy + sin(a) * q]; }, 90), S * 0.042, { corn: 0.5, cornR: S * 0.0085, nose: 0.7 }); p.set(); }
  const ey = cy - R * 0.26, ex = R * 0.36, eye = (x) => { if (full) { p.blob(x, ey, S * 0.055, { c: C.white, ry: S * 0.072, wob: 0.03, even: 0.4 }); p.set(); p.blob(x + S * 0.012, ey + S * 0.014, S * 0.028, { c: C.black, wob: 0.03 }); p.set(); p.dot(x + S * 0.002, ey, S * 0.009, { c: C.white, even: 0.2 }); } else p.blob(x, ey, S * 0.04, { ry: S * 0.056, wob: 0.04 }); p.set(); };
  eye(cx - ex);
  if (wink) p.tube(curve((t) => [cx + ex + (t - 0.5) * S * 0.12, ey + S * 0.008 - sin(t * PI) * S * 0.035], 14), S * 0.018, { c: ink }); else eye(cx + ex);
  p.set();
  const wide = R * (mouth === 1 ? 0.5 : 0.58), my = cy + R * 0.2, lip = (d) => curve((t) => { const a = PI * (0.06 + 0.88 * t); return [cx - cos(a) * wide, my + sin(a) * R * d]; }, 30);
  if (mouth === 2) { p.blob(cx, my + R * 0.17, wide * 0.72, { ry: R * 0.25, c: full ? C.dark : p.c, wob: 0.02 }); p.set(); p.blob(cx + S * 0.01, my + R * 0.29, wide * 0.36, { ry: R * 0.11, c: C.pink, wob: 0.03 }); p.set(); }
  else { p.tube(lip(0.4), S * 0.025, { c: ink, nose: 0.6, tail: 0.6 }); if (mouth === 1) { p.set(); p.blob(cx + wide * 0.42, my + R * 0.42, S * 0.038, { ry: S * 0.052, c: C.pink, rot: -0.3 }); } }
}
function feet(p) {
  const { S, rng } = p, n = (p.h > p.w * 1.15 ? 7 : 6) - rng.int(0, 1), f = rng.next() < 0.5 ? 1 : -1, down = rng.next() < 0.3, k = S * rng.range(0.105, 0.128), veer = rng.signed() * S * 0.13, m = S * 0.19, w2 = wave(rng.int(1, 9999)), way = (t) => [p.cx + f * (-0.5 + t) * (p.w - 2 * m) + sin(t * TAU) * veer + w2(t * 0.5) * S * 0.02, down ? m + t * (p.h - 2 * m) : p.h - m - t * (p.h - 2 * m)];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), [x, y] = way(t), [a, b] = way(t + 0.02), [c, d] = way(t - 0.02), h = Math.atan2(b - d, a - c), side = i & 1 ? 1 : -1, thin = 1 - 0.42 * t, turn = h + side * 0.12, u = cos(turn), v = sin(turn), X = x - sin(h) * side * k * 0.62, Y = y + cos(h) * side * k * 0.62;
    const q = (fw, sd) => [X + u * fw * k - v * sd * side * k, Y + v * fw * k + u * sd * side * k], o = { a: thin, rot: turn, wob: 0.05 };
    p.blob(...q(-0.72, 0.04), k * 0.3, { ...o, ry: k * 0.255 }); // heel
    p.tube([q(-0.6, 0.1), q(-0.1, 0.13), q(0.22, 0.04)], k * 0.19, { ...o, nose: 1, tail: 1 }); // the outer edge of the sole
    p.blob(...q(0.3, 0), k * 0.31, { ...o, ry: k * 0.4 }); // ball
    [[0.86, -0.27, 0.165], [0.9, -0.03, 0.115], [0.84, 0.15, 0.1], [0.74, 0.3, 0.09], [0.6, 0.43, 0.08]].forEach(([fw, sd, r]) => p.blob(...q(fw, sd), k * r, { ...o, ry: k * r * 0.86, wob: 0.03 }));
  }
  const [x, y] = way(-0.02); p.drops(x, y, S * 0.07, 9, S * 0.009);
}
function rainbow(p) {
  const { S, rng, cx } = p, kind = rng.int(0, 2), hues = kind === 2 ? [C.dark, C.brown, C.mid, hex('#A8703F'), C.caramel, hex('#E6C79A')] : [C.red, hex('#E27B3A'), C.yellow, C.green, C.blue, C.purple], hw = S * 0.027, R = S * 0.375, y = p.cy + S * 0.2;
  hues.forEach((c, i) => { const q = R - i * hw * 1.78, f = i & 1; p.tube(curve((t) => { const a = PI * (f ? 1 - t : t); return [cx - cos(a) * q, y - sin(a) * q]; }, 60), hw, { c, nose: 0.9, tail: 0.9 }); p.set(); });
  for (const f of [-1, 1]) {
    const x = cx + f * (R - hw * 4.4);
    if (kind === 1) p.pile(x, y + S * 0.1, S * 0.24, { c: p.c, flip: f < 0 });
    else { const o = { c: C.white, even: 0.45, wob: 0.05 }; p.blob(x, y + S * 0.026, S * 0.118, { ...o, ry: S * 0.046 }); p.set(); for (const [dx, dy, r] of [[-0.066, -0.002, 0.04], [0.068, 0.002, 0.038], [0.002, -0.026, 0.052]]) { p.blob(x + dx * S, y + dy * S, r * S, o); p.set(); } }
  }
}
function words(p, text) {
  const { S, rng } = p, t = plain(text) || 'POO', m = S * 0.075, f = fit(t, p.w - 2 * m, p.h - 2 * m, S * 0.34), k = f.k, tall = (f.lines.length * lineHeight - 46) * k; let y = p.cy - tall / 2;
  const hw = Math.max(3.4, 9.2 * k), jolly = Math.min(1, k * 0.9);
  for (const l of f.lines) {
    let x = p.cx - (width(l) * k) / 2;
    for (const ch of l) {
      const g = glyph(ch), rot = rng.signed() * 0.05 * jolly, dy = rng.signed() * 3 * k * jolly, c = cos(rot), s = sin(rot), at = ([a, b]) => { const u = (a - g.w / 2) * k, v = (b - 50) * k; return [x + (g.w / 2) * k + u * c - v * s, y + 40 * k + dy + u * s + v * c]; };
      for (const q of g.lines) { const short = q.length === 2 && Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]) < 2; if (short) p.dot(...at(q[0]), Math.max(3.4, 11 * k)); else p.tube(q.map(at), hw, { nose: 0.8, tail: 0.75, nl: 0.7, tl: 0.8, lump: 0.05, shut: q.closed, r: Math.max(2.2, Math.min(8, hw * 0.42)) }); }
      if (g.dots) for (const q of g.dots) p.bit(...at(q), Math.max(1.8, 3.1 * k));
      x += (g.w + letterGap) * k;
    }
    y += lineHeight * k;
  }
}
function scribble(p) {
  const { S, rng } = p, rows = rng.int(2, 3), W = p.w * 0.74, n = rng.int(5, 7), hw = S * rng.range(0.017, 0.022), rowH = S * 0.23, w2 = wave(rng.int(1, 9999)), all = [];
  for (let r = 0; r < rows; r++) for (let i = 0; i <= n * 30; i++) { const t = i / (n * 30), u = r & 1 ? 1 - t : t, a = t * TAU * n, amp = S * (0.062 + 0.026 * w2(t + r * 0.37)); all.push([p.cx + (u - 0.5) * W * 0.88 - (r & 1 ? -1 : 1) * sin(a) * amp * 0.95, p.cy + (r - (rows - 1) / 2) * rowH - cos(a) * amp + (t - 0.5) * S * 0.03]); }
  const part = 15; for (let i = 0; i < all.length - 1; i += part) { const end = Math.min(all.length, i + part + 2); p.tube(all.slice(i, end), hw, { nose: i ? 1 : 0.6, tail: end === all.length ? 0.4 : 1, lump: 0.02 }); p.set(); }
}
function balloon(p) {
  const { S, rng, cx, cy } = p, n = rng.pick([1, 3, 3]), cols = [p.c, ...party(p, 2)], at = n === 1 ? [[0, -0.12, 0.25]] : [[-0.2, -0.13, 0.155], [0.2, -0.1, 0.15], [0, -0.23, 0.165]], hand = [cx + rng.signed() * S * 0.03, cy + S * 0.42], tie = [];
  at.forEach(([x, y, r]) => { const X = cx + x * S, Y = cy + (y + r * 1.19) * S; tie.push([X, Y]); p.tube(curve((t) => [X + (hand[0] - X) * t * t * (3 - 2 * t) + sin(t * 9 + x * 9) * S * 0.013 * sin(t * PI), Y + (hand[1] - Y) * t], 40), S * 0.0085, { c: C.dark, tail: 0.6 }); }); p.set();
  if (n > 1) { p.rosette(hand[0], hand[1] - S * 0.01, S * 0.032, { c: C.dark }); p.set(); }
  at.forEach(([x, y, r], i) => {
    const X = cx + x * S, Y = cy + y * S, c = cols[i], hw = r * S * 0.17, R = r * S - hw;
    p.tube([[X, tie[i][1] - S * 0.018], [X, tie[i][1] + S * 0.008]], S * 0.02, { c, swell: (t) => 0.55 + 0.6 * t }); p.set();
    coil(p, X, Y, R + hw, 4, { c }, (a, q) => [cos(a) * q * 0.92, sin(a) * q * (sin(a) > 0 ? 1.02 + 0.17 * sin(a) ** 3 : 1.02)]);
    p.blob(X - r * S * 0.36, Y - r * S * 0.42, r * S * 0.13, { c: mixc(c, [1, 1, 1], 0.72), ry: r * S * 0.075, rot: -0.8, even: 0.4 }); p.set();
  });
}
function flower(p) {
  const { S, rng, cx } = p, n = rng.int(5, 8), y = p.cy - S * 0.13, R = S * 0.25, bend = rng.signed() * S * 0.05, dark = light(p.c) < 0.3, a0 = rng.range(0, TAU), stem = (t) => [cx + bend * sin(t * PI) * 1.4, y + t * S * 0.56];
  p.tube(curve(stem, 20), S * 0.021, { c: C.green, nose: 1 }); p.set();
  for (const f of [-1, 1]) { const [x, yy] = stem(f < 0 ? 0.62 : 0.76); p.tube(curve((t) => { const a = t * PI; return [x + f * (1 - cos(a)) * S * 0.075, yy - (1 - cos(a)) * S * 0.045 + sin(a) * S * 0.035]; }, 20), S * 0.027, { c: C.green, shade: 0.06, tail: 0.2, tl: 3, swell: (t) => 0.6 + 0.8 * sin(t * PI) }); p.set(); }
  for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU, w = Math.min(0.62, (PI / n) * 0.98), long = R; p.tube(curve((t) => { const b = t * TAU, d = long * (0.62 - 0.38 * cos(b)), e = sin(b) * long * w * 0.62; return [cx + cos(a) * d - sin(a) * e, y + sin(a) * d + cos(a) * e]; }, 40), S * (n > 6 ? 0.023 : 0.029), { shade: i & 1 ? 0.09 : 0 }); p.set(); }
  p.rosette(cx, y, S * 0.082, { c: dark ? C.yellow : C.mid }); p.set();
  for (let i = 0; i < 5; i++) p.corn(cx + cos(i * 1.26) * S * 0.028, y + sin(i * 1.26) * S * 0.028, S * 0.009);
}
function cake(p) {
  const { S, rng, cx } = p, foot = p.cy + S * 0.33, ice = mate(p.c), T = [[0.36, 0.05, 3], [0.25, 0.045, 3]], n = rng.int(3, 5); let y = foot;
  p.tube([[cx - S * 0.42, foot + S * 0.03], [cx + S * 0.42, foot + S * 0.03]], S * 0.016, { c: C.white, even: 0.4 }); p.set();
  T.forEach(([half, hw, rows], j) => {
    for (let i = 0; i < rows; i++) { y -= hw * S * (i ? 1.55 : 0.75); const l = (half - hw * 0.6) * S, d = i & 1 ? -1 : 1; p.tube(curve((t) => [cx + (t * 2 - 1) * l * d, y + S * 0.006 * sin(t * PI)], 12), hw * S, { shade: i & 1 ? 0.08 : 0, nose: 0.6, tail: 0.6, corn: j ? 0 : 0.5, cornR: S * 0.0085 }); p.set(); }
    y -= hw * S * 0.72; const k = j ? 6 : 8, l = half * S * 0.93, yy = y; // icing that runs over the edge
    p.tube(curve((t) => [cx + (t * 2 - 1) * l, yy + S * 0.012 + S * 0.024 * (1 - cos(t * TAU * k)) * 0.5 * (0.8 + 0.3 * sin(t * 23 + j))], k * 12), S * 0.0225, { c: ice }); p.set(); y -= S * 0.012;
  });
  const cols = party(p, n);
  for (let i = 0; i < n; i++) { const x = cx + (i - (n - 1) / 2) * S * (0.36 / n), top = y - S * 0.115 - (i & 1 ? S * 0.015 : 0); p.tube([[x, y + S * 0.005], [x, top]], S * 0.0145, { c: cols[i], lump: 0.01 }); p.set(); p.tube([[x, top - S * 0.008], [x + S * 0.003, top - S * 0.062]], S * 0.017, { c: C.yellow, nose: 0.7, tail: 0.15, tl: 2.4, fx: FX.GLOW }); p.dot(x, top - S * 0.017, S * 0.008, { c: C.red, fx: FX.GLOW }); p.set(); }
}
function snail(p) {
  const { S, rng, cy } = p, f = rng.next() < 0.5 ? 1 : -1, X = (x) => p.cx + f * x * S, foot = cy + S * 0.19, body = mate(p.c), y = (v) => foot - v * S, turns = rng.range(2.3, 2.9);
  p.tube(curve((t) => [X(-0.42 + t * 0.12), y(-0.028)], 8), S * 0.006, { c: C.white, a: 0.7 });
  for (const [dx, h] of [[0.29, 0.31], [0.375, 0.285]]) { p.tube(curve((t) => [X(0.3 + (dx - 0.28) * t + 0.02 * t), y(0.16 + (h - 0.16) * t)], 10), S * 0.0125, { c: body }); }
  p.tube(curve((t) => (t < 0.7 ? [X(-0.42 + (t / 0.7) * 0.6), y(0.02 + 0.006 * sin(t * 14))] : [X(0.18 + 0.14 * sin(((t - 0.7) / 0.3) * PI * 0.5)), y(0.02 + 0.13 * (1 - cos(((t - 0.7) / 0.3) * PI * 0.5)))]), 50), S * 0.046, { c: body, nose: 0.2, nl: 5, tail: 0.9, swell: (t) => 0.8 + 0.42 * t }); p.set();
  for (const [dx, h] of [[0.33, 0.325], [0.417, 0.3]]) { p.blob(X(dx), y(h), S * 0.03, { c: C.white, even: 0.4, wob: 0.02 }); p.set(); p.blob(X(dx + 0.009), y(h - 0.002), S * 0.015, { c: C.black }); p.set(); }
  p.tube(curve((t) => [X(0.315 + t * 0.055), y(0.128 - 0.022 * sin(t * PI))], 10), S * 0.0085, { c: C.dark }); p.set();
  const sx = X(-0.08), sy = y(0.235), hw = S * 0.035; p.blob(sx, sy, S * 0.205, { shade: -0.22, wob: 0.02 }); p.set(); p.tube(curve((t) => { const q = (S * 0.215 - hw) * (1 - t * 0.93), a = PI * 0.62 - t * TAU * turns; return [sx + f * cos(a) * q, sy + sin(a) * q]; }, 150), hw, { nose: 0.7, tail: 0.7, swell: (t) => 1.05 - 0.4 * t, corn: 0.5, cornR: S * 0.0085 });
}
function pellets(p) {
  const { S, rng } = p, kind = rng.int(0, 1), w2 = wave(rng.int(1, 9999)), m = S * 0.14, n = kind ? 64 : 58, put = [];
  for (let i = 0, guard = 0; i < n && guard < 4000; guard++) {
    const t = rng.next(), r = S * rng.range(0.0155, 0.0235); let x, y;
    if (kind) { const c = i % 4, a = rng.range(0, TAU), d = Math.sqrt(rng.next()) * S * 0.105; x = p.cx + [-0.24, 0.22, -0.16, 0.25][c] * (p.w - m) + cos(a) * d; y = p.cy + [-0.27, -0.13, 0.14, 0.29][c] * (p.h - m) + sin(a) * d * 0.7; }
    else { x = m + t * (p.w - 2 * m); y = p.cy + w2(t * 0.62) * p.h * 0.2 + rng.gauss() * S * 0.03; }
    if (x < m * 0.6 || y < m * 0.6 || x > p.w - m * 0.6 || y > p.h - m * 0.6 || put.some((q) => Math.hypot(q[0] - x, q[1] - y) < (q[2] + r) * 0.93)) continue;
    put.push([x, y, r]); i++;
  }
  for (const [x, y, r] of put) p.pellet(x, y, r, { shade: 0 });
}
function bang(p) {
  const { S, rng, cx, cy } = p, cols = [p.c, ...party(p, 3)], tall = p.h > p.w, at = tall ? [[-0.12, -0.2, 0.3], [0.2, 0.12, 0.23], [-0.2, 0.31, 0.17]] : [[-0.2, -0.06, 0.3], [0.22, -0.14, 0.23], [0.14, 0.26, 0.16]];
  at.forEach(([x, y, r], j) => {
    const X = cx + x * (tall ? S : Math.min(p.w, S * 1.4)), Y = cy + y * (tall ? Math.min(p.h, S * 1.35) : S), R = r * S, n = Math.round(10 + r * 20), a0 = rng.range(0, TAU), c = cols[j], c2 = j ? mate(c) : cols[3];
    for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU, far = i & 1 ? 0.72 : 0.92, e = R * 0.02 * rng.signed(), q = (d) => [X + cos(a) * d * R - sin(a) * e, Y + sin(a) * d * R + cos(a) * e]; p.tube([q(0.27), q(far)], R * 0.047, { c: i & 1 ? c2 : c, nose: 0.15, nl: 7, tail: 0.9 }); p.dot(...q(far + 0.13), R * 0.036, { c: i & 1 ? c2 : c }); }
    p.blob(X, Y, R * 0.13, { c, wob: 0.12 }); p.set();
  });
}

/** Every automatic painting. The ids are what a card file holds (auto.kind): never rename one. */
export const AUTOS = [
  { id: 'pile', name: 'Swirl pile', hint: 'One perfect pile, right in the middle.', go: pile },
  { id: 'heart', name: 'Heart', hint: 'From the bottom of my heart.', go: heart },
  { id: 'smile', name: 'Happy face', hint: 'It is pleased to see you.', go: smile },
  { id: 'words', name: 'Your words', hint: 'A few words, squeezed out by hand.', needsText: true, go: words },
  { id: 'splat', name: 'Splatter', hint: 'It hit the page at speed.', go: splat },
  { id: 'smear', name: 'Smear', hint: 'Somebody wiped a hand across it.', go: smear },
  { id: 'border', name: 'Border', hint: 'Piped all the way round the edge.', go: border },
  { id: 'ring', name: 'Wreath', hint: 'With corn for berries and a bow.', go: ring },
  { id: 'star', name: 'Star', hint: 'For a star turn.', go: star },
  { id: 'rainbow', name: 'Rainbow', hint: 'Every colour it comes in.', go: rainbow },
  { id: 'balloon', name: 'Balloons', hint: 'Full of the usual gas.', go: balloon },
  { id: 'cake', name: 'Birthday cake', hint: 'Do not ask what kind.', go: cake },
  { id: 'flower', name: 'Flower', hint: 'Well fertilised.', go: flower },
  { id: 'feet', name: 'Footprints', hint: 'Somebody trod in it.', go: feet },
  { id: 'snail', name: 'Snail', hint: 'Slow, but it gets there.', go: snail },
  { id: 'bang', name: 'Fireworks', hint: 'Lit at the wrong end.', go: bang },
  { id: 'pellets', name: 'Rabbit was here', hint: 'Little round ones, all over.', go: pellets },
  { id: 'scribble', name: 'Scribble', hint: 'Round and round without stopping.', go: scribble },
].map((a) => ({ needsText: false, ...a }));
/** other words for the same thing, so a card or a template that says it differently still gets its painting */
const ALSO = { swirl: 'pile', poop: 'pile', hearts: 'heart', wreath: 'ring', frame: 'border', edge: 'border', splatter: 'splat', spray: 'splat', wipe: 'smear', face: 'smile', happy: 'smile', smiley: 'smile', footprints: 'feet', prints: 'feet', text: 'words', word: 'words', lettering: 'words', balloons: 'balloon', fireworks: 'bang', firework: 'bang', birthday: 'cake', scrawl: 'scribble', rabbit: 'pellets' };
export const autoOf = (kind) => AUTOS.find((a) => a.id === kind) || AUTOS.find((a) => a.id === ALSO[kind]) || AUTOS[0];
