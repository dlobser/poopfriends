// Poople: the pictures. Sculpted, ray-marched and lit once, then kept in the browser's cupboard (IndexedDB `poople-art`). The darkroom and the
// cupboard are Poople's; the friends are photographed from their living figures (../figure), sheet.js.
//   art.sprites, art.frames[name] = { x, y, w, h (px), half (units) };   art.room(upright) -> a promise of the whole room's picture
//   art.friend(figures, id) -> a promise of { im, frames }                 art.portraits[id]: a canvas for the menus
import { ROOMS } from '../core/catalog.js';
import { solid, sum, createDarkroom } from './clay.js';
import { THINGS, toilet } from './things.js';
import { bakeSheet, SHEET_KEY } from './sheet.js';

const PX = 1.5, WIDE = 900, GAP = 6, LIGHT = { key: [2.0, 1.84, 1.62], sky: [0.5, 0.5, 0.57], ground: [0.38, 0.31, 0.30] };
function spriteScene() {
  const frames = {}, objs = []; let x = GAP, y = GAP, row = 0;
  for (const [n, [r]] of Object.entries(THINGS).sort((a, b) => b[1][0] - a[1][0])) {
    const w = 2 * r; if (x + w + GAP > WIDE) { x = GAP; y += row + GAP; row = 0; } row = Math.max(row, w); frames[n] = { x: x * PX, y: y * PX, w: w * PX, h: w * PX, half: r };
    objs.push(solid(THINGS[n][1], [x + r, y + r, 0], { lump: /puff|splat|lump/.test(n) ? 1 : 0.4, cell: 22, seed: 1.3 + objs.length * 1.7, rot: [THINGS[n][2] || 0, 0, 0], yaw: THINGS[n][3] || 0, clip: [x, y, x + w, y + w] })); x += w + GAP;
  }
  return { frames, scene: { w: WIDE, h: y + row + GAP, px: PX, ss: 2, objs, ao: 11, ...LIGHT } };
}
/* the bathroom: a quiet teal wall, so that everything brown shows; a pale floor in three bands, nearer ones bigger; the toilet the stack stands on, and the dice tray */
function roomScene(tall) {
  const R = tall ? ROOMS.tall : ROOMS.wide, px = tall ? 1.1 : 1.15, W = R.W, e = R.wall, band = tall ? [0, 60, 170] : [0, 70, 190];
  const zones = [{ y0: -10, y1: e - 120, tw: 100, th: 50, stagger: 0.5, col: 0, gap: 1.6, r: 6, bulge: 1.6, tilt: 0.7 }, { y0: e - 120, y1: e, tw: 50, th: 40, col: 4, gap: 1.8, r: 5, bulge: 2, tilt: 0.9 }, ...band.map((b, i) => ({ y0: e + b, y1: i < 2 ? e + band[i + 1] : R.H + 10, tw: [80, 100, 100][i], th: [35, 60, 85][i], col: 8, gap: 2, r: 6, bulge: 1.2, tilt: 0.5 }))];
  const colors = [[150, 204, 196], [142, 196, 189], [160, 212, 203], [118, 172, 168], [38, 132, 142], [32, 122, 132], [46, 144, 152], [20, 84, 98], [234, 224, 204], [222, 210, 190], [240, 232, 214], [186, 168, 150]];
  const bar = (y, h, d, col, z = 2, w = W, x = W / 2) => solid((k) => k.box([0, 0, 0], [w, h, d], Math.min(h, d) * 0.7, col, EN3), [x, y, z], { cell: 26, lump: 0.4, seed: y + 3 }), at = (x, y, build, s = 1, z = 0) => solid(build, [x, y, z], { cell: 22, lump: 0.4, seed: x * 0.1 + y, s });
  const frame = (k, w, h) => k.box([0, 0, 0], [w, h, 7], 6, [214, 150, 74], EN3).box([0, 0, 6], [w - 9, h - 9, 4], 3, [246, 236, 214], EN3), objs = [bar(e - 120, 7, 12, [240, 70, 134]), bar(e - 4, 8, 12, [88, 58, 104])];
  // on the wall, away from the stack
  if (tall) for (const y of [214, 470]) objs.push(solid((k) => { k.box([0, 0, 0], [432, 9, 26], 8, [176, 112, 66], { mat: 8, k: 1 }); for (const x of [-330, 0, 330]) k.box([x, 26, 0], [9, 22, 14], 6, [120, 70, 46], EN3); }, [450, y + 8, 20], { rot: [14, 0, 0], cell: 24, lump: 1, seed: y }));      // two shelves to wait on
  else objs.push(at(tall ? 740 : 330, tall ? 660 : 170, (k) => { k.ring([0, 0, 4], 74, 11, [250, 236, 214], EN3).disc([0, 0, 0], 70, 4, 2, [128, 184, 208], EN3).box([0, 0, 6], [70, 4, 4], 2, [250, 236, 214], EN3).box([0, 0, 6], [4, 70, 4], 2, [250, 236, 214], EN3).ball([-26, 26, 3], [20, 10, 3], [196, 226, 234], EN3); }));
  objs.push(at(tall ? 130 : 1290, tall ? 720 : 170, (k) => { frame(k, 58, 70); k.on([0, 0, 11], [0, 0, 0], 1.25); k.disc([0, -20, 0], 28, 3, 3, [120, 74, 44], EN3).disc([0, -4, 1], 20, 3, 3, [136, 86, 50], EN3).disc([0, 11, 2], 13, 3, 3, [120, 74, 44], EN3).coil([-2, 18, 2], [2, 29, 2], [9, 29, 2], 5, 2, [136, 86, 50], EN3); k.on(); }));
  if (!tall) objs.push(at(1000, 420, (k) => { k.rod([-30, 0, 14], [30, 0, 14], 5, 5, [255, 192, 56], EN3).disc([0, 0, 16], 22, 26, 5, [250, 248, 242], { mat: 3, rot: [0, 90, 0] }).box([0, -34, 36], [24, 26, 2], 2, [250, 248, 242], EN3); }));
  // the mat under it, and the toilet
  objs.push(solid((k) => k.disc([0, 0, 0], tall ? 150 : 170, 5, 4, [126, 92, 168], EN3), [R.lid[0] - 10, R.base - 4, 0], { rot: [-74, 0, 0], cell: 16, lump: 1.4, seed: 4 }), solid(toilet, [R.lid[0], R.base, 112], { rot: [0, 0, 0], cell: 24, lump: 0.4, seed: 8 }));
  // the tray: a wooden box seen from above, with a rail along its far side for the dice that are set aside
  const [tx, ty, tw, th] = R.tray, rh = tall ? 46 : 34; objs.push(solid((k) => { const D = [120, 70, 46], L = [176, 112, 66], y = th - rh; k.box([0, 0, 0], [tw, th, 16], 12, D, { mat: 8, k: 1 }).box([0, -rh, 16], [tw - 14, th - rh - 12, 10], 10, D, { cut: 1, k: 4 }).box([0, y, 18], [tw - 14, rh - 10, 7], 7, D, { cut: 1, k: 4 }).box([0, -rh, 4], [tw - 16, th - rh - 14, 3], 3, [44, 128, 110], { k: 0 }).box([0, y, 9], [tw - 16, rh - 12, 2], 2, L, { k: 0 }); }, [tx, ty, 30], { cell: 26, lump: 0.6, seed: 12 }));
  return { w: W, h: R.H, px, ss: 2, objs, ao: 12, ...LIGHT, key: [1.5, 1.4, 1.24], wall: { turn: W, colors, zones } };
}
const EN3 = { mat: 3 };

const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('storage is slow')), ms))]);
const cupboard = () => new Promise((ok, no) => { const q = indexedDB.open('poople-art', 1); q.onupgradeneeded = () => { const d = q.result; if (!d.objectStoreNames.contains('pics')) d.createObjectStore('pics'); }; q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error || new Error('blocked')); });
let stuck = false;
async function kept(name, key) {
  if (stuck) return null;
  try { stuck = true; const db = await soon(cupboard(), 1500); stuck = false; try { const r = await soon(new Promise((ok, no) => { const q = db.transaction('pics').objectStore('pics').get(name); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }), 4000); return r && r.key === key ? { im: new ImageData(new Uint8ClampedArray(r.d), r.w, r.h), more: r.more } : null; } finally { db.close(); } } catch { return null; }
}
async function keep(name, key, im, more = null) { if (stuck) return; try { const db = await soon(cupboard(), 1500), t = db.transaction('pics', 'readwrite'); t.oncomplete = t.onerror = t.onabort = () => db.close(); t.objectStore('pics').put({ key, w: im.width, h: im.height, d: im.data.buffer, more }, name); } catch { /* it will bake again next time */ } }
let room = null, users = 0, timer = 0;
async function withRoom(fn) {
  clearTimeout(timer); users++; if (!room) room = createDarkroom(); const mine = room;
  try { const r = await mine; if (r.lost) throw new Error('the darkroom is gone'); return await (r.busy = (r.busy || Promise.resolve()).catch(() => {}).then(() => fn(r))); } catch (e) { if (room === mine) { room = null; mine.then((r) => r.close(), () => {}); } throw e; }
  finally { users--; timer = setTimeout(() => { if (!users && room) { const r = room; room = null; r.then((q) => q.close(), () => {}); } }, 1500); }
}
async function bake(name, sc, cache, say) {
  const key = String(sum(sc.objs, [sc.w, sc.h, sc.px, sc.ss, sc.ao], JSON.stringify([sc.wall || 0, sc.key, sc.sky, sc.ground]))), old = cache ? await kept(name, key) : null; if (old) return old.im;
  const im = await withRoom((r) => r.picture(sc, say)); if (cache) keep(name, key, im); return im;
}
export async function bakeArt({ progress = () => {}, upright = false, cache = true } = {}) {
  const T0 = performance.now(), { frames, scene } = spriteScene(), rooms = [null, null], ask = (up, say = () => {}) => (rooms[+up] ||= bake('room-' + (up ? 'tall' : 'wide'), roomScene(up), cache, say).catch((e) => { rooms[+up] = null; throw e; }));
  progress(0.02, 'Tiling the wall'); await ask(!!upright, (f) => progress(0.02 + 0.6 * f, 'Tiling the wall'));
  progress(0.62, 'Rolling the dice out of clay'); const sprites = await bake('things', scene, cache, (f) => progress(0.62 + 0.3 * f, 'Rolling the dice out of clay')), sheets = new Map();
  return { sprites, frames, room: (up) => ask(!!up), ms: Math.round(performance.now() - T0),
    /** a friend, everything he does */
    friend(figures, id, say) {
      let p = sheets.get(id); if (p) return p; const key = SHEET_KEY + id;
      p = (async () => { const old = cache ? await kept('friend-' + id, key) : null; if (old && old.more) return { im: old.im, frames: old.more }; const s = await bakeSheet(figures, id, { progress: say }); if (cache) keep('friend-' + id, key, s.im, s.frames); return s; })(); sheets.set(id, p); p.catch(() => sheets.delete(id)); return p;
    },
  };
}
