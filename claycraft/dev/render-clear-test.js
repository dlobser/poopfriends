// Checks for see-through materials (clear, density, ior): const C = await import('/claycraft/dev/render-clear-test.js'); await C.all()
// Needs ?manual&nocache&mods=render. Colours are read from the lit picture of readMaps, 0..255.
import { scene, disc, rect, line, demo } from './render-test.js';
import { against } from './render-light-test.js';
import { scene as paintScene, bake } from './render-bake-test.js';
const D = () => app.doc, R = () => app.renderer, K = () => R().look;
export const lit = (o = {}) => R().readMaps({ background: true, maps: ['lit'], ...o });
export const at = (m, x, y) => [...m.lit.data.slice((Math.round(y) * m.w + Math.round(x)) * 4, (Math.round(y) * m.w + Math.round(x)) * 4 + 4)];
/** see-through and without any surface of its own, unless told otherwise */
export const glass = (o = {}, color = '#ffffff') => ({ ...D().newMaterial('Glass', color, 'glass'), clear: 1, density: 0, ior: 1, spec: 0, coat: 0, lumps: 0, ...o });
export const solid = (color, o = {}) => ({ ...D().newMaterial('Solid', color, 'matte'), lumps: 0, grain: 0, mottle: 0, ...o });
const calm = d => { d.render.grain = 0; };
const diff = (a, b, ok = () => true) => { let mx = 0, n = 0; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (ok(x, y)) for (let k = 0; k < 4; k++) { const i = (y * a.w + x) * 4 + k, e = Math.abs(a.lit.data[i] - b.lit.data[i]); if (e) n++; mx = Math.max(mx, e); } return { largest: mx, differ: n }; };
// the formulas of shaders.js
const lin = c => c * (c * (c * .3053 + .6822) + .0125), rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export const through = (m, t) => { const al = rgb(m.color).map(lin), mx = Math.max(...al), q = m.clear * Math.exp(-Math.pow(t * Math.pow(m.density, K().CLOSE_POW) / K().CLOSE, 1.5)), s = 1 - Math.exp(-t / K().TINT_DEPTH); return al.map(v => q * Math.pow(Math.max(v / Math.pow(mx, K().TINT_LIFT), .004), s)); };
const untone = v => { const y = Math.pow(v / 255, 2.2), a = 2.2 - 2 * y, b = .05 - .66 * y; return (-b + Math.sqrt(b * b + .4 * a * y)) / (2 * a); }, tone = c => 255 * Math.pow(c * (2.2 * c + .05) / (c * (2 * c + .66) + .1), .4545);

/** stripes of clay under whatever `over` holds; both are lists of [type, item fields] */
export const stripes = (w = 40, n = 14, m = 1) => [...Array(n)].map((_, i) => ['outline', { m: m + i % 2, x: 640 - (n - 1) / 2 * w + i * w, y: 360, paths: [rect(w / 2, 260)], surface: { height: 8, bevel: 0, fuse: 0 } }]);
export const over = (mats, list, more, below = stripes()) => scene([...below.map(([t, o]) => [0, t, o]), ...list.map(([t, o, l]) => [l || 1, t, { ...o, surface: { fuse: 0, ...o.surface } }])], [{}, {}, {}, {}], [mats[0], solid('#c8452f'), solid('#e8dcc0'), ...mats.slice(1)], d => { calm(d); if (more) more(d); });
const plate = (h = 20, o = {}) => ['outline', { m: 0, x: 640, y: 360, paths: [rect(160, 130)], surface: { height: h, bevel: 0 }, ...o }];
const inside = (x, y) => Math.abs(x - 639.5) < 150 && Math.abs(y - 359.5) < 120;

/** The renderer as it was before see-through materials, texel by texel. Needs a copy of that code in dev/render-before (with '../core' made '../../js/core'); it is not kept. */
export async function old() { return against((await import('/claycraft/dev/render-before/index.js')).init); }
/** clear 1, density 0, ior 1, white, no highlights: the picture under it, unchanged (sun light, so that nothing stands between) */
export async function same() { over([glass()], []); const a = await lit(); over([glass()], [plate()]); const b = await lit(); return diff(a, b, inside); }
export async function sheet() {
  const o = {}; for (const [color, h, q] of [['#d03028', 20, {}], ['#2f8fd0', 5, {}], ['#2f8fd0', 40, {}], ['#5c2666', 20, {}]]) {
    const m = glass(q, color); over([m], []); const a = await lit(); over([m], [plate(h)]); const b = await lit(), T = through(m, h); let mx = 0;
    for (const [x, y] of [[560, 300], [600, 380], [640, 420], [680, 330], [720, 360]]) { const u = at(a, x, y), v = at(b, x, y); for (let k = 0; k < 3; k++) mx = Math.max(mx, Math.abs(v[k] - tone(untone(u[k]) * T[k]))); } o[`${color} ${h} px`] = { off: +mx.toFixed(1), through: T.map(v => +v.toFixed(3)) }; } return o;
}

// ---- scenes to look at ----
export const PIC = {
  /** domes over stripes. Columns: ior 1, 1.33, 1.5, 2; top clear, bottom tinted with density */
  domes() { const mats = [], it = []; [1, 1.33, 1.5, 2].forEach((ior, i) => { mats.push({ ...D().newMaterial('G', '#ffffff', 'glass'), clear: 1, density: 0, ior }, { ...D().newMaterial('G', '#2f9fd0', 'glass'), clear: 1, density: .4, ior }); it.push(['outline', { m: i * 2, x: 170 + i * 310, y: 190, paths: [disc(130)], surface: { height: 70 } }], ['outline', { m: i * 2 + 1, x: 170 + i * 310, y: 530, paths: [disc(130)], surface: { height: 70 } }]); });
    const s = [...Array(16)].map((_, i) => ['outline', { m: 8 + i % 2, x: 40 + i * 80, y: 360, paths: [rect(40, 330)], surface: { height: 6, bevel: 2, fuse: 0 } }]); return scene([...s.map(([t, o]) => [0, t, o]), ...it.map(([t, o]) => [1, t, { ...o, surface: { fuse: 0, ...o.surface } }])], [{}, {}], [...mats, solid('#c8452f'), solid('#e8dcc0')]); },
  /** clear 1, ior 1.4 and density 0, .3, .5, .75, 1: pillows (top) and flat smears of 3, 6, 12, 24, 48 px at density .5 (bottom) */
  dense() { const ds = [0, .3, .5, .75, 1], mats = ds.map(density => ({ ...D().newMaterial('G', '#c0307a', 'wet'), clear: 1, density, ior: 1.4 })), it = [];
    const s = [...Array(16)].map((_, i) => [0, 'outline', { m: 5 + i % 2, x: 40 + i * 80, y: 360, paths: [rect(40, 330)], surface: { height: 6, bevel: 2, fuse: 0 } }]); ds.forEach((_, i) => { it.push([1, 'outline', { m: i, x: 130 + i * 255, y: 190, paths: [disc(115)], surface: { height: 60, fuse: 0 } }], [1, 'outline', { m: 2, x: 130 + i * 255, y: 530, paths: [rect(100, 100)], surface: { height: 3 * 2 ** i, bevel: 8, fuse: 0 } }]); }); return scene([...s, ...it], [{}, {}], [...mats, solid('#3f7f5f'), solid('#e8dcc0')]); },
  /** a glass tube over and under solid ones, glass on glass in one layer and in several, a solid thing on glass */
  cross() { const g = (c, o) => ({ ...D().newMaterial('G', c, 'glass'), density: .2, ...o }), L = (l, m, y0, y1, w = 44) => [l, 'tube', { m, x: 640, y: 360, width: w, paths: [line([[-560, y0], [-180, (y0 + y1) / 2 + 40], [180, (y0 + y1) / 2 - 40], [560, y1]])], surface: { height: w * .6, fuse: 0 } }];
    return scene([L(0, 3, -230, 230), L(1, 0, 230, -230), L(2, 3, 120, -40), L(3, 1, -120, 180, 60), [3, 'outline', { m: 2, x: 1010, y: 200, paths: [disc(110)], surface: { height: 50, fuse: 0 } }], [3, 'outline', { m: 1, x: 1120, y: 260, paths: [disc(90)], surface: { height: 40, fuse: 0 } }], [3, 'outline', { m: 0, x: 1060, y: 340, paths: [disc(70)], surface: { height: 40, fuse: 0 } }], [3, 'outline', { m: 4, x: 1040, y: 220, paths: [disc(26)], surface: { height: 16, fuse: 0 } }], [0, 'outline', { m: 4, x: 250, y: 200, paths: [rect(120, 60)], surface: { height: 20, bevel: 8, fuse: 0 } }]], [{}, {}, {}, {}], [g('#ffffff'), g('#40b0e0'), g('#e05070'), D().newMaterial('A', '#d8a03c', 'clay'), D().newMaterial('B', '#5a7f3c', 'clay')]); },
  /** runny paint: a thick pool with thin trails, over stripes. density .5; the right one .75 */
  runs(more) { const P = app.particles, d = D().newDoc(), paint = new Map(), mats = [.5, .75].map(density => ({ ...D().newMaterial('Goo', '#7a2f8c', 'wet'), clear: 1, density, ior: 1.33 })); d.materials = [...mats, solid('#d8c040'), solid('#e8e0d0')]; d.layers = [D().newLayer('a'), D().newLayer('b')];
    for (let i = 0; i < 16; i++) d.layers[0].items.push(D().newItem('outline', { material: d.materials[2 + i % 2].id, x: 640, y: 25 + i * 45, paths: [rect(620, 22)], surface: { height: 6, bevel: 2, fuse: 0 } })); let q = 7; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647;
    [0, 1].forEach(k => { const it = D().newItem('paint', { material: mats[k].id, x: 330 + k * 620, y: 170, surface: { height: 40 } }), s = P.growPaint(P.newPaintSet(), 4000), add = (x, y, r, c) => { const j = s.n++; s.x[j] = x; s.y[j] = y; s.r[j] = r; s.seed[j] = rnd(); s.cr[j] = c[0]; s.cg[j] = c[1]; s.cb[j] = c[2]; }; const cols = [[190, 50, 60], [60, 90, 190]];
      for (let i = 0; i < 2400; i++) { const a = rnd() * 6.283, l = Math.sqrt(rnd()); add(Math.cos(a) * l * 230, Math.sin(a) * l * 60, 6 + rnd() * 12, cols[Math.cos(a) * l > .1 ? 1 : 0]); }
      for (let t = 0; t < 7; t++) { const x = -190 + t * 62, w = 3 + t * 1.3, n = 200 + t * 30; for (let i = 0; i < 150; i++) add(x + Math.sin(i * .05 + t) * 4 + (rnd() - .5) * w, 40 + i / 150 * n, w * (.8 + rnd() * .4), cols[t > 3 ? 1 : 0]); add(x + 2, 45 + n, w * 2.2, cols[t > 3 ? 1 : 0]); } d.layers[1].items.push(it); paint.set(it.id, s); }); if (more) more(d); app.store.load(d, paint); app.frame(); return d.layers[1].items.map(i => i.id); },
};

// ---- more checks ----
/** where the brightness along a row passes the middle between two colours: positions of an edge */
const edges = (m, y, x0, x1) => { const v = []; for (let x = x0; x < x1; x++) v.push(at(m, x, y)[1]); const mid = (Math.max(...v) + Math.min(...v)) / 2, o = []; for (let i = 1; i < v.length; i++) if ((v[i - 1] < mid) !== (v[i] < mid)) o.push(+(x0 + i - 1 + .5 + (mid - v[i - 1]) / (v[i] - v[i - 1])).toFixed(1)); return o; };
/** A dome (radius 130, 60 high) over ONE edge 60 px right of its middle. A lens that magnifies shows the edge further out. want: solved from the shader's formula with the true shape of the dome */
export async function lens() {
  const o = {}, r = 130, H = 60, L = K(), below = [['outline', { m: 1, x: 500, y: 360, paths: [rect(200, 260)], surface: { height: 8, bevel: 0, fuse: 0 } }], ['outline', { m: 2, x: 900, y: 360, paths: [rect(200, 260)], surface: { height: 8, bevel: 0, fuse: 0 } }]];
  for (const ior of [1, 1.33, 1.5, 2]) {
    over([glass({ ior })], [['outline', { m: 0, x: 640, y: 360, paths: [disc(r)], surface: { height: H } }]], null, below); const h = (await R().readMaps({ maps: ['height', 'normal'] })), n = x => { const i = (360 * h.w + x) * 4; return h.normal.data[i] / 127.5 - 1; }, t = x => h.height[360 * h.w + x] - 8;
    let want = 700; for (let x = 645; x < 768; x++) { const s = Math.abs(n(x)), a = Math.asin(s), d = ior > 1 ? L.BEND * t(x) * Math.tan(a - Math.asin(s / ior)) : 0; if (x + .5 - d <= 700) want = x + .5; }
    o['ior ' + ior] = { seenAt: edges(await lit(), 360, 560, 762), want }; } return o;
}
/** an opaque thing on glass covers it and what is under: same colour as on opaque clay of the same shape */
export async function covers() { const run = async m => { over([m, solid('#4060c0')], [plate(), ['outline', { m: 3, x: 640, y: 360, paths: [disc(60)], surface: { height: 30 } }, 2]], d => { d.render.bounce = 0; }); return lit(); }, a = await run(glass({ ior: 1.5 })), b = await run(solid('#808080')); return diff(a, b, (x, y) => Math.hypot(x - 640, y - 360) < 57); }
/** glass on glass: exact (two pictures) and with four sheets on each other (pictures shared): white light through all of them */
export async function stack() {
  const m = glass({ spec: 0 }, '#e0a060'), o = {}; over([m], []); const a = await lit(), u = at(a, 660, 360); for (const n of [1, 2, 3, 4]) { over([m], [...Array(n)].map((_, i) => plate(12, { x: 640 + i * 6 }))); const v = at(await lit(), 660, 360), T = through(m, 12).map(t => t ** n), st = (app.frame(), R().stage); o[n + ' sheets'] = { off: +Math.max(...[0, 1, 2].map(k => Math.abs(v[k] - tone(untone(u[k]) * T[k])))).toFixed(1), pictures: st.under.length }; } return o;
}
/** cut out on a transparent canvas: alpha and colour in the middle of a plate over nothing, for several materials; and that a solid thing under it is still solid */
export async function cutOut() {
  const o = {}; for (const [n, q, c] of [['white, clear', {}, '#ffffff'], ['red, clear', {}, '#d03028'], ['red, half', { clear: .5 }, '#d03028'], ['red, dense', { density: 1 }, '#d03028']]) { over([glass(q, c)], [plate(20)], d => { d.canvas.bg.mode = 'transparent'; }, [['outline', { m: 1, x: 560, y: 360, paths: [rect(40, 60)], surface: { height: 8, bevel: 0, fuse: 0 } }]]); const m = await R().readMaps({ maps: ['lit', 'albedo'] }); o[n] = { overNothing: at(m, 720, 360), overSolid: at(m, 560, 360), albedo: [...m.albedo.data.slice((360 * m.w + 720) * 4, (360 * m.w + 720) * 4 + 4)] }; } return o;
}
/** the shadow a plate standing high above the canvas drops, as the share of light left (linear), against the light without it */
export async function shade() {
  const o = {}, run = async (m, y) => { scene(m ? [[0, 'outline', { m: 0, x: 500, y: 360, paths: [rect(100, 100)], surface: { height: 60, bevel: 0, fuse: 0 } }]] : [], [{}], [m || solid('#ffffff')], d => { calm(d); d.lights = [D().newLight('S', { type: 'sun', x: 240, y: 360, z: 300, size: 0, color: '#ffffff' })]; d.render.ambient.power = 0; d.render.groundShadow = 1; d.render.bounce = 0; d.render.ao = y || 0; }); return at(await lit(), 630, 360).slice(0, 3).map(untone); }, a = await run(null);
  for (const [n, m] of [['solid', solid('#d03028')], ['white glass', glass()], ['red glass', glass({}, '#d03028')], ['red glass, dense', glass({ density: 1 }, '#d03028')]]) o[n] = (await run(m)).map((v, k) => +(v / a[k]).toFixed(2)); return o;
}
export async function ao() { const run = async m => { over([m], [['outline', { m: 0, x: 640, y: 360, paths: [disc(120)], surface: { height: 80 } }]], d => { d.lights = []; d.render.ao = 1; d.render.ambient.power = 1; }, []); return at(await lit(), 640 + 124, 360)[1]; }; return { bare: await (async () => { over([glass()], [], d => { d.lights = []; d.render.ao = 1; d.render.ambient.power = 1; }, []); return at(await lit(), 764, 360)[1]; })(), glass: await run(glass()), solid: await run(solid('#ffffff')) }; }
/** pieces of a picture against the whole, and one large export made of tiles against the whole made in one (levels 1 and 2, bent, with shadows) */
export async function pieces(what = ['cross', 'domes', 'big']) {
  const o = {}, cmp = (A, B, r, s) => { let mx = 0, n = 0; for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) for (let k = 0; k < 4; k++) { const e = Math.abs(B.lit.data[(y * B.w + x) * 4 + k] - A.lit.data[((y + r.y * s) * A.w + x + r.x * s) * 4 + k]); if (e > mx) mx = e; if (e > 2) n++; } return [mx, +(n / B.lit.data.length * 100).toFixed(4) + '% over 2']; };
  for (const k of ['cross', 'domes'].filter(k => what.includes(k))) { PIC[k](); const A = await lit({ scale: 2 }); for (const r of [{ x: 0, y: 0, w: 640, h: 360 }, { x: 700, y: 60, w: 333, h: 401 }, { x: 201, y: 257, w: 500, h: 300 }]) o[k + [r.x, r.y, r.w, r.h]] = cmp(A, await lit({ scale: 2, rect: r }), r, 2); }
  if (!what.includes('big')) return o; PIC.cross(); const big = await lit({ scale: 3 }), r = { x: 420, y: 100, w: 480, h: 480 }; o['scale 3, tiles against a piece across their border'] = cmp(big, await lit({ scale: 3, rect: r }), r, 3); return o;
}
/** drag, edit and reorder things, then compare the viewport's picture with one built afresh */
export function drift(steps = 24) {
  const st = () => R().stage, G = R().gl, read = () => { const s = st(), b = new Uint8Array(s.w * s.h * 4); G.gl.bindFramebuffer(G.gl.FRAMEBUFFER, G.fbo([s.C])); G.gl.readPixels(0, 0, s.w, s.h, G.gl.RGBA, G.gl.UNSIGNED_BYTE, b); return b; }, o = {};
  for (const k of ['cross', 'runs']) { PIC[k](); let q = 5; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647, ids = app.store.doc.layers.flatMap(l => l.items.map(i => i.id));
    for (let i = 0; i < steps; i++) { const id = ids[Math.floor(rnd() * ids.length)], dx = (rnd() - .5) * 120, dy = (rnd() - .5) * 120, m = app.store.doc.materials[i % app.store.doc.materials.length].id; app.cmd.editItems([id], 'x', it => { it.x += dx; it.y += dy; }); if (i % 4 === 1) app.cmd.editMaterial(m, 'x', x => { if (x.clear) { x.density = rnd() * .6; x.ior = 1 + rnd(); } else x.rough = rnd(); }); if (i % 6 === 2) app.cmd.editMaterial(m, 'x', x => { x.clear = x.clear ? 0 : .9; }); if (i % 5 === 3) app.store.setUI({ mode: i % 2 ? 'albedo' : 'lit' }); app.frame(); }
    app.store.setUI({ mode: 'lit' }); app.frame(); const a = read(), n = st().under.length; for (const s of [st(), ...st().under]) { for (const d of ['build', 'detail', 'ao', 'shadow', 'light']) s.mark(d, s.all); if (s.clear) s.mark('glass', s.all); } app.frame(); const b = read(); let mx = 0, c = 0; for (let i = 0; i < a.length; i++) { const e = Math.abs(a[i] - b[i]); if (e > mx) mx = e; if (e > 1) c++; } o[k] = { largest: mx, over1: c, of: a.length, pictures: n }; } return o;
}
/** which passes an edit of a material runs */
export function jobs() { const o = {}; PIC.cross(); const id = app.store.doc.materials[1].id, s = R().stage, run = (n, f) => { app.cmd.editMaterial(id, n, f); app.frame(); o[n] = { top: s.jobs.join(' '), under: s.under.map(u => u.jobs.join(' ')), mapsBuilt: R().stats.built }; }; run('ior', m => { m.ior = 1.2; }); run('density', m => { m.density = .3; }); run('clear', m => { m.clear = .7; }); run('rough', m => { m.rough = .2; }); return o; }
/** live and baked paint with a see-through material give the same picture */
export async function baked() { const id = paintScene(4000, {}); app.store.update('g', d => { Object.assign(d.materials[0], { clear: 1, density: .5, ior: 1.33, lumps: 0, prints: 0, grain: 0, mottle: 0 }); }); app.frame(); const a = await lit(); bake(id); const b = await lit(); let e = 0; for (let i = 0; i < a.lit.data.length; i++) e += Math.abs(a.lit.data[i] - b.lit.data[i]); return { ...diff(a, b), mean: +(e / a.lit.data.length).toFixed(4) }; }
/** ms per frame (median), the graphics processor included: the demo as it is, and with one large see-through piece */
export async function cost() {
  const o = {}, med = async f => { const a = []; for (let i = 0; i < 17; i++) a.push(await R().timed(() => f(i), 1)); return +a.sort((x, y) => x - y)[8].toFixed(1); }, S = app.store, id = n => S.doc.layers.flatMap(l => l.items).find(i => i.name === n).id;
  const all = async () => { const drag = n => i => { app.cmd.editItems([id(n)], 'x', it => { it.x += i % 2 ? 7 : -7; }); app.frame(); }, q = {}; q.dragTile = await med(drag('Pink tile')); q.dragSlab = await med(drag('Slab')); q.light = await med(i => { S.update('l', d => { d.lights[0].x += i % 2 ? 9 : -9; }); app.frame(); }); q.pan = await med(i => { S.setUI({ view: { x: S.ui.view.x + (i % 2 ? 5 : -5) } }); app.frame(); });
    const last = S.doc.materials[S.doc.materials.length - 1]; if (last.clear) { q.dragGlass = await med(drag('Lens')); for (const k of ['ior', 'density']) q[k] = await med(i => { app.cmd.editMaterial(last.id, 'x', m => { m[k] = (k === 'ior' ? 1.3 : .3) + i % 2 * .1; }); app.frame(); }); } q.mb = Math.round(R().gl.bytes / 1e6); return q; };
  await demo(); o.demo = await all(); await demo(); S.update('g', d => { const m = D().newMaterial('Lens', '#bfe6ff', 'glass'); d.materials.push(m); d.layers[1].items.push(D().newItem('outline', { name: 'Lens', material: m.id, x: 640, y: 380, paths: [disc(260)], surface: { height: 60, fuse: 0 } })); }); app.frame(); o.withLens = await all(); return o;
}
export async function all() { const o = {}; for (const [k, f] of Object.entries({ same, sheet, lens, covers, stack, cutOut, shade, ao, pieces, drift, jobs, baked, deep, cost })) o[k] = await f(); o.glError = R().gl.gl.getError(); return o; }
/** ms of one frame in which this pass and what follows from it is done again, for the whole picture */
export async function passes() {
  const out = {}, med = async f => { const a = []; for (let i = 0; i < 11; i++) a.push(await R().timed(() => f(i), 1)); return +a.sort((x, y) => x - y)[5].toFixed(1); }, S = app.store, one = async () => { const o = {}, s = R().stage; for (const k of ['build', 'detail', 'glass', 'ao', 'shadow', 'light']) if (k !== 'glass' || s.clear) o[k] = await med(() => { s.mark(k, s.all); app.frame(); }); const id = S.doc.layers[1].items[S.doc.layers[1].items.length - 1].id; o.drag = await med(i => { app.cmd.editItems([id], 'x', it => { it.x += i % 2 ? 7 : -7; }); app.frame(); }); return o; };
  await demo(); S.update('g', d => { const m = D().newMaterial('Lens', '#bfe6ff', 'glass'); d.materials.push(m); d.layers[1].items.push(D().newItem('outline', { name: 'Lens', material: m.id, x: 640, y: 380, paths: [disc(260)], surface: { height: 60, fuse: 0 } })); }); app.frame(); out.lens = await one(); S.update('g', d => { d.materials[d.materials.length - 1].clear = 0; }); app.frame(); out.solidLens = await one(); return out;
}
Object.assign(PIC, {
  /** the demo scene with a glass disc over it and the paint made of tinted glass */
  async lens(o = {}) { await demo(); app.store.update('g', d => { const m = { ...D().newMaterial('Lens', '#e8f6ff', 'glass'), ...o }, p = D().newMaterial('Goo', '#40a040', 'glass'); d.materials.push(m, p); d.layers[1].items.push(D().newItem('outline', { name: 'Lens', material: m.id, x: 640, y: 380, paths: [disc(210)], surface: { height: 60, fuse: 0 } })); d.layers[1].items.find(i => i.type === 'paint').material = p.id; }); app.frame(); },
  /** ten glass tubes and three discs across each other in one layer: more than there are pictures for */
  pile() { const cs = ['#ffffff', '#40b0e0', '#e05070', '#50c070', '#e0b040']; const mats = cs.map(c => ({ ...D().newMaterial('G', c, 'glass'), density: .2 })), it = [[0, 'outline', { m: 5, x: 640, y: 360, paths: [rect(300, 130)], surface: { height: 16, bevel: 10, fuse: 0 } }]]; for (let i = 0; i < 10; i++) { const a = i * .33, c = Math.cos(a) * 330, s = Math.sin(a) * 310; it.push([0, 'tube', { m: i % 5, x: 640, y: 360, width: 40, paths: [line([[-c + 130 * Math.sin(i), -s], [c + 130 * Math.sin(i), s]])], surface: { height: 24, fuse: 0 } }]); } return scene(it, [{}], [...mats, D().newMaterial('A', '#8a4f9c', 'clay')]); },
  /** backlights: a point behind glass, clay with sss and dense goo */
  back(z = -200) { const mats = [D().newMaterial('G', '#40b0e0', 'glass'), { ...D().newMaterial('G', '#e05070', 'wet'), clear: 1, density: .6 }, D().newMaterial('C', '#d8743c', 'clay')], it = []; [0, 1, 2].forEach(i => it.push([0, 'outline', { m: i, x: 230 + i * 410, y: 250, paths: [disc(150)], surface: { height: 60, fuse: 0 } }], [0, 'tube', { m: i, x: 230 + i * 410, y: 560, width: 26, paths: [line([[-150, 60], [-50, -60], [50, 60], [150, -60]])], surface: { height: 14, fuse: 0 } }])); return scene(it, [{}], mats, d => { d.lights = [D().newLight('K', { x: 300, y: 80, z: 400, power: .35 }), D().newLight('B', { type: 'sun', x: 640, y: 300, z: -600, power: 1.6 })]; d.canvas.bg.color = '#55606a'; if (!z) d.lights.pop(); }); },
});
/** glass, clay, glass, clay, glass, clay, glass on each other: three pictures at most; every kind of light, twelve of them. Everything must compile and the topmost clay be seen */
export async function deep() {
  const o = {}, T = ['point', 'sun', 'spot'], g = glass({ spec: 1, coat: 1, ior: 1.3 }, '#d0e8ff'), l = [1, 2, 3, 4, 5, 6].map(i => ['outline', { m: i % 2 ? 0 : 3, x: 640, y: 360, paths: [disc(190 - i * 22)], surface: { height: 12 } }, 1 + (i > 3)]);
  for (const n of [0, 1, 12]) { over([g, solid('#40a050')], l, d => { d.lights = [...Array(n)].map((_, i) => D().newLight('L' + i, { x: 100 + i * 90, y: 100, z: i % 4 === 3 ? -300 : 300, type: T[i % 3], power: .3, range: n > 1 ? 900 : null, highlight: n > 1 ? .3 : null })); }); const t = await R().timed(() => { R().stage.mark('light', R().stage.all); app.frame(); }); o[n + ' lights'] = { middle: at(await lit(), 640, 360), pictures: R().stage.under.length, ms: +t.toFixed(1) }; }
  o.glError = R().gl.gl.getError(); o.samplers = R().gl.gl.getParameter(R().gl.gl.MAX_TEXTURE_IMAGE_UNITS); return o;
}
