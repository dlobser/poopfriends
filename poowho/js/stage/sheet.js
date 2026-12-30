// The friend of the round, twenty times the same: every pose he can be seen in is modelled and photographed ONCE (../figure) into one sheet; the room then
// only shows the same pictures twenty times. bakeSheet(figures, friend, px, { quick, progress }) -> { friend, canvas data in rows, frames, W, H }.
import { TUNE as T, ANIMALS } from '../core/catalog.js';
const TALL = 150, W = 2048, GAP = 3;
export const SEAT = 33;
/** name: [directions, pictures, seconds between them (or the length of one step cycle, cut up), what else] */
const LIST = {
  idle: [8, 1, 0.4], walk: [8, 8, 0], wave: [8, 2, 0.24], fidget: [8, 2, 0.35], sit: [3, 1, 0.4], squirm: [3, 2, 0.35], point: [8, 1, 0.5], blush: [1, 2, 0.6], cheer: [1, 4, 0.187], bow: [1, 3, 0.45], down: [1, 2, 0.22], shrug: [1, 1, 0.5],
};
const SITS = [2, 0, 4];      // the ways a chair faces: to us, right, left
export const sitWay = (face) => (face === 0 ? 1 : face === 4 ? 2 : 0);
export function plan() { const out = []; for (const [n, [dirs, k, dt]] of Object.entries(LIST)) for (let d = 0; d < dirs; d++) for (let i = 0; i < k; i++) out.push([n, d, i, k, dt]); return out; }

/** 8 pictures are one whole cycle (two steps): what the figure's own arithmetic makes of it (figure/poses.js, waddle: STRIDE 380, A = 0.25 H, duty 0.56) */
const cycleT = (id) => 0.5 * TALL * ANIMALS[id].size / (380 * 0.56);
/** units he gets on in one cycle, at this size */
export const strideOf = () => 0.5 * T.tall / 0.56;

export async function bakeSheet(figures, id, px, { progress = () => {}, slice = 14 } = {}) {
  const s = T.tall / (TALL * ANIMALS[id].size) * px, all = plan(), frames = {}, pics = []; for (const n in LIST) frames[n] = Array.from({ length: LIST[n][0] }, () => []);
  let x = 0, y = 0, row = 0, t = performance.now();
  for (let q = 0; q < all.length; q++) {
    const [n, d, i, k, dt] = all[q], dir = n === 'sit' || n === 'squirm' ? SITS[d] : LIST[n][0] === 1 ? 2 : d, a = dir * Math.PI / 4, dx = Math.cos(a), dy = Math.sin(a);
    const pose = n === 'walk' ? 'waddle' : n === 'squirm' ? 'sit' : n, time = n === 'walk' ? cycleT(id) * (4 + i / k) : n === 'wave' ? 0.363 + i * dt : n === 'fidget' ? 0.524 + i * dt : n === 'squirm' ? 1.5 + i * 0.98 : dt * (i + (n === 'cheer' ? 0.5 : n === 'bow' ? 0.4 : 1));
    const extra = { face: dx < -0.01 ? -1 : 1, turn: Math.atan2(dy, Math.abs(dx) < 0.01 ? 0 : Math.abs(dx)) / (Math.PI / 2) }; if (pose === 'sit') { extra.seat = SEAT * px / s; if (n === 'squirm') { extra.mood = 'scared'; extra.strain = 0.5; } }
    const p = figures.still(id, pose, time, s, extra), im = p ? p.data : new ImageData(4, 4);
    if (x + im.width + GAP > W) { x = 0; y += row + GAP; row = 0; } pics.push({ im, x, y });
    frames[n][d][i] = { x, y, w: im.width, h: im.height, ax: p ? p.ax : 2, ay: p ? p.ay : 4, s: 1 / px, im }; x += im.width + GAP; row = Math.max(row, im.height);
    if (performance.now() - t > slice) { progress(q / all.length); await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); }); t = performance.now(); }
  }
  progress(1); return { friend: id, px, W, H: y + row + GAP, pics, frames };
}
