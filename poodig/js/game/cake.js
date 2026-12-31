// A cake from a number: the bands, the creatures' pockets, the hard sweets and the hidden treats. Every rule it promises is checked again by dev/game-test.mjs (faults()).
import { FIELD as F, BAND, MAT, SWEET, TREAT, KIND_IDS, FLAVOURS, RISE, mixOf, tintOf } from '../core/catalog.js';
import { createRng, mix } from './rng.js';
export const START = [[F.W / 2, F.air - 22], [F.W / 2 + 120, F.air - 22]];      // on the icing, player 1 and player 2 (one alone stands in the middle)
/** -> { n, flavour, pockets: [{ x, y, a, half, kind }], sweets: [{ x, y }], treats: [{ x, y }] }, and the grid is filled */
export function bakeCake(grid, { n, seed, players = 1 }) {
  const rng = createRng(mix(seed, n, 77)), flavour = (n - 1) % FLAVOURS.length, C = grid.C, waves = BAND.at.map((_, b) => (b ? [rng.range(0.004, 0.011), rng.range(0, 6.3), rng.range(0.013, 0.022), rng.range(0, 6.3)] : null));
  const edge = (b, x) => { const w = waves[b]; return BAND.at[b] + (w ? BAND.wave * (0.65 * Math.sin(x * w[0] + w[1]) + 0.35 * Math.sin(x * w[2] + w[3])) : 0); };
  grid.wipe(); for (let i = 0; i < grid.NX; i++) { const x = (i + 0.5) * C, e = [0, 1, 2, 3].map((b) => edge(b, x)); for (let j = 0; j < grid.NY; j++) { const y = (j + 0.5) * C; if (y < F.air) continue; let b = 0; while (b < 3 && y >= e[b + 1]) b++; const k = j * grid.NX + i; grid.mat[k] = b + 1; grid.tint[k] = tintOf(flavour, b + 1); } }

  /* pockets: short hollows, lying or standing, apart from each other and from where he starts. If a throw of the dice does not fit, the rules give a little. */
  const kinds = []; mixOf(n, players).forEach((m, k) => { for (let i = 0; i < m; i++) kinds.push(KIND_IDS[k]); }); rng.shuffle(kinds); let pockets = [], sweets = [];
  const near = (x, y, list, d) => list.some((p) => Math.hypot(p.x - x, p.y - y) < d);
  for (let apart = 230; pockets.length < kinds.length; apart -= 12) { pockets = []; for (let t = 0; t < 400 && pockets.length < kinds.length; t++) { const flat = rng() < 0.72, half = rng.range(34, 60), x = rng.range(110, F.W - 110), y = rng.range(230, F.H - 70); if (near(x, y, pockets, apart) || Math.hypot(x - F.W / 2, y - F.air) < 300) continue; pockets.push({ x, y, a: flat ? (rng() < 0.5 ? 0 : Math.PI) : rng() < 0.5 ? Math.PI / 2 : -Math.PI / 2, half, kind: kinds[pockets.length] }); } }
  const inPocket = (p, x, y, r) => { const dx = Math.cos(p.a), dy = Math.sin(p.a), t = Math.max(-p.half, Math.min(p.half, (x - p.x) * dx + (y - p.y) * dy)); return Math.hypot(x - p.x - dx * t, y - p.y - dy * t) < r; };
  for (const p of pockets) for (let s = -p.half; s <= p.half; s += 3) grid.disc(p.x + Math.cos(p.a) * s, p.y + Math.sin(p.a) * s, 22, (k) => grid.set(k, 0));

  /* sweets: never over his start, never right above a pocket (a creature would set it off by itself), never so close together that nothing fits between */
  const many = SWEET.many[0] + rng.int(SWEET.many[1] - SWEET.many[0] + 1);
  for (let apart = 210, over = 150; sweets.length < many; apart = Math.max(135, apart - 8), over = Math.max(70, over - 8)) { sweets = []; for (let t = 0; t < 500 && sweets.length < many; t++) { const x = rng.range(90, F.W - 90), y = rng.range(190, 640); if (near(x, y, sweets, apart) || (Math.abs(x - F.W / 2) < 90 && y < 330) || (players > 1 && Math.abs(x - F.W / 2 - 120) < 90 && y < 330)) continue; if (pockets.some((p) => { const wide = Math.abs(Math.cos(p.a)) * p.half + 22; return inPocket(p, x, y, 72) || (Math.abs(x - p.x) < wide + SWEET.r && p.y > y && p.y - y < over + Math.abs(Math.sin(p.a)) * p.half); })) continue; sweets.push({ x, y }); } }
  const treats = []; for (let t = 0; t < 4000 && treats.length < TREAT.many; t++) { const x = rng.range(50, F.W - 50), y = rng.range(260, F.H - 40); if (near(x, y, treats, 260 - t * 0.06) || near(x, y, sweets, 75) || pockets.some((p) => inPocket(p, x, y, 55))) continue; treats.push({ x, y }); }
  grid.rev++; return { n, seed, flavour, pockets, sweets, treats, waits: pockets.map((_, i) => rng.range(...RISE.wait) + i * RISE.after) };
}
/** what is wrong with a cake that has just been served (a list of words; empty: nothing) */
export function faults(cake, grid, players = 1) {
  const bad = [], P = cake.pockets, S = cake.sweets, want = mixOf(cake.n, players).reduce((a, b) => a + b); if (P.length !== want) bad.push('creatures ' + P.length); if (S.length < SWEET.many[0] || S.length > SWEET.many[1]) bad.push('sweets ' + S.length); if (cake.treats.length !== TREAT.many) bad.push('treats ' + cake.treats.length);
  P.forEach((p, i) => { P.forEach((q, j) => { if (j > i && Math.hypot(p.x - q.x, p.y - q.y) < 110) bad.push('pockets too close'); }); if (Math.hypot(p.x - F.W / 2, p.y - F.air) < 260) bad.push('a pocket at his start'); if (grid.at(p.x, p.y) !== MAT.AIR) bad.push('a pocket that is not hollow'); });
  for (const s of S) { if (Math.abs(s.x - F.W / 2) < 85 && s.y < 330) bad.push('a sweet over his start'); let n = 0, f = 0; for (let x = -SWEET.wide + 3; x < SWEET.wide; x += 6) for (let r = 0; r < SWEET.deep; r++) { n++; if (grid.at(s.x + x, s.y + SWEET.r + 3 + r * 6)) f++; } if (f < n) bad.push('a sweet with a hollow under it'); if (S.some((q) => q !== s && Math.hypot(q.x - s.x, q.y - s.y) < 130)) bad.push('sweets too close'); if (s.x < 80 || s.x > F.W - 80) bad.push('a sweet at the wall'); }
  return bad;
}
