// Skid Marks: every picture in the game (CONTRACT.md, section 8). Sculpted, ray-marched once, kept in the browser's cupboard after that.
//
//   const art = await bakeArt({ progress(fraction, label) })  ->  { atlas: { albedo, relief }, frames, icons, floor(room) }
// frames[name]: { x, y, w, h, ax, ay (atlas px), s (floor units to one atlas px) }. The anchor of what stands on the floor (e.*, b.*, prop.*) is the middle of its FOOT: as everything
// is seen from above, the near edge of the foot is drawn a little below it. Of everything else it is the middle. All face right.
// White and pale things (see catalog.SPRITES) are to be tinted.
// relief: rgb = normal * 0.5 + 0.5 (x right, y down, z toward us, in the sprite's own frame); its LENGTH says how shiny the spot is: 1 matt, 0.85 satin,
// 0.7 glazed (normalise it before use). a = height: 0.5 the plane it stands on, 0..1 = 25 units behind .. in front, eased. The floors' relief is the same, but its height is 0.9 +- h / 50, straight (a canvas loses colour where alpha is low).
import { SPRITES, ICONS, ENEMIES, BOSSES, ROOMS, ROOM_IDS, ARENA } from '../core/catalog.js';
import { solid, sum, createDarkroom } from './clay.js';
import { cleanerOf, YAW, BOSS_YAW } from './cleaners.js';
import { thingOf, iconOf } from './things.js';
import { placeOf } from './walls.js';

const WIDE = 2560, GAP = 8;
/** how far above us the camera stands, degrees; js/figure/figure.js has the same for the friends */
const PITCH = 22;
// three sheets, by how sharp they need to be (the camera comes as near as 1.3 px a unit, more on a big screen). px: atlas px to a unit; ss: samples to a px each way
const SHEETS = [{ px: 1.05, ss: 2 }, { px: 1.6, ss: 2 }, { px: 2.6, ss: 2 }];
const sheetOf = (n) => (/^(zone|ring$|shadow$|jet$)/.test(n) ? 0 : /^(b|prop)\./.test(n) ? 1 : 2);
/** made by arithmetic, not from clay: their edges fade away */
const PAINTED = new Set(['shadow', 'jet', 'zone.bleach', 'zone.suds']);

/** how far a sprite reaches from its anchor: [left, up, right, down], units. By the longest name that fits; cleaners, bosses and furniture from their sizes in the catalog */
const REACH = {
  'shot.drop': [15, 10, 15, 10], 'shot.log': [29, 17, 29, 17], 'shot.cube': [24, 24, 24, 24], 'shot.corn': [11, 12, 11, 12], 'shot.fly': [19, 21, 18, 15], 'shot.pat': [31, 21, 31, 19], 'shot.curly': [24, 24, 25, 24], 'shot.blob': [19, 21, 19, 19], 'shot.bubble': [18, 18, 18, 18], 'shot.glob': [23, 20, 21, 20], 'shot.dust': [20, 25, 20, 19], 'shot.sock': [29, 21, 25, 21],
  jet: [32, 32, 32, 32], 'zone.bleach': [114, 114, 114, 114], 'zone.suds': [84, 84, 84, 84], 'zone.mark': [63, 63, 63, 63], ring: [103, 103, 103, 103],
  'drop.corn1': [13, 14, 13, 14], 'drop.corn5': [20, 20, 20, 20], 'drop.corn25': [27, 27, 27, 27], 'drop.donut': [25, 25, 25, 25], 'drop.magnet': [28, 29, 28, 27], 'drop.beancan': [22, 27, 22, 27], 'drop.lunchbox': [30, 33, 32, 26],
  'mark.ring': [49, 26, 49, 26], 'mark.arrow': [24, 20, 24, 20], shadow: [80, 30, 80, 30], splat: [54, 54, 54, 54], drop: [10, 14, 10, 12], puff: [36, 32, 36, 32], bubble: [21, 21, 21, 21], 'spark.0': [22, 22, 22, 22], 'spark.1': [32, 32, 32, 32], star: [24, 24, 24, 24],
  heart: [24, 22, 24, 22], sweat: [24, 24, 24, 24], stink: [26, 27, 26, 27], tear: [16, 23, 16, 21], zzz: [26, 28, 30, 24],
};
const SIZE = Object.fromEntries(ROOM_IDS.flatMap((r) => ROOMS[r].props.map((p) => [p.s, p.size])));
/** the size the catalog gives a thing that stands, or null */
export const sizeOf = (name) => { const [a, b] = name.split('.'); return a === 'e' ? ENEMIES[b].size : a === 'b' ? BOSSES[b].size : SIZE[name] || null; };
function reach(name) { const s = sizeOf(name); if (s) { const [w, h] = s, big = name[0] === 'b', m = big ? 46 : 24; return [w / 2 + m, h + (big ? 50 : name[0] === 'e' ? 22 : 18), w / 2 + m, big ? 58 : 26]; } for (let n = name; n; n = n.slice(0, Math.max(0, n.lastIndexOf('.')))) if (REACH[n]) return REACH[n]; return [40, 40, 40, 40]; }
/** as it is modelled some come out a little larger or smaller than the catalog says: this puts that right (measured: dev/art-view.html, "sizes") */
const FIT = { 'e.soap': 1.12, 'e.sponge': 1.05, 'e.spray': 1.12, 'e.mop': 0.93, 'e.freshener': 1.06, 'e.bleach': 1.06, 'b.sponge': 1.08, 'b.washer': 1.05, 'b.vacuum': 0.98, 'prop.plant': 0.86, 'prop.stove': 0.92, 'prop.washer': 0.93, 'prop.basket': 0.94, 'prop.bucket': 1.05, 'prop.sign': 1.08 };
const PROP_YAW = { 'prop.toilet': 24, 'prop.tub': 10, 'prop.sink': 20, 'prop.fridge': 18, 'prop.stove': 16, 'prop.washer': 16, 'prop.table': 8, 'prop.rack': 10, 'prop.board': 10, 'prop.plinth': 14, 'prop.sign': 16, 'prop.bin': 14, 'prop.stool': 14, 'prop.basket': 10, 'prop.bucket': 12, 'prop.post': 8 };
/** what a thing is made of, and how it is turned to the camera */
function sculpture(name) {
  const [a, b] = name.split('.'), stands = a === 'e' || a === 'b' || a === 'prop', build = stands && a !== 'prop' ? cleanerOf(name) : thingOf(name); if (!build) return null;
  if (stands) return { build, look: { rot: [PITCH, 0, 0], yaw: a === 'e' ? YAW[b] : a === 'b' ? BOSS_YAW[b] : PROP_YAW[name] || 0, cell: a === 'b' ? 46 : 28, lump: a === 'b' ? 1.1 : a === 'e' ? 0.5 : 0.7, dent: a === 'e' ? 0.7 : 0.9, s: FIT[a === 'prop' ? name : a + '.' + b] || 1 } };
  return { build, look: { cell: 22, lump: a === 'puff' ? 1.4 : 0.5, rot: /^drop\.(corn|donut|bean|mag)/.test(name) ? [8, 0, 0] : undefined } };
}

/** where everything goes */
function plan() {
  const frames = {}, pages = SHEETS.map((s) => ({ ...s, w: WIDE, h: 0, names: [], objs: [], y: 0 })); let top = 0;
  for (const n of SPRITES) pages[sheetOf(n)].names.push(n);
  pages.forEach((pg) => {
    const q = pg.names.map((n) => { const [l, u, r, d] = reach(n); return { n, l: Math.ceil(l * pg.px), u: Math.ceil(u * pg.px), w: Math.ceil(l * pg.px) + Math.ceil(r * pg.px), h: Math.ceil(u * pg.px) + Math.ceil(d * pg.px) }; }).sort((a, b) => b.h - a.h || b.w - a.w);
    const rows = []; let y = GAP;                      // tallest first, on shelves; a short thing may go on top of another short thing in a tall row
    for (const it of q) {
      let put = null; for (const s of rows) { for (const c of s.cols) if (c.w >= it.w && c.y + it.h <= s.y + s.h) { put = [c.x, c.y]; c.y += it.h + GAP; break; } if (put) break; if (s.x + it.w + GAP <= WIDE) { put = [s.x, s.y]; s.cols.push({ x: s.x, w: it.w, y: s.y + it.h + GAP }); s.x += it.w + GAP; break; } }
      if (!put) { const s = { y, h: it.h, x: GAP + it.w + GAP, cols: [{ x: GAP, w: it.w, y: y + it.h + GAP }] }; rows.push(s); put = [GAP, y]; y += it.h + GAP; }
      frames[it.n] = { x: put[0], y: put[1], w: it.w, h: it.h, ax: it.l, ay: it.u, s: 1 / pg.px };
    }
    pg.h = Math.ceil(y / 8) * 8; pg.y = top; top += pg.h;
    for (const n of pg.names) { const f = frames[n], m = sculpture(n); if (!PAINTED.has(n)) {
      if (!m) console.warn('[art] nothing sculpted for', n); const o = { seed: 1.3 + (hash(n) % 97) * 0.37, ...(m ? m.look : {}), clip: [f.x / pg.px, f.y / pg.px, (f.x + f.w) / pg.px, (f.y + f.h) / pg.px] };
      pg.objs.push(solid(m ? m.build : (k) => k.ball([0, 0, 0], 16, [240, 34, 122], { mat: 3 }), [(f.x + f.ax) / pg.px, (f.y + f.ay) / pg.px, 0], o)); }
      f.y += pg.y; }
  });
  return { frames, pages, h: top };
}
const hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** a painted sprite: fn(x, y) in units from the anchor -> [r, g, b, a (0..1), height, gloss (0..1), how hard it bulges]; the normal comes from the height */
function paint(f, pics, fn) {
  const [al, re] = pics, W = al.width; for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
    const u = (x + 0.5 - f.ax) * f.s, v = (y + 0.5 - f.ay) * f.s, p = fn(u, v), i = ((f.y + y) * W + f.x + x) * 4, nx = fn(u - 1, v)[4] - fn(u + 1, v)[4], ny = fn(u, v - 1)[4] - fn(u, v + 1)[4], l = (1 - 0.3 * p[5]) / Math.hypot(nx, ny, 2);
    al.data.set([p[0], p[1], p[2], Math.round(p[3] * 255)], i); re.data.set([127.5 + 127.5 * nx * l, 127.5 + 127.5 * ny * l, 127.5 + 255 * l, Math.round((0.5 + p[4] / 50) * 255)], i); }
}
const rnd = (i, j, n) => { const s = Math.sin(i * 127.1 + j * 311.7 + n * 74.7) * 43758.5453; return s - Math.floor(s); };
/** the bubbles of a layer of foam over (x, y): how high the highest stands there (0: none), and how near its rim that is (0 middle .. 1 rim) */
function bubbles(x, y, s, n, R) {
  const I = Math.floor(x / s), J = Math.floor(y / s); let h = 0, rim = 1; for (let i = I - 1; i <= I + 1; i++) for (let j = J - 1; j <= J + 1; j++) {
    const cx = (i + 0.5 + 0.7 * (rnd(i, j, n) - 0.5)) * s, cy = (j + 0.5 + 0.7 * (rnd(i, j, n + 1) - 0.5)) * s, far = Math.hypot(cx, cy) / R; if (far + 0.34 * rnd(i, j, n + 2) > 1.08) continue;
    const r = s * (0.44 + 0.30 * rnd(i, j, n + 3)) * (1 - 0.3 * far * far), d = Math.hypot(x - cx, y - cy) / r; if (d < 1) { const z = r * Math.sqrt(1 - d * d); if (z > h) { h = z; rim = d; } } }
  return [h, rim];
}
const PAINT = {
  shadow: (x, y) => { const r = Math.hypot(x / 78, y / 28); return [22, 10, 20, r >= 1 ? 0 : (1 - r * r) ** 1.6 * 0.62, 0, 0]; },
  // one breath of a jet: lumpy in the middle, nothing at the edge
  jet: (x, y) => { const r = Math.hypot(x, y) / 30, a = Math.atan2(y, x), e = r * (1 + 0.07 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7)); return [255, 255, 255, 1 - step(0.42, 1, e), e < 1 ? 9 * Math.sqrt(1 - e * e) + 1.1 * Math.sin(x * 0.42 + 1) * Math.sin(y * 0.38) * (1 - e) : 0, 0.8]; },
  // foam lying on the floor, low and wide: a thin froth with small bubbles in it and smaller ones between, fewer and clearer toward the edge
  'zone.suds': (x, y) => { const a = Math.atan2(y, x), R = 75 + 3 * Math.sin(a * 3 + 1) + 2.5 * Math.sin(a * 7), q = Math.hypot(x, y) / R, A = bubbles(x, y, 12, 1, R), B = bubbles(x, y, 6.5, 7, R), big = A[0] > B[0] * 0.9, h = Math.max(A[0], B[0] * 0.9), r = big ? A[1] : B[1], mist = 0.74 * (1 - step(0.3, 1, q)), film = h > 0 ? (0.5 + 0.4 * r ** 4) * (1 - 0.62 * step(0.55, 1.05, q)) : 0, w = 0.5 + 0.5 * Math.sin(x * 0.21 + y * 0.13);
    return [238 + 14 * r - 6 * w, 248 + 6 * r, 254, 1 - (1 - mist) * (1 - film), 0.42 * h + 2.4 * Math.max(0, 1 - q * q), 0.9]; },
  // a puddle: a rounded lip, see-through toward the edge, and a paler, frothy rim
  'zone.bleach': (x, y) => { const a = Math.atan2(y, x), R = 104 + 4 * Math.sin(a * 3 + 0.6) + 4 * Math.sin(a * 5 + 2) + 2.6 * Math.sin(a * 8), d = R - Math.hypot(x, y), t = step(0, 10, d), froth = step(-1, 3, d) * (1 - step(5, 15, d)), sw = 0.5 + 0.5 * Math.sin(x * 0.05 + 2.2 * Math.sin(y * 0.041 + 1)) * Math.sin(y * 0.06 + 1.7 * Math.sin(x * 0.037));
    return [168 + 74 * froth + 30 * sw, 210 + 40 * froth + 18 * sw, 246 + 9 * froth, step(-1, 2, d) * (0.42 + 0.28 * step(0, 46, d) + 0.24 * froth), 3.4 * Math.sqrt(t) + 0.8 * sw * t, 1]; },
};

/* the panels' pictures, 96 px, lit */
const ICON = 96, ICELL = 72, ICOLS = 6;
function iconPlan() {
  const rows = Math.ceil(ICONS.length / ICOLS), objs = ICONS.map((n, i) => { const x = i % ICOLS * ICELL, y = Math.floor(i / ICOLS) * ICELL; return solid(iconOf(n) || ((k) => k.ball([0, 0, 0], 16, [240, 34, 122])), [x + ICELL / 2, y + ICELL / 2, 0], { cell: 24, lump: 0.5, seed: 2.3 + i * 1.9, rot: /^f\./.test(n) ? [12, 0, 0] : undefined, clip: [x + 1, y + 1, x + ICELL - 1, y + ICELL - 1] }); });
  return { scene: { w: ICOLS * ICELL, h: rows * ICELL, px: ICON / ICELL, ss: 3, objs, key: [2.15, 1.95, 1.7], sky: [0.50, 0.50, 0.56], ground: [0.40, 0.32, 0.30], ao: 11 } };
}
function cutIcons(im) { const all = canvasOf(im), out = {}; ICONS.forEach((n, i) => { const c = document.createElement('canvas'); c.width = c.height = ICON; c.getContext('2d').drawImage(all, -(i % ICOLS) * ICON, -Math.floor(i / ICOLS) * ICON); out[n] = c; }); return out; }
const canvasOf = (im) => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').putImageData(im, 0, 0); return c; };

/* ------------------------------------------------------------------ the cupboard (IndexedDB). No storage, a private window, a slow disk: it simply bakes. */
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('storage is slow')), ms))]);
const cupboard = () => new Promise((ok, no) => { const q = indexedDB.open('poohorde-art', 2); q.onupgradeneeded = () => { const d = q.result; if (d.objectStoreNames.contains('pics')) d.deleteObjectStore('pics'); d.createObjectStore('pics'); }; q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error || new Error('blocked')); });
let stuck = false;
async function kept(name, key) {
  if (stuck) return null;
  try { stuck = true; const db = await soon(cupboard(), 1500); stuck = false;
    try { const r = await soon(new Promise((ok, no) => { const q = db.transaction('pics').objectStore('pics').get(name); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }), 4000); return r && r.key === key ? r.pics.map(([w, h, d]) => new ImageData(new Uint8ClampedArray(d), w, h)) : null; } finally { db.close(); }
  } catch { return null; }
}
async function keep(name, key, pics) {
  if (stuck) return; try { const db = await soon(cupboard(), 1500), t = db.transaction('pics', 'readwrite'); t.oncomplete = t.onerror = t.onabort = () => db.close(); t.objectStore('pics').put({ key, pics: pics.map((p) => [p.width, p.height, p.data.buffer]) }, name); } catch { /* it will bake again next time */ }
}

/* one darkroom at a time, put away when nobody has needed it for a while */
let room = null, users = 0, timer = 0;
async function withRoom(fn) {
  clearTimeout(timer); users++; if (!room) room = createDarkroom(); const mine = room;
  try { const r = await mine; if (r.lost) throw new Error('the darkroom is gone'); return await (r.busy = (r.busy || Promise.resolve()).catch(() => {}).then(() => fn(r))); } catch (e) { if (room === mine) { room = null; mine.then((r) => r.close(), () => {}); } throw e; }
  finally { users--; timer = setTimeout(() => { if (!users && room) { const r = room; room = null; r.then((q) => q.close(), () => {}); } }, 1500); }
}

/** see the contract. opts: { progress(fraction, label), cache = true, log: [] (timings, for the test page) } */
export async function bakeArt(opts = {}) {
  const T0 = performance.now(), cache = opts.cache !== false, tell = (f, l) => { try { opts.progress && opts.progress(Math.min(1, f), l); } catch { /* not my problem */ } }, log = (s) => opts.log && opts.log.push(s + ' ' + Math.round(performance.now() - T0));
  tell(0.01, 'Rolling out the clay');
  const { frames, pages, h } = plan(), ip = iconPlan(), key = sum([...pages.flatMap((p) => p.objs), ...ip.scene.objs], pages.map((p) => [p.w, p.h, p.px, p.ss]), ip.scene.key, String(paint), String(bubbles), String(rnd), ...Object.values(PAINT).map(String)); log('modelled');
  let pics = cache ? await kept('atlas', key) : null;
  if (pics) log('from the cupboard');
  else {
    const area = pages.map((p) => p.w * p.h * p.ss ** 2), all = area.reduce((a, b) => a + b, 0), say = ['Mopping up', 'Waking the bosses', 'Drawing cross little faces']; let at = 0.1;
    const sheets = [], icons = await withRoom(async (r) => { log('shaders'); for (let i = 0; i < pages.length; i++) { const part = 0.8 * area[i] / all; tell(at, say[i]); sheets.push(await r.sheet(pages[i], (f) => tell(at + part * f, say[i]))); at += part; log('sheet ' + i); }
      const im = await r.picture(ip.scene, (f) => tell(0.9 + 0.09 * f, 'Cooking lunch')); log('icons'); if (opts.log) opts.log.push(...r.log.map((l) => '  ' + l)); return im; });
    const paste = (k) => { const im = new ImageData(WIDE, h); pages.forEach((p, i) => im.data.set(sheets[i][k].data, p.y * WIDE * 4)); return im; };
    pics = [paste('albedo'), paste('relief'), icons]; for (const n of PAINTED) if (frames[n]) paint(frames[n], pics, PAINT[n]); if (cache) keep('atlas', key, pics);
  }
  const shelf = {};
  tell(1, 'Done'); log('done');
  return {
    atlas: { albedo: pics[0], relief: pics[1] }, frames, icons: cutIcons(pics[2]),
    /** One of the four rooms, as the contract has it (and `ms`, `from`: how long it took and whether it was baked). wall.units: how wide the wall's picture is, on the floor. */
    floor: (room) => { const id = ROOMS[room] ? room : 'bathroom'; return shelf[id] || (shelf[id] = (async () => {
      const t0 = performance.now(), P = placeOf(id), W = P.wall, k = sum(W.objs, { ...W, objs: 0, wall: { ...W.wall, far: 0 } }, P.floor); let ims = cache ? await kept('floor.' + id, k) : null, from = 'cupboard';
      if (!ims) { from = 'baked'; ims = await withRoom(async (r) => { const f = await r.floor(P.floor); return [f.albedo, f.relief, await r.picture(W)]; }); if (cache) keep('floor.' + id, k, ims); }
      const d = ims[0].data, c = [0, 0, 0]; let n = 0; for (let i = 0; i < d.length; i += 4 * 37) { n++; for (let j = 0; j < 3; j++) c[j] += (d[i + j] / 255) ** 2.2; }
      return { albedo: canvasOf(ims[0]), relief: canvasOf(ims[1]), units: P.floor.units, wall: { canvas: canvasOf(ims[2]), h: ARENA.wall, units: W.w }, surround: P.surround, clean: c.map((v) => Math.round((v / n) ** (1 / 2.2) * 255)), ms: Math.round(performance.now() - t0), from };
    })().catch((e) => { delete shelf[id]; throw e; })); },
  };
}
