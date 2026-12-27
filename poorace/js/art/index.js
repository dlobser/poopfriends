// The Runs: every picture in the game (CONTRACT.md, section 5). Sculpted, ray-marched once, kept in the browser's cupboard after that. From Backed Up's art.
//
// frames[name]: { x, y, w, h, ax, ay (atlas px), s (world units to one atlas px) }. Anchors as in catalog.SPRITES: the middle of the bottom edge for what stands
// on the track and for the finish, the hinge side's middle for finish.door, else the middle.
// relief: rgb = normal * 0.5 + 0.5 (x right, y down, z toward us, in the sprite's own frame); its LENGTH says how shiny the spot is: 1 matt, 0.85 satin,
// 0.7 glazed or glass (normalise it before use; ignore the length if you do not care). a = height: 0.5 the plane of play, 0..1 = 25 units behind .. in front, eased.
import * as catalog from '../core/catalog.js';
import { solid, sum, createDarkroom } from './clay.js';
import { thingOf, reach } from './things.js';
import { placeOf, LAYERS } from './corridor.js';

const { SPRITES } = catalog;
const WIDE = 2048, GAP = 8;
// two sheets: the big plain things, and the small ones with faces, sharper. px: atlas px to a unit (the screen has 1 at most); ss: samples to a px each way
const SHEETS = [{ px: 1.15, ss: 2 }, { px: 1.8, ss: 2 }];

const smooth = (n) => /^(beat|spark|drop|gap|note|sweat|stink|finish.sign)/.test(n);
function sculpture(name) {
  const g = thingOf(name); return g && { build: g, look: { cell: 26, lump: name.startsWith('puff') ? 1.4 : smooth(name) ? 0.3 : 0.7 } };
}
const big = (n) => /^(finish.(arch|stall|door)|divider)/.test(n), PAINTED = new Set(['shadow']);      // painted: no clay in it

/** where everything goes */
function plan() {
  const frames = {}, pages = SHEETS.map((s) => ({ ...s, w: WIDE, h: 0, names: [], objs: [], y: 0 })); let top = 0;
  for (const n of SPRITES) pages[big(n) ? 0 : 1].names.push(n);
  pages.forEach((pg) => {
    const q = pg.names.map((n) => { const [l, u, r, d] = reach(n); return { n, l: Math.ceil(l * pg.px), u: Math.ceil(u * pg.px), w: Math.ceil(l * pg.px) + Math.ceil(r * pg.px), h: Math.ceil(u * pg.px) + Math.ceil(d * pg.px) }; }).sort((a, b) => b.h - a.h || b.w - a.w);
    const rows = []; let y = GAP;                      // tallest first, on shelves; a short thing may go on top of another short thing in a tall row
    for (const it of q) {
      let put = null; for (const s of rows) { for (const c of s.cols) if (c.w >= it.w && c.y + it.h <= s.y + s.h) { put = [c.x, c.y]; c.y += it.h + GAP; break; } if (put) break; if (s.x + it.w + GAP <= WIDE) { put = [s.x, s.y]; s.cols.push({ x: s.x, w: it.w, y: s.y + it.h + GAP }); s.x += it.w + GAP; break; } }
      if (!put) { const s = { y, h: it.h, x: GAP + it.w + GAP, cols: [{ x: GAP, w: it.w, y: y + it.h + GAP }] }; rows.push(s); put = [GAP, y]; y += it.h + GAP; }
      frames[it.n] = { x: put[0], y: put[1], w: it.w, h: it.h, ax: it.l, ay: it.u, s: 1 / pg.px };
    }
    pg.h = Math.ceil(y / 4) * 4; pg.y = top; top += pg.h;
    pg.names.forEach((n, i) => { const f = frames[n], m = sculpture(n), o = { seed: 1.3 + (hash(n.replace(/\.hit$/, '')) % 97) * 0.37, ...(m ? m.look : {}), front: m && m.front, clip: [f.x / pg.px, f.y / pg.px, (f.x + f.w) / pg.px, (f.y + f.h) / pg.px] };
      if (PAINTED.has(n)) return; if (!m) console.warn('[art] nothing sculpted for', n); pg.objs.push(solid(m ? m.build : (k) => k.ball([0, 0, 0], 16, [240, 34, 122], { mat: 3 }), [(f.x + f.ax) / pg.px, (f.y + f.ay) / pg.px, 0], o)); });
    for (const n of pg.names) frames[n].y += pg.y;
  });
  return { frames, pages, h: top };
}
const hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

/* the panels' pictures, 96 px, lit */
const ICON = 96, ICELL = 64, ICOLS = 5;
function iconPlan() {
  const list = [['beans', 'snack.beans', 0.98], ['chili', 'snack.chili', 0.98], ['donut', 'snack.donut', 0.98], ['star', 'star', 0.92], ['poo', 'icon.poo', 0.74, 18]];
  const rows = Math.ceil(list.length / ICOLS), objs = list.map(([, n, s, low = 0], i) => { const m = sculpture(n), x = i % ICOLS * ICELL, y = Math.floor(i / ICOLS) * ICELL; return solid(m.build, [x + ICELL / 2, y + ICELL / 2 + low, 0], { ...m.look, s, seed: 2.3 + i * 1.9, cell: 17, clip: [x + 1, y + 1, x + ICELL - 1, y + ICELL - 1] }); });
  return { names: list.map((l) => l[0]), scene: { w: ICOLS * ICELL, h: rows * ICELL, px: ICON / ICELL, ss: 3, objs, key: [2.15, 1.95, 1.7], sky: [0.50, 0.50, 0.56], ground: [0.40, 0.32, 0.30], ao: 11 } };
}
function cutIcons(names, im) {
  const all = canvasOf(im), out = {}; names.forEach((n, i) => { const c = document.createElement('canvas'); c.width = c.height = ICON; c.getContext('2d').drawImage(all, -(i % ICOLS) * ICON, -Math.floor(i / ICOLS) * ICON); out[n] = c; });
  for (const f of ['beans', 'chili', 'donut']) out['snack.' + f] = out[f];      // either name will do
  return out;
}
/** the shadow is only a soft dark oval */
function shade(f, [al, re]) { for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const i = ((f.y + y) * WIDE + f.x + x) * 4, u = (x + 0.5 - f.ax) * f.s / 80, v = (y + 0.5 - f.ay) * f.s / 20, d = Math.min(1, Math.hypot(u, v)), a = (1 - d * d * (3 - 2 * d)) * 0.62; al.data.set([34, 16, 30, a * 255], i); re.data.set([128, 128, 255, 128], i); } }
const canvasOf = (im) => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').putImageData(im, 0, 0); return c; };

/* ------------------------------------------------------------------ the cupboard (IndexedDB). No storage, a private window, a slow disk: it simply bakes. */
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('storage is slow')), ms))]);
const cupboard = () => new Promise((ok, no) => { const q = indexedDB.open('poorace-art', 1); q.onupgradeneeded = () => { const d = q.result; if (d.objectStoreNames.contains('pics')) d.deleteObjectStore('pics'); d.createObjectStore('pics'); }; q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error || new Error('blocked')); });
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
    const sheets = [], [a, b] = [pages[0].w * pages[0].h * pages[0].ss ** 2, pages[1].w * pages[1].h * pages[1].ss ** 2], cut = 0.1 + 0.8 * a / (a + b);
    const icons = await withRoom(async (r) => { log('shaders'); tell(0.1, 'raising the finish');
      sheets.push(await r.sheet(pages[0], (f) => tell(0.1 + (cut - 0.1) * f, 'raising the finish'))); log('sheet 1');
      sheets.push(await r.sheet(pages[1], (f) => tell(cut + (0.9 - cut) * f, 'stacking the rolls'))); log('sheet 2');
      const im = await r.picture(ip.scene, (f) => tell(0.9 + 0.09 * f, 'posing for portraits')); log('icons'); if (opts.log) opts.log.push(...r.log.map((l) => '  ' + l)); return im; });
    const paste = (k) => { const im = new ImageData(WIDE, h); pages.forEach((p, i) => im.data.set(sheets[i][k].data, p.y * WIDE * 4)); return im; };
    pics = [paste('albedo'), paste('relief'), icons]; shade(frames.shadow, pics); if (cache) keep('atlas', key, pics);
  }
  const shelf = {};
  tell(1, 'done'); log('done');
  return {
    atlas: { albedo: pics[0], relief: pics[1] }, frames, icons: cutIcons(ip.names, pics[2]),
    /** A corridor: -> { wall, mid, floor, front: { canvas, w, h (units), s (units to one px) }, floor.rows (units from its top: its top, the four edges of the lanes, its bottom), sky, ms, from }.
        All four join end to end sideways. `layers`: wall and mid again, for a page that only wants a picture behind it. */
    backdrop: (theme) => shelf[theme] || (shelf[theme] = (async () => {
      const t0 = performance.now(), R = placeOf(theme), sc = LAYERS.map((n) => R[n]), k = sum(sc.flatMap((l) => l.objs), sc.map((l) => ({ ...l, objs: 0, wall: l.wall && { ...l.wall, far: 0 } })));
      let ims = cache ? await kept('way.' + theme, k) : null, from = 'cupboard';
      if (!ims) { from = 'baked'; ims = await withRoom(async (r) => { const out = []; for (const l of sc) out.push(await r.picture(l)); return out; }); if (cache) keep('way.' + theme, k, ims); }
      const out = { sky: R.sky, theme }; LAYERS.forEach((n, i) => { out[n] = { canvas: canvasOf(ims[i]), w: sc[i].w, h: sc[i].h, s: 1 / sc[i].px, rows: sc[i].rows, tile: true, y: 0, depth: i ? 0.42 : 0.1 }; });
      out.layers = [out.wall, out.mid]; out.ms = Math.round(performance.now() - t0); out.from = from; return out;
    })().catch((e) => { delete shelf[theme]; throw e; })),
  };
}
