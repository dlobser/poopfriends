// Checks for "Follow below" (surface.follow, layer.follow): const F = await import('/claycraft/dev/render-follow-test.js')
// Needs ?manual&nocache. The figure is a copy of characters/wombat.claycraft of 2026-12-26 (dev/render-follow-figure.claycraft).
import { scene, disc, rect, line, demo, rests, specGrid, materials, strokes } from './render-test.js';
import { OLD } from './render-light-test.js';
import { PIC as GLASS } from './render-clear-test.js';
import { parse, decodeAssets } from '../js/io/project.js';
const S = o => ({ height: 22, bevel: null, round: 1, fuse: 6, soft: 0, ...o });
const plain = () => ['#d8743c', '#1f9d9c', '#e0c060'].map((c, i) => ({ ...app.doc.newMaterial('M' + i, c, 'matte'), lumps: 0, prints: 0, grain: 0, mottle: 0 }));
/** put follow = f on every item (or on those whose name matches) and every layer */
export const follow = (f, names = null, layers = false) => { app.store.update('follow', d => { for (const l of d.layers) { if (layers) l.follow = f; for (const i of l.items) if (!names || names.test(i.name)) i.surface.follow = f; } }); app.frame(); };
/** The simple cases. asLayer: the piece on top is a layer of its own (then f is the layer's) */
export function cases(f = 0, asLayer = false) {
  const it = [], L = asLayer ? 1 : 0, low = (x, y, p, s, type = 'outline', o) => it.push([0, type, { x, y, paths: p, m: 1, surface: S(s), ...o }]), top = (x, y, p, s, o) => it.push([L, 'outline', { name: 'top', x, y, paths: p, m: 0, surface: S({ ...s, follow: asLayer ? 1 : f }), ...o }]);
  const coil = (x, y, a, b, h = 24, w = 30) => low(x, y, [line([a, b])], { height: h }, 'tube', { width: w });
  coil(210, 190, [-190, -90], [190, 90]); coil(210, 190, [-190, 90], [190, -90]); top(210, 190, [disc(130)], { height: 26, bevel: 20 });          // a flat disc over two crossing coils
  low(560, 190, [rect(90, 160)], { height: 40, bevel: 6 }); top(650, 190, [disc(110)], { height: 22, bevel: 16 });                                 // over a step: half on a slab, half over nothing
  low(930, 190, [disc(60)], { height: 50 }); low(1010, 230, [disc(45)], { height: 40 }); top(960, 190, [disc(140)], { height: 60 });                // a pillow over buried lumps
  coil(210, 530, [-100, 0], [100, 0], 45, 44); top(210, 530, [rect(160, 110)], { height: 6, bevel: 5 });                                          // a thin low patch over a tall ridge
  low(640, 530, [disc(170)], { height: 90 }); low(600, 500, [disc(30)], { height: 20 }); low(690, 560, [disc(24)], { height: 20 }); top(640, 530, [disc(100)], { height: 20 });   // a face on a dome, over two bumps
  low(1050, 530, [rect(170, 120)], { height: 20, bevel: 10 }); coil(1050, 530, [-150, 60], [150, -60], 14, 24); top(1050, 530, [rect(110, 80)], { height: 20, bevel: 14, fuse: 14 });   // on a slab with a coil, wide fillet
  return scene(it, asLayer ? [{}, { follow: f, fuse: 6 }] : [{}], plain(), d => { d.render.grain = 0; });
}
export async function figure(file = '/claycraft/dev/render-follow-figure.claycraft') { const p = parse(await (await fetch(file, { cache: 'no-store' })).text()), a = await decodeAssets(p.assets); app.store.load(p.doc, p.paint, a.map); app.frame(); }
/** see-through pieces, paint, a stroke, a cut and layers with a lift, all with follow = f */
export function mixed(f = 0) {
  const g = { ...app.doc.newMaterial('Glass', '#7fd0e8', 'glass'), density: .2 }, it = [], O = (l, x, y, p, s, o, t = 'outline') => it.push([l, t, { x, y, paths: p, surface: S(s), ...o }]);
  for (let i = 0; i < 6; i++) O(0, 220 + i * 170, 360, [line([[0, -260], [30 * (i % 2 ? 1 : -1), 0], [0, 260]])], { height: 26 }, { m: 1, width: 34 }, 'tube');
  O(0, 300, 220, [disc(110)], { height: 30, follow: f }, { m: 3 }); O(0, 640, 220, [disc(110)], { height: 30, follow: f }, { stroke: { width: 16, height: 10 } }); O(0, 980, 220, [disc(110)], { height: 30, follow: f }, { m: 3 }); O(0, 1010, 240, [disc(50)], { height: 20, follow: f }, { m: 3 });
  O(0, 640, 220, [disc(30)], { height: 200 }, { op: 'subtract' }); O(1, 400, 520, [rect(200, 90)], { height: 20, bevel: 14 }, { m: 2 }); O(2, 900, 520, [rect(200, 90)], { height: 20, bevel: 14 }, { m: 3 }); O(2, 760, 500, [disc(50)], { height: 20, follow: f }, { m: 0 });
  return scene(it, [{}, { follow: f, z: 8 }, { follow: f, fuse: 12 }], [...plain(), g], d => { d.render.grain = 0; });
}
export const DOCS = { demo, rests: () => rests(), restsAdd: () => rests('add', true, 10), restsCut: () => rests('over', true), cases: () => cases(1), casesLayer: () => cases(1, true), mixed: () => mixed(1), figure, specGrid, materials, strokes, ...Object.fromEntries(Object.entries(OLD).map(([k, f]) => ['old ' + k, f])), ...Object.fromEntries(Object.entries(GLASS).map(([k, f]) => ['glass ' + k, f])) };
const differ = (a, b) => { const o = {}; for (const k of ['lit', 'albedo', 'normal', 'material', 'height', 'sdf']) if (a[k]) { const x = a[k].data || a[k], y = b[k].data || b[k]; let n = 0, m = 0; for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) { n++; m = Math.max(m, Math.abs(x[i] - y[i])); } if (n) o[k] = [n, +m.toFixed(4)]; } return Object.keys(o).length ? o : 0; };
let before = null;   // one graphics context for all of them: a browser allows only a few
/** every map of every document, against another copy of the renderer in the same page (0 = every byte the same). Needs that copy in `dir` (with '../core' made '../../js/core'); it is not kept. */
export async function same(dir = 'render-before', docs = Object.keys(DOCS), R = app.renderer) {
  const o = {}, B = before || (before = (await import(`/claycraft/dev/${dir}/index.js`)).init(Object.assign(Object.create(app), { els: { ...app.els, gl: document.createElement('canvas') } })));
  for (const k of docs) { await DOCS[k](); const big = app.store.doc.canvas.w > 2000; o[k] = []; for (const q of [{ background: true }, ...(big ? [] : [{ scale: 2, rect: { x: 300, y: 100, w: 500, h: 400 } }])]) { const a = await R.readMaps(q), b = await B.readMaps(q); o[k].push(differ(a, b)); } } return o;
}
/** a piece of a picture against the same place in the whole; largest difference and how many are off by more than a little */
export async function pieces(scale = 2, rects = [{ x: 150, y: 100, w: 130, h: 200 }, { x: 600, y: 150, w: 90, h: 90 }, { x: 180, y: 500, w: 60, h: 60 }, { x: 560, y: 470, w: 200, h: 130 }]) {
  const A = await app.renderer.readMaps({ scale }), o = {};
  for (const r of rects) { const B = await app.renderer.readMaps({ scale, rect: r }), q = {}; for (const k of ['height', 'lit', 'normal']) { const n = k === 'height' ? 1 : 4, a = A[k].data || A[k], b = B[k].data || B[k]; let mx = 0, bad = 0; for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) for (let i = 0; i < n; i++) { const e = Math.abs(a[((y + r.y * scale) * A.w + x + r.x * scale) * n + i] - b[(y * B.w + x) * n + i]); if (e > (n > 1 ? 2 : .05)) bad++; mx = Math.max(mx, e); } q[k] = [+mx.toFixed(3), bad]; } o[Object.values(r)] = q; } return o;
}
const state = () => { const st = app.renderer.stage, G = app.renderer.gl, b = new Float32Array(st.w * st.h * 4), t = G.take(st.w, st.h, 'state'); G.pass(G.program('copy'), [t], { uT: st.F[0] }); G.gl.readPixels(0, 0, st.w, st.h, G.gl.RGBA, G.gl.FLOAT, b); G.give(t); return b; };
/** change things at random, then compare the picture with one built afresh, beds included */
export function drift(steps = 40, seed = 5) {
  let q = seed; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647, S = app.store, out = { worst: 0, off: 0, steps, at: [] };
  for (let i = 0; i < steps; i++) {
    S.update('x' + i, d => { const L = d.layers[Math.floor(rnd() * d.layers.length)], n = L.items.length, it = L.items[Math.floor(rnd() * n)], k = Math.floor(rnd() * 6); if (!it) return; if (k < 2) { it.x += (rnd() - .5) * 120; it.y += (rnd() - .5) * 120; } else if (k === 2) { it.surface.follow = [0, .5, 1][Math.floor(rnd() * 3)]; } else if (k === 3) { L.items.splice(L.items.indexOf(it), 1); L.items.splice(Math.floor(rnd() * n), 0, it); } else if (k === 4) it.visible = !it.visible; else L.follow = [0, .5, 1][Math.floor(rnd() * 3)]; });
    app.frame(); const a = state(), st = app.renderer.stage; st.beds.forEach((b, key) => { st.stale.add(key); }); st.mark('build', st.all); app.frame(); const b = state(); let mx = 0, n = 0; for (let j = 0; j < a.length; j++) { const e = Math.abs(a[j] - b[j]); if (e > mx) mx = e; if (e > .05) n++; } out.worst = Math.max(out.worst, mx); out.off += n; if (n) out.at.push([i, n, +mx.toFixed(2)]);
  } return out;
}
/** ms for a frame in which the item `name` is moved, and for one that builds everything */
export async function cost(name) {
  const R = app.renderer, id = app.store.doc.layers.flatMap(l => l.items).find(i => i.name === name).id, med = a => +a.sort((x, y) => x - y)[a.length >> 1].toFixed(1), a = [], b = [], n0 = R.stage.made || 0;
  for (let i = 0; i < 16; i++) a.push(await R.timed(() => { app.store.update('m', d => { d.layers.flatMap(l => l.items).find(x => x.id === id).x += i % 2 ? 3 : -3; }); app.frame(); })); const n1 = R.stage.made || 0;
  for (let i = 0; i < 9; i++) b.push(await R.timed(() => { if (R.stage.beds) R.stage.beds.forEach((_, k) => R.stage.stale.add(k)); R.stage.mark('build', R.stage.all); app.frame(); })); return { move: med(a), bedsPerMove: (n1 - n0) / 16, all: med(b), beds: R.stage.beds ? R.stage.beds.size : 0 };
}
/** show pictures side by side over the page (for looking): list of [title, readMaps options or a function that gives them] */
export async function show(list, R = app.renderer, width = 1200) {
  let el = document.getElementById('follow-look'); if (el) el.remove(); el = document.createElement('div'); el.id = 'follow-look'; el.style.cssText = 'position:fixed;inset:0;z-index:999;background:#222;overflow:auto;display:flex;flex-wrap:wrap;gap:6px;color:#fff;font:12px sans-serif'; document.body.append(el);
  for (const [title, q, pre] of list) { if (pre) await pre(); const kind = q.kind || 'lit', m = await R.readMaps({ background: true, maps: [kind], ...q }), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = m.w; c.height = m.h; c.style.width = (q.show || Math.floor(width / list.length) - 8) + 'px';
    let im = m[kind]; if (kind === 'height') { im = new ImageData(m.w, m.h); let t = 1; for (const v of m.height) t = Math.max(t, v); m.height.forEach((v, i) => { im.data.set([v / t * 255, v / t * 255, v / t * 255, 255], i * 4); }); } x.putImageData(im, 0, 0); const d = document.createElement('div'); d.append(title, document.createElement('br'), c); el.append(d); }
}
