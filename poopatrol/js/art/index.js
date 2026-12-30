// Bowl Patrol: the pictures. Sculpted, ray-marched and lit once, then kept in the browser's cupboard (IndexedDB `poopatrol-art`). The darkroom and the
// cupboard are Poop Hockey's and Who Dealt It?'s; the friends are photographed from their living figures (../figure), sheet.js.
//   art.sprites, art.frames[name] = { x, y, w, h (px), half (units) };   art.room(upright) -> a promise of the whole room's picture
//   art.friend(figures, id) -> a promise of { im, frames }                 art.portraits[id]: a canvas for the menus
import { ROOMS } from '../core/catalog.js';
import { solid, sum, createDarkroom } from './clay.js';
import { THINGS } from './things.js';
import { bakeSheet, SHEET_KEY } from './sheet.js';

const PX = 1.5, WIDE = 900, GAP = 6, LIGHT = { key: [2.0, 1.84, 1.62], sky: [0.5, 0.5, 0.57], ground: [0.38, 0.31, 0.30] };
function spriteScene() {
  const frames = {}, objs = []; let x = GAP, y = GAP, row = 0;
  for (const [n, [r]] of Object.entries(THINGS).sort((a, b) => b[1][0] - a[1][0])) {
    const w = 2 * r; if (x + w + GAP > WIDE) { x = GAP; y += row + GAP; row = 0; } row = Math.max(row, w); frames[n] = { x: x * PX, y: y * PX, w: w * PX, h: w * PX, half: r };
    objs.push(solid(THINGS[n][1], [x + r, y + r, 0], { lump: /foam|puff|splat|bomb/.test(n) ? 1 : 0.4, cell: 22, seed: 1.3 + objs.length * 1.7, rot: [THINGS[n][2] || 0, 0, 0], clip: [x, y, x + w, y + w] })); x += w + GAP;
  }
  return { frames, scene: { w: WIDE, h: y + row + GAP, px: PX, ss: 2, objs, ao: 11, ...LIGHT } };
}
/* the bathroom from the side: a quiet wall, so that everything that falls and everything brown shows; teal below, where the white toilets stand; a pale floor */
function roomScene(tall) {
  const R = tall ? ROOMS.tall : ROOMS.wide, px = 1.15, W = R.W, wain = R.floor - 262, edge = R.floor - 34;
  const zones = [{ y0: -10, y1: wain, tw: 100, th: 50, stagger: 0.5, col: 0, gap: 1.6, r: 6, bulge: 1.6, tilt: 0.7 }, { y0: wain, y1: edge, tw: 50, th: 50, col: 4, gap: 1.8, r: 5, bulge: 2, tilt: 0.9 }, { y0: edge, y1: R.H + 10, tw: 100, th: 34, col: 8, gap: 1.8, r: 5, bulge: 1.2, tilt: 0.5 }];
  const colors = [[150, 204, 196], [142, 196, 189], [160, 212, 203], [118, 172, 168], [38, 132, 142], [32, 122, 132], [46, 144, 152], [20, 84, 98], [234, 224, 204], [224, 212, 192], [240, 232, 214], [186, 168, 150]];
  const bar = (y, h, d, col, z = 2) => solid((k) => k.box([0, 0, 0], [W, h, d], Math.min(h, d) * 0.7, col, EN3), [W / 2, y, z], { cell: 26, lump: 0.4, seed: y + 3 }), at = (x, y, build, s = 1) => solid(build, [x, y, 0], { cell: 22, lump: 0.4, seed: x * 0.1 + y, s });
  const objs = [bar(wain, 8, 13, [240, 70, 134]), bar(edge - 2, 8, 12, [88, 58, 104])];
  // on the wall: nothing that could be taken for something that falls. A round window, two framed pictures, a pipe up in the corner
  const frame = (k, w, h, c) => k.box([0, 0, 0], [w, h, 7], 6, c, EN3).box([0, 0, 6], [w - 9, h - 9, 4], 3, [246, 236, 214], EN3);
  objs.push(at(W * 0.5, tall ? 330 : 190, (k) => { k.ring([0, 0, 4], 74, 11, [250, 236, 214], EN3).disc([0, 0, 0], 70, 4, 2, [128, 184, 208], EN3).box([0, 0, 6], [70, 4, 4], 2, [250, 236, 214], EN3).box([0, 0, 6], [4, 70, 4], 2, [250, 236, 214], EN3).ball([-26, 26, 3], [20, 10, 3], [196, 226, 234], EN3).ball([-12, 30, 3], [14, 9, 3], [196, 226, 234], EN3); }));
  objs.push(at(W * (tall ? 0.8 : 0.725), tall ? 560 : 330, (k) => { frame(k, 44, 54, [214, 150, 74]); k.disc([0, -20, 11], 22, 3, 3, [120, 74, 44], EN3).disc([0, -6, 12], 16, 3, 3, [136, 86, 50], EN3).disc([0, 8, 13], 10, 3, 3, [120, 74, 44], EN3).coil([-2, 14, 13], [2, 24, 13], [8, 24, 13], 5, 2, [136, 86, 50], EN3); }));
  objs.push(at(W * (tall ? 0.42 : 0.285), tall ? 620 : 300, (k) => { frame(k, 52, 40, [186, 98, 150]); k.ball([-16, -6, 11], [13, 10, 3], [96, 168, 190], EN3).ball([12, 4, 11], [16, 12, 3], [240, 150, 90], EN3).ball([22, -14, 11], [8, 6, 3], [96, 168, 190], EN3); }));
  objs.push(solid((k) => k.rod([-W, 0, 0], [W, 0, 0], 11, 11, [226, 190, 120], EN3), [W / 2, 26, 6], { seed: 9 })); for (const u of [0.18, 0.5, 0.82]) objs.push(at(W * u, 26, (k) => k.disc([0, 0, 2], 18, 12, 4, [206, 162, 90], { mat: 3, rot: [0, 90, 0] })));
  return { w: W, h: R.H, px, ss: 2, objs, ao: 12, ...LIGHT, key: [1.5, 1.4, 1.24], wall: { turn: W, colors, zones } };
}
const EN3 = { mat: 3 };

const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('storage is slow')), ms))]);
const cupboard = () => new Promise((ok, no) => { const q = indexedDB.open('poopatrol-art', 1); q.onupgradeneeded = () => { const d = q.result; if (!d.objectStoreNames.contains('pics')) d.createObjectStore('pics'); }; q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error || new Error('blocked')); });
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
  progress(0.62, 'Collecting what should not be flushed'); const sprites = await bake('things', scene, cache, (f) => progress(0.62 + 0.3 * f, 'Collecting what should not be flushed')), sheets = new Map();
  return { sprites, frames, room: (up) => ask(!!up), ms: Math.round(performance.now() - T0),
    /** a friend on the perch, everything he does there */
    friend(figures, id, say) {
      let p = sheets.get(id); if (p) return p; const key = SHEET_KEY + id;
      p = (async () => { const old = cache ? await kept('friend-' + id, key) : null; if (old && old.more) return { im: old.im, frames: old.more }; const s = await bakeSheet(figures, id, { progress: say }); if (cache) keep('friend-' + id, key, s.im, s.frames); return s; })(); sheets.set(id, p); p.catch(() => sheets.delete(id)); return p;
    },
  };
}
