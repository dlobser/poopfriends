// A cake from a number: the bands, what its inside is like (levels.js says which), the creatures' pockets, what hangs in it to drop, and the hidden things. Every rule it promises is checked again by dev/game-test.mjs (faults()).
import { FIELD as F, BAND, MAT, DROPS, TREAT, FLAVOURS, RISE, TINT, THING_R, tintOf } from '../core/catalog.js';
import { createRng, mix } from './rng.js';
import { planOf } from './levels.js';
export const START = [[F.W / 2, F.air - 22], [F.W / 2 + 120, F.air - 22]];      // on the icing, player 1 and player 2 (one alone stands in the middle)
const M = MAT, { hypot, sin, cos, PI, abs, min, max } = Math;

/* ------------------------------------------------------------------ the insides. Each writes into the cake while it is still whole. put(k, material, tint); S: { grid, rng, put, each(f(k, x, y, m)) } */
const wall = (S, x0, y0, x1, y1, r = 9) => { const l = hypot(x1 - x0, y1 - y0); for (let s = 0; s <= l; s += 3) S.grid.disc(x0 + (x1 - x0) * s / (l || 1), y0 + (y1 - y0) * s / (l || 1), r, (k) => S.put(k, M.BISCUIT, TINT.biscuit)); };
const INSIDE = {
  /** the second layer and a thin streak lower down are mousse */
  mousse(S) { const a = S.rng.range(0, 6), y0 = S.rng.range(560, 600); S.each((k, x, y, m) => { if (m === M.JAM || (y > y0 + 16 * sin(x * 0.012 + a) && y < y0 + 74 + 16 * sin(x * 0.009 + a * 2))) S.put(k, M.MOUSSE, TINT.mousse); }); },
  /** passages of soft cake between biscuit walls: a maze with a good many short cuts */
  maze(S) {
    const { rng } = S, nx = 14, ny = 7, w = F.W / nx, y0 = 292, h = (F.H - y0) / ny, right = Array(nx * ny).fill(true), down = Array(nx * ny).fill(true), seen = new Set([7]), way = [7];
    while (way.length) { const c = way.at(-1), x = c % nx, y = (c / nx) | 0, to = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => x + a >= 0 && x + a < nx && y + b >= 0 && y + b < ny && !seen.has(c + a + b * nx)); if (!to.length) { way.pop(); continue; } const [a, b] = rng.pick(to), q = c + a + b * nx; if (a) right[min(c, q)] = false; else down[min(c, q)] = false; seen.add(q); way.push(q); }
    for (let i = 0; i < nx * ny; i++) { if (rng() < 0.16) right[i] = false; if (rng() < 0.16) down[i] = false; }
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = y * nx + x, X = (x + 1) * w, Y = y0 + (y + 1) * h; if (x < nx - 1 && right[i]) wall(S, X, Y - h, X, Y); if (y < ny - 1 && down[i]) wall(S, X - w, Y, X, Y); }
    for (let x = 0; x < nx; x++) if (x % 3 !== 1) wall(S, x * w, y0, (x + 1) * w, y0);      // the lid, with ways in
  },
  /** rings of biscuit, each with two gaps */
  rings(S) { const { rng } = S, cx = F.W / 2, cy = 540; for (const r of [74, 156, 238, 318]) { const g = rng.range(0, 6.3), half = 42 / r; for (let a = 0; a < 2 * PI; a += 3 / (r * 1.6)) { const d = (q) => abs(Math.atan2(sin(a - q), cos(a - q))); if (d(g) < half || d(g + PI + 0.5) < half) continue; const x = cx + cos(a) * r * 1.62, y = cy + sin(a) * r; if (y > F.air + 60 && y < F.H) S.grid.disc(x, y, 8, (k) => S.put(k, M.BISCUIT, TINT.biscuit)); } } },
  /** long biscuit shelves, one above the other, a gap at alternate ends and one somewhere */
  shelves(S) { const { rng } = S; for (let i = 0, y = 290; y < 860; i++, y += 96) { const gap = rng.range(250, 950), lo = i & 1 ? 110 : 0, hi = i & 1 ? F.W : F.W - 110; wall(S, lo, y, gap - 40, y + 10); wall(S, gap + 40, y + 10, hi, y); } },
  /** pockets of runny jam */
  jam(S) { const { rng } = S, at = []; for (let t = 0; t < 400 && at.length < 7; t++) { const x = rng.range(110, F.W - 110), y = rng.range(250, 800), a = rng.range(46, 78), b = rng.range(24, 36); if (at.some((p) => hypot(p[0] - x, p[1] - y) < 190) || (abs(x - F.W / 2) < 90 && y < 330)) continue; at.push([x, y]); S.each((k, X, Y, m) => { const u = (X - x) / a, v = (Y - y) / b; if (m !== M.BISCUIT && u * u + v * v < 1 + 0.15 * sin(X * 0.13 + Y * 0.1)) S.put(k, M.GOO, TINT.goo); }); } S.grid.wet = at.length > 0; },
  /** bricks of fondant, every other one, in the lower three quarters */
  fondant(S) { const w = 100, h = 78, o = S.rng() < 0.5 ? 0 : 1; S.each((k, x, y, m) => { if (y < 306 || m > M.FUDGE) return; const j = Math.floor((y - 306) / h), X = x + (j & 1 ? w / 2 : 0), i = Math.floor(X / w), u = X - i * w, v = (y - 306) - j * h; if (((i + j * 2 + o) % 3 < 2) && u > 5 && u < w - 5 && v > 5 && v < h - 5) S.put(k, M.FONDANT, TINT.fondant); }); },
  /** two of the four layers rise again */
  dough(S) { S.each((k, x, y, m) => { if (m === M.JAM || m === M.FUDGE) S.put(k, M.DOUGH, TINT.dough); }); },
  /** a great hole in the middle with an island in it, and a small one at each side */
  hollow(S) { const { rng } = S, a = rng.range(0, 6), cx = F.W / 2 + rng.range(-60, 60), cy = 520, blob = (x0, y0, rx, ry, f) => S.each((k, x, y) => { const u = (x - x0) / rx, v = (y - y0) / ry; if (u * u + v * v < 1 + 0.12 * sin(x * 0.035 + a) + 0.08 * sin(y * 0.05 + a)) f(k); }); blob(cx, cy, 290, 118, (k) => S.grid.set(k, 0)); S.isle = [cx, cy]; S.each((k, x, y, m, b) => { if (!m && hypot((x - cx) / 84, (y - cy) / 44) < 1) S.put(k, b, 0); }, true); for (const s of [-1, 1]) blob(cx + s * rng.range(430, 470), rng.range(330, 400), 84, 52, (k) => S.grid.set(k, 0)); },
};

/** -> { n, name, flavour, plan, edges, pockets: [{ x, y, a, half, kind }], sweets: [{ x, y, type, chain }], treats: [{ x, y }], things: [{ x, y, what, food }] }, and the grid is filled */
export function bakeCake(grid, { n, seed, players = 1 }) {
  const rng = createRng(mix(seed, n, 77)), plan = planOf(n, { seed, players }), flavour = plan.flavour, C = grid.C, waves = BAND.at.map((_, b) => (b ? [rng.range(0.004, 0.011), rng.range(0, 6.3), rng.range(0.013, 0.022), rng.range(0, 6.3)] : null)), edges = new Float32Array(grid.NX * 4), checks = FLAVOURS[flavour].checks;
  const edge = (b, x) => { const w = waves[b]; return BAND.at[b] + (w ? BAND.wave * (0.65 * sin(x * w[0] + w[1]) + 0.35 * sin(x * w[2] + w[3])) : 0); };
  grid.wipe(); for (let i = 0; i < grid.NX; i++) { const x = (i + 0.5) * C, e = [0, 1, 2, 3].map((b) => edge(b, x)); for (let b = 0; b < 3; b++) edges[i * 4 + b] = e[b + 1]; for (let j = 0; j < grid.NY; j++) { const y = (j + 0.5) * C; if (y < F.air) continue; let b = 0; while (b < 3 && y >= e[b + 1]) b++; const k = j * grid.NX + i; grid.mat[k] = b + 1; grid.tint[k] = tintOf(flavour, (checks && Math.floor(x / 120) & 1 ? b ^ 1 : b) + 1); } }
  const first = { mat: grid.mat.slice(), tint: grid.tint.slice() }, S = { grid, rng, put: (k, m, t) => grid.set(k, m, t || first.tint[k]), each: (f) => { for (let k = 0; k < grid.N; k++) { const y = (((k / grid.NX) | 0) + 0.5) * C; if (y > F.air) f(k, (k % grid.NX + 0.5) * C, y, grid.mat[k], first.mat[k]); } } };
  for (const i of plan.inside) INSIDE[i](S);
  for (let k = 0; k < grid.N; k++) { const m = grid.mat[k], own = !m || m === M.GOO; grid.base[k] = own ? first.mat[k] : m; grid.baseTint[k] = own ? first.tint[k] : grid.tint[k]; }
  /** nothing hollow and nothing runny near there */
  const sound = (x, y, r) => { let ok = true; grid.disc(x, y, r, (k, X, Y, m) => { if (!m || m === M.GOO) ok = false; }); return ok; };

  /* pockets: short hollows, lying or standing, apart from each other and from where he starts. If a throw of the dice does not fit, the rules give a little. A lurker has none: it lies in the cake itself. */
  const kinds = rng.shuffle(plan.kinds.slice()); let pockets = [], sweets = [];
  const near = (x, y, list, d) => list.some((p) => hypot(p.x - x, p.y - y) < d);
  for (let apart = 230; pockets.length < kinds.length; apart = max(112, apart - 6)) { pockets = []; for (let t = 0; t < 400 && pockets.length < kinds.length; t++) { const flat = rng() < 0.72, half = rng.range(34, 60), x = rng.range(110, F.W - 110), y = rng.range(230, F.H - 70); if (near(x, y, pockets, apart) || hypot(x - F.W / 2, y - F.air) < 300) continue; const p = { x, y, a: flat ? (rng() < 0.5 ? 0 : PI) : rng() < 0.5 ? PI / 2 : -PI / 2, half, kind: kinds[pockets.length] }; if (![-1, 0, 1].every((s) => sound(x + cos(p.a) * half * s, y + sin(p.a) * half * s, 36))) continue; pockets.push(p); } }
  const inPocket = (p, x, y, r) => { const dx = cos(p.a), dy = sin(p.a), t = max(-p.half, min(p.half, (x - p.x) * dx + (y - p.y) * dy)); return hypot(x - p.x - dx * t, y - p.y - dy * t) < r; };
  for (const p of pockets) if (p.kind !== 'lurker') for (let s = -p.half; s <= p.half; s += 3) grid.disc(p.x + cos(p.a) * s, p.y + sin(p.a) * s, 22, (k) => grid.set(k, 0));

  /* what drops: never over his start, never right above a pocket (a creature would set it off by itself), never so close together that nothing fits between. A string of beads hangs downward from its place */
  const many = plan.many, types = Array.from({ length: many }, (_, i) => plan.drops[i % plan.drops.length]);
  for (let apart = 210, over = 150; sweets.length < many; apart = max(135, apart - 5), over = max(70, over - 5)) { sweets = []; for (let t = 0; t < 500 && sweets.length < many; t++) { const type = types[sweets.length], R = DROPS[type].r, deep = type === 'bead' ? 3 * 34 : 0, x = rng.range(90, F.W - 90), y = rng.range(190, 640 - deep * 0.6); if (near(x, y, sweets, apart) || sweets.some((q) => q.type === 'bead' && hypot(q.x - x, q.y + 102 - y) < 120) || (deep && sweets.some((q) => hypot(q.x - x, q.y - y - deep) < 120)) || (abs(x - F.W / 2) < 90 && y < 330) || (players > 1 && abs(x - F.W / 2 - 120) < 90 && y < 330)) continue; let firm = true; for (let q = 0; q <= deep; q += 34) firm = firm && sound(x, y + q + (q === deep ? 12 : 0), R + 20); if (!firm) continue; if (pockets.some((p) => { const wide = abs(cos(p.a)) * p.half + 22; return inPocket(p, x, y, 72) || (deep && inPocket(p, x, y + deep, 72)) || (abs(x - p.x) < wide + R && p.y > y && p.y - y - deep < over + abs(sin(p.a)) * p.half); })) continue; sweets.push({ x, y, type }); } }
  sweets = sweets.flatMap((s, i) => (s.type === 'bead' ? Array.from({ length: DROPS.bead.chain }, (_, j) => ({ ...s, y: s.y + j * 34, chain: i + 1 })) : [s]));
  const free = (x, y, r, gap, list) => !near(x, y, list, gap) && !near(x, y, sweets, r + 48) && !pockets.some((p) => inPocket(p, x, y, r + 42)) && !(grid.wet && !sound(x, y, r + 8));
  const treats = []; if (S.isle) for (const o of [-34, 0, 34]) treats.push({ x: S.isle[0] + o, y: S.isle[1] }); for (let t = 0; t < 4000 && treats.length < TREAT.many; t++) { const x = rng.range(50, F.W - 50), y = rng.range(260, F.H - 40); if (free(x, y, 13, 260 - t * 0.06, treats)) treats.push({ x, y }); }
  /* what he can find and carry, or eat for a while: seen from the start, one of each, never near each other */
  const things = []; for (const [what, food] of [...plan.tools.map((q) => [q, false]), ...plan.foods.map((q) => [q, true])]) for (let t = 0; t < 3000; t++) { const x = rng.range(70, F.W - 70), y = rng.range(210, t < 1500 ? 560 : 840); if (free(x, y, THING_R, 260 - t * 0.07, things) && !near(x, y, treats, 60) && hypot(x - F.W / 2, y - F.air) > 130) { things.push({ x, y, what, food }); break; } }
  grid.rev++; return { n, seed, name: plan.name, flavour, plan, edges, pockets, sweets, treats, things, waits: pockets.map((_, i) => rng.range(...RISE.wait) + i * RISE.after) };
}
/** what is wrong with a cake that has just been served (a list of words; empty: nothing) */
export function faults(cake, grid, players = 1) {
  const bad = [], P = cake.pockets, S = cake.sweets, plan = planOf(cake.n, { seed: cake.seed, players }), hang = S.filter((s, i) => !s.chain || i === 0 || S[i - 1].chain !== s.chain).length; if (P.length !== plan.kinds.length) bad.push('creatures ' + P.length); if (hang !== plan.many) bad.push('sweets ' + hang); if (cake.treats.length !== TREAT.many) bad.push('treats ' + cake.treats.length); if (cake.things.length !== plan.tools.length + plan.foods.length) bad.push('things ' + cake.things.length);
  P.forEach((p, i) => { P.forEach((q, j) => { if (j > i && hypot(p.x - q.x, p.y - q.y) < 110) bad.push('pockets too close'); }); if (hypot(p.x - F.W / 2, p.y - F.air) < 260) bad.push('a pocket at his start'); if (p.kind !== 'lurker' && grid.at(p.x, p.y) !== MAT.AIR) bad.push('a pocket that is not hollow'); });
  for (const s of S) { const r = DROPS[s.type].r, wide = r * 0.8; if (abs(s.x - F.W / 2) < 85 && s.y < 330) bad.push('a sweet over his start'); let n = 0, f = 0; for (let x = -wide + 3; x < wide; x += 6) for (let q = 0; q < 3; q++) { n++; const m = grid.at(s.x + x, s.y + r + 3 + q * 6); if (m && m !== MAT.GOO) f++; } if (f < n * 0.99) bad.push(`a ${s.type} with a hollow under it`); if (S.some((q) => q !== s && !(s.chain && s.chain === q.chain) && hypot(q.x - s.x, q.y - s.y) < 100)) bad.push('sweets too close'); if (s.x < 80 || s.x > F.W - 80) bad.push('a sweet at the wall'); }
  return bad;
}
