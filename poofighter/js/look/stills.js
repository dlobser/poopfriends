// Clay pictures for the menus: the bathroom behind them, and the four moves on the how-to page.
import { C, getOven } from './clay.js';
import { bakeRoom } from './rooms.js';
import { bakeSnacks } from './snacks.js';
const EN = { mat: 3 };

/** The empty bathroom, 1280 x 720, or null. Waits for the food: that is needed sooner. */
let set = null;
export const menuRoom = () => set || (set = (async () => {
  await bakeSnacks(); const oven = getOven(); if (!oven.warm) return null;
  const t0 = performance.now(), cv = await oven.take(() => { const r = bakeRoom({ theme: 'bathroom', platforms: [{ x: 0, y: 860, w: 1600, h: 40, kind: 'floor' }] }, 0.8, 860); return r && r.cv; });
  oven.slow = !document.hidden && performance.now() - t0 > 1800; return cv;   // about half a second on a good card
})().catch((err) => { console.warn('[look] menu room', err); return null; }));

/** A small picture of a world, for the picker: 256 x 144, or null. Each is baked once, when it is first looked at. */
const small = {};
export const worldStill = (theme) => small[theme] || (small[theme] = (async () => {
  await bakeSnacks(); const oven = getOven(); if (!oven.warm) return null;
  return oven.take(() => { const r = bakeRoom({ theme, platforms: [{ x: 0, y: 860, w: 1600, h: 40, kind: 'floor' }] }, 0.16, 860); return r && r.cv; });
})().catch((err) => { console.warn('[look] world still', err); return null; }));

/* A fellow in a suit, side on, facing right: his middle at 0, 0, y up. legs: [knee, foot] twice */
const fellow = (suit, legs) => (k) => {
  for (const [a, b] of legs) k.coil([a[0] * 0.3, -8, 0], [a[0], a[1], a[2] || 0], [b[0], b[1], b[2] || 0], 6.4, 5.4, suit, { k: 3 }).ball([b[0] + 3, b[1] - 1, b[2] || 0], [8, 4.6, 6], suit, { k: 2 });
  k.ball([0, 0, 0], [23, 17, 16], suit, { k: 4 }).ball([4, -5, 11], [12, 9, 8], C.blush, { k: 1 });
  for (const y of [-7, 7]) k.ball([-20, y, 3], [10.5, 9.6, 10], C.blush, { k: 0.6 });
  k.coil([12, 6, 8], [22, -4, 14], [30, -10, 10], 4, 3.4, suit, { k: 2 });
  k.on([24, 15, 4], [0, 24, 0]); k.ball([0, 0, 0], [17, 16, 15], suit, {}).ball([1, -1.6, 5], [13.6, 12.4, 12], C.blush, { k: 0.6 });
  for (const s of [-1, 1]) k.coil([s * 9, 11, -2], [s * 13, 22, -2], [s * 11, 31, -1], 5.6, 4.6, suit, { k: 3 }).ball([s * 5.4, 1, 16.4], [2.7, 3.4, 2], C.ink, EN).ball([s * 5.4 - 0.8, 2.2, 18], 0.9, C.white, EN);
  k.coil([-3, -5, 17], [0.4, -7.4, 17.6], [4, -5, 17], 1.1, 1.1, C.ink); k.on();
};
const blobs = (list, col = C.choc) => (k) => list.forEach(([x, y, r], i) => k.ball([x, y, 8], [r, r * 0.92, r], col, { mat: 3, k: i ? 1 : 0 }));
/** Draws the four moves into the canvases { lob, squat, bomb, slam } (each a 200 x 124 picture). false: no oven. */
export async function moveStills(canvases) {
  await bakeSnacks(); const oven = getOven(); if (!oven.warm) return false;
  const W = 200, H = 124, at = { lob: [0, 0], squat: [1, 0], bomb: [0, 1], slam: [1, 1] }, objs = [];
  const put = (id, x, y, build, rot = 0, z = 26, s = 1) => objs.push({ build, at: [at[id][0] * W + x, at[id][1] * H + y, z], rot: [0, 0, rot], s, cell: 17, lump: 0.7 });
  const floor = (id) => put(id, 100, 124, (k) => k.box([0, 4, 0], [99, 9, 30], 4, C.oat, {}), 0, 10);
  floor('lob'); floor('squat'); floor('slam');
  put('lob', 140, 72, fellow(C.pink, [[[-6, -16], [-16, -34]], [[12, -14], [2, -40]]]), -26, 26, 0.92); put('lob', 0, 124, blobs([[104, 80, 7.4], [81, 96, 7], [57, 97, 6.6], [35, 84, 6.4]]));
  put('squat', 106, 72, fellow(C.teal, [[[22, -18], [14, -36]], [[0, -20, 10], [2, -38, 10]]]), 14, 26, 0.92); put('squat', 0, 124, blobs([[74, 20, 9], [56, 20, 9], [65, 31, 8.6]]));
  put('bomb', 104, 54, fellow(C.pink, [[[14, -16], [20, -32]], [[-8, -18, 8], [-2, -34, 8]]]), 28, 26, 0.84); put('bomb', 0, 124, blobs([[82, 40, 7.4], [81, 24, 7], [83, 9, 6.6]]));
  put('slam', 96, 54, fellow(C.teal, [[[14, 14], [32, 22]], [[14, -14, 10], [32, -26, 10]]]), 88, 26, 0.78);
  put('slam', 96, 124, (k) => { k.ball([0, 24, 0], [22, 16, 17], C.gold, {}); for (const s of [-1, 1]) { k.ball([s * 17, 39, 0], 6.4, C.gold, { k: 3 }); const x = s * 8; k.rod([x - 3, 30, 17], [x + 3, 25, 17.4], 1.3, 1.3, C.ink).rod([x + 3, 30, 17], [x - 3, 25, 17.4], 1.3, 1.3, C.ink); } k.ball([0, 19, 17], [3.4, 2.4, 2], C.ink); });
  const cv = await oven.take(() => oven.bake({ w: W * 2, h: H * 2, px: 1.8, ss: 2, objs, wall: { colors: [[150, 208, 204], [140, 200, 196], [172, 218, 212], [104, 172, 170]], zones: [{ y0: -4, y1: H, tw: 40, th: 41, gap: 3, r: 5, bulge: 4, tilt: 3 }, { y0: H, y1: H * 2 + 4, tw: 40, th: 41, gap: 3, r: 5, bulge: 4, tilt: 3 }] }, key: [1.5, 1.38, 1.2], sky: [0.5, 0.5, 0.54], ground: [0.4, 0.32, 0.3], ao: 11 }));
  if (!cv) return false; const sw = cv.width / 2, sh = cv.height / 2;
  for (const id in at) if (canvases[id]) { const c = canvases[id]; c.width = sw; c.height = sh; c.getContext('2d').drawImage(cv, at[id][0] * sw, at[id][1] * sh, sw, sh, 0, 0, sw, sh); }
  return true;
}
