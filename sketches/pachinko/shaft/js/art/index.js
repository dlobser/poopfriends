// Angry Poop: every picture in the game (CONTRACT.md, section 6). Sculpted, ray-marched once, kept in the browser's cupboard after that.
//
// frames[name]: { x, y, w, h, ax, ay (atlas px), s (world units to one atlas px) }. The slingshot's anchor is where the pouch rests; its
// frames also carry tip: [x, y], where the rubber is tied, in world units from the anchor, y down.
// relief: rgb = normal * 0.5 + 0.5 (x right, y down, z toward us, in the sprite's own frame); its LENGTH says how shiny the spot is: 1 matt, 0.85 satin,
// 0.7 glazed or glass (normalise it before use; ignore the length if you do not care). a = height: 0.5 the plane of play, 0..1 = 25 units behind .. in front, eased.
import * as catalog from '../core/catalog.js';
import { solid, sum, createDarkroom } from './clay.js';
import { blockOf, grainOf } from './blocks.js';
import { toiletOf } from './toilets.js';
import { castOf } from './cast.js';
import { thingOf, roll, SLING_TIP } from './things.js';
import { roomOf } from './rooms.js';
import { newOf, SLACK } from './v2.js';

const { SPRITES, SHAPES, STATICS, TOILETS, GADGETS, CRITTERS, ANIMALS, THINGS } = catalog;
const WIDE = 2048, GAP = 8;
// two sheets: the big plain things, and the small ones with faces, sharper. px: atlas px to a unit; ss: samples to a px each way
// V2's pieces have two sheets of their own, below the old ones: so every old sprite keeps its place, and with it every last pixel (the grain of the shading depends on the place)
const SHEETS = [{ px: 1.6, ss: 2 }, { px: 2.4, ss: 2 }, { px: 1.6, ss: 2 }, { px: 2.4, ss: 2 }];

/** how far a sprite reaches from its anchor: [left, up, right, down], units */
const REACH = {
  'gadget.fan.blade': [32, 32, 32, 32], 'gadget.pipe': [50, 48, 50, 48], 'gadget.pipe.mouth': [44, 54, 42, 54], 'gadget.spinner.hub': [26, 26, 26, 26], 'gadget.seesaw.base': [40, 34, 40, 34], 'gadget.balloon': [40, 40, 40, 46],
  'sling.back': [30, 28, 38, 182], 'sling.front': [38, 22, 14, 98], 'sling.pouch': [27, 21, 27, 21], star: [32, 32, 32, 34], food: [26, 26, 26, 26], chunk: [17, 17, 17, 17], splat: [54, 54, 54, 54], drop: [10, 14, 10, 12], puff: [36, 32, 36, 32], water: [58, 40, 58, 40], flag: [30, 42, 30, 40],
  'poo.s': [18, 15, 18, 15], 'critter.fly': [22, 28, 20, 20], 'critter.bat': [40, 24, 40, 24], 'critter.bubble': [42, 42, 42, 42], 'critter.rat': [50, 28, 50, 28], 'critter.duck': [34, 34, 34, 34], 'critter.roach': [34, 20, 34, 20], 'critter.plane': [42, 22, 42, 22],
};
function reach(name) {
  const [a, b, c] = name.split('.'), box = (d, m) => { const w = (d.w || 2 * d.r) / 2 + m, h = (d.h || 2 * d.r) / 2 + m; return [w, h, w, h]; };
  if (SLACK[name]) { const g = !c && GADGETS[b], q = g && g.w ? box(g, 5) : [0, 0, 0, 0]; return SLACK[name].map((v, i) => v + q[i]); } if (a === 'thing') return box(THINGS[b], 4); if (c && newOf(name) && a === 'gadget') return box(GADGETS[b], 5);
  if (REACH[name]) return REACH[name]; if (a === 'poo') return c ? REACH['poo.s'] : box(ANIMALS[b].poo, 7); if (REACH[a + '.' + b]) return REACH[a + '.' + b]; if (REACH[a]) return REACH[a];
  if (a === 'b') return box(SHAPES[c], 4); if (a === 'static') return box(STATICS[b], 4); if (a === 'toilet') return c === 'lid' ? [60, 10, 60, 10] : (([l, u, r, d]) => [l, u + (b === 'portaloo' ? 14 : 12), r, d])(box(TOILETS[b], 5));
  if (a === 'gadget') return box(GADGETS[b], 5); if (a === 'critter') return box(CRITTERS[b], 8); return [40, 40, 40, 40];
}
function sculpture(name) {
  const v = newOf(name); if (v) return v;
  const t = toiletOf(name); if (t) return { build: t.build, front: t.front, look: { cell: 34, lump: 0.7 } };
  const b = blockOf(name); if (b) return { build: b, look: { cell: 26, lump: name.startsWith('chunk') ? 0.6 : 0.5, axis: grainOf(name), dent: name.startsWith('static') ? 0.9 : 0.8 } };
  const c = castOf(name); if (c) return { build: c, look: { cell: 17, lump: name.startsWith('poo') ? 0.9 : 0.5, dent: 0.9 } };
  const g = thingOf(name); return g && { build: g, look: { cell: 24, lump: /^(puff|sling)/.test(name) ? 1.4 : 0.6, axis: name.startsWith('sling') ? 1 : 0 } };
}
const small = (n) => /^(poo|critter|food|chunk|drop|flag|star|sling)/.test(n) || n === 'gadget.beans' || n === 'gadget.lever';

/** where everything goes */
const sheetOf = (n) => (newOf(n) ? (/^thing/.test(n) || /^gadget\.(pin|pulley|belt\.wheel|button)$/.test(n) || n === 'static.hook' || /\.peg$/.test(n) ? 3 : 2) : small(n) ? 1 : 0);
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
    pg.h = Math.ceil(y / 4) * 4; pg.y = top; top += pg.h;
    pg.names.forEach((n, i) => { const f = frames[n], m = sculpture(n), o = { seed: 1.3 + (hash(n.replace(/\.front$/, '').replace(/^(critter\.\w+)\..*/, '$1')) % 97) * 0.37, ...(m ? m.look : {}), front: m && m.front, clip: [f.x / pg.px, f.y / pg.px, (f.x + f.w) / pg.px, (f.y + f.h) / pg.px] };
      if (!m) console.warn('[art] nothing sculpted for', n); pg.objs.push(solid(m ? m.build : (k) => k.ball([0, 0, 0], 16, [240, 34, 122], { mat: 3 }), [(f.x + f.ax) / pg.px, (f.y + f.ay) / pg.px, 0], o)); });
    for (const n of pg.names) frames[n].y += pg.y;
  });
  for (const p of ['back', 'front']) if (frames['sling.' + p]) frames['sling.' + p].tip = [SLING_TIP[p][0], -SLING_TIP[p][1]];
  return { frames, pages, h: top };
}
const hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

/* the panels' pictures, 96 px, lit */
const ICON = 96, ICELL = 64, ICOLS = 5;
function iconPlan() {
  const list = [...catalog.FOOD_IDS.map((f) => [f, 'food.' + f, 1.28]), ...catalog.ANIMAL_IDS.map((a) => { const p = ANIMALS[a].poo; return ['poo.' + a, 'poo.' + a, 24 / (p.r || p.w * 0.58)]; }), ['star', 'star', 0.92], ['toilet', 'toilet.toilet', 0.30]];
  const rows = Math.ceil(list.length / ICOLS), objs = list.map(([, n, s], i) => { const m = sculpture(n), x = i % ICOLS * ICELL, y = Math.floor(i / ICOLS) * ICELL; return solid(m.build, [x + ICELL / 2, y + ICELL / 2, 0], { ...m.look, s, seed: 2.3 + i * 1.9, cell: 17, clip: [x + 1, y + 1, x + ICELL - 1, y + ICELL - 1] }); });
  return { names: list.map((l) => l[0]), scene: { w: ICOLS * ICELL, h: rows * ICELL, px: ICON / ICELL, ss: 3, objs, key: [2.15, 1.95, 1.7], sky: [0.50, 0.50, 0.56], ground: [0.40, 0.32, 0.30], ao: 11 } };
}
function cutIcons(names, im) {
  const all = canvasOf(im), out = {}; names.forEach((n, i) => { const c = document.createElement('canvas'); c.width = c.height = ICON; c.getContext('2d').drawImage(all, -(i % ICOLS) * ICON, -Math.floor(i / ICOLS) * ICON); out[n] = c; });
  for (const a of catalog.ANIMAL_IDS) if (!out[a]) out[a] = out['poo.' + a]; for (const f of catalog.FOOD_IDS) out['food.' + f] = out[f];      // either name will do
  return out;
}
const canvasOf = (im) => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').putImageData(im, 0, 0); return c; };

/* ------------------------------------------------------------------ the cupboard (IndexedDB). No storage, a private window, a slow disk: it simply bakes. */
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('storage is slow')), ms))]);
const cupboard = () => new Promise((ok, no) => { const q = indexedDB.open('poochinko-shaft-art', 1); q.onupgradeneeded = () => q.result.createObjectStore('pics'); q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error || new Error('blocked')); });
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
  tell(0.01, 'rolling out the clay');
  const { frames, pages, h } = plan(), ip = iconPlan(), key = sum([...pages.flatMap((p) => p.objs), ...ip.scene.objs], pages.map((p) => [p.w, p.h, p.px, p.ss]), ip.scene.key); log('modelled');
  let pics = cache ? await kept('atlas', key) : null;
  if (pics) log('from the cupboard');
  else {
    const sheets = [], big = pages.map((p) => p.w * p.h * p.ss ** 2 * p.px ** -0.5), all = big.reduce((a, b) => a + b, 0), SAY = ['stacking the bathroom', 'making the poo angry', 'building the machines', 'dropping the phone'];
    const icons = await withRoom(async (r) => { log('shaders'); let done = 0;
      for (let i = 0; i < pages.length; i++) { const at = done, w = big[i] / all; tell(0.1 + 0.8 * at, SAY[i]); sheets.push(await r.sheet(pages[i], (f) => tell(0.1 + 0.8 * (at + w * f), SAY[i]))); done += w; log('sheet ' + (i + 1)); }
      const im = await r.picture(ip.scene, (f) => tell(0.9 + 0.09 * f, 'posing for portraits')); log('icons'); if (opts.log) opts.log.push(...r.log.map((l) => '  ' + l)); return im; });
    const paste = (k) => { const im = new ImageData(WIDE, h); pages.forEach((p, i) => im.data.set(sheets[i][k].data, p.y * WIDE * 4)); return im; };
    pics = [paste('albedo'), paste('relief'), icons]; if (cache) keep('atlas', key, pics);
  }
  const shelf = {};
  tell(1, 'done'); log('done');
  return {
    atlas: { albedo: pics[0], relief: pics[1] }, frames, icons: cutIcons(ip.names, pics[2]),
    /** -> { layers: [{ canvas, depth, y, tile, s (units to one px), w, h (units) }], sky } */
    backdrop: (theme) => shelf[theme] || (shelf[theme] = (async () => {
      const t0 = performance.now(), R = roomOf(theme), k = sum(R.layers.flatMap((l) => l.scene.objs), R.layers.map((l) => ({ ...l.scene, objs: 0, wall: l.scene.wall && { ...l.scene.wall, far: 0 } })), R.note || '');
      let ims = cache ? await kept('bd.' + theme, k) : null, from = 'cupboard';
      if (!ims) { from = 'baked'; ims = await withRoom(async (r) => { const out = []; for (const l of R.layers) out.push(await r.picture(l.scene)); return out; }); if (cache) keep('bd.' + theme, k, ims); }
      return { layers: R.layers.map((l, i) => ({ canvas: canvasOf(ims[i]), depth: l.depth, y: l.y, tile: true, s: 1 / l.scene.px, w: l.scene.w, h: l.scene.h })), sky: R.sky, ms: Math.round(performance.now() - t0), from };
    })().catch((e) => { delete shelf[theme]; throw e; })),
  };
}
