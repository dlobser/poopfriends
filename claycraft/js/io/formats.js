// Every export format: what the dialog shows (label, description, options) and run(app, options, ctx) -> [{ name, blob }].
// ctx = { name: safe project name, step(text): report progress and let the page breathe }
import { pngRGBA, pngGrey8, pngGrey16 } from './png.js';
import { read, plan, shownLayers, selectedItems, fileName, itemBox, checkSize } from './read.js';
import { RELIEF_RANGE, encodeRelief, encodeHeight, encodeSdf, alphaBounds, windowOf, bleed, linear } from './maps.js';
import { cellGrid, cellOwners, buildParticles, PARTICLE_FIELDS } from './grid.js';
import { packRects } from './pack.js';
import { reliefMesh, toOBJ, toMTL } from './mesh.js';
import { toProjectBlob } from './project.js';
import { drawnItems, STROKE_ID } from '../core/doc.js';

const json = o => new Blob([JSON.stringify(o, null, 2)], { type: 'application/json' });
const bin = a => new Blob([a], { type: 'application/octet-stream' });

// ---- options shared by several formats ----
const SCALE = { key: 'scale', label: 'Scale', description: 'Picture pixels per canvas pixel: pick one, or type the size you want. Heights and distances stay in canvas pixels.', type: 'scale', default: 1, min: 0.05, max: 64, choices: [{ value: 0.5, label: '0.5x' }, { value: 1, label: '1x' }, { value: 2, label: '2x' }, { value: 4, label: '4x' }] };
const REGION = { key: 'region', label: 'Region', type: 'choice', default: 'canvas', choices: [{ value: 'canvas', label: 'Whole canvas' }, { value: 'trimmed', label: 'Trimmed to the clay' }, { value: 'selection', label: 'Selection only' }] };
const LAYERS = { key: 'layers', label: 'Layers', type: 'choice', default: 'merged', choices: [{ value: 'merged', label: 'Merged' }, { value: 'each', label: 'One set per layer' }] };
const RANGE = { key: 'heightRange', label: 'Relief height range (px)', description: 'Height that becomes 1.0 in the alpha of the relief picture. The game expects 40.', type: 'number', default: RELIEF_RANGE, min: 1, max: 1000, step: 1 };

// ---- the scene, for whoever wants to relight the maps ----
const lightsOf = doc => doc.lights.filter(l => l.on).map(l => ({ id: l.id, name: l.name, type: l.type, x: l.x, y: l.y, z: l.z, radius: l.size, color: linear(l.color), hex: l.color, power: l.power, shadows: l.shadows,
  highlight: l.highlight, range: l.range, ...(l.type === 'spot' ? { target: [l.tx, l.ty], cone: l.cone, blend: l.blend } : {}) }));   // highlight, range: null = follows the radius / the natural falloff only
const ambientOf = doc => linear(doc.render.ambient.color).map(v => +(v * doc.render.ambient.power).toFixed(5));
/** The materials as data. A texture names its pictures by what they are, not by our ids. files: asset id -> name in the export, when the pictures go along. */
const materialsOf = (app, files = new Map()) => {
  const pic = id => { const a = id && app.store.assets.get(id); return a ? { name: a.name, w: a.w, h: a.h, file: files.get(id) || null } : null; };
  return app.store.doc.materials.map((m, index) => ({ index, ...m, texture: m.texture ? { ...m.texture, color: pic(m.texture.color), normal: pic(m.texture.normal), height: pic(m.texture.height) } : null }));
};
const MATERIAL_NOTES = 'texture: a picture that repeats over the canvas from its top left corner, one tile `size` canvas px wide, turned `rot` degrees clockwise. color, normal, height: its pictures (null = none, or it could not be read), file = the picture in this export, if it was asked for. It is already in the exported pictures (its colours in albedo and lit, its bumps in normal and relief): do not lay it on again.';
/** The pictures of every material's texture, each once: { files: [{ name, blob }], names: Map asset id -> file name }. */
async function texturesOf(app) {
  const files = [], names = new Map();
  for (const m of app.store.doc.materials) if (m.texture) for (const k of ['color', 'normal', 'height']) {
    const id = m.texture[k], a = id && app.store.assets.get(id); if (!a || names.has(id)) continue;
    const blob = await (await fetch(a.dataURL)).blob(), ext = (/^image\/([a-z0-9]+)/i.exec(blob.type) || [, 'png'])[1].toLowerCase().replace('jpeg', 'jpg'), name = `texture_${files.length + 1}_${fileName(a.name.replace(/\.[a-z0-9]{2,5}$/i, ''))}.${ext}`;
    names.set(id, name); files.push({ name, blob });
  }
  return { files, names };
}
/** What a layer is made of, bottom first, as data: a stroke is an entry of its own (type tube, owner = its shape), as in the pictures. */
const itemsOf = (layer, mat) => drawnItems(layer).filter(i => i.visible).map(i => ({
  id: i.id, name: i.name, type: i.type, op: i.op, material: mat.get(i.material) ?? 0, color: i.color, x: i.x, y: i.y, rot: i.rot, scale: i.scale, height: i.surface.height, ...(i.op === 'over' && i.type !== 'paint' ? { follow: i.surface.follow ?? 1 } : {}),
  ...(i.type === 'tube' ? { width: i.width } : {}), ...(i.edge && i.edge.kind !== 'none' ? { edge: { ...i.edge } } : {}), ...(i.owner ? { owner: i.owner } : {}),
  ...(i.stroke && i.op !== 'subtract' ? { stroke: { id: i.id + STROKE_ID, ...i.stroke, material: mat.get(i.stroke.material || i.material) ?? 0 } } : {}),
}));
const sceneOf = doc => ({
  lights: lightsOf(doc), ambient: ambientOf(doc), render: { ...doc.render, ambient: { ...doc.render.ambient } },
  sceneNotes: 'lights: x, y, z and radius (softness) in canvas px, color linear 0..1, hex the same colour in sRGB. A sun shines from (x, y, z) toward the canvas centre. ambient: linear colour times its power.',
});

const ENCODING = {
  lit: 'RGB = finished picture, sRGB. A = cover, straight alpha.',
  albedo: 'RGB = base colour, sRGB. A = clay cover, straight alpha.',
  normal: 'RGB = unit normal * 0.5 + 0.5, linear: x right, y DOWN, z toward the viewer. A = clay cover, straight alpha.',
  height: '16-bit grey, linear. Height in canvas px = value / 65535 * range. 0 where there is no clay.',
  relief: 'RGB = unit normal * 0.5 + 0.5, linear: x right, y DOWN, z toward the viewer. A = height in canvas px / heightRange, clamped to 1. A is data: load without premultiplying.',
  material: 'R = roughness, G = specular, B = clear coat, A = subsurface, each 0..255 for 0..1, linear. A is data, not cover: load without premultiplying.',
  sdf: '8-bit grey, linear. Distance to the nearest clay edge in canvas px = (128 - value) / 127 * range: 128 = edge, brighter = inside (negative distance), clamped at the range.',
};
const NEEDS = { lit: ['lit'], albedo: ['albedo'], normal: ['normal'], height: ['height'], relief: ['normal', 'height', 'albedo'], material: ['material'], sdf: ['sdf'] };

/** One map as a PNG: { blob, extra } or null when the renderer did not give what it needs. */
async function encode(kind, m, o) {
  if (NEEDS[kind].some(k => !m[k])) return null;
  const size = { width: m.w, height: m.h };
  if (kind === 'albedo') return { blob: await pngRGBA(await bleed(m.albedo)) };
  if (kind === 'relief') { const r = await encodeRelief(m.normal, m.height, m.albedo, o.heightRange); return { blob: await pngRGBA(r), extra: { heightRange: o.heightRange, highest: +r.top.toFixed(2) } }; }
  if (kind === 'height') { const e = encodeHeight(m.height, m.w, m.h); return { blob: await pngGrey16(e), extra: { range: e.range } }; }
  if (kind === 'sdf') return { blob: await pngGrey8({ ...size, data: encodeSdf(m.sdf, m.w, m.h, o.sdfRange).data }), extra: { range: o.sdfRange } };
  return { blob: await pngRGBA({ ...size, data: m[kind].data }) };
}
/** What the user should know about a finished export, or ''. */
export function notes(ctx) {
  const out = [], n = ctx.lost;
  if (n.length) out.push(`Left out: ${n.join(', ')}. The renderer in use cannot provide ${n.length > 1 ? 'them' : 'it'}.`);
  if (ctx.top > ctx.range) out.push(`Relief is cut off at ${ctx.range} px: the clay is up to ${Math.ceil(ctx.top)} px high. Raise the relief height range to keep it all.`);
  return out.join(' ');
}
const seeTop = (ctx, top, range) => { ctx.top = Math.max(ctx.top || 0, top); ctx.range = range; };
const BIG = 24e6;     // pixels above which maps are read one at a time: slower, but all of them at once would take over 600 MB

// ---- 1. picture ----
const image = {
  id: 'image', label: 'Picture (PNG)', description: 'The finished, lit picture, on transparency or on its background, with an optional depth map and the lights as data.',
  options: [
    { key: 'background', label: 'Include the background', type: 'bool', default: false },
    { key: 'shadow', label: 'Keep the ground shadow', type: 'bool', default: true }, SCALE, REGION, LAYERS,
    { key: 'depth', label: 'Add a depth map and the lights', description: 'Adds a 16-bit height picture and a json file with its range and the lights.', type: 'bool', default: false },
  ],
  async run(app, o, ctx) {
    const { jobs, rect } = await plan(app, o), files = [], info = [], doc = app.store.doc, lost = new Set();
    for (const [i, j] of jobs.entries()) {
      await ctx.step(jobs.length > 1 ? `layer ${i + 1} of ${jobs.length}` : 'picture');
      const m = await read(app, { scale: o.scale, rect, layers: j.layers, items: j.items, background: o.background, shadow: o.shadow, maps: o.depth ? ['lit', 'height'] : ['lit'] });
      if (!m.lit) throw new Error('The renderer gave no picture.');
      const base = j.layer ? `${ctx.name}_${j.prefix.slice(0, -1)}` : ctx.name;
      files.push({ name: base + '.png', blob: await pngRGBA(m.lit) });
      if (o.depth) { const d = await encode('height', m, o); if (d) { files.push({ name: base + '_depth.png', blob: d.blob }); } else lost.add('the depth map'); info.push({ picture: base + '.png', depth: d ? base + '_depth.png' : null, depthRange: d ? d.extra.range : null, layer: j.layer ? j.layer.name : null, size: { w: m.w, h: m.h } }); }
    }
    if (o.depth) files.push({ name: ctx.name + '_scene.json', blob: json({ format: 'claycraft-scene/1', name: doc.name, scale: o.scale, rect: rect || { x: 0, y: 0, w: doc.canvas.w, h: doc.canvas.h }, pictures: info, depthEncoding: ENCODING.height.replace('range', 'depthRange'), ...sceneOf(doc) }) });
    ctx.lost = [...lost]; return files;
  },
};

// ---- 2. surface maps ----
const MAP_LABELS = { albedo: 'Colour (albedo)', normal: 'Normal', height: 'Height (16-bit)', relief: 'Relief (normal + height, for the game)', material: 'Material', sdf: 'Edge distance (SDF)', lit: 'Lit picture' };
const maps = {
  id: 'maps', label: 'Surface maps', description: 'The unlit surface as separate PNG maps, with maps.json giving encodings, ranges and lights, so it can be lit again elsewhere.',
  options: [...Object.entries(MAP_LABELS).map(([key, label]) => ({ key, label, type: 'bool', default: key !== 'lit' })), SCALE, REGION, LAYERS, RANGE,
    { key: 'sdfRange', label: 'SDF range (px)', description: 'Distance from the edge at which the 8-bit distance map stops counting.', type: 'number', default: 32, min: 4, max: 64, step: 1 },
    { key: 'textures', label: 'Add the material textures', description: 'Adds the tiling pictures of the materials as they were loaded. The maps already show them.', type: 'bool', default: false }],
  async run(app, o, ctx) {
    const kinds = Object.keys(MAP_LABELS).filter(k => o[k]); if (!kinds.length) throw new Error('Choose at least one map.');
    const { jobs, rect } = await plan(app, o), doc = app.store.doc, files = [], list = [], lost = new Set(), c = rect || { x: 0, y: 0, w: doc.canvas.w, h: doc.canvas.h };
    const all = [...new Set(kinds.flatMap(k => NEEDS[k]))], big = c.w * c.h * o.scale * o.scale > BIG; let size, n = 0;
    for (const j of jobs) {
      const get = names => read(app, { scale: o.scale, rect, layers: j.layers, items: j.items, shadow: false, maps: names });
      let m = null; if (!big) { await ctx.step('reading the surface'); m = await get(all); size = { w: m.w, h: m.h }; }
      for (const k of kinds) {
        await ctx.step(`${MAP_LABELS[k]} (${++n} of ${kinds.length * jobs.length})`);
        if (big) { m = null; m = await get(NEEDS[k]); size = { w: m.w, h: m.h }; }
        const e = await encode(k, m, o); if (!e) { lost.add(k); continue; } if (k === 'relief') seeTop(ctx, e.extra.highest, o.heightRange);
        const name = j.prefix + k + '.png'; files.push({ name, blob: e.blob }); list.push({ file: name, map: k, layer: j.layer ? { id: j.layer.id, name: j.layer.name } : null, ...e.extra, encoding: ENCODING[k] });
      }
    }
    if (!files.length) throw new Error(`The renderer in use cannot provide ${[...lost].join(', ')}.`);
    let names; if (o.textures) { await ctx.step('material textures'); const t = await texturesOf(app); files.push(...t.files); names = t.names; }
    files.push({ name: 'maps.json', blob: json({ format: 'claycraft-maps/1', name: doc.name, canvas: { w: doc.canvas.w, h: doc.canvas.h }, scale: o.scale, rect: c, size, heightRange: o.heightRange, sdfRange: o.sdfRange, files: list, missing: [...lost],
      notes: 'scale = picture pixels per canvas px. rect = the part of the canvas the pictures cover. Distances and heights are always canvas px, whatever the scale. A layer exported on its own is measured as if nothing were below it.', materials: materialsOf(app, names), materialNotes: MATERIAL_NOTES, ...sceneOf(doc) }) });
    ctx.lost = [...lost]; return files;
  },
};

// ---- 3. game bundle ----
const game = {
  id: 'game', label: 'Game bundle (Flushed)', description: 'Everything the game needs to show the clay and bring it to life: relief images, the solid, height and distance grids, and the clay as particles.',
  options: [
    { key: 'cell', label: 'Grid cell (px)', type: 'choice', default: 4, choices: [2, 4, 8].map(value => ({ value, label: String(value) })) },
    { key: 'particles', label: 'Particles', description: 'Grid: one particle per solid cell. Paint: every live blob as it is, and one particle per cell of baked paint.', type: 'choice', default: 'all', choices: [{ value: 'all', label: 'Grid and paint' }, { value: 'paint', label: 'Paint only' }, { value: 'none', label: 'None' }] },
    LAYERS, SCALE, RANGE,
  ],
  async run(app, o, ctx) {
    const doc = app.store.doc, shown = shownLayers(doc), { jobs } = await plan(app, { layers: o.layers }), files = [], lost = new Set(), sets = [], W = doc.canvas.w, H = doc.canvas.h, parts = []; let n = 0;
    const gw = Math.ceil(W / o.cell), gh = Math.ceil(H / o.cell);
    for (const j of jobs) {
      const set = { layer: j.layer ? shown.indexOf(j.layer) : null, files: {} }, put = (key, name, blob) => { files.push({ name: j.prefix + name, blob }); set.files[key] = j.prefix + name; };
      const tell = what => ctx.step(`${what} (${++n} of ${jobs.length * 4})`), get = names => read(app, { scale: o.scale, layers: j.layers, items: j.items, shadow: true, maps: names });
      await tell('reading the surface');
      const m = await get(['albedo', 'normal', 'height', 'sdf']); if (!m.albedo) throw new Error('The renderer gave no colour map.');
      await tell('images');
      put('albedo', 'albedo.png', (await encode('albedo', m, o)).blob);
      const r = await encode('relief', m, o); if (r) { put('relief', 'relief.png', r.blob); seeTop(ctx, r.extra.highest, o.heightRange); } else lost.add('relief.png');
      await tell('grid');
      const g = cellGrid({ cover: m.albedo, height: m.height, sdf: m.sdf }, o.scale, o.cell, W, H);
      put('solid', 'solid.bin', bin(g.solid)); if (g.height) put('height', 'height.bin', bin(g.height)); else lost.add('height.bin'); if (g.sdf) put('sdf', 'sdf.bin', bin(g.sdf)); else lost.add('sdf.bin');
      if (o.particles !== 'none') {
        const mine = j.layer ? shown.map(l => l === j.layer ? l : { ...l, items: [] }) : shown, a = m.albedo;    // keep the layer numbers the same
        const color = (x, y) => { const i = (Math.min(a.height - 1, Math.floor(y * o.scale)) * a.width + Math.min(a.width - 1, Math.floor(x * o.scale))) * 4; return [a.data[i], a.data[i + 1], a.data[i + 2]]; };
        const grid = o.particles === 'all' ? g : null;
        parts.push(buildParticles(doc, mine, app.store.paint, { grid, owners: grid && cellOwners(doc, mine, app.store.paint, it => app.geom.itemPolygons(it), g, o.cell), cell: o.cell, color }));
      }
      m.normal = m.height = m.sdf = null;
      await tell('lit picture');
      const l = await get(['lit']); if (l.lit) put('lit', 'lit.png', await pngRGBA(l.lit)); else lost.add('lit.png');
      sets.push(set);
    }
    // the paint goes last, whatever the number of layers, so `grid` particles are always the first ones
    let particles = { count: 0, stride: 5, fields: PARTICLE_FIELDS };
    if (o.particles !== 'none') {
      const grid = parts.reduce((s, p) => s + p.grid, 0), paint = parts.reduce((s, p) => s + p.paint, 0), baked = parts.reduce((s, p) => s + p.baked, 0), data = new Float32Array((grid + paint) * 5), colors = new Uint8Array((grid + paint) * 4); let a = 0, b = grid;
      for (const p of parts) { data.set(p.data.subarray(0, p.grid * 5), a * 5); colors.set(p.colors.subarray(0, p.grid * 4), a * 4); a += p.grid; data.set(p.data.subarray(p.grid * 5), b * 5); colors.set(p.colors.subarray(p.grid * 4), b * 4); b += p.paint; }
      files.push({ name: 'particles.bin', blob: bin(data) }, { name: 'particle_colors.bin', blob: bin(colors) });
      particles = { file: 'particles.bin', count: grid + paint, stride: 5, fields: PARTICLE_FIELDS, grid, paint, baked, colors: { file: 'particle_colors.bin', stride: 4, fields: ['r', 'g', 'b', 'kind'] } };
    }
    const mat = new Map(doc.materials.map((m, i) => [m.id, i]));
    files.push({ name: 'meta.json', blob: json({
      format: 'claycraft-game/1', name: doc.name, w: W, h: H, scale: o.scale, cell: o.cell, gw, gh, heightRange: o.heightRange, highest: +(ctx.top || 0).toFixed(2),
      lights: lightsOf(doc), ambient: ambientOf(doc), materials: materialsOf(app),
      layers: shown.map((l, index) => ({ index, id: l.id, name: l.name, z: l.z, fuse: l.fuse, follow: l.follow ?? 1, items: itemsOf(l, mat) })),
      sets, particles, missing: [...lost],
      encodings: {
        materials: MATERIAL_NOTES,
        items: 'Bottom first, as drawn. The stroke of a shape is an entry of its own, type tube, with `owner` = the id of the shape; the shape itself tells the same settings in `stroke` (id = that entry). material: index into materials. color: its own colour, or null = its material\'s. follow (only of items that lie on top; a layer has one too): how much of the relief under it shows in it, 1 = all, 0 = none; the maps have it already. width and the numbers of `edge` (a wavy edge: freq waves per 100 px, amp px) are in the item\'s own px: times scale for canvas px.',
        albedo: ENCODING.albedo, relief: ENCODING.relief, lit: ENCODING.lit + ' The ground shadow is kept as black with alpha.',
        solid: 'Uint8 per cell, gw * gh, row 0 at the top: 1 where the clay covers at least half the cell.',
        height: 'Float32 little-endian per cell: mean height of the clay in the cell, canvas px, 0 where there is none.',
        sdf: 'Float32 little-endian per cell: mean distance to the nearest clay edge, canvas px, negative inside, clamped to +-64.',
        particles: 'Float32 little-endian, 5 per particle: x, y, r in canvas px, index into materials, index into layers. First `grid` particles, one per solid cell; then `paint` particles of paint, item by item in layer order: first the item\'s baked paint (older paint that is kept as a picture), one particle per cell step where there is paint, r between half a cell and one cell; then its live blobs exactly as painted. `baked` of the `paint` particles come from baked paint.',
        particle_colors: 'Uint8, 4 per particle in the same order: r, g, b (sRGB), kind (0 = grid, 1 = paint).',
        sets: 'One entry with layer null when merged, else one per layer (an index into layers). Images are w * scale by h * scale pixels.',
      },
    }) });
    ctx.lost = [...lost]; return files;
  },
};

// ---- 4. sprites ----
const sprites = {
  id: 'sprites', label: 'Sprite atlas', description: 'Each chosen thing cut out on its own and packed into one atlas, with frames and anchors in the format the game reads.',
  options: [
    { key: 'what', label: 'Sprites from', type: 'choice', default: 'layer', choices: [{ value: 'selected', label: 'Selected items' }, { value: 'layer', label: 'Every item of the active layer' }, { value: 'layers', label: 'Every layer' }] },
    { key: 'padding', label: 'Padding (atlas px)', type: 'number', default: 4, min: 0, max: 64, step: 1 }, SCALE, RANGE,
    { key: 'shadow', label: 'Keep the ground shadow in the lit atlas', type: 'bool', default: false },
  ],
  async run(app, o, ctx) {
    const doc = app.store.doc, jobs = [], lost = new Set(), names = new Set(), pad = Math.round(o.padding);
    const unique = s => { let n = s, i = 2; while (names.has(n)) n = `${s} ${i++}`; names.add(n); return n; };
    const layers = doc.layers.filter(l => l.visible);
    if (o.what === 'layers') { for (const l of shownLayers(doc)) jobs.push({ name: l.name, id: l.id, layers: [l.id], items: null, parts: l.items.filter(i => i.visible && i.op !== 'subtract'), extra: l.fuse }); }
    else {
      const chosen = new Set((o.what === 'selected' ? selectedItems(app) : app.store.activeLayer().visible ? app.store.activeLayer().items.filter(i => i.visible) : []).map(i => i.id));
      for (const l of layers) l.items.forEach((it, i) => {
        if (!chosen.has(it.id) || it.op === 'subtract') return;
        const cuts = l.items.slice(i + 1).filter(c => c.visible && c.op === 'subtract').map(c => c.id);     // the holes made in it belong to it
        jobs.push({ name: it.name, id: it.id, layers: null, items: [it.id, ...cuts], parts: [it], origin: { x: it.x, y: it.y }, extra: 0 });
      });
    }
    if (!jobs.length) throw new Error(o.what === 'selected' ? 'Select at least one visible item to make sprites from.' : 'There is no visible clay to make sprites from.');
    const made = [];
    for (const [n, j] of jobs.entries()) {
      await ctx.step(`${j.name} (${n + 1} of ${jobs.length})`);
      const boxes = j.parts.map(i => itemBox(app, i)).filter(Boolean); if (!boxes.length) continue;
      const grow = j.extra + (o.shadow ? 64 : 0), x = Math.min(...boxes.map(b => b.x)) - grow, y = Math.min(...boxes.map(b => b.y)) - grow;
      const k = Math.max(1, Math.round(1 / o.scale)), even = v => Math.ceil(v / k) * k, rect = { x, y, w: even(Math.max(...boxes.map(b => b.x + b.w)) + grow - x), h: even(Math.max(...boxes.map(b => b.y + b.h)) + grow - y) };
      const m = await read(app, { scale: o.scale, rect, layers: j.layers, items: j.items, shadow: o.shadow, maps: ['lit', 'albedo', 'normal', 'height'] }); if (!m.albedo) throw new Error('The renderer gave no colour map.');
      let b = alphaBounds(m.albedo); if (!b) continue;
      if (o.shadow && m.lit) { const s = alphaBounds(m.lit, 2); if (s) { const x1 = Math.max(b.x + b.w, s.x + s.w), y1 = Math.max(b.y + b.h, s.y + s.h); b = { x: Math.min(b.x, s.x), y: Math.min(b.y, s.y) }; b.w = x1 - b.x; b.h = y1 - b.y; } }
      const relief = m.normal && m.height ? await encodeRelief(m.normal, m.height, m.albedo, o.heightRange) : null; if (relief) seeTop(ctx, relief.top, o.heightRange); else lost.add('atlas_relief.png'); if (!m.lit) lost.add('atlas_lit.png');
      const at = j.origin || { x: rect.x + (b.x + b.w / 2) / o.scale, y: rect.y + (b.y + b.h / 2) / o.scale }, w = b.w + 2 * pad, h = b.h + 2 * pad;
      const cut = img => img && windowOf(img.data, m.w, m.h, 4, b.x - pad, b.y - pad, w, h);
      made.push({ name: unique(j.name), id: j.id, w, h, at, ax: (at.x - rect.x) * o.scale - b.x + pad, ay: (at.y - rect.y) * o.scale - b.y + pad, albedo: cut(m.albedo), relief: cut(relief), lit: cut(m.lit) });
    }
    if (!made.length) throw new Error('There is no visible clay to make sprites from.');
    await ctx.step('packing the atlas');
    const p = packRects(made, { gutter: pad ? 0 : 1 }), files = [], frames = {}, places = {}; checkSize(p.w, p.h);
    const round = v => +v.toFixed(3);
    made.forEach((s, i) => { frames[s.name] = { x: p.pos[i].x, y: p.pos[i].y, w: s.w, h: s.h, ax: round(s.ax), ay: round(s.ay) }; places[s.name] = { id: s.id, x: round(s.at.x), y: round(s.at.y) }; });
    for (const kind of ['albedo', 'relief', 'lit']) {
      if (lost.has(`atlas_${kind}.png`)) continue;
      const data = new Uint8ClampedArray(p.w * p.h * 4); if (kind === 'relief') new Uint32Array(data.buffer).fill(0x00ff8080);    // flat, no height
      made.forEach((s, i) => { for (let y = 0; y < s.h; y++) data.set(s[kind].subarray(y * s.w * 4, (y + 1) * s.w * 4), ((p.pos[i].y + y) * p.w + p.pos[i].x) * 4); });
      if (kind === 'relief') for (let i = 0; i < data.length; i += 4) if (!data[i] && !data[i + 1] && !data[i + 2]) { data[i] = data[i + 1] = 128; data[i + 2] = 255; }     // padding cut from outside the read area
      const img = { width: p.w, height: p.h, data }; files.push({ name: `atlas_${kind}.png`, blob: await pngRGBA(kind === 'albedo' ? await bleed(img) : img) }); await ctx.step('writing the atlas');
    }
    files.push({ name: 'atlas.json', blob: json({ format: 'claycraft-atlas/1', name: doc.name, w: p.w, h: p.h, scale: o.scale, heightRange: o.heightRange, highest: +(ctx.top || 0).toFixed(2), padding: pad, frames, places, missing: [...lost],
      encodings: { albedo: ENCODING.albedo, relief: ENCODING.relief, lit: ENCODING.lit },
      notes: 'frames: atlas px; (ax, ay) is the anchor inside the frame: the origin of an item, or the middle of a layer. It can lie outside the frame. places: where that anchor sits on the canvas, in canvas px. scale = atlas px per canvas px.' }) });
    ctx.lost = [...lost]; return files;
  },
};

// ---- 5. project ----
const project = { id: 'project', label: 'Project file (.claycraft)', description: 'The complete editable project in one file: shapes, paint, materials, lights and pictures.', options: [],
  async run(app, o, ctx) { return [{ name: ctx.name + '.claycraft', blob: await toProjectBlob(app.store) }]; } };

// ---- 6. mesh ----
const mesh = {
  id: 'mesh', label: '3D relief mesh (OBJ)', description: 'A simple 3D model pushed up from the height map: a relief front, a flat back and straight sides. It is not a sculpted model and has no undercuts.',
  options: [{ key: 'step', label: 'Grid step (px)', type: 'choice', default: 4, choices: [1, 2, 4, 8].map(value => ({ value, label: String(value) })) }, { key: 'base', label: 'Base thickness (px)', type: 'number', default: 2, min: 0.5, max: 200, step: 0.5 }, { ...REGION, default: 'trimmed' }],
  async run(app, o, ctx) {
    await ctx.step('reading the surface');
    const { jobs: [j], rect } = await plan(app, { region: o.region }), m = await read(app, { rect, items: j.items, shadow: false, maps: ['albedo', 'height'] });
    if (!m.albedo || !m.height) throw new Error('A mesh needs the height map, which the renderer in use cannot provide.');
    await ctx.step('building the mesh');
    const g = reliefMesh({ cover: m.albedo, height: m.height }, o.step, o.base), tex = 'albedo.png';
    return [{ name: ctx.name + '.obj', blob: await toOBJ(g, ctx.name, ctx.name + '.mtl') }, { name: ctx.name + '.mtl', blob: new Blob([toMTL(tex)], { type: 'text/plain' }) }, { name: tex, blob: await pngRGBA(await bleed(m.albedo, o.step + 1)) }];
  },
};

export const FORMATS = [image, maps, game, sprites, project, mesh];

/** Fill in defaults and check what was given. Values may be strings (from a form). */
export function resolveOptions(format, given = {}) {
  const out = {};
  for (const o of format.options) {
    const v = given[o.key]; if (v === undefined || v === null || v === '') { out[o.key] = o.default; continue; }
    if (o.type === 'bool') out[o.key] = v === true || v === 'true' || v === 1;
    else if (o.type === 'scale') { const n = Number(v); if (!(n > 0)) throw new Error(`"${o.label}" needs a number above 0.`); out[o.key] = Math.min(o.max, Math.max(o.min, n)); }
    else if (o.type === 'number') { const n = Number(v); if (!isFinite(n)) throw new Error(`"${o.label}" needs a number.`); out[o.key] = Math.min(o.max ?? Infinity, Math.max(o.min ?? -Infinity, n)); }
    else { const c = o.choices.find(c => String(c.value) === String(v)); if (!c) throw new Error(`"${v}" is not a choice for "${o.label}".`); out[o.key] = c.value; }
  }
  return out;
}
