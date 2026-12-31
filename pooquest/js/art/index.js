// Poop Quest: every picture in the game (CONTRACT.md, section 5). Sculpted, ray-marched once, kept in the browser's cupboard after that.
//
//   const art = await bakeArt({ progress(fraction, label) })  ->  { atlas: { albedo, relief }, frames, icons, floor(area's floor) }
// frames[name]: { x, y, w, h, ax, ay (atlas px), s (floor units to one atlas px) }. The anchor of what stands (a.*, prop.*) is the middle of its FOOT, or of its front edge if it blocks with a box (things.js): as everything
// is seen from above, the near edge of the foot is drawn a little below it. Of everything else it is the middle. All face right.
// White and pale things (see catalog.SPRITES) are to be tinted.
// relief: rgb = normal * 0.5 + 0.5 (x right, y down, z toward us, in the sprite's own frame); its LENGTH says how shiny the spot is: 1 matt, 0.85 satin,
// 0.7 glazed (normalise it before use). a = height: 0.5 the plane it stands on, 0..1 = 25 units behind .. in front, eased. The floors' relief is the same, but its height is 0.9 +- h / 50, straight (a canvas loses colour where alpha is low).
import { SPRITES, ICONS, SIZES, AREAS, AREA_IDS, ARENA } from '../core/catalog.js';
import { solid, sum, createDarkroom } from './clay.js';
import { beastOf, YAW } from './beasts.js';
import { thingOf, iconOf } from './things.js';
import { placeOf } from './walls.js';

const WIDE = 4096, GAP = 8, FLOORS = [...new Set(AREA_IDS.map((a) => AREAS[a].floor))];
/** how far above us the camera stands, degrees; js/figure/figure.js has the same for the friends */
const PITCH = 22;
// three sheets, by how sharp they need to be (the camera comes as near as 1.3 px a unit, more on a big screen). px: atlas px to a unit; ss: samples to a px each way
const SHEETS = [{ px: 1.05, ss: 2 }, { px: 1.6, ss: 2 }, { px: 2.6, ss: 2 }];
const sheetOf = (n) => (/^(zone\.mark|ring$|shadow$|patch\.|prop\.pit|prop\.(moontree|witch|cauldron|mooncheese)|a\.raptor|a\.bronto)/.test(n) ? 0 : /^(prop\.|crop\.|a\.(cow|wombat|squirrel|goat|rabbit|raptor)|zone\.pat|mat$)/.test(n) ? 1 : 2);
/** made by arithmetic, not from clay: their edges fade away */
const PAINTED = new Set(['prop.pit', 'shadow', 'water', 'island', 'patch.dirt', 'patch.grass']);

/** how far a sprite reaches from its anchor: [left, up, right, down], units. By the longest name that fits; what stands, from its size in the catalog */
const REACH = {
  'shot.drop': [15, 10, 15, 10], 'shot.pat': [31, 21, 31, 19], 'shot.blob': [19, 21, 19, 19], 'shot.cube': [25, 25, 25, 25], 'zone.mark': [63, 63, 63, 63], 'zone.pat': [116, 114, 116, 116], ring: [103, 103, 103, 103], mat: [102, 36, 102, 36],
  'prop.bed': [84, 54, 84, 54], 'prop.pit': [122, 72, 122, 72], patch: [202, 122, 202, 122], 'drop.apple': [19, 23, 19, 19],
  water: [202, 122, 202, 122], island: [202, 122, 202, 122], 'drop.corn1': [13, 14, 13, 14], 'drop.corn5': [20, 20, 20, 20], 'drop.egg': [15, 18, 15, 18], 'drop.milk': [14, 24, 14, 24], 'drop.tuft': [25, 23, 25, 23], feather: [25, 13, 25, 13],
  'mark.arrow': [24, 20, 24, 20], shadow: [80, 30, 80, 30], splat: [54, 54, 54, 54], drop: [10, 14, 10, 12], puff: [36, 32, 36, 32], 'spark.0': [22, 22, 22, 22], 'spark.1': [32, 32, 32, 32], star: [24, 24, 24, 24],
  heart: [24, 22, 24, 22], sweat: [24, 24, 24, 24], stink: [26, 27, 26, 27], tear: [16, 23, 16, 21], zzz: [26, 28, 30, 24],
};
/** the size the catalog gives a thing that stands, or null */
export const sizeOf = (name) => SIZES[name] || null;
function reach(name) { const s = sizeOf(name); if (s) { const [w, h] = s, a = name[0] === 'a'; return a ? [w * 0.6 + 6, h * 1.1 + 10, w * 0.6 + 6, h * 0.2 + 8] : [w / 2 + 20, h + 18, w / 2 + 20, Math.min(46, 14 + h * 0.14)]; } for (let n = name; n; n = n.slice(0, Math.max(0, n.lastIndexOf('.')))) if (REACH[n]) return REACH[n]; return [40, 40, 40, 40]; }
/** as it is modelled some come out a little larger or smaller than the catalog says: this puts that right (measured: dev/art-view.html, "sizes") */
const FIT = { 'a.cow': 1.03, 'a.goose': 1.06, 'a.goose.b': 0.94, 'a.goose.z': 1.06, 'prop.house': 0.96, 'prop.nest': 1.14, 'prop.nest.egg': 1.14 };
const PROP_YAW = { 'prop.table': 8, 'prop.sewing': 10, 'prop.hay': 26, 'prop.rock': 10, 'prop.sign': 8 };
/** what a thing is made of, and how it is turned to the camera */
function sculpture(name) {
  const a = name.split('.')[0], beast = a === 'a', stands = beast || a === 'crop' || (a === 'prop' && name !== 'prop.bed'), build = beast ? beastOf(name) : thingOf(name); if (!build) return null;
  if (stands) return { build, look: { rot: [PITCH, 0, 0], yaw: (beast ? YAW[name.slice(2)] : PROP_YAW[name]) || 0, cell: beast && !/cow/.test(name) ? 22 : 30, lump: beast ? (/cow/.test(name) ? 0.9 : 0.5) : 0.7, dent: beast ? 0.7 : 0.9, s: FIT[name] || 1 } };
  return { build, look: { cell: 22, lump: a === 'puff' ? 1.4 : 0.5, rot: /^drop\.(corn|egg|milk|apple)/.test(name) ? [8, 0, 0] : undefined } };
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
      if (!m) console.warn('[art] nothing sculpted for', n); const o = { seed: 1.3 + (hash(n.replace('.fruit', '')) % 97) * 0.37, ...(m ? m.look : {}), clip: [f.x / pg.px, f.y / pg.px, (f.x + f.w) / pg.px, (f.y + f.h) / pg.px] };
      pg.objs.push(solid(m ? m.build : (k) => k.ball([0, 0, 0], 16, [240, 34, 122], { mat: 3 }), [(f.x + f.ax) / pg.px, (f.y + f.ay) / pg.px, 0], o)); }
      f.y += pg.y; }
  });
  return { frames, pages, h: top };
}
const hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** a painted sprite: fn(x, y) in units from the anchor -> [r, g, b, a (0..1), height, gloss (0..1), how hard it bulges]; the normal comes from the height */
function paint(f, pics, fn) {
  const [al, re] = pics, W = al.width, H = new Float32Array(f.w * f.h), all = []; for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const p = fn((x + 0.5 - f.ax) * f.s, (y + 0.5 - f.ay) * f.s); H[all.length] = p[4]; all.push(p); }
  const n = Math.max(1, Math.round(1 / f.s)), far = 2 * n * f.s, at = (x, y) => H[Math.max(0, Math.min(f.h - 1, y)) * f.w + Math.max(0, Math.min(f.w - 1, x))];
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const p = all[y * f.w + x], i = ((f.y + y) * W + f.x + x) * 4, nx = at(x - n, y) - at(x + n, y), ny = at(x, y - n) - at(x, y + n), l = (1 - 0.3 * p[5]) / Math.hypot(nx, ny, far);
    al.data.set([p[0], p[1], p[2], Math.round(p[3] * 255)], i); re.data.set([127.5 + 127.5 * nx * l, 127.5 + 127.5 * ny * l, 127.5 + 127.5 * far * l, Math.round((0.5 + p[4] / 50) * 255)], i); }
}
const rnd = (i, j, n) => { const s = Math.sin(i * 127.1 + j * 311.7 + n * 74.7) * 43758.5453; return s - Math.floor(s); };
/** smooth noise, 0..1 */
const vn = (x, y, n) => { const i = Math.floor(x), j = Math.floor(y), u = step(0, 1, x - i), v = step(0, 1, y - j), a = rnd(i, j, n), b = rnd(i + 1, j, n), c = rnd(i, j + 1, n), d = rnd(i + 1, j + 1, n); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const PAINT = {
  shadow: (x, y) => { const r = Math.hypot(x / 78, y / 28); return [22, 10, 20, r >= 1 ? 0 : (1 - r * r) ** 1.6 * 0.62, 0, 0]; },
  // both of these are drawn several times this size: everything in them is small
  water: (x, y) => { const e = Math.hypot(x / 200, y / 120), d = (1 - e) * 120 + 2.2 * (vn(x * 0.09, y * 0.09, 5) - 0.5), deep = step(2, 34, d), w = x * 0.05 + 3 * vn(x * 0.03, y * 0.05, 1), r = Math.sin(y * 0.62 + 2.4 * Math.sin(w) + 5 * vn(x * 0.045, y * 0.1, 2)), li = step(0.72, 0.98, r) * step(0.45, 0.7, vn(x * 0.06, y * 0.12, 3)), mud = 1 - step(1, 4.2, d), foam = step(3.6, 5, d) * (1 - step(5.4, 7, d));
    const c = [[126, 192, 196], [74, 152, 168]].reduce((a, b) => a.map((v, i) => v + (b[i] - v) * deep)).map((v, i) => v + ([206, 236, 232][i] - v) * Math.min(1, li * 0.6 + foam * 0.42)).map((v, i) => v + ([146, 122, 90][i] - v) * mud); return [...c, step(0, 1.1, d), 0.32 * r * step(3, 9, d) - 1.6 * step(1, 5, d), mud > 0.5 ? 0.3 : 0.95]; },
  island: (x, y) => { const e = Math.hypot(x / 200, y / 120), d = (1 - e) * 120 + 9 * (vn(x * 0.05, y * 0.05, 7) - 0.5) - 3, g = step(9, 14, d + 5 * (vn(x * 0.16, y * 0.16, 8) - 0.5)), n = vn(x * 0.07, y * 0.07, 9), m = vn(x * 0.3, y * 0.12, 4), c = [[166, 138, 102], [186 - 14 * n - 12 * m, 204 - 12 * n - 9 * m, 146 - 16 * n - 12 * m]]; return [...c[0].map((v, i) => v + (c[1][i] - v) * g), step(0, 1.6, d), 5 * step(0, 9, d) + 2.5 * g + 1.2 * m * g + 1.4 * vn(x * 0.12, y * 0.12, 6), 0.25 * (1 - g)]; },
  // a hole in the Moon: a pale ragged rim, and black
  'prop.pit': (x, y) => { const e = Math.hypot(x / 118, y / 68) + 0.05 * (vn(x * 0.06, y * 0.06, 31) - 0.5), a = step(1, 0.95, e), d = step(0.86, 0.74, e), n = vn(x * 0.1, y * 0.1, 32), low = step(-60, 60, y); return [...[196 - 26 * n, 192 - 26 * n, 206 - 26 * n].map((v, i) => v + ([20 + 26 * low, 16 + 22 * low, 30 + 30 * low][i] - v) * d), a, 5 * step(1, 0.88, e) * (1 - d) - 8 * d, 0]; },
  // laid over the yard's ground: a soft ragged edge, pale enough that mess shows on them
  'patch.dirt': (x, y) => { const d = ragged(x, y, 11), n = vn(x * 0.06, y * 0.06, 12), m = vn(x * 0.25, y * 0.25, 13); return [204 - 12 * n - 8 * m, 172 - 12 * n - 8 * m, 130 - 12 * n - 8 * m, 0.95 * step(0, 20, d), 1.2 * m, 0]; },
  'patch.grass': (x, y) => { const d = ragged(x, y, 14), n = vn(x * 0.06, y * 0.06, 15), m = vn(x * 0.4, y * 0.14, 16), i = Math.floor(x / 30), j = Math.floor(y / 30), fx = x - (i + 0.3 + 0.4 * rnd(i, j, 17)) * 30, fy = y - (j + 0.3 + 0.4 * rnd(i, j, 18)) * 30, r = Math.hypot(fx, fy), f = d > 20 && rnd(i, j, 19) > 0.78 ? step(4.8, 3.6, r) : 0;
    const c = r < 1.7 ? [240, 190, 80] : rnd(i, j, 20) > 0.5 ? [250, 246, 236] : [244, 176, 200]; return [...[176 - 14 * n - 12 * m, 202 - 10 * n - 10 * m, 128 - 14 * n - 12 * m].map((v, q) => v + (c[q] - v) * f), 0.95 * step(0, 16, d), 1.4 * m + 1.2 * f, 0]; },
};
/** how far inside a patch, units, with a wandering edge */
const ragged = (x, y, n) => (1 - Math.hypot(x / 200, y / 120)) * 120 + 26 * (vn(x * 0.045, y * 0.045, n) - 0.5) - 10;

/* the panels' pictures, 96 px, lit */
const ICON = 96, ICELL = 72, ICOLS = 6;
function iconPlan() {
  const rows = Math.ceil(ICONS.length / ICOLS), objs = ICONS.map((n, i) => { const x = i % ICOLS * ICELL, y = Math.floor(i / ICOLS) * ICELL; return solid(iconOf(n) || ((k) => k.ball([0, 0, 0], 16, [240, 34, 122])), [x + ICELL / 2, y + ICELL / 2, 0], { cell: 24, lump: 0.5, seed: 2.3 + i * 1.9, rot: /^(f\.|(u\.)?(oven|pantry)$|bus$)/.test(n) ? [14, 0, 0] : undefined, clip: [x + 1, y + 1, x + ICELL - 1, y + ICELL - 1] }); });
  return { scene: { w: ICOLS * ICELL, h: rows * ICELL, px: ICON / ICELL, ss: 3, objs, key: [2.15, 1.95, 1.7], sky: [0.50, 0.50, 0.56], ground: [0.40, 0.32, 0.30], ao: 11 } };
}
function cutIcons(im) { const all = canvasOf(im), out = {}; ICONS.forEach((n, i) => { const c = document.createElement('canvas'); c.width = c.height = ICON; c.getContext('2d').drawImage(all, -(i % ICOLS) * ICON, -Math.floor(i / ICOLS) * ICON); out[n] = c; }); return out; }
const canvasOf = (im) => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').putImageData(im, 0, 0); return c; };

/* ------------------------------------------------------------------ the cupboard (IndexedDB). No storage, a private window, a slow disk: it simply bakes. */
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('storage is slow')), ms))]);
const cupboard = () => new Promise((ok, no) => { const q = indexedDB.open('pooquest-art', 1); q.onupgradeneeded = () => { const d = q.result; if (d.objectStoreNames.contains('pics')) d.deleteObjectStore('pics'); d.createObjectStore('pics'); }; q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error || new Error('blocked')); });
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
  clearTimeout(timer); users++; if (!room) room = createDarkroom(undefined, { floors: [...new Set(FLOORS.map((id) => placeOf(id).floor.kind))] }); const mine = room;
  try { const r = await mine; if (r.lost) throw new Error('the darkroom is gone'); return await (r.busy = (r.busy || Promise.resolve()).catch(() => {}).then(() => fn(r))); } catch (e) { if (room === mine) { room = null; mine.then((r) => r.close(), () => {}); } throw e; }
  finally { users--; timer = setTimeout(() => { if (!users && room) { const r = room; room = null; r.then((q) => q.close(), () => {}); } }, 1500); }
}

/** see the contract. opts: { progress(fraction, label), cache = true, log: [] (timings, for the test page) } */
export async function bakeArt(opts = {}) {
  const T0 = performance.now(), cache = opts.cache !== false, tell = (f, l) => { try { opts.progress && opts.progress(Math.min(1, f), l); } catch { /* not my problem */ } }, log = (s) => opts.log && opts.log.push(s + ' ' + Math.round(performance.now() - T0));
  tell(0.01, 'Rolling out the clay');
  const { frames, pages, h } = plan(), ip = iconPlan(), key = sum([...pages.flatMap((p) => p.objs), ...ip.scene.objs], pages.map((p) => [p.w, p.h, p.px, p.ss]), ip.scene.key, String(paint), String(vn), String(step), String(rnd), String(ragged), ...Object.values(PAINT).map(String)); log('modelled');
  let pics = cache ? await kept('atlas', key) : null;
  if (pics) log('from the cupboard');
  else {
    const area = pages.map((p) => p.w * p.h * p.ss ** 2), all = area.reduce((a, b) => a + b, 0), say = ['Laying out the yard', 'Waking the cows', 'Plucking the geese']; let at = 0.1;
    const sheets = [], icons = await withRoom(async (r) => { log('shaders'); for (let i = 0; i < pages.length; i++) { const part = 0.8 * area[i] / all; tell(at, say[i]); sheets.push(await r.sheet(pages[i], (f) => tell(at + part * f, say[i]))); at += part; log('sheet ' + i); }
      const im = await r.picture(ip.scene, (f) => tell(0.9 + 0.09 * f, 'Baking buns')); log('icons'); if (opts.log) opts.log.push(...r.log.map((l) => '  ' + l)); return im; });
    const paste = (k) => { const im = new ImageData(WIDE, h); pages.forEach((p, i) => im.data.set(sheets[i][k].data, p.y * WIDE * 4)); return im; };
    pics = [paste('albedo'), paste('relief'), icons]; for (const n of PAINTED) if (frames[n]) paint(frames[n], pics, PAINT[n]); if (cache) keep('atlas', key, pics);
  }
  const shelf = {};
  tell(1, 'Done'); log('done');
  return {
    atlas: { albedo: pics[0], relief: pics[1] }, frames, icons: cutIcons(pics[2]),
    /** The ground of an area (AREAS[id].floor), as the contract has it (and `ms`, `from`: how long it took and whether it was baked). wall.units: how wide the wall's picture is, on the floor. */
    floor: (name) => { const id = FLOORS.includes(name) ? name : 'yard'; return shelf[id] || (shelf[id] = (async () => {
      const t0 = performance.now(), P = placeOf(id), W = P.wall, k = sum(W.objs, { ...W, objs: 0, wall: { ...W.wall, far: 0 } }, P.floor, P.made); let ims = cache ? await kept('floor.' + id, k) : null, from = 'cupboard';
      if (!ims) { from = 'baked'; ims = await withRoom(async (r) => { const f = await r.floor(P.floor); return [f.albedo, f.relief, await r.picture(W)]; }); if (cache) keep('floor.' + id, k, ims); }
      const d = ims[0].data, c = [0, 0, 0]; let n = 0; for (let i = 0; i < d.length; i += 4 * 37) { n++; for (let j = 0; j < 3; j++) c[j] += (d[i + j] / 255) ** 2.2; }
      return { albedo: canvasOf(ims[0]), relief: canvasOf(ims[1]), units: P.floor.units, wall: { canvas: canvasOf(ims[2]), h: ARENA.wall, units: W.w }, surround: P.surround, clean: c.map((v) => Math.round((v / n) ** (1 / 2.2) * 255)), ms: Math.round(performance.now() - t0), from };
    })().catch((e) => { delete shelf[id]; throw e; })); },
  };
}
