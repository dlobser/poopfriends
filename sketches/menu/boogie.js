// Main-page mockups, round 3 (2026-12-28). The user: "A is the closest - but you really nailed the clay ui look in pootoones so please
// copy that rendering style - and it can be much more dense ... i should be able to see everything on one page on a computer", and, with
// a picture of a busy grid painting of big and small blocks on lines of little squares: "i dn't like these colors (pootoones has better
// colors) but I do kind of like the vibe and difference between shape sizes and the busyness of it".
// So: the whole page is ONE picture pressed by PooToones' own clay press (pootoones/js/art/kit.js, read only), in PooToones' colours,
// fitted to the window. Links and the games' screens are laid over it. No screen effects.
import { press, closePress, CLAY as K } from '/pootoones/js/art/kit.js';
import { GAMES, CATS, switcher } from './games.js';

/* ---------- a seeded dice, matrices ---------- */
const dice = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
const at = (x, y, deg = 0, cx = 0, cy = 0) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return mul([1, 0, 0, 1, x + cx, y + cy], mul([c, s, -s, c, 0, 0], [1, 0, 0, 1, -cx, -cy])); };
const boxOf = (M, x0, y0, x1, y1, pad = 1) => { const xs = [], ys = []; for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { xs.push(M[0] * x + M[2] * y + M[4]); ys.push(M[1] * x + M[3] * y + M[5]); } return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad]; };
const f = (n) => Math.round(n * 100) / 100;

/* ---------- letters rolled from coils of clay: strokes on a 4 x 6 box ---------- */
const O = 'M2 0Q0 0 0 3Q0 6 2 6Q4 6 4 3Q4 0 2 0Z', P = 'M0 6L0 0L2.4 0Q4.2 .2 4 1.8Q3.8 3.4 2.2 3.4L0 3.4';
const GLY = {
  A: 'M0 6L2 0L4 6M1 3.7L3 3.7', B: 'M0 0L0 6M0 0L2.3 0Q3.9 .2 3.7 1.6Q3.5 3 2 3L0 3M2 3Q4.2 3.2 4 4.6Q3.8 6 2.2 6L0 6', C: 'M4 1.2Q3 -.2 1.8 0Q0 .4 0 3Q0 5.6 1.8 6Q3 6.2 4 4.8',
  D: 'M0 0L0 6L1.6 6Q4 5.6 4 3Q4 .4 1.6 0L0 0', E: 'M3.8 0L0 0L0 6L3.8 6M0 3L3 3', F: 'M3.8 0L0 0L0 6M0 3L3 3', G: 'M4 1.2Q3 -.2 1.8 0Q0 .4 0 3Q0 5.6 1.8 6Q3.6 6.2 4 4.6L4 3.3L2.4 3.3',
  H: 'M0 0L0 6M4 0L4 6M0 3L4 3', I: 'M.5 0L.5 6', J: 'M3.4 0L3.4 4.4Q3.2 6 1.7 6Q.4 6 0 4.6', K: 'M0 0L0 6M3.8 0L0 3.5M1.4 2.5L4 6', L: 'M0 0L0 6L3.6 6', M: 'M0 6L0 0L2.5 3.6L5 0L5 6',
  N: 'M0 6L0 0L4 6L4 0', O, P, Q: O + 'M2.6 4.4L4.2 6.4', R: P + 'M2 3.4L4 6', S: 'M3.8 1Q3 -.2 1.8 0Q.2 .2 .3 1.6Q.4 2.8 2 3Q3.8 3.3 3.8 4.5Q3.8 6 2 6Q.6 6 0 4.9', T: 'M0 0L4 0M2 0L2 6',
  U: 'M0 0L0 4Q0 6 2 6Q4 6 4 4L4 0', V: 'M0 0L2 6L4 0', W: 'M0 0L1.2 6L2.6 2L4 6L5.2 0', X: 'M0 0L4 6M4 0L0 6', Y: 'M0 0L2 3L4 0M2 3L2 6', Z: 'M0 0L4 0L0 6L4 6',
  1: 'M.3 1.3L1.6 0L1.6 6', 2: 'M.2 1.3Q.6 0 2 0Q3.8 .1 3.7 1.6Q3.6 2.8 .2 6L4 6', '-': 'M.5 3.2L2.9 3.2',
};
const ADV = { I: 1, M: 5, W: 5.2, 1: 2, '-': 3.4, ' ': 2.2 }, GAP = 1.7;
const wide = (str) => { let w = 0; for (const ch of str.toUpperCase()) w += (ADV[ch] ?? 4) + GAP; return w - GAP; };
/** a word as one clay piece: x, y its left top, s its size (letters are 6 * s tall) */
function word(str, x, y, s, c, M, o = {}) {
  const parts = []; let cx = 0;
  for (const ch of str.toUpperCase()) { if (GLY[ch]) parts.push({ d: GLY[ch], m: mul(M, [s, 0, 0, s, x + cx * s, y]), w: o.fat ?? 1.3 }); cx += (ADV[ch] ?? 4) + GAP; }
  return { parts, c, t: (o.t ?? 0.8) * s, r: 0.62 * s, lump: 0.25, gloss: o.gloss ?? 0.2, glow: o.glow ?? 0, box: boxOf(M, x, y, x + cx * s, y + 6 * s, 1.5 * s + 1) };
}

/* ---------- shapes ---------- */
/** a slab cut by hand: a rectangle whose edges and corners are a little off */
function slab(x, y, w, h, r, R) {
  r = Math.min(r, w / 2.2, h / 2.2); const j = (k = 1) => (R() - 0.5) * r * 0.55 * k;
  return `M${f(x + r)} ${f(y + j(0.4))}Q${f(x + w / 2)} ${f(y + j())} ${f(x + w - r)} ${f(y + j(0.4))}Q${f(x + w)} ${f(y)} ${f(x + w + j(0.4))} ${f(y + r)}Q${f(x + w + j())} ${f(y + h / 2)} ${f(x + w + j(0.4))} ${f(y + h - r)}`
    + `Q${f(x + w)} ${f(y + h)} ${f(x + w - r)} ${f(y + h + j(0.4))}Q${f(x + w / 2)} ${f(y + h + j())} ${f(x + r)} ${f(y + h + j(0.4))}Q${f(x)} ${f(y + h)} ${f(x + j(0.4))} ${f(y + h - r)}Q${f(x + j())} ${f(y + h / 2)} ${f(x + j(0.4))} ${f(y + r)}Q${f(x)} ${f(y)} ${f(x + r)} ${f(y + j(0.4))}Z`;
}
const round = (cx, cy, r) => `M${f(cx - r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 0 ${f(cx + r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 0 ${f(cx - r)} ${f(cy)}Z`;
const LIGHT_INK = new Set([K.gold, K.mint, K.lil, K.paper, K.blush, K.lime, K.oat, K.white]);
const inkOn = (c) => (LIGHT_INK.has(c) ? K.ink : K.white);

/* ---------- the four looks ---------- */
export const LOOKS = {
  a: { name: 'boogie', table: '#22707A', prick: K.tealD, street: K.paper, pips: [K.pink, K.sky, K.ink, K.gold, K.tan, K.mint], group: { adventure: K.pink, versus: K.gold, shots: K.mint, make: K.sky }, other: [K.plum, K.lil, K.tan, K.paper], cab: false, tilt: 0 },
  b: { name: 'cabinets', table: '#22707A', prick: K.tealD, street: K.lil, pips: [K.pink, K.gold, K.paper, K.ink, K.mint], group: { adventure: K.pink, versus: K.gold, shots: K.tan, make: K.mint }, other: [K.plum, K.sky, K.paper, K.rose], cab: true, tilt: 0, plan: 2 },
  c: { name: 'night', table: K.aub, prick: '#2a1030', street: K.plum, pips: [K.gold, K.pink, K.mint, K.sky, K.white], group: { adventure: K.pink, versus: K.gold, shots: K.mint, make: K.sky }, other: [K.teal, K.lil, K.tan, K.rose], cab: true, tilt: 0, glow: 0.55,
       light: { key: [0.62, 0.56, 0.66], sky: [0.26, 0.24, 0.40], ground: [0.16, 0.10, 0.18] } },
  d: { name: 'tossed', table: K.plum, prick: K.aub, street: null, pips: [K.pink, K.gold, K.mint, K.sky, K.paper, K.tan], group: { adventure: K.pink, versus: K.gold, shots: K.mint, make: K.sky }, other: [K.teal, K.lil, K.tan, K.paper], cab: true, tilt: 4.5, plan: 2 },
};

/* ---------- where things go. Units: the wide sheet is 320 x 180, the tall one 180 x 474. ---------- */
const WIDE = { W: 320, H: 180,
  logo: [6, 7, 78, 48], fill: [[6, 59, 36, 11], [46, 59, 38, 11], [192, 58, 24, 12], [220, 58, 30, 12], [62, 135, 9, 39], [212, 123, 38, 20]],
  games: { flushed: [92, 9, 92, 61], skid: [192, 9, 58, 45], angry: [258, 9, 56, 49], golf: [258, 63, 56, 57], fighter: [6, 82, 66, 45], puzzle: [78, 82, 56, 39], runs: [140, 82, 110, 35, 'wide'],
           painter: [6, 135, 52, 39], studio: [78, 129, 62, 45], toones: [146, 123, 60, 51] },
  tabs: { adventure: [100, 3], shots: [262, 3], versus: [10, 76], make: [10, 129] },
  streets: [[4, 72.6, 250, 4], [252.4, 4, 4, 172], [186, 6, 4, 66], [140, 118.4, 112, 3.6], [72.4, 78, 4, 98], [4, 129.6, 68, 3.6], [256, 121.6, 60, 3.6]],
  pals: [[212, 145, 40, 31, '/menu/studio-wombat.png'], [258, 127, 30, 47, '/menu/runs-rabbit.png'], [286, 131, 30, 43, '/menu/skid-cow.png', true]],
  old: [303, 121.4, 4.2] };
// a second way to lay the wide sheet: the sign in the middle, the games round it
const WIDE2 = { W: 320, H: 180,
  logo: [116, 63, 90, 46], fill: [[72, 83, 34, 7], [180, 163, 50, 11], [114, 56.6, 56, 4.6], [232, 116, 26, 7]],
  games: { flushed: [6, 9, 100, 66], skid: [6, 83, 62, 46], painter: [114, 9, 56, 45], studio: [176, 9, 64, 49], toones: [246, 9, 68, 53], angry: [216, 68, 98, 40, 'wide'],
           runs: [6, 137, 96, 37, 'wide'], fighter: [114, 118, 60, 56], puzzle: [180, 118, 50, 42], golf: [262, 114, 52, 60] },
  tabs: { adventure: [10, 3], make: [118, 3], shots: [268, 106.6], versus: [10, 129.4] },
  streets: [[4, 77.4, 104, 3.6], [108.2, 4, 3.6, 172], [112, 110.6, 146, 3.4], [209.4, 62, 3.4, 48], [4, 131.4, 102, 3.6]],
  pals: [[72, 91, 34, 42, '/menu/skid-cow.png'], [231, 124, 30, 52, '/menu/runs-rabbit.png']],
  old: [246, 112.3, 4.2] };
const TALL = { W: 180, H: 474,
  logo: [20, 6, 140, 44], fill: [[6, 18, 10, 24], [164, 10, 10, 30], [116, 114, 26, 20], [146, 114, 28, 20], [96, 204, 78, 6], [122, 410, 52, 16]],
  games: { flushed: [6, 60, 104, 74], skid: [116, 60, 58, 50], fighter: [6, 146, 84, 60], puzzle: [96, 146, 78, 54], runs: [6, 214, 168, 42, 'wide'], angry: [6, 268, 80, 60], golf: [92, 268, 82, 66],
           painter: [6, 344, 84, 62], studio: [96, 344, 78, 58], toones: [6, 412, 110, 54] },
  tabs: { adventure: [10, 54], versus: [10, 140], shots: [10, 262], make: [10, 338] },
  streets: [[4, 136.6, 172, 4], [4, 258.4, 172, 4], [4, 334.4, 172, 4], [110.4, 58, 3.6, 78], [90.4, 142, 3.6, 68]],
  pals: [[120, 428, 30, 44, '/menu/runs-rabbit.png'], [146, 430, 30, 42, '/menu/skid-cow.png', true]],
  old: [168, 258.2, 4.2] };

function build(look, wideSheet, H) {
  const L = wideSheet ? (look.plan === 2 ? WIDE2 : WIDE) : TALL, sy = H / L.H, R = dice(11 + look.name.length * 7), pieces = [], links = [], glow = look.glow || 0;
  const Y = (y) => y * sy, tiltOf = () => (look.tilt ? (R() - 0.5) * 2 * look.tilt : 0);
  // the table, pricked all over with a stick
  pieces.push({ d: `M-20 -20H${L.W + 20}V${H + 20}H-20Z`, c: look.table, w: 0, t: 4, r: 1, lump: 0.6 });
  { let d = ''; const st = 3.8; for (let y = 1.5, k = 0; y < H; y += st / 2, k++) for (let x = 1.5 + (k % 2) * st / 2; x < L.W; x += st) d += `M${f(x)} ${f(y)}h.01`; pieces.push({ d, c: look.prick, w: 0.85, t: 0.55, r: 0.3, cut: 1, o: 0.7, lump: 0 }); }
  // the lines, and the little squares that ride on them
  if (look.street) for (const [x, y0, w, h0] of L.streets) {
    const y = Y(y0), h = w > h0 ? h0 : h0 * sy, M = at(0, 0);
    pieces.push({ d: slab(x, y, w, h, 1.2, R), c: look.street, t: 1.5, r: 1, lump: 0.5, box: boxOf(M, x, y, x + w, y + h, 2) });
    const long = Math.max(w, h), n = Math.floor(long / 6.4), parts = {};
    for (let i = 0; i < n; i++) { if (R() < 0.24) continue; const c = look.pips[(R() * look.pips.length) | 0], s = 2.3 + R() * 1.1, p = 3 + i * ((long - 6) / Math.max(1, n - 1)), px = w > h ? x + p : x + w / 2, py = w > h ? y + h / 2 : y + p;
      (parts[c] = parts[c] || []).push({ d: slab(px - s / 2, py - s / 2, s, s, 0.5, R) }); }
    for (const c of Object.keys(parts)) pieces.push({ parts: parts[c], c, t: 1.1, r: 0.7, lump: 0.3, gloss: 0.35, glow: c === K.ink ? 0 : glow, box: boxOf(M, x, y, x + w, y + h, 2) });
  } else {      // no lines: the little squares are thrown about instead
    const parts = {}; for (let i = 0; i < 90; i++) { const c = look.pips[(R() * look.pips.length) | 0], s = 2.2 + R() * 2.4, m = at(R() * L.W, R() * H, R() * 90); (parts[c] = parts[c] || []).push({ d: slab(-s / 2, -s / 2, s, s, 0.6, R), m }); }
    for (const c of Object.keys(parts)) pieces.push({ parts: parts[c], c, t: 1.2, r: 0.8, lump: 0.3, gloss: 0.35 });
  }
  // plain blocks with a square in a square, to fill the corners
  L.fill.forEach(([x, y0, w, h0], i) => {
    const y = Y(y0), h = h0 * sy, M = at(x, y, tiltOf() * 1.5, w / 2, h / 2), c = look.other[i % look.other.length], c2 = look.pips[(i * 2 + 1) % look.pips.length], c3 = look.pips[(i * 2 + 3) % look.pips.length];
    pieces.push({ d: slab(0, 0, w, h, 2, R), m: M, c, t: 2.4, r: 1.8, lump: 0.6, box: boxOf(M, 0, 0, w, h, 3) });
    const s = Math.min(w, h) * 0.62, n = Math.max(1, Math.floor(Math.max(w, h) / (s * 1.45)));
    for (let k = 0; k < n; k++) { const cx = w > h ? (w / n) * (k + 0.5) : w / 2, cy = w > h ? h / 2 : (h / n) * (k + 0.5), a = k % 2 ? c3 : c2;
      pieces.push({ d: slab(cx - s / 2, cy - s / 2, s, s, 1, R), m: M, c: a, t: 1.3, r: 0.9, lump: 0.4, glow: a === K.ink ? 0 : glow * 0.7, box: boxOf(M, cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2, 2) });
      if (s > 5) pieces.push({ d: slab(cx - s / 5, cy - s / 5, s / 2.5, s / 2.5, 0.5, R), m: M, c: inkOn(a) === K.ink ? K.ink : K.paper, t: 0.9, r: 0.6, lump: 0.2, box: boxOf(M, cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2, 2) }); }
  });
  // the sign
  { const [x, y0, w, h0] = L.logo, y = Y(y0), h = h0 * (wideSheet ? sy : 1), M = at(x, y, tiltOf() * 0.6, w / 2, h / 2);
    pieces.push({ d: slab(0, 0, w, h, 5, R), m: M, c: K.paper, t: 3.4, r: 2.6, lump: 0.7, box: boxOf(M, 0, 0, w, h, 4) });
    const n = Math.round((w + h) / 4.6), parts = [];
    for (let i = 0; i < n; i++) { const t = i / n * 2 * (w + h - 12); let px, py; if (t < w - 6) { px = 3 + t; py = 2.6; } else if (t < w + h - 12) { px = w - 2.6; py = 3 + t - (w - 6); } else if (t < 2 * w + h - 18) { px = w - 3 - (t - (w + h - 12)); py = h - 2.6; } else { px = 2.6; py = h - 3 - (t - (2 * w + h - 18)); }
      parts.push([px, py, i]); }
    for (const [k, c] of [[0, K.gold], [1, K.pink]]) pieces.push({ parts: parts.filter((q) => q[2] % 2 === k).map(([px, py]) => ({ d: round(px, py, 1.25), m: M })), c, t: 1.3, r: 1.1, gloss: 0.7, glow: glow ? 0.8 : 0.15, lump: 0.1, box: boxOf(M, 0, 0, w, h, 3) });
    links.push({ kind: 'logo', M, x, y, w, h, tilt: 0 }); }
  // the games
  for (const g of GAMES) {
    const rect = L.games[g.id]; if (!rect) continue;
    const [x, y0, w, h0, shape] = rect, y = Y(y0), h = h0 * sy, tilt = tiltOf(), M = at(x, y, tilt, w / 2, h / 2), C = look.group[g.cat], ink = inkOn(C), pad = 3;
    pieces.push({ d: slab(0, 0, w, h, 3.4, R), m: M, c: C, t: 3.4, r: 2.4, lump: 0.65, box: boxOf(M, 0, 0, w, h, 4) });
    const nameW = wide(g.name), plW = wide(g.p) * 0.5; let sw, sh, sx, sY, nx, ny, ns, side;
    if (shape === 'wide') { sh = h - pad * 2; sw = sh * 4 / 3; sx = pad; sY = pad; nx = sx + sw + 4; ns = Math.min(1.25, (w - nx - 4) / nameW, (h - 16) / 6); ny = pad + 1.5; side = [nx, ny + 6 * ns + 3, w - nx - pad, h - (ny + 6 * ns + 3) - pad]; }
    else { sh = Math.min(h - pad * 2 - 9, (w - pad * 2) * 3 / 4); sw = sh * 4 / 3; const spare = w - pad * 2 - sw; sx = spare >= 12 ? pad : (w - sw) / 2; sY = pad; nx = pad + 0.8; ny = h - pad - 6.6; ns = Math.min(1, (w - pad * 2 - plW - 4) / nameW, (h - sh - pad * 2 - 2.5) / 6); ny = sY + sh + (h - sY - sh - 6 * ns) / 2 - 0.4; side = spare >= 12 ? [sx + sw + 2.4, pad, spare - 2.4, sh] : null; }
    pieces.push({ d: slab(sx - 1.1, sY - 1.1, sw + 2.2, sh + 2.2, 2, R), m: M, c: K.paper, t: 1.4, r: 1, lump: 0.4, box: boxOf(M, sx - 2, sY - 2, sx + sw + 2, sY + sh + 2, 2) });
    pieces.push({ d: slab(sx, sY, sw, sh, 1.2, R), m: M, c: K.ink, t: 1.1, r: 0.8, cut: 1, lump: 0, box: boxOf(M, sx, sY, sx + sw, sY + sh, 2) });
    pieces.push(word(g.name, nx, ny, ns, ink, M, { glow: glow && ink === K.white ? 0.25 : 0 }));
    if (shape !== 'wide') pieces.push(word(g.p, w - pad - plW - 0.6, ny + 6 * ns - 3.2, 0.5, ink, M, { fat: 1.5 }));
    if (side && side[2] > 6 && side[3] > 6) {      // what is left beside the screen: a stick and buttons, or squares in squares
      const [qx, qy, qw, qh] = side, col = [K.pink, K.gold, K.sky, K.mint, K.tan, K.paper].filter((c) => c !== C);
      if (look.cab && qh > qw) { const r = Math.min(qw * 0.3, 3.4), cx = qx + qw / 2;
        pieces.push({ d: `M${f(cx)} ${f(qy + r * 2.2)}L${f(cx)} ${f(qy + r * 4.4)}`, m: M, c: K.iron, w: r * 0.55, t: r * 0.4, r: r * 0.3, gloss: 0.6, box: boxOf(M, qx, qy, qx + qw, qy + qh, 2) });
        pieces.push({ d: round(cx, qy + r * 1.4, r * 1.1), m: M, c: K.red, t: r * 1.1, r: r, gloss: 0.8, lump: 0.1, box: boxOf(M, qx, qy, qx + qw, qy + r * 3, 2) });
        const n = Math.max(1, Math.min(4, Math.floor((qh - r * 5.2) / (r * 2.5))));
        for (let k = 0; k < n; k++) { const c = col[k % col.length]; pieces.push({ d: round(cx + (k % 2 ? 1 : -1) * Math.min(1.2, qw * 0.12), qy + r * 5.6 + k * r * 2.5 + r, r), m: M, c, t: r * 0.7, r: r * 0.8, gloss: 0.6, glow: glow * 0.8, lump: 0.1, box: boxOf(M, qx, qy, qx + qw, qy + qh, 2) }); }
      } else if (look.cab) { const r = Math.min(qh * 0.3, 3.2), n = Math.max(1, Math.min(5, Math.floor(qw / (r * 2.6))));
        for (let k = 0; k < n; k++) pieces.push({ d: round(qx + r + k * r * 2.6 + 0.4, qy + qh / 2 + (k % 2 ? -0.8 : 0.8), r), m: M, c: k ? col[k % col.length] : K.red, t: r * 0.8, r: r * 0.85, gloss: 0.65, glow: glow * 0.8, lump: 0.1, box: boxOf(M, qx, qy, qx + qw, qy + qh, 2) });
      } else { const s = Math.min(qw, qh, 13), n = Math.max(1, Math.floor(Math.max(qw, qh) / (s + 1.6)));
        for (let k = 0; k < n; k++) { const bx = qw >= qh ? qx + k * (s + 1.6) : qx + (qw - s) / 2, by = qw >= qh ? qy + (qh - s) / 2 : qy + k * (s + 1.6), a = col[(k + g.name.length) % col.length];
          pieces.push({ d: slab(bx, by, s, s, 1.4, R), m: M, c: a, t: 1.5, r: 1.1, lump: 0.4, box: boxOf(M, bx, by, bx + s, by + s, 2) });
          pieces.push({ d: slab(bx + s * 0.3, by + s * 0.3, s * 0.4, s * 0.4, 0.6, R), m: M, c: inkOn(a) === K.ink ? K.ink : K.paper, t: 0.9, r: 0.6, lump: 0.2, box: boxOf(M, bx, by, bx + s, by + s, 2) }); }
      }
    }
    links.push({ kind: 'game', g, x, y, w, h, tilt, shot: [sx / w, sY / h, sw / w, sh / h] });
  }
  // a tab for each kind of game
  for (const c of CATS) { const p = L.tabs[c.id]; if (!p) continue; const s = 0.72, tw = wide(c.name) * s + 7, th = 8.4, x = p[0], y = Y(p[1]), M = at(x, y, (R() - 0.5) * 5 + (look.tilt ? (R() - 0.5) * 6 : 0), tw / 2, th / 2);
    pieces.push({ d: slab(0, 0, tw, th, 3, R), m: M, c: K.paper, t: 2.2, r: 1.6, lump: 0.5, box: boxOf(M, 0, 0, tw, th, 3) });
    pieces.push(word(c.name, 3.5, (th - 6 * s) / 2, s, K.ink, M, { fat: 1.35 })); }
  // friends, and the way to the original: one square that is not like the others
  for (const [x, y0, w, h0, src, flip] of L.pals) links.push({ kind: 'pal', x, y: Y(y0), w, h: h0 * sy, src, flip });
  { const [x, y0, s] = L.old, y = Y(y0); pieces.push({ d: slab(x - s / 2, y - s / 2, s, s, 0.7, R), c: K.choc, t: 1.5, r: 0.9, lump: 0.6, box: [x - 4, y - 4, x + 4, y + 4] }); links.push({ kind: 'old', x: x - s, y: y - s, w: s * 2, h: s * 2 }); }
  return { W: L.W, H, pieces, links };
}

/* ---------- on the page ---------- */
const CSS = `
html,body{margin:0;height:100%}
body{font-family:"Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif;-webkit-tap-highlight-color:transparent}
body.wide{overflow:hidden}
#sheet{position:relative;margin:0 auto;overflow:hidden}
#sheet canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
#sheet a,#sheet .logo,#sheet .pal{position:absolute;display:block}
#sheet a{border-radius:9px;outline:none}
#sheet a .shot{position:absolute;display:block;overflow:hidden;border-radius:5% / 7%;transition:transform .18s cubic-bezier(.3,1.7,.5,1)}
#sheet a .shot img{display:block;width:100%;height:100%;object-fit:cover}
#sheet a .shot::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 2px 3px 5px rgba(62,18,50,.55),inset -1px -1.4px 2px rgba(255,250,232,.35)}
#sheet a:hover .shot,#sheet a:focus-visible .shot{transform:scale(1.07) rotate(-1.5deg)}
#sheet a:focus-visible{outline:3px dashed #F8BC34;outline-offset:2px}
#sheet .logo img{position:absolute;left:12%;top:9%;width:76%;height:82%;object-fit:contain;filter:drop-shadow(1px 2px 1.5px rgba(48,14,40,.45))}
#sheet .pal{pointer-events:none;object-fit:contain;object-position:50% 100%;filter:drop-shadow(2px 4px 4px rgba(48,14,40,.45))}
#sheet a.old{border-radius:50%}
`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function boogie(id) {
  const look = LOOKS[id] || LOOKS.a, st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  document.body.style.background = look.table;
  const sheet = document.createElement('div'); sheet.id = 'sheet'; document.body.appendChild(sheet);
  let last = '';
  function draw() {
    const vw = document.documentElement.clientWidth, vh = innerHeight, isWide = vw / vh >= 1.05, dpr = Math.min(devicePixelRatio || 1, 2);
    const H = isWide ? 320 / clamp(vw / vh, 1.3, 2.3) : TALL.H, W = isWide ? 320 : 180, scale = isWide ? Math.min(vw / W, vh / H) : vw / W, key = [id, vw, vh, dpr].join();
    if (key === last) return; last = key;
    document.body.classList.toggle('wide', isWide);
    const pic = build(look, isWide, H), px = Math.min(scale * dpr, 2600 / W, 8);
    sheet.style.width = W * scale + 'px'; sheet.style.height = H * scale + 'px'; sheet.style.marginTop = isWide ? Math.max(0, (vh - H * scale) / 2) + 'px' : '0';
    let cv = null; try { cv = press({ x: 0, y: 0, w: W, h: H, px, pieces: pic.pieces, print: 1, deep: 1.05, light: look.light }); } catch (err) { console.error('[menu] the clay press failed', err); }
    try { closePress(); } catch { /* nothing to close */ }
    if (!cv) { cv = document.createElement('canvas'); cv.width = W * px; cv.height = H * px; const c = cv.getContext('2d'); c.scale(px, px);      // no WebGL2: flat colours, so the page still works
      for (const q of pic.pieces) for (const z of q.parts ?? [q]) { c.save(); if (z.m) c.transform(...z.m); c.fillStyle = c.strokeStyle = q.c; c.lineCap = c.lineJoin = 'round'; const P = new Path2D(z.d); if (z.w ?? q.w) { c.lineWidth = z.w ?? q.w; c.stroke(P); } else c.fill(P); c.restore(); } }
    const pc = (v, of) => (v / of * 100).toFixed(3) + '%';
    sheet.textContent = ''; sheet.appendChild(cv);
    for (const l of pic.links) {
      const box = `left:${pc(l.x, W)};top:${pc(l.y, H)};width:${pc(l.w, W)};height:${pc(l.h, H)}`;
      if (l.kind === 'game') { const a = document.createElement('a'); a.href = l.g.href; a.title = `${l.g.name}: ${l.g.say}`; a.setAttribute('aria-label', `${l.g.name}. ${l.g.say}`); a.style.cssText = box + (l.tilt ? `;transform:rotate(${l.tilt.toFixed(2)}deg)` : '');
        a.innerHTML = `<span class="shot" style="left:${(l.shot[0] * 100).toFixed(2)}%;top:${(l.shot[1] * 100).toFixed(2)}%;width:${(l.shot[2] * 100).toFixed(2)}%;height:${(l.shot[3] * 100).toFixed(2)}%"><img src="shots/${l.g.id}.jpg" alt=""></span>`; sheet.appendChild(a); }
      else if (l.kind === 'logo') { const d = document.createElement('div'); d.className = 'logo'; d.style.cssText = box; d.innerHTML = '<img src="/menu/logo.png" alt="Poop Friends">'; sheet.appendChild(d); }
      else if (l.kind === 'pal') { const im = document.createElement('img'); im.className = 'pal'; im.src = l.src; im.alt = ''; im.style.cssText = box + (l.flip ? ';transform:scaleX(-1)' : ''); sheet.appendChild(im); }
      else if (l.kind === 'old') { const a = document.createElement('a'); a.className = 'old'; a.href = '/legacy/'; a.title = 'The original Poop Friends'; a.setAttribute('aria-label', 'The original Poop Friends'); a.style.cssText = box; sheet.appendChild(a); }
    }
  }
  let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(draw, 180); });
  draw(); switcher(id);
  return { draw, look };
}
