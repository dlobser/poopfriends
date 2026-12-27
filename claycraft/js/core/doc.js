// The clayCraft document: plain JSON, everything editable. See CONTRACT.md for the meaning of every field.
// Units: canvas pixels, y down. Heights are pixels toward the viewer. Angles in degrees. Colours '#rrggbb'.

export const FORMAT = 'claycraft/1';

let seq = 0;
export const uid = (p = 'i') => p + (Date.now().toString(36).slice(-4)) + (seq++).toString(36) + Math.floor(Math.random() * 1296).toString(36);

const num = (v, d, lo = -Infinity, hi = Infinity) => (typeof v === 'number' && isFinite(v)) ? Math.min(hi, Math.max(lo, v)) : d;
const str = (v, d) => typeof v === 'string' && v ? v : d;
const bool = (v, d) => typeof v === 'boolean' ? v : d;
const hex = (v, d) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d;
const pick = (v, list, d) => list.includes(v) ? v : d;

/** What a material kind starts from. Every number is 0..1 and editable afterwards. */
export const MATERIAL_PRESETS = {
  clay:    { rough: 0.72, spec: 0.28, coat: 0.00, sss: 0.35, lumps: 0.50, prints: 0.50, grain: 0.20, mottle: 0.25, clear: 0, density: 0.5, ior: 1 },
  matte:   { rough: 1.00, spec: 0.05, coat: 0.00, sss: 0.05, lumps: 0.15, prints: 0.00, grain: 0.40, mottle: 0.10, clear: 0, density: 0.5, ior: 1 },
  plastic: { rough: 0.35, spec: 0.60, coat: 0.30, sss: 0.15, lumps: 0.00, prints: 0.00, grain: 0.00, mottle: 0.00, clear: 0, density: 0.5, ior: 1 },
  shiny:   { rough: 0.08, spec: 1.00, coat: 1.00, sss: 0.00, lumps: 0.08, prints: 0.00, grain: 0.00, mottle: 0.05, clear: 0, density: 0.5, ior: 1 },
  wet:     { rough: 0.15, spec: 0.85, coat: 0.80, sss: 0.20, lumps: 0.30, prints: 0.10, grain: 0.05, mottle: 0.20, clear: 0, density: 0.5, ior: 1 },
  glass:   { rough: 0.05, spec: 1.00, coat: 1.00, sss: 0.00, lumps: 0.05, prints: 0.00, grain: 0.00, mottle: 0.00, clear: 0.97, density: 0.2, ior: 1.45 },   // clearer and thinner than it sounds: at 0.85 / 0.4 a tall dome is mostly milky body colour
};
export const MATERIAL_KINDS = Object.keys(MATERIAL_PRESETS);
export const ITEM_TYPES = ['outline', 'tube', 'paint'];
export const ITEM_OPS = ['over', 'add', 'subtract'];
export const TOOLS = ['select', 'node', 'outline', 'line', 'paint', 'light', 'pan'];
export const VIEW_MODES = ['lit', 'albedo', 'normal', 'height', 'material', 'sdf'];

export function newMaterial(name = 'Clay', color = '#7a3f8c', kind = 'clay') {
  return normalizeMaterial({ id: uid('m'), name, kind, color, ...MATERIAL_PRESETS[kind] });
}
function normalizeMaterial(m) {
  m = m && typeof m === 'object' ? m : {};
  const kind = pick(m.kind, MATERIAL_KINDS, 'clay'), p = MATERIAL_PRESETS[kind];
  const o = { id: str(m.id, uid('m')), name: str(m.name, 'Material'), kind, color: hex(m.color, '#b08050'), color2: m.color2 == null ? null : hex(m.color2, null) };
  for (const k of ['rough', 'spec', 'coat', 'sss', 'lumps', 'prints', 'grain', 'mottle']) o[k] = num(m[k], p[k], 0, 1);
  o.clear = num(m.clear, p.clear, 0, 1);       // see-through: 0 = solid (as before), 1 = clear where it is thin enough
  o.density = num(m.density, p.density, 0, 1); // how quickly thickness closes it up: 0 = equally clear at any thickness, 1 = only the thinnest parts are clear
  o.ior = num(m.ior, p.ior, 1, 2.5);           // refraction of what is seen through it: 1 = none
  o.detailScale = num(m.detailScale, 1, 0.2, 5);
  o.texture = normalizeTexture(m.texture);
  return o;
}
// A tiling picture laid over a material (CONTRACT.md, "Round 4", Textures). color, normal, height: ids in store.assets, or null.
//   size   canvas px one tile covers (the picture repeats in both directions from the canvas origin)
//   rot    degrees the tiling is turned, clockwise
//   amount 0..1 how much the colour picture replaces the material's own colour
//   tint   true = the colour picture is multiplied by the material's (or the item's) colour instead of replacing it
//   bump   0..4 strength of the normal (or height) picture
//   flip   true = the normal picture has green pointing down (DirectX); false = green up (OpenGL), the usual export
export const DEFAULT_TEXTURE = { color: null, normal: null, height: null, size: 256, rot: 0, amount: 1, tint: false, bump: 1, flip: false };
function normalizeTexture(t) {
  if (!t || typeof t !== 'object') return null;
  const o = { color: str(t.color, null), normal: str(t.normal, null), height: str(t.height, null), size: num(t.size, 256, 4, 8192), rot: num(t.rot, 0, -360, 360),
    amount: num(t.amount, 1, 0, 1), tint: bool(t.tint, false), bump: num(t.bump, 1, 0, 4), flip: bool(t.flip, false) };
  return o.color || o.normal || o.height ? o : null;   // no picture at all = no texture
}

export function newLight(name = 'Light', over = {}) {
  return normalizeLight({ id: uid('L'), name, ...over });
}
function normalizeLight(l) {
  l = l && typeof l === 'object' ? l : {};
  return {
    id: str(l.id, uid('L')), name: str(l.name, 'Light'), on: bool(l.on, true),
    type: pick(l.type, ['point', 'sun', 'spot'], 'point'),
    // sun: the direction is from (x, y, z) toward the canvas centre at z = 0. z below 0: the light is behind the clay (a backlight)
    x: num(l.x, 320), y: num(l.y, 160), z: (z => Math.abs(z) < 1 ? (z < 0 ? -1 : 1) : z)(num(l.z, 320, -5000, 5000)),
    color: hex(l.color, '#fff1dc'), power: num(l.power, 1, 0, 8),
    size: num(l.size, 40, 0, 600),                                    // how soft its shadows are (and, while highlight is null, how broad its highlights)
    highlight: l.highlight == null ? null : num(l.highlight, 0.3, 0, 1),   // the size of the highlights it makes, apart from the shadows: 0 = a pin point, 1 = a broad sheen; null = follows size, as before
    range: l.range == null ? null : num(l.range, 600, 10, 20000),     // point and spot: where its light has faded to nothing (px from the light); null = the natural falloff only
    tx: num(l.tx, num(l.x, 320)), ty: num(l.ty, num(l.y, 160)),       // spot: the point on the canvas it aims at
    cone: num(l.cone, 50, 1, 170), blend: num(l.blend, 0.3, 0, 1),    // spot: full angle of the cone in degrees, and how much of it is the soft edge
    shadows: bool(l.shadows, true),
  };
}

export function newNode(x, y, o = {}) { return { x, y, ix: o.ix || 0, iy: o.iy || 0, ox: o.ox || 0, oy: o.oy || 0, c: o.c ? 1 : 0, w: o.w == null ? 1 : o.w }; }
function normalizePath(p, closedDefault) {
  p = p && typeof p === 'object' ? p : {};
  const nodes = Array.isArray(p.nodes) ? p.nodes.filter(n => n && isFinite(n.x) && isFinite(n.y)).map(n => ({ x: +n.x, y: +n.y, ix: num(n.ix, 0), iy: num(n.iy, 0), ox: num(n.ox, 0), oy: num(n.oy, 0), c: n.c ? 1 : 0, w: num(n.w, 1, 0.02, 20) })) : [];
  return { closed: bool(p.closed, closedDefault), nodes };
}

export const DEFAULT_SURFACE = { height: 22, bevel: null, round: 1, fuse: 6, soft: 0, follow: 1 };
// The edge of a shape or a line, made wavy (CONTRACT.md, "Round 4", Edges). The path itself stays clean: only what it covers changes.
//   kind   'none' | 'sine' | 'noise'
//   freq   waves per 100 px along the edge (item-local px)
//   amp    px the edge moves in and out at most
//   mirror lines only. sine: false = both sides move the same way, so the line snakes; true = they move apart and together, so it
//          swells and thins. noise: false = each side has its own noise; true = both sides the same, so it swells and thins.
//   seed   another number, another noise
export const EDGE_KINDS = ['none', 'sine', 'noise'];
export const DEFAULT_EDGE = { kind: 'none', freq: 2, amp: 4, mirror: false, seed: 0 };
function normalizeEdge(e) {
  e = e && typeof e === 'object' ? e : {};
  return { kind: pick(e.kind, EDGE_KINDS, 'none'), freq: num(e.freq, DEFAULT_EDGE.freq, 0.02, 50), amp: num(e.amp, DEFAULT_EDGE.amp, 0, 200), mirror: bool(e.mirror, false), seed: Math.round(num(e.seed, 0, 0, 9999)) };
}
// A stroke along the outline of a shape (CONTRACT.md, "Round 4", Strokes): a line of clay that follows the shape's own paths, so it
// can never come apart from it. It belongs to the item (item.stroke, null = none) and is drawn as a tube right above or below it.
//   width    px, as a line's width
//   material material id; '' = the shape's own material
//   color    its own colour, or null = its material's colour
//   height   peak height of the stroke
//   below    true = it lies under the shape (only what sticks out shows)
export const DEFAULT_STROKE = { width: 10, material: '', color: null, height: 14, below: false };
function normalizeStroke(t) {
  if (!t || typeof t !== 'object') return null;
  return { width: num(t.width, DEFAULT_STROKE.width, 0.5, 600), material: typeof t.material === 'string' ? t.material : '', color: t.color == null ? null : hex(t.color, null), height: num(t.height, DEFAULT_STROKE.height, 0, 400), below: bool(t.below, false) };
}
export const DEFAULT_DRIP = { on: true, time: 3, length: 1, speed: 1, angle: 90, runny: 0.6, trail: 0.6, fingers: 0.5 };
export const BRUSH_MODES = ['paint', 'splatter', 'erase', 'smear'];
// vary: how the colour of each blob wanders around brush.color, following smooth noise over the canvas.
//   hue 0..1 (1 = up to half the colour wheel either way), sat and val 0..1 (1 = all the way to grey or full, black or white),
//   freq 0..1 (0 = broad patches hundreds of pixels wide, 1 = every blob its own colour).
// pressure: how much a pen's pressure takes away. size 0.7 = the lightest touch paints at 30% of the size; 0 = pressure is ignored.
export const DEFAULT_VARY = { hue: 0, sat: 0, val: 0, freq: 0.5 };
export const DEFAULT_PRESSURE = { size: 0.7, flow: 0.6 };
// varyStart: what each new stroke picks once, at random, when it begins, and keeps to its end. hue, sat, val as in vary (the whole stroke's
//   colour is moved by up to that much); size 0..1 (1 = a stroke may be anything from half to one and a half times the brush size).
export const DEFAULT_VARY_START = { hue: 0, sat: 0, val: 0, size: 0 };
// How the brush lays paint, one set for painting and one for splatter. Every number is 0..1. The defaults are how the brush always behaved.
// lay (mode 'paint'):
//   rate   how many blobs per distance (0.5 = as before, 0 = about a quarter as many, 1 = about four times as many)
//   spread how far blobs land from the line (this was brush.scatter)
//   grain  how uneven the blob sizes are (this was brush.grain)
//   stray  how often a blob strays far from the line (0.5 = as before, 0 = never)
//   jitter how uneven the spacing along the stroke is (0 = evenly spaced, as before)
// splat (mode 'splatter'):
//   rate   how many droplets per distance (0.5 = as before)
//   reach  how far they fly (this was brush.scatter)
//   grain  how uneven the droplet sizes are (this was brush.grain)
//   size   how big the droplets are for the brush size (0.5 = as before)
//   tails  how often a droplet drags smaller ones behind it (0.5 = as before, 0 = never)
//   carry  how much the speed of the hand throws them on (0.5 = as before, 0 = not at all)
//   jitter how uneven the spacing along the stroke is (0 = evenly spaced, as before)
export const DEFAULT_LAY = { rate: 0.5, spread: 0.3, grain: 0.5, stray: 0.5, jitter: 0 };
export const DEFAULT_SPLAT = { rate: 0.5, reach: 0.3, grain: 0.5, size: 0.5, tails: 0.5, carry: 0.5, jitter: 0 };
export const DEFAULT_BRUSH = { mode: 'paint', size: 28, flow: 0.6, color: '#5d3a1f', lay: { ...DEFAULT_LAY }, splat: { ...DEFAULT_SPLAT }, drip: { ...DEFAULT_DRIP }, vary: { ...DEFAULT_VARY }, varyStart: { ...DEFAULT_VARY_START }, pressure: { ...DEFAULT_PRESSURE } };
/** A brush with every field present and in range, from anything. Old saved settings lack vary, pressure, lay and splat: their one
 *  scatter and one grain become the spread / reach and the grain of both sets. */
export function normalizeBrush(b) {
  b = b && typeof b === 'object' ? b : {}; const v = b.vary || {}, vs = b.varyStart || {}, p = b.pressure || {}, d = b.drip || {}, l = b.lay || {}, sp = b.splat || {};
  const set = (o, def, old) => { const r = {}; for (const k in def) r[k] = num(o[k], old[k] ?? def[k], 0, 1); return r; };
  const sc = num(b.scatter, undefined, 0, 1), gr = num(b.grain, undefined, 0, 1);
  return { mode: pick(b.mode, BRUSH_MODES, 'paint'), size: num(b.size, 28, 0.5, 400), flow: num(b.flow, 0.6, 0, 1), color: hex(b.color, '#5d3a1f'),
    lay: set(l, DEFAULT_LAY, { spread: sc, grain: gr }), splat: set(sp, DEFAULT_SPLAT, { reach: sc, grain: gr }),
    drip: { ...DEFAULT_DRIP, ...d }, vary: { hue: num(v.hue, 0, 0, 1), sat: num(v.sat, 0, 0, 1), val: num(v.val, 0, 0, 1), freq: num(v.freq, 0.5, 0, 1) },
    varyStart: { hue: num(vs.hue, 0, 0, 1), sat: num(vs.sat, 0, 0, 1), val: num(vs.val, 0, 0, 1), size: num(vs.size, 0, 0, 1) }, pressure: { size: num(p.size, 0.7, 0, 1), flow: num(p.flow, 0.6, 0, 1) } };
}
export const PAINT_LIMIT = { def: 30000, min: 2000, max: 400000 };   // doc.paint.limit
export const PALETTE_MAX = 256;                                      // doc.palette

/** type: 'outline' | 'tube' | 'paint' */
export function newItem(type, over = {}) {
  return normalizeItem({ id: uid('s'), type, ...over });
}
function normalizeItem(it) {
  it = it && typeof it === 'object' ? it : {};
  const type = pick(it.type, ITEM_TYPES, 'outline'), s = it.surface && typeof it.surface === 'object' ? it.surface : {};
  const o = {
    id: str(it.id, uid('s')), type, name: str(it.name, type === 'outline' ? 'Shape' : type === 'tube' ? 'Line' : 'Paint'),
    visible: bool(it.visible, true), locked: bool(it.locked, false),
    material: str(it.material, ''), color: it.color == null ? null : hex(it.color, null),
    op: pick(it.op, ITEM_OPS, 'over'),   // over = rests on what is below it in the layer; add = merges with it into one lump; subtract = cuts into it
    x: num(it.x, 0), y: num(it.y, 0), rot: num(it.rot, 0), scale: num(it.scale, 1, 0.01, 100),
    surface: {
      height: num(s.height, DEFAULT_SURFACE.height, 0, 400),         // peak height
      bevel: s.bevel == null ? null : num(s.bevel, 12, 0, 400),      // width of the rising edge; null = automatic (a full pillow)
      round: num(s.round, 1, 0, 1),                                  // edge profile: 0 = straight chamfer, 1 = quarter circle
      fuse: num(s.fuse, DEFAULT_SURFACE.fuse, 0, 120),               // how widely it melts into neighbours in the same layer
      follow: num(s.follow, DEFAULT_SURFACE.follow, 0, 1),             // op 'over' only: 1 = every bump of the clay below shows in it (the default); 0 = it lies on a levelled bed, nothing prints through
      soft: num(s.soft, 0, 0, 60),                                   // blur of the outline itself
    },
  };
  if (type === 'paint') {
    const d = it.drip && typeof it.drip === 'object' ? it.drip : {};  // the particles live in store.paint, keyed by item id
    o.drip = {
      on: bool(d.on, DEFAULT_DRIP.on),
      time: num(d.time, DEFAULT_DRIP.time, 0, 120),       // seconds a fresh blob keeps running before it sets
      length: num(d.length, DEFAULT_DRIP.length, 0, 10),  // how far a drip gets before it is used up (multiplier; 0 = stops at once)
      speed: num(d.speed, DEFAULT_DRIP.speed, 0, 10),     // multiplier on how fast it runs
      angle: num(d.angle, DEFAULT_DRIP.angle, -360, 360), // direction it runs, degrees clockwise from +x on the canvas (90 = down)
      runny: num(d.runny, DEFAULT_DRIP.runny, 0, 1),      // 0 = only thick pools let go, 1 = everything runs
      trail: num(d.trail, DEFAULT_DRIP.trail, 0, 1),      // how much paint a drip leaves behind it
      fingers: num(d.fingers, DEFAULT_DRIP.fingers, 0, 1),// how strongly drips gather into separate runs
    };
  } else {
    o.paths = (Array.isArray(it.paths) ? it.paths : []).map(p => normalizePath(p, type === 'outline')).filter(p => p.nodes.length >= 2);
    o.edge = normalizeEdge(it.edge);
    if (type === 'tube') { o.width = num(it.width, 26, 0.5, 600); o.caps = pick(it.caps, ['round', 'flat', 'taper'], 'round'); }
    else o.stroke = normalizeStroke(it.stroke);
  }
  return o;
}

// ---- strokes as the renderer and the exports see them ----
export const STROKE_ID = '~stroke';
/** The id of the item a stroke belongs to ('s12~stroke' -> 's12'), or the id itself. */
export const ownerId = id => typeof id === 'string' && id.endsWith(STROKE_ID) ? id.slice(0, -STROKE_ID.length) : id;
const strokes = new WeakMap(), closedOf = new WeakMap();
/** The stroke of an outline item as a tube item of its own (id: the item's id + '~stroke', owner: the item's id), or null when it
 *  has none. Not part of the document: made from the item, and the same object as long as the item is the same object. It shares
 *  the item's place, turn, scale and paths, so the geometry functions take it like any tube. */
export function strokeItem(item) {
  if (!item || item.type !== 'outline' || !item.stroke || item.op === 'subtract') return null;
  let t = strokes.get(item); if (t) return t;
  const st = item.stroke, paths = item.paths.map(p => { if (p.closed) return p; let c = closedOf.get(p); if (!c) closedOf.set(p, c = { closed: true, nodes: p.nodes }); return c; });
  t = { id: item.id + STROKE_ID, owner: item.id, type: 'tube', name: item.name + ' stroke', visible: item.visible, locked: item.locked, material: st.material || item.material, color: st.color, op: 'over',
    x: item.x, y: item.y, rot: item.rot, scale: item.scale, surface: { ...item.surface, height: st.height, bevel: null, round: 1 }, paths, edge: item.edge, follow: true, width: st.width, caps: 'round' };   // follow: its wavy edge is the shape's (geom/edge.js)
  strokes.set(item, t); return t;
}
const drawn = new WeakMap();
/** A layer's items as they are drawn, bottom first: its own items, and each stroke as a tube item right above its shape (or right
 *  below it). The same array as long as the layer's items are the same. Renderers and exports walk this, not layer.items. */
export function drawnItems(layer) {
  let a = drawn.get(layer.items); if (a) return a;
  a = []; for (const it of layer.items) { const t = strokeItem(it); if (t && it.stroke.below) a.push(t); a.push(it); if (t && !it.stroke.below) a.push(t); }
  drawn.set(layer.items, a); return a;
}
/** Does the item use this material, as its own or as its stroke's? */
export const usesMaterial = (item, id) => item.material === id || (!!item.stroke && item.stroke.material === id);
/** Ids of the pictures (store.assets) a document needs: background, reference, material textures. */
export function usedAssets(doc) {
  const s = new Set([doc.canvas.bg.image, doc.reference.image]);
  for (const m of doc.materials) if (m.texture) { s.add(m.texture.color); s.add(m.texture.normal); s.add(m.texture.height); }
  s.delete(null); s.delete(undefined); return s;
}

export function newLayer(name = 'Layer', over = {}) { return normalizeLayer({ id: uid('y'), name, ...over }); }
function normalizeLayer(l) {
  l = l && typeof l === 'object' ? l : {};
  return {
    id: str(l.id, uid('y')), name: str(l.name, 'Layer'), visible: bool(l.visible, true), locked: bool(l.locked, false),
    z: num(l.z, 0, 0, 400),                // lift: extra thickness under everything in this layer (a straight wall at its edges)
    fuse: num(l.fuse, 0, 0, 120),          // 0 = sits on the layers below with a crisp edge; more = a fillet this wide where it meets them
    follow: num(l.follow, 1, 0, 1),        // as surface.follow, for the whole layer on the layers below
    items: (Array.isArray(l.items) ? l.items : []).map(normalizeItem),   // index 0 = bottom
  };
}

export function newDoc() {
  const mats = [newMaterial('Plum clay', '#5c2666', 'clay'), newMaterial('Bone clay', '#e6dcc8', 'clay'), newMaterial('Teal clay', '#1f9d9c', 'clay'),
    newMaterial('Chocolate', '#5e361d', 'clay'), newMaterial('Hot pink plastic', '#ee4290', 'plastic'), newMaterial('Glazed white', '#f3efe6', 'shiny'), newMaterial('Putty matte', '#c7bea9', 'matte')];
  return normalizeDoc({
    format: FORMAT, name: 'Untitled',
    canvas: { w: 1280, h: 720, bg: { mode: 'color', color: '#cfc8b8' } },
    materials: mats,
    lights: [newLight('Key', { x: 300, y: 120, z: 420, power: 1.1 }), newLight('Fill', { type: 'sun', x: 1100, y: 500, z: 500, color: '#cfe0ff', power: 0.25, shadows: false })],
    layers: [newLayer('Layer 1')],
  });
}

/** Returns a clean, complete document from anything. Unknown top-level fields are kept. */
export function normalizeDoc(d) {
  d = d && typeof d === 'object' ? d : {};
  const c = d.canvas || {}, bg = c.bg || {}, r = d.render || {}, amb = r.ambient || {}, ref = d.reference || {};
  const out = {
    ...d, format: FORMAT, name: str(d.name, 'Untitled'),
    canvas: { w: Math.round(num(c.w, 1280, 16, 4096)), h: Math.round(num(c.h, 720, 16, 4096)), bg: {
      mode: pick(bg.mode, ['transparent', 'color', 'image'], 'color'), color: hex(bg.color, '#cfc8b8'),
      image: typeof bg.image === 'string' ? bg.image : null,   // id in store.assets (mode 'image'; drawn to cover the canvas)
      lit: bool(bg.lit, true),                                 // the lights and the clay's shadows fall on the background
    } },
    // a picture to trace over: shown in the viewport only, never exported
    reference: { image: typeof ref.image === 'string' ? ref.image : null, show: bool(ref.show, true), opacity: num(ref.opacity, 0.5, 0, 1), x: num(ref.x, 0), y: num(ref.y, 0), scale: num(ref.scale, 1, 0.01, 100), above: bool(ref.above, true) },
    render: {
      exposure: num(r.exposure, 1, 0.05, 8), ambient: { color: hex(amb.color, '#ffffff'), power: num(amb.power, 0.28, 0, 4) },
      ao: num(r.ao, 0.6, 0, 1), shadow: num(r.shadow, 0.8, 0, 1), bounce: num(r.bounce, 0.3, 0, 1),
      groundShadow: num(r.groundShadow, 0.6, 0, 1),     // the shadow the clay drops on the background (kept, with alpha, when exporting on transparency)
      depth: num(r.depth, 1, 0.1, 4),                   // multiplies every height for the lighting only
      grain: num(r.grain, 0, 0, 1),
    },
    // limit: the most live blobs one paint item keeps. Past it the oldest set blobs are baked (see CONTRACT.md, "Baked paint").
    paint: { limit: Math.round(num(d.paint && d.paint.limit, PAINT_LIMIT.def, PAINT_LIMIT.min, PAINT_LIMIT.max)) },
    palette: (Array.isArray(d.palette) ? d.palette : []).map(c => hex(c, null)).filter(Boolean).slice(0, PALETTE_MAX),   // colours kept with the picture, for the colour picker
    materials: (Array.isArray(d.materials) ? d.materials : []).map(normalizeMaterial),
    lights: (Array.isArray(d.lights) ? d.lights : []).map(normalizeLight),
    layers: (Array.isArray(d.layers) ? d.layers : []).map(normalizeLayer),   // index 0 = bottom
  };
  if (!out.materials.length) out.materials.push(newMaterial());
  if (!out.layers.length) out.layers.push(newLayer('Layer 1'));
  const ids = new Set(out.materials.map(m => m.id));
  for (const l of out.layers) for (const it of l.items) { if (!ids.has(it.material)) it.material = out.materials[0].id; if (it.stroke && it.stroke.material && !ids.has(it.stroke.material)) it.stroke.material = ''; }
  return out;
}

// ---- a sun as two angles ----
/** dir: the way the light travels across the canvas, degrees clockwise from +x (90 = it shines downward on screen, so it comes
 *  from the top). elev: how high it stands, degrees above the canvas plane (90 = straight down onto the canvas, 5 = grazing).
 *  dist: how far its handle is from the canvas centre, in canvas px, measured in 3D. Works for any light. */
export function sunAngles(light, canvas) {
  const dx = canvas.w / 2 - light.x, dy = canvas.h / 2 - light.y, flat = Math.hypot(dx, dy);
  return { dir: flat < 1e-6 ? 0 : ((Math.atan2(dy, dx) * 180 / Math.PI) % 360 + 360) % 360, elev: Math.atan2(light.z, flat) * 180 / Math.PI, dist: Math.hypot(flat, light.z) };
}
/** The x, y, z that give those angles. dist defaults to the light's present distance. Returns { x, y, z }. */
export function sunPlace(light, canvas, dir, elev, dist) {
  if (!(dist > 0)) dist = sunAngles(light, canvas).dist || 600;
  const sg = elev < 0 ? -1 : 1, e = Math.min(89.5, Math.max(1, Math.abs(elev))) * Math.PI / 180, a = dir * Math.PI / 180, flat = Math.cos(e) * dist;     // below 0: behind the clay
  return { x: canvas.w / 2 - Math.cos(a) * flat, y: canvas.h / 2 - Math.sin(a) * flat, z: sg * Math.max(1, Math.sin(e) * dist) };
}

// ---- lookups (pure) ----
export function findItem(doc, id) { for (const layer of doc.layers) { const index = layer.items.findIndex(i => i.id === id); if (index >= 0) return { item: layer.items[index], layer, index }; } return null; }
export const findLayer = (doc, id) => doc.layers.find(l => l.id === id) || null;
export const findMaterial = (doc, id) => doc.materials.find(m => m.id === id) || doc.materials[0];
export const itemColor = (doc, item) => item.color || findMaterial(doc, item.material).color;

/** item-local point -> canvas point, and back. Local space is what the path nodes and paint particles are stored in. */
export function toCanvas(item, x, y) { const a = item.rot * Math.PI / 180, c = Math.cos(a) * item.scale, s = Math.sin(a) * item.scale; return [item.x + x * c - y * s, item.y + x * s + y * c]; }
export function toLocal(item, x, y) { const a = -item.rot * Math.PI / 180, c = Math.cos(a) / item.scale, s = Math.sin(a) / item.scale; x -= item.x; y -= item.y; return [x * c - y * s, x * s + y * c]; }
