// Down the Hatch: the clay pictures. Sculpted, ray-marched and lit once, then kept in the browser's cupboard (IndexedDB `pootube-art`).
// The darkroom (clay.js) and the cupboard are copies from poohockey/js/art.
//   art.sprites  ImageData; art.frames[name] = { x, y, w, h (px in it), half (units from its middle to its edge), wide, base (things.js) }
//   art.tile     ImageData, TILE x TILE: the skin of flat clay, seamless: r, g its slope, b how high. The tube is made of it (js/render)
import { solid, sum, createDarkroom } from './clay.js';
import { THINGS } from './things.js';

const PX = 1, WIDE = 1180, GAP = 6, TILE = 256, LIGHT = { key: [1.9, 1.78, 1.62], sky: [0.5, 0.5, 0.56], ground: [0.42, 0.36, 0.36] };
function spriteScene() {
  const frames = {}, objs = []; let x = GAP, y = GAP, row = 0;
  for (const [n, [r, make, wide, base]] of Object.entries(THINGS).sort((a, b) => b[1][0] - a[1][0])) {
    const w = 2 * r; if (x + w + GAP > WIDE) { x = GAP; y += row + GAP; row = 0; } row = Math.max(row, w); frames[n] = { x: x * PX, y: y * PX, w: w * PX, h: w * PX, half: r, wide: wide || r, base: base || 0 };
    objs.push(solid(make, [x + r, y + r, 0], { lump: 0.8, cell: 30, seed: 1.3 + objs.length * 1.7, clip: [x, y, x + w, y + w] })); x += w + GAP;
  }
  return { frames, scene: { w: WIDE, h: y + row + GAP, px: PX, ss: 2, objs, ao: 12, dir: [-0.22, 0.4, 0.9], ...LIGHT } };
}
/** thumb marks at two sizes and a little grain, joined end to end */
function tile() {
  const n = TILE, h = new Float32Array(n * n), rnd = (i, j, s) => { const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  for (const [cells, deep, s] of [[5, 1, 1], [12, 0.34, 2], [40, 0.07, 3]]) for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    const c = n / cells, x = (i + 0.15 + 0.7 * rnd(i, j, s)) * c, y = (j + 0.15 + 0.7 * rnd(i, j, s + 5)) * c, r = c * (0.75 + 0.45 * rnd(i, j, s + 9)), a = deep * (0.35 + 0.65 * rnd(i, j, s + 13)), R = Math.ceil(r);
    for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { const d = 1 - (u * u + v * v) / (r * r); if (d > 0) h[((((y | 0) + v) % n + n) % n) * n + (((x | 0) + u) % n + n) % n] -= a * d * d * d; }
  }
  const im = new ImageData(n, n), p = im.data, at = (x, y) => h[((y + n) % n) * n + (x + n) % n]; let lo = 1e9, hi = -1e9; for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, q = (v) => Math.max(0, Math.min(255, 127.5 + v * 900)); p[i] = q(at(x + 1, y) - at(x - 1, y)); p[i + 1] = q(at(x, y + 1) - at(x, y - 1)); p[i + 2] = 255 * (at(x, y) - lo) / (hi - lo); p[i + 3] = 255; } return im;
}

/* ------------------------------------------------------------------ the cupboard (IndexedDB). No storage, a private window, a slow disk: it simply bakes. */
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('storage is slow')), ms))]);
const cupboard = () => new Promise((ok, no) => { const q = indexedDB.open('pootube-art', 1); q.onupgradeneeded = () => { const d = q.result; if (d.objectStoreNames.contains('pics')) d.deleteObjectStore('pics'); d.createObjectStore('pics'); }; q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error || new Error('blocked')); });
async function kept(name, key) {
  try { const db = await soon(cupboard(), 1500); try { const r = await soon(new Promise((ok, no) => { const q = db.transaction('pics').objectStore('pics').get(name); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }), 4000); return r && r.key === key ? new ImageData(new Uint8ClampedArray(r.d), r.w, r.h) : null; } finally { db.close(); } } catch { return null; }
}
async function keep(name, key, p) { try { const db = await soon(cupboard(), 1500), t = db.transaction('pics', 'readwrite'); t.oncomplete = t.onerror = t.onabort = () => db.close(); t.objectStore('pics').put({ key, w: p.width, h: p.height, d: p.data.buffer }, name); } catch { /* it will bake again next time */ } }

/** opts: { progress(fraction, label), cache = true } */
export async function bakeArt({ progress = () => {}, cache = true } = {}) {
  const T0 = performance.now(), { frames, scene } = spriteScene(), key = sum(scene.objs, [scene.w, scene.h, scene.px, scene.ss, scene.ao, ...scene.dir, ...scene.key, ...scene.sky, ...scene.ground]); progress(0.02, 'Chewing the clay');
  let sprites = cache ? await kept('sprites', key) : null; if (!sprites) { const room = await createDarkroom(); try { sprites = await room.picture(scene, (f) => progress(0.05 + 0.88 * f, 'Chewing the clay')); } finally { room.close(); } if (cache) keep('sprites', key, sprites); }
  progress(0.95, 'Lining the tube'); return { sprites, frames, tile: tile(), ms: Math.round(performance.now() - T0) };
}
