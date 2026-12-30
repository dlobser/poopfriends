// One friend, photographed once: everything he does on his perch. bakeSheet(figures, id) -> { im: ImageData, frames }
//   frames[name][picture] = [x, y, w, h, ax, ay (the feet, px in it), bx, by (where it comes out)]; `S` px to a room unit. He faces left, his behind to the right.
import { TUNE as T, ANIMALS, STAGE } from '../core/catalog.js';
export const S = 1.35, W = 1024;
const GAP = 3, UNIT = STAGE.figure * 900;      // how tall a friend of size 1 is at scale 1, in the figure's own units
export const SHEET_KEY = 'patrol 1 ' + T.tall + ' ' + S + ' ';
/** name: [pictures, the first one's time, seconds between them, pose, more] */
const LIST = { rest: [4, 0.9, 0.49, 'squat', {}], push: [4, 1.0, 0.14, 'push', {}], hurt: [3, 0.06, 0.24, 'hurt', { turn: 0.35 }], cheer: [4, 0.1, 0.187, 'cheer', { turn: 0.8 }], sad: [2, 0.6, 0.3, 'cry', { turn: 0.8 }], ease: [2, 0.5, 0.4, 'relief', {}] };

export async function bakeSheet(figures, id, { progress = () => {}, slice = 14 } = {}) {
  const s = T.tall / UNIT * S * (0.45 + 0.55 / ANIMALS[id].size), all = [], frames = {}, pics = []; for (const [n, [k]] of Object.entries(LIST)) { frames[n] = []; for (let i = 0; i < k; i++) all.push([n, i]); }      // nearly half of the difference in size is kept
  let x = 0, y = 0, row = 0, t = performance.now();
  for (let q = 0; q < all.length; q++) {
    const [n, i] = all[q], [, t0, dt, pose, more] = LIST[n], how = { face: -1, turn: 0, ...more }, p = figures.still(id, pose, t0 + dt * i, s, how), im = p ? p.data : new ImageData(4, 4), b = figures.point({ id, x: 0, y: 0, scale: s, pose, ...how }, 'butt');
    if (x + im.width + GAP > W) { x = 0; y += row + GAP; row = 0; } pics.push([im, x, y]); const ax = p ? p.ax : 2, ay = p ? p.ay : 4; frames[n][i] = [x, y, im.width, im.height, ax, ay, ax + b.x, ay + b.y]; x += im.width + GAP; row = Math.max(row, im.height);
    if (performance.now() - t > slice) { progress(q / all.length); await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); }); t = performance.now(); }
  }
  const H = y + row + GAP, o = new ImageData(W, H); for (const [im, X, Y] of pics) for (let r = 0; r < im.height; r++) o.data.set(im.data.subarray(r * im.width * 4, (r + 1) * im.width * 4), ((Y + r) * W + X) * 4); progress(1); return { im: o, frames };
}
