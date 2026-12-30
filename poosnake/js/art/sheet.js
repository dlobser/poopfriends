// One friend, photographed once: the walk in sixteen directions, and the few other things he does here. bakeSheet(figures, id) -> { im: ImageData, frames }
//   frames[name][direction][picture] = [x, y, w, h, ax, ay (the feet, px in it)]; `S` px to a floor unit
import { TUNE as T, ANIMALS, STAGE } from '../core/catalog.js';
export const WAYS = 16, STEPS = 8, S = 1.35, W = 2048;
const GAP = 3, UNIT = STAGE.figure * 900;      // how tall a friend of size 1 is at scale 1, in the figure's own units
export const SHEET_KEY = 'sheet 3 ' + T.tall + ' ' + S + ' ';
/** name: [directions, pictures, seconds between them (0: one step cycle, cut up), pose, more] */
const LIST = { walk: [WAYS, STEPS, 0, 'waddle'], hold: [WAYS, 4, 0, 'waddle', { mood: 'scared', strain: 0.8 }], slip: [8, 2, 0.16, 'slip'], down: [1, 2, 0.3, 'down'], idle: [4, 1, 0.4, 'idle'], cheer: [1, 4, 0.187, 'cheer'] };
/** floor units gone in one whole cycle (two steps), at our size: figure/poses.js, waddle: A = 0.17 H, 0.60 of it on the ground */
export const STRIDE = 0.34 * T.tall / 0.6;
const cycleT = (id) => 0.34 * UNIT * ANIMALS[id].size / (180 * 0.6);

export async function bakeSheet(figures, id, { progress = () => {}, slice = 14 } = {}) {
  const s = T.tall / UNIT * S * (0.5 + 0.5 / ANIMALS[id].size), all = [], frames = {}, pics = [];      // half of the difference in size is kept: a hippo is big, but its feet are the same circle
  for (const [n, [ways, k]] of Object.entries(LIST)) { frames[n] = Array.from({ length: ways }, () => []); for (let d = 0; d < ways; d++) for (let i = 0; i < k; i++) all.push([n, d, i]); }
  let x = 0, y = 0, row = 0, t = performance.now();
  for (let q = 0; q < all.length; q++) {
    const [n, d, i] = all[q], [ways, k, dt, pose, more] = LIST[n], a = ways === 1 ? Math.PI / 2 : d / ways * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a), time = dt ? dt * (i + 0.6) : cycleT(id) * (4 + i / k);
    const p = figures.still(id, pose, time, s, { face: dx < -0.01 ? -1 : 1, turn: Math.atan2(dy, Math.abs(dx) < 0.01 ? 0 : Math.abs(dx)) / (Math.PI / 2), ...more }), im = p ? p.data : new ImageData(4, 4);
    if (x + im.width + GAP > W) { x = 0; y += row + GAP; row = 0; } pics.push([im, x, y]); frames[n][d][i] = [x, y, im.width, im.height, p ? p.ax : 2, p ? p.ay : 4]; x += im.width + GAP; row = Math.max(row, im.height);
    if (performance.now() - t > slice) { progress(q / all.length); await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); }); t = performance.now(); }
  }
  const H = y + row + GAP, out = new ImageData(W, H); for (const [im, X, Y] of pics) for (let r = 0; r < im.height; r++) out.data.set(im.data.subarray(r * im.width * 4, (r + 1) * im.width * 4), ((Y + r) * W + X) * 4); progress(1); return { im: out, frames };
}
