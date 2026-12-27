// The sheet as clayCraft documents: characterDoc(entry) -> { doc, info }, lineupDoc(cast) -> { doc, info }. Pure; make.mjs writes the files.
import { newDoc, newItem, newLayer, newMaterial, newLight, newNode, normalizeDoc } from '../../claycraft/js/core/doc.js';
import { ellipsePath, rectPath, autoHandles } from '../../claycraft/js/geom/path.js';
import { toItems, boundsOf } from './translate.mjs';
import { animal, hero, monkey, creature, dims, LOOK, ANIMALS } from './figures.mjs';
import { hexOf } from './lumps.mjs';

const lin2hex = (c) => hexOf(c.map((v) => 255 * Math.pow(v, 1 / 2.2)));
export const GAME = Object.fromEntries(Object.keys(LOOK).map((id) => [id, Object.fromEntries(['suit', 'trim', 'skin', 'bum', 'hand', 'foot', 'toe', 'horn'].map((k) => [k, lin2hex(LOOK[id][k])]))]));

/* ------------------------------------------------------------------ colours: the same part is the same material in every pose */
const NAMES = { suit: 'suit', trim: 'trim', skin: 'face and belly', bum: 'bum', hand: 'hands', foot: 'feet', toe: 'toenails', horn: 'horn' };
const CALL = { rabbit: { trim: 'white (inner ears, tail)' }, wombat: { trim: 'inner ears', hand: 'hands, feet, hood snout' }, cow: { trim: 'patches and hooves', horn: 'horns' }, bird: { trim: 'mint feathers', horn: 'beak', foot: 'legs' }, hippo: { trim: 'inner ears, tail, toenails' }, penguin: { trim: 'white front', horn: 'beak, brows', foot: 'legs' }, goose: { trim: 'collar', horn: 'beak', foot: 'legs and beak' }, elephant: { trim: 'inner ears', toe: 'toenails', horn: 'tusks' },
  kengo: { horn: 'antlers', toe: 'toes' }, monkey: { suit: 'fur', dark: 'dark hair', skin: 'putty skin', finger: 'light putty skin', mange: 'mange and inner ears', bum: 'bum', plaster: 'sticking plaster', fez: 'fez', gold: 'fez tassel', nose: 'nose' } };
const SMALL = { body: 'body', beak: 'beak and feet', limb: 'legs and brows', scourer: 'scourer and legs', foam: 'foam', hole: 'holes' };
const FIXED = { eye: ['eyes', 'shiny'], line: ['ink lines', 'clay'], glint: ['white (glints, teeth)', 'plastic'], maw: ['mouth inside', 'wet'], tongue: ['tongue', 'wet'], blush: ['blush', 'clay'], crease: ['bum crease', 'clay'], navel: ['navel', 'clay'], sweat: ['sweat', 'wet'], steam: ['steam', 'matte'], collar: ['collar', 'clay'], collar2: ['lower collar', 'clay'], fringe: ['fringe', 'clay'], poo: ['poo', 'wet'] };
const KIND = ['clay', 'shiny', 'plastic', 'matte'], KINDF = ['clay', 'shiny', 'plastic', 'plastic'];
function paints(id, flushed) {
  const by = new Map(), list = []; let n = 0;
  const make = (key, name, color, kind) => { let m = by.get(key); if (!m) { m = newMaterial(name, color, kind); m.id = `m_${id}_${++n}`; if (kind === 'clay') Object.assign(m, { lumps: 0.35, prints: 0.22, grain: 0.10, mottle: 0.15 }); if (kind === 'wet') m.lumps = 0.1; by.set(key, m); list.push(m); } return m; };
  const roles = flushed ? null : GAME[id];
  const role = (part, col) => { if (['bum', 'skin'].includes(part) || flushed) return part; const same = ['suit', 'trim', 'foot', 'hand', 'toe', 'horn'].filter((k) => roles[k] === col); return same.includes(part) && part === 'horn' && !same.includes('trim') ? (same.includes('foot') ? 'foot' : 'horn') : same[0] || part; };
  return { list, make, of(l, tag) { const part = tag.part || 'suit'; if (FIXED[part]) { const m = make(part, FIXED[part][0], l.col, FIXED[part][1]); return { material: m.id, color: m.color === l.col ? null : l.col }; }
    const r = role(part, l.col), base = flushed ? l.col : roles[r] || l.col, m = make(r, (CALL[id] && CALL[id][r]) || NAMES[r] || r, base, id === 'bubble' && part === 'body' ? 'glass' : part === 'horn' || l.mat ? (flushed ? KINDF : KIND)[l.mat] : 'clay'); return { material: m.id, color: m.color === l.col ? null : l.col }; } };
}

/* ------------------------------------------------------------------ what comes out: simple pieces, each animal's own kind */
const N = (x, y, w = 1) => newNode(x, y, { w });
const line = (pts) => { let p = { closed: false, nodes: pts.map((q) => N(...q)) }; for (let i = 0; i < pts.length; i++) p = autoHandles(p, i); return p; };
function poo(kind, x, y, floor, u, out) {        // x, y: where it leaves him; u: canvas px a unit of a rabbit-sized body
  const put = (o) => out({ ...o, surface: { ...o.surface, follow: 0 } });          // it lies on what is there, but nothing under it shows through
  const ball = (a, b, r, q = 1, o = {}) => put({ type: 'outline', name: 'poo', x: a, y: b, paths: [ellipsePath(r, r * q)], surface: { height: r * 0.9, fuse: 0.5 }, ...o }), drop = floor - y;
  if (kind === 'pellets') for (const [a, b, r] of [[0, 0.16, 3.4], [-4, 0.45, 3.2], [3, 0.72, 3.4], [-9, 1, 3.3], [-1, 1, 3.5], [7, 1, 3.2]]) ball(x + a * u, b === 1 ? floor - r * u * 0.8 : y + drop * b, r * u, 0.92);
  else if (kind === 'cube') { for (const [a, b, r, t] of [[0, 0.3, 11, 12], [-3, 1, 13, -4]]) put({ type: 'outline', name: 'poo', x: x + a * u, y: b === 1 ? floor - r * u * 0.5 : y + drop * b, rot: t, paths: [rectPath(r * u, r * u, 2.4 * u)], surface: { height: 6 * u, bevel: 3 * u, fuse: 2 } }); }
  else if (kind === 'pie') { ball(x, floor - 3 * u, 21 * u, 0.24); ball(x - u, floor - 7.5 * u, 15 * u, 0.30); ball(x, floor - 12 * u, 8 * u, 0.42); put({ type: 'tube', name: 'poo string', x, y, width: 5 * u, paths: [line([[0, 0, 1], [u, drop * 0.25, 0.7], [0, drop * 0.5, 0.25]])], surface: { height: 4 * u, fuse: 3 } }); }
  else if (kind === 'splat') { const w = { color: '#ece8dc' }; ball(x, y + drop * 0.42, 3.6 * u, 1.35, w); ball(x - u, floor - 1.6 * u, 12 * u, 0.2, w); ball(x - 9 * u, floor - 0.9 * u, 4 * u, 0.3, w); ball(x, floor - 3 * u, 4.4 * u, 0.42, { color: '#424a32' }); }
  else if (kind === 'mush') { for (const [a, b, r] of [[-7, 3.6, 7], [6, 3.4, 7.4], [-1, 8, 7.2], [1, 13, 4.6]]) ball(x + a * u, floor - b * u, r * u, 0.72); for (const [a, b, r] of [[-13, 0.25, 2.6], [13, 0.3, 2.8], [-18, 0.62, 2.1], [18, 0.6, 2]]) ball(x + a * u, y + drop * b, r * u); }
  else if (kind === 'jet') put({ type: 'tube', name: 'poo jet', x, y, width: 8 * u, paths: [line([[0, 0, 0.55], [12 * u, drop * 0.18, 0.7], [22 * u, drop * 0.55, 0.85], [27 * u, drop - 3 * u, 1.15]])], surface: { height: 5 * u, fuse: 3 } }), ball(x + 28 * u, floor - 2 * u, 11 * u, 0.24);
  else if (kind === 'log') { put({ type: 'tube', name: 'poo', x, y: floor - 3.4 * u, width: 6.6 * u, paths: [line([[-9 * u, 0, 0.55], [-3 * u, -0.6 * u, 1], [4 * u, 0.4 * u, 1], [10 * u, -0.4 * u, 0.5]])], surface: { height: 6 * u, fuse: 2 } }); put({ type: 'tube', name: 'poo', x, y, width: 6 * u, paths: [line([[0, 0, 0.9], [u, drop * 0.16, 1], [-u, drop * 0.32, 0.45]])], surface: { height: 5 * u, fuse: 2 } }); }
  else if (kind === 'boulder') { ball(x, floor - 17 * u, 19 * u, 0.92); for (const [a, b, r] of [[-12, 25, 7], [10, 26, 7.5], [-14, 10, 7], [13, 10, 7.5], [0, 15, 8]]) ball(x + a * u, floor - b * u, r * u, 0.9, { op: 'add', surface: { height: 21 * u, fuse: 4 } }); }
  else { put({ type: 'tube', name: 'poo', x, y: floor - 4 * u, width: 9 * u, paths: [line([[-13 * u, 0, 0.7], [0, 0.6 * u, 1.1], [13 * u, 0, 0.7]])], surface: { height: 7 * u, fuse: 3 } }); put({ type: 'tube', name: 'poo', x, y: floor - 10.5 * u, width: 8 * u, paths: [line([[-7 * u, 0, 0.8], [0, 0.5 * u, 1.1], [7 * u, -0.4 * u, 0.7]])], surface: { height: 6 * u, fuse: 3 } }); put({ type: 'tube', name: 'poo', x, y: floor - 16 * u, width: 6.4 * u, paths: [line([[-3 * u, 0, 1], [2 * u, -1.6 * u, 0.8], [3.4 * u, -5 * u, 0.3]])], surface: { height: 5 * u, fuse: 3 } }); }
}

/* ------------------------------------------------------------------ documents */
export const figureOf = (e, how) => (e.flushed === 'small' ? creature(how) : e.flushed === 'hero' ? hero(how) : e.flushed ? monkey(how) : animal(e.id, how));
/** the lit studio: the light of the games, one soft key from the upper left */
function studio(name, w, h) {
  const d = newDoc(); d.name = name; d.canvas = { w, h, bg: { mode: 'color', color: '#d9c98f', image: null, lit: true } };
  d.lights = [newLight('Key', { type: 'sun', x: w / 2 - 492, y: h / 2 - 587, z: 760, color: '#fff4e4', power: 1.05, size: 60, highlight: 0.25 }), newLight('Fill', { type: 'sun', x: w / 2 + 600, y: h / 2 + 260, z: 620, color: '#cfdcff', power: 0.22, size: 200, shadows: false })]; d.lights[0].id = 'L_key'; d.lights[1].id = 'L_fill';
  d.render = { ...d.render, exposure: 1, ambient: { color: '#fff6f0', power: 0.42 }, ao: 0.6, shadow: 0.6, bounce: 0.35, groundShadow: 0.45, depth: 0.8 }; d.layers = []; d.materials = []; return d;
}
const grow = (b) => [b[0], b[1], b[2] + (b[2] - b[0]) * 0.12, b[3]];      // room for what comes out
function layerOf(e, paint, name, how, px, at) {
  const f = figureOf(e, how), id = `y_${e.id}_${name}`; let n = 0; const data = toItems(f.lumps, { px, at, mat: paint.of }), items = [];
  const put = (o) => items.push(newItem(o.type, { ...o, id: `s_${e.id}_${name}_${++n}` }));
  if (name === 'poop' && e.poo) {
    const c = e.flushed ? (e.flushed === 'monkey' ? '#3c1f16' : '#6b4527') : hexOf(ANIMALS[e.id].poo.color), m = paint.make('poo', 'poo', c, e.id === 'wombat' || e.id === 'rabbit' || e.id === 'elephant' ? 'clay' : 'wet');
    const bums = data.filter((d) => /bum crease$/.test(d.name)), all = data.filter((d) => /bum cheek/.test(d.name)), s = bums.length ? bums : all, x = s.reduce((a, d) => a + d.x, 0) / s.length, low = Math.max(...all.map((d) => d.y + Math.max(...d.paths[0].nodes.map((q) => q.y)) * 0.55)), u = px * (e.flushed === 'monkey' ? 3.2 : e.flushed ? 1.7 : dims(e.id).m / 74);
    data.forEach(put); poo(e.poo, x, low, at[1], u, (o) => put({ ...o, material: m.id }));
  } else data.forEach(put);
  return newLayer(name, { id, items });
}

export function characterDoc(e) {
  const figs = e.poses.map(([name, how]) => { const f = figureOf(e, how); return { name, how, b: name === 'poop' && e.poo ? grow(boundsOf(f.lumps)) : boundsOf(f.lumps) }; }), gap = 90, wide = figs.reduce((s, f) => s + f.b[2] - f.b[0], 0), tall = Math.max(...figs.map((f) => f.b[3]));
  const px = Math.min(620 / tall, (3700 - gap * (figs.length + 1)) / wide), h = Math.round(tall * px + 210), floor = h - 120; let x = gap; const paint = paints(e.id, e.flushed), info = [];
  const layers = figs.map((f) => { const w = (f.b[2] - f.b[0]) * px, at = [Math.round(x - f.b[0] * px), floor]; info.push({ name: f.name, rect: [Math.round(x - gap / 2), 0, Math.round(w + gap), h] }); x += w + gap; return layerOf(e, paint, f.name, f.how, px, at); });
  const d = studio(`${e.name}, ${e.animal}`, Math.round(x), h); d.layers = layers; d.materials = paint.list; d.palette = [...new Set(paint.list.map((m) => m.color))]; return { doc: normalizeDoc(d), info, px };
}

/** Units of a common ruler. The eight: Poofighter's body boxes. Kengo's 195 sculpting units up to his hood stand 64 px in Flushed and the monkey's units are its px. */
export const RULER = { hero: 90 / 197, monkey: 90 / 197 / 0.328 };
/** The small creatures, one layer each, at their true sizes beside each other. */
export function creaturesDoc(list) {
  const figs = list.map((e) => ({ e, b: boundsOf(figureOf(e, e.id).lumps) })), px = 9, gap = 90, h = Math.round(Math.max(...figs.map((f) => f.b[3] - Math.min(0, f.b[1]))) * px + 210), floor = h - 120; let x = gap; const layers = [], mats = [], info = [];
  for (const f of figs) { const paint = paints(f.e.id, 'small'), w = (f.b[2] - f.b[0]) * px, l = layerOf(f.e, paint, f.e.id, f.e.id, px, [Math.round(x - f.b[0] * px), Math.round(floor + Math.min(0, f.b[1]) * px)]); layers.push(l); for (const m of paint.list) mats.push({ ...m, name: `${f.e.id}: ${SMALL[m.name] || m.name}` }); info.push({ name: f.e.id }); x += w + gap; }
  const d = studio('Flushed: the small creatures', Math.round(x), h); d.layers = layers; d.materials = mats; return { doc: normalizeDoc(d), info };
}
export function lineupDoc(cast, height = 1180) {
  const figs = cast.map((e) => { const how = e.poses[0][1], b = boundsOf(figureOf(e, how).lumps), r = e.flushed ? RULER[e.flushed] : 1; return { e, how, r, b, w: (b[2] - b[0]) * r, h: b[3] * r }; });
  const tall = Math.max(...figs.map((f) => f.h)), wide = figs.reduce((s, f) => s + f.w, 0), gap = 44, px = Math.min(height / tall, (4060 - gap * (figs.length + 1)) / wide), H = Math.round(tall * px + 130), floor = H - 60; let x = gap; const layers = [], mats = [], info = [];
  for (const f of figs) { const paint = paints(f.e.id, f.e.flushed), q = px * f.r, l = layerOf(f.e, paint, 'front', f.how, q, [Math.round(x - f.b[0] * q), floor]); l.name = `${f.e.name} (${f.e.animal})`; layers.push(l); for (const m of paint.list) mats.push({ ...m, name: `${f.e.name}: ${m.name}` }); info.push({ id: f.e.id, units: +f.h.toFixed(1) }); x += f.w * px + gap; }
  const d = studio('Poop Friends: the line-up', Math.round(x), H); d.layers = layers; d.materials = mats; return { doc: normalizeDoc(d), info, px };
}
