// Levels: a kit of baked pieces, and a generator that puts a fresh shaft together from it (CONTRACT.md, R3.1, R3.2, R3.6, R3.8).
//
// loadKit() bakes kit.claycraft with clayCraft's own renderer on a canvas of its own; that WebGL context is gone before it
// resolves. All of it happens in a worker (this same file, see the end), so the page never waits; where that is not possible it
// runs in the page, in smaller steps. The baked kit is kept in IndexedDB under a hash of the file, so only a new or edited kit
// is baked.
//
// generate(kit, { seed, stage }) needs no WebGL. What makes a shaft that stage's shaft is in the table GEN (and in the stage's own record, stages.js). How it works: first the ROUTE, platform by platform from the floor to the exit, each
// one tried out with the hero's own jump before the next is laid, with a few gates between them that he must eat, blast or build
// his way past; then the clay is poured in AROUND the route (everything further from it than a distance that changes from
// section to section and wanders with noise), which gives the caves, hills and overhangs; then water, lamps, food and foes. The
// last ledge is the rest; over it raise() builds the boss's arena and moves the climb down below it.
import { VW, VH, CELL, GW, RELIEF, POO, MOVE, POOLS, POWERUPS, BOSS_FOODS, FEASTS } from './consts.js';
import { stageOf } from './stages.js';
import { KNOWN, KNOWN_FROM } from './seeds.js';
import { maze, surely } from './layouts.js';
import { towers } from './layout-towers.js';
import { bubbles } from './layout-bubbles.js';
import { goo } from './layout-goo.js';
import * as geom from '../../../claycraft/js/geom/path.js';
import { createStore } from '../../../claycraft/js/core/store.js';
import { parse, decodeAssets } from '../../../claycraft/js/io/project.js';
import { pause } from '../../../claycraft/js/io/bytes.js';
import { toLocal } from '../../../claycraft/js/core/doc.js';

const WORKER = typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope;
const TILE = WORKER ? 900 : 240;   // px of height of the sheet read in one go
const LIP = 60;                    // px a wall or far panel lies over the one above it
const FAR_SCALE = 2, FAR_COARSE = 4, FAR_BLUR = 19, FAR_HAZE = .56, FAR_DEPTH = 2.4, GLOW = 7, HEAD = 1.12;   // HEAD: how much brighter than white the blur lets white be
// FAR_COARSE: px of the level to a px of a far layer named 'far 0.4 coarse', against FAR_SCALE for the others: out of focus nobody sees it, and it bakes four times as fast
const FRONT_BLUR = 11, FRONT_DIM = .5;
const VERSION = 'kit1';            // change when the bake itself changes: cached kits are then made again
const PLATFORMS = ['ledge', 'ramp', 'arc', 'dip', 'wave', 'bowl', 'block', 'stone', 'catwalk', 'tank', 'machine', 'stack', 'basket', 'sheet', 'fork', 'spoon', 'plate', 'stick', 'cap', 'trap', 'rim', 'sweep', 'alcove', 'soap', 'rollp', 'brush', 'floatb'], EXTRAS = ['shroom', 'drip', 'coat', 'hotpipe', 'furnace', 'flue', 'blade', 'lid'], KINDS = [...PLATFORMS, ...EXTRAS];   // extras stand on, hang from or lie over platforms and keep their own materials; a kit may have none (nor catwalks and tanks)

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const lin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, srgb = c => c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const LIN = Float32Array.from({ length: 256 }, (_, i) => lin(i / 255));

// ---------------------------------------------------------------- reading the document (pure: the node test uses these too)
const SHINE = { wet: .8, shiny: .8, plastic: .55, clay: .12, matte: .05 };
const stuff = (m, over) => { const skin = hex(m.color); return { name: m.name, skin, flesh: mix(skin, [1, .93, .82], .8), flesh2: m.color2 ? hex(m.color2) : mix(skin, [.95, .45, .40], .45), tough: 1, fixed: false, art: false, shine: SHINE[m.kind] ?? .1, ...over }; };

const METAL = { tough: 99, fixed: true, inedible: true, art: true };   // nobody eats it or blows it up
/** What is on the sheet: the boxes with their pictures' names, the layers by role, the game materials, the light. Throws a plain sentence when the kit cannot be used. */
export function readKit(doc) {
  const bad = m => { throw new Error('This kit cannot be used: ' + m); }, layers = doc.layers.map(layer => { const w = layer.name.trim().toLowerCase().split(/\s+/); return { role: w[0], par: parseFloat(w[1]), coarse: w[2] === 'coarse', layer }; });
  const of = role => layers.filter(l => l.role === role && l.layer.visible && l.layer.items.some(i => i.visible)), boxes = [];
  for (const { role, layer } of layers) if (role === 'boxes') for (const it of layer.items) {
    const b = geom.itemCanvasBounds(it), w = it.name.trim().toLowerCase().split(/\s+/); if (!b || !(w[0] === 'wall' || w[0] === 'far' || KINDS.includes(w[0]))) continue;
    const q = v => Math.round(v / CELL) * CELL; boxes.push({ kind: w[0], par: parseFloat(w[1]), x0: Math.max(0, q(b.x0)), y0: Math.max(0, q(b.y0)), x1: Math.min(doc.canvas.w, q(b.x1)), y1: Math.min(doc.canvas.h & ~3, q(b.y1)) });
  }
  const kinds = k => boxes.filter(b => b.kind === k), metal = kinds('lid').length > 0, extra = k => EXTRAS.includes(k) || metal && (k === 'plate' || k === 'rim');      // a plate and a rim are crockery and a shelf in the drain, but the hand's iron plate and the bowl's rim in the bathroom
  if (!of('pieces').length) bad('it has no visible layer named "pieces".');
  for (const k of ['ledge', 'bowl', 'stone', 'wall']) if (!kinds(k).length) bad(`there is no box named "${k}" in the layer "boxes".`);
  for (const b of boxes) if ((b.kind === 'wall' || b.kind === 'far') && Math.abs(b.x1 - b.x0 - VW) > 4) bad(`a "${b.kind}" box must be ${VW} px wide (one is ${b.x1 - b.x0}).`); else if (b.x1 - b.x0 < 24 || b.y1 - b.y0 < 24) bad(`a "${b.kind}" box is too small.`);
  for (const b of boxes) if (b.kind === 'wall' || b.kind === 'far') { b.x1 = b.x0 + VW; if (b.y1 - b.y0 < 240) bad(`a "${b.kind}" box must be at least 240 px tall.`); }
  // materials of the terrain without pictures, by the first words of their names
  const pal = { soft: [], mould: [], tough: [], hang: [], side: [], floor: [], food: {} }, own = new Map();   // own: materials that keep their own cells inside a piece (a mushroom's cap and stalk, slime)
  for (const m of doc.materials) {
    const n = m.name.toLowerCase();
    if (n.startsWith('soft clay')) pal.soft.push(stuff(m)); else if (n.startsWith('tough clay')) pal.tough.push(stuff(m, { tough: 3 })); else if (n.startsWith('hanging clay')) pal.hang.push(stuff(m, { tough: 2, fixed: true }));
    else if (n.startsWith('side wall')) pal.side.push(stuff(m, { tough: 10, fixed: true })); else if (n.startsWith('floor')) pal.floor.push(stuff(m, { tough: 10, fixed: true }));
    else if (n.startsWith('mould')) pal.mould.push(stuff(m, { tough: .6 })); else if (n.startsWith('ash')) pal.mould.push(stuff(m, { tough: .8 })); else if (n.startsWith('suds')) pal.mould.push(stuff(m, { tough: .5 })); else if (n.startsWith('soap')) (pal.coal ||= []).push(stuff(m, { tough: 3, slick: true })); else if (n.startsWith('coal')) (pal.coal ||= []).push(stuff(m, { tough: 3 }));
    else if (n.startsWith('scraps')) pal.mould.push(stuff(m, { tough: .7 })); else if (n.startsWith('bone') && n !== 'bone clay') (pal.coal ||= []).push(stuff(m, { tough: 3.5 })); else if (n.startsWith('paper pulp')) pal.mould.push(stuff(m, { tough: .5 })); else if (n.startsWith('scale')) (pal.coal ||= []).push(stuff(m, { tough: 3.5 }));
    else if (n.startsWith('blade')) own.set(m.id, stuff(m, { ...METAL, sharp: true })); else if (n.startsWith('knife ')) own.set(m.id, stuff(m, { tough: 6, fixed: true, art: true }));
    else if (n.startsWith('mushroom cap')) own.set(m.id, stuff(m, { tough: 4, art: true, bounce: true, glow: mix(hex(m.color).map(lin), [1, .8, .6], .15) })); else if (n.startsWith('mushroom stalk')) own.set(m.id, stuff(m, { tough: 2, art: true })); else if (n.startsWith('slime')) own.set(m.id, stuff(m, { tough: .5, art: true, slick: true }));
    else if (n.startsWith('hot pipe')) own.set(m.id, stuff(m, { ...METAL, hot: true, glow: [1, .38, .12] })); else if (n.startsWith('cold pipe') || n.startsWith('iron')) own.set(m.id, stuff(m, METAL));
    else if (n.startsWith('food ')) pal.food[n.slice(5).split(' ')[0]] = stuff(m, { tough: m.kind === 'plastic' || m.kind === 'shiny' ? 2 : m.kind === 'wet' ? .5 : 1 });
  }
  for (const k of ['soft', 'tough', 'hang', 'side', 'floor']) if (!pal[k].length) bad(`it has no material whose name starts with "${{ soft: 'Soft clay', tough: 'Tough clay', hang: 'Hanging clay', side: 'Side wall', floor: 'Floor' }[k]}".`);
  for (const k of FOODS_USED) if (!pal.food[k]) pal.food[k] = { ...pal.soft[0], name: 'Food ' + k };
  // the look of a platform = the material of the biggest thing in its box
  const looks = [], pieces = of('pieces').flatMap(r => r.layer.items).filter(i => i.visible && i.type !== 'paint' && i.op !== 'subtract').map(i => ({ i, b: geom.itemCanvasBounds(i) })).filter(q => q.b);
  const ownIds = [...own.keys()];
  for (const b of boxes) if (extra(b.kind)) {   // whose cells are whose: the topmost item made of such a material
    b.look = -1; b.parts = pieces.filter(({ i, b: c }) => own.has(i.material) && c.x1 > b.x0 && c.x0 < b.x1 && c.y1 > b.y0 && c.y0 < b.y1).map(({ i }) => ({ own: ownIds.indexOf(i.material), item: i, polys: geom.itemPolygons(i, .25) })); if (!b.parts.length) bad(`a "${b.kind}" box has nothing in it that is made of a material that keeps its own name ("Mushroom ...", "Slime ...", "Hot pipe", "Iron").`);
  } else if (PLATFORMS.includes(b.kind)) {
    let best = null, area = 0; for (const { i, b: c } of pieces) { const a = (Math.min(c.x1, b.x1) - Math.max(c.x0, b.x0)) * (Math.min(c.y1, b.y1) - Math.max(c.y0, b.y0)); if (Math.min(c.x1, b.x1) > Math.max(c.x0, b.x0) && Math.min(c.y1, b.y1) > Math.max(c.y0, b.y0) && a > area) { area = a; best = i; } }
    if (!best) bad(`a "${b.kind}" box has nothing in it.`);
    const m = doc.materials.find(q => q.id === best.material) || doc.materials[0], c = best.color || m.color; let k = looks.findIndex(q => q.id === m.id + c); if (k < 0) { k = looks.length; looks.push({ id: m.id + c, ...stuff({ ...m, color: c }, { name: m.name + ' platform', tough: 6, fixed: true, art: true, ...(m.name.startsWith('Sheet') && { tough: 1.5, fixed: false }) }) }); } b.look = k;
  }
  const s = doc.lights.find(l => l.on && l.type === 'sun' && l.power > 0), r = doc.render.ambient; let sun = null;
  if (s) { const v = [s.x - doc.canvas.w / 2, s.y - doc.canvas.h / 2, s.z], n = Math.hypot(...v); sun = { dir: v.map(c => c / n), color: hex(s.color).map(lin), power: s.power }; }
  return { boxes, of, pal, own: [...own.values()], looks: looks.map(({ id, ...m }) => m), light: { ambient: hex(r.color).map(c => lin(c) * r.power), sun } };
}
const FOODS_USED = ['cheese', 'peas', 'corn', 'carrot', 'crust', 'dough', 'sausage', 'icing', 'chip'];

/** A box of the sheet as a piece of terrain. cover(x, y) = 0..1 at a point of the box: a cell counts when at least half of it is covered. */
export function pieceOf(box, cover) {
  const w = (box.x1 - box.x0) / CELL, h = (box.y1 - box.y0) / CELL, raw = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let n = 0; for (const [a, b] of [[1, 1], [3, 1], [1, 3], [3, 3]]) n += cover(x * CELL + a, y * CELL + b); raw[y * w + x] = n >= 2 ? 1 : 0; }
  // only the biggest lump counts: no stray specks of paint
  const lab = new Int32Array(w * h), q = []; let best = 0, size = 0, id = 0;
  for (let i = 0; i < w * h; i++) if (raw[i] && !lab[i]) { id++; let n = 0; q.push(i); lab[i] = id; while (q.length) { const j = q.pop(), x = j % w; n++; for (const [k, okay] of [[j - 1, x > 0], [j + 1, x < w - 1], [j - w, j >= w], [j + w, j < w * h - w]]) if (okay && raw[k] && !lab[k]) { lab[k] = id; q.push(k); } } if (n > size) { size = n; best = id; } }
  const mask = raw.map((_, i) => lab[i] === best && best ? 1 : 0); let line = h, x0 = w, x1 = 0; for (let i = 0; i < w * h; i++) if (mask[i]) { line = Math.min(line, i / w | 0); x0 = Math.min(x0, i % w); x1 = Math.max(x1, i % w + 1); }
  if (!size) throw new Error(`This kit cannot be used: a "${box.kind}" box has nothing in it.`);
  let part = null; if (box.parts) { part = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) { part[y * w + x] = 1 + box.parts[0].own; for (const q of box.parts) if (geom.pointInPolys(q.polys, ...toLocal(q.item, box.x0 + x * CELL + 2, box.y0 + y * CELL + 2))) part[y * w + x] = 1 + q.own; } }
  return { kind: box.kind, look: box.look, w, h, mask, line, x0, x1, ...(part && { part }) };   // line: row of its highest point; x0..x1: columns it fills
}

// ---------------------------------------------------------------- pictures
/** Blur over a disc of radius r (px, exact, by running sums) of n interleaved float channels. Edges are carried on. */
async function discBlur(src, w, h, n, r, tick) {
  const R = Math.max(0, r), m = Math.ceil(R), span = []; if (R < .5) return src;
  for (let dy = -m; dy <= m; dy++) { const s = R * R - dy * dy; if (s >= 0) span.push([dy, Math.sqrt(s)]); }
  const W1 = w + 1, sum = new Float64Array(W1 * h * n), out = new Float32Array(w * h * n);
  for (let y = 0; y < h; y++) for (let c = 0; c < n; c++) { let a = 0, i = (y * w) * n + c, o = (y * W1) * n + c; sum[o] = 0; for (let x = 0; x < w; x++, i += n) { a += src[i]; o += n; sum[o] = a; } }
  let area = 0; for (const [, s] of span) area += 2 * s + 1;
  const k = 1 / area;
  for (let y = 0; y < h; y++) {
    const at = y * w * n;
    for (const [dy, s] of span) {
      const yy = clamp(y + dy, 0, h - 1), base = yy * W1 * n, si = Math.floor(s), f = s - si, rs = yy * w * n, last = (w - 1) * n;   // si whole px each side, f of one more
      for (let x = 0; x < w; x++) {
        const a = x - si, b = x + si + 1, A = (a < 0 ? 0 : a) * n + base, B = (b > w ? w : b) * n + base, la = a < 0 ? -a : 0, lb = b > w ? b - w : 0, ea = rs + (a > 0 ? (a - 1) * n : 0), eb = rs + (b < w ? b * n : last), o = at + x * n;
        for (let c = 0; c < n; c++) { let v = sum[B + c] - sum[A + c] + f * (src[ea + c] + src[eb + c]); if (la) v += la * src[rs + c]; if (lb) v += lb * src[rs + last + c]; out[o + c] += v; }
      }
    }
    if (k !== 1) for (let i = at; i < at + w * n; i++) out[i] *= k;
    if ((y & 15) === 15) await tick();
  }
  return out;
}
const PLAIN = { lumps: 0, prints: 0, grain: 0, mottle: 0, color2: null };

/** What every pass needs: the renderer on its hidden canvas and a way to read any version of the document. */
async function createBaker(paint, assets) {
  const { init } = await import('../../../claycraft/js/render/index.js');
  const canvas = WORKER ? new OffscreenCanvas(16, 16) : document.createElement('canvas'); canvas.width = canvas.height = 16;
  const app = { store: createStore(), geom, els: { gl: canvas }, status(m, level) { if (level === 'error') console.warn('[level]', m); }, requestRender() {} }, renderer = init(app);
  let loaded = null;
  return {
    async read(doc, opts, sets = paint) { if (loaded !== doc) { app.store.load(doc, sets, assets); loaded = doc; } return renderer.readMaps(opts); },
    free() { const e = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); canvas.width = canvas.height = 1; },
  };
}

async function bake(doc, paint, assets, progress) {
  const K = readKit(doc), t0 = performance.now(), times = {};
  let worst = 0, mark = performance.now(); const tick = async (force) => { const n = performance.now(); if (force || n - mark > 24) { worst = Math.max(worst, n - mark); await pause(); mark = performance.now(); } };
  const timed = async (k, f) => { const a = performance.now(), r = await f(); times[k] = Math.round(performance.now() - a); await tick(true); return r; };
  const baker = await createBaker(paint, assets);
  const bounds = new Map(), boundsOf = it => { let b = bounds.get(it.id); if (b === undefined) { b = geom.itemCanvasBounds(it, paint.get(it.id)); if (b) { const m = 6 + it.surface.fuse + it.surface.soft * 1.5 + (it.type === 'paint' ? 24 : 0); b = { x0: b.x0 - m, y0: b.y0 - m, x1: b.x1 + m, y1: b.y1 + m }; } bounds.set(it.id, b); } return b; };
  const inBox = (list, x0, y0, x1, y1, m) => { const ids = []; for (const r of list) for (const it of r.layer.items) { const b = it.visible && boundsOf(it); if (b && b.y1 > y0 - m && b.y0 < y1 + m && b.x1 > x0 - m && b.x0 < x1 + m) ids.push(it.id); } return ids; };
  /** the document with only these layers, sitting straight on the back plane whatever their lift */
  const only = (list, over = {}) => { const low = Math.min(...list.map(r => r.layer.z)); return { ...doc, canvas: { ...doc.canvas, bg: { ...doc.canvas.bg, mode: 'color' } }, ...over, layers: list.map(r => ({ ...r.layer, z: r.layer.z - low })) }; };

  /** albedo, relief and material of some layers inside a rectangle of the sheet, read in tiles; lit by the game */
  async function surface(d, list, x0, y0, x1, y1, step) {
    const w = x1 - x0, h = y1 - y0, albedo = new ImageData(w, h), relief = new ImageData(w, h), mat = new ImageData(w, h), all = new Float32Array(w * h), A = new Uint32Array(albedo.data.buffer), M = new Uint32Array(mat.data.buffer), Q = new Uint32Array(relief.data.buffer); let top = 0;
    for (let ty = 0; ty < h; ty += TILE) for (let tx = 0; tx < w; tx += 1400) {
      const tw = Math.min(1400, w - tx), th = Math.min(TILE, h - ty), items = inBox(list, x0 + tx, y0 + ty, x0 + tx + tw, y0 + ty + th, 100); if (step) step((ty * w + tx * th) / (w * h)); if (!items.length) continue;
      const m = await baker.read(d, { scale: 1, rect: { x: x0 + tx, y: y0 + ty, w: tw, h: th }, items, maps: ['albedo', 'normal', 'height', 'material'] }); await tick(true);
      const a = new Uint32Array(m.albedo.data.buffer), n = new Uint32Array(m.normal.data.buffer), s = new Uint32Array(m.material.data.buffer);
      for (let y = 0; y < th; y++) { const i = y * tw, o = (ty + y) * w + tx; A.set(a.subarray(i, i + tw), o); Q.set(n.subarray(i, i + tw), o); M.set(s.subarray(i, i + tw), o); all.set(m.height.subarray(i, i + tw), o); }
      await tick();
    }
    for (let i = 0; i < w * h; i++) if (A[i] >>> 24 && all[i] > top) top = all[i];
    const k = 255 * Math.min(1 / RELIEF, .995 / Math.max(top, 1)), r = relief.data;   // pieces taller than RELIEF press everything down a little
    for (let i = 0; i < w * h; i++) { r[i * 4 + 3] = A[i] >>> 24 ? Math.max(1, all[i] * k) : 0; if ((i & 0xfffff) === 0) await tick(); }
    return { albedo, relief, mat, top };
  }

  /** a lit picture (straight sRGB) + light sources -> blurred, hazed, straight sRGB */
  async function defocus(lit, glow, r, haze, hz, dim, opaque) {
    const { width: w, height: h, data: s } = lit, n = w * h, f = new Float32Array(n * 4), HC = haze.map(c => c / (HEAD - c)), g = glow && glow.data;
    for (let i = 0; i < n; i++) {
      const a = opaque ? 1 : s[i * 4 + 3] / 255; if (a) for (let c = 0; c < 3; c++) { const v = LIN[s[i * 4 + c]] * dim; f[i * 4 + c] = ((v / (HEAD - v)) * (1 - hz) + HC[c] * hz + (g ? LIN[g[i * 4 + c]] * g[i * 4 + 3] / 255 * GLOW : 0)) * a; }
      f[i * 4 + 3] = a; if ((i & 0x3ffff) === 0) await tick();
    }
    let b = await discBlur(f, w, h, 4, r, tick); b = await discBlur(b, w, h, 4, Math.min(1.6, r * .3), tick);   // the second one takes the hard rim off the discs
    const im = new ImageData(w, h), o = im.data;
    for (let i = 0; i < n; i++) { const a = b[i * 4 + 3]; if (a > .002) { for (let c = 0; c < 3; c++) { const L = b[i * 4 + c] / a; o[i * 4 + c] = srgb(clamp(HEAD * L / (1 + L), 0, 1)) * 255 + .5; } o[i * 4 + 3] = opaque ? 255 : a * 255 + .5; } if ((i & 0x3ffff) === 0) await tick(); }
    return im;
  }

  try {
    progress(.02, 'Warming up the kiln'); const boxes = k => K.boxes.filter(b => b.kind === k);
    // ---- the platform pieces: the whole yard in one go, then cut apart
    const pieces = await timed('pieces', async () => {
      const list = K.of('pieces'), B = K.boxes.filter(b => KINDS.includes(b.kind)), x0 = Math.min(...B.map(b => b.x0)), y0 = Math.min(...B.map(b => b.y0)), x1 = Math.max(...B.map(b => b.x1)), y1 = Math.max(...B.map(b => b.y1));
      const s = await surface(only(list, { render: { ...doc.render, depth: 1 } }), list, x0, y0, x1, y1, f => progress(.03 + .32 * f, 'Pressing the platforms')), res = [], W = x1 - x0;
      for (const b of B) { const w = b.x1 - b.x0, h = b.y1 - b.y0, at = (b.y0 - y0) * W + b.x0 - x0, p = pieceOf(b, (x, y) => s.albedo.data[(at + y * W + x) * 4 + 3] / 255); for (const k of ['albedo', 'relief', 'mat']) { const src = new Uint32Array(s[k].data.buffer), o = p[k] = new Uint32Array(w * h); for (let y = 0; y < h; y++) o.set(src.subarray(at + y * W, at + y * W + w), y * w); } res.push(p); await tick(); }
      return res;
    });
    // ---- wall panels
    const panels = await timed('wall', async () => { const list = K.of('wall'), d = only(list, { render: { ...doc.render, depth: 1 } }), res = []; for (const [i, b] of boxes('wall').entries()) { progress(.35 + .3 * i / boxes('wall').length, 'Pressing the wall'); const s = await surface(d, list, b.x0, b.y0, b.x1, b.y1); res.push({ h: b.y1 - b.y0, albedo: new Uint32Array(s.albedo.data.buffer), relief: new Uint32Array(s.relief.data.buffer), mat: new Uint32Array(s.mat.data.buffer) }); } return res; });

    // ---- far panels: lit here (the sun, and the lamps that stand inside the panel), then out of focus
    const farColor = hex(doc.canvas.bg.color).map(lin), far = [];
    await timed('far', async () => {
      const list = K.of('far').map(r => ({ ...r, par: isFinite(r.par) ? clamp(r.par, 0, 1) : .5 })).sort((a, b) => a.par - b.par), total = Math.max(1, boxes('far').length); let n = 0;
      for (const [i, r] of list.entries()) {
        // one document for all panels of a layer (loading one costs more than reading a panel); a lamp in another panel is too far away to matter
        const mine = boxes('far').filter(q => Math.abs(q.par - r.par) < .001), out = [], lit = [], lights = doc.lights.filter(l => l.type === 'sun' || mine.some(b => l.x > b.x0 && l.x < b.x1 && l.y > b.y0 && l.y < b.y1)).map(l => l.type === 'sun' ? l : { ...l, power: l.power * .8, shadows: false });
        const base = { render: { ...doc.render, depth: Math.min(4, doc.render.depth * FAR_DEPTH), grain: 0 }, lights }, plain = only([r], base), S = r.coarse ? FAR_COARSE : FAR_SCALE, rectOf = b => ({ x: b.x0, y: b.y0, w: VW, h: b.y1 - b.y0 & -S }), itemsOf = b => inBox([r], b.x0, b.y0, b.x1, b.y1, 100);
        for (const b of mine) { progress(.65 + .22 * n / total, 'Building the distance'); lit.push((await baker.read(plain, { scale: 1 / S, rect: rectOf(b), items: itemsOf(b), background: i === 0, shadow: false, maps: ['lit'] })).lit); await tick(true); }
        const shines = r.layer.items.some(it => it.visible && /^glow/i.test(it.name)), g = shines && only([r], { ...base, lights: [], materials: doc.materials.map(q => ({ ...q, ...PLAIN })) });
        if (g) g.layers = g.layers.map(l => ({ ...l, items: l.items.filter(it => it.type !== 'paint').map(it => /^glow/i.test(it.name) ? it : { ...it, color: '#000000' }) }));
        for (const [k, b] of mine.entries()) {
          progress(.65 + .22 * n++ / total, 'Building the distance'); const glow = g ? (await baker.read(g, { scale: 1 / S, rect: rectOf(b), items: itemsOf(b), detail: false, maps: ['albedo'] })).albedo : null; await tick(true);
          out.push(await defocus(lit[k], glow, FAR_BLUR * (1 - r.par) / S, farColor, FAR_HAZE * (1 - r.par), 1, i === 0));
        }
        if (out.length) far.push({ parallax: r.par, scale: S, panels: out });
      }
    });

    // ---- front pieces, one by one on a small canvas of their own
    const front = [], fr = K.of('front'), count = fr.reduce((a, r) => a + r.layer.items.length, 0);
    await timed('front', async () => {
      let k = 0;
      for (const r of fr) {
        const par = isFinite(r.par) ? Math.max(1, r.par) : 1.3, blur = FRONT_BLUR * (.6 + (par - 1) * 1.4), pad = Math.ceil(blur * 2 + 4);
        for (const it of r.layer.items) {
          progress(.87 + .12 * k++ / count, 'Hanging things in front'); const b = it.visible && it.op !== 'subtract' && boundsOf(it); if (!b) continue;
          const x = Math.floor(b.x0 - pad), y = Math.floor(b.y0 - pad), w = Math.ceil(b.x1 + pad) - x, h = Math.ceil(b.y1 + pad) - y; if (w < 16 || h < 16 || w > 2048 || h > 2048) continue;
          const sun = doc.lights.filter(l => l.on && l.type === 'sun').map(l => ({ ...l, x: l.x - doc.canvas.w / 2 + w / 2, y: l.y - doc.canvas.h / 2 + h / 2, shadows: false })), lamp = { id: 'L_front', name: 'front', type: 'point', on: true, x: /^right/i.test(it.name) ? -120 : w + 120, y: h * .3, z: 200, color: '#ffd9a8', power: .5, size: 60, shadows: false };
          const m = await baker.read({ ...doc, canvas: { ...doc.canvas, w, h }, lights: [...sun, lamp], layers: [{ ...r.layer, z: 0, items: [{ ...it, x: it.x - x, y: it.y - y }] }] }, { scale: 1, shadow: false, maps: ['lit'] }); await tick(true);
          front.push({ side: /^right/i.test(it.name) ? 1 : -1, image: await defocus(m.lit, null, blur, farColor, 0, FRONT_DIM, false), parallax: par });
        }
      }
    });
    return { name: doc.name, pieces, panels, far, front, looks: K.looks, own: K.own, pal: K.pal, light: K.light, farColor: hex(doc.canvas.bg.color), bake: { ms: Math.round(performance.now() - t0), longestBlockMs: Math.round(worst), times, cached: false } };
  } finally { baker.free(); }
}

// ---------------------------------------------------------------- the cache: the baked kits of the last three stages, each under the address of its file
const DB = 'flushed-climb', KEEP = 3, openDB = () => new Promise((ok, no) => { const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore('level'); q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error || new Error('blocked')); });
async function hashOf(text) { try { const b = new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text))); return VERSION + (/"name":"(machine|fork|sweep)\b/.test(text) ? '.3-' : text.includes('"catwalk"') ? '.2-' : '-') + [...b].map(v => v.toString(16).padStart(2, '0')).join(''); } catch { return null; } }   // no crypto (a plain http address): no cache. .2: a kit with catwalks may lie there as a level.js that did not know them yet has read it; .3: so with the kits of round 9
const asked = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
/** 'last' is where the one kit was kept before there were stages: still good while the file is the same */
async function fromCache(name, key) {
  try { const db = await openDB(); try { for (const at of [name, 'last']) { const r = await asked(db.transaction('level').objectStore('level').get(at)); if (r && r.key === key) return r.kit; } return null; } finally { db.close(); } } catch { return null; }
}
async function toCache(name, key, kit) {   // the data is copied before the first await returns, so the caller may hand the kit on at once
  try {
    const db = await openDB(), t = db.transaction('level', 'readwrite'), s = t.objectStore('level'), done = new Promise(ok => { t.oncomplete = t.onerror = t.onabort = () => { db.close(); ok(); }; }); s.put({ key, kit }, name);
    // which kits are there, oldest first; the oldest go. (The list is kept apart so that nobody has to read the kits to know.)
    const q = s.get('kits'); q.onsuccess = () => { let l = (Array.isArray(q.result) ? q.result : ['last']).filter(n => n !== name); if (/kit\.claycraft$/.test(name)) { l = l.filter(n => n !== 'last'); s.delete('last'); } l.push(name); while (l.length > KEEP) s.delete(l.shift()); s.put(l, 'kits'); };
    return { done };
  } catch { return { done: Promise.resolve() }; }
}

/** text of a project file -> Kit */
async function make(text, name, cache, progress) {
  const t0 = performance.now(), key = cache ? await hashOf(text) : null;
  if (key) { const k = await fromCache(name, key); if (k) { k.bake = { ...k.bake, cached: true, ms: Math.round(performance.now() - t0) }; return { kit: k, saved: Promise.resolve() }; } }
  const p = parse(text), assets = await decodeAssets(p.assets), kit = await bake(p.doc, p.paint, assets.map, progress), s = key ? await toCache(name, key, kit) : null;
  return { kit, saved: s ? s.done : Promise.resolve() };
}
const buffersOf = k => [...k.pieces, ...k.panels].flatMap(p => [p.albedo.buffer, p.relief.buffer, p.mat.buffer]).concat(k.far.flatMap(f => f.panels.map(i => i.data.buffer)), k.front.map(f => f.image.data.buffer));

if (WORKER) self.onmessage = async ({ data }) => {
  try {
    const { kit, saved } = await make(data.text, data.name, data.cache, (f, s) => self.postMessage({ f, s }));
    self.postMessage({ kit }, buffersOf(kit)); await saved; self.postMessage({ end: true });
  } catch (e) { self.postMessage({ error: e.message, play: /^This kit cannot|clayCraft|project/.test(e.message) }); }
};
function inWorker(text, name, cache, progress) {
  return new Promise((ok, no) => {
    const w = new Worker(import.meta.url, { type: 'module' }), t = setTimeout(() => { w.terminate(); no(new Error('no answer')); }, 90000);
    w.onerror = e => { clearTimeout(t); w.terminate(); no(new Error(e.message || 'the worker did not start')); };
    w.onmessage = ({ data: d }) => {
      if (d.f != null) progress(d.f, d.s);
      else if (d.kit) { clearTimeout(t); ok(d.kit); }
      else { clearTimeout(t); w.terminate(); if (d.error) no(Object.assign(new Error(d.error), { play: d.play })); }
    };
    w.postMessage({ text, name, cache });
  });
}

/** The baked kit of a stage. url: its file (left out: the stage's own, or the wall's). cache: false = bake it now, whatever is stored. worker: false = in the page. */
export async function loadKit({ stage = null, url = stage?.kit || './kit.claycraft', progress = () => {}, cache = true, worker = true } = {}) {
  progress(0, 'Fetching the kit');
  const at = new URL(url, import.meta.url), res = await fetch(at, { cache: 'no-cache' }); if (!res.ok) throw new Error(`The kit file could not be read: ${at.pathname} (${res.status})`);
  const text = await res.text(), name = at.pathname; let kit = null;
  if (worker && typeof OffscreenCanvas !== 'undefined') try { kit = await inWorker(text, name, cache, progress); } catch (e) { if (e.play) throw e; console.warn('level: the bake did not work in a worker, doing it in the page', e.message); }
  if (!kit) kit = (await make(text, name, cache, progress)).kit;
  progress(1, 'Ready'); return kit;
}

// ================================================================ the generator
// Grid coordinates are cells (gx, gy); the hero at (gx, gy) has his feet on the top of row gy and his middle at x = 4 gx.
const mulberry = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** smooth 2-D noise, 0..1, about one lump per unit */
function noise2(rnd) {
  const T = Float32Array.from({ length: 4096 }, rnd), s = t => t * t * (3 - 2 * t), at = (x, y) => T[(x * 57 + y * 131 & 4095)];
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = s(x - i), v = s(y - j), a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v; };
}
let H = 3600, GH = H / CELL, N = GW * GH, FLOOR = H - 120;   // of the climb; the boss's room is put on top of it at the end (raise), so a level is H + ROOM tall. generate() sets them for the stage it makes (it runs in one go: nobody sees them change)
const sizeOf = shaft => { H = Math.round(shaft / 80) * 80; GH = H / CELL; N = GW * GH; FLOOR = H - 120; };
const TOP = 284, LEFT = 40, RIGHT = VW - 40, SIDES = [LEFT, RIGHT], HW = 4, HT = 14;   // hero: 8 cells wide, 14 tall
let work = 0;   // flights simulated since generate() began: its clock. Counted, not timed, so that a seed gives the same level on a slow machine
const FLIGHTS = []; for (const d of [-1, 1]) for (const v of [MOVE.run, 120]) for (const wait of [0, .13, .27]) FLIGHTS.push([d * v, wait]); FLIGHTS.push([0, 0]);
const AIR = 1800 / 60;   // how fast he gets going in the air (px/s per step, as in world.js): every jump is judged from a standing start

const burns = p => POOLS[p.kind]?.hurt > 0, slows = p => POOLS[p.kind]?.slow < 1, WEAK = .6;   // WEAK: a jump out of oil, against one from the ground. He wades there, he does not float

/** Where the hero can get to by walking, jumping and swimming; nothing eaten, nothing built. (dev/level-play.mjs plans its way with it too: heavy(gx, gy) = falling water there, ban = flights not to try.) */
export function climber(G) {
  const N = G.length, GH = N / GW;
  const run = new Int32Array(GW), F = new Uint8Array(N + GW), seen = new Uint32Array(N), from = new Int32Array(N), how = new Int8Array(N); let id = 0, r0 = 0, r1 = GH, pools = [], T = null;
  /** is what is under his feet something that throws him up again? Nobody stands there, and no way may count on it */
  const springy = (gx, gy) => { if (gy < GH) for (let a = gy * GW + gx - HW, x = 0; x < 2 * HW; x++) if (S.bounce[G[a + x]]) return true; return false; };
  const S = { heavy: null, ban: null, bounce: null, hot: null, weak: 1,   // weak: a share of his speed and of his jump (dev/level-shape-numbers.mjs asks what a weaker one could not do)
      // hot: boxes (px: x0, y0, x1, y1) he may not touch, nor come within a cell of: no way leads through there. bounce: per material id, 1 = a trampoline (null: there are none)
    /** look at rows y0..y1 only (and count what is solid there now) */
    look(y0 = 0, y1 = GH, ponds = []) {   // run[x]: how many free cells in a column end at this row; he fits where all his columns have HT of them
      r0 = Math.max(0, y0); r1 = Math.min(GH, y1); pools = ponds; F.fill(0, r0 * GW, Math.min(GH + 1, r1 + 1) * GW); run.fill(0);
      for (let y = r0; y < r1; y++) { const a = y * GW, o = a + GW; let n = 0; for (let x = 0; x < GW; x++) { const v = G[a + x] ? 0 : run[x] + 1; run[x] = v; n = v >= HT ? n + 1 : 0; if (n >= 2 * HW) F[o + x + 1 - HW] = 1; } }
      if (S.hot === null) T = null; else { if (T === null) T = new Uint8Array(N + GW); T.fill(0, r0 * GW, Math.min(GH + 1, r1 + 1) * GW); for (const b of S.hot) for (let y = Math.max(r0, b.y0 >> 2), e = Math.min(r1, (b.y1 >> 2) + HT); y <= e; y++) for (let x = Math.max(0, (b.x0 >> 2) - HW), q = Math.min(GW - 1, (b.x1 >> 2) + HW); x <= q; x++) T[y * GW + x] = 1; }
      id++; return S; },
    /** another search in the same view */
    anew() { id++; return S; },
    /** is there room for him with his feet on row gy? */
    free: (gx, gy) => gy >= r0 && gy <= r1 && F[gy * GW + gx] === 1,
    stands: (gx, gy) => gy < r1 && !(T !== null && T[gy * GW + gx]) && S.free(gx, gy) && !S.free(gx, gy + 1) && !(S.bounce !== null && springy(gx, gy)),
    pool(gx, gy, kind) { for (const p of pools) if ((!kind || p.kind === kind) && gx * 4 > p.x0 && gx * 4 < p.x1 && gy * 4 > p.y0 + 8 && gy * 4 <= p.y1 + 8) return p; return null; },
    /** one flight; returns the node he lands on (gy * GW + gx), or -1. each(gx, gy) sees every step. */
    fly(gx, gy, k, each) {
      work++; const jump = k >= 0, weak = S.weak, [vx0, wait] = jump ? FLIGHTS[k] : [k === -1 ? -MOVE.run : k === -2 ? MOVE.run : k === -3 ? -120 : 120, 0]; const vx = vx0 * weak, heavy = S.heavy, bath = pools.length && jump ? S.pool(gx, gy) : null, mire = bath !== null && slows(bath); let x = gx, cx = gx, cy = gy, y = gy * 4, vy = jump ? mire ? -WEAK * MOVE.jumpV : bath ? -520 : -MOVE.jumpV * weak : 0, u = jump ? 0 : vx;
      for (let t = 0; t < 1.7; t += 1 / 60) {
        if (vx && t >= wait) { u += clamp((mire ? vx * .5 : vx) - u, -AIR, AIR); const nx = x + u / 240, c = nx + .5 | 0; if (c === cx) x = nx; else if (cy >= r0 && F[cy * GW + c] === 1) { x = nx; cx = c; } else u = 0; }
        vy = Math.min(900, vy + (vy < 0 ? MOVE.gUp : MOVE.gFall) * (heavy !== null && heavy(cx, cy - 7) ? 1.7 : 1) / 60); let ny = y + vy / 60; const to = Math.ceil(ny / 4 - 1e-6);
        while (cy > to) { if (cy <= r0 || F[(cy - 1) * GW + cx] !== 1) { ny = cy * 4; vy = 0; break; } cy--; }
        if (T !== null && T[cy * GW + cx]) return -1;
        while (cy < to) { if (cy >= r1 || F[(cy + 1) * GW + cx] !== 1) { if (each) each(cx, cy); return cy >= r1 || S.bounce !== null && springy(cx, cy) ? -1 : cy * GW + cx; } cy++; if (cy >= r1 || T !== null && T[cy * GW + cx]) return -1; }
        y = ny; if (each) each(cx, cy);
        if (pools.length && vy > 0) { const p = S.pool(cx, cy); if (p && !slows(p)) return burns(p) ? -1 : cy * GW + cx; }
      }
      return -1;
    },
    /** from these nodes on; hit(node) returning true stops the search */
    go(starts, hit, quick = false) {
      const q = []; const push = (n, f, k) => { if (n < 0 || n >= N || seen[n] === id) return false; seen[n] = id; from[n] = f; how[n] = k; q.push(n); return hit ? hit(n, k) : false; };
      for (const n of starts) if (push(n, -1, 0)) return n;
      for (let i = 0; i < q.length; i++) {
        const n = q[i], gx = n % GW, gy = n / GW | 0, pool = pools.length ? S.pool(gx, gy) : null, wet = pool && !slows(pool) ? pool : null; if (wet && burns(wet)) continue;
        if (wet) { const s = Math.round((wet.y0 + 27) / 4); for (let x = Math.ceil(wet.x0 / 4); x <= wet.x1 / 4; x++) if (S.free(x, s) && seen[s * GW + x] !== id) if (push(s * GW + x, n, 40)) return s * GW + x; }
        let edge = false;
        if (!wet || !S.free(gx, gy + 1)) for (const d of [-1, 1]) {
          let y = gy, k = 0; while (k < 3 && !S.free(gx + d, y)) { k++; y--; } if (k === 3) { edge = true; continue; }
          let drop = 0; while (drop < 4 && y < r1 && S.free(gx + d, y + 1)) { y++; drop++; } if (drop < 4) { if (S.bounce !== null && springy(gx + d, y) || T !== null && T[y * GW + gx + d]) { edge = true; continue; } if (push(y * GW + gx + d, n, 40)) return y * GW + gx + d; } else { edge = true; for (const f of d < 0 ? [-1, -3] : [-2, -4]) { const m = S.fly(gx, gy, f); if (push(m, n, f)) return m; } }
        }
        if (edge || wet || (gx & (quick ? 3 : 1)) === 0) for (let k = 0; k < FLIGHTS.length; k++) { if (quick && (k % 6 === 1 || k % 6 > 3) && k < 12) continue; if (S.ban && S.ban(n, k)) continue; const m = S.fly(gx, gy, k); if (push(m, n, k)) return m; }
      }
      return -1;
    },
    more(starts, hit) { return S.go(starts.filter(n => seen[n] !== id), hit); },
    been: n => seen[n] === id,
    /** the way that led to node n: [[node, how he got there: 40 on foot, 0..12 a jump, below 0 off an edge], ...] */
    path(n) { const l = []; for (; n >= 0; n = from[n]) l.push([n, how[n]]); return l.reverse(); },
    /** every step of the way that led to node n */
    trace(n, each) { for (let c = 0; n >= 0 && c < 400; c++) { const f = from[n], k = how[n]; each(n % GW, n / GW | 0); if (f >= 0 && k !== 40) S.fly(f % GW, f / GW | 0, k, each); n = f; } },
  };
  return S;
}

/** Where the water of a stream falls, as world.js lets it run: down to the first terrain, along it both ways, over the edges, at most three falls on. -> [x0, y0, x1, y1] in cells, one per fall */
function course(G, s, pools) {
  const falls = [], todo = [[s.x, s.y + 4, s.w, 0]], wet = (x, y) => pools.some(p => x * 4 + 2 > p.x0 && x * 4 + 2 < p.x1 && y * 4 + 2 > p.y0 && y * 4 + 2 < p.y1);
  while (todo.length && falls.length < 24) {
    const [x, y, w, depth] = todo.shift(), c0 = clamp(Math.round((x - w / 2) / 4), 0, GW - 1), c1 = clamp(Math.round((x + w / 2) / 4), c0 + 1, GW), cm = c0 + c1 >> 1, from = Math.max(0, y / 4 | 0); let r = from, pool = false;
    for (; r < GH; r++) { let n = 0; for (let c = c0; c < c1; c++) if (G[r * GW + c]) n++; if (n * 2 >= c1 - c0) break; if (pool = wet(cm, r)) break; } if (r <= from) continue; falls.push([c0, from, c1, r]); if (pool || r >= GH || depth > 3) continue;
    for (const d of [-1, 1]) {
      let c = cm - (d < 0 ? 1 : 0), row = r, edge = false; while (row < r + 4 && row < GH && !G[row * GW + c]) row++;
      for (let k = 0; k < 35; k++) { if (c < 0 || c >= GW) break; let q = row; if (G[(row - 1) * GW + c]) { q = row - 1; if (G[(q - 1) * GW + c]) q--; if (G[(q - 1) * GW + c]) break; } else while (q < row + 3 && q < GH && !G[q * GW + c]) q++; if (q === row + 3) { edge = true; break; } if (wet(c, q) || wet(c, q - 1)) break; row = q; c += d; }
      if (edge) { const v = Math.max(12, w * .6); todo.push([(c + (d < 0 ? 1 : 0)) * 4 + d * v / 2, row * 4, v, depth + 1]); }
    }
  }
  return falls;
}

// ---------------------------------------------------------------- what makes a stage's shaft: a table. `gen` in the stage's record (stages.js) comes over it.
// sections: which platforms, how wide, how steep, and `air`, the space left round the route before the clay begins (steady: how seldom it turns).
const GEN = {
  wall: {
    shaft: 3600,
    sections: {
      ledges: { mix: { ledge: 6, block: 1.4, isle: 1, shelf: 1.4 }, w: [130, 300], rise: [64, 86], air: 112 },
      curves: { mix: { arc: 3, ramp: 3, dip: 2, wave: 3, isle: 1.6 }, w: [120, 260], rise: [52, 84], air: 96 },
      cliffs: { mix: { shelf: 7, ledge: 2, isle: 1 }, w: [120, 240], rise: [62, 86], air: 80 },
      cavern: { mix: { isle: 4, shelf: 4, ledge: 1.5, ramp: 1, arc: 1 }, w: [110, 200], rise: [56, 84], air: 40 },
      isles: { mix: { isle: 7, block: 1 }, w: [110, 260], rise: [58, 84], air: 170 },
      stairs: { mix: { block: 4, ledge: 3, ramp: 1 }, w: [100, 180], rise: [56, 80], air: 88, steady: .93 },
    },
    drop: ['cavern', 'curves'], notFirst: 'cavern',      // what a simpler layout goes without, first and second; what no shaft begins with
    gap: 1, lift: 82, ramp: [100, 170],                  // how far apart platforms are; the most the last few rise each; how much a ramp climbs
    gates: { always: ['plug', 'build'], one: ['lid', 'plug', 'door'], maybe: ['door', .4], least: 2 }, plug: [170, 280], build: [168, 200],      // what he must eat, blast or build his way past; how thick, how high
    pond: .5, pondKind: 'water', bowls: { pond: ['bleach', ['bleach', .5]], none: ['water', 'bleach'] }, bowlRise: [48, 84], pools: null,      // chance of a pond at the bottom, the bowls further up when there is one and when there is none ([kind, chance]; ' small': a pan). pools: kinds for all of them in turn, where a bowl says '*'
    pan: 160,                                            // the least width of what is in a bowl
    mould: 1, veins: .032, patches: .34,                 // how much filling; how broad the tough veins are; share of the filling in the second colour
    flags: 4, streams: [3, 5], powerups: 1, hearts: 1, food: 36,      // powerups, hearts: 1 = all of them
    lamps: 10, lampColours: ['#ffcf96', '#ffd9a8', '#ffc890', '#fff0c4', '#ffb070', '#ffd2a0', '#ffc6b0'], roomLamp: '#ffd2a0', exitLamp: '#cfe6ff',
    shrooms: 0, slick: 0, drips: 0, lifts: 0,
    low: ['soap', 'soap', 'soap', 'drip'], instead: { low: ['soap', 'drip', 'sponge'], any: ['soap', 'sponge', 'bubble', 'drip'] },      // foes near the bottom; what comes where there is no place for the one that was drawn
    room: 'monkey', thrown: { 'Monkey dung': ['#2c1a10', '#3d2616', { tough: 99, fixed: true, inedible: true, shine: .9 }] },
    hints: {
      powerup: 'A power-up! It goes into a cannon: press Tab to look, and to change the order', move: 'A and D to move, Space or W to jump', aim: 'Aim with the mouse. Left button: first cannon. Right button: second',
      food: 'Food is fuel: hold E or the middle button to eat toward the cursor. It colours what comes out', nibble: 'Tap E to keep eating. Hold it to nibble',
      plug: 'No way round: hold E or the middle button and eat your way up, toward the cursor', tough: 'Tough clay in the way: chew through it, or blast it', plug2: 'Eat through, blast it or dissolve it: your choice', tough2: 'This clay is tough. Eating is slow: blasting or acid is quicker', build: 'Too high to jump: aim at your feet and poop a pile to climb on',
      foes: [['soap', 'Soap bites! Land on it, or shoot it', 200, 110, 20], ['bubble', 'Bubbles come after you. Shoot them, or land on them', 220, 180, 140], ['sponge', 'Sponges hop: run under, or land on them', 200, 120, 20], ['drip', 'That tap drips bleach. Wait for the drop, then go', 100, 0, 260]],
      pools: { water: 'You float: jump to climb out', bleach: 'Bleach burns. Hop across the stones' }, stream: 'Falling water pushes you down. Go round, dash through, or block it with poop',
      upstairs: 'Fill up. Something big lives upstairs', gone: 'When he is gone, jump into the light',
    },
  },
  sump: {      // the first level: broad ledges, small steps, soft filling
    sections: {
      ledges: { mix: { ledge: 7, block: .8, isle: 1, shelf: 1.2 }, w: [160, 310], rise: [54, 78], air: 122 },
      curves: { mix: { arc: 3, ramp: 2, dip: 3, wave: 3, isle: 1.2 }, w: [200, 320], rise: [48, 76], air: 104 },
      banks: { mix: { shelf: 6, ledge: 3, isle: 1 }, w: [150, 290], rise: [54, 78], air: 92 },
      grove: { mix: { isle: 5, ledge: 3, arc: 1 }, w: [140, 260], rise: [52, 78], air: 150 },
      stairs: { mix: { block: 2.5, ledge: 5, ramp: 1 }, w: [130, 230], rise: [52, 74], air: 98, steady: .93 },
    },
    drop: ['banks', 'curves'], notFirst: 'banks', gap: .85, lift: 78,
    gates: { always: ['plug', 'build'], one: null, maybe: ['plug', .3], least: 2 }, insist: true, plug: [110, 170], build: [150, 182],
    pond: 1, bowls: { pond: ['*', '*', '* small', '* small'], none: ['*', '*', '* small', '* small'] }, bowlRise: [44, 70], pan: 130,
    veins: .02, patches: .42, roomLamp: '#c8ffd4', exitLamp: '#ffe9cf',
    low: ['shroomling', 'shroomling', 'slimer'], instead: { low: ['shroomling', 'slimer'], any: ['shroomling', 'slimer', 'puff'] },
    room: 'mushroom', exitRight: true, thrown: {},      // exitRight: the way in on the left so the exit is not under the hearts (after 24 tries either way will do)
    hints: {
      foes: [['shroomling', 'A shroomling. Land on it, or shoot it', 200, 110, 20], ['puff', 'Spore puffs drift after you. Shoot them, or land on them', 220, 180, 140], ['slimer', 'Slimers hop: run under, or land on them', 200, 120, 20]],
      pools: { water: 'You float: jump to climb out', oil: 'Oil is slow going, but it does not hurt. Step into a big bubble and it carries you up' },
      plug: 'No way round, but mould is soft: hold E or the middle button and eat your way up, toward the cursor', stream: 'Falling water pushes you down. Go round, or dash through',
      shroom: 'Land on a mushroom: it throws you up. Hold jump to go higher', slick: 'Slime is slippery. You can eat it too: it colours your poop', gone: 'When it is down, jump into the light',
    },
  },
  boiler: {      // long catwalks from wall to wall, the gap now left, now right; big tanks; narrow chimneys between. Ash to dig in, coal in it
    sections: {      // storeys: laid by storey(), see there. big: share of storeys with a great tank in them. lane: how wide a chimney is
      floors: { storeys: true, big: .2, mix: { ledge: 4, block: 1.6, isle: 1 }, w: [112, 220], rise: [66, 88], air: 60 },
      tanks: { storeys: true, big: .75, mix: { tank: 5, ledge: 3, arc: 1 }, w: [170, 330], rise: [64, 88], air: 84 },
      chimney: { lane: 500, mix: { ledge: 4, block: 2, isle: 1.6, ramp: .8 }, w: [104, 176], rise: [60, 86], air: 34, steady: .6 },
    },
    drop: ['chimney', 'tanks'], notFirst: 'chimney', gap: 1, lift: 84, ramp: [90, 120], storeys: 4,      // storeys: the least number of catwalks in a shaft
    gates: { always: ['plug', 'build'], one: ['lid', 'plug'], maybe: ['plug', 0], least: 2 }, insist: true, plug: [140, 230], build: [162, 194],
    pond: 0, bowls: { pond: ['*', '*', '*'], none: ['*', '*', '*'] }, bowlRise: [48, 84],
    veins: .05, patches: .38, roomLamp: '#ffc27a', exitLamp: '#ffe9cf',
    fewer: { wisp: .4 },      // of these, that share is left out again in the top third (they come wherever there is no ground for the others)
    low: ['cinder', 'cinder', 'ember'], instead: { low: ['cinder', 'ember'], any: ['cinder', 'ember', 'wisp'] },
    room: 'stoker', exitRight: true, enough: 4.5e5, thrown: { 'Food coal': ['#2b2628', '#6a5a52', { rich: 3, shine: .6 }] },      // what his coals are made of once they are cold
    hints: {
      foes: [['cinder', 'A cinder bites! Land on it, or shoot it', 200, 110, 20], ['wisp', 'Wisps come after you. Shoot them, or land on them', 220, 180, 140], ['ember', 'Embers hop: run under, or land on them', 200, 120, 20]],
      pools: { water: 'You float: jump to climb out', boil: 'Boiling water burns. Hop across the stones' },
      plug: 'No way round, but ash is soft: hold E or the middle button and eat your way up, toward the cursor', tough: 'Coal in the way: chew through it, or blast it', tough2: 'Coal is hard. Eating is slow: blasting or acid is quicker',
      steam: 'Steam carries you up: step in when it blows, steer, step out', hot: 'Poop cools a hot pipe. Poop turns a valve.', valve: 'Poop turns a valve: its pipe goes cold, or its steam blows on',
      room: 'Poop in the flues to choke his fire.', gone: 'When he is out, jump into the light',
    },
  },
  laundry: {      // two towers of machines up the sides, washing slung across the room between them: he goes up a pile, over on the sheets, up the other tower, and back. Foam to dig in, bars of soap in it
    sections: {      // sling: by sling(), see there. pile, high: how often he goes up a pile of towels, and further up the same tower, before he goes across
      sheets: { storeys: true, sling: true, pile: .4, high: .6, mix: { sheet: 4, machine: 2, stack: 2, basket: 1 }, w: [130, 380], rise: [46, 80], air: 142 },
      towers: { storeys: true, sling: true, pile: .85, high: 1, mix: { stack: 4, machine: 3, basket: 2, sheet: 1 }, w: [120, 240], rise: [50, 82], air: 92 },
      piles: { mix: { stack: 5, basket: 3, machine: 2, stairs: 2, sheet: 2.5, block: 1 }, w: [104, 300], rise: [52, 82], air: 74 },
    },
    drop: ['piles'], notFirst: 'piles', gap: .95, lift: 82, ramp: [104, 124], storeys: 5, sheets: true,      // storeys: the least number of sheets in a shaft
    gates: { always: ['plug', 'build'], one: ['lid', 'plug'], maybe: ['plug', 0], least: 2 }, insist: true, plug: [150, 240], build: [164, 196],
    pond: 0, hill: .3, footing: 6, bowls: { pond: ['*', '*', '*'], none: ['*', '*', '*'] }, bowlRise: [48, 82],      // hill: how hilly the floor is, against the wall stage's; footing: the least level ground, in cells to each side, that somebody on foot is put on (13 where it is left out)
    veins: .042, patches: .4, roomLamp: '#eaf6ff', exitLamp: '#fff4dc',
    low: ['sock', 'sock', 'iron'], instead: { low: ['sock', 'iron'], any: ['sock', 'iron'], last: ['moth'] },
    fewer: { moth: .3 }, room: 'washer', exitRight: true, enough: 4.5e5, thrown: { 'Food sock': ['#e8483f', '#fff2e2', { rich: 3 }] },      // the laundry it spits
    hints: {
      foes: [['sock', 'Odd socks bite! Land on one, or shoot it', 200, 110, 20], ['moth', 'Moths come after you. Shoot them, or land on them', 220, 180, 140], ['iron', 'Irons hop: run under, or land on them', 200, 120, 20]],
      plug: 'No way round, but foam is soft: hold E or the middle button and eat your way up, toward the cursor', tough: 'Hard soap in the way: chew through it, or blast it', tough2: 'Soap is hard. Eating is slow: blasting or acid is quicker',
      line: 'You can walk along a washing line. Jump as it springs back to go higher. Down drops you through', chute: 'Press Up in front of the washer door. It throws you out further up', belt: 'A belt carries you along', slick: 'Soap is slippery',
      room: 'Poop in its door when it opens. It hates a dirty wash.', gone: 'When it is done, jump into the light',
    },
  },
};
GEN.drain = {      // cutlery and crockery jammed across a pipe, all of it at a slant; the pipe bends, and widens round its two grease traps. Leftovers of six colours to dig in, bones in them
  sections: {
    cutlery: { mix: { fork: 9, stick: 2.4, spoon: 3, plate: 1.4, cap: .4 }, w: [250, 490], rise: [44, 76], air: 104 },
    crockery: { mix: { plate: 5, spoon: 2.4, fork: 1.6, cap: .8, dip: 1.4, arc: .4, ramp: 1 }, w: [190, 400], rise: [44, 78], air: 92 },
    leftovers: { mix: { cap: 3, stick: 2.4, block: 1.6, wave: 1.4, fork: 1, plate: 1 }, w: [90, 330], rise: [50, 80], air: 58 },
  },
  drop: ['leftovers'], notFirst: 'leftovers', gap: .95, lift: 80, ramp: [90, 150], tilt: true, again: 9, pipe: 900,      // tilt: the pieces of TILTS go up to one side; again: how often a stretch may be laid again (here that is quick, and one that works is rare); pipe: how wide the pipe is, in px (0: as wide as the picture)
  gates: { always: ['plug', 'build'], one: ['lid', 'plug'], maybe: ['plug', 0], least: 2 }, insist: true, plug: [150, 240], build: [160, 192],
  pond: 0, hill: .8, footing: 4, lastShare: .42, bowls: { pond: ['* trap', '*', '* trap'], none: ['* trap', '*', '* trap'] }, bowlRise: [46, 82],
  mould: 1.3, motley: true, veins: .036, patches: .5, roomLamp: '#cfe6ff', exitLamp: '#fff0d0',      // motley: the filling is in every colour there is, not two
  low: ['roach', 'roach', 'meatball'], instead: { low: ['roach', 'meatball'], any: ['roach', 'meatball'], last: ['fly'] },      // lastShare: how many of all there may be of the kind that comes last
  fewer: { fly: .25 }, room: 'shark', exitRight: true, enough: 9e9, bound: 5e5, thrown: { Tooth: ['#fbf6e6', '#ffffff', { tough: 3, shine: .7 }], 'Food noodle': ['#f3e2b0', '#fff6dc', { rich: 2 }] },
  hints: {
    foes: [['roach', 'Roaches bite, and they are quick! Land on one, or shoot it', 200, 110, 20], ['fly', 'Flies come after you. Shoot them, or land on them', 220, 180, 140], ['meatball', 'Meatballs hop: run under, or land on them', 200, 120, 20]],
    pools: { water: 'You float: jump to climb out', grease: 'Grease is slow going, but it does not hurt' },
    plug: 'No way round, but leftovers are soft: hold E or the middle button and eat your way up, toward the cursor', tough: 'Bones in the way: chew through them, or blast them', tough2: 'Bone is hard. Eating is slow: blasting or acid is quicker',
    rope: 'Press Up to climb a noodle. Jump lets go. You can eat it too', blade: 'The edge of a knife is sharp. The handle is safe', surge: 'Somebody upstairs is doing the dishes: when it gurgles, wait', slick: 'Grease is slippery',
    room: 'Its teeth are its health. Poop in its mouth when it opens wide.', gone: 'When it is done for, jump into the light',
  },
};
GEN.bath = {      // big smooth porcelain: he stands in the bottoms of curves; tiled alcoves in the walls, the only flat ground and the best shelter from the flush. The soil pipe below, the tiled room above
  sections: {
    porcelain: { mix: { sweep: 7, dip: 2, wave: 2, soap: 1, rollp: .6, arc: .6 }, w: [220, 760], rise: [58, 90], air: 118 },
    tiles: { mix: { soap: 3, brush: 1.6, rollp: 1.4, ledge: .4, sweep: 3, dip: 1.4, wave: 1 }, w: [130, 620], rise: [54, 84], air: 96 },
    toys: { mix: { rollp: 3, soap: 3, brush: 2.4, floatb: 1.6, wave: 1.4, sweep: 2 }, w: [120, 620], rise: [54, 84], air: 62 },
  },
  drop: ['toys'], notFirst: 'toys', gap: .95, lift: 80, ramp: [90, 150], again: 12, pipe: 1010, mouth: 900, nook: 270, plain: 'soap', grand: ['sweep', 'sweep', 'wave', 'sweep', 'dip'], grandly: .9,      // plain: what is laid where nothing else fits. mouth: over the last so many px the pipe opens out into the room; nook: after so many px he gets an alcove
  gates: { always: ['plug', 'build'], one: ['lid', 'plug'], maybe: ['plug', 0], least: 2 }, insist: true, plug: [150, 240], build: [160, 192],
  pond: 0, hill: .8, footing: 5, bowls: { pond: ['*', '*', '*'], none: ['*', '*', '*'] }, bowlRise: [46, 82],
  mould: 1.1, motley: true, veins: .036, patches: .5, roomLamp: '#eaf6ff', exitLamp: '#fff6dc',
  low: ['roll', 'roll', 'plunger'], instead: { low: ['roll', 'plunger'], any: ['roll', 'plunger'], last: ['spray'] },
  fewer: { spray: .3 }, room: 'hand', exitRight: true, enough: 9e9, bound: 5e5, thrown: {},
  hints: {
    foes: [['roll', 'Rolls roll at you. Jump over them, or shoot them', 200, 110, 20], ['spray', 'It smells of flowers, and it stings: shoot it from afar', 220, 180, 140], ['plunger', 'Plungers hop. Run under, or land on them', 200, 120, 20]],
    pools: { water: 'You float: jump to climb out', blue: 'Toilet cleaner burns: use the stones' },
    plug: 'No way round, but wet paper is soft: hold E or the middle button and eat your way up, toward the cursor', tough: 'Limescale in the way: chew through it, or blast it', tough2: 'Limescale is hard. Eating is slow: blasting or acid is quicker',
    flush: 'When it rumbles, somebody flushes: get under something!', nook: 'Under a roof the flush cannot reach you', slick: 'Wet porcelain is slippery',
    room: 'It hates dirty fingers. Poop on all five.', gone: 'When it is done for, jump into the light',
  },
};
const TILTS = { fork: 1, spoon: 1, plate: 1, stick: 1 }, ends = q => { const at = x => { for (let y = 0; y < q.h; y++) if (q.mask[y * q.w + x]) return y; return q.h; }; return Math.abs(Math.min(at(q.x0 + 2), at(q.x0 + 4)) - Math.min(at(q.x1 - 3), at(q.x1 - 5))) * 4; };      // how much higher one end of a piece is than the other, in px
// ROUND 11: a layout of its own for a stage (stage.layout in stages.js; built in layouts.js). Its numbers come over the stage's row of GEN and over its record; tune.gen.classic leaves all of it out: the first layout, cell for cell.
const LAID = {
  maze: {      // storeys of long catwalks right across the room; ash in what is walled off
    sections: { maze: { mix: { ledge: 1 }, w: [112, 220], rise: [66, 84], air: 46 } }, storeys: 0, bound: 1.2e6, hill: .35, third: ['door', 'door', 'lid'], build: [168, 186], plug: [140, 190], mould: 1.1,
    fill: .262, thin: 1, cracks: 1, stubs: .5, rides: 3,      // technique: share of steps up no wider than his feet; of floors with a gap to jump; of those gaps with a stub in the middle; storeys where only steam goes up
    hints: { steam: 'Steam carries you up a floor: step in when it blows, steer, step out', hot: 'Poop cools a hot pipe. Poop turns a valve. Down here a pipe is a door' },
  },
  bubbles: {      // open air, few things to stand on, bubbles that carry him far
    sections: { bubbles: { mix: { ledge: 1 }, w: [112, 220], rise: [66, 84], air: 420 } }, pipe: 0, mouth: 0, pond: 1, hill: .5, build: [168, 186], plug: [150, 200], mould: 1, fill: .186, rides: 3, scant: .6, lastShare: .5,
    hints: { bubble: 'A bubble carries you. Steer it, and jump out at the top. None comes when a flush is near' },
  },
  towers: {      // thin columns with skinny tops, pegs up their sides, air between
    sections: { towers: { mix: { ledge: 1 }, w: [112, 220], rise: [66, 84], air: 330 } }, storeys: 0, bound: 1.2e6, sheets: false, hill: .3, build: [168, 186], plug: [150, 200], mould: 1, fill: .13, extra: 9, lastShare: .6, scant: .6,
    hints: { peg: 'Small steps: land, stop, then jump. A run-up takes you further' },
  },
  goo: {      // clogged: great masses of leftovers with cutlery in them, and the way up is eaten
    sections: { goo: { mix: { ledge: 1 }, w: [112, 220], rise: [66, 84], air: 60 } }, tilt: true, pipe: 0, hill: .5, build: [168, 186], plug: [280, 320], mould: 1, fill: .38, most: 9, knives: 1, nests: 4, bound: 4e5, near: 330, deep: 214, enough: 9e9, firmly: .25, lastShare: .5,
    hints: { crack: 'A crack leads up through the clog: hop up its steps. Or eat your own way, all of it is soft', nest: 'Something lives in there. It smells you and eats its way to you: its tunnel is yours afterwards', bridge: 'The bridge is food too. Eat straight ahead, not down' },
  },
};
const BUILD = { maze, towers, bubbles, goo };
export const laid = new Map(), staged = (stage, tune) => { if (!stage.layout || stage.laid || tune?.gen?.classic) return stage; if (!laid.has(stage)) { const L = stage.layout; laid.set(stage, { ...stage, gen: { ...stage.gen, ...L.gen }, foes: { ...stage.foes, ...L.foes }, falls: { ...stage.falls, ...L.falls }, laid: L.kind, plain: stage }); } return laid.get(stage); };      // the record a level is made by, and carries
/** all the numbers for a stage: the wall's, its own row of the table over them, its record's over that, and the developer's (tune.gen) over all */
const genOf = (stage, tune) => { const own = { ...GEN[stage.id], ...LAID[stage.laid] }, g = { ...GEN.wall, ...own, ...stage.gen, ...tune?.gen }; g.hints = { ...GEN.wall.hints, ...GEN[stage.id]?.hints, ...own.hints, ...stage.gen?.hints }; g.laid = stage.laid; return g; };
/** where each kind of foe is put: on a ledge it can walk, on one with room to hop, in the air, under a roof. A kind that is not here walks */
const BERTH = { soap: 'walk', shroomling: 'walk', sponge: 'hop', slimer: 'hop', bubble: 'air', puff: 'air', drip: 'roof', cinder: 'walk', ember: 'hop', wisp: 'air', sock: 'walk', iron: 'hop', moth: 'air', roach: 'walk', meatball: 'hop', fly: 'air', roll: 'walk', plunger: 'hop', spray: 'air' }, berth = k => BERTH[k] || 'walk';
const colour = c => (typeof c === 'string' ? hex(c) : c).map(lin);

const ROOM = 1200;               // px of the boss's room on top of the climb: this number is only here, everybody else reads level.arena and level.H
/** the side walls: courses of brick */
function bricks(G, GH, { rnd, pick, J, n1, M }) { for (const s of [0, 1]) {let y = 0, m = -1; while (y < GH) { const h = 20 + rnd() * 34 | 0; let k = pick(M.side); if (k === m) k = M.side[(M.side.indexOf(k) + 1) % M.side.length]; m = k; const lump = J(3); for (let j = 0; j < h && y < GH; j++, y++) { const e = Math.sin(Math.min(1, Math.min(j + .5, h - j - .5) / 6) * 1.57), w = 8 + 2 * e + lump * e + 2.2 * n1(s * 40, y / 34) * e | 0; for (let x = 0; x < w; x++) G[y * GW + (s ? GW - 1 - x : x)] = k; } } } }
/** a level's materials: the platforms' looks, then its own choice of clays. M = their ids by what they are for */
function palette(kit, pick, shuffle) {
  const materials = [null, POO], give = m => materials.push(m) - 1, looks = kit.looks.map(give), softs = kit.pal.mould?.length ? [...shuffle(kit.pal.mould).slice(0, 1), ...shuffle([...kit.pal.soft, ...kit.pal.mould.slice(1)])] : shuffle(kit.pal.soft), M = { soft: give(softs[0]), soft2: give(softs[1 % softs.length]), tough: give(pick(kit.pal.coal || kit.pal.tough)), hang: give(pick(kit.pal.hang)), side: shuffle(kit.pal.side).map(give), floor: give(pick(kit.pal.floor)), food: {} };
  for (const k of FOODS_USED) M.food[k] = give(kit.pal.food[k]); const own = (kit.own || []).map(give); for (const [k, name] of [['hot', 'Hot pipe'], ['cold', 'Cold pipe'], ['iron', 'Iron']]) { const i = (kit.own || []).findIndex(m => m.name === name); if (i >= 0) M[k] = own[i]; } kit.looks.forEach((l, i) => { if (l.name.startsWith('Sheet')) (M.pegs ||= [])[i] = give({ ...l, name: l.name + ' corner', tough: 6, fixed: true }); });      // cloth is held up by its corners alone: bite it off there and it falls
  return { materials, looks, M, own };
}
/** what the boss throws, what falls into his room, and what shuts its door; returns the id of the lid */
const TREATS = { banana: ['#f2cf4a', '#fff0b8'], coconut: ['#6b4428', '#f7f1e6'], boot: ['#8a4b2c', '#c98a58'], fish: ['#7fa6b8', '#f0a58c'], pie: ['#d99a4e', '#a3324a'], melon: ['#3f9a4c', '#ff5a6e'], cake: ['#ff9cc4', '#fff0d0'], ham: ['#e8788a', '#ffd9cf'] };
function extras(materials, thrown = GEN.wall.thrown) {
  const mat = (name, a, b, over) => materials.push({ name, skin: hex(a), flesh: hex(b), flesh2: mix(hex(b), hex(a), .5), tough: 1, fixed: false, art: false, shine: .3, ...over }) - 1; for (const k in thrown) mat(k, ...thrown[k]);
  for (const k of BOSS_FOODS) mat('Food ' + k, ...(TREATS[k] || TREATS.pie), { rich: 3 }); for (const k of FEASTS) mat('Food ' + k, ...(TREATS[k] || TREATS.cake), { rich: 5 }); return mat('Arena lid', '#3a4a58', '#22303c', { tough: 99, fixed: true, inedible: true, shine: .7 });
}
/** a piece of the kit put down in a grid, where nothing is yet (so a wall stays whole): its middle at px x, its highest line at px y */
function place(G, stamps, looks, p, x, y, flip, own, over) {   // own: the ids of the kit's own materials, for mushrooms and slime; over(id): lay it over the cells for which this is true, and only there
  const gx = Math.round(x / 4 - p.w / 2 + (p.w - p.x0 - p.x1) / 2 * (flip ? -1 : 1)), gy = Math.round(y / 4) - p.line; let x0 = GW, x1 = 0; for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) if (p.mask[j * p.w + (flip ? p.w - 1 - i : i)]) { const X = gx + i, k = (gy + j) * GW + X; if (X < 0 || X >= GW || k < 0 || k >= G.length || (over ? !over(G[k]) : G[k])) continue; G[k] = p.part ? own[p.part[j * p.w + (flip ? p.w - 1 - i : i)] - 1] : looks[p.look]; x0 = Math.min(x0, X); x1 = Math.max(x1, X + 1); }
  stamps.push({ p, gx, gy, flip }); return { kind: p.kind, x0: x0 * 4, x1: x1 * 4, y: Math.round(y / 4) * 4 };
}
const REST = 120, SOFA = 640;   // the rest: its height under the arena's floor, its least width
function attempt(kit, seed, no, simple, g, stage) {   // simple: no caverns, two gates instead of three or four; 2: no curves either; it nearly always works out
  const rnd = mulberry(Math.imul(seed | 0, 2654435761) + no * 7919 | 0); for (let i = 0; i < 5; i++) rnd();
  const R = (a, b) => a + rnd() * (b - a), J = a => (rnd() * 2 - 1) * a, pick = l => l[rnd() * l.length | 0], shuffle = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const weigh = o => { let s = 0; for (const k in o) s += o[k]; s *= rnd(); for (const k in o) if ((s -= o[k]) <= 0) return k; return Object.keys(o)[0]; };
  const n1 = noise2(rnd), n2 = noise2(rnd), n3 = noise2(rnd), n4 = noise2(rnd), G = new Uint8Array(N), C = climber(G), stamps = [], pads = [], gates = [], pools = [], quiet = [], noFill = new Uint8Array(N), route = new Uint8Array(N);

  // ---- materials: the platforms' looks, then this level's own choice of clays
  const { materials, looks, M, own } = palette(kit, pick, shuffle); C.bounce = springs(materials);
  if (g.motley) { M.motley = [M.soft, M.soft2]; for (const m of shuffle(kit.pal.mould)) if (!materials.some(q => q && q.name === m.name)) M.motley.push(materials.push(m) - 1); }
  const favourites = shuffle(looks.map((_, i) => i)).slice(0, Math.max(2, looks.length - 1));

  // ---- the shell: brick courses at the sides, the ceiling, the floor with its hills and sometimes a pond
  const spawnLeft = rnd() < .5;
  bricks(G, GH, { rnd, pick, J, n1, M });
  G.fill(M.floor, 0, 2 * GW);   // the underside of the arena's floor
  const pond = rnd() < g.pond, pondX = spawnLeft ? R(700, 900) : R(380, 580), pondW = R(190, 240), hill = R(40, 90) * (g.hill ?? 1), ground = new Int16Array(GW), shore = FLOOR - 4;
  for (let x = 0; x < GW; x++) {
    const X = x * 4, away = spawnLeft ? X - 300 : 980 - X, e = clamp(away / 200, 0, 1); let y = FLOOR - e * hill * n1(X / 150, 7) * 1.5;
    if (pond) { const d = Math.abs(X - pondX) / pondW, near = clamp((1.7 - d) / .5, 0, 1); y += (shore - y) * near; if (d < 1) { const t = clamp((1 - d) / .5, 0, 1); y += 84 * t * t * (3 - 2 * t); } }
    // the floor itself is tough, but it wears a coat of soft clay: whoever comes down with an empty gut can always fill it here
    const coat = Math.round(e * (5 + 9 * n2(X / 120, 3)) * (pond ? clamp((Math.abs(X - pondX) - pondW) / 60, 0, 1) : 1)); ground[x] = Math.round(y / 4); for (let g = ground[x]; g < GH; g++) if (!G[g * GW + x]) G[g * GW + x] = g < ground[x] + coat ? M.soft2 : M.floor;
  }
  if (pond) pools.push(pondOf(pondX, Math.round(shore / 4), g.pools ? g.pools[0] : g.pondKind));
  /** the liquid in the hollow round x whose rim is at row `rim` */
  function pondOf(x, rim, kind) { const s = rim + 4; let a = x >> 2, b = a, deep = s; while (!G[s * GW + a - 1]) a--; while (!G[s * GW + b]) b++; for (let q = a; q < b; q++) { let g = s; while (g < GH - 1 && !G[g * GW + q]) g++; deep = Math.max(deep, g); } return { x0: a * 4, x1: b * 4, y0: s * 4, y1: deep * 4, kind }; }
  const spawn = { x: spawnLeft ? 150 : VW - 150, y: 0 }; spawn.y = ground[spawn.x >> 2] * 4;

  // ---- laying platforms. A pad: { x0, x1 (px), top: Int16Array of rows by column (or -1) }
  const padOf = (x0, x1, rowAt, over) => { const top = new Int16Array(GW).fill(-1); let y = GH; for (let x = Math.max(0, x0 >> 2); x < Math.min(GW, x1 >> 2); x++) { const r = rowAt(x); if (r >= 0) { top[x] = r; y = Math.min(y, r); } } return { x0, x1, top, y: y * 4, ...over }; };
  const on = (p, n) => { const gx = n % GW, gy = n / GW | 0; for (let x = gx - 2; x <= gx + 2; x++) if (x >= 0 && x < GW && p.top[x] >= 0 && Math.abs(p.top[x] - gy) <= 2) return true; return false; };
  const starts = p => { const l = []; for (let x = HW; x < GW - HW; x++) if (p.top[x] >= 0) for (let y = p.top[x] - 3; y <= p.top[x] + 1; y++) if (C.stands(x, y)) { l.push(y * GW + x); break; } return l; };
  /** can he get from pad a to pad b? */
  const joins = (a, b) => { const y0 = (Math.min(a.y, b.y) >> 2) - 48, y1 = Math.max(a.low || a.y, b.y) / 4 + 14 | 0; C.look(y0, y1, pools); const s = (a.here || starts(a)).filter(n => C.stands(n % GW, n / GW | 0)); if (s.length < 3) return false; const away = n => { const x = (n % GW) * 4; return x < b.x0 ? b.x0 - x : x > b.x1 ? x - b.x1 : Math.min(x - b.x0, b.x1 - x); }; s.sort((p, q) => away(p) - away(q)); /* where he would jump from comes first: it saves half the work */ let good = 0; const n = C.go(s, (n, k) => on(b, n) && (k === 40 && b.kind === 'lip' || k !== 40 && ++good > (b.few ?? 4)), true); if (n < 0) return false; /* five landings: not just one lucky jump (few: a peg with a wall behind it has room for fewer) */ if (g.again) { b.way = []; C.trace(n, (x, y) => b.way.push(x, y)); } b.here = along(b, n); return b.here.length > 6; };
  /** the part of pad p he can walk to from node n: only from there does the way go on */
  const along = (p, n) => { const l = []; let gx = n % GW, gy = n / GW | 0, k = 0; while (k++ < 4 && !C.stands(gx, gy)) gy++; if (!C.stands(gx, gy)) return l; l.push(gy * GW + gx); for (const d of [-1, 1]) { let x = gx + d, y = gy; for (; ; x += d) { let hit = false; for (const e of [0, -1, 1, -2, 2]) if (C.stands(x, y + e)) { y += e; hit = true; break; } if (!hit || !on(p, y * GW + x)) break; l.push(y * GW + x); } } return l; };
  const clear = (x0, y0, x1, y1) => { for (let y = Math.max(0, y0); y < Math.min(GH, y1); y++) for (let x = Math.max(0, x0); x < Math.min(GW, x1); x++) if (G[y * GW + x]) return false; return true; };
  function stamp(p, x, y, flip, keep) {   // the middle of the piece at px x, its highest line at px y. keep: only where nothing is yet
    const gx = Math.round(x / 4 - p.w / 2), gy = Math.round(y / 4) - p.line, m = looks[p.look], peg = M.pegs && M.pegs[p.look], s = { p, gx, gy, flip }, top = [];
    for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) if (p.mask[j * p.w + (flip ? p.w - 1 - i : i)]) { const X = gx + i, Y = gy + j; if (X >= 0 && X < GW && Y >= 0 && Y < GH && !(keep && G[Y * GW + X])) { G[Y * GW + X] = peg && (i < p.x0 + 5 || i >= p.x1 - 5) ? peg : m; if (top[X] == null) top[X] = Y; } }
    stamps.push(s); return top;
  }
  const fits = (p, x, y, flip, foot = 4) => {   // nothing in the way of the piece, room to stand on it, and a little air round it
    const gx = Math.round(x / 4 - p.w / 2), gy = Math.round(y / 4) - p.line; for (let i = p.x0; i < p.x1; i += 2) { let a = -1, b = 0; for (let j = 0; j < p.h; j++) if (p.mask[j * p.w + (flip ? p.w - 1 - i : i)]) { if (a < 0) a = j; b = j; } if (a >= 0) for (let j = gy + a - 16; j < gy + b + foot; j++) if (j >= 0 && G[j * GW + gx + i]) return false; } return true; };
  /** an alcove in the side wall (R9.3): open to the shaft, he stands on its floor, its roof keeps the flush off. null: none is near enough to jump into */
  function nook(rise, only) {      // only: the side it has to be on
    const a = last(); for (const side of only ? [only] : rnd() < .5 ? [-1, 1] : [1, -1]) for (let t = 0; t < 3; t++) {
      const gap = q => side < 0 ? a.x0 - LEFT + 8 - (q.x1 - q.x0) * 4 : RIGHT + 8 - (q.x1 - q.x0) * 4 - a.x1, l = PIECES.alcove.filter(q => gap(q) > 22 && gap(q) < 104 * g.gap); if (!l.length) continue;
      const q = pick(l), w = (q.x1 - q.x0) * 4, mid = q.x0 + q.x1 >> 1; let f = q.h - 1; while (f > 0 && !q.mask[f * q.w + mid]) f--; while (f > 0 && q.mask[f * q.w + mid]) f--; f++; const y = a.y - rise * R(.8, 1), roof = Math.round(y / 4) - f + q.line; if (roof * 4 < TOP + 40) continue;
      const cx = side < 0 ? LEFT - 8 + w / 2 : RIGHT + 8 - w / 2, X = cx - ((q.x0 + q.x1) / 2 - q.w / 2) * 4 * (side > 0 ? -1 : 1), gx = Math.round(X / 4 - q.w / 2); let bad = lids(q, X, roof * 4, side > 0); for (let j = 0; j < q.h && !bad; j++) for (let i = q.x0; i < q.x1; i++) { const c = gx + (side > 0 ? q.w - 1 - i : i); if (c < (only ? 18 : 13) || c > GW - (only ? 19 : 14)) continue; if (G[(roof - q.line + j) * GW + c]) { bad = true; break; } } if (bad) continue;
      const r0 = Math.max(0, roof - 4), r1 = Math.min(GH, roof + q.h + 4), was = G.slice(r0 * GW, r1 * GW), ns = stamps.length, undo = () => { G.set(was, r0 * GW); stamps.length = ns; return null; }; stamp(q, X, roof * 4, side > 0);
      const x0 = side < 0 ? LEFT + 36 : cx - w / 2 + 2, x1 = side < 0 ? cx + w / 2 - 2 : RIGHT - 36, p = padOf(x0, x1, x => { let k = roof + 12; while (k < r1 && !G[k * GW + x]) k++; return k < r1 ? k : -1; }, { kind: 'alcove', dir: -side }); p.low = Math.max(...p.top) * 4;
      if (!joins(a, p) || !stillOpen(.72)) { undo(); continue; } C.look((p.y >> 2) - 20, (p.low >> 2) + 8, pools); p.room = starts(p).length; p.undo = () => { undo(); pads.pop(); }; pads.push(p); return p;
    } return null;
  }
  /** would it hang so low over one of the last platforms that little of that is left to stand on, or in the way of the jumps that lead there? (stillOpen() finds that out too, at a hundred times the cost) */
  const BODY = [[-4, -1], [4, -1], [0, -7], [-4, -13], [4, -13]], lids = (p, x, y, flip) => { const gx = Math.round(x / 4 - p.w / 2), gy = Math.round(y / 4) - p.line; for (const q of pools) for (let X = Math.max(q.x0 >> 2, gx), e = Math.min(q.x1 >> 2, gx + p.w); X < e; X += 2) { const i = X - gx; let air = 44; if (g.nook) { if (X < (q.x0 >> 2) + 13 || X > (q.x1 >> 2) - 14) air = 76; else for (let k = -6; k <= 6; k += 3) if (G[((q.y0 >> 2) + 1) * GW + X + k]) air = 100; }      // more of it over a stepping stone, and where he climbs out
      for (let j = Math.max(0, (q.y0 - air >> 2) - gy); j < Math.min(p.h, (q.y1 >> 2) - gy); j++) if (p.mask[j * p.w + (flip ? p.w - 1 - i : i)]) return true; }      // over a pool he needs air to wade in
    for (let k = pads.length - 1; k > 0 && k > pads.length - 4; k--) { const a = pads[k]; let n = 0, shut = 0; for (let X = a.x0 >> 2; X < a.x1 >> 2; X += 2) { const t = a.top[X]; if (!(t >= 0)) continue; n++; const i = X - gx; if (i < 0 || i >= p.w) continue; for (let j = Math.max(0, t - 14 - gy); j < Math.min(p.h, t - gy + 2); j++) if (p.mask[j * p.w + (flip ? p.w - 1 - i : i)]) { shut++; break; } } if (shut > n * .27) return true;
    if (a.way && !(g.nook && (a.pool || a.kind === 'alcove'))) for (let q = 0; q < a.way.length; q += 2) for (const [u, v] of BODY) { const i = a.way[q] + u - gx, j = a.way[q + 1] + v - gy; if (i >= 0 && i < p.w && j >= 0 && j < p.h && p.mask[j * p.w + (flip ? p.w - 1 - i : i)]) return true; } } return false; };
  const PIECES = {}; for (const p of kit.pieces) (PIECES[p.kind === 'stack' && p.x1 - p.x0 > 50 ? 'stairs' : p.kind] ||= []).push(p);      // stairs: a pile of towels in three steps, that goes up to one side as a ramp does
  let style = favourites; const piece = (kind, w) => { let l = PIECES[kind].filter(p => style.includes(p.look)); if (!l.length) l = PIECES[kind]; if (w) { const d = Math.min(...l.map(p => Math.abs((p.x1 - p.x0) * 4 - w))); l = l.filter(p => Math.abs((p.x1 - p.x0) * 4 - w) < d + 30); } return pick(l); };
  const kindsHere = k => PIECES[k] || k === 'shelf' || k === 'isle' ? k : 'ledge', last = () => pads[pads.length - 1];

  /** where a platform w wide can go so that it is up and to the side of pad a; returns its left edge, or null */
  let lane = null, hug = 0, hugs = 540;      // [left, right]: a narrower shaft for a while; hug: keep to this side (a trap as wide as half the picture needs him well to one side of it)
  function spot(a, w, rise, dir) {
    const [LEFT, RIGHT] = lane || SIDES, reach = (a.kind === 'alcove' ? 74 : rise > 74 ? 104 : rise > 50 ? 128 : 146) * g.gap;
    for (const d of [dir, -dir]) { const gap = R(28, reach), x0 = d > 0 ? a.x1 + gap : a.x0 - gap - w; if (x0 >= LEFT + 6 && x0 + w <= RIGHT - 6) return [x0, d]; }
    for (const d of [dir, -dir]) { const out = R(76, 130), x0 = d > 0 ? a.x1 - out - w : a.x0 + out; if (x0 >= LEFT + 6 && x0 + w <= RIGHT - 6) return [x0, -d]; }   // over it, leaving him room to jump up past its edge
    return null;
  }
  /** the pipe at height y: [left, right] in px. It wanders */
  const bend = g.pipe ? [R(0, 90), R(0, 90)] : null, pipeAt = y => { const c = VW / 2 + 260 * (n4(y / 620 + bend[0], bend[1]) - .5), w = g.pipe / 2 + (g.mouth ? Math.max(0, 1 - y / g.mouth) * 330 : 0); return [c - w, c + w]; };
  const wavy = (n, k) => { const o = rnd() * 99; return x => n(x / k + o, o * 1.7); };
  /** try one platform; undo it if he cannot get there, or can no longer get along the last stretches */
  function lay(kind, w, rise, dir, extra = {}) {
    const a = last(), y = Math.round((a.y - rise) / 4) * 4, TOP = extra.top || 284; let x0, x1, top, p = null, q = null, r0 = Math.max(0, (y >> 2) - 60), r1 = Math.min(GH, (y >> 2) + 90); if (y < TOP - 4) return null;
    const was = G.slice(r0 * GW, r1 * GW), ns = stamps.length, np = pools.length, undo = () => { G.set(was, r0 * GW); stamps.length = ns; pools.length = np; return null; };
    if (kind === 'shelf') {
      const left = dir < 0, tip = left ? a.x0 - R(30, 105) : a.x1 + R(30, 105), over = left ? a.x1 - R(80, 130) : a.x0 + R(80, 130), len = left ? tip - LEFT : RIGHT - tip; let e = len >= 130 ? tip : over; const L = left ? e - LEFT : RIGHT - e; if (L < 130 || L > 640) return null;
      const T = R(90, 230), f = wavy(n1, R(90, 170)), g = wavy(n2, 70), amp = R(14, 66); x0 = left ? LEFT : e; x1 = left ? e : RIGHT;
      top = []; for (let x = x0 >> 2; x < x1 >> 2; x++) {
        const u = (left ? x1 - x * 4 : x * 4 - x0) / L, lip = Math.min(1, u * L / 26), Y = y + amp * f(x * 4) + 10 * (1 - lip) ** 2, t = (26 + (T - 26) * Math.min(1, u * 1.3) ** .9 * (.45 + .9 * g(x * 4))) * (.55 + .45 * lip);
        let r = Math.round(Y / 4), b = Math.round((Y + t) / 4), k = r; while (k < GH - 1 && k < b + 32 && !G[k * GW + x]) k++; if (k < b + 32) b = Math.max(r + 5, k - 32); if (k < r + 24) { if (x > 14 && x < GW - 14) return undo(); continue; }
        for (let j = r; j < b; j++) if (!G[j * GW + x]) G[j * GW + x] = M.soft; top[x] = r;
      }
    } else {
      if (kind === 'isle') w = Math.max(w, 110) * R(1, 1.7); q = kind === 'isle' ? null : extra.piece || piece(kind, w); if (q) w = (q.x1 - q.x0) * 4; const s = extra.edge != null ? [dir > 0 ? extra.edge : extra.edge - w, dir] : spot(a, w, extra.up ?? rise, dir); if (!s || extra.only && s[1] !== dir) return null; x0 = s[0]; x1 = x0 + w;      // edge: it begins there and goes on in the direction dir
      if (kind === 'isle') {
        const T = R(44, 128), f = wavy(n1, R(66, 120)), g = wavy(n2, R(34, 70)), amp = R(10, 58); top = []; if (!clear((x0 >> 2) - 4, (y >> 2) - 18, (x1 >> 2) + 4, (y + T >> 2) + 4)) return null;
        for (let x = x0 >> 2; x < x1 >> 2; x++) { const u = Math.abs((x * 4 + 2 - x0) / w * 2 - 1), lip = Math.sqrt(1 - Math.min(1, u) ** 6), Y = y + amp * f(x * 4) + 12 * (1 - lip), r = Math.round(Y / 4), b = Math.round((Y + 12 + (T - 12) * (1 - u ** 2.6) ** .7 * (.45 + .95 * g(x * 4))) / 4); for (let j = r; j < b; j++) G[j * GW + x] = M.hang; if (b > r) top[x] = r; }
      } else if (kind === 'catwalk') {      // the far end goes into the side wall, however long it is
        if (!clear(Math.max(LEFT + 12, x0) >> 2, (y >> 2) - 16, Math.min(RIGHT - 12, x1) >> 2, (y >> 2) + 13)) return null; top = stamp(q, x0 + w / 2, y, rnd() < .5, true); x0 = Math.max(LEFT, x0); x1 = Math.min(RIGHT, x1);
      } else {
        const cx = x0 + w / 2 - ((q.x0 + q.x1) / 2 - q.w / 2) * 4, gy = Math.round(y / 4); const flip = kind === 'ramp' || kind === 'stairs' || extra.up != null ? s[1] < 0 !== upSide(q) < 0 !== !!extra.down : rnd() < .5; if (!fits(q, cx, y, flip, extra.foot) || g.again && lids(q, cx, y, flip)) return null; top = stamp(q, cx, y, flip);
      }
    }
    p = padOf(x0, x1, x => top[x] ?? -1, { kind, dir: 0, ...extra.pad }); p.low = Math.max(...p.top) * 4; if (g.sheets && (kind === 'sheet' ? p.low + 24 : q && ['machine', 'stack', 'basket', 'stairs'].includes(kind) ? y + thick(q) * 4 : 0) > FLOOR - hill * 1.5 - 84) return undo();      /* nothing hangs so low over the floor that he cannot walk under it to the wall */ p.dir = (p.x0 + p.x1) / 2 > (a.x0 + a.x1) / 2 ? 1 : -1;
    if (kind === 'bowl') return bowl(a, p, undo, extra.kind);
    if (p.x1 - p.x0 > 250 && kind !== 'ramp' && kind !== 'tank' && kind !== 'sheet' && kind !== 'stairs' && rnd() < .3) hump(p);   // a little hill of soft clay on a long platform
    if (extra.gate ? !starts0(p) : !joins(a, p)) return undo();
    if (g.lifts && pools.some(q => q.y0 > p.y - 40 && q.y0 - p.low < 170 && airOver(G, q)[0] < (POOLS[q.kind].lifts ? 42 : 20))) return undo();   // not over the middle of a pool that blows bubbles, nor so low over any other that it is a lid
    if (!stillOpen(.72, changed(was, r0))) return undo();
    if (!extra.gate) for (const g of gates) if (g.pad.y - p.y < 300 && g.kind === 'build') { /* the next platforms must not become a way round the gate */ C.look((p.y >> 2) - 40, (g.low.low >> 2) + 14, pools); if (C.go(starts(g.low), n => on(g.pad, n)) >= 0) return undo(); }
    C.look((p.y >> 2) - 20, (p.low >> 2) + 8, pools); p.room = starts(p).length; p.undo = () => { undo(); pads.pop(); }; pads.push(p); return p;
  }
  /** what has changed since `was` (rows from r0 on): [left column, lowest row + 1, right column] */
  const changed = (was, r0) => { let a = GW, b = 0, c = 0; for (let i = 0, o = r0 * GW; i < was.length; i++) if (was[i] !== G[o + i]) { const x = i % GW; if (x < a) a = x; if (x > c) c = x; b = r0 + (i / GW | 0) + 1; } return [a, b, c]; };
  /** the last few stretches still work, and nothing new hangs so low over a platform that he can hardly use it */
  const stillOpen = (least = .72, box) => { for (let k = pads.length - 1; k > 0 && k > pads.length - 5; k--) { const p = pads[k], a = pads[k - 1];
    if (box && (box[1] <= (Math.min(a.y, p.y) >> 2) - 42 || box[0] * 4 > Math.max(a.x1, p.x1) + 90 || box[2] * 4 < Math.min(a.x0, p.x0) - 90)) continue;   // the new piece is nowhere near this stretch
    if (!p.gate && !joins(pads[k - 1], p)) return false; if (p.room) { if (p.gate) C.look((p.y >> 2) - 20, (p.low >> 2) + 8, pools); if (starts(p).length < p.room * (p === last() ? least : .72)) return false; } } return true; };
  const starts0 = p => { C.look((p.y >> 2) - 40, (p.low >> 2) + 10, pools); return starts(p).length > 10; };
  const upSide = q => { const at = x => { for (let y = 0; y < q.h; y++) if (q.mask[y * q.w + x]) return y; return q.h; }; return at(q.x0 + 6) < at(q.x1 - 7) ? -1 : 1; };
  function hump(p) { const w = R(90, 170), h = R(14, 36), c = R(p.x0 + w * .6, p.x1 - w * .6), m = rnd() < .5 ? M.soft : M.soft2; for (let x = (c - w / 2) >> 2; x < (c + w / 2) >> 2; x++) if (p.top[x] >= 0) { const k = Math.round(h * (.5 + .5 * Math.cos((x * 4 - c) / w * 6.283)) / 4); for (let j = 1; j <= k; j++) { const i = (p.top[x] - j) * GW + x; if (!G[i]) G[i] = m; } p.top[x] -= k; } p.y = Math.min(p.y, ...[...p.top].filter(v => v >= 0).map(v => v * 4)); }
  function bowl(a, p, undo, kind) {
    const rim = p.y >> 2, mid = (p.x0 + p.x1) / 2, W = p.x1 - p.x0, pond = pondOf(mid, rim, kind), first = padOf(p.x0, pond.x0 + 4, x => p.top[x], { kind: 'lip', low: p.y }), second = padOf(pond.x1 - 4, p.x1, x => p.top[x], { kind: 'lip', low: p.y }), [near, far] = a.x0 + a.x1 < p.x0 + p.x1 ? [first, second] : [second, first];
    if (g.nook && (far === second ? RIGHT - p.x1 : p.x0 - LEFT) < 200) return undo();      // there must be a way on beside the far rim: over the water there is none
    if (W < 300 || pond.x1 - pond.x0 < g.pan || pond.y1 - pond.y0 < 24) return undo();
    if (POOLS[kind]?.hurt) { const L = pond.x1 - pond.x0 + 24, n = Math.max(1, Math.round(L / 128) - 1), step = L / (n + 1); for (let i = 1; i <= n; i++) stamp(piece('stone'), pond.x0 - 12 + step * i, p.y - R(8, 22), rnd() < .5); }
    if (g.tilt) for (let y = pond.y0 + pond.y1 >> 3; y < pond.y1 >> 2; y++) for (const [x, d] of [[(pond.x0 >> 2) - 1, 1], [pond.x1 >> 2, -1]]) for (let k = 0; k < 7 && !G[y * GW + x + k * d]; k++) G[y * GW + x + k * d] = M.hang;      // a trap has round corners, and its water is a box: the box's corners are filled up
    pools.push(pond); if (!joins(a, near) || !joins(near, far)) return undo();
    if (!stillOpen()) return undo();
    near.dir = far.dir = near === first ? 1 : -1; far.pool = pond; pads.push(near, far); return far;
  }

  /** gates: a mass of clay right across the shaft. thick: how much of it; the pad on top of it is its whole hilly surface */
  function plug(thick, tough, hilly) {      // hilly: how high the hills on top of it are
    const was = G.slice(), quietWas = noFill.slice(), np = pads.length, a = last(), under = a.y - R(112, 132), y = under - thick, f = wavy(n1, R(150, 260)), g = wavy(n2, R(80, 150)), arch = tough ? R(20, 46) : 0, amp = hilly ?? (tough ? 14 : R(16, 52)), m = tough ? M.tough : M.soft, top = []; if (y < TOP + 90) return null;
    for (let x = 0; x < GW; x++) { const X = x * 4, bend = arch * (2 * X / VW - 1) ** 2, r = Math.round((y + bend + amp * f(X)) / 4), b = Math.round((under + bend - 34 * g(X)) / 4); for (let j = r; j < b; j++) if (!G[j * GW + x]) G[j * GW + x] = m; for (let j = r; j < b; j++) noFill[j * GW + x] = 1; top[x] = r; }
    // a foot down to the platform he stands on, so that the clay is within his reach
    const left = a.x0 > LEFT + 60 && (a.x1 > RIGHT - 60 || rnd() < .5), e = a.kind === 'catwalk' ? (a.x0 + a.x1) / 2 + a.side * R(0, 200) : a.foot ? a.foot < 0 ? a.x0 : a.x1 : left ? a.x0 : a.x1, w = R(70, 110); for (let x = (e - w * .75) >> 2; x < (e + w * .75) >> 2; x++) { const u = Math.abs(x * 4 - e) / (w * .75), b = Math.min(a.top[x] >= 0 ? a.top[x] : GH, Math.round((a.y + 26 - 70 * u * u) / 4)); for (let j = (under >> 2) - 12; j < b; j++) if (x > 0 && x < GW && !G[j * GW + x]) G[j * GW + x] = m; }
    // shut caves inside
    const caves = []; if (thick > 130) for (let k = 0; k < 7; k++) { const rx = R(46, 100), ry = R(34, Math.min(66, thick * .27)), x = R(LEFT + 90, RIGHT - 90), cy = under - 40 - R(ry, Math.max(ry, thick - 60 - ry)); if (caves.some(c => Math.hypot(c[0] - x, (c[1] - cy) * 1.6) < 210)) continue; caves.push([x, cy]); for (let q = (cy - ry) >> 2; q < (cy + ry) >> 2; q++) for (let s = (x - rx) >> 2; s < (x + rx) >> 2; s++) { const d = Math.hypot((s * 4 - x) / rx, (q * 4 - cy) / ry) + .28 * (n3(s / 9, q / 9) - .5); if (d < .92 && q * 4 < cy + ry * .55) G[q * GW + s] = 0; } }
    const p = padOf(LEFT + 8, RIGHT - 8, x => top[x], { kind: 'mass', gate: tough ? 'lid' : 'plug' }); p.low = Math.max(...p.top) * 4;
    if (!stillOpen(.35)) { G.set(was); noFill.set(quietWas); pads.length = np; return null; }
    a.room = 0; gates.push({ kind: tough ? 'lid' : 'plug', low: a, pad: p, rise: a.y - p.y }); pads.push(p);
    // from here he may go anywhere on top: the next platform starts from a stretch in the middle of it
    let moved = 0; const ahead = c => { const q = padOf(c - 130, c + 130, x => top[x], { kind: 'mass', dir: rnd() < .5 ? -1 : 1 }); q.low = Math.max(...q.top) * 4; q.again = () => { if (moved++ > 5) return false; pads.pop(); ahead(R(200, 1080)); return true; }; pads.push(q); };
    ahead(clamp(e + J(260), 300, 980)); return p;
  }
  function build() {   // a wall too high to jump
    const a = last(); for (let t = 0; t < 24; t++) { const p = lay('ledge', R(160, 300), R(...g.build), rnd() < .5 ? 1 : -1, { gate: true, pad: { gate: 'build' } }); if (!p) continue;
      C.look((p.y >> 2) - 40, (a.low >> 2) + 14, pools); if (C.go(starts(a), n => on(p, n)) >= 0) continue; gates.push({ kind: 'build', low: a, pad: p, rise: a.y - p.y }); quiet.push([Math.min(a.x0, p.x0) - 270, Math.max(a.x1, p.x1) + 270, p.y - 70, a.low + 6]); return p; }
    return null;
  }

  // ---- the plan: gates and pools in a random order, with sections of plain climbing between them
  const first = padOf(LEFT + 20, RIGHT - 20, x => ground[x], { kind: 'floor' }); first.low = Math.max(...first.top) * 4; { const s = padOf(spawnLeft ? 200 : 860, spawnLeft ? 420 : 1080, x => ground[x], { kind: 'floor', dir: spawnLeft ? 1 : -1 }); s.low = Math.max(...s.top) * 4; pads.push(first, s); let moved = 0; s.again = () => { if (moved++ > 5) return false; const c = R(190, 1090); s.x0 = c - 110; s.x1 = c + 110; for (let x = 0; x < GW; x++) s.top[x] = x * 4 >= s.x0 && x * 4 < s.x1 ? ground[x] : -1; s.y = Math.min(...[...s.top].filter(v => v >= 0)) * 4; s.low = Math.max(...s.top) * 4; s.here = null; return !pond || Math.abs(c - pondX) > pondW + 120; }; }
  const Q = g.gates, specials = simple ? shuffle(Q.always) : shuffle([...Q.always, ...(Q.one ? [pick(Q.one)] : []), ...(rnd() < Q.maybe[1] ? [Q.maybe[0]] : [])]); let plan = [], filled = pond ? 1 : 0;
  const ponds = g.bowls[pond ? 'pond' : 'none'].flatMap(b => typeof b === 'string' ? [b] : rnd() < b[1] ? [b[0]] : []).map(b => b[0] === '*' ? g.pools[filled++ % g.pools.length] + b.slice(1) : b);
  { const l = specials.slice(); for (const k of ponds) l.splice(1 + (rnd() * (l.length - 1) | 0), 0, k); plan = l; const w = plan.indexOf('water'), b = plan.indexOf('bleach'); if (w > b && b >= 0) [plan[w], plan[b]] = [plan[b], plan[w]]; }
  const cost = { plug: 300, lid: 170, build: 185, door: 20, water: 90, bleach: 90 }, costOf = k => cost[k] ?? 90, spare = FLOOR - TOP - plan.reduce((s, k) => s + costOf(k), 0), share = [1.25, ...plan.map(() => R(.55, 1.45))], total = share.reduce((a, b) => a + b, 0), zones = [], doors = [];
  /** can he get up to the first platform again from both ends of the floor and from the pond? */
  const pondNode = () => { let y = Math.round((pools[0].y0 + 27) / 4); const x = pondX >> 2; if (slows(pools[0])) while (y < GH - 1 && C.free(x, y + 1)) y++; return y * GW + x; };   // in oil he stands on the bottom
  const recovers = () => { C.look((FLOOR >> 2) - 90, GH, pools); const s = starts(first); for (const l of [s.filter(n => (n % GW) * 4 < 260), s.filter(n => (n % GW) * 4 > VW - 260), ...(pond ? [[pondNode()]] : [])]) { C.anew(); if (!l.length || C.go(l, n => on(pads[2], n), true) < 0) return false; } return true; };
  const began = work, sorts = Object.keys(g.sections).filter(k => !simple || k !== g.drop[0] && (simple < 2 || k !== g.drop[1])); let firm = false, retreats = 0, prev = '', names = shuffle(sorts), dir = last().dir;
  const nextName = () => { let k = names.find(n => n !== prev && !(n === g.notFirst && !zones.length)) || sorts[0]; names = names.filter(n => n !== k); if (names.length < 2) names = names.concat(shuffle(sorts)); return prev = k; };
  /** one platform further up in the manner of section S; rise given = just that high */
  function step(S, rise, steep) {      // steep: onto something that goes up 80 px and more, so that a pool can hang beside its high end, clear of what lies below
    const cliffs = steep && kit.pieces.filter(p => (TILTS[p.kind] || p.kind === 'ramp') && ends(p) > 80 && (p.x1 - p.x0) * 4 < 420); if (hug) S = { ...S, mix: g.tilt ? { cap: 2, plate: 3, stick: 2.4, ledge: .4 } : { soap: 4, rollp: 2, floatb: .8, ledge: .3 }, w: [90, 240] };
    if (g.nook && (last().kind === 'floor' || last().kind === 'mass' || last().pool)) S = { ...S, mix: { soap: 4, brush: 2, wave: 2, ledge: .3 }, rise: last().pool ? [74, 92] : [64, 84], w: hug || last().pool ? [110, 210] : [130, 620] };      // porcelain hangs deep: over broad ground only the shallow ones fit
    if (g.nook && last().kind === 'alcove') { S = { ...S, mix: { soap: 2, brush: 1.4, wave: 1.4, sweep: 2, dip: 1, ledge: .2 }, rise: [12, 60] }; hug = 0; dir = last().dir; }      // there is a roof over him: out sideways, onto something hardly higher
    const grand = g.grand && !hug && !rise && !['floor', 'mass', 'alcove'].includes(last().kind) && !last().pool && last().x1 - last().x0 < 340 && last().y - TOP > 300 && rnd() < g.grandly ? g.grand : null;      // the big curves that a stage is made of, tried first wherever there may be room for one
    let kind = '', turned = rnd() > (S.steady || .88); if (turned) dir = -dir;
    for (let t = 0; t < 40; t++) {
      if (t % 4 === 3) dir = -dir; if (t % 5 === 0) kind = t > 28 ? g.plain || 'ledge' : kindsHere(weigh(S.mix)); const w = t > 28 ? R(110, 170) : R(...S.w);
      let r = rise ? rise - (t > 10 && rise < last().y - TOP - 9 ? R(0, 12) : 0) : R(...S.rise) * (t > 28 && !(g.nook && last().pool) ? .85 : 1); if (kind === 'ramp' || kind === 'stairs') r = rise || R(...g.ramp); if (rise && (kind === 'ramp' || kind === 'stairs' || kind === 'arc')) kind = 'ledge';
      let extra; if (g.pipe) { const [a, b] = pipeAt(last().y - 60); lane = hug && (g.tilt || t < 18) ? hug < 0 ? [LEFT - 6, LEFT + hugs] : [RIGHT - hugs, RIGHT + 6] : [Math.max(LEFT, a), Math.min(RIGHT, b)]; }
      if (g.tilt && TILTS[kind]) { if (rise && t > 6) kind = 'ledge'; else { const q = piece(kind, w), d = ends(q), down = !rise && d > 20 && rnd() < .3; if (down) { r = R(46, 76); extra = { piece: q, up: r, down }; } else { const up = rise ? Math.max(20, rise - d) : R(26, 62); r = rise || d + up; extra = { piece: q, up }; } } }      // up a slope from its low end, or onto its high end and down it
      if (cliffs && t < 24) { const q = pick(cliffs), up = R(26, 56); kind = q.kind; r = ends(q) + up; extra = { piece: q, up }; if (hug) dir = t & 1 && g.tilt ? hug : -hug; if (hug && g.nook) extra.only = true; }      // only: up toward the middle; with its high end at the wall it helps nobody
      if (grand && t < 26) { kind = grand[t % grand.length]; extra = { piece: pick(PIECES[kind]) }; r = R(76, 94); }
      const p = lay(kind, w, Math.min(r, last().y - TOP), dir, extra); if (p) { dir = p.dir; return p; }
    }
    // a dead end: take the last few platforms away again and go on from there another way
    let k = 0; while (k < 3 && !last().gate && last().undo) { last().undo(); k++; } if (!k && last().again && last().again()) k = 1; return k && retreats++ < (g.again || 7) ? last() : null;
  }
  // before every stretch the state is kept: where one comes to a dead end only that stretch is laid again (or the one before it too), not the whole shaft
  /** the zigzag (R8.1): from the catwalk he is on, up along the wall it is fastened to by a few steps (now and then over a tank), onto the next catwalk, which is fastened to the other wall. The first one goes on from any platform.
   *  All or nothing: null = it did not work out, and nothing is changed */
  function storey(S) {
    const a = last(), n0 = pads.length, room = a.room, cat = a.kind === 'catwalk', side = cat ? a.side : a.x0 + a.x1 < VW ? -1 : 1, out = () => { while (pads.length > n0) last().undo(); a.room = room; return null; };
    const rise = () => R(...S.rise), put = (kind, w, up, u, extra) => lay(kind, w, up, -side, { edge: side < 0 ? LEFT + u : RIGHT - u, ...extra }), wide = p => (p.x1 - p.x0) * 4, tall = p => { let b = p.h - 1; while (b > p.line && !p.mask.subarray(b * p.w, (b + 1) * p.w).some(v => v)) b--; return b + 1 - p.line; };      // u: px from the wall where the steps are
    /** a tank or a block standing on the catwalk */
    const stand = (p, u) => { const w = wide(p), c = (side < 0 ? LEFT + u + w / 2 : RIGHT - u - w / 2) >> 2, row = a.top[c]; for (let x = c - (w >> 3); x <= c + (w >> 3); x += 2) if (a.top[x] !== row) return null; a.room = room * .5; return lay(p.kind, w, a.y - (row - tall(p)) * 4, -side, { edge: side < 0 ? LEFT + u : RIGHT - u, piece: p, foot: 0 }); };
    const of = f => { let l = [...(PIECES.tank || []), ...PIECES.block].filter(f); const m = l.filter(p => style.includes(p.look)); return pick(m.length ? m : l); }, low = p => tall(p) <= 21;
    for (let t = 0; t < 14; t++) {
      let end = 0; const open = rnd() < .75;      // end: how far from the wall the last step reaches. open: a gap wide enough for steam to rise through between it and the next catwalk, with none of the lower steps in it
      if (cat) {
        const great = rnd() < S.big, u = R(8, 40); let p = null;
        if (great) { const q = of(p => p.kind === 'tank' && !low(p)), b = of(p => low(p) && (tall(q) - tall(p)) * 4 <= 86); if (!stand(b, u + wide(q) + R(6, 56)) || !stand(q, u)) { out(); continue; } p = put('ledge', pick([112, 164]), rise(), R(8, 90)); if (!p) { out(); continue; } }
        else {
          const n = pick([1, 2, 2, 3]), w = Array.from({ length: n }, () => pick([112, 112, 164])); let bad = false;
          for (let k = 0; k < n && !bad; k++) { const inner = (n - k) % 2 === (open ? 1 : 0), at = inner ? u + 112 + R(20, 100) : R(6, 40); p = k === 0 && rnd() < .5 ? stand(of(low), at) : put('ledge', w[k], rise(), at); if (!p) bad = true; } if (bad) { out(); continue; }
        }
        end = side < 0 ? p.x1 - LEFT : RIGHT - p.x0;
      } else end = side < 0 ? a.x1 - LEFT : RIGHT - a.x0;
      const u = end + (open ? R(92, 116) : R(34, 90)), L = RIGHT - LEFT - u, w = L <= 706 ? 720 : 1040; if (L > 1026 || L < 430) { if (!cat && t > 3) return null; out(); continue; }
      const p = put('catwalk', w, open ? R(58, 74) : rise(), u, { pad: { side: -side } }); if (p) { p.side = -side; dir = side; return p; } out();
    }
    return null;
  }
  const thick = p => { let b = p.h - 1; while (b > p.line && !p.mask.subarray(b * p.w, (b + 1) * p.w).some(v => v)) b--; return b + 1 - p.line; }, broad = p => (p.x1 - p.x0) * 4;
  /** the way up through a laundry (R9.1): from the tower he is on, now and then up a pile of towels on it, across the room on one or two sheets, onto a machine of the tower at the other side. That one stands on the machine
   *  he was on two crossings ago, with something between where there is a gap. All or nothing, as storey() */
  function sling(S) {
    const a = last(), n0 = pads.length, room = a.room, out = () => { while (pads.length > n0) last().undo(); a.room = room; return null; }, all = k => PIECES[k] || [];
    for (let t = 0; t < 22; t++) {
      let d = a.x0 + a.x1 < VW ? 1 : -1, p = a; if (t % 5 === 4) d = -d;
      if (rnd() < S.pile && a.kind !== 'mass' && a.kind !== 'floor') {      // a pile on the wall side of what he stands on
        const l = [...all('stack'), ...all('block')].filter(q => thick(q) <= 21 && broad(q) + 76 < a.x1 - a.x0); if (l.length) { const q = pick(l), w = broad(q), x0 = d > 0 ? a.x0 + R(2, 26) : a.x1 - w - R(2, 26), row = a.top[x0 + w / 2 >> 2]; let flat = row >= 0; for (let x = x0 + 12 >> 2; x < x0 + w - 12 >> 2; x++) if (Math.abs(a.top[x] - row) > 1) flat = false; if (flat) { a.room = 0; p = lay(q.kind, w, a.y - (row - thick(q)) * 4, 1, { edge: x0, piece: q, foot: 0 }) || a; if (p === a) a.room = room; } }
      }
      // and further up the same tower, by the wall and away from it in turn
      if (rnd() < S.high && (d > 0 ? a.x0 - LEFT : RIGHT - a.x1) < 190) { const n = pick([1, 2, 2]); let inner = p !== a, bad = false; for (let k = 0; k < n && !bad; k++) { const kind = pick(['stack', 'basket', 'block', 'stack', 'ledge']), u = inner ? R(150, 220) : R(8, 44); if (last() === a) a.room *= .5; const q = lay(kind, pick([112, 136, 152, 168]), R(...S.rise), d, { edge: d > 0 ? LEFT + u : RIGHT - u }); if (!q) { bad = true; break; } p = q; inner = !inner; } if (bad && last() !== p) { out(); continue; } if (bad && p === a) { out(); if (t % 3) continue; } }
      const e = d > 0 ? p.x1 : p.x0, L = d > 0 ? RIGHT - e : e - LEFT, lands = [...all('machine'), ...all('machine'), ...all('machine'), ...all('stack').filter(q => broad(q) > 130), ...all('basket').filter(q => broad(q) < 280)], ways = [];
      for (const s of [[520], [380], [380, 260], [260, 380], [520, 260], [260, 520], [260, 260], [380, 380], [260]]) for (const w of [124, 152, 172, 236]) { const left = L - w - s.reduce((x, y) => x + y, 0), n = s.length + 1; if (left >= 14 + 38 * n && left <= 150 + 92 * n) ways.push([s, w, left]); }
      if (!ways.length) { out(); if (t > 6) return null; continue; }
      const big = ways.filter(q => q[0][0] >= 380 || q[0][1] >= 380), [s, w, left] = pick(big.length && rnd() < .8 ? big : ways), n = s.length + 1, u = Math.min(150, left - 38 * n) < 60 ? R(14, Math.max(15, Math.min(150, left - 38 * n))) : R(Math.max(14, left - 92 * n), Math.min(150, left - 38 * n)), gap = Math.min(92, (left - u) / n); let x = e, bad = false;
      for (const [k, sw] of s.entries()) { const q = piece('sheet', sw); x += d * gap; p = lay('sheet', sw, k ? R(22, 72) : R(...S.rise), d, { edge: x, piece: q }); if (!p) { bad = true; break; } x = d > 0 ? p.x1 : p.x0; } if (bad) { out(); continue; }
      // the machine at the other side, and what it stands on
      const l = lands.filter(q => Math.abs(broad(q) - w) < 24); if (!l.length) { out(); continue; } const q = pick(l), h = thick(q) * 4, wq = broad(q), X = d > 0 ? RIGHT - u - wq : LEFT + u + wq, x0 = Math.min(X, X + d * wq), under = pads.slice(0, -1).reverse().find(b => b.kind !== 'mass' && b.kind !== 'sheet' && b.x0 < x0 + wq * .7 && b.x1 > x0 + wq * .3 && b.y > last().y);
      let rise = R(...S.rise), fill = null; if (under) { const c = under.top[x0 + wq / 2 >> 2], from = (c >= 0 ? c * 4 : under.y); const fits = [null, ...all('stack'), ...all('block'), ...all('machine').filter(m => broad(m) < 140)].filter(f => !f || broad(f) < wq + 8).map(f => [f, last().y - (from - h - (f ? thick(f) * 4 : 0))]).filter(f => f[1] >= 36 && f[1] <= 84); if (fits.length) { [fill, rise] = pick(fits); under.room = 0; } }
      if (last().y - rise + h > FLOOR - hill * 1.5 - 90) { out(); continue; }      // he must be able to walk under it, to the wall and back
      p = lay(q.kind, wq, rise, d, { edge: X, piece: q, foot: 0 }); if (!p) { out(); continue; }
      if (fill) { const a0 = p.y + h >> 2, a1 = Math.min(GH, a0 + fill.h + 2), was = G.slice(a0 * GW, a1 * GW), ns = stamps.length; stamp(fill, x0 + wq / 2 - ((fill.x0 + fill.x1) / 2 - fill.w / 2) * 4, p.y + h, false, true); if (stillOpen(.5)) { const undo = p.undo; p.undo = () => { G.set(was, a0 * GW); undo(); }; } else { G.set(was, a0 * GW); stamps.length = ns; } }
      dir = -d; return p;
    }
    return out();
  }
  /** the two towers: machines, piles and crates one on the other up both walls, wherever the way leaves room for them */
  function stackUp() {
    const l = ['machine', 'machine', 'stack', 'block'].flatMap(k => PIECES[k] || []).filter(q => broad(q) < 190); for (const side of [-1, 1]) for (let y = FLOOR - 40, k = 0; y > 420;) {
      let hit = null; for (let t = 0; t < 7 && !hit; t++) { const q = pick(l), w = q.x1 - q.x0, h = thick(q), u = 13 + (rnd() * 8 | 0), x0 = side < 0 ? u : GW - u - w, y0 = (y >> 2) - h; let ok = true; for (let j = y0 - 2; j < y0 + h && ok; j++) for (let x = Math.max(9, x0 - 3); x < Math.min(GW - 9, x0 + w + 3); x++) if (route[j * GW + x] || x >= x0 && x < x0 + w && j >= y0 && G[j * GW + x]) { ok = false; break; } if (ok) hit = [q, (x0 + w / 2) * 4 - ((q.x0 + q.x1) / 2 - q.w / 2) * 4, y0 * 4, h * 4]; }
      if (!hit) { y -= 12; k = 0; continue; } stamp(hit[0], hit[1], hit[2], false, true); y -= hit[3]; if (++k > 3) { y -= R(60, 160); k = 0; } }
  }
  /** what still hangs in the air of machines, piles and baskets gets a shelf under it, where that is in nobody's way */
  function shelves() {
    const l = PIECES.ledge; for (const s of stamps.slice()) { if (!['machine', 'stack', 'basket'].includes(s.p.kind)) continue; const p = s.p, y = s.gy + p.line + thick(p), c = s.gx + (s.flip ? p.w - (p.x0 + p.x1) / 2 : (p.x0 + p.x1) / 2) | 0, half = (p.x1 - p.x0) / 2 - 4 | 0; let n = 0; for (let x = c - half; x <= c + half; x++) if (y >= GH || G[y * GW + x]) n++; if (n > half * .6) continue;
      const d = Math.min(...l.map(q => Math.abs(q.x1 - q.x0 - half * 2 - 8))), q = pick(l.filter(q => Math.abs(q.x1 - q.x0 - half * 2 - 8) < d + 3)), t = thick(q); let open = true; for (let j = y; j < y + t && open; j++) for (let x = c - (q.x1 - q.x0 >> 1) - 2; x <= c + (q.x1 - q.x0 >> 1) + 2; x++) if (j >= GH || x > 0 && x < GW && route[j * GW + x]) { open = false; break; } if (open) stamp(q, c * 4 - ((q.x0 + q.x1) / 2 - q.w / 2) * 4, y * 4, false, true); }
  }
  const keep = () => ({ G: G.slice(), noFill: noFill.slice(), pads: pads.map(p => [p, { ...p }]), n: [stamps, gates, pools, quiet, zones, doors].map(l => [l, l.slice()]), prev, dir, firm });
  const back = s => { lane = null; G.set(s.G); noFill.set(s.noFill); pads.length = 0; for (const [p, was] of s.pads) pads.push(Object.assign(p, was)); for (const [l, was] of s.n) { l.length = 0; l.push(...was); } prev = s.prev; dir = s.dir; firm = s.firm; retreats = 0; };
  /** is it time for an alcove? Then he keeps to the nearer wall till there is one */
  const nookDue = () => { if (!g.nook || !PIECES.alcove) return false; let y = FLOOR; for (const p of pads) if (p.kind === 'alcove') y = p.y; const due = y - last().y > g.nook || y === FLOOR && FLOOR - last().y > 150; if (due && !hug && y - last().y > g.nook + 130) { hug = last().pool ? last().dir : last().x0 + last().x1 < VW ? -1 : 1; hugs = 560; } return due; };
  const stretch = i => {      // storeys are tall: what one is too tall is taken off the stretches after it
    const S0 = plan[i] === 'door' && prev !== 'cavern' ? prev = 'cavern' : nextName(), S = g.sections[S0], from = last().y, goal = i === plan.length ? TOP : g.storeys ? Math.max(TOP + 200, from - Math.max(60, (from - TOP - plan.slice(i).reduce((s, k) => s + costOf(k), 0)) * share[i] / share.slice(i).reduce((a, b) => a + b, 0))) : Math.max(TOP + 200, from - Math.max(110, spare * share[i] / total)); style = shuffle(favourites).slice(0, 1 + (rnd() * 2 | 0)); const door = plan[i] === 'door';
    lane = null; if (S.lane) { const c = clamp((last().x0 + last().x1) / 2 + J(80), LEFT + S.lane / 2, RIGHT - S.lane / 2); lane = [c - S.lane / 2, c + S.lane / 2]; }
    const side = g.again && plan[i] && plan[i].split(' ')[0] in POOLS ? rnd() < .5 ? -1 : 1 : g.again && i === plan.length && g.exitRight ? 1 : 0; hug = 0; hugs = !plan[i] || plan[i].endsWith(' trap') ? 440 : 540;      // (and up to the way out he comes on the right)
    while (last().y > goal + (S.storeys && i < plan.length ? 100 : 40) && last().y > TOP + 4) { if (side && last().y < goal + 330 && (last().x0 + last().x1 - VW) * side > -120) hug = side; const left = last().y - TOP; if (S.storeys && left > 470 && last().y < FLOOR - 130 && (S.sling ? sling(S) : storey(S))) { if (pads.length > 4 && !firm) { firm = true; if (!recovers()) return null; } continue; } if (left < 340) { const n = Math.ceil(left / g.lift); if (!step(n === 1 ? { ...S, mix: { ledge: 1 }, w: [220, 320] } : S, left / n)) return null; } else if (nookDue() && nook(R(46, 78))) { dir = last().dir; hug = 0; } else if (!step(S)) return null; if (pads.length > 4 && !firm) { firm = true; if (!recovers()) return null; } }
    lane = null; if (i === plan.length) hug = 0; zones.push({ y0: last().y, y1: from, air: S.air * R(.85, 1.15), name: S0 }); if (i === plan.length) return last().y <= TOP + 6 && last().y >= TOP - 34;
    if (door) { doors.push(pads.length - 1); return true; }
    let done = null; for (let t = 0; t < (g.again ? 24 : 9) && !done; t++) {
      if (last().kind === 'alcove' && !step(S)) { hug = 0; return null; }      // out from under the roof first: there is no jump from in there onto a pool's rim
      if (g.again && t > 1 && (g.tilt || t % 4 === 3) && plan[i].split(' ')[0] in POOLS) for (let k = 0; k < 2 + t % 2 && !last().gate && last().undo && last().y < from - 90; k++) last().undo();      // no room for the trap: the last few platforms another way, not all of the stretch
      if (last().y < TOP + 140 + g.plug[1] && plan[i] === 'plug') break; const k = plan[i]; if (last().y < TOP + (costOf(k) < 100 ? 190 : 260)) break;
      if (k === 'plug') done = plug(R(...g.plug), false); else if (k === 'lid') done = plug(R(56, 84), true); else if (k === 'build') done = build(); else { lane = null; const trap = k.endsWith(' trap') && PIECES.trap; for (let q = 0; q < 14 && !done; q++) done = lay('bowl', k.endsWith(' small') ? 340 : pick([460, 640]), R(...g.bowlRise), g.again && q % 3 ? dir : rnd() < .5 ? 1 : -1, { kind: k.split(' ')[0], ...(trap && q < 10 && { piece: pick(trap) }) }); }
      if (side) hug = done ? 0 : hug || side;
      if (!done && !(k === 'plug' || k === 'lid') | (g.again || t % 3 === 2) && !step(S, 0, g.again && t % 3 < 2 && k.split(' ')[0] in POOLS)) { hug = 0; return null; }
    }
    hug = 0; if (!done && g.again && plan[i].split(' ')[0] in POOLS) return null; if (!done && g.insist && !simple && !(plan[i].split(' ')[0] in POOLS)) return null;   // a short shaft can spare none of its gates: lay the stretch again
    if (done) { dir = done.dir || dir; if (rnd() < .5 && done.x1 - done.x0 < 700) dir = -dir; } return true;
  };
  const sound = k => { if (!clear((spawn.x >> 2) - 7, (spawn.y >> 2) - 26, (spawn.x >> 2) + 8, (spawn.y >> 2) - 3)) return false; for (k = Math.max(2, k); k < pads.length; k++) if (!pads[k].gate && !joins(pads[k - 1], pads[k])) return false; return true; };
  const over = () => work - began > 2e5, plot = g.laid ? BUILD[g.laid]({ no, materials, looks, own, knives: kit.pieces.filter(p => p.kind === 'blade'), G, GH, GW, C, pads, gates, pools, stamps, quiet, zones, noFill, M, looks, PIECES, g, R, J, pick, shuffle, rnd, padOf, starts, joins, on, plug, pondOf, nook, stamp, keep, back, over, SOFA, hurts: k => POOLS[k]?.hurt > 0, TOP, LEFT, RIGHT, FLOOR }) : null; if (g.laid && (!plot || !recovers())) return null;
  let lastLap = null; if (!plot) { const kept = []; for (let i = 0, again = 0, here = 0; i <= plan.length;) { kept[i] ||= keep(); if (g.again) retreats = 0; if (stretch(i) && sound(kept[i].pads.length - 4)) { i++; here = 0; continue; } if (++again > (g.again || 9) || work - began > (g.again ? 2e5 : 0.9e5) || !i && again > (g.again ? 8 : 2)) return null; if (++here > 2 && i) { i--; here = 0; } back(kept[i]); kept.length = i + 1; } if (g.again) lastLap = () => { back(kept[plan.length]); return stretch(plan.length) && sound(kept[plan.length].pads.length - 4); }; }
  let end = last(); if (end.y > TOP + 6 || end.y < TOP - 34 || pools.length < (plot && g.rides > 2 ? 1 : 2) || g.storeys && !simple && pads.filter(p => p.kind === (g.sheets ? 'sheet' : 'catwalk')).length < g.storeys || g.storeys && new Set(pools.map(p => p.kind)).size < 2) return null;
  // the rest: one more step, then a broad ledge from there to the side wall on the side where the way up into the arena is
  let rest = null; for (let lap = 0; lap < (lastLap ? 6 : 1) && !rest; lap++) { if (lap) { if (!lastLap()) continue; end = last(); if (end.y > TOP + 6 || end.y < TOP - 34) continue; } rest = (() => { for (let t = 0; t < 60; t++) {
    const up = plot ? plot.up(end) : lay('ledge', g.tilt && t > 12 ? R(108, 170) : R(130, 220), end.y - R(200, 208), rnd() < .5 ? 1 : -1, { top: 190 }); if (!up) continue; const gap = R(34, 84), left = up.x0 - gap - LEFT >= SOFA, right = RIGHT - up.x1 - gap >= SOFA; if (!left && (!right || g.exitRight && no < 24)) { up.undo(); continue; }
    const side = left && (g.exitRight || !right || rnd() < .5) ? -1 : 1, x0 = side < 0 ? LEFT : Math.ceil((up.x1 + gap) / 4) * 4, x1 = side < 0 ? (up.x0 - gap) & ~3 : RIGHT, was = G.slice(0, 80 * GW), edge = side < 0 ? x1 : x0, f = wavy(n1, 70), cx = edge + side * 110, top = [];
    if (!clear((x0 >> 2) + 3, 2, (x1 >> 2) - 3, REST + 60 >> 2)) { up.undo(); continue; }
    for (let x = x0 >> 2; x < x1 >> 2; x++) { const X = x * 4, d = Math.abs(X - cx) / 86, e = Math.min(1, Math.abs(X - edge) / 24), h = d < 1 ? Math.round(9 * (.5 + .5 * Math.cos(d * Math.PI))) : 0, r = (REST >> 2) - h + Math.round(2 * (1 - e)), b = (REST >> 2) + 8 + Math.round((3 + 4 * f(X)) * e); for (let y = r; y < b; y++) if (!G[y * GW + x]) G[y * GW + x] = y < (REST >> 2) + 5 ? M.soft : M.hang; top[x] = r; }   // soft on top, with a mound of it to eat; it cannot fall
    const p = padOf(x0, x1, x => top[x] ?? -1, { kind: 'rest', dir: side }); p.low = REST; if (!joins(up, p) || !stillOpen()) { G.set(was); up.undo(); continue; } pads.push(p); return { x0, x1, side, edge }; } return null; })(); }
  if (!rest) return null; const exit = { x: (rest.x0 + rest.x1) / 2, y: REST - 60, r: 60 };

  // ---- the way he goes, step by step: the clay keeps clear of it
  const mark = (gx, gy) => { for (let y = gy - HT; y < gy; y++) for (let x = gx - HW; x < gx + HW; x++) if (y >= 0) route[y * GW + x] = 1; }, legs = [];
  for (let k = 1; k < pads.length; k++) {
    const a = pads[k - 1], b = pads[k]; C.look((Math.min(a.y, b.y) >> 2) - 48, (Math.max(a.low, b.low || b.y) >> 2) + 14, pools);
    for (const n of b.here || starts(b)) if (b.x1 - b.x0 < 500 || b.kind === 'catwalk' || Math.abs((n % GW) * 4 - (b.x0 + b.x1) / 2) < 200) mark(n % GW, n / GW | 0);
    if (b.gate || a === first) continue; const hits = []; C.go((a.here || starts(a)).filter(n => C.stands(n % GW, n / GW | 0)), n => { if (on(b, n)) hits.push(n); return hits.length > 40; }, true); if (!hits.length) return null; legs[k] = []; for (const f of [0, .4, .99]) if (hits.length) C.trace(hits[hits.length * f | 0], (x, y) => { mark(x, y); legs[k].push([x, y]); });
  }
  if (plot) for (const [x0, x1, y0, y1] of plot.open) for (let y = Math.max(2, y0); y < Math.min(GH, y1); y++) for (let x = Math.max(HW, x0); x < Math.min(GW - HW, x1); x++) if (!G[y * GW + x]) route[y * GW + x] = 1;      // what is to stay open beside the way itself
  if (plot) for (const p of pads) if (p.dig) for (let k = 1; k < p.dig.length; k++) { const [a, b] = [p.dig[k - 1], p.dig[k]].map(q => q.map(v => v >> 2)); for (let y = Math.max(2, Math.min(a[1], b[1]) - 17); y < Math.max(a[1], b[1]); y++) for (let x = Math.min(a[0], b[0]) - 7; x < Math.max(a[0], b[0]) + 7; x++) route[y * GW + x] = 1; }      // and the tunnels that were proven: nothing hard is put there later
  if (plot) for (const p of pads) if (p.crack) for (const [u, v] of p.crack) for (let y = Math.max(2, (v >> 2) - 27); y < (v >> 2); y++) for (let x = Math.max(0, (u >> 2) - 10); x < Math.min(GW, (u >> 2) + 10); x++) route[y * GW + x] = 1;      // and the room over every step of a crack
  if (plot) for (const n of plot.guards || []) if (n.nest) for (let y = Math.max(2, (n.y >> 2) - 26); y < (n.y >> 2); y++) for (let x = Math.max(0, (n.x >> 2) - 20); x < Math.min(GW, (n.x >> 2) + 20); x++) if (!G[y * GW + x]) route[y * GW + x] = 1;      // and the hollows where something lives: a grater was stood in one
  if (g.lifts) for (const p of pools) if (POOLS[p.kind]?.lifts) for (let y = Math.max(13, (p.y0 >> 2) - 70), m = airOver(G, p)[1] >> 2; y < p.y0 >> 2; y++) for (let x = m - 16; x < m + 16; x++) noFill[y * GW + x] = 1;   // a bubble needs a way up
  // where steam will rise: columns with nothing over them but air, kept free of clay: mostly in the gap a catwalk leaves, where it lifts him from one floor past the next. More than are wanted: some will be in the way of something
  const vents = []; if (plot) vents.push(...plot.vents); else if (g.steam) for (const p of shuffle(pads.slice(2, -1).flatMap(p => p.kind === 'mass' || p.kind === 'lip' || p.pool ? [] : p.kind === 'catwalk' ? [p, p, p] : [p]))) for (const x of shuffle(Array.from({ length: Math.max(0, (p.x1 - p.x0 - 80) / 4 | 0) }, (_, i) => (p.x0 + 40 >> 2) + i))) {
    if (vents.length > g.steam + 16) break; const row = p.top[x]; if (row < 0 || x < 22 || x > GW - 22 || vents.some(v => Math.hypot(v.x - x * 4, v.y - row * 4) < 190)) continue; let flat = true; for (let k = -9; k <= 9; k++) if (Math.abs(p.top[x + k] - row) > 1) flat = false; if (!flat) continue;
    let h = 300; while (h >= 240 && !clear(x - 10, row - (h + 60 >> 2), x + 10, row - 1)) h -= 12; if (h < 240 || row * 4 - h < 330) continue; vents.push({ x: x * 4, y: row * 4, h }); for (let y = row - (h + 64 >> 2); y < row; y++) for (let q = x - 11; q <= x + 11; q++) noFill[y * GW + q] = 1; break;
  }
  for (const p of pools) for (let y = (p.y0 >> 2) - 16; y < p.y1 >> 2; y++) for (let x = p.x0 >> 2; x < p.x1 >> 2; x++) if (!G[y * GW + x]) route[y * GW + x] = 1;
  for (let x = HW + 8; x < GW - HW - 8; x++) mark(x, ground[x]);
  if (pond) for (let x = Math.max(60, pondX - pondW - 130) >> 2; x < Math.min(VW - 60, pondX + pondW + 130) >> 2; x++) { mark(x, ground[x]); mark(x, ground[x] - 12); }   // the banks stay open: nobody is to be shut in with the pond
  for (let y = 2; y < REST >> 2; y++) for (let x = rest.x0 - 20 >> 2; x < rest.x1 + 20 >> 2; x++) if (x > 0 && x < GW && !G[y * GW + x]) route[y * GW + x] = 1;
  for (let x = spawn.x - (spawnLeft ? 60 : 200) >> 2; x < spawn.x + (spawnLeft ? 200 : 60) >> 2; x++) { mark(clamp(x, HW, GW - HW), ground[x]); mark(clamp(x, HW, GW - HW), ground[x] - 11); }

  if (g.sheets) { const sx = spawn.x >> 2, sy = spawn.y >> 2; for (let y = sy - 28; y < sy; y++) for (let x = sx - 9; x < sx + 10; x++) if (!G[y * GW + x]) route[y * GW + x] = 1; stackUp(); shelves(); }      // not on top of him where he begins

  // ---- the clay: everything far enough from the way, wandering with noise
  const D = new Float32Array(N); for (let i = 0; i < N; i++) D[i] = route[i] ? 0 : 1e6;
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const i = y * GW + x; let d = D[i]; if (x) d = Math.min(d, D[i - 1] + 4); if (y) { d = Math.min(d, D[i - GW] + 4); if (x) d = Math.min(d, D[i - GW - 1] + 5.6); if (x < GW - 1) d = Math.min(d, D[i - GW + 1] + 5.6); } D[i] = d; }
  for (let y = GH - 1; y >= 0; y--) for (let x = GW - 1; x >= 0; x--) { const i = y * GW + x; let d = D[i]; if (x < GW - 1) d = Math.min(d, D[i + 1] + 4); if (y < GH - 1) { d = Math.min(d, D[i + GW] + 4); if (x < GW - 1) d = Math.min(d, D[i + GW + 1] + 5.6); if (x) d = Math.min(d, D[i + GW - 1] + 5.6); } D[i] = d; }
  const airAt = new Float32Array(GH); { let k = 0; const raw = new Float32Array(GH); for (let y = GH - 1; y >= 0; y--) { while (k < zones.length - 1 && y * 4 < (zones[k].y0 + zones[k + 1].y1) / 2) k++; raw[y] = zones[k].air; } for (let y = 0; y < GH; y++) { let s = 0, n = 0; for (let j = Math.max(0, y - 14); j < Math.min(GH, y + 15); j++) { s += raw[j]; n++; } airAt[y] = s / n; } }
  if (g.pipe) {      // the wall of the pipe: outside its bends, but never nearer to him than a hand's breadth, and it gives way to what is wider than it
    const lo = new Float32Array(GH), hi = new Float32Array(GH); for (let y = 0; y < GH; y++) { const [a, b] = pipeAt(y * 4); lo[y] = a; hi[y] = b; } for (const p of pads.slice(2)) if (p.kind !== 'mass') for (let y = Math.max(0, p.y - 170 >> 2); y < Math.min(GH, p.low + 150 >> 2); y++) { lo[y] = Math.min(lo[y], p.x0 - 26); hi[y] = Math.max(hi[y], p.x1 + 26); }
    for (let y = FLOOR - 230 >> 2; y < GH; y++) { lo[y] = 0; hi[y] = VW; } const soft = (a, f) => { const o = a.slice(), k = 12; for (let y = 0; y < GH; y++) { let s = 0; for (let j = -k; j <= k; j++) { const q = clamp(y + j, 0, GH - 1); s += f(o[clamp(q - 6, 0, GH - 1)], o[q], o[clamp(q + 6, 0, GH - 1)]); } a[y] = s / (2 * k + 1); } }; soft(lo, Math.min); soft(hi, Math.max);
    let c = M.side[0]; for (let y = 2, next = 0; y < GH; y++) { if (y >= next) { next = y + R(22, 58); c = M.side[(M.side.indexOf(c) + 1 + (rnd() * (M.side.length - 1) | 0)) % M.side.length]; } const e = 5 * Math.sin(Math.min(1, (next - y) / 4) * 1.57), a = lo[y] + e + 16 * (n2(y / 26, 71) - .5), b = hi[y] - e - 16 * (n2(y / 26, 93) - .5); for (let x = 0; x < GW; x++) { const X = x * 4; if (X >= a && X <= b) { x = Math.max(x, (b >> 2) - 1); continue; } const i = y * GW + x; if (!G[i] && !noFill[i] && D[i] >= 18) G[i] = c; } }
  }
  const lumps = R(130, 210), flat = R(.6, 1); for (const [x0, x1, y0, y1] of quiet) for (let y = Math.max(0, y0 >> 2); y < Math.min(GH, y1 >> 2); y++) for (let x = Math.max(0, x0 >> 2); x < Math.min(GW, x1 >> 2); x++) if (Math.min(x * 4 - x0, x1 - x * 4) > 110 * n1(y / 22, x1 / 50)) noFill[y * GW + x] = 1;
  const edge = new Float64Array(N).fill(1e9), wide = new Float64Array(N), hole = new Uint8Array(N);      // how far from his way a cell must be for clay: at least, and by the air of its zone
  for (let y = 13; y < FLOOR >> 2; y++) for (let x = 8; x < GW - 8; x++) { const i = y * GW + x, X = x * 4, Y = y * 4; if (noFill[i] || D[i] < 14) continue; const side = Math.min(1, (Math.min(X, VW - X) - 40) / 230);
    edge[i] = 54 * n2(X / 64 + 5, Y / 52); wide[i] = airAt[y] * (.35 + 1.15 * n1(X / lumps, Y / (lumps * flat)) + .25 * (n2(X / 46, Y / 40) - .5)) * (.55 + .45 * side) / g.mould; hole[i] = n2(X / 92 + 31, Y / 70) > .69 ? 1 : 0; }
  const clay = near => { let F = new Uint8Array(N);      // near: 1 as the zones ask, less: that much nearer to his way
  for (let i = 13 * GW; i < N; i++) if (D[i] >= 14 + edge[i] * near) { const r = wide[i] * near; if (D[i] > r && !(D[i] > r + 34 && hole[i])) F[i] = 1; }
  for (let t = 0; t < 2; t++) { const O = F.slice(); for (let y = 13; y < GH - 2; y++) for (let x = 8; x < GW - 8; x++) { const i = y * GW + x; let n = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) n += F[i + b * GW + a] || G[i + b * GW + a] ? 1 : 0; O[i] = n > 4 && D[i] >= 14 && !noFill[i] ? 1 : 0; } F = O; } return F; };
  let F = clay(1); if (g.fill) { let have = 0; for (let i = 0; i < N; i++) if (G[i] === M.soft) have++; const loads = F => { let n = have; for (let i = 0; i < N; i++) if (F[i] && !G[i]) n++; return n / N; }; for (let near = .85; near > .04 && loads(F) < g.fill; near *= .8) F = clay(near); }      // a layout that leaves little room still has as much to eat in it as the first one
  for (let i = 0; i < N; i++) if (F[i] && !G[i]) G[i] = M.soft;
  // hang what floats, drop what is too small to matter; then the veins and patches
  const fixed = i => materials[G[i]].fixed, hang = () => {
    const lab = new Uint8Array(N), q = []; const flood = (keep) => { const own = []; while (q.length) { const i = q.pop(); if (keep) own.push(i); for (const d of [-1, 1, -GW, GW]) { const j = i + d; if (j >= 0 && j < N && G[j] && !lab[j]) { lab[j] = 1; q.push(j); } } } return own; };
    for (let i = 0; i < N; i++) if (G[i] && !lab[i] && fixed(i)) { lab[i] = 1; q.push(i); } flood();
    for (let i = 0; i < N; i++) if (G[i] && !lab[i]) { lab[i] = 1; q.push(i); const own = flood(true), m = own.length < 150 ? 0 : M.hang; for (const j of own) G[j] = m; }
  }; hang();
  /** which colour of leftovers lies at (X, Y): each scrap its own lump, some 60 to 130 px */
  const lumpAt = M.motley && Array.from({ length: 2048 }, () => [rnd(), rnd(), M.motley[rnd() * M.motley.length | 0]]), lump = (X, Y) => { const a = X / 104, b = Y / 74, i = Math.floor(a), j = Math.floor(b); let d = 1e9, m = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const q = lumpAt[(i + u) * 37 + (j + v) * 101 & 2047], e = (i + u + q[0] - a) ** 2 + (j + v + q[1] - b) ** 2; if (e < d) { d = e; m = q[2]; } } return m; };
  for (let y = 13; y < GH; y++) for (let x = 8; x < GW - 8; x++) { const i = y * GW + x; if (G[i] !== M.soft) continue; const X = x * 4, Y = y * 4, v = Math.abs(n3(X / 250 + .8 * n4(X / 120, Y / 120), Y / 95) - .5); G[i] = v < g.veins ? M.tough : M.motley ? lump(X + 26 * (n4(X / 40, Y / 40) - .5), Y + 26 * (n4(X / 40 + 40, Y / 40) - .5)) : n4(X / 150 + 9, Y / 105) > 1 - g.patches ? M.soft2 : M.soft; }

  // ---- doors: clay stuffed into the way between two platforms
  const reached = p => { for (let x = HW; x < GW - HW; x++) if (p.top[x] >= 0) for (let y = p.top[x] - 8; y <= p.top[x] + 1; y++) if (y > 0 && C.been(y * GW + x)) return true; return false; };
  const everywhere = (upTo = 1e9) => {   // all he can reach from the spawn; at a gate he cannot jump past he is put on the far side
    C.look(0, GH, pools); C.go([Math.round(spawn.y / 4) * GW + (spawn.x >> 2)]); const real = [];
    for (const g of gates.slice().sort((a, b) => b.pad.y - a.pad.y)) { const s = starts(g.pad), k = pads.indexOf(g.pad); if (!s.length || pads.some((p, j) => j < k && !reached(p))) return null; /* all below it from below: not by dropping back from beyond */ g.real = !s.some(C.been); if (g.real) { real.push(g); C.more(s); } } return real;
  };
  for (const k0 of doors) { let done = false; for (const o of [0, -1, 1, -2, 2, -3, 3, -4, 4, -5]) { const k = k0 + o; if (done || k < 4 || k >= pads.length - 2) continue;
    const a = pads[k - 1], b = pads[k]; if (a.gate || b.gate || b.pool || a.pool || !legs[k] || gates.some(g => g.low === a || g.pad === a || Math.abs(g.pad.y - b.y) < 200 || Math.abs(g.low.y - b.y) < 120)) continue;
    const was = G.slice(), [mx, my] = legs[k][legs[k].length >> 1], rad = R(104, 130); for (let y = my - 48; y < my + 34; y++) for (let x = 8; x < GW - 8; x++) { const i = y * GW + x; if (!G[i] && Math.hypot(x - mx, (y - my + 7) * 1.15) * 4 < rad * (.85 + .3 * n2(x / 11, y / 11))) G[i] = M.tough; }
    let round = 0; for (let k = 0; k < 40; k++) { const a = k * .157, x = Math.round(mx + Math.cos(a) * rad / 3), y = Math.round(my - 7 + Math.sin(a) * rad / 3.4); if (was[clamp(y, 0, GH - 1) * GW + clamp(x, 0, GW - 1)]) round++; } C.look((a.y >> 2) - 30, (a.low >> 2) + 10, pools); const bite = starts(a).filter(n => [6, 9, 12].some(d => [-1, 1].some(s => [5, 8, 11].some(u => { const i = n - u * GW + s * d; return G[i] === M.tough && !was[i]; })))).length;   // it stands beside him, where he can bite it without jumping
    if (round < 13 || bite < 3) { G.set(was); continue; }
    const g = { kind: 'door', low: a, pad: b, rise: a.y - b.y, x: mx * 4, y: my * 4 }; gates.push(g); if (everywhere() && g.real) { b.gate = 'door'; done = true; } else { gates.pop(); G.set(was); } } }

  hang();

  // ---- is it a good shaft?
  if (!recovers()) return null;   // whoever falls down to the floor or into the pond must find his way up again on foot, from either side
  const real = everywhere(); if (!real || real.length < (simple ? 1 : g.gates.least) || real.length > (g.most || 4 + (g.rides || 0)) || g.rides && real.filter(q => q.kind === 'steam' || q.kind === 'bubble').length < g.rides) return null; for (const g of gates) if (!g.real) g.pad.gate = null;
  for (const p of pads) if (!reached(p)) return null;
  if (plot) { const l = vents.filter(v => clear((v.x >> 2) - 8, (v.y - v.h - 56) >> 2, (v.x >> 2) + 8, (v.y >> 2) - 2)); if (vents.some(v => v.must && !l.includes(v))) return null; vents.length = 0; vents.push(...l); }
  if (plot && !plot.proven((x, y, k = 8) => { for (let b = -k; b <= k; b++) for (let a = -5; a < 6; a++) if (C.been(((y >> 2) + b) * GW + (x >> 2) + a)) return true; return false; })) return null;

  if (!sound(2) || plot && !plot.still && !pads.every((p, k) => k < 3 || p.gate || surely({ C, GW, pools, starts, joins }, pads[k - 1], p))) return null; everywhere();   // and with all the clay in place every platform still leads to the next
  const kept0 = g.again ? keep() : null; let L = null; for (let k = 0; k < (g.again ? 4 : 1) && !L; k++) { if (k) { back(kept0); everywhere(); } L = furnish({ g, no, stage, kit, looks, own, stamps, simple, G, C, D, M, materials, pads, gates: real, pools, spawn, exit, rest, route, zones, vents, R, J, pick, shuffle, rnd, everywhere, reached, joins, starts, on, plot }); }      // where they can be laid again quickly: other things in the same shaft
  if (!L) return null; if (plot?.keep) L.keep = plot.keep.map(([x0, x1, y0, y1]) => ({ x0: x0 * 4, x1: x1 * 4, y0: y0 * 4, y1: y1 * 4 })); if (plot?.drips) L.drips = plot.drips.filter(m => !G[(m.y - 40 >> 2) * GW + (m.x >> 2)]); if (plot?.still && L.covers && L.covers.length < pads.filter(p => p.kind === 'alcove').length) return null; if (plot?.still) for (const c of L.checkpoints) c.reach = 300;      // the flags hang in alcoves beside his way: one is his as soon as he stands in front of it
  if (M.iron) for (const { p, gx, gy, flip, firm } of stamps) if (firm) for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) { const k = (gy + j) * GW + gx + i; if (p.mask[j * p.w + (flip ? p.w - 1 - i : i)] && G[k] === looks[p.look]) G[k] = M.iron; }
  return raise({ ...L, W: VW, H, name: `Shaft ${seed}`, seed, cells: G, materials, pools, spawn, exit, stamps, rnd, info: { tries: no + 1, simple: +simple, ...(plot && { layout: g.laid, count: plot.count, treats: plot.treats.map(t => ({ ...t, y: t.y + ROOM })), ...(plot.ways && { ways: plot.ways.map(w => ({ x: w.x, y: w.y + ROOM, lit: !!w.lit })) }), forks: plot.forks.map(t => ({ ...t, y: t.y + ROOM, over: t.over + ROOM })) }), pads: pads.map(p => ({ kind: p.kind, x0: p.x0, x1: p.x1, y: p.y, low: p.low, gate: p.gate || null, ...(p.dig && { dig: p.dig.map(([x, y]) => [x, y + ROOM]) }), ...(p.crack && { crack: p.crack.map(([x, y]) => [x, y + ROOM]) }) })), gates: real.map(g => ({ kind: g.kind, y0: g.low.y, y1: g.pad.y })), zones: zones.map(z => ({ name: z.name, y0: z.y0, y1: z.y1 })), jumpable: 1 - real.reduce((s, g) => s + (g.kind === 'steam' || g.kind === 'bubble' ? 0 : Math.max(0, g.rise)), 0) / (FLOOR - TOP) } }, { g, stage, M, R, J, rest, n1, kit, looks, own, pick, shuffle, rnd });
}
const springs = materials => materials.some(m => m && m.bounce) ? Uint8Array.from(materials, m => m && m.bounce ? 1 : 0) : null;

// ---- scraps of food, cut straight out of cells: s = size; each part is [material, inside(x, y)] with y up from what it lies on
const disc = (cx, cy, r, ry = r) => (x, y) => ((x - cx) / r) ** 2 + ((y - cy) / ry) ** 2 <= 1, both = (a, b) => (x, y) => a(x, y) && b(x, y), not = a => (x, y) => !a(x, y);
const FOOD = {
  peas: { w: 84, h: 22, low: 1, parts: [['peas', (x, y) => [-31, 0, 31].some(c => disc(c, 9, 12)(x, y))]] },
  corn: { w: 80, h: 22, low: 1, parts: [['corn', (x, y) => [-28, 0, 28].some(c => Math.abs(x - c) < 11 - y * .1 && y < 21)]] },
  chip: { w: 60, h: 20, low: 1, parts: [['chip', (x, y) => Math.abs(x) < 29 && y < 15 + 5 * Math.sin(x * .17) - Math.max(0, Math.abs(x) - 20) * .8]] },
  carrot: { w: 92, h: 30, low: 1, parts: [['peas', (x, y) => x < -30 && x > -48 && Math.abs(y - 14 - (x + 30) * -.5) < 9], ['carrot', (x, y) => x > -34 && x < 42 && Math.abs(y - 12) < 13 - (x + 34) * .11]] },
  sausage: { w: 96, h: 26, low: 1, parts: [['sausage', (x, y) => Math.abs(y - 12 - x * x * .003) < 12 && Math.abs(x) < 46 - Math.max(0, Math.abs(y - 13) - 6)], ['dough', disc(38, 15, 7, 8)]] },
  cheese: { w: 92, h: 56, parts: [['cheese', (x, y) => Math.abs(x) < 44 && y < 14 + (x + 44) * .46 && !disc(20, 27, 9)(x, y) && !disc(-6, 14, 7)(x, y)]] },
  bread: { w: 66, h: 58, parts: [['crust', (x, y) => (Math.abs(x) < 26 && y < 44) || disc(0, 42, 32, 15)(x, y)], ['dough', (x, y) => (Math.abs(x) < 18 && y > 7 && y < 40) || disc(0, 40, 22, 9)(x, y)]], bite: disc(32, 54, 13) },
  doughnut: { w: 68, h: 66, parts: [['dough', disc(0, 32, 33)], ['icing', (x, y) => Math.hypot(x, y - 33) < 25 + 2.5 * Math.sin(Math.atan2(y - 33, x) * 7)]], bite: (x, y) => disc(0, 32, 10)(x, y) || disc(28, 56, 14)(x, y) },
  pizza: { w: 92, h: 80, parts: [['cheese', (x, y) => y < 66 && Math.abs(x) < 9 + y * .42], ['sausage', (x, y) => disc(-14, 48, 9)(x, y) || disc(14, 42, 9)(x, y) || disc(-1, 22, 8)(x, y)], ['crust', (x, y) => y > 60 && y < 78 && Math.abs(x) < 46 - Math.abs(y - 69) * .6]] },
};

/** one scrap of food, s = size, its foot in the middle at px x on the floor whose top is at px y */
function scrap(G, M, name, x, y, s, flip) { const F = FOOD[name], w = F.w * s / 2; for (let gy = Math.floor((y - F.h * s) / 4); gy < y / 4; gy++) for (let gx = x - w >> 2; gx <= x + w >> 2; gx++) { const u = (gx * 4 + 2 - x) / s * flip, v = Math.max(.5, (y - gy * 4 - 2) / s + 1); if (F.bite && F.bite(u, v) || G[gy * GW + gx]) continue; let m = 0; for (const [q, inside] of F.parts) if (inside(u, v)) m = M.food[q]; if (m) G[gy * GW + gx] = m; } }
/** The boss's room, by its kind: what stands in it when he comes in. -> { boss, ledges, exit, friend }, or null when the ledges did not work out. X mirrors x: as if the way in were on the left */
const ROOMS = {
  monkey({ g, stage, L, G, M, R, J, X, S, fl, up, kit, looks, own, pick, shuffle, rnd }) {
    // a little to eat to begin with, all of it low, between the way in and him
    const boss = { kind: stage.boss.kind, x: X(Math.round(R(870, 890) / 4) * 4), y: S }, low = shuffle(['peas', 'chip', 'corn', 'carrot', 'sausage']); for (const [k, x] of [[0, 330], [1, 492], [2, 616]]) { scrap(G, M, low[k], X(x), S, 1, k & 1 ? 1 : -1); L.food.push({ kind: low[k], x: X(x), y: S }); }
    for (const c of [410, 570]) { const w = R(52, 66), h = R(6, 10), m = c < 500 ? M.soft : M.soft2; for (let x = X(c) - w >> 2; x < X(c) + w >> 2; x++) { const k = Math.round(h * (.5 + .5 * Math.cos((x * 4 - X(c)) / w * Math.PI))); for (let y = fl - k; y < fl; y++) if (!G[y * GW + x]) G[y * GW + x] = m; } }
    // ledges that leave him the whole floor (he is 400 px tall): a shelf on each wall, too short to touch his head, that a boosted jump with any poop reaches; three more above his head, from one to the next on foot, from a shelf with a short boost
    const ledges = []; { const sort = (kind, w) => { const l = kit.pieces.filter(p => p.kind === kind), d = Math.min(...l.map(p => Math.abs((p.x1 - p.x0) * 4 - w))); return pick(l.filter(p => Math.abs((p.x1 - p.x0) * 4 - w) < d + 10)); }, C = climber(G); C.bounce = springs(L.materials);
      for (let t = 0; t < 12; t++) {
        const n = L.stamps.length, was = G.slice(0, up * GW), j = t < 8 ? 1 : 0, put = (l, x, h) => place(G, L.stamps, looks, l, x, S - h - 4 * (R(0, 3) * j | 0), rnd() < .5), shelf = s => put(sort('ledge', 120), s < 0 ? 36 : VW - 36, 292), a = shelf(-1), b = shelf(1), c = put(sort('ledge', j ? pick([176, 232]) : 232), 306 + J(8) * j, 476), d = put(sort('ledge', j ? pick([176, 232]) : 232), 974 + J(8) * j, 476), e = put(rnd() < .5 && j ? sort('arc', 232) : sort('ledge', 232), 640 + J(14) * j, 548), row = [c, e, d];
        const on = q => { const l = []; for (let x = (q.x0 >> 2) + 1; x < q.x1 >> 2; x++) for (let y = (q.y >> 2) - 1; y < (q.y >> 2) + 7; y++) if (x > HW && x < GW - HW && C.stands(x, y)) { l.push(y * GW + x); break; } return l; }, leads = (p, q) => { C.anew(); let k = 0; return C.go(on(p), n => { const x = (n % GW) * 4, y = (n / GW | 0) * 4; return x > q.x0 - 8 && x < q.x1 + 8 && y >= q.y - 4 && y < q.y + 28 && ++k > 4; }) >= 0; };
        C.look(20, (S - 420) >> 2); if (row.every((q, i) => !i || leads(row[i - 1], q) && leads(q, row[i - 1]))) { ledges.push(a, ...row, b); break; } G.set(was); L.stamps.length = n; } }
    return ledges.length && { boss, ledges, exit: { x: X(1150), y: S - 130 } };
  },
  /** in the middle of the floor, rooted there, and it does not walk (R7.2). A ladder of ledges up each side, both climbed with plain jumps from the floor and both reached from its cap (400 px up);
   *  on the far side the last two are the way out and, beside it, the ledge with the friend's jar; on the near one there is something to eat on top */
  mushroom({ g, stage, L, G, M, R, J, X, S, fl, up, kit, looks, own, pick, shuffle, rnd }) {
    const boss = { kind: stage.boss.kind, x: VW / 2, y: S }, C = climber(G); C.bounce = springs(L.materials);
    const sort = (kind, w) => { const l = kit.pieces.filter(p => p.kind === kind), d = Math.min(...l.map(p => Math.abs((p.x1 - p.x0) * 4 - w))); return pick(l.filter(p => Math.abs((p.x1 - p.x0) * 4 - w) < d + 10)); };
    const near = [['block', 84, 298, 76], ['ledge', 164, 124, 156], ['ledge', 112, 304, 238], ['ledge', 164, 124, 320], ['ledge', 112, 308, 402], ['ledge', 164, 124, 484]], far = [['ledge', 164, 1160, 84], ['ledge', 112, 992, 168], ['ledge', 164, 1160, 252], ['ledge', 112, 992, 336], ['ledge', 164, 1160, 420], ['ledge', 164, 966, 502]];
    for (let t = 0; t < 12; t++) {
      const n = L.stamps.length, was = G.slice(0, up * GW), j = t < 8 ? 1 : 0, lay = l => l.map(([kind, w, x, h]) => place(G, L.stamps, looks, sort(kind, w), X(x + (kind === 'block' ? 0 : J(5) * j)), S - h, rnd() < .5));
      const a = lay(near), b = lay(far), on = q => { const l = []; for (let x = (q.x0 >> 2) + 1; x < q.x1 >> 2; x++) for (let y = (q.y >> 2) - 1; y < (q.y >> 2) + 7; y++) if (x > HW && x < GW - HW && C.stands(x, y)) { l.push(y * GW + x); break; } return l; }, leads = (from, q) => { C.anew(); let k = 0; return C.go(from, n => { const x = (n % GW) * 4, y = (n / GW | 0) * 4; return x > q.x0 - 8 && x < q.x1 + 8 && y >= q.y - 4 && y < q.y + 28 && ++k > 4; }) >= 0; };
      C.look(20, fl + 2); const floor = []; for (let x = 280 >> 2; x < 1000 >> 2; x++) if (C.stands(x, fl)) floor.push(fl * GW + x);
      if ([a, b].every(l => l.every((q, i) => leads(i ? on(l[i - 1]) : floor, q)))) {
        // something to eat: on the floor beside it, and more on the ledges
        const low = shuffle(['peas', 'chip', 'corn', 'carrot', 'sausage']), eat = (k, x, y, s = 1) => { scrap(G, M, low[k], x, y, s, k & 1 ? 1 : -1); L.food.push({ kind: low[k], x, y }); }, mid = q => (q.x0 + q.x1) / 2;
        eat(0, X(440), S); eat(1, X(850), S); eat(2, mid(a[3]), a[3].y, .9); eat(3, mid(a[5]), a[5].y); eat(4, mid(b[2]), b[2].y, .9);
        for (const c of [392, 880]) { const w = R(40, 52), h = R(6, 10); for (let x = X(c) - w >> 2; x < X(c) + w >> 2; x++) { const k = Math.round(h * (.5 + .5 * Math.cos((x * 4 - X(c)) / w * Math.PI))); for (let y = fl - k; y < fl; y++) if (!G[y * GW + x]) G[y * GW + x] = M.soft; } }
        const exit = { x: X(1156), y: b[4].y - 130 }, friend = stage.friend ? { kind: stage.friend, x: Math.round(mid(b[5]) / 4) * 4, y: b[5].y } : null; return { boss, ledges: [...a, ...b], exit, friend };
      }
      G.set(was); L.stamps.length = n;
    }
    return null;
  },
  /** the furnace in the middle of the floor against the wall behind (R8.1): iron, with a shoulder on each side as a step and a flue out of its top; two more flues out of the side walls. All that he can stand on lies on rows
   *  76 px apart, so that steam can blast along one row and leave the next ones alone. Up both sides with plain jumps; on the far side the last two ledges are the way out and the friend's */
  stoker({ g, stage, L, G, M, R, J, X, S, fl, up, kit, looks, own, pick, shuffle, rnd }) {
    const STEP = 76, FLUE = 104, C = climber(G), one = k => kit.pieces.find(p => p.kind === k), sort = (kind, w) => { const l = kit.pieces.filter(p => p.kind === kind), d = Math.min(...l.map(p => Math.abs((p.x1 - p.x0) * 4 - w))); return pick(l.filter(p => Math.abs((p.x1 - p.x0) * 4 - w) < d + 10)); };
    const IRON = own[kit.own.findIndex(m => m.name === 'Iron')], link = kit.pieces.filter(p => p.kind === 'ledge').sort((a, b) => (/iron/i.test(kit.looks[b.look].name) - /iron/i.test(kit.looks[a.look].name)) || (a.x1 - a.x0) - (b.x1 - b.x0))[0];      // the links are iron, to look at and to chew on: whoever eats one, or digs himself in under it, never gets back up
    // each half: the shoulder of the furnace (1); a link (2), some 65 px from the furnace so that he falls through beside his own heap, that also leads over the furnace top, from where the chimney is shot at; a ledge (3) over his reach (touching him hurts up to 153 px, the tail 34); 4, 5 and 6 are the way out.
    // FLUE, how high the wall flues' mouths are: at 104 they are hit from the floor and the link, not from ledge 3, and the scripted fight takes about 300 s; at 200 ledge 3 plugs them in a second, but the script, that does not think of it, needs 524 s (36 seeds each)
    const near = [['step', 0], ['link', 112, 358, 2], ['ledge', 112, 246, 3], ['ledge', 164, 138, 4], ['ledge', 112, 336, 5], ['ledge', 164, 134, 6]], far = [['step', 1], ['link', 112, 922, 2], ['ledge', 112, 1034, 3], ['ledge', 164, 1142, 4], ['ledge', 164, 912, 5], ['ledge', 164, 1130, 6]];
    for (let t = 0; t < 12; t++) {
      const n = L.stamps.length, was = G.slice(0, up * GW), j = t < 8 ? 1 : 0; place(G, L.stamps, looks, one('furnace'), VW / 2, S - 4 * STEP, false, own); for (const s of [-1, 1]) place(G, L.stamps, looks, one('flue'), s < 0 ? 68 : VW - 68, S - FLUE - 48, s > 0, own);
      const steps = [-1, 1].map(s => ({ x0: VW / 2 + s * 138 - 22, x1: VW / 2 + s * 138 + 22, y: S - STEP })), lay = l => l.map(([kind, w, x, row]) => kind === 'step' ? { ...steps[(X(0) ? 1 : 0) ^ w], kind, iron: true } : place(G, L.stamps, kind === 'link' ? looks.map(() => IRON) : looks, kind === 'link' ? link : sort(kind, w), X(x + J(4) * j), S - STEP * row, rnd() < .5)), a = lay(near), b = lay(far);
      const on = q => { const l = []; for (let x = (q.x0 >> 2) + 1; x < q.x1 >> 2; x++) for (let y = (q.y >> 2) - 1; y < (q.y >> 2) + 7; y++) if (x > HW && x < GW - HW && C.stands(x, y)) { l.push(y * GW + x); break; } return l; }, leads = (from, q) => { C.anew(); let k = 0; return C.go(from, n => { const x = (n % GW) * 4, y = (n / GW | 0) * 4; return x > q.x0 - 8 && x < q.x1 + 8 && y >= q.y - 4 && y < q.y + 28 && ++k > 4; }) >= 0; };
      const top = { x0: VW / 2 - 116, x1: VW / 2 + 116, y: S - 3 * STEP }, mouth = { x0: VW / 2 - 48, x1: VW / 2 + 48, y: S - 4 * STEP };
      C.look(20, fl + 2); const floor = s => { const l = []; for (let x = X(s < 0 ? 380 : 880) - 60 >> 2; x < X(s < 0 ? 380 : 880) + 60 >> 2; x++) if (C.stands(x, fl)) l.push(fl * GW + x); return l; };
      if ([a, b].every((l, s) => l.every((q, i) => leads(i ? on(l[i - 1]) : floor(s ? 1 : -1), q))) && leads(on(a[1]), top) && leads(on(b[1]), top) && leads(on(top), b[1]) && leads(on(top), a[1]) && leads(on(top), mouth)) {
        const low = shuffle(['peas', 'chip', 'corn', 'carrot', 'sausage']), eat = (k, x, y, s = 1) => { scrap(G, M, low[k], x, y, s, k & 1 ? 1 : -1); L.food.push({ kind: low[k], x, y }); }, mid = q => (q.x0 + q.x1) / 2;
        eat(0, X(420), S); eat(1, mid(a[4]), a[4].y, .9); eat(2, mid(a[3]), a[3].y, .9); eat(3, mid(a[5]), a[5].y); eat(4, mid(b[3]), b[3].y, .9);
        for (const c of [410]) { const w = R(52, 62)      /* his half of the floor is left clear for him */, h = R(6, 10); for (let x = X(c) - w >> 2; x < X(c) + w >> 2; x++) { const k = Math.round(h * (.5 + .5 * Math.cos((x * 4 - X(c)) / w * Math.PI))); for (let y = fl - k; y < fl; y++) if (!G[y * GW + x]) G[y * GW + x] = M.soft; } }
        L.hints.push({ x0: VW / 2 - 330, x1: VW / 2 + 330, y0: S - 420, y1: S + 4, text: g.hints.room });
        return { boss: { kind: stage.boss.kind, x: X(1000), y: S }, ledges: [...a, ...b].filter(q => !q.iron), exit: { x: X(1124), y: b[5].y - 130 }, friend: stage.friend ? { kind: stage.friend, x: Math.round(mid(b[4]) / 4) * 4, y: b[4].y } : null,
          fields: { furnace: { x: VW / 2, y: S, w: 320, h: 3 * STEP }, door: { x: VW / 2, y: S - 72 }, flues: [{ x: VW / 2, y: S - 4 * STEP, dx: 0, dy: -1 }, { x: 100, y: S - FLUE, dx: 1, dy: 0 }, { x: VW - 100, y: S - FLUE, dx: -1, dy: 0 }], rows: [0, 1, 2, 3, 4].map(k => S - k * STEP) } };
      }
      G.set(was); L.stamps.length = n;
    }
    return null;

  },
  /** The Washer's (R9.1): a bare floor the width of the room, for it slides the length of it. It is 336 px tall and comes to within 20 px of both walls. A stair of thin boards up each side, the middle left open for whoever fights from the
   *  floor (thick ones are in the way of whoever aims at its door), and no board a lid on the next step. Standing 150 px up is out of its reach; the boards are shade from its hose. A washing line over its head from one side to the other */
  washer({ g, stage, L, G, M, R, J, X, S, fl, up, kit, looks, own, pick, shuffle, rnd }) {
    const C = climber(G), sort = (kind, w) => { const l = kit.pieces.filter(p => p.kind === kind), d = Math.min(...l.map(p => Math.abs((p.x1 - p.x0) * 4 - w))); return pick(l.filter(p => Math.abs((p.x1 - p.x0) * 4 - w) < d + 10)); };
    const high = [0, 84, 156, 232, 304, 380, 456], cut = (p, n) => ({ ...p, mask: p.mask.map((v, i) => i / p.w < p.line + n ? v : 0) });      // cut: the board without its underside
    const near = [[112, 500, 84], [112, 384, 156], [112, 268, 232], [164, 134, 304], [112, 322, 380], [112, 158, 456]], far = near.map(([w, x, h]) => [w, VW - x, h]);
    for (let t = 0; t < 12; t++) {
      const n = L.stamps.length, was = G.slice(0, up * GW), j = t < 8 ? 1 : 0, lay = l => l.map(([w, x, k]) => place(G, L.stamps, looks, cut(sort('ledge', w), 5), X(x + J(4) * j), S - k, rnd() < .5)), a = lay(near), b = lay(far);
      const on = q => { const l = []; for (let x = (q.x0 >> 2) + 1; x < q.x1 >> 2; x++) for (let y = (q.y >> 2) - 1; y < (q.y >> 2) + 7; y++) if (x > HW && x < GW - HW && C.stands(x, y)) { l.push(y * GW + x); break; } return l; }, leads = (from, q) => { C.anew(); let k = 0; return C.go(from, n => { const x = (n % GW) * 4, y = (n / GW | 0) * 4; return x > q.x0 - 8 && x < q.x1 + 8 && y >= q.y - 4 && y < q.y + 28 && ++k > 4; }) >= 0; };
      C.look(20, fl + 2); const floor = []; for (let x = 280 >> 2; x < 1000 >> 2; x++) if (C.stands(x, fl)) floor.push(fl * GW + x);
      if ([a, b].every(l => l.every((q, i) => leads(i ? on(l[i - 1]) : floor, q)))) {
        const low = shuffle(['peas', 'chip', 'corn', 'carrot', 'sausage']), eat = (k, x, y, s = 1) => { scrap(G, M, low[k], x, y, s, k & 1 ? 1 : -1); L.food.push({ kind: low[k], x, y }); }, mid = q => (q.x0 + q.x1) / 2;
        eat(0, X(330), S); eat(1, X(800), S); const wallward = q => Math.round(q.x0 < VW / 2 ? q.x0 + 48 : q.x1 - 48), inner = q => q.x0 < VW / 2 ? q.x1 - 34 : q.x0 + 34; eat(2, wallward(a[3]), a[3].y, .9); eat(3, mid(a[5]), a[5].y); eat(4, wallward(b[3]), b[3].y, .9);
        L.hints.push({ x0: Math.min(X(250), X(900)), x1: Math.max(X(250), X(900)), y0: S - 420, y1: S + 4, text: g.hints.room });
        const e = [a[4], b[4]].sort((p, q) => p.x0 - q.x0); L.lines.push({ x0: e[0].x1 + 12, y0: e[0].y - 14, x1: e[1].x0 - 12, y1: e[1].y - 14, sag: 30 });
        return { boss: { kind: stage.boss.kind, x: X(VW - 198), y: S }, ledges: [...a, ...b], exit: { x: X(1122), y: b[5].y - 130 }, friend: stage.friend ? { kind: stage.friend, x: Math.round(mid(b[4]) / 4) * 4, y: b[4].y } : null,
          fields: { rows: high.map(h => S - h), perches: [[inner(a[3]), a[3]], [inner(b[3]), b[3]], [mid(a[1]), a[1]], [mid(b[1]), b[1]]].map(([x, q]) => ({ x: Math.round(x), y: q.y })) } };
      }
      G.set(was); L.stamps.length = n;
    }
    return null;
  },
  /** The Disposal's (R9.2): the grease trap, its floor under 170 px of water from wall to wall. He comes up through the door into the water. A stair of ledges up each side, from 90 px over the water, which is as high as he gets out of it; the
   *  first four are within its lunge (330 px), the upper two are not. All of them near the walls, the middle is its own. On the walls shelves of steel, further in what got stuck there */
  shark({ g, stage, L, G, M, R, J, X, S, fl, up, kit, looks, own, pick, shuffle, rnd }) {
    const C = climber(G), W = S - 172, sea = { x0: LEFT, x1: RIGHT, y: W, depth: S - W }, of = (kind, w) => { const l = kit.pieces.filter(p => p.kind === kind), d = Math.min(...l.map(p => Math.abs((p.x1 - p.x0) * 4 - w))); return pick(l.filter(p => Math.abs((p.x1 - p.x0) * 4 - w) < d + 10)); };
    const cut = (p, n) => ({ ...p, mask: p.mask.map((v, i) => i / p.w < p.line + n ? v : 0) });      // thin: what is thick stands in the way of his aim at its mouth
    const near = [['rim', 180, 128, 90], ['ledge', 112, 318, 154], ['rim', 180, 128, 228], ['ledge', 112, 318, 300], ['rim', 180, 128, 374], ['ledge', 112, 306, 444]], far = near.map(([k, w, x, h]) => [k, w, VW - x, h]);
    for (let t = 0; t < 12; t++) {
      const n = L.stamps.length, was = G.slice(0, up * GW), j = t < 8 ? 1 : 0, lay = l => l.map(([k, w, x, h]) => { const p = cut(of(k, w), k === 'rim' ? 7 : 5), left = X(x) < VW / 2, q = k === 'rim' ? 0 : J(4) * j; return place(G, L.stamps, looks, p, k === 'rim' ? left ? LEFT - 8 + (p.x1 - p.x0) * 2 : RIGHT + 8 - (p.x1 - p.x0) * 2 : X(x + q), W - h, k === 'rim' ? !left : rnd() < .5); }), a = lay(near), b = lay(far);
      const on = q => { const l = []; for (let x = (q.x0 >> 2) + 1; x < q.x1 >> 2; x++) for (let y = (q.y >> 2) - 1; y < (q.y >> 2) + 7; y++) if (x > HW && x < GW - HW && C.stands(x, y)) { l.push(y * GW + x); break; } return l; }, leads = (from, q) => { C.anew(); let k = 0; return C.go(from, n => { const x = (n % GW) * 4, y = (n / GW | 0) * 4; return x > q.x0 - 8 && x < q.x1 + 8 && y >= q.y - 4 && y < q.y + 28 && ++k > 4; }) >= 0; };
      C.look(20, fl + 2); if ([a, b].every(l => l.every((q, i) => !i || leads(on(l[i - 1]), q)))) {
        const low = shuffle(['peas', 'chip', 'corn', 'carrot', 'sausage', 'peas']), mid = q => (q.x0 + q.x1) / 2, eat = (k, q, s = .9) => { const x = Math.round(q.x0 < VW / 2 ? q.x0 + 52 : q.x1 - 52); scrap(G, M, low[k], x, q.y + 4, s, k & 1 ? 1 : -1); L.food.push({ kind: low[k], x, y: q.y }); }; eat(0, a[2]); eat(1, b[2]); eat(2, a[4]); eat(3, a[1], .7); eat(4, b[1], .7);
        L.hints.push({ x0: Math.min(X(100), X(900)), x1: Math.max(X(100), X(900)), y0: W - 340, y1: S + 4, text: g.hints.room }); L.pools.push({ kind: 'water', x0: LEFT, x1: RIGHT, y0: W, y1: S });
        C.look(20, fl + 2); const inner = q => q.x0 < VW / 2 ? q.x1 - 34 : q.x0 + 34, spot = (x, q) => { const l = on(q).map(n => ({ x: (n % GW) * 4, y: (n / GW | 0) * 4 })).filter(p => Math.abs(p.y - q.y) < 13).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x)); return l[0] || { x: Math.round(x), y: q.y }; }; return { boss: { kind: stage.boss.kind, x: VW / 2, y: S }, ledges: [...a, ...b], exit: { x: X(1140), y: b[4].y - 130 }, friend: stage.friend ? { kind: stage.friend, ...spot(mid(b[5]), b[5]) } : null,
          fields: { sea, rows: [S, ...[90, 154, 228, 300, 374, 444].map(h => W - h)], perches: [[mid(a[4]), a[4]], [mid(b[4]), b[4]], [inner(a[5]), a[5]], [inner(b[5]), b[5]]].map(([x, q]) => spot(x, q)) } };
      }
      G.set(was); L.stamps.length = n;
    }
    return null;
  },
  /** The Hand's (R9.3): the bathroom over the bowl. Three rows of shelves on the walls, one over the other 156 px apart, so that each is the roof of the one below (cover from the flush); a step halfway between every two, further in; one
   *  more shelf in the middle, for the floor to have cover there too. The rest is open: it hangs in the middle and comes down on whatever row he is on. All of it thin, he must see and shoot past it. The lever is on the wall by the way in, out of reach */
  hand({ g, stage, L, G, M, R, J, X, S, fl, up, kit, looks, own, pick, shuffle, rnd }) {
    const C = climber(G), LOOK = kit.looks.findIndex(m => /^Tile/.test(m.name)), cut = (p, n) => ({ ...p, mask: p.mask.map((v, i) => i / p.w < p.line + n ? v : 0) }), of = (kind, w, look) => { let l = kit.pieces.filter(p => p.kind === kind && (look == null || p.look === look)); const d = Math.min(...l.map(p => Math.abs((p.x1 - p.x0) * 4 - w))); return pick(l.filter(p => Math.abs((p.x1 - p.x0) * 4 - w) < d + 10)); };
    const near = [['step', 385, 78], ['wall', 232, 156], ['step', 385, 234], ['wall', 232, 312], ['step', 385, 390], ['wall', 232, 468], ['step', 385, 546], ['wall', 168, 622]], far = near.map(([k, x, h]) => [k, k === 'step' ? VW - x : x, h, 1]);
    for (let t = 0; t < 12; t++) {
      const n = L.stamps.length, was = G.slice(0, up * GW), j = t < 8 ? 1 : 0, lay = l => l.map(([k, v, h, s]) => { const p = cut(k === 'wall' ? of('ledge', v, LOOK) : of('ledge', 112), 5), w = (p.x1 - p.x0) * 4, x = k === 'wall' ? X(s ? RIGHT + 8 - w / 2 : LEFT - 8 + w / 2) : X(v + J(5) * j); return place(G, L.stamps, looks, p, x, S - h, rnd() < .5); }), a = lay(near), b = lay(far), m = place(G, L.stamps, looks, cut(of('ledge', 168), 5), VW / 2, S - 156, false);
      const on = q => { const l = []; for (let x = (q.x0 >> 2) + 1; x < q.x1 >> 2; x++) for (let y = (q.y >> 2) - 1; y < (q.y >> 2) + 7; y++) if (x > HW && x < GW - HW && C.stands(x, y)) { l.push(y * GW + x); break; } return l; }, leads = (from, q) => { C.anew(); let k = 0; return C.go(from, n => { const x = (n % GW) * 4, y = (n / GW | 0) * 4; return x > q.x0 - 8 && x < q.x1 + 8 && y >= q.y - 4 && y < q.y + 28 && ++k > 4; }) >= 0; };
      C.look(20, fl + 2); const floor = []; for (let x = 280 >> 2; x < 1000 >> 2; x++) if (C.stands(x, fl)) floor.push(fl * GW + x);
      if ([a, b].every(l => l.every((q, i) => leads(i ? on(l[i - 1]) : floor, q)))) {
        const low = shuffle(['peas', 'chip', 'corn', 'carrot', 'sausage', 'peas', 'chip']), mid = q => (q.x0 + q.x1) / 2, eat = (k, x, y, s = .9) => { x = Math.round(x); scrap(G, M, low[k], x, y + (y < S ? 4 : 0), s, k & 1 ? 1 : -1); L.food.push({ kind: low[k], x, y }); };
        eat(0, 560, S); eat(1, 760, S); eat(2, 660, m.y, .7); eat(3, X(130), a[1].y, .8); eat(4, X(1150), b[1].y, .8); eat(5, X(1150), b[3].y, .8);
        L.hints.push({ x0: VW / 2 - 360, x1: VW / 2 + 360, y0: S - 330, y1: S + 4, text: g.hints.room }); C.look(20, fl + 2);
        const spot = (x, q) => { const l = on(q).map(n => ({ x: (n % GW) * 4, y: (n / GW | 0) * 4 })).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x)); return l[0] || { x: Math.round(x), y: q.y }; };
        return { boss: { kind: stage.boss.kind, x: VW / 2, y: 80 }, ledges: [...a, ...b, m], exit: { x: X(1152), y: b[7].y - 130 }, friend: stage.friend ? { kind: stage.friend, ...spot(mid(b[6]) + X(1152) * .1 - mid(b[6]) * .1, b[6]) } : null,
          fields: { rows: [S, S - 156, S - 312, S - 468], lever: { x: X(80), y: S - 560 }, perches: [spot(mid(a[5]), a[5]), spot(mid(b[5]), b[5]), spot(mid(a[4]), a[4]), spot(mid(b[4]), b[4])] } };
      }
      G.set(was); L.stamps.length = n;
    }
    return null;
  },
};
/** The arena on top of the climb (R4.1): everything of the climb moves down by ROOM; then the room, the way up into it from the rest, the ledges, where the boss starts and the exit (ROOMS: a room for each kind of boss). Null = the ledges did not work out. */
function raise(L, { g, stage, M, R, J, rest, n1, kit, looks, own, pick, shuffle, rnd }) {
  const up = ROOM / CELL, G = new Uint8Array((GH + up) * GW), S = ROOM - 80, fl = S / CELL, side = rest.side, X = v => side < 0 ? v : VW - v, box = (x0, x1, y0, y1, m) => { for (let y = y0 >> 2; y < y1 >> 2; y++) for (let x = Math.min(X(x0), X(x1)) >> 2; x < Math.max(X(x0), X(x1)) >> 2; x++) if (!m || !G[y * GW + x]) G[y * GW + x] = m; };   // X: as if the way in were on the left
  for (const l of [L.checkpoints, L.enemies, L.pickups, L.streams, L.lamps, L.food, [L.spawn], L.steam || [], L.valves || [], L.belts || [], L.chutes || [], L.ropes || [], L.covers || [], L.drips || []]) for (const o of l) { o.y += ROOM; if (o.anchor) o.anchor.y += ROOM; if (o.to && o.to.y) o.to.y += ROOM; }
  for (const l of [L.pools, L.hints, L.info.gates, L.info.zones, L.pipes || [], L.lines || [], L.blades || [], L.surges || [], L.keep || []]) for (const o of l) { o.y0 += ROOM; o.y1 += ROOM; } for (const p of L.info.pads) { p.y += ROOM; p.low += ROOM; } for (const s of L.stamps) { s.gy += up; if (s.clip) { s.clip.y0 += up; s.clip.y1 += up; } }
  // the room: brick sides, a ceiling, and a floor nobody eats away in a hurry
  bricks(G, up, { rnd, pick, J, n1, M }); G.set(L.cells, up * GW); for (let x = 0; x < GW; x++) { const h = 17 + 3 * n1(x / 24, 90) | 0; for (let y = 0; y < h; y++) G[y * GW + x] = M.side[0]; for (let y = fl; y < up; y++) G[y * GW + x] = M.floor; }
  for (let y = ROOM + REST - 44 >> 2; y < (ROOM + REST >> 2) + 5; y++) for (let x = rest.x0 >> 2; x < rest.x1 >> 2; x++) if (G[y * GW + x] === M.tough) G[y * GW + x] = M.soft;   // no hard veins in his sofa
  // the way up: a gap in the floor by the side wall, two steps of tough clay under it
  const door = [100, 240], y0 = ROOM + REST; box(...door, S, ROOM + 8, 0); box(LEFT - 8, door[0] + 36, S + 76, y0, M.tough); box(door[0] + 36, door[0] + 92, ROOM + 60, y0, M.tough);
  // which power-ups are there is the world's choice, by rank; the first one, near the start, is the last to go (its hint comes with it)
  { const l = L.pickups.filter(p => p.kind === 'powerup'), s = [l[0], ...shuffle(l.slice(1))]; s.forEach((p, i) => { p.rank = (i + .5) / s.length; }); }
  const flag = { x: X(312), y: y0 }; L.checkpoints.push({ ...flag }); L.pickups.push({ kind: 'heart', x: X(362), y: y0 - 30 }); shuffle(['corn', 'peas', 'chip', 'carrot', 'sausage']).slice(0, 2).forEach((k, i) => { const x = X([246, 432][i]); scrap(G, M, k, x, y0, [.9, 1][i], 1); L.food.push({ kind: k, x, y: y0 }); });
  const made = ROOMS[g.room]({ g, stage, L, G, M, R, J, X, S, fl, up, side, kit, looks, own, pick, shuffle, rnd }); if (!made) return null; const { boss, ledges, friend } = made;
  for (const x of [230, 640, 1040]) { const q = Math.round((X(x) + R(-30, 30)) / 4) * 4; const a = 20; for (let y = 14; y < a; y++) for (let x = (q >> 2) - 3; x < (q >> 2) + 3; x++) G[y * GW + x] = M.side[0]; L.lamps.push({ x: q, y: a * 4 + Math.round(R(110, 190)), anchor: { x: q, y: a * 4 }, color: colour(g.roomLamp), power: 1.3, radius: 18, sprite: stage.props?.lamp || 'lamp' }); }
  L.exit = { ...made.exit, r: 60, locked: true }; L.lamps.push({ x: L.exit.x, y: L.exit.y - 36, anchor: null, color: colour(g.exitLamp), power: 1.3, radius: 58, sprite: null });
  const say = (a, b, y0, y1, text) => L.hints.push({ x0: Math.min(X(a), X(b)), x1: Math.max(X(a), X(b)), y0, y1, text }); say(250, 560, ROOM + 10, y0 + 20, stage.text?.upstairs || g.hints.upstairs); say(1080, 1220, L.exit.y - 70, L.exit.y + 134, g.hints.gone);
  // what he throws
  const lid = extras(L.materials, g.thrown);
  const dx = door.map(X).sort((a, b) => a - b); return { ...L, H: H + ROOM, cells: G, boss, ...(friend && { friend }), ...made.fields, arena: { x0: LEFT, x1: RIGHT, y0: 80, y1: S, floor: S, door: { x0: dx[0], x1: dx[1] }, flag, lid, ledges } };
}

function furnish(o) { const simple = o.simple;
  const { g, stage, kit, looks, own, stamps, G, C, D, M, pads, gates, pools, spawn, exit, rest, route, vents, R, J, pick, shuffle, rnd, everywhere, reached, joins } = o, lampSprite = stage.props?.lamp || 'lamp', spout = stage.props?.spout || 'spout', climb = FLOOR - TOP, at = (x, y) => x < 0 || y < 0 || x >= GW || y >= GH ? 1 : G[y * GW + x];
  const taken = [], put = (x, y, r, kind) => { taken.push({ x, y, r, kind }); }, near = (x, y, r) => taken.some(t => Math.hypot(t.x - x, t.y - y) < r + t.r), wet = (x, y, m = 0) => pools.some(p => x > p.x0 - m && x < p.x1 + m && y > p.y0 - 40 - m && y < p.y1 + 60);
  if (o.plot) for (const [x, y] of o.plot.doors) put(x, y, 34, 'door');      // doorways, and the second ways up, stay open
  const free = (x0, y0, x1, y1) => { for (let y = Math.floor(y0 / 4); y < Math.ceil(y1 / 4); y++) for (let x = Math.floor(x0 / 4); x < Math.ceil(x1 / 4); x++) if (at(x, y)) return false; return true; };
  const roomy = (f, w, h) => free(f.x - w / 2, f.y - h, f.x + w / 2, f.y - 4);
  // every place with something under it: { x, y (px), head (free px above), half (cells it is flat to each side), here (he can get there) }
  const floors = [], roofs = []; const flatAt = (x, y, up) => { let k = 0; for (const lim = 14; k < lim; k++) { let good = true; for (const s of [-1, 1]) { const q = x + s * (k + 1); let hit = false; for (const e of [0, -1, 1]) if (at(q, y + e) && !at(q, y + e - 1)) hit = true; if (!hit || at(q, y - 3)) good = false; } if (!good) break; } return k; };
  for (let x = 12; x < GW - 12; x++) { let air = 0, roof = -1; for (let y = 1; y < GH - 1; y++) { if (G[y * GW + x]) { if (air >= 14) { if ((x & 1) === 0) floors.push({ x: x * 4, y: y * 4, head: air * 4, gx: x, gy: y, here: C.been(y * GW + x) || C.been((y - 1) * GW + x) }); if (roof > 0 && (x & 1) === 0) roofs.push({ x: x * 4, y: roof * 4, drop: air * 4, gx: x, gy: roof }); } air = 0; } else { if (!air) roof = y; air++; } } }
  for (const f of floors) { f.half = flatAt(f.gx, f.gy); f.wet = wet(f.x, f.y - 10); f.d = D[(f.gy - 4) * GW + f.gx]; } const dry = floors.filter(f => !f.wet && f.half >= 4), high = t => FLOOR - climb * t;
  const best = (l, score) => { let b = null, s = 1e9; for (const f of l) { const v = score(f); if (v < s) { s = v; b = f; } } return b; };
  if (!roomy(spawn, 40, 90)) return null; put(spawn.x, spawn.y - 27, 70, 'spawn'); for (let x = rest.x0; x <= rest.x1; x += 50) put(x, REST - 40, 60, 'rest');

  // flags: four, on something wide, two of them just before a gate when that fits
  /** cover from the flush, as world.js has it: clay over all his width within 150 px of his head */
  const roofed = (x, y) => { for (let c = x - HW - 1; c <= x + HW; c++) { let k = 0, q = y - HT - 1; while (k < 36 && !at(c, q)) { k++; q--; } if (k === 36) return false; } return true; };
  const checkpoints = []; for (const t of g.flags === 4 ? [.2, .41, .62, .82] : Array.from({ length: g.flags }, (_, i) => .2 + .64 * i / Math.max(1, g.flags - 1))) { const y = high(t) + J(60), last = checkpoints.length ? checkpoints[checkpoints.length - 1].y : FLOOR, f = best(dry.filter(f => f.here && f.half >= 8 && f.head >= 84 && roomy(f, 48, 80) && (!stage || !stage.gen || !stage.gen.flush || roofed(f.gx, f.gy)) && f.y < last - (o.plot?.still ? 210 : 300) && (!o.plot || f.y > REST + 230) && !near(f.x, f.y - 30, 40) && f.x > 80 && f.x < 1200), f => Math.abs(f.y - y) - (gates.some(g => f.y > g.low.y - 30 && f.y < g.low.y + 40 && f.x > g.low.x0 && f.x < g.low.x1) ? 130 : 0) + (f.d > 60 ? 80 : 0) + (o.plot?.guards && !o.plot.guards.some(p => Math.abs(p.x - f.x) < 110 && Math.abs(p.y - f.y) < 14) ? 260 : 0) + (o.plot && vents.some(v => Math.abs(v.x - f.x) < 164 && f.y < v.y + 60 && f.y > v.y - v.h - 94) ? 160 : 0)); if (!f) return null; checkpoints.push({ x: f.x, y: f.y }); put(f.x, f.y - 30, 34, 'flag'); }

  // water: from a flat roof, falling across his way
  const streams = [], water = []; C.heavy = (x, y) => { for (const f of water) if (x > f[0] - 3 && x < f[2] + 3 && y > f[1] && y < f[3]) return true; return false; };
  const [leastS, mostS] = g.streams, wantS = leastS + (rnd() * (mostS - leastS + 1) | 0), flatRoof = (r, k) => { for (let x = -k; x <= k; x++) if (!at(r.gx + x, r.gy - 1) && !at(r.gx + x, r.gy - 2) || at(r.gx + x, r.gy + 1)) return false; return true; };
  { const pool = roofs.filter(r => r.drop >= 230 && r.y < FLOOR - 560 && r.y > 240 && r.x > 90 && r.x < 1190 && Math.abs(r.x - exit.x) > 150 && flatRoof(r, 7) && free(r.x - 26, r.y + 4, r.x + 26, r.y + 180) && !(o.plot && vents.some(v => Math.abs(v.x - r.x) < 72 && r.y < v.y && r.y + r.drop > v.y - v.h - 40))); for (const r of pool) { r.meets = 0; for (let y = r.gy + 14; y < r.gy + r.drop / 4; y++) r.meets += route[y * GW + r.gx]; }
    for (let k = 0; k < wantS + 4 && (k < wantS || streams.length < leastS); k++) { const y = high(k < wantS ? .22 + .72 * (k + .5) / wantS + J(.05) : R(.25, .92));   // a few more goes where some found no place
      let l = pool.filter(r => r.meets > 8 && !near(r.x, r.y + 60, 60) && !checkpoints.some(c => Math.abs(c.x - r.x) < 80 && c.y > r.y && c.y < r.y + r.drop + 40) && !streams.some(s => Math.abs(s.y - r.y) < (k < wantS ? 240 : 160))), w = 4 * Math.round(R(6, 10));
      for (let t = 0; t < 12 && l.length; t++) {   // it may hinder him, never stop him: every jump near it must still work with the water pressing him down
        const r = best(l, r => Math.abs(r.y - y) - Math.min(r.meets, 40)), s = { x: r.x, y: r.y + 40, w }, f = course(G, s, pools), n = water.length; water.push(...f); const lo = Math.max(...f.map(q => q[3])) * 4 + 120;
        if (pads.every((p, k) => k < 2 || p.gate || p.low < s.y - 140 || pads[k - 1].y > lo || joins(pads[k - 1], p))) { streams.push(s); put(s.x, s.y, 44, 'spout'); break; } water.length = n; l = l.filter(q => Math.abs(q.x - r.x) > 40 || Math.abs(q.y - r.y) > 60);
      } } }
  if (streams.length < (simple ? 1 : leastS)) return null; if (spout !== 'spout') for (const s of streams) s.sprite = spout;
  const inWater = (x, m) => y => streams.some(s => Math.abs(s.x - x) < s.w / 2 + m && y > s.y - 40 && y < s.y + 700), washed = (x, y, m = 20) => inWater(x, m)(y);

  // steam: from the columns that were kept free, spread over the climb. Not where it would carry him past a flag or over boiling water, nor over a gate he is to build his way past
  if (vents.length) {
    const flags = [...checkpoints, { x: rest.side < 0 ? 312 : VW - 312, y: REST }], bad = v => flags.some(c => c.y < v.y - 20 && c.y > v.y - v.h - 90 && Math.abs(c.x - v.x) < 160) || pools.some(p => burns(p) && v.x > p.x0 - 70 && v.x < p.x1 + 70 && p.y0 > v.y - v.h - 60 && p.y0 < v.y + 40) || gates.some(q => q.kind === 'build' && v.y < q.low.low + 40 && v.y > q.pad.y + 20) || Math.hypot(v.x - spawn.x, v.y - spawn.y) < 260 || washed(v.x, v.y - 60, 44) || washed(v.x, v.y - v.h + 20, 44) || !free(v.x - 36, v.y - v.h - 56, v.x + 36, v.y - 4) || checkpoints.some(c => Math.hypot(c.x - v.x, c.y - v.y) < 90);
    if (vents.some(v => v.must && bad(v))) return null; const l = vents.filter(v => !bad(v)).sort((a, b) => b.y - a.y); while (l.length > g.steam) { let k = 1, s = 1e9; for (let i = 1; i < l.length - 1; i++) if (!l[i].must && l[i - 1].y - l[i + 1].y < s) { s = l[i - 1].y - l[i + 1].y; k = i; } l.splice(k, 1); } vents.length = 0; vents.push(...l); if (o.plot?.forks) { const n = o.plot.forks.length + l.filter(v => v.side).length; if (n < Math.min(2, o.plot.count.choices)) return null; o.plot.count.choices = n; } for (const v of l) { put(v.x, v.y - 14, 46, v); for (let y = v.y - 50; y > v.y - v.h - 90; y -= 40) put(v.x, y, 34, v); }
  }

  // power-ups: the first two near the start, then one in every eighth or so of the climb, half of them off his way; three hearts
  const pickups = [], ids = Object.keys(POWERUPS).filter(k => k !== 'nugget' && k !== 'coffee'), eye = shuffle(['chili', 'lemon', 'gum', 'sprinkles', 'marshmallow'].filter(k => ids.includes(k))).slice(0, 2), order = [...eye, ...shuffle(ids.filter(k => !eye.includes(k)))]; order.length = Math.max(2, Math.min(order.length, Math.round(order.length * g.powerups)));
  const item = (kind, y, off, more) => { const okay = f => f.head >= 64 && f.x > 70 && f.x < 1210 && !near(f.x, f.y - 30, 34) && !washed(f.x, f.y - 30, 30) && free(f.x - 24, f.y - 56, f.x + 24, f.y - 4); const l = dry.filter(f => okay(f) && (off || f.here)), t = o.plot && y < spawn.y - 700 && best(o.plot.treats.filter(t => !t.full && Math.abs(t.y - y) < 300), t => Math.abs(t.y - y)), at = t && best(dry.filter(f => Math.abs(f.y - t.y) < 8 && Math.abs(f.x - t.x) < 110 && okay(f)), f => Math.abs(f.x - t.x)), f = at || best(l, f => Math.abs(f.y - y) + (off ? (f.d > 40 ? 0 : 150) : 0)); if (!f) return false; if (at) t.full = kind; pickups.push({ ...more, kind, x: f.x, y: f.y - 30 }); put(f.x, f.y - 30, 26, kind); return true; };
  { const s = spawn.x < 640 ? 1 : -1, l = dry.filter(f => f.here && f.y > FLOOR - 200 && (f.x - spawn.x) * s > 150 && f.head >= 70 && roomy(f, 48, 56)), f = best(l, f => Math.abs((f.x - spawn.x) * s - 260) + (FLOOR - f.y) * .4); if (!f) return null; pickups.push({ kind: 'powerup', id: order[0], x: f.x, y: f.y - 30 }); put(f.x, f.y - 30, 26, 'powerup'); }
  if (!item('powerup', FLOOR - 330, false, { id: order[1] })) return null; for (let k = 2; k < order.length; k++) if (!item('powerup', high(.17 + .76 * (k - 2) / Math.max(1, order.length - 3)), k % 2 === 0, { id: order[k] })) return null;
  for (const t of [.33, .6, .86, .2, .47, .74].slice(0, Math.round(3 * g.hearts))) if (!item('heart', high(t + .05 * (rnd() - .5)), rnd() < .6, {})) return null;

  // lamps: hung from whatever is above, about one every 300 px
  const lamps = [], glow = g.lampColours; { const pool = roofs.filter(r => r.drop > (o.plot ? 118 : 190) && r.y > 100 && r.x > 90 && r.x < 1190 && (at(r.gx, r.gy - 2) || 0));
    if (o.plot?.ways) for (const w of o.plot.ways) {      // the light leads: first a lamp beside every way up, at the edge of the hole or just over it. The dead ends stay dark
      const l = pool.filter(r => r.y > w.over - 260 && r.y < w.y - 118 && (r.y > w.over ? Math.max(w.x0 - r.x, r.x - w.x1) < 150 : r.x > w.x0 && r.x < w.x1)).map(r => [r, Math.abs(r.x - w.x) + (r.y > w.over ? 0 : 150)]).sort((a, b) => a[1] - b[1]);
      for (const [r] of l) { let hit = null; for (const drop of r.y > w.over ? [64, 56] : [Math.min(r.drop - 60, w.over - r.y - 30)]) { const ly = r.y + drop; if (drop < 50 || near(r.x, ly, 34) || at(r.gx, r.gy + 1) || washed(r.x, ly, 40) || lamps.some(q => Math.hypot(q.x - r.x, q.y - ly) < 120) || !free(r.x - 40, ly - 54, r.x + 40, ly + 30) || !free(r.x - 4, r.y, r.x + 4, ly - 40)) continue; hit = { x: r.x, y: ly, anchor: { x: r.x, y: r.y } }; break; } if (hit) { w.lit = true; lamps.push({ ...hit, color: colour(pick(glow)), power: +R(.9, 1.08).toFixed(3), radius: 18, sprite: lampSprite }); put(hit.x, hit.y, 30, 'lamp'); break; } } }
    for (let k = 0; k < g.lamps && !(o.plot?.ways && lamps.length >= g.lamps); k++) { const y = high((k + .45) / g.lamps) - 40;
    let hit = null; for (let t = 0; t < 40 && !hit; t++) { const l = pool.filter(r => Math.abs(r.y + 120 - y) < 90 + t * 8); if (!l.length) continue; const r = pick(l), drop = Math.round(o.plot && r.drop < 200 ? 64 : R(84, Math.min(280, r.drop - 100))), ly = r.y + drop; if (near(r.x, ly, 46) || at(r.gx, r.gy + 1) || washed(r.x, ly, 46) || lamps.some(q => Math.hypot(q.x - r.x, q.y - ly) < 230) || !free(r.x - 40, ly - 62, r.x + 40, ly + 30) || !free(r.x - 4, r.y, r.x + 4, ly - 40)) continue; hit = { x: r.x, y: ly, anchor: { x: r.x, y: r.y } }; }
    if (hit) { lamps.push({ ...hit, color: colour(pick(glow)), power: +R(.86, 1.08).toFixed(3), radius: 18, sprite: lampSprite }); put(hit.x, hit.y, 30, 'lamp'); } } }
  if (lamps.length < g.lamps - 3) return null;

  const grown = !(g.shrooms || g.slick || g.drips) ? { shrooms: [], coats: [] } : grow({ ...o, floors, roofs, dry, near, put, washed, checkpoints, pickups, lamps, streams, high, free, wet });
  const plant = g.steam || g.hot || g.valves ? machines({ ...o, dry, near, put, washed, streams, lamps, checkpoints, pickups, high, free }) : null; if (plant && plant.short) return null;
  const wash = g.lines || g.belts || g.chutes ? washday({ ...o, floors, dry, near, put, washed, streams, lamps, checkpoints, pickups, high, free, at }) : null; if (wash && wash.short) return null;

  const sink = g.ropes || g.blades || g.surges ? drainage({ ...o, dry, floors, roofs, near, put, washed, streams, lamps, checkpoints, pickups, high, free, at }) : null; if (sink && sink.short) return null;

  // foes: three times the base number. Few at the bottom, most in the top third. Each takes the nearest good place for its kind to its height.
  const broad = f => { for (const s of [-1, 1]) for (let k = 1, y = f.gy; k < 22; k++) { const x = f.gx + s * k; let hit = false; for (const e of [0, -1, 1, -2, 2]) if (at(x, y + e) && !at(x, y + e - 1)) { y += e; hit = true; break; } if (!hit) return false; } return true; };   // lower down a soap needs a platform with room to get round it
  // a tap may make him wait, not catch him: none over a pool he hops across, and beside the drip a platform keeps a dry stretch to land on
  const unfair = f => { const to = f.y + f.drop; return pools.some(p => f.x > p.x0 - 70 && f.x < p.x1 + 70 && p.y0 > f.y && p.y0 < to + 40) || pads.some(p => p.x1 - p.x0 < 700 && f.x > p.x0 - 24 && f.x < p.x1 + 24 && to > p.y - 60 && to < p.low + 12 && Math.max(f.x - p.x0, p.x1 - f.x) < 110); };
  const count = stage.foes.count, enemies = [], kinds = stage.foes.mix, names = Object.keys(kinds), far = (x, y, d) => !enemies.some(e => Math.hypot(e.x - x, (e.y - y) * 1.3) < d);
  { const still = o.plot?.still?.map(h => [h[0] * 4 - 46, h[1] * 4 + 46, h[2] * 4 - 30, h[3] * 4 + 40]) || [], air = []; for (let y = 24; y < (FLOOR >> 2) - 20; y += 4) for (let x = 24; x < GW - 24; x += 5) if (D[y * GW + x] < 150 && free(x * 4 - 34, y * 4 - 34, x * 4 + 34, y * 4 + 34) && !wet(x * 4, y * 4, 10) && !still.some(h => x * 4 > h[0] && x * 4 < h[1] && y * 4 > h[2] && y * 4 < h[3])) air.push({ x: x * 4, y: y * 4 });
    const P = { walk: dry.filter(f => f.half >= (g.footing || 13) && f.head >= 60 && roomy(f, 56, 48)), hop: dry.filter(f => f.half >= Math.min(8, g.footing || 8) && f.head >= 130 && roomy(f, 64, 76)), air, roof: roofs.filter(r => r.drop >= 150 && r.drop < 620 && flatRoof(r, 5) && r.x > 70 && r.x < 1210 && free(r.x - 20, r.y + 4, r.x + 20, r.y + 110) && !unfair(r)) };
    const posts = o.plot?.guards && [...o.plot.guards, ...o.plot.treats.filter(t => t.how === 'dead')]; const Q = []; let sum = 0; const den = t => t < .1 ? 0 : t < .28 ? .22 : .3 + 1.25 * t; for (let i = 0; i < 400; i++) { sum += den(i / 400); Q.push(sum); } let i = 0;
    for (let k = 0; k < count; k++) {
      while (Q[i] < (k + .5) / count * sum) i++; const y = high(i / 400), low = y > high(.28); let kind = low ? pick(g.low) : null; if (!kind) { let s = rnd(); for (const q in kinds) if ((s -= kinds[q]) <= 0) { kind = q; break; } kind ||= names.find(k => berth(k) === 'air') || names[0]; }
      const guard = (x, y) => near(x, y, 24) || Math.hypot(x - spawn.x, y - spawn.y) < 480 || checkpoints.some(c => Math.hypot(c.x - x, (c.y - y) * 1.4) < 150) || y < REST + 230;
      let f = null; for (const q of [kind, ...shuffle(low ? g.instead.low : g.instead.any), ...(g.instead.last && enemies.filter(e => e.kind === g.instead.last[0]).length < count * (g.lastShare || .34) ? g.instead.last : [])]) { const B = berth(q); for (const d of g.near ? [130, 92, 66, 50] : g.footing && B !== 'air' ? g.tilt ? [130, 92, 66, 50] : [130, 92, 66] : o.plot?.still ? [130, 92, 68] : [130, 92]) { f = best(P[B].filter(f => Math.abs(f.y - y) < (g.near || (g.footing && B !== 'air' ? 260 : 150)) && !(low && B === 'walk' && f.here && !broad(f)) && f.y < FLOOR - 220 && !guard(f.x, B === 'roof' ? f.y + 36 : B === 'air' ? f.y : f.y - 24) && far(f.x, B === 'roof' ? f.y + 36 : f.y, d) && !(B === 'roof' && (washed(f.x, f.y + 40, 40) || checkpoints.some(c => Math.abs(c.x - f.x) < 60 && c.y > f.y && c.y < f.y + f.drop + 30)))), f => Math.abs(f.y - y) * .8 + rnd() * 70 - (posts && posts.some(p => Math.abs(p.x - f.x) < (B === 'air' ? 150 : 80) && (B === 'air' ? f.y < p.y - 40 && f.y > p.y - 120 : Math.abs(p.y - f.y) < 14)) ? 260 : 0)); if (f) { kind = q; break; } } if (f) break; }
      if (f) enemies.push({ kind, x: f.x, y: berth(kind) === 'roof' ? f.y + 36 : f.y });
    }
    for (const n of o.plot?.guards || []) if (n.nest) { for (let k = enemies.length; k--;) { const e = enemies[k]; if (Math.abs(e.x - n.x) < 90 && e.y < n.y + 10 && e.y > n.y - 110) enemies.splice(k, 1); } if (near(n.x, n.y - 24, 20) || checkpoints.some(c => Math.hypot(c.x - n.x, (c.y - n.y) * 1.4) < 150)) continue; enemies.push({ kind: names.find(k => berth(k) === 'walk') || names[0], x: n.x, y: n.y, digs: true }); }      // in every nest one that walks, and it eats its way to him (world.js, gnaw)
    if (enemies.length < count - (g.tilt ? 12 : simple ? 8 : 4)) return null; enemies.sort((a, b) => b.y - a.y);
    if (g.fewer) { const top = high(.67), n = {}; for (let i = 0; i < enemies.length; i++) { const e = enemies[i], f = g.fewer[e.kind]; if (!f || e.y > top) continue; n[e.kind] = (n[e.kind] || 0) + f; if (n[e.kind] >= 1) { n[e.kind]--; enemies.splice(i--, 1); } } }
    const s = enemies.map((_, i) => (i * .6180339887 + .31) % 1), r = s.map((v, i) => i).sort((a, b) => s[a] - s[b]); r.forEach((i, k) => { enemies[i].rank = (k + .5) / enemies.length; });
    const nests = (o.plot?.guards || []).filter(n => n.nest); if (nests.length) {      // the lowest ranks are there on every setting: those sit in the nests, and what was to be there always somewhere aside comes with the crowd
      const at = n => enemies.filter(e => Math.abs(e.x - n.x) < 90 && e.y < n.y + 10 && e.y > n.y - 110), homes = new Set(nests.flatMap(at)), aside = enemies.filter(e => e.rank < 1 / 3 && !homes.has(e) && !o.plot.guards.some(n => Math.hypot(e.x - n.x, (e.y + 40 - n.y) * 1.2) < 170)).map(e => [e, Math.min(...o.plot.guards.map(p => Math.hypot(p.x - e.x, (p.y - e.y) * 1.4)))]).sort((a, b) => b[1] - a[1]).map(q => q[0]);
      for (const n of nests) { const l = at(n); if (!l.length || l.some(e => e.rank < 1 / 3) || !aside.length) continue; const e = l[0], q = aside.shift(); [e.rank, q.rank] = [q.rank, e.rank]; }
      for (const n of shuffle(o.plot.guards.filter(n => !n.nest))) { const l = enemies.filter(e => Math.hypot(e.x - n.x, (e.y + 40 - n.y) * 1.2) < 170); if (!l.length || l.some(e => e.rank < 1 / 3) || aside.length < 2) continue; const e = pick(l), q = aside.shift(); [e.rank, q.rank] = [q.rank, e.rank]; } } }      // and so at the hops between the clogs

  // food: low things where he runs, tall ones in corners and caves; more of it lower down and before a gate
  const perch = o.plot?.still ? pads.filter(p => p.x1 - p.x0 < 190 && p.kind !== 'alcove') : [];      // small tops stay bare in the open layout: whoever comes down on one needs all of it
  const food = [], before = G.slice(), walls = gates.filter(q => q.kind === 'build').map(g => ({ y: g.low.y, x0: g.low.x0 - 260, x1: g.low.x1 + 260, fed: 0 })); for (let k = 0, t = 0; k < g.food && t < (g.tilt ? 9000 : 4500); t++) {
    const W = t < 600 && walls.find(q => q.fed < 2), y = high(clamp(k / g.food * .97 + J(.03 + t * 3e-4), .005, .99)), l = dry.filter(f => (W ? f.here && Math.abs(f.y - W.y) < 110 && f.x > W.x0 && f.x < W.x1 : Math.abs(f.y - y) < 70) && f.half >= (g.tilt ? 4 : 5) && f.x > 80 && f.x < 1200); if (!l.length) continue; const f = pick(l), off = f.d > 26, tall = f.head > 150 && off, name = pick(Object.keys(FOOD).filter(n => tall || FOOD[n].low)), F = FOOD[name], s = name === 'chip' || name === 'corn' ? R(1, 1.15) : R(.82, 1.05), w = F.w * s / 2, flip = rnd() < .5 ? -1 : 1; if (perch.some(p => f.x > p.x0 - 12 && f.x < p.x1 + 12 && f.y > p.y - 24 && f.y < p.low + 12)) continue;
    if (f.half * 4 < Math.min(w * .6, g.tilt ? 18 : g.scant ? 22 : 36) || (!off && f.half < (t < (g.tilt || g.scant ? 900 : 2500) ? 11 : g.tilt ? 4 : 6)) || near(f.x, f.y - 14, w * .8) || food.some(q => Math.hypot(q.x - f.x, q.y - f.y) < (g.tilt || g.scant ? 72 : 92)) || [...enemies, ...pickups, ...lamps].some(e => Math.abs(e.x - f.x) < w + 38 && e.y > f.y - F.h * s - (berth(e.kind) === 'roof' ? 110 : 44) && e.y < f.y + (e.anchor ? 60 : 20)) || washed(f.x, f.y - 6, w) || !free(f.x - w - 4, f.y - F.h * s - 20, f.x + w + 4, f.y - 10)) continue;
    // it sits on the lowest ground under it, filled up below so that nothing floats
    const X0 = (f.x - w) >> 2, X1 = (f.x + w) >> 2; let any = false; for (let x = X0; x <= X1; x++) { let g = f.gy - 3; while (g < f.gy + 6 && !at(x, g)) g++; if (g >= f.gy + 6) continue; for (let y = f.gy - Math.ceil(F.h * s / 4) - 1; y < g; y++) { const u = (x * 4 + 2 - f.x) / s * flip, v = Math.max(.5, (f.y - y * 4 - 2) / s + 1); if (F.bite && F.bite(u, v)) continue; let m = 0; for (const [q, inside] of F.parts) if (inside(u, v)) m = M.food[q]; if (m && !at(x, y)) { G[y * GW + x] = m; any = true; } } }
    if (any) { if (W) W.fed++; food.push({ kind: name, x: f.x, y: f.y }); put(f.x, f.y - 14, w * .8, 'food'); k++; }
  }
  if (food.length < Math.round(g.food * (g.tilt ? .5 : g.scant || 2 / 3))) return null;      // on a slope little lies still; there the filling is food
  // no scrap may shut the way; if one does, all of them that stand in it go
  const spots = [...checkpoints.map(c => [c.x, c.y]), ...pickups.slice(0, 2).map(p => [p.x, p.y + 30])], shut = () => { const real = everywhere(); return !real || real.length !== gates.length || pads.some(p => !reached(p)) || spots.some(([x, y]) => ![-1, 0, 1].some(k => C.been(((y >> 2) + k) * GW + (x >> 2)))); };
  if (shut()) { for (let i = 0; i < N; i++) if (route[i] && G[i] !== before[i]) G[i] = before[i]; loose(G, o.materials, before); if (shut()) return null; }
  if (plant) { const heavy = C.heavy; C.heavy = null; const ok = pads.every((p, k) => k < 2 || p.gate || plant.some(pads[k - 1], p)); C.heavy = heavy; if (!ok) return null; }      // and with the pipes hot and the scraps lying there is still a way from each platform to the next

  if (g.tilt || o.plot) loose(G, o.materials, new Uint8Array(N));      // a crumb that a knife or the grease cut off, or that lay on food

  // hints: the first time each thing comes along
  const hints = [], say = (x0, x1, y0, y1, text) => hints.push({ x0: Math.round(clamp(x0, 0, VW)), x1: Math.round(clamp(x1, 0, VW)), y0: Math.round(y0), y1: Math.round(y1), text }), by = (l, f = () => true) => l.filter(f).sort((a, b) => b.y - a.y)[0], about = (q, text, rx = 170, up = 130, down = 90) => q && say(q.x - rx, q.x + rx, q.y - up, q.y + down, text), G0 = k => gates.filter(g => g.kind === k).sort((a, b) => b.low.y - a.low.y)[0];
  const gate = (g, text) => g && say(g.low.x0 - 60, g.low.x1 + 60, g.low.y - 120, g.low.low + 20, text);
  const T = g.hints; about(pickups[0], T.powerup, 90, 80, 60); say(spawn.x - 130, spawn.x + 130, spawn.y - 140, spawn.y + 20, T.move);
  { const s = spawn.x < 640 ? 1 : -1, a = spawn.x + 130 * s, b = spawn.x + 560 * s; say(Math.min(a, b), Math.max(a, b), FLOOR - 150, FLOOR + 90, T.aim); }
  about(by(food, f => f.y < FLOOR - 40), T.food, 150, 120, 30);
  { const l = food.filter(f => f.y < FLOOR - 40).sort((a, b) => b.y - a.y), f = l.find(f => f.y < l[0].y - 200); about(f, T.nibble, 150, 120, 30); }
  const eat = [G0('plug'), G0('lid'), G0('door')].filter(Boolean).sort((a, b) => b.low.y - a.low.y); if (eat[0]) gate(eat[0], eat[0].kind === 'plug' ? T.plug : T.tough); if (eat[1]) gate(eat[1], eat[1].kind === 'plug' ? T.plug2 : T.tough2);
  gate(G0('build'), T.build);
  const base = enemies.filter(e => e.rank < 1 / 3); for (const [kind, text, rx, up, down] of T.foes) about(by(base, e => e.kind === kind), text, rx, up, down);
  for (const kind in T.pools) { const p = pools.filter(p => p.kind === kind).sort((a, b) => b.y0 - a.y0)[0]; if (p) POOLS[kind]?.hurt || slows(p) ? say(p.x0 - 80, p.x1 + 80, p.y0 - 130, p.y1, T.pools[kind]) : say(p.x0, p.x1, p.y0 - 20, p.y1, T.pools[kind]); }
  if (T.bubble) { const p = by(pools.filter(p => p.lifts).map(p => ({ x: (p.x0 + p.x1) / 2, y: p.y0, w: (p.x1 - p.x0) / 2 }))); if (p) say(p.x - p.w - 70, p.x + p.w + 70, p.y - 150, p.y + 40, T.bubble); }
  if (T.bridge) { const p = pads.find(p => p.gate === 'door'); if (p) say(p.x0 - 330, p.x1 + 330, p.y - 130, p.y + 40, T.bridge); }
  if (T.crack) { const p = by(pads.filter(p => p.crack)), a = p && pads[pads.indexOf(p) - 1]; if (a) say(a.x0 - 90, a.x1 + 90, a.y - 130, a.low + 20, T.crack); }
  if (T.nest) about(by((o.plot?.guards || []).filter(n => n.nest)), T.nest, 210, 170, 150);
  if (T.peg) { const p = pads.find(p => p.kind === 'peg'); if (p) say(p.x0 - 90, p.x1 + 90, p.y - 90, p.y + 100, T.peg); }
  { const s = by(streams); if (s) say(s.x - 110, s.x + 110, s.y, s.y + 420, T.stream); }
  if (T.flush) { const l = pads.filter(p => p.kind === 'alcove').sort((a, b) => b.y - a.y); if (l[0]) say(l[0].x0 - 60, l[0].x1 + 60, l[0].y - 170, l[0].y + 120, T.flush); if (l[1]) say(l[1].x0 - 40, l[1].x1 + 40, l[1].y - 150, l[1].y + 60, T.nook); }
  if (sink) { const q = by(sink.ropes), k = by(sink.blades.map(b => ({ x: (b.x0 + b.x1) / 2, y: b.y1 }))), v = sink.surges.slice().sort((a, b) => b.y1 - a.y1)[0], s = by(sink.greased); if (q) say(q.x - 120, q.x + 120, q.y + 40, q.y + q.len + 130, T.rope); about(k, T.blade, 190, 150, 110); if (v) say(v.x - 130, v.x + 130, v.y0 + 40, v.y1 + 10, T.surge); if (s) say(s.x0 - 30, s.x1 + 30, s.y - 110, s.y + 60, T.slick); }
  if (plant) { const p = by(plant.pipes.map(b => ({ x: (b.x0 + b.x1) / 2, y: b.y1 }))), v = by(plant.valves); about(p, T.hot, 200, 170, 120); if (v && (!p || Math.hypot(v.x - p.x, v.y - p.y) > 300)) about(v, T.valve, 170, 130, 130); about(by(plant.steam), T.steam, 130, 130, 20); }
  if (wash) { const l = by(wash.lines.map(l => ({ x: (l.x0 + l.x1) / 2, y: (l.y0 + l.y1) / 2, w: (l.x1 - l.x0) / 2 }))), b = by(wash.belts.map(b => ({ x: (b.x0 + b.x1) / 2, y: b.y, w: (b.x1 - b.x0) / 2 }))); about(l, T.line, l && l.w + 60, 130, 90); about(by(wash.chutes), T.chute, 90, 90, 60); about(b, T.belt, b && b.w + 40, 110, 20); const s = by(wash.soaped); if (s) say(s.x0 - 30, s.x1 + 30, s.y - 110, s.y + 20, T.slick); }
  about(by(grown.shrooms), T.shroom, 150, 150, 30); { const c = by(grown.coats); if (c) say(c.x0 - 30, c.x1 + 30, c.y - 110, c.y + 20, T.slick); }
  if (g.lifts) {
    for (const [p, k, x] of pools.filter(p => POOLS[p.kind]?.lifts).map(p => { p.lifts = false; return [p, ...airOver(G, p)]; }).sort((a, b) => b[1] - a[1]).slice(0, g.lifts)) if (k * 4 >= 112) { p.lifts = true; p.liftX = x; } }      // which pools blow bubbles: those with the most air over them, and where in them there is most
  if (g.lifts && (pools.filter(p => p.lifts).length < (o.no < 24 ? 3 : 1) || pools.some(p => !free(p.x0 + 8, p.y0 - 12, p.x0 + 40, p.y0 - 4) && !free(p.x1 - 40, p.y0 - 12, p.x1 - 8, p.y0 - 4))) || g.shrooms && grown.shrooms.length < 5) return null;   // too little of what the place is about, or a pool with a lid on: once in twenty
  return { checkpoints, enemies, pickups, streams, lamps, hints, food, grown, ...(plant && { steam: plant.steam, pipes: plant.pipes, valves: plant.valves }), ...(wash && { lines: wash.lines, belts: wash.belts, chutes: wash.chutes }), ...(stage && stage.gen && stage.gen.flush && { flush: { ...stage.gen.flush }, covers: pads.filter(p => p.kind === 'alcove').map(p => { const l = dry.filter(f => f.x > p.x0 && f.x < p.x1 && Math.abs(f.y - p.y) < 14 && f.half >= 6 && roofed(f.gx, f.gy) && free(f.x - 20, f.y - 58, f.x + 20, f.y - 5)).sort((a, b) => a.x - b.x), f = l[l.length >> 1]; return f && { x: f.x, y: f.y }; }).filter(Boolean) }), ...(sink && { ropes: sink.ropes, blades: sink.blades, surges: sink.surges }) };
}
/** What is in a boiler house: vents in ledge tops (steam), runs of hot pipe, valve wheels on the wall. None of it is needed to get up: after every pipe the stretches round it are tried again with plain jumps that keep a cell clear of it.
 *  -> { steam: [{ x, y, h, period, duty, phase }], pipes: [{ x0, y0, x1, y1, mat, cold }], valves: [{ x, y, to }] }, in px */
const cell4 = v => Math.round(v / 4) * 4;
function machines({ plot, g, no, simple, C, kit, looks, own, stamps, M, G, D, pads, gates, pools, spawn, vents, R, J, pick, shuffle, rnd, joins, everywhere, reached, starts, on, dry, near, put, washed, streams, lamps, checkpoints, pickups, high, free, rest }) {
  const steam = [], pipes = [], valves = [], flags = [...checkpoints, { x: rest.side < 0 ? 312 : VW - 312, y: REST }];
  for (const v of vents) steam.push({ x: v.x, y: v.y, h: v.h, ...(v.must && { must: true }), period: +R(4.2, 4.9).toFixed(2), duty: +R(.42, .48).toFixed(3), phase: +rnd().toFixed(3) % (plot ? 1 : 2) });
  // hot pipes
  const heavy = C.heavy, went = () => { const a = pads.map((p, k) => k < 2 || p.gate ? null : joins(pads[k - 1], p)); C.heavy = null; const b = pads.map((p, k) => k < 2 || p.gate ? null : joins(pads[k - 1], p)); C.heavy = heavy; return [a, b]; }, was0 = went();      // which stretches work by plain jumps, wet and dry, now that the clay is in; a pipe may spoil none of them
  const some = (a, b) => { C.look((Math.min(a.y, b.y) >> 2) - 110, (a.low >> 2) + 60, pools); return C.go(starts(a), n => on(b, n)) >= 0; };      // from the platform itself, not only from beside it: there is a way
  const holds = (y0, y1) => { const here = pads.map(p => p.here); let ok = true, odd = false; for (const [i, h] of [[0, heavy], [1, null]]) { C.heavy = h; for (let k = 2; ok && k < pads.length; k++) { const p = pads[k]; if (p.gate || p.low < y0 - 150 || pads[k - 1].y > y1 + 260) continue; odd ||= !was0[i][k]; ok = (!was0[i][k] || joins(pads[k - 1], p)) && some(pads[k - 1], p); } } C.heavy = heavy; if (ok && odd) { const l = everywhere(); ok = !!l && l.length === gates.length && pads.every(reached); } if (!ok) pads.forEach((p, k) => { p.here = here[k]; }); return ok; };
  const sorts = kit.pieces.filter(p => p.kind === 'hotpipe').map(p => ({ p, w: (p.x1 - p.x0) * 4 })).sort((a, b) => a.w - b.w), climbers = dry.filter(f => f.here && f.x > 110 && f.x < VW - 110), tight = plot?.guards && climbers.filter(f => plot.guards.some(p => Math.abs(p.x - f.x) < 130 && Math.abs(p.y - f.y) < 14)); C.hot = pipes;      // tight: where he jumps on his way through a maze: that is where a pipe is a test
  if (plot && sorts.length) for (const d of plot.hot) {      // the doors of the maze: too long to jump under its ceiling
    const s = sorts[sorts.length - 2], x = cell4(d.x), y = d.y - 32, w = s.w / 2; if (!free(x - w - 4, y - 4, x + w + 4, d.y - 4) || [-1, -.5, 0, .5, 1].some(k => near(x + w * k, y, 40))) continue; const a = (y >> 2) - 4, was = G.slice(a * GW, (a + 24) * GW), n = stamps.length; place(G, stamps, looks, s.p, x, y, false, own); let X0 = GW, X1 = 0, Y0 = GH, Y1 = 0; for (let i = 0; i < was.length; i++) if (G[a * GW + i] === M.hot && was[i] !== M.hot) { const c = i % GW, r = a + (i / GW | 0); X0 = Math.min(X0, c); X1 = Math.max(X1, c + 1); Y0 = Math.min(Y0, r); Y1 = Math.max(Y1, r + 1); }
    pipes.push({ x0: X0 * 4, y0: Y0 * 4, x1: X1 * 4, y1: Y1 * 4, mat: M.hot, cold: M.cold }); if (!holds(y, y + 40)) { pipes.pop(); G.set(was, a * GW); stamps.length = n; continue; } d.done = true; for (let u = -w; u <= w; u += 40) put(x + u, y + 14, 34, 'pipe');
  }
  for (let k = 0, t = 0, tried = 0; t < (tight ? 24000 : 7000) && tried < (tight ? 130 : 60) && pipes.length < g.hot && climbers.length; t++) {      // every third one lies on a ledge to be hopped over; the others hang where he would like to jump, to land on or against
    const y0 = high((k + .5) / g.hot), f = pick(tight && t % 90 < 75 ? tight : climbers), lies = k % 3 === 0 && t % 90 < 60; if (Math.abs(f.y - y0) > 160 + t / (tight ? 12 : 4)) continue; const s = lies ? sorts[0] : pick(sorts.slice(1)); if (!s) break;
    const x = Math.round((lies ? f.x : f.x + J(170)) / 4) * 4, y = lies ? f.y - 32 : f.y - 4 * Math.round(R(96, 168) / 4), w = s.w / 2; if (x - w < 56 || x + w > VW - 56) continue;
    if (lies ? f.half < 13 || !free(x - w - 8, y - 90, x + w + 8, f.y - 8) : !free(x - w - 12, y - (tight ? 8 : 64), x + w + 12, y + 44)) continue;
    if (tight && !lies) { let clear = 0, n = 0; for (let u = -w - 20; u <= w + 20; u += 8) { n++; clear += free(x + u - 4, y - 64, x + u + 4, y - 8); } if (clear && clear < n) continue; }      // all in the open or all close under a ceiling: never wedged in the mouth of a gap
    if (steam.some(v => v.must && Math.abs(v.x - x) < w + 170 && y < v.y + 20 && y > v.y - v.h - 60)) continue;      // nor where he steps off a ride he has to take
    let clash = plot && (plot.closed.some(([a, b, q]) => lies && Math.abs(q - f.y) < 30 && x + w > a - 60 && x - w < b + 60 || x + w > a - 180 && x - w < b + 180 && y > q - 215 && y < q + 175 && plot.treats.some(t => t.how === 'dead' && t.y === q && t.x > a - 8 && t.x < b + 8)) || plot.forks.some(t => (Math.abs(t.x - x) < w + 200 || lies) && y > t.over - 110 && y < t.y + 10)) || streams.some(s => x + w > s.x - s.w / 2 - 24 && x - w < s.x + s.w / 2 + 24 && y > s.y - 70 && y < s.y + 700) || lamps.some(q => Math.abs(q.x - x) < w + (plot ? 48 : 12) && y > q.anchor.y - 40 && y < q.y + (plot ? 24 : 0)) || Math.hypot(x - spawn.x, y - spawn.y) < 420 || flags.some(c => Math.abs(c.x - x) < w + 100 && Math.abs(c.y - 30 - y) < 130) || pools.some(p => x + w > p.x0 - 30 && x - w < p.x1 + 30 && y > p.y0 - (plot ? 200 : 110) && y < p.y1 + 30) || gates.some(q => Math.abs(q.low.y - y) < 150 && x + w > q.low.x0 - 60 && x - w < q.low.x1 + 60); for (let u = -w; u <= w && !clash; u += 24) clash = near(x + u, y + 14, lies ? 32 : 44); if (clash || pipes.some(p => Math.abs((p.x0 + p.x1) / 2 - x) < 330 && Math.abs(p.y0 - y) < 200)) continue;
    const a = (y >> 2) - 4, was = G.slice(a * GW, (a + 24) * GW), n = stamps.length; place(G, stamps, looks, s.p, x, y, false, own); let X0 = GW, X1 = 0, Y0 = GH, Y1 = 0; for (let i = 0; i < was.length; i++) if (G[a * GW + i] === M.hot && was[i] !== M.hot) { const c = i % GW, r = a + (i / GW | 0); X0 = Math.min(X0, c); X1 = Math.max(X1, c + 1); Y0 = Math.min(Y0, r); Y1 = Math.max(Y1, r + 1); }
    pipes.push({ x0: X0 * 4, y0: Y0 * 4, x1: X1 * 4, y1: Y1 * 4, mat: M.hot, cold: M.cold }); tried++; if (!holds(y, y + 40)) { pipes.pop(); G.set(was, a * GW); stamps.length = n; continue; }
    for (let u = -w; u <= w; u += 40) put(x + u, y + 14, 34, 'pipe'); k++; t = Math.max(0, t - 200) - t % 90;
  }
  { const real = everywhere(); if (!real || real.length !== gates.length || pads.some(p => !reached(p)) || checkpoints.some(c => ![-1, 0, 1].some(k => C.been(((c.y >> 2) + k) * GW + (c.x >> 2)))) || pickups.slice(0, 2).some(p => ![-1, 0, 1].some(k => C.been(((p.y + 30 >> 2) + k) * GW + (p.x >> 2))))) return { short: true }; }
  // valves: on the wall in the open, to be seen from a place he can get to
  const sees = (f, x, y) => { const X = f.x, Y = f.y - 34, n = Math.ceil(Math.hypot(x - X, y - Y) / 8); for (let i = 1; i < n; i++) if (G[(Y + (y - Y) * i / n >> 2) * GW + (X + (x - X) * i / n >> 2)]) return false; return true; }, room = (x, y) => free(x - 36, y - 36, x + 36, y + 36) && !near(x, y, 34) && !washed(x, y, 30) && !pools.some(p => x > p.x0 - 30 && x < p.x1 + 30 && y > p.y0 - 40 && y < p.y1 + 20);
  const spots = [...shuffle(pipes.map((p, i) => ({ to: { pipe: i }, x: (p.x0 + p.x1) / 2, y: (p.y0 + p.y1) / 2 }))), ...shuffle(steam.map((v, i) => ({ to: { steam: i }, x: v.x, y: v.y - 20 })))], pipeN = Math.ceil(g.valves * .6), queue = [...spots.filter(s => 'pipe' in s.to).slice(0, pipeN), ...spots.filter(s => 'steam' in s.to), ...spots.filter(s => 'pipe' in s.to).slice(pipeN)];
  for (const s of queue) { if (valves.length >= g.valves) break; for (let t = 0; t < 60; t++) { const a = R(0, Math.PI * 2), d = R(90, 235), x = Math.round((s.x + Math.cos(a) * d) / 4) * 4, y = Math.round((s.y + Math.sin(a) * d) / 4) * 4; if (x < 90 || x > VW - 90 || y < 200 || y > FLOOR - 60 || !room(x, y) || valves.some(v => Math.hypot(v.x - x, v.y - y) < 160)) continue; if (!climbers.some(f => { const q = Math.hypot(f.x - x, f.y - 30 - y); return q > 60 && q < 260 && f.y > y + 20 && C.been(f.gy * GW + f.gx) && sees(f, x, y); })) continue; valves.push({ x, y, to: s.to }); put(x, y, 48, 'valve'); break; } }
  return { steam, pipes, valves, some, short: plot && steam.length < (no < 40 ? 4 : no < 85 ? 3 : no < 105 ? 2 : 1) || plot && (no < 40 && pipes.length < 6 || no < 70 && pipes.length < 4) || !simple && no < 40 && (steam.length < Math.ceil(g.steam * .4) || pipes.length < Math.ceil(g.hot * .5) || valves.length < g.valves - 1) };
}
/** What is in a laundry: washing lines across the open air, belts on flat tops, washer doors that throw him up a floor, soap on some tops. None of it changes the shape of the clay, so the way up stays as it was.
 *  -> { lines: [{ x0, y0, x1, y1, sag }], belts: [{ x0, x1, y, v }], chutes: [{ x, y, to: { x, y }, vx, vy }], soaped: [{ x0, x1, y }] }, in px */
function washday({ plot, route, g, no, simple, C, G, M, stamps, pads, gates, pools, spawn, R, J, pick, shuffle, rnd, everywhere, dry, near, put, streams, lamps, checkpoints, high, free, at, rest }) {
  const lines = [], belts = [], chutes = [], soaped = []; everywhere();
  const here = dry.filter(f => f.here && f.x > 80 && f.x < VW - 80 && f.y > REST + 120), flags = [...checkpoints, { x: rest.side < 0 ? 312 : VW - 312, y: REST }], crosses = (y0, y1) => gates.some(q => q.low.y > Math.min(y0, y1) - 30 && q.pad.y < Math.max(y0, y1) + 30);
  const curve = (l, u) => l.y0 + (l.y1 - l.y0) * u + 4 * l.sag * u * (1 - u);
  { const all = [], face = (x, y, s) => { let k = 0; while (!at(x >> 2, y >> 2)) { x += s * 4; if (++k > 210) return -1; } return x; };      // between the sides of two solid things, a hop over somewhere he can stand
    for (let t = 0; t < (plot ? 12000 : 5200) && all.length < g.lines * 12; t++) {
      const x = R(200, VW - 200), y = R(high(.97), high(.03)), x0 = face(x, y, -1), y1 = y + J(56), x1 = face(x, y1, 1); if (x0 < 0 || x1 < 0) continue; const l = { x0: Math.round(x0 + 4), y0: Math.round(y), x1: Math.round(x1), y1: Math.round(y1), sag: Math.round(R(30, 56)) }, w = l.x1 - l.x0; if (w < 280 || w > 820 || Math.hypot(x - spawn.x, y - spawn.y) < 260 || crosses(l.y0, l.y1)) continue;
      let good = true, near = 0, cut = 0; for (let x = l.x0 + 20; x <= l.x1 - 20 && good; x += 12) { const y = curve(l, (x - l.x0) / w); if (route[(y >> 2) * GW + (x >> 2)]) cut++; if (!free(x - 16, y - 58, x + 16, y + 28) || lamps.some(q => Math.abs(q.x - x) < 40 && y > q.anchor.y - 10 && y < q.y + 50) || streams.some(q => Math.abs(q.x - x) < 40 && y > q.y - 60 && y < q.y + 120)) good = false; else if (!plot) { for (let k = 28; k < 84; k += 4) if (C.been((y + k >> 2) * GW + (x >> 2)) && C.stands(x >> 2, y + k >> 2)) { near++; break; } } else { let hit = false; for (const u of [0, -48, 48]) for (let k = -140; k < 84 && !hit; k += 4) { const r = (y + k >> 2) * GW + (x + u >> 2); if (r >= 0 && C.been(r) && C.stands(x + u >> 2, y + k >> 2)) hit = true; } if (hit) near++; } /* between towers: from the top of one he drops onto it, or jumps up to it */ } l.cut = cut * 12; if (good && near > 2 && !(plot && cut > 1)) all.push(l); }      // where every hop is a near thing, no line in the way of one
    const mid = l => (l.y0 + l.y1) / 2; for (let k = 0; k < g.lines * 2 && lines.length < g.lines; k++) { const y = high((k % g.lines + .5) / g.lines), c = all.filter(l => !lines.some(q => q.x0 < l.x1 + 20 && q.x1 > l.x0 - 20 && Math.abs(mid(q) - mid(l)) < 110)).sort((p, q) => Math.abs(mid(p) - y) - Math.abs(mid(q) - y) - (p.x1 - p.x0 - q.x1 + q.x0) * .15 + (p.cut - q.cut) * 1.5)[0]; if (!c) break; delete c.cut; lines.push(c); } }
  // flat tops: the runs of level ground on what the way up is made of, with 108 px of air over all of it: room to stand and to jump
  const tops = []; for (const p of pads) { if (p.kind === 'mass' || p.kind === 'floor' || p.kind === 'lip' || p.kind === 'rest' || p.pool || p.gate || gates.some(q => q.low === p)) continue; let x = p.x0 >> 2; while (x < p.x1 >> 2) { const row = p.top[x]; let e = x; while (e < p.x1 >> 2 && p.top[e] === row && row > 0 && G[row * GW + e] && ![1, 4, 9, 14, 18, 22, 27].some(k => G[(row - k) * GW + e])) e++; if (e - x >= 26) tops.push({ x0: x * 4, x1: e * 4, y: row * 4, p }); x = Math.max(e, x + 1); } }
  const calm = tops.filter(q => !flags.some(c => c.x > q.x0 - 60 && c.x < q.x1 + 60 && Math.abs(c.y - q.y) < 40)), order = shuffle(calm).sort((a, b) => (b.x1 - b.x0 > 150) - (a.x1 - a.x0 > 150));
  for (const q of order) { if (belts.length >= g.belts) break; if (belts.some(b => Math.abs(b.y - q.y) < 150)) continue; belts.push({ x0: q.x0 + 4, x1: q.x1 - 4, y: q.y, v: Math.round(R(45, 90)) * (rnd() < .5 ? -1 : 1) }); q.used = true; }
  for (const q of order) { if (soaped.length >= Math.round(g.slick * tops.length)) break; if (q.used || soaped.some(b => Math.abs(b.y - q.y) < 200)) continue; soaped.push({ x0: q.x0, x1: q.x1, y: q.y }); for (let x = (q.x0 >> 2) + 1; x < (q.x1 >> 2) - 1; x++) for (let j = 0; j < 2; j++) if (G[((q.y >> 2) + j) * GW + x]) G[((q.y >> 2) + j) * GW + x] = M.tough; }
  // doors in the wall behind: in at the lower one, out of the upper one onto ground he could have walked to
  const fly = c => { let x = c.to.x, y = c.to.y + 27, vy = c.vy, vx = c.vx; if (!C.free(x >> 2, y >> 2)) return -1; for (let t = 0; t < 1.6; t += 1 / 60) { const nx = x + vx / 60; if (C.free(nx >> 2, y >> 2)) x = nx; else vx = 0; vy = Math.min(900, vy + (vy < 0 ? MOVE.gUp : MOVE.gFall) / 60); const ny = y + vy / 60; if (C.free(x >> 2, ny >> 2)) { y = ny; continue; } if (vy < 0) { vy = 0; continue; } let r = y >> 2; while (C.free(x >> 2, r + 1)) r++; const n = r * GW + (x >> 2); return C.stands(x >> 2, r) && C.been(n) && !C.pool(x >> 2, r) ? n : -1; } return -1; };
  const bay = (x, y) => free(x - 48, y - 50, x + 48, y + 44) && !near(x, y, 40) && !lamps.some(q => Math.abs(q.x - x) < 60 && y > q.anchor.y - 40 && y < q.y + 60) && !streams.some(q => Math.abs(q.x - x) < 70 && y > q.y - 80 && y < q.y + 700);
  const steps = here.filter(f => f.half >= (plot ? 5 : 11) && f.head >= 108 && bay(f.x, f.y - 50)); const filled = []; for (let k = 0, t = 0; k < g.chutes && t < 5000 && steps.length; t++) {
    const n0 = t % g.chutes; if (filled[n0]) continue; const y = high((n0 + .4) / g.chutes * .84 + .03), a = pick(steps); if (Math.abs(a.y - y) > 140 + t / 15) continue; const b = pick(here); if (a.y - b.y < 240 || a.y - b.y > 640 || b.half < (plot ? 4 : 7) || crosses(a.y, b.y)) continue; const s = rnd() < .5 ? 1 : -1, c = { x: a.x, y: a.y - 50, to: { x: Math.round(b.x - s * R(50, 110)), y: Math.round(b.y - R(70, 150)) }, vx: Math.round(s * R(90, 170)), vy: -Math.round(R(260, 380)) };
    if (c.to.x < 110 || c.to.x > VW - 110 || !bay(c.to.x, c.to.y) || chutes.some(q => [[q.x, q.y], [q.to.x, q.to.y]].some(([x, y]) => Math.hypot(x - c.x, y - c.y) < 200 || Math.hypot(x - c.to.x, y - c.to.y) < 200))) continue; const n = fly(c); if (n < 0 || (n / GW | 0) * 4 > a.y - 180) continue;
    chutes.push(c); put(c.x, c.y, 62, 'chute'); put(c.to.x, c.to.y, 62, 'chute'); k++; filled[n0] = true;
  }
  return { lines, belts, chutes, soaped, short: plot && lines.length < 2 && no < 100 || no < (plot ? 16 : 30) && (lines.length < 2 || belts.length < g.belts * (plot ? .3 : .5) || chutes.length < 1) };
}
/** What hangs and runs in a drain (R9.2): noodles from what is overhead, down to where he can reach them; knives and graters stuck in the clay beside the way, their edge toward it; places where dishwater comes down now and then; grease on
 *  slopes he can walk even so. None of it is needed to get up. -> { ropes: [{ x, y, len }], blades: [{ x0, y0, x1, y1 }] (boxes of the edges), surges: [{ x, w, y0, y1, period, on, phase }], greased }, in px */
function drainage({ g, no, simple, C, D, G, M, own, kit, looks, stamps, pads, gates, pools, route, spawn, R, J, pick, shuffle, rnd, everywhere, joins, dry, floors, roofs, near, put, washed, streams, lamps, checkpoints, pickups, high, free, at, rest, plot }) {
  const ropes = [], blades = plot?.blades ? plot.blades.slice() : [], surges = [], greased = []; everywhere(); const flags = [...checkpoints, { x: rest.side < 0 ? 312 : VW - 312, y: REST }], lit = (x, y0, y1, m) => lamps.some(q => Math.abs(q.x - x) < m && q.y + 40 > y0 && q.anchor.y < y1), gated = (y0, y1) => gates.some(q => q.kind === 'build' && y1 > q.pad.y - 20 && y0 < q.low.low);
  // blades first: they change the clay. The flat, the back and the handle are ground; the edge keeps two hands' breadth from the way
  const sharp = (kit.own || []).findIndex(m => m.sharp), pieces = kit.pieces.filter(p => p.kind === 'blade'), grease = own[(kit.own || []).findIndex(m => /^Slime grease/.test(m.name))];
  if (pieces.length) for (let t = 0; t < 5000 && blades.length < g.blades; t++) {
    const p = pick(pieces), y = high((blades.length + rnd()) / g.blades * .84 + .1), x = R(90, VW - 90), flip = rnd() < .5, gx = Math.round(x / 4 - p.w / 2), gy = Math.round(y / 4) - p.line; let in0 = 0, n = 0, bad = false, bare = 0, edge = 1e9, X0 = GW, X1 = 0, Y0 = GH, Y1 = 0;
    for (let j = 0; j < p.h && !bad; j++) for (let i = 0; i < p.w; i++) { const k = j * p.w + (flip ? p.w - 1 - i : i); if (!p.mask[k]) continue; const X = gx + i, Y = gy + j, q = Y * GW + X; if (X < 9 || X > GW - 10 || Y < 40 || Y > (FLOOR >> 2) - 50 || route[q] || D[q] < 14) { bad = true; break; } n++; if (G[q]) in0++; const s = p.part[k] - 1 === sharp; if (s && !G[q]) { bare++; edge = Math.min(edge, D[q]); X0 = Math.min(X0, X); X1 = Math.max(X1, X + 1); Y0 = Math.min(Y0, Y); Y1 = Math.max(Y1, Y + 1); } }
    if (bad || bare < 24 || pickups.some(c => Math.abs(c.x - x) < p.w * 2 + 34 && c.y > y - 60 && c.y < y + p.h * 4 + 40) || flags.some(c => Math.hypot(c.x - (X0 + X1) * 2, c.y - (Y0 + Y1) * 2) < 190) || in0 < n * .08 || in0 > n * .6 || edge < 34 || edge > (t < 2600 ? 130 : 260) || blades.some(b => Math.hypot(b.x0 - X0 * 4, b.y0 - Y0 * 4) < 260) || near((X0 + X1) * 2, (Y0 + Y1) * 2, 60) || streams.some(s => Math.abs(s.x - x) < p.w * 2 + 30 && y > s.y - (plot ? 220 : 80) && y < s.y + 700) || lit(x, y - 60, y + p.h * 4 + 60, p.w * 2 + 40) || flags.some(c => Math.hypot(c.x - x, c.y - y) < 210)) continue;
    const a = Math.max(0, gy - 2), b = Math.min(GH, gy + p.h + 2), was = G.slice(a * GW, b * GW), ns = stamps.length; place(G, stamps, looks, p, x, y, flip, own); blades.push({ x0: X0 * 4, y0: Y0 * 4, x1: X1 * 4, y1: Y1 * 4 }); C.hot = blades; const lo = y - 300, hi = y + p.h * 4 + 300; const ok = pads.every((q, k) => k < 2 || q.gate || q.low < lo || pads[k - 1].y > hi || joins(pads[k - 1], q)); C.hot = null; if (!ok) { G.set(was, a * GW); stamps.length = ns; blades.pop(); continue; } put((X0 + X1) * 2, (Y0 + Y1) * 2, 70, 'blade');
  }
  everywhere();
  // noodles: from under something solid, their end within reach of somebody jumping below; best where there is somewhere to hop off to, higher up
  const tops = dry.filter(f => f.here && f.half >= 5 && f.head >= 90), hang = roofs.filter(r => r.drop >= 190 && r.drop <= 520 && r.x > 100 && r.x < VW - 100 && at(r.gx - 1, r.gy - 1) && at(r.gx + 1, r.gy - 1) && at(r.gx, r.gy - 3) && (C.been((r.gy + r.drop / 4) * GW + r.gx) || C.been((r.gy + r.drop / 4 - 1) * GW + r.gx)) && !gated(r.y, r.y + r.drop) && !near(r.x, r.y + r.drop / 2, 34) && !washed(r.x, r.y + 60, 40) && !lit(r.x, r.y, r.y + r.drop, 54));
  for (const r of hang) { r.len = Math.round(clamp(r.drop - R(74, 112), 120, 320)); r.good = r.drop - r.len < 150 && free(r.x - 18, r.y + 6, r.x + 18, r.y + r.len + 20) ? tops.filter(f => Math.abs(f.x - r.x) > 34 && Math.abs(f.x - r.x) < 150 && f.y > r.y + 34 && f.y < r.y + r.drop - 110).length : -1; }
  for (let k = 0; k < g.ropes * 3 && ropes.length < g.ropes; k++) { const y = high((k % g.ropes + .5) / g.ropes * .94 + .02), l = hang.filter(r => r.good >= 0 && !ropes.some(q => Math.hypot(q.x - r.x, q.y - r.y) < 170)); if (!l.length) break; const r = l.sort((a, b) => Math.abs(a.y + 150 - y) - Math.min(a.good, 12) * 14 - Math.abs(b.y + 150 - y) + Math.min(b.good, 12) * 14)[0]; if (Math.abs(r.y + 150 - y) > (k < g.ropes ? 260 : 420)) continue; ropes.push({ x: r.x, y: r.y, len: r.len }); put(r.x, r.y + r.len / 2, 40, 'rope'); put(r.x, r.y + r.len, 26, 'rope'); }
  // dishwater: down a clear stretch he has to cross; never on a flag, and the traps are wet enough
  const deep = g.deep || 230, falls = roofs.filter(r => r.drop >= deep && r.x > 120 && r.x < VW - 120 && r.y < FLOOR - 420 && free(r.x - 30, r.y + 4, r.x + 30, r.y + deep - 30) && !near(r.x, r.y + 80, 50) && !washed(r.x, r.y + 60, 70) && !lit(r.x, r.y, r.y + r.drop, 60) && !ropes.some(q => Math.abs(q.x - r.x) < 70 && q.y < r.y + r.drop && q.y + q.len > r.y) && !flags.some(c => Math.abs(c.x - r.x) < 110 && c.y > r.y && c.y < r.y + r.drop + 60)); for (const r of falls) { r.meets = 0; for (let y = r.gy + 6; y < r.gy + r.drop / 4; y++) r.meets += route[y * GW + r.gx]; }
  for (let k = 0; k < g.surges * 3 && surges.length < g.surges; k++) { const y = high((k % g.surges + .6) / g.surges * .84 + .1), l = falls.filter(r => r.meets > 8 && !surges.some(q => Math.abs(q.y0 - r.y) < 300)); if (!l.length) break; const r = l.sort((a, b) => Math.abs(a.y - y) - Math.min(60, a.meets) * 2 - Math.abs(b.y - y) + Math.min(60, b.meets) * 2)[0]; if (Math.abs(r.y - y) > (g.deep ? 800 : 420)) continue; surges.push({ x: r.x, w: 56, y0: r.y + 4, y1: r.y + r.drop, period: +R(6.4, 7.8).toFixed(2), on: +R(2.2, 2.7).toFixed(2), phase: +rnd().toFixed(3) }); put(r.x, r.y + 60, 50, 'surge'); }
  // grease, on what is not too steep to stand on
  const l = grease ? shuffle(stamps.filter(s => TILTS[s.p.kind] && ends(s.p) / ((s.p.x1 - s.p.x0) * 4) < .24)) : []; for (const s of l) { if (greased.length >= Math.round(g.slick * l.length)) break; const x0 = s.gx + (s.flip ? s.p.w - s.p.x1 : s.p.x0), x1 = s.gx + (s.flip ? s.p.w - s.p.x0 : s.p.x1), y = (s.gy + s.p.line) * 4; if (flags.some(c => c.x > x0 * 4 - 40 && c.x < x1 * 4 + 40 && Math.abs(c.y - y) < 160) || gates.some(q => q.low.x0 < x1 * 4 && q.low.x1 > x0 * 4 && Math.abs(q.low.y - y) < 60)) continue;
    let n = 0; for (let x = x0 + 5; x < x1 - 5; x++) { let j = Math.max(0, s.gy); while (j < s.gy + s.p.h && G[j * GW + x] !== looks[s.p.look]) j++; if (j >= s.gy + s.p.h || at(x, j - 1)) continue; n++; for (let k = 0; k < 2; k++) if (G[(j + k) * GW + x] === looks[s.p.look]) G[(j + k) * GW + x] = grease; } if (n > 12) greased.push({ x0: x0 * 4, x1: x1 * 4, x: (x0 + x1) * 2, y }); }
  return { ropes, blades, surges, greased, short: ropes.length < g.ropes * .4 || blades.length < 2 || surges.length < (no < 12 ? 2 : 1) };
}
/** What grows in a wet place: a coat of slime over some ledges, mushrooms on them, strings of slime under them. None of it is needed to get up, and none of it may be in the way:
 *  round every piece the stretches of the climb are tried again with plain jumps (a mushroom's cap counts as no place to stand), and what spoils one is taken away. */
function grow({ g, C, kit, looks, own, stamps, materials, G, pads, gates, pools, route, R, J, pick, shuffle, rnd, joins, roofs, dry, near, put, washed, checkpoints, pickups, lamps, high, free, rest }) {
  const of = k => kit.pieces.filter(p => p.kind === k), wide = p => (p.x1 - p.x0) * 4, tall = p => { let b = p.h - 1; while (b > p.line && !p.mask.subarray(b * p.w, (b + 1) * p.w).some(v => v)) b--; return b + 1 - p.line; }, shrooms = [], coats = [], drips = [];
  /** falling water pulls a flight down: a way may not count on that either */
  const dryToo = (a, b) => { const h = C.heavy; if (!h) return true; C.heavy = null; const ok = joins(a, b); C.heavy = h; return ok; };
  const holds = (y0, y1, all) => pads.every((p, k) => k < 2 || p.gate || !all && (p.low < y0 - 140 || pads[k - 1].y > y1 + 140) || joins(pads[k - 1], p) && dryToo(pads[k - 1], p)), isLook = v => looks.includes(v);
  /** put a piece down; take it back when a stretch of the climb no longer works */
  const tryOut = (p, x, y, flip) => { const a = Math.max(0, (y >> 2) - 4), b = Math.min(GH, (y >> 2) + p.h + 4), was = G.slice(a * GW, b * GW), n = stamps.length; place(G, stamps, looks, p, x, y, flip, own); if (holds(y, y + p.h * 4)) return true; G.set(was, a * GW); stamps.length = n; return false; };
  // slime over a ledge: it takes the place of the ledge's top, so nobody stands any higher or lower for it
  if (of('coat').length) for (const s of shuffle(stamps.filter(s => s.p.kind === 'ledge' && wide(s.p) > 150))) {
    if (coats.length >= Math.round(g.slick * stamps.filter(s => s.p.kind === 'ledge').length)) break; const mid = s.gx + (s.flip ? s.p.w - (s.p.x0 + s.p.x1) / 2 : (s.p.x0 + s.p.x1) / 2), x = mid * 4, y = (s.gy + s.p.line) * 4, w = wide(s.p);
    if (checkpoints.some(c => Math.abs(c.x - x) < w / 2 + 20 && Math.abs(c.y - y) < 60) || gates.some(q => q.kind === 'build' && Math.abs(q.low.y - y) < 40)) continue; const l = of('coat').filter(p => wide(p) <= w + 6), d = Math.min(...l.map(p => w - wide(p))); if (!(d < 70)) continue;
    place(G, stamps, looks, pick(l.filter(p => w - wide(p) < d + 8)), x, y, rnd() < .5, own, isLook); coats.push({ x, y, x0: x - w / 2, x1: x + w / 2 });
  }
  // mushrooms: where there is air to be thrown into, best of all with something up there; not where he would fly past a flag, over a gate or into something that hurts
  const flags = [...checkpoints, { x: rest.side < 0 ? 312 : VW - 312, y: REST }];   // and the one of the rest, which is put down later (raise)
  const barred = f => gates.some(q => q.kind === 'build' && f.y < q.low.low + 60 && f.y > q.pad.y - 40) || flags.some(c => c.y < f.y + 10 && c.y > f.y - 300 && Math.abs(c.x - f.x) < 210) || pools.some(p => burns(p) && p.y0 < f.y && p.y0 > f.y - 340);
  const sizes = of('shroom').sort((a, b) => wide(a) - wide(b)), clear = (f, p) => { const w = wide(p) / 2 + 4, h = tall(p) * 4; return free(f.x - w, f.y - h - 20, f.x + w, f.y - Math.min(h * .6, 40)) && free(f.x - 20, f.y - h - 140, f.x + 20, f.y - h) && free(f.x - w, f.y - 40, f.x + w, f.y - 12) && !pickups.some(q => Math.abs(q.x - f.x) < w + 26 && q.y + 30 > f.y - h && q.y - 30 < f.y) && !lamps.some(q => Math.abs(q.x - f.x) < w + 36 && q.y + 24 > f.y - h && q.y - 54 < f.y) && !pools.some(q => q.x1 > f.x - w && q.x0 < f.x + w && q.y0 > f.y - h - 4 && q.y0 - 16 < f.y); };
  const sites = sizes.length ? shuffle(dry.filter(f => f.here && f.head >= 190 && f.x > 90 && f.x < VW - 90 && f.half >= 4 && !near(f.x, f.y - 30, 34) && !washed(f.x, f.y - 60, 50) && !barred(f) && clear(f, sizes[0]))) : [];
  for (const f of sites) f.s = dry.some(q => Math.abs(q.x - f.x) < 200 && Math.abs(q.x - f.x) > 50 && f.y - q.y > 130 && f.y - q.y < 290) ? 0 : 90;
  for (let k = 0; k < g.shrooms + 6 && sites.length; k++) {      // first one for each stretch of the climb; if that leaves too few, wherever there is room
    if (k >= g.shrooms && shrooms.length >= 6) break; const y = high(((k + .5) / g.shrooms * .96 + .02) % 1), l = sites.filter(f => (k >= g.shrooms || Math.abs(f.y - y) < 230) && !shrooms.some(q => Math.hypot(q.x - f.x, q.y - f.y) < 150)).sort((a, b) => Math.abs(a.y - y) + a.s - Math.abs(b.y - y) - b.s), n = Math.max(1, l.length / 24);
    place: for (let i = 0; i < l.length; i += n) {
      const f = l[i | 0]; for (let z = rnd() * (f.half >= 12 ? sizes.length : f.half >= 8 ? sizes.length * 2 / 3 : sizes.length / 3) | 0; z >= 0; z -= 2) {
        const p = sizes[z], w = wide(p), h = tall(p) * 4; if (!clear(f, p) || !tryOut(p, f.x, f.y - h + 4, rnd() < .5)) continue;
        shrooms.push({ x: f.x, y: f.y, w, h }); put(f.x, f.y - h / 2, Math.max(w, h) / 2 + 6, 'grown'); put(f.x, f.y - h - 60, 34, 'grown'); break place;
      }
    }
  }
  // strings of slime: most of them at the ends of ledges, some from wherever there is a roof; never where he goes
  const strings = of('drip'), ends = pads.flatMap(p => p.kind === 'mass' || p.x1 - p.x0 > 700 ? [] : [p.x0 + R(16, 44), p.x1 - R(16, 44)].map(x => ({ x, y: p.y }))); if (strings.length) for (let t = 0; t < 500 && drips.length < g.drips; t++) {
    const e = t < 260 && ends.length ? pick(ends) : null, l = e ? roofs.filter(r => Math.abs(r.x - e.x) < 10 && r.y > e.y && r.y < e.y + 150) : roofs; if (!l.length) continue; const r = pick(l), fit = strings.filter(p => tall(p) * 4 < r.drop - 70); if (!fit.length) continue; const p = pick(fit), w = wide(p) / 2, h = tall(p) * 4;
    if (r.y < 180 || near(r.x, r.y + h / 2, h / 2) || drips.some(q => Math.hypot(q.x - r.x, q.y - r.y) < 90) || washed(r.x, r.y + 20, 30) || shrooms.some(q => Math.abs(q.x - r.x) < w + 24 && r.y < q.y && r.y + h > q.y - q.h - 150) || pickups.some(q => Math.abs(q.x - r.x) < w + 28 && q.y + 30 > r.y - 8 && q.y - 34 < r.y + h) || lamps.some(q => Math.abs(q.x - r.x) < w + 40 && r.y < q.y + 50 && r.y + h > q.anchor.y) || pools.some(q => r.x > q.x0 - 10 && r.x < q.x1 + 10 && r.y + h > q.y0 - 30 && r.y < q.y1)) continue; let shut = false; for (let y = r.gy; y < r.gy + (h >> 2) && !shut; y++) for (let x = (r.x - w * .6) >> 2; x < (r.x + w * .6) >> 2; x++) if (route[y * GW + x]) { shut = true; break; }
    if (shut || !tryOut(p, r.x, r.y - 8, rnd() < .5)) continue; drips.push({ x: r.x, y: r.y }); put(r.x, r.y + h / 2, h / 2, 'grown');
  }
  if (!holds(0, 0, true)) shrooms.length = 0;   // the whole way once more; furnish throws a level without mushrooms away
  return { shrooms, coats, drips };
}
/** the most air over a pool, up to 280 px, for a bubble: [cells of it, where in px] */
function airOver(G, p) { let best = [0, 0]; for (let x = (p.x0 >> 2) + 12; x < (p.x1 >> 2) - 12; x += 2) { let y = p.y0 >> 2, k = 0; while (y > 0 && k < 70 && [-9, 0, 9].every(d => !G[(y - 1) * GW + x + d])) { k++; y--; } if (k > best[0] || k === best[0] && Math.abs(x * 8 - p.x0 - p.x1) < Math.abs(best[1] * 2 - p.x0 - p.x1)) best = [k, x * 4]; } return best; }
/** clear scraps that hang on nothing after a repair */
function loose(G, mats, before) {
  const lab = new Uint8Array(N), q = []; for (let i = 0; i < N; i++) if (G[i] && mats[G[i]].fixed) { lab[i] = 1; q.push(i); }
  while (q.length) { const i = q.pop(); for (const d of [-1, 1, -GW, GW]) { const j = i + d; if (j >= 0 && j < N && G[j] && !lab[j]) { lab[j] = 1; q.push(j); } } } for (let i = 0; i < N; i++) if (G[i] && !lab[i] && !before[i]) G[i] = 0;
}

/** For tests: how far the hero gets in a finished level without eating or building; a gate he cannot jump is passed over. */
export function survey(level, start = level.spawn) {
  const C = climber(level.cells), S = (start.y >> 2) * GW + (start.x >> 2); C.bounce = springs(level.materials); C.hot = level.pipes || level.blades || null; C.look(0, level.H / CELL, level.pools); C.go([S]); const past = [];
  const stand = (x0, x1, y0, y1) => { const l = []; for (let x = Math.max(HW, x0 >> 2); x <= Math.min(GW - HW, x1 >> 2); x++) for (let y = Math.max(HT, y0 >> 2); y <= y1 >> 2; y++) if (C.stands(x, y)) { l.push(y * GW + x); break; } /* the top of each column: what stands under the platform is not on it */ return l; };
  for (const g of level.info.pads.filter(p => p.gate)) { const l = stand(g.x0, g.x1, g.y - 40, g.low + 4); if (!l.some(C.been)) { past.push(g.gate); C.more(l); } }
  return { been: (x, y) => { for (let b = -2; b <= 3; b++) for (let a = -3; a <= 3; a++) if (C.been(((y >> 2) + b) * GW + (x >> 2) + a)) return true; return false; }, past };
}

// ---------------------------------------------------------------- the pictures of a level, put together from the kit's
const flipped = (src, w, h, nx) => { const o = new Uint32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0, a = y * w, b = a + w - 1; x < w; x++, a++, b--) { const v = src[b]; o[a] = nx ? v & 0xffffff00 | 255 - (v & 255) : v; } return o; };
function pictures(kit, L) {
  const { rnd } = L, H = L.H, image = () => new ImageData(VW, H), u32 = i => new Uint32Array(i.data.buffer), maps = ['albedo', 'relief', 'mat'], set = { albedo: image(), relief: image(), mat: image() }, wall = { albedo: image(), relief: image(), mat: image() };
  for (const s of L.stamps) { const p = s.p, w = p.w * 4, h = p.h * 4, x0 = s.gx * 4, y0 = s.gy * 4; for (const k of maps) { const o = u32(set[k]), src = s.flip ? flipped(p[k], w, h, k === 'relief') : p[k], A = k === 'albedo' ? src : s.flip ? (s.a ||= flipped(p.albedo, w, h)) : p.albedo; const c = s.clip, cx0 = c ? c.x0 * 4 : 0, cx1 = c ? c.x1 * 4 : VW, cy0 = c ? c.y0 * 4 : 0, cy1 = c ? c.y1 * 4 : H; for (let y = Math.max(0, cy0 - y0); y < h && y0 + y < Math.min(H, cy1); y++) for (let x = Math.max(0, cx0 - x0); x < w && x0 + x < Math.min(VW, cx1); x++) { const a = A[y * w + x] >>> 24; if (a > 127) o[(y0 + y) * VW + x0 + x] = src[y * w + x]; } } delete s.a; }
  // the wall: panels from the top down, each one's wavy top edge over the foot of the one above
  let bag = [], y = -LIP; while (y < H) {
    if (!bag.length) { bag = kit.panels.map((_, i) => i); for (let i = bag.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [bag[i], bag[j]] = [bag[j], bag[i]]; } }
    const p = kit.panels[bag.pop()], flip = rnd() < .5, A = flip ? flipped(p.albedo, VW, p.h) : p.albedo;
    for (const k of maps) { const o = u32(wall[k]), src = k === 'albedo' ? A : flip ? flipped(p[k], VW, p.h, k === 'relief') : p[k]; for (let j = Math.max(0, -y); j < p.h && y + j < H; j++) { const to = (y + j) * VW, a = j * VW; if (j >= LIP) o.set(src.subarray(a, a + VW), to); else for (let x = 0; x < VW; x++) if (A[a + x] >>> 24 > 127) o[to + x] = src[a + x]; } }
    y += p.h - LIP;
  }
  // the distance: panels of each layer, one fading into the next
  const far = kit.far.map(f => {
    const S = f.scale || FAR_SCALE, h = Math.ceil((VH + (H - VH) * f.parallax) / S), w = VW / S, im = new ImageData(w, h), o = im.data, lip = LIP / S; let y = -(rnd() * 200 | 0), last = -1;
    while (y < h) {
      let i = rnd() * f.panels.length | 0; if (i === last) i = (i + 1) % f.panels.length; last = i; const p = f.panels[i], s = p.data, flip = rnd() < .5, start = y < 0 || y === 0;
      for (let j = Math.max(0, -y); j < p.height && y + j < h; j++) { const t = start || j >= lip ? 1 : (j + .5) / lip; for (let x = 0; x < w; x++) { const a = (j * w + (flip ? w - 1 - x : x)) * 4, b = ((y + j) * w + x) * 4; if (t === 1) { o[b] = s[a]; o[b + 1] = s[a + 1]; o[b + 2] = s[a + 2]; o[b + 3] = s[a + 3]; } else { const A = s[a + 3] * t, B = o[b + 3] * (1 - t), q = A + B || 1; for (let c = 0; c < 3; c++) o[b + c] = (s[a + c] * A + o[b + c] * B) / q + .5; o[b + 3] = A + B + .5; } } }
      y += p.height - lip;
    }
    return { image: im, parallax: f.parallax, scale: S };
  });
  if (!far.length) { const im = new ImageData(VW / 2, VH / 2), c = kit.farColor; for (let i = 0; i < im.data.length; i += 4) im.data.set([c[0] * 255, c[1] * 255, c[2] * 255, 255], i); far.push({ image: im, parallax: 0, scale: 2 }); }
  // in front: something about every 330 px, left and right in turn, half hidden by the edge of the screen; not over the way out of the monkey's room
  const front = []; let side = rnd() < .5 ? 1 : -1, was = null; for (let fy = H - 160 - rnd() * 200; fy > 200; fy -= 250 + rnd() * 190) { const l = kit.front.filter(f => f.side === side && f !== was); side = -side; if (!l.length || L.arena && fy < L.arena.floor + 200 && -side === Math.sign(L.exit.x - VW / 2)) continue; const f = was = l[rnd() * l.length | 0], w = f.image.width; front.push({ image: f.image, x: f.side < 0 ? w * (.06 + .1 * rnd()) : VW - w * (.06 + .1 * rnd()), y: Math.round(fy), parallax: f.parallax }); }
  if (genOf(L.stage).footing) for (let k = front.length - 1; k >= 0; k--) {       // the later stages have things to stand on right up to the walls: there a front piece covers the wall and nothing else, or it is not hung at all
    const f = front[k], im = f.image, left = f.x < VW / 2, a = im.data; let edge = 0; for (let c = 0; c < im.width; c++) { const x = left ? c : im.width - 1 - c; for (let y = 0; y < im.height; y += 3) if (a[(y * im.width + x) * 4 + 3] > 24) { edge = c; break; } }      // edge: how far it really reaches into the picture
    const thick = []; for (let y = Math.max(0, f.y - im.height / 2 - 110) >> 2; y < Math.min(H, f.y + im.height / 2 + 110) >> 2; y++) { let x = 0; while (x < 60 && (L.materials[L.cells[y * GW + (left ? x : GW - 1 - x)]] || {}).tough === 10) x++; thick.push(x * 4); }
    thick.sort((p, q) => p - q); const reach = thick[thick.length >> 4]; if (reach < 32) front.splice(k, 1); else f.x = left ? Math.min(f.x, reach - edge + im.width / 2) : Math.max(f.x, VW - reach + edge - im.width / 2);
  }
  return { set, wall, far, front };
}

/** The playground (R5.1): one room to try the cannons in. The same shape as a level; no way up, no boss, nothing to find. */
export function playground(kit, { seed = 1, stage = null, look = true } = {}) {
  const t0 = performance.now(), sprite = (stage ||= stageOf('wall')).props?.lamp || 'lamp', rnd = mulberry(Math.imul(seed | 0, 2654435761) + 77 | 0); for (let i = 0; i < 5; i++) rnd();
  const R = (a, b) => a + rnd() * (b - a), J = a => (rnd() * 2 - 1) * a, pick = l => l[rnd() * l.length | 0], shuffle = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const n1 = noise2(rnd), H = 1440, GH = H / CELL, S = 1320, fl = S / CELL, { materials, looks, M } = palette(kit, pick, shuffle), G = new Uint8Array(GW * GH), stamps = []; bricks(G, GH, { rnd, pick, J, n1, M }); extras(materials);
  for (let x = 0; x < GW; x++) { const h = 14 + 3 * n1(x / 24, 90) | 0; for (let y = 0; y < h; y++) G[y * GW + x] = M.side[0]; for (let y = fl; y < GH; y++) G[y * GW + x] = M.floor; }
  // a pool let into the floor; three blocks to dig, blast and dissolve: tough clay, soft clay (a stair to the ledges), platform stuff on the wall
  for (let x = 1000 >> 2; x < 1180 >> 2; x++) { const d = Math.min(x * 4 + 2 - 1000, 1180 - x * 4 - 2), b = fl + Math.round(20 * Math.min(1, d / 40) ** .5); for (let y = fl; y < b; y++) G[y * GW + x] = 0; } const pool = { x0: 1000, x1: 1180, y0: S + 8, y1: S + 80, kind: 'water' };
  const slab = materials.push({ ...materials[looks[0]], name: 'Platform block', art: false }) - 1, block = (x0, x1, h0, h1, m) => { for (let x = x0 >> 2; x < x1 >> 2; x++) { const e = Math.min(x * 4 + 2 - x0, x1 - x * 4 - 2), c = Math.round(3 * (1 - Math.min(1, e / 12)) ** 2); for (let y = (S - h1 >> 2) + c; y < S - h0 >> 2; y++) if (!G[y * GW + x]) G[y * GW + x] = m; } };
  block(286, 500, 0, 92, M.tough); block(24, 288, 0, 184, M.soft); block(1040, 1260, 340, 508, slab);
  const top = p => { const x = Math.round((p.x0 + p.x1) / 8); let y = (p.y >> 2) - 4; while (!G[y * GW + x]) y++; return { x: x * 4, y: y * 4 }; };
  const room = p => { for (let y = (p.y >> 2) - 15; y < (p.y >> 2) - 3; y++) for (let x = (p.x >> 2) - 6; x < (p.x >> 2) + 6; x++) if (G[y * GW + x]) return false; return true; };
  const spawn = { x: 640, y: S }, bare = G.slice(); let P = null;
  for (let t = 0; t < 14 && !P; t++) {
    const j = t < 10 ? 1 : 0, put = (x, h, w, kinds) => { const kind = j ? pick(kinds) : 'ledge', l = kit.pieces.filter(p => p.kind === kind), d = Math.min(...l.map(p => Math.abs((p.x1 - p.x0) * 4 - w))); return place(G, stamps, looks, pick(l.filter(p => Math.abs((p.x1 - p.x0) * 4 - w) < d + 10)), x + J(8) * j, S - h - J(4) * j, rnd() < .5); };
    P = [put(850, 88, 120, ['ledge', 'block']), put(1080, 168, 176, ['ledge']), put(870, 252, 176, ['ledge']), put(640, 334, 176, ['ledge', 'arc']), put(432, 264, 176, ['ledge']), put(388, 418, 176, ['ledge', 'wave']), put(868, 420, 176, ['ledge']), put(172, 498, 232, ['ledge', 'dip', 'arc'])];
    const C = climber(G); C.look(0, GH, [pool]); C.go([fl * GW + (spawn.x >> 2)]); const there = (x0, x1, y) => { for (let x = (x0 >> 2) + 3; x < (x1 >> 2) - 3; x++) for (let k = -2; k < 9; k++) if (C.been(((y >> 2) + k) * GW + x)) return true; return false; };
    if (!P.every(p => there(p.x0, p.x1, p.y) && room(top(p))) || !there(1040, 1240, S - 508)) { P = null; G.set(bare); stamps.length = 0; }
  }
  if (!P) throw new Error('no playground came out of seed ' + seed);
  const lamps = []; for (const [x, y] of [[200, 560], [560, 740], [1000, 660], [700, 360]]) { let a = y >> 2; while (!G[a * GW + (x >> 2)]) a--; a++; const w = x >> 2, ly = y; lamps.push({ x, y: ly, anchor: { x, y: a * 4 }, color: hex(pick(['#ffcf96', '#ffd9a8', '#fff0c4', '#ffc6b0'])).map(lin), power: 1.15, radius: 18, sprite }); }
  const spawns = [{ x: 966, y: S }, { x: 90, y: S - 184 }, { x: 1160, y: S - 508 }, ...[7, 5, 6, 3, 1].map(i => top(P[i]))];   // where their feet are
  const L = { W: VW, H, name: 'Playground', stage, seed, playground: true, cells: G, materials, pools: [pool], streams: [], lamps, enemies: [], pickups: [], checkpoints: [], food: [], stamps, rnd, spawn, spawns, exit: { x: -4000, y: -4000, r: 60, locked: true }, boss: null, arena: null, hints: [{ x0: 0, x1: VW, y0: 0, y1: H, text: 'Tab: load your cannons. Everything is free here' }], info: { playground: true, tries: 1, simple: 0, pads: P.map(p => ({ ...p, low: p.y, gate: null })), gates: [], zones: [] } };
  return finish(kit, L, look, t0);
}
/** the pictures, the light, the times */
function finish(kit, L, look, t0) { const t1 = performance.now(), p = look ? pictures(kit, L) : {}, { stamps, rnd, ...level } = L; Object.assign(level, p, { ambient: kit.light.ambient, sun: kit.light.sun, sprites: null }); level.info.ms = { layout: Math.round(t1 - t0), pictures: Math.round(performance.now() - t1) }; return level; }

// KNOWN (seeds.js): seeds that are known to give a level within their first tries, hundreds for every layout, each of them that seed's own level. The game goes through them one after the other (main.js, nextSeed), so that a
// level is there in the time of one try and none comes twice; and generate() falls back on them when a seed has used up its `bound`. dev/level-seeds.mjs makes them, again whenever a kit or the generator changes
export const keyOf = stage => stage.laid || stage.id, known = new Map();
/** the list of a layout (a stage's first one: its id) as [[seed, try], ...] */
export const knownOf = key => { if (!known.has(key)) { const l = []; let seed = KNOWN_FROM; for (const m of (KNOWN[key] || '').matchAll(/([A-Z]?)([0-9a-z]+)/g)) { seed += parseInt(m[2], 36); l.push([seed, m[1] ? m[1].charCodeAt(0) - 64 : 0]); } known.set(key, l); } return known.get(key); };
const ENOUGH = 1.7e5;   // after so many flights without a level: the simpler layout (a flight is 1 to 2 microseconds)
/** A fresh level of a stage (a record of stages.js; none: the wall). The same kit, stage and seed give the same level. tune.gen: numbers of the table GEN to try out; the rest of `tune` is the world's business (it picks from the foes and the power-ups by rank). look: false = without the pictures (tests). Throws when no level comes out. */
export function generate(kit, { seed = 1, tune = null, stage = null, look = true } = {}) {
  const t0 = performance.now(); stage = staged(stage || stageOf('wall'), tune); const g = genOf(stage, tune); sizeOf(g.shaft); let L = null; work = 0;
  const proven = knownOf(keyOf(stage)); let k = 0;
  for (let i = 0; i < 120 && !L; i++) { const q = g.bound && work > g.bound && k < Math.min(8, proven.length) ? proven[((Math.imul(seed, 2654435761) >>> 0) + 7 * k++) % proven.length] : null; L = q ? attempt(kit, q[0], q[1], 0, g, stage) : attempt(kit, seed, i, work > 1.5 * (g.enough || ENOUGH) ? 2 : work > (g.enough || ENOUGH) ? 1 : 0, g, stage); if (L) { const s = survey(L); if (!L.checkpoints.every(c => s.been(c.x, c.y))) L = null; } }   // once in some hundred a flag can only be reached from beyond a gate: another try
  if (L && k) Object.assign(L, { seed, name: `Shaft ${seed}` }), L.info.proven = k;
  if (!L && stage.laid) return generate(kit, { seed, stage: stage.plain, look, tune: { ...tune, gen: { ...tune?.gen, classic: true } } });      // never seen, but nobody shall stand before a closed door: the layout before round 11
  if (!L) throw new Error(`no level came out of seed ${seed} for ${stage.name}`);
  return wrapped(kit, L, stage, look, t0);
}
function wrapped(kit, L, stage, look, t0) {
  const { grown, ...rest } = L; if (grown.shrooms.length + grown.coats.length + (grown.drips?.length || 0)) rest.info.grown = { shrooms: grown.shrooms.map(q => ({ ...q, y: q.y + ROOM })), coats: grown.coats.map(q => ({ ...q, y: q.y + ROOM })), drips: grown.drips.map(q => ({ ...q, y: q.y + ROOM })) };
  rest.info.work = work; rest.stage = stage; return finish(kit, rest, look, t0);
}
/** try `no` of a seed of the list and nothing else: the level generate() gives for that seed, in the time of one try. null: it does not come out on this machine (another graphics chip has cut a piece of the kit a cell differently) */
export function one(kit, { seed, no = 0, tune = null, stage = null, look = true }) {
  const t0 = performance.now(); stage = staged(stage || stageOf('wall'), tune); const g = genOf(stage, tune); sizeOf(g.shaft); work = 0; const L = attempt(kit, seed, no, 0, g, stage); if (!L) return null; const s = survey(L); return L.checkpoints.every(c => s.been(c.x, c.y)) ? wrapped(kit, L, stage, look, t0) : null;
}
