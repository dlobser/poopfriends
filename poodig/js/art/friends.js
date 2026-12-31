// Poop Dig: the friends on all fours, seen from the side, the way they go through a cake. Nobody is made up here: the heads come from js/figure/heads.js, which models them for the whole site,
// with its own lumps, colours and faces; this file turns them to look along +x and a little toward us, and adds a crawling body in their own colours and proportions (js/figure/cast.js).
// Field units, y UP in here, z toward us. A friend is made of parts (body, butt, an arm, a leg, a head for every face) so that the stage can move them: js/stage/actors.js puts them together.
import { C, LOOK as WHO } from '../figure/cast.js';
import { sculptHead, TRUNK } from '../figure/heads.js';
const K = Math.cos, S = Math.sin, DEG = 180 / Math.PI;
/** what the figures' clay looks like once it is lit (cast.js: seen), as a colour 0..255 */
export const shown = (c) => c.map((v) => Math.min(255, 255 * Math.pow(1 - Math.exp(-2.75 * v), 1 / 2.2)));
const REST = { red: 0, ear: 1.15, lagX: 0, lagY: 0, eyes: 'open', mouth: 'smile', mo: 1, on: 0, talk: 0, how: '', eo: 1, lx: 0.5, ly: 0, brow: 0, puff: 0, mess: 0, mc: [0.1, 0.05, 0.02], trunk: TRUNK.up };
const mul = (a, b) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));
const matOf = ([x, y, z, w]) => [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
const euler = (m) => [Math.atan2(m[7], m[8]) * DEG, Math.asin(Math.max(-1, Math.min(1, -m[6]))) * DEG, Math.atan2(m[3], m[0]) * DEG];      // as clay.js wants a turn: Rz Ry Rx
const MAT = [0, 1, 3, 3];
/** clay.js's builder dressed up as the figures' one. s: units to a head radius; yaw: 0 he looks at us, 90 along +x; roll: his chin forward */
function dressed(k, s, yaw, roll) {
  const c = K(yaw), n = S(yaw), a = K(roll), b = S(roll), M = mul([a, -b, 0, b, a, 0, 0, 0, 1], [c, 0, n, 0, 1, 0, -n, 0, c]);
  const P = (p) => [0, 1, 2].map((i) => s * (M[i * 3] * p[0] + M[i * 3 + 1] * p[1] + M[i * 3 + 2] * p[2])), O = (o = {}, turned) => ({ k: (o.k || 0) * s, cut: o.cut, mat: MAT[o.mat || 0], ...(turned ? { rot: euler(o.rot ? mul(M, matOf(o.rot)) : M) } : {}) });
  const api = {
    ball: (p, r, col, o) => { k.ball(P(p), (Array.isArray(r) ? r : [r, r, r]).map((v) => v * s), shown(col), O(o, 1)); return api; },
    box: (p, h, r, col, o) => { k.box(P(p), h.map((v) => v * s), r * s, shown(col), O(o, 1)); return api; },
    ring: (p, R, r, col, o) => { k.ring(P(p), R * s, r * s, shown(col), O(o, 1)); return api; },
    coil: (a, b, e, r0, r1, col, o) => { const A = P(a), E = P(e), B = P(b); if (Math.abs(A[0] + E[0] - 2 * B[0]) + Math.abs(A[1] + E[1] - 2 * B[1]) + Math.abs(A[2] + E[2] - 2 * B[2]) < 0.3) { B[0] += 0.2; B[1] += 0.2; } k.coil(A, B, E, r0 * s, r1 * s, shown(col), O(o)); return api; },
    rope: (p, r0, r1, col, o = {}) => { let a = p[0]; const N = p.length - 2, mid = (u, v) => u.map((q, i) => (q + v[i]) / 2); for (let i = 1; i <= N; i++) { const e = i === N ? p[i + 1] : mid(p[i], p[i + 1]); api.coil(a, p[i], e, r0 + (r1 - r0) * (i - 1) / N, r0 + (r1 - r0) * i / N, col, { ...o, k: o.k || r0 * 0.4 }); a = e; } return api; },
  }; return api;
}
/** how big each head is (units to a head radius), evened out so that all of them fill a tunnel alike */
const SIZE = { rabbit: 12.2, wombat: 12.6, penguin: 14.4, goose: 14.4, cow: 13, hippo: 14, bird: 13.4, elephant: 11 }, YAW = 0.86;
export const HEAD = 33;
/** what his face does. bite is the open mouth, chew the full one: the stage goes from one to the other on every `bite` */
export const FACE = {
  rest: { }, bite: { mouth: 'chomp', eyes: 'open', ly: -0.3 }, chew: { mouth: 'puff', puff: 1, eyes: 'happy' }, full: { puff: 0.9, mouth: 'smug' },
  push: { mouth: 'grit', eyes: 'squeeze', red: 0.95 }, hurt: { mouth: 'wail', eyes: 'dizzy' }, glad: { mouth: 'laugh', eyes: 'happy' },
};
const head = (id, f) => (k) => sculptHead(dressed(k, SIZE[id], YAW, id === 'rabbit' ? 0.12 : 0.05), id, WHO[id], { ...REST, ...f }, 0.4);

const soft = (n) => ({ k: n });
/** the trunk of him, from the shoulders (+x) to the hips, belly down */
const body = (id) => (k) => {
  const L = WHO[id], suit = shown(L.suit), belly = shown(L.belly), fat = Math.min(1.16, 0.86 + L.rr * 1.05), trim = shown(L.trim);
  k.ball([-6, 1, 0], [11.5 * fat, 11.5 * fat, 11], suit, soft(5)).ball([6, 1.500, 0], [8.5 * fat, 9 * fat, 9], suit, soft(5));
  k.ball([-3, -5, 3], [9.5 * fat, 7.5 * fat, 8.5], belly, soft(0.8));
  if (id === 'cow') k.ball([-7, 8, 6], [5, 4.4, 5], trim, soft(0.6)).ball([4, 5.5, 6], [3.4, 3, 4.500], trim, soft(0.6)).ball([-9, -9.500, 6], [4.2, 3.6, 4], shown(C.udder), soft(1));
  if (id === 'bird') k.coil([9, 9, 3], [11, 0, 10], [8, -7, 5], 2.4, 2.4, shown(C.band), soft(0.8)); if (id === 'goose') k.coil([10, 9, 3], [12, 0, 10], [9, -7, 5], 2.4, 2.4, shown(C.collar), soft(0.8));
};
/** the bare end of him: a seat unbuttoned from the suit, two cheeks, and between them the hole it all comes out of. It looks back along -x and well round toward us. */
const butt = (id) => (k) => {
  const L = WHO[id], suit = shown(L.suit), bum = shown(L.bum).map((v, i) => Math.min(255, v * [1.02, 0.95, 0.93][i])), A = 0.80, b = [-K(A), 0, S(A)], s = [S(A), 0, K(A)], p = (u, v, w) => [b[0] * w + s[0] * u, v, b[2] * w + s[2] * u];
  k.ball([4, 0, -2], [11, 12.5, 11], suit, soft(3)).ring(p(0, 0, 1.500), 11.8, 2.1, suit, { k: 1.500, rot: [0, -90 + A * DEG, 0] });
  for (const q of [-1, 1]) k.ball(p(q * 5.700, -0.4, 4.2), [7.3, 9.8, 8], bum, { k: 0.55, rot: [0, -90 + A * DEG, q * -7] });
  for (const q of [-1, 1]) k.ball(p(q * 6.6, -3.500, 10.6), [3.3, 2.7, 1.6], shown(C.flush).map((v, i) => v * 0.4 + bum[i] * 0.6), { k: 1.200, rot: [0, -90 + A * DEG, 0] });
  k.ball(p(0, 0.2, 9.4), [2.3, 2.7, 4], [112, 34, 58], { k: 0.5, rot: [0, -90 + A * DEG, 0] });
};
const arm = (id) => (k) => { const L = WHO[id], w = Math.min(4.8, 3 + L.arm[0] * 34); k.coil([0, 0, 0], [1.500, -7, 1], [4, -13, 1], w, w * 0.86, shown(L.suit), soft(2)).ball([6, -14, 1.500], [5, 3.900, 4.2], shown(L.hand), soft(1)); };
const leg = (id) => (k) => { const L = WHO[id], w = Math.min(6, 3.2 + L.leg[0] * 30); k.coil([0, 0, 0], [3.500, -6, 1], [-1, -12, 1], w, w * 0.84, shown(L.suit), soft(2)).ball([1.500, -14.500, 1.500], [6.2, 3.900, 4.6], shown(L.foot), soft(1)); for (const i of [0, 1]) k.ball([6 - i * 1.5, -15 + i * 0.4, 3 + i * 2.500], [2.1, 2.2, 2.2], shown(L.toe), soft(0.5)); };

/** the parts of one friend: name -> [how far it reaches from its middle, how it is made, more for solid()] */
export const friend = (id) => ({
  ['body-' + id]: [23, body(id), { cell: 15 }], ['butt-' + id]: [23, butt(id), { cell: 15, lump: 0.2 }], ['arm-' + id]: [22, arm(id), { cell: 13 }], ['leg-' + id]: [23, leg(id), { cell: 13 }],
  ...Object.fromEntries(Object.keys(FACE).map((f) => [f + '-' + id, [HEAD, head(id, FACE[f]), { cell: 14, lump: 0.2 }]])),
});
