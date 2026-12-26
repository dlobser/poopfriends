// Checks for the lights (backlight, range, spot, highlight size): const L = await import('/claycraft/dev/render-light-test.js'); await L.all()
// Needs ?manual&nocache&mods=render. Everything is measured in the lit picture of readMaps, as brightness 0..255.
import { scene, disc, rect, line, demo } from './render-test.js';
const lum = (m, x, y) => { const i = (Math.round(y) * m.w + Math.round(x)) * 4, d = m.lit.data; return d[i] * .3 + d[i + 1] * .55 + d[i + 2] * .15; };
const lit = (o = {}) => app.renderer.readMaps({ background: true, detail: false, maps: ['lit'], ...o });
const worst = (a, b, ok = () => true) => { let m = 0; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (ok(x, y)) for (let k = 0; k < 4; k++) { const i = (y * a.w + x) * 4 + k; m = Math.max(m, Math.abs(a.lit.data[i] - b.lit.data[i])); } return m; };
/** where a falling row of numbers passes the share t of the way from its first to its last value */
const cross = (v, t) => { const a = v[0], b = v[v.length - 1]; for (let i = 1; i < v.length; i++) { const p = (v[i - 1] - a) / (b - a), q = (v[i] - a) / (b - a); if (p < t && q >= t) return i - 1 + (t - p) / (q - p); } return NaN; };
export const plain = (o = {}) => ({ ...app.doc.newMaterial('Plain', '#d8743c', 'clay'), ...o });
/** a scene with these lights only. lights: objects for newLight */
export function lights(list, items, mats, more) {
  return scene(items || [], [{}], mats || [plain()], d => { d.lights = list.map((l, i) => app.doc.newLight('L' + i, l)); d.canvas.bg = { ...d.canvas.bg, mode: 'color', color: '#9a9a9a', lit: true }; d.render.grain = 0; d.render.bounce = 0; d.render.ao = 0; d.render.ambient.power = .15; if (more) more(d); });
}

// ---- old documents ----
/** Documents that use nothing new: points and suns, many sizes, shadows on and off, every material kind of before, both backgrounds */
export const OLD = {
  demo, many() {
    const D = app.doc, kinds = ['clay', 'matte', 'plastic', 'shiny', 'wet'], it = kinds.flatMap((k, i) => [[0, 'outline', { m: i, x: 140 + i * 250, y: 180, paths: [disc(95)], surface: { height: 45 } }], [0, 'tube', { m: i, x: 140 + i * 250, y: 480, width: 34, paths: [line([[-80, 60], [0, -60], [80, 60]])] }]]);
    scene(it, [{}], kinds.map((k, i) => D.newMaterial(k, ['#7a3f8c', '#d8743c', '#1f9d9c', '#c02f3a', '#e0c060'][i], k)), d => { d.lights = [[200, 100, 300, 'point', 40], [1100, 200, 180, 'point', 300], [900, 700, 500, 'sun', 0], [100, 650, 90, 'point', 0], [600, 50, 700, 'sun', 260], [640, 360, 60, 'point', 600]].map(([x, y, z, type, size], i) => D.newLight('L' + i, { x, y, z, type, size, power: .35 + i * .1, color: ['#fff1dc', '#bcd4ff', '#ffd0a0'][i % 3], shadows: i !== 4 })); });
  },
};
export const hash = a => { let h = 2166136261; for (const v of a) h = Math.imul(h ^ v, 16777619); return (h >>> 0).toString(16); };
export async function old() { const o = {}; for (const k in OLD) { await OLD[k](); for (const background of [false, true]) o[k + (background ? ' on its background' : ' cut out')] = hash((await app.renderer.readMaps({ background, maps: ['lit'] })).lit.data); } return o; }
/** The same documents through another copy of the renderer (its init), texel by texel. This is the check for "old documents look as before": compare within one page, because on some drivers
 *  a hash of old() may flip between page loads by one step in one byte, with unchanged code too. */
export async function against(init) { const els = { ...app.els, gl: document.createElement('canvas') }, R = init(Object.assign(Object.create(app), { els })), o = {}; for (const k in OLD) { await OLD[k](); for (const background of [false, true]) { const q = { background, maps: ['lit'] }, a = await R.readMaps(q), b = await app.renderer.readMaps(q); let n = 0; for (let i = 0; i < a.lit.data.length; i++) if (a.lit.data[i] !== b.lit.data[i]) n++; o[k + background] = { largest: worst(a, b), differ: n, of: a.lit.data.length }; } } return o; }

/** width of a highlight on a dome: its area at half of what it adds, as a diameter; and how much it adds */
export async function gloss(l, m = {}) {
  const D = app.doc, mat = s => [D.newMaterial('G', '#1c2a55', 'plastic')].map(x => ({ ...x, coat: 0, rough: .2, ...m, ...(s ? {} : { spec: 0, coat: 0 }) })), run = async s => { lights([{ x: 640, y: 160, z: 420, ...l }], [[0, 'outline', { x: 640, y: 360, paths: [disc(200)], surface: { height: 110 } }]], mat(s)); return lit(); };
  const a = await run(1), b = await run(0); let mx = 0, n = 0; const e = (x, y) => lum(a, x, y) - lum(b, x, y); for (let y = 160; y < 560; y++) for (let x = 440; x < 840; x++) mx = Math.max(mx, e(x, y)); for (let y = 160; y < 560; y++) for (let x = 440; x < 840; x++) if (e(x, y) > mx / 2) n++; return { width: +(2 * Math.sqrt(n / Math.PI)).toFixed(1), adds: +mx.toFixed(0) };
}
/** width of the edge of the shadow that a slab drops on the background (10% to 90%), px */
export async function edge(l) { lights([{ x: 340, y: 360, z: 420, ...l }], [[0, 'outline', { x: 640, y: 360, paths: [rect(60, 200)], surface: { height: 120, bevel: 0 } }]], null, d => { d.render.groundShadow = 1; }); const m = await lit(), lo = await (app.cmd.editLight(app.store.doc.lights[0].id, 'x', q => { q.shadows = false; }), app.frame(), lit()), v = []; for (let x = 706; x < 1200; x++) v.push(lum(m, x, 360) / lum(lo, x, 360)); return +(cross(v, .9) - cross(v, .1)).toFixed(1); }

const slab = [[0, 'outline', { x: 640, y: 360, paths: [rect(560, 280)], surface: { height: 20, bevel: 10 } }]], flat = { spec: 0, coat: 0, lumps: 0, prints: 0, grain: 0, mottle: 0, sss: 0 };
/** range: with and without the light */
export async function range() {
  const o = {}, run = async r => { lights([{ x: 640, y: 360, z: 120, range: r }, { x: 0, y: 0, z: 900, power: .2 }], slab, [plain(flat)]); return lit(); }, off = await (async () => { lights([{ x: 0, y: 0, z: 900, power: .2 }], slab, [plain(flat)]); return lit(); })(), a = await run(250), n = await run(null), far = (x, y) => Math.hypot(x - 640, y - 360, 120 - 20);
  o.beyondRange = worst(a, off, (x, y) => far(x + .5, y + .5) > 251); o.naturalBeyond = worst(n, off, (x, y) => far(x, y) > 251); o.middle = [lum(a, 640, 360), lum(n, 640, 360), lum(off, 640, 360)].map(v => +v.toFixed(1));
  const v = [...Array(250)].map((_, i) => lum(a, 645 + i, 360)); let step = 0; for (let i = 8; i < v.length; i++) step = Math.max(step, Math.abs(v[i] - v[i - 1])); o.steepest = +step.toFixed(2); o.profile = v.filter((_, i) => i % 25 === 0).map(x => +x.toFixed(0)); return o;
}
export async function spot() {
  const o = {}, at = { type: 'spot', x: 400, y: 360, z: 400, tx: 640, ty: 360, cone: 40, shadows: false, size: 0 }, run = async (q, w = {}) => { lights(q ? [{ ...at, ...q }] : [], [], [plain(flat)], d => Object.assign(d.render, w)); return lit(); }, off = await run(null), P = await run({ type: 'point' });
  const ang = (x, y) => { const a = [x + .5 - 400, y + .5 - 360, -400], b = [240, 0, -400]; return Math.acos((a[0] * b[0] + a[2] * b[2]) / Math.hypot(...a) / Math.hypot(...b)) * 180 / Math.PI; };
  for (const blend of [0, .3, 1]) { const m = await run({ blend }), inner = 20 * (1 - blend); const v = []; for (let y = 360; y < 700; y++) v.push(lum(m, 640, y)); o['blend ' + blend] = { outside: worst(m, off, (x, y) => ang(x, y) > 20.2), insideAgainstPoint: worst(m, P, (x, y) => ang(x, y) < inner - .2), edgePx: +(cross(v, .9) - cross(v, .1)).toFixed(1), axis: +lum(m, 640, 360).toFixed(0), dark: +lum(off, 640, 360).toFixed(0) }; } return o;
}
const things = [[0, 'tube', { x: 300, y: 360, width: 18, paths: [line([[-120, 150], [-40, -120], [60, 60], [120, -150]])], surface: { height: 9 } }], [0, 'outline', { x: 700, y: 360, paths: [disc(170)], surface: { height: 75 } }], [0, 'outline', { x: 1060, y: 360, paths: [rect(110, 150)], surface: { height: 12, bevel: 10 } }]];
export const backlit = (l, sss, more) => lights([].concat(l).map(q => ({ x: 640, y: 360, z: -300, ...q })), things, [plain({ sss })], more);
export async function back() {
  const o = {}, run = async (l, s) => { backlit(l, s); return lit(); }, off1 = await run([], .35), off0 = await run([], 0), sheet = (x, y) => x > 960 && x < 1160 && y > 220 && y < 500, p = [[700, 360], [545, 360], [1060, 360]], see = m => p.map(q => +lum(m, ...q).toFixed(0)), clear = await app.renderer.readMaps({ maps: ['albedo'] }), bg = (x, y) => clear.albedo.data[(y * clear.w + x) * 4 + 3] === 0;
  o.points = 'thick middle, rim, sheet 12 px'; o.dark = see(off1);
  for (const [n, l] of [['sun', { type: 'sun', x: 640, y: 360, z: -600 }], ['point', { x: 1060, y: 360, z: -200 }], ['point range 250', { x: 1060, y: 360, z: -200, range: 250 }], ['spot', { type: 'spot', x: 1060, y: 360, z: -200, tx: 1060, ty: 360, cone: 40, blend: .5 }]]) { const a = await run(l, .35); let mx = 0; const f = await run(l, 1); for (let i = 0; i < f.lit.data.length; i++) if (i % 4 === 0) mx = Math.max(mx, lum(f, i / 4 % f.w, Math.floor(i / 4 / f.w))); o[n] = { sss35: see(a), sss1: see(f), brightest: +mx.toFixed(0), sss0: worst(await run(l, 0), off0), background: worst(a, off1, bg) }; }
  return o;
}
/** size moves the shadows only, highlight the highlights only */
export async function apart() { const o = {}; for (const size of [40, 300]) for (const highlight of [null, 0, .5, 1]) o[`size ${size} highlight ${highlight}`] = { gloss: await gloss({ size, highlight }), coat: await gloss({ size, highlight }, { coat: 1, spec: 0 }), clay: await gloss({ size, highlight }, { rough: .72, spec: .6 }), shadowEdge: await edge({ size, highlight }) }; return o; }
/** twelve lights of every sort compile and draw; ms for 1, 6, 12 point lights and 12 mixed ones (relight only) */
export async function many() { const o = {}, R = app.renderer, T = ['point', 'sun', 'spot'], ms = async l => { lights(l, things); let a = []; for (let i = 0; i < 15; i++) { app.store.update('l', d => { d.lights[0].power = 1 + i % 2 * .1; }); a.push(await R.timed(() => app.frame(), 1)); } return +a.sort((x, y) => x - y)[7].toFixed(1); }, P = n => [...Array(n)].map((_, i) => ({ x: 100 + i * 90, y: 100, power: .2 }));
  for (const n of [1, 6, 12]) o[n + ' points'] = await ms(P(n)); o['12 spots with range'] = await ms(P(12).map(l => ({ ...l, type: 'spot', range: 900, highlight: .4 }))); o['12 mixed'] = await ms(P(12).map((l, i) => ({ ...l, type: T[i % 3], z: i % 2 ? 300 : -300, range: 700, highlight: .3 }))); o.glError = R.gl.gl.getError(); o.uniformVectors = R.gl.gl.getParameter(R.gl.gl.MAX_FRAGMENT_UNIFORM_VECTORS); return o; }
/** switching a light off, moving the clay and switching it on again must not bring back the old shadow */
export async function stale() { lights([{ x: 340, y: 360, z: 300 }], things); const id = app.store.doc.lights[0].id, it = app.store.doc.layers[0].items[1].id, z = v => { app.cmd.editLight(id, 'z', l => { l.z = v; }); app.frame(); }; z(-300); app.cmd.editItems([it], 'm', i => { i.y += 90; }); app.frame(); z(300); const st = app.renderer.stage, G = app.renderer.gl, read = () => { const b = new Uint8Array(st.w * st.h * 4); G.gl.bindFramebuffer(G.gl.FRAMEBUFFER, G.fbo([st.C])); G.gl.readPixels(0, 0, st.w, st.h, G.gl.RGBA, G.gl.UNSIGNED_BYTE, b); return b; }, a = hash(read()); st.mark('build', st.all); app.frame(); return a === hash(read()); }
/** cut out, without ambient light: the ground shadow (black with alpha) must fade away with the light, and a piece must equal the whole */
export async function cutOut() {
  const o = {}; for (const [n, l] of [['far reach', { range: 5000 }], ['range 420', { range: 420 }], ['range 300', { range: 300 }], ['behind', { z: -150 }]]) { lights([{ x: 500, y: 360, z: 150, ...l }], things, null, d => { d.render.ambient.power = 0; d.render.groundShadow = 1; }); const m = await lit({ background: false }); o[n] = { alphaInShadow: m.lit.data[(360 * m.w + 876) * 4 + 3], farCorner: m.lit.data[(700 * m.w + 1270) * 4 + 3] }; }
  lights([{ x: 500, y: 360, z: 150, range: 420 }, { type: 'spot', x: 900, y: 100, z: 300, tx: 860, ty: 420, cone: 50, blend: 0, highlight: .2 }, { x: 1060, y: 360, z: -200, range: 300 }], things, null, d => { d.render.bounce = .6; }); const a = await lit({ scale: 2 }), r = { x: 640, y: 200, w: 500, h: 300 }, b = await lit({ scale: 2, rect: r }); let mx = 0; for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) for (let k = 0; k < 4; k++) mx = Math.max(mx, Math.abs(b.lit.data[(y * b.w + x) * 4 + k] - a.lit.data[((y + 400) * a.w + x + 1280) * 4 + k])); o.pieceAgainstWhole = mx; return o;
}
export async function all() { return { old: await old(), range: await range(), spot: await spot(), back: await back(), apart: await apart(), cutOut: await cutOut(), many: await many(), shadowsFresh: await stale() }; }
