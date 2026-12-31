// Pooccer: the friends from straight above. Nothing about them is made up here: js/figure/heads.js, which models them for the whole site, builds the head with its
// own lumps and colours, and this file only turns it round to look along +x, leans it back (so that a little of the face shows and the ears lie behind it) and hands the lumps to clay.js.
import { LOOK } from '../figure/cast.js';
import { sculptHead, TRUNK } from '../figure/heads.js';
const K = Math.cos, S = Math.sin, DEG = 180 / Math.PI;
/** what the figures' clay looks like once it is lit (cast.js: seen), as a colour 0..255 */
export const shown = (c) => c.map((v) => Math.min(255, 255 * Math.pow(1 - Math.exp(-2.75 * v), 1 / 2.2)));
const REST = { red: 0, ear: 0, lagX: 0, lagY: 0, eyes: 'open', mouth: 'smile', mo: 1, on: 0, talk: 0, how: '', eo: 1, lx: 0, ly: 0, brow: 0, puff: 0, mess: 0, mc: [0.1, 0.05, 0.02], trunk: TRUNK.fwd };
const mul = (a, b) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));
const matOf = ([x, y, z, w]) => [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
/** a turn as clay.js wants it: Rz Ry Rx in degrees */
const euler = (m) => [Math.atan2(m[7], m[8]) * DEG, Math.asin(Math.max(-1, Math.min(1, -m[6]))) * DEG, Math.atan2(m[3], m[0]) * DEG];
const MAT = [0, 1, 3, 3];

/** clay.js's builder dressed up as the figures' one. s: units to a head radius; lean: radians back; at: where the head's middle goes */
function dressed(k, s, lean, at) {
  const c = K(lean), n = S(lean), M = [0, -n, c, 1, 0, 0, 0, c, n];      // figure x (his left) -> y, y (up) -> z, z (out of the face) -> x; then leant back
  const P = (p) => [0, 1, 2].map((i) => at[i] + s * (M[i * 3] * p[0] + M[i * 3 + 1] * p[1] + M[i * 3 + 2] * p[2])), O = (o = {}, turned) => ({ k: (o.k || 0) * s, cut: o.cut, mat: MAT[o.mat || 0], ...(turned ? { rot: euler(o.rot ? mul(M, matOf(o.rot)) : M) } : {}) });
  const api = {
    ball: (p, r, col, o) => { k.ball(P(p), (Array.isArray(r) ? r : [r, r, r]).map((v) => v * s), shown(col), O(o, 1)); return api; },
    box: (p, h, r, col, o) => { k.box(P(p), h.map((v) => v * s), r * s, shown(col), O(o, 1)); return api; },
    ring: (p, R, r, col, o) => { k.ring(P(p), R * s, r * s, shown(col), O(o, 1)); return api; },
    coil: (a, b, e, r0, r1, col, o) => { const A = P(a), E = P(e), B = P(b); if (Math.abs(A[0] + E[0] - 2 * B[0]) + Math.abs(A[1] + E[1] - 2 * B[1]) + Math.abs(A[2] + E[2] - 2 * B[2]) < 0.3) { B[0] += 0.2; B[1] += 0.2; } k.coil(A, B, E, r0 * s, r1 * s, shown(col), O(o)); return api; },
    rope: (p, r0, r1, col, o = {}) => { let a = p[0]; const N = p.length - 2, mid = (u, v) => u.map((q, i) => (q + v[i]) / 2); for (let i = 1; i <= N; i++) { const e = i === N ? p[i + 1] : mid(p[i], p[i + 1]); api.coil(a, p[i], e, r0 + (r1 - r0) * (i - 1) / N, r0 + (r1 - r0) * i / N, col, { ...o, k: o.k || r0 * 0.4 }); a = e; } return api; },
  }; return api;
}
/** how big each head is on a kart (units to a head radius): evened out, so that all of them can be told from far away */
const SIZE = { rabbit: 13.5, wombat: 14.5, penguin: 16.5, goose: 16.5, cow: 15.5, hippo: 16, bird: 15.5, elephant: 11.8 };
export const HEAD_HALF = 50;
export const head = (id) => (k) => sculptHead(dressed(k, SIZE[id] || 15, id === 'elephant' ? 0.75 : 0.62, [id === 'rabbit' ? 4 : 0, 0, 0]), id, LOOK[id], { ...REST }, 0.4);

/** shoulders, arms and hands on the wheel of a kart. The middle of it is where the head sits. */
export const arms = (id) => (k) => {
  const L = LOOK[id], suit = shown(L.suit), hand = shown(L.hand), fat = Math.min(1.25, 0.8 + L.cr * 2.2), o = { k: 3 }, G = [58, 48, 62];
  k.ball([-3, 0, -6], [11 * fat, 14.5 * fat, 9], suit, o); if (id === 'cow') k.ball([-8, 8, 0], [5, 5, 3], shown(L.trim), { k: 1 }).ball([-5, -10, 0], [4, 5, 3], shown(L.trim), { k: 1 });
  k.ring([20, 0, -2], 9.5, 2.3, G, { mat: 3, rot: [0, -28, 0] }).rod([20, -8, -3], [20, 8, -3], 1.6, 1.6, G, { mat: 3 }).ball([20, 0, -2.500], [3.4, 3.4, 2.4], [255, 196, 60], { mat: 3, rot: [0, -28, 0] });
  for (const s of [-1, 1]) { k.coil([-2, s * 12 * fat, -4], [9, s * 18, -3], [17, s * 10, 0], 5.2, 4.2, suit, { k: 2 }); k.ball([19, s * 9.5, 1.5], [4.8, 4.4, 4], hand, { k: 1, mat: 0 }); }
};
