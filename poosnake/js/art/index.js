// Don't Step In It: the pictures. Sculpted, ray-marched and lit once, then kept in the browser's cupboard (IndexedDB `poosnake-art`). The darkroom and the
// cupboard are Poop Hockey's and Who Dealt It?'s; the friends are photographed from their living figures (../figure), sheet.js.
//   art.sprites, art.frames[name] = { x, y, w, h (px), half (units) };   art.room(upright) -> a promise of the whole room's picture
//   art.friend(figures, id) -> a promise of { im, frames }                 art.portraits[id]: a canvas for the menus
import { ROOMS } from '../core/catalog.js';
import { solid, sum, createDarkroom } from './clay.js';
import { THINGS } from './things.js';
import { bakeSheet, SHEET_KEY } from './sheet.js';

const PX = 1.5, WIDE = 560, GAP = 6, LIGHT = { key: [2.0, 1.84, 1.62], sky: [0.5, 0.5, 0.57], ground: [0.38, 0.31, 0.30] };
function spriteScene() {
  const frames = {}, objs = []; let x = GAP, y = GAP, row = 0;
  for (const [n, [r]] of Object.entries(THINGS).sort((a, b) => b[1][0] - a[1][0])) {
    const w = 2 * r; if (x + w + GAP > WIDE) { x = GAP; y += row + GAP; row = 0; } row = Math.max(row, w); frames[n] = { x: x * PX, y: y * PX, w: w * PX, h: w * PX, half: r };
    objs.push(solid(THINGS[n][1], [x + r, y + r, 0], { lump: /foam|puff|ball/.test(n) ? 1 : 0.4, cell: 22, seed: 1.3 + objs.length * 1.7, rot: [THINGS[n][2] || 0, 0, 0], clip: [x, y, x + w, y + w] })); x += w + GAP;
  }
  return { frames, scene: { w: WIDE, h: y + row + GAP, px: PX, ss: 2, objs, ao: 11, ...LIGHT } };
}
/* the bathroom: a pale floor, so that brown shows from across the street; teal tiles and a pink rail on the wall */
function roomScene(tall) {
  const R = tall ? ROOMS.tall : ROOMS.wide, px = tall ? 1.2 : 1.15, tw = 68, y0 = R.top, F = R.h, side = R.left, foot = R.H - y0 - F, EDGE = [58, 40, 76], RAIL = [240, 70, 134];
  const zones = [{ y0: -10, y1: y0 - 6, tw: 46, th: 40, col: 4, gap: 1.8, r: 4, bulge: 2, tilt: 1.1 }, { y0: y0 - 6, y1: R.H + 10, tw, th: tw, col: 0, gap: 1.7, r: 5, bulge: 1.1, tilt: 0.6 }];
  const colors = [[214, 232, 222], [200, 222, 212], [226, 238, 226], [150, 176, 172], [38, 140, 146], [32, 128, 136], [50, 154, 156], [18, 78, 90]];
  const bar = (y, h, d, col, z = 2) => solid((k) => k.box([0, 0, 0], [R.W, h, d], Math.min(h, d) * 0.7, col, { mat: 3 }), [R.W / 2, y, z], { cell: 26, lump: 0.4, seed: y + 3 });
  const wall = (x) => solid((k) => k.box([0, 0, 0], [side / 2 + 1, F / 2 + 50, 22], 9, EDGE, { mat: 3 }), [x, y0 + F / 2 + 30, 0], { cell: 26, lump: 0.8, seed: x + 1 });
  const at = (x, y, build, s = 1) => solid(build, [x, y, 0], { cell: 22, lump: 0.4, seed: x * 0.1 + y }), W = R.W;
  // on the far wall: a mirror, a towel, a hand drier, a sign: nothing that stands on the floor
  const mirror = at(W * (tall ? 0.24 : 0.3), 52, (k) => k.box([0, 0, 2], [74, 36, 7], 12, [255, 196, 70], EN3).box([0, 0, 9], [66, 29, 5], 8, [176, 214, 226], EN3).rod([-40, -14, 14], [-12, 18, 14], 3, 3, [236, 248, 252], EN3).rod([-22, -18, 14], [2, 10, 14], 2, 2, [236, 248, 252], EN3));
  const towel = at(W * (tall ? 0.78 : 0.68), 44, (k) => { k.rod([-52, 24, 10], [52, 24, 10], 4, 4, [190, 200, 208], EN3).box([-10, 0, 10], [28, 30, 5], 4, [250, 150, 60], { k: 1 }).box([-10, -18, 15], [28, 4, 2], 1, [255, 236, 200], { k: 1 }); });
  const sign = at(W * (tall ? 0.51 : 0.5), 50, (k) => { k.box([0, 0, 0], [40, 32, 5], 6, [255, 212, 60], EN3).ball([-2, 14, 8], [6, 6, 4], [40, 26, 44], EN3).coil([-4, 8, 8], [-10, -4, 8], [4, -8, 8], 4, 4, [40, 26, 44], EN3).coil([4, -8, 8], [14, -14, 8], [20, -4, 8], 3.4, 3, [40, 26, 44], EN3).coil([-6, 3, 8], [-18, 6, 8], [-22, 14, 8], 3, 2.4, [40, 26, 44], EN3).coil([2, -9, 8], [-8, -18, 8], [-18, -16, 8], 3.4, 3, [40, 26, 44], EN3); });
  const objs = [bar(6, 8, 16, EDGE), bar(y0 - 7, 7, 12, RAIL), wall(side / 2 - 3), wall(R.W - side / 2 + 3), bar(y0 + F + foot / 2 + 3, foot / 2 + 1, 24, EDGE), mirror, towel, sign];
  return { w: R.W, h: R.H, px, ss: 2, objs, ao: 12, ...LIGHT, key: [1.5, 1.4, 1.24], wall: { turn: R.W, colors, zones } };
}
const EN3 = { mat: 3 };

const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('storage is slow')), ms))]);
const cupboard = () => new Promise((ok, no) => { const q = indexedDB.open('poosnake-art', 1); q.onupgradeneeded = () => { const d = q.result; if (!d.objectStoreNames.contains('pics')) d.createObjectStore('pics'); }; q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error || new Error('blocked')); });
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
  progress(0.02, 'Laying the tiles'); await ask(!!upright, (f) => progress(0.02 + 0.6 * f, 'Laying the tiles'));
  progress(0.62, 'Cooking the chili'); const sprites = await bake('things', scene, cache, (f) => progress(0.62 + 0.3 * f, 'Cooking the chili')), sheets = new Map();
  return { sprites, frames, room: (up) => ask(!!up), ms: Math.round(performance.now() - T0),
    /** a friend walking, sixteen ways, and the rest of what he does here */
    friend(figures, id, say) {
      let p = sheets.get(id); if (p) return p; const key = SHEET_KEY + id;
      p = (async () => { const old = cache ? await kept('friend-' + id, key) : null; if (old && old.more) return { im: old.im, frames: old.more }; const s = await bakeSheet(figures, id, { progress: say }); if (cache) keep('friend-' + id, key, s.im, s.frames); return s; })(); sheets.set(id, p); p.catch(() => sheets.delete(id)); return p;
    },
  };
}
