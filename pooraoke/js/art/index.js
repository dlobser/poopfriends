// Pooraoke: every picture on the stage (CONTRACT.md, section 6). Sculpted, ray-marched once, kept in the browser's cupboard after that. From the Studio's.
//
// frames[name]: { x, y, w, h, ax, ay (atlas px), s (world units to one atlas px) }. The anchor of what stands on the floor (prop.*, pile.*) is the middle of its foot, of
// everything else the middle (prop.mic: the middle of its grip, its head up; prop.speaker.cone: its own middle). frames['prop.toilet'].seat = { x, y }: where whoever sits on it
// sits, from the anchor (y down). frames['prop.speaker'].cones = [{ x, y, k }]: where to draw prop.speaker.cone over the cabinet, from the cabinet's anchor, and how big (times
// whatever the bass says; both are already part of the cabinet's picture). White and pale things (piles, pellet, cube, splats, drops, puffs, sparks, notes, confetti) are to be tinted.
// Light (beam, pool, glint) is painted, white with soft edges, to be drawn with `add: 1`. beam: the anchor is the lamp; at a = 0 it shines straight DOWN, 600 long, 120 wide at its end.
// relief: rgb = normal * 0.5 + 0.5 (x right, y down, z toward us, in the sprite's own frame); its LENGTH says how shiny the spot is: 1 matt, 0.85 satin,
// 0.7 glazed (normalise it before use). a = height: 0.5 the plane it stands on, 0..1 = 25 units behind .. in front, eased.
import * as catalog from '../core/catalog.js';
import { solid, sum, createDarkroom } from './clay.js';
import { thingOf, NEAR, SEAT, CONES, FACE } from './things.js';
import { roomOf, hasSet } from './rooms.js';

const { SPRITES, PROPS, FORMATS } = catalog;
const WIDE = 2048, GAP = 8, SHELF = 4;
// three sheets, by how sharp they need to be (the camera comes as near as catalog.CAMERA.near). px: atlas px to a unit; ss: samples to a px each way
const SHEETS = [{ px: 1.3, ss: 2 }, { px: 2.1, ss: 2 }, { px: 3, ss: 2 }];
const sheetOf = (n) => (n === 'pile.huge' || n === 'shadow' || LIGHTS[n] ? 0 : /^prop\.(toilet|box|bucket|plunger|speaker|mop)|^pile\.[12]|^ball$/.test(n) ? 1 : 2);

/** how far a sprite reaches from its anchor: [left, up, right, down], units. By the longest name that fits */
const REACH = {
  'prop.toilet': [82, 194, 82, 12], 'prop.box': [76, 134, 76, 14], 'prop.bucket': [50, 106, 50, 12], 'prop.plunger': [34, 156, 34, 10], 'prop.roll': [38, 72, 38, 4], 'prop.fly': [26, 44, 26, 4],
  'prop.mic': [19, 51, 19, 43], 'prop.speaker': [90, 304, 90, 14], 'prop.speaker.cone': [66, 66, 66, 66], 'prop.mop': [70, 262, 70, 16], ball: [77, 88, 77, 77], confetti: [17, 17, 17, 17],
  'pile.0': [40, 66, 40, 8], 'pile.1': [58, 96, 58, 10], 'pile.2': [84, 138, 84, 14], 'pile.huge': [240, 440, 240, 40], pellet: [15, 15, 15, 15], cube: [42, 42, 42, 42], splat: [54, 54, 54, 54], drop: [10, 14, 10, 12], puff: [36, 32, 36, 32], spark: [21, 21, 21, 21], star: [28, 28, 28, 26],
  heart: [27, 24, 27, 27], tear: [18, 27, 18, 25], sweat: [24, 24, 24, 24], zzz: [30, 32, 34, 27], note: [26, 28, 28, 26], steam: [28, 30, 28, 26], shock: [36, 26, 36, 18], dot: [15, 15, 15, 15], ha: [32, 26, 32, 26], whiff: [28, 30, 28, 30], shadow: [84, 24, 84, 24],
};
const reach = (name) => { for (let n = name; n; n = n.slice(0, Math.max(0, n.lastIndexOf('.')))) if (REACH[n]) return REACH[n]; const p = PROPS[name.slice(5)]; return p ? [p.w / 2 + 8, p.h + 8, p.w / 2 + 8, 10] : [40, 40, 40, 40]; };
const stands = /^(prop\.(?!mic|speaker\.cone)|pile\.)/, flat = /^prop\.(fly|roll|speaker|mop)/;
/** light is painted, not sculpted: atlas px to a unit, how far it reaches, and how bright it is at x, y (units from the anchor, y down) */
const step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, bell = (r) => (r >= 1 ? 0 : (1 - r * r) ** 2);
const LIGHTS = {
  beam: { px: 0.8, reach: [66, 6, 66, 604], at: (x, y) => { const t = y / 600; return t <= -0.01 || t >= 1 ? 0 : bell(Math.abs(x) / (7 + 56 * Math.max(0, t))) * step(-0.01, 0.02, t) * (1 - step(0.35, 1, t)) * (0.50 + 0.45 * Math.exp(-t * 7)); } },
  pool: { px: 0.8, reach: [154, 44, 154, 44], at: (x, y) => { const r = Math.hypot(x / 150, y / 40); return 0.72 * (0.55 * bell(r) + 0.45 * bell(r * 1.35)); } },
  glint: { px: 2.4, reach: [22, 22, 22, 22], at: (x, y) => { const ray = (a, b) => bell(Math.abs(a) / 20) ** 1.5 * Math.exp(-Math.abs(b) / (0.5 + 1.5 * bell(Math.abs(a) / 20))); return Math.min(1, 0.95 * Math.exp(-(x * x + y * y) / 14) + 0.28 * bell(Math.hypot(x, y) / 15) + 0.8 * (ray(x, y) + ray(y, x))); } },
};
/** what a thing is made of, and how it is turned to the camera: what stands on the floor is seen a little from above, as the floor is */
function sculpture(name) {
  const front = name === 'prop.toilet.front', b = thingOf(front ? 'prop.toilet' : name); if (!b) return null;
  const pile = name.startsWith('pile'), big = name === 'pile.huge';
  return { build: b, front: front ? NEAR : null, look: { cell: big ? 60 : pile ? 30 : name.startsWith('prop') ? 30 : 22, lump: big ? 3 : name.startsWith('puff') || name === 'steam' ? 1.4 : pile ? 0.9 : 0.6, rot: front || name === 'prop.toilet' || !stands.test(name) ? undefined : [flat.test(name) ? 5 : 11, 0, 0] } };
}

/** where everything goes */
function plan() {
  const frames = {}, pages = SHEETS.map((s) => ({ ...s, w: WIDE, h: 0, names: [], objs: [], y: 0 })); let top = 0;
  for (const n of SPRITES) pages[sheetOf(n)].names.push(n);
  pages.forEach((pg) => {
    const q = pg.names.map((n) => { const G = LIGHTS[n], [l, u, r, d] = G ? G.reach : reach(n), p = G ? G.px : pg.px; return { n, p, l: Math.ceil(l * p), u: Math.ceil(u * p), w: Math.ceil(l * p) + Math.ceil(r * p), h: Math.ceil(u * p) + Math.ceil(d * p) }; }).sort((a, b) => b.h - a.h || b.w - a.w);
    const rows = []; let y = GAP;                      // tallest first, on shelves; a short thing may go on top of another short thing in a tall row
    for (const it of q) {
      let put = null; for (const s of rows) { for (const c of s.cols) if (c.w >= it.w && c.y + it.h <= s.y + s.h) { put = [c.x, c.y]; c.y += it.h + GAP; break; } if (put) break; if (s.x + it.w + GAP <= WIDE) { put = [s.x, s.y]; s.cols.push({ x: s.x, w: it.w, y: s.y + it.h + GAP }); s.x += it.w + GAP; break; } }
      if (!put) { const s = { y, h: it.h, x: GAP + it.w + GAP, cols: [{ x: GAP, w: it.w, y: y + it.h + GAP }] }; rows.push(s); put = [GAP, y]; y += it.h + GAP; }
      frames[it.n] = { x: put[0], y: put[1], w: it.w, h: it.h, ax: it.l, ay: it.u, s: 1 / it.p };
    }
    pg.h = Math.ceil(y / 8) * 8; pg.y = top; top += pg.h;
    for (const n of pg.names) { const f = frames[n], m = sculpture(n); if (n !== 'shadow' && !LIGHTS[n]) {
      if (!m) console.warn('[art] nothing sculpted for', n); const o = { seed: 1.3 + (hash(n.replace(/\.front$/, '')) % 97) * 0.37, ...(m ? m.look : {}), front: m && m.front, clip: [f.x / pg.px, f.y / pg.px, (f.x + f.w) / pg.px, (f.y + f.h) / pg.px] };
      pg.objs.push(solid(m ? m.build : (k) => k.ball([0, 0, 0], 16, [240, 34, 122], { mat: 3 }), [(f.x + f.ax) / pg.px, (f.y + f.ay) / pg.px, 0], o)); }
      f.y += pg.y; }
  });
  if (frames['prop.toilet']) frames['prop.toilet'].seat = { x: SEAT.x, y: -SEAT.y }; if (frames['prop.speaker']) { const c = Math.cos(5 * Math.PI / 180), s = Math.sin(5 * Math.PI / 180); frames['prop.speaker'].cones = CONES.map(([x, y, k]) => ({ x, y: -(y * c - (FACE + 4) * s), k })); }
  return { frames, pages, h: top };
}
const hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
/** the soft dark oval for under feet: painted, not sculpted */
function shade(f, albedo, relief) {
  const W = albedo.width; for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const u = (x + 0.5 - f.ax) * f.s / 80, v = (y + 0.5 - f.ay) * f.s / 20, r = Math.hypot(u, v), a = r >= 1 ? 0 : Math.pow(1 - r * r, 1.6) * 0.62, i = ((f.y + y) * W + f.x + x) * 4; albedo.data.set([22, 10, 20, Math.round(a * 255)], i); relief.data.set([128, 128, 255, 128], i); }
}

/** a lamp's light on the sheet: white, its brightness in the alpha, broken up a little so that no steps show */
function glare(n, f, albedo, relief) { const W = albedo.width, at = LIGHTS[n].at; for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const edge = x < 1 || y < 1 || x >= f.w - 1 || y >= f.h - 1, a = edge ? 0 : at((x + 0.5 - f.ax) * f.s, (y + 0.5 - f.ay) * f.s) * 255, i = ((f.y + y) * W + f.x + x) * 4, d = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; albedo.data.set([255, 255, 255, a < 0.4 ? 0 : Math.floor(a + d - Math.floor(d))], i); relief.data.set([128, 128, 255, 128], i); } }
const canvasOf = (im) => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').putImageData(im, 0, 0); return c; };

/* ------------------------------------------------------------------ the cupboard (IndexedDB). No storage, a private window, a slow disk: it simply bakes. */
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('storage is slow')), ms))]);
const cupboard = () => new Promise((ok, no) => { const q = indexedDB.open('pooraoke-art', 1); q.onupgradeneeded = () => { const d = q.result; if (d.objectStoreNames.contains('pics')) d.deleteObjectStore('pics'); d.createObjectStore('pics'); }; q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error || new Error('blocked')); });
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
  const { frames, pages, h } = plan(), key = sum(pages.flatMap((p) => p.objs), pages.map((p) => [p.w, p.h, p.px, p.ss]), frames, String(shade) + String(glare) + Object.values(LIGHTS).map((l) => String(l.at))); log('modelled');
  let pics = cache ? await kept('atlas', key) : null;
  if (pics) log('from the cupboard');
  else {
    const area = pages.map((p) => p.w * p.h * p.ss ** 2), all = area.reduce((a, b) => a + b, 0), say = ['Piling it up', 'Plumbing in the toilet', 'Rolling the small stuff']; let at = 0.1;
    const sheets = []; await withRoom(async (r) => { log('shaders'); for (let i = 0; i < pages.length; i++) { const part = 0.88 * area[i] / all; tell(at, say[i]); sheets.push(await r.sheet(pages[i], (f) => tell(at + part * f, say[i]))); at += part; log('sheet ' + i); }
      if (opts.log) opts.log.push(...r.log.map((l) => '  ' + l)); });
    const paste = (k) => { const im = new ImageData(WIDE, h); pages.forEach((p, i) => im.data.set(sheets[i][k].data, p.y * WIDE * 4)); return im; };
    pics = [paste('albedo'), paste('relief')]; if (frames.shadow) shade(frames.shadow, pics[0], pics[1]); for (const n in LIGHTS) if (frames[n]) glare(n, frames[n], pics[0], pics[1]); if (cache) keep('atlas', key, pics);
  }
  const shelf = new Map();      // the sets asked for last, at hand; the rest wait in the cupboard (a set is 6 to 12 MB of pictures)
  tell(1, 'Done'); log('done');
  /** what a set is baked from, at `fine` of its full sharpness; `fronts`: with what stands close to the lens */
  const plot = (theme, shape, W, H, fine = 1, fronts = true) => {
    const R = roomOf(theme, shape, W, H), L = R.lens; if (!fronts) R.layers = R.layers.filter((l) => !l.front); if (fine !== 1) for (const l of R.layers) l.scene.px *= fine;
    const walls = R.layers.filter((l) => !l.front && l.z >= L.zw), behind = R.layers.indexOf(walls[walls.length - 1]), near = R.floor.near ? R.layers.findIndex((l) => !l.front && l.z < L.zw) : -1;
    const floor = { px: 1.25 * fine, ss: 2, blur: [46, 50, 11], ...R.floor, lens: L, feet: R.feet.map(([x, rx, rz, z = 0]) => [x, L.zw - z, rx, rz]) };
    const key = sum(R.layers.flatMap((l) => l.scene.objs), R.layers.map((l) => ({ ...l.scene, objs: 0, wall: l.scene.wall && { ...l.scene.wall, far: 0 }, feet: l.feet })), { ...floor, lens: [L.W, L.H, L.D, L.zw] });
    const bake = () => withRoom(async (r) => { const out = []; for (const l of R.layers) out.push(await r.picture(l.scene)); out.push((await r.floor(floor, { im: out[behind], rect: R.layers[behind].rect }, near < 0 ? null : { im: out[near], rect: R.layers[near].rect, z: R.layers[near].z })).im); return out; });
    const finish = (ims) => { const y = Math.floor(L.line(L.zw)) - 6; return { lens: L, sky: R.sky, open: !!R.open, gloss: R.floor.mirror || 0, glow: R.glow ?? 0.2, floor: { canvas: laid(canvasOf(ims[ims.length - 1]), R.floor.over, L, y, floor.px), y, h: L.H - y }, layers: R.layers.map((l, i) => ({ canvas: shine(stand(canvasOf(ims[i]), l), l), z: l.z, rect: l.rect, front: !!l.front })) }; };
    return { key, bake, finish };
  };
  let line = Promise.resolve(); const small = new Map();
  return {
    /** A small picture of a set, 4 : 3, px wide (48 to 480). -> Promise of a canvas, the caller's own. Baked small on purpose and then kept; however many are asked for they are made one after
        another, so a set the film needs never waits for more than one of them. Throws for a theme there is no set for. */
    thumb: (theme, px = 240) => {
      px = Math.round(Math.min(480, Math.max(48, +px || 240))); const id = theme + '.' + px, copy = (c) => { const d = document.createElement('canvas'); d.width = c.width; d.height = c.height; d.getContext('2d').drawImage(c, 0, 0); return d; };
      if (!small.has(id)) { const p = line.then(async () => {
        if (!hasSet(theme)) throw new Error('no set called ' + theme); const W = 1200, H = 900, T = plot(theme, 'wide', W, H, Math.min(1, px / W * 1.6), false), had = cache ? await kept('thumb.' + id, T.key) : null; if (had) return canvasOf(had[0]);
        const c = putTogether(T.finish(await T.bake()), px); if (cache) keep('thumb.' + id, T.key, [c.getContext('2d').getImageData(0, 0, c.width, c.height)]); return c; }); small.set(id, p); line = p.catch(() => { small.delete(id); }); }
      return small.get(id).then(copy);
    },
    atlas: { albedo: pics[0], relief: pics[1] }, frames,
    /** A set for a format (an id, or { w, h }). -> { lens (lens.js), sky: [top, bottom], open (no room: the sky has no wall to cast a shadow on), glow (0..1: how much of its own light, neon and lamps, is left when the room goes dark),
        layers: [{ canvas, z, rect: [left from the middle, top over the floor, w, h] (units there), front }] far to near, floor: { canvas, y, h } the frame's rows from y down } */
    backdrop: (theme, format = 'wide') => {
      const F = typeof format === 'object' && format ? format : FORMATS[format] || FORMATS.wide, shape = F.w > F.h * 1.2 ? 'wide' : F.h > F.w * 1.2 ? 'upright' : 'square', id = `${catalog.THEMES[theme] ? theme : 'club'}.${F.w}x${F.h}`;
      if (shelf.has(id)) { const p = shelf.get(id); shelf.delete(id); shelf.set(id, p); return p; }
      const got = (async () => {
        const t0 = performance.now(), T = plot(theme, shape, F.w, F.h);
        let ims = cache ? await kept('set.' + id, T.key) : null, from = 'cupboard';
        if (!ims) { from = 'baked'; ims = await T.bake(); if (cache) keep('set.' + id, T.key, ims); }
        return { id, ...T.finish(ims), ms: Math.round(performance.now() - t0), from };
      })().catch((e) => { if (shelf.get(id) === got) shelf.delete(id); throw e; });
      shelf.set(id, got); for (const k of shelf.keys()) if (shelf.size > SHELF) shelf.delete(k); return got;
    },
  };
}
/** a set as the camera sees it at rest, on one canvas */
function putTogether(b, w) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), L = b.lens, k = w / L.W; c.width = w; c.height = Math.round(L.H * k); g.scale(k, k); g.imageSmoothingQuality = 'high';
  const v = g.createLinearGradient(0, 0, 0, L.H * 0.8); b.sky.forEach((s, i) => v.addColorStop(i, `rgb(${s})`)); g.fillStyle = v; g.fillRect(0, 0, L.W, L.H);
  const put = (l) => { const q = L.grow(l.z), [x, top, lw, lh] = l.rect; g.drawImage(l.canvas, L.W / 2 + x / q, L.eye + (L.floor - top - L.eye) / q, lw / q, lh / q); };
  b.layers.filter((l) => l.z >= L.zw).forEach(put); g.drawImage(b.floor.canvas, 0, b.floor.y, L.W, b.floor.h); b.layers.filter((l) => l.z < L.zw).forEach(put); return c;
}
/** light laid over a finished picture: what the set wants to draw itself (in the picture's units, from the middle and the floor, y down), then bright things bleed. bloom: [how much, how far] */
function shine(c, l) {
  const g = c.getContext('2d'), q = l.scene.px; if (l.over) { g.save(); g.setTransform(q, 0, 0, q, -l.rect[0] * q, l.rect[1] * q); l.over(g); g.restore(); }
  if (l.bloom) { const [much, far] = l.bloom, w = Math.max(8, Math.round(c.width / Math.max(2, far * q * 0.4))), h = Math.max(8, Math.round(c.height * w / c.width)), s = document.createElement('canvas'), t = document.createElement('canvas'), a = s.getContext('2d'), b = t.getContext('2d'); s.width = t.width = w; s.height = t.height = h;
    a.imageSmoothingQuality = b.imageSmoothingQuality = g.imageSmoothingQuality = 'high'; b.drawImage(c, 0, 0, w, h); a.drawImage(t, 0, 0); a.globalCompositeOperation = 'multiply'; a.drawImage(t, 0, 0); a.drawImage(t, 0, 0);
    g.save(); g.globalCompositeOperation = 'lighter'; for (const [x, y] of [[-0.35, -0.2], [0.35, 0.2], [-0.2, 0.35], [0.2, -0.35]]) { g.globalAlpha = much / 4; g.drawImage(s, x * c.width / w, y * c.height / h, c.width, c.height); } g.restore(); }
  return c;
}
/** the same for a floor: over(g, pool), pool(x, z, half width, half depth, colour, how much) lies flat on it */
function laid(c, over, L, y, q) {
  if (!over) return c; const g = c.getContext('2d'); g.save(); g.scale(c.width / L.W, q);
  over(g, (x, z, rx, rz, col, a) => { const k = 1 / L.grow(z), v = L.line(z), h = (L.line(z - rz) - L.line(z + rz)) / 2; g.save(); g.translate(L.W / 2 + x * k, v - y); g.scale(rx * k, Math.max(4, h)); const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, `rgba(${col},${a})`); r.addColorStop(0.55, `rgba(${col},${a * 0.6})`); r.addColorStop(1, `rgba(${col},0)`); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore(); });
  g.restore(); return c;
}
/** a soft dark place on the floor under what stands in a picture of its own */
function stand(c, l) {
  if (!l.feet) return c; const g = c.getContext('2d'), q = l.scene.px; g.globalCompositeOperation = 'destination-over';
  for (const [x, r] of l.feet) { g.save(); g.translate((x + r * 0.12 - l.rect[0]) * q, l.rect[1] * q); g.scale(r * 1.35 * q, 13 * q); const v = g.createRadialGradient(0, 0, 0, 0, 0, 1); v.addColorStop(0, 'rgba(24,10,20,.72)'); v.addColorStop(0.6, 'rgba(24,10,20,.42)'); v.addColorStop(1, 'rgba(24,10,20,0)'); g.fillStyle = v; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); }
  return c;
}
