// Baked paint must look like the live blobs it was made of. From the console (?manual&fresh&nocache&mods=render):
//   const B = await import('/claycraft/dev/render-bake-test.js'); await B.all()
const MAPS = ['lit', 'albedo', 'height', 'sdf'];
export const rng = (q = 7) => () => (q = q * 16807 % 2147483647) / 2147483647;
const COLS = [[200, 60, 40], [240, 200, 60], [60, 120, 200], [94, 54, 29], [70, 160, 90]];
/** One paint item: strokes in several colours that cross, fat blobs, and loose droplets. o: item fields; minR leaves out smaller blobs */
export function scene(n = 4000, o = {}, minR = 0) {
  const D = app.doc, P = app.particles, d = D.newDoc(), it = D.newItem('paint', { material: d.materials[0].id, surface: { height: 18 }, x: 640, y: 360, ...o }), s = P.growPaint(P.newPaintSet(), n), R = rng(); d.layers[0].items.push(it);
  const add = (x, y, r, c) => { if (r < minR) return; const j = s.n++; s.x[j] = x; s.y[j] = y; s.r[j] = r; s.seed[j] = R(); s.cr[j] = c[0]; s.cg[j] = c[1]; s.cb[j] = c[2]; };
  for (let i = 0; i < n; i++) { const k = Math.floor(i / n * 10), t = i / n * 10 - k, c = COLS[k % 5], u = R();
    if (u < .15) add((R() - .5) * 640, (R() - .5) * 360, 1.5 + R() * 4, COLS[Math.floor(R() * 5)]);
    else { const a = k * .7, l = (t - .5) * 560, w = 6 + k * 2; add(Math.cos(a) * l + (R() - .5) * w * 2, Math.sin(a) * l * .6 + Math.sin(t * 9) * 30 + (R() - .5) * w * 2, k % 3 ? 2 + R() * 6 : 4 + R() * 21, c); } }
  app.store.load(d, new Map([[it.id, s]])); app.frame(); return it.id;
}
export const read = (scale = 1, o = {}) => app.renderer.readMaps({ scale, maps: MAPS, shadow: false, ...o });
/** Bake `part` of the set blobs; undoable */
export function bake(id, part = 1) { const st = app.store; st.checkpointPaint('Bake', [id]); const s = st.paint.get(id), n = app.particles.bakeBlobs(s, Math.ceil(s.n * part)); st.touchPaint(id); app.frame(); return n; }
export function compare(a, b) {
  const o = {}, n = a.w * a.h, r = v => +v.toFixed(4);
  for (const k of ['albedo', 'lit']) { let e = 0, m = 0, mx = 0, big = 0; for (let i = 0; i < n; i++) if (a[k].data[i * 4 + 3] > 0 || b[k].data[i * 4 + 3] > 0) { m++; let q = 0; for (let c = 0; c < 3; c++) q += Math.abs(a[k].data[i * 4 + c] - b[k].data[i * 4 + c]) / 3; e += q; if (q > mx) mx = q; if (q > 8) big++; } o[k] = { mean: r(e / m), max: r(mx), over8: r(big / m * 100) + '%' }; }
  let top = 0, e = 0, mx = 0, m = 0, over = 0; for (let i = 0; i < n; i++) { if (a.height[i] > top) top = a.height[i]; if (a.height[i] > 0 || b.height[i] > 0) { const q = Math.abs(a.height[i] - b.height[i]); m++; e += q; if (q > mx) mx = q; } } for (let i = 0; i < n; i++) if (Math.abs(a.height[i] - b.height[i]) > top * .02) over++;
  o.height = { top: r(top), mean: r(e / m / top * 100) + '%', max: r(mx / top * 100) + '%', over2: r(over / m * 100) + '%' };
  // how far the edge moved: at every crossing of one, the other's distance there
  let s = 0, c = 0, sm = 0, far = 0; const see = (A, B) => { for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w - 1; x++) { const i = y * a.w + x, u = A[i], v = A[i + 1]; if ((u < 0) === (v < 0)) continue; const t = u / (u - v), q = Math.abs(B[i] + (B[i + 1] - B[i]) * t); s += q; c++; if (q > sm) sm = q; if (q > .75) far++; } }; see(a.sdf, b.sdf); see(b.sdf, a.sdf);
  o.edge = { mean: r(s / c), max: r(sm), over075: far + ' of ' + c }; return o;
}
/** Mean lit difference right at the tile borders against elsewhere, for an item that is neither turned nor scaled. */
export function seams(a, b, id) {
  const it = app.store.item(id).item, res = app.store.paint.get(id).baked.res, step = 64 / res, S = a.scale; let e0 = 0, n0 = 0, e1 = 0, n1 = 0;
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const i = (y * a.w + x) * 4; if (!a.lit.data[i + 3]) continue; const q = [((x + .5) / S - it.x) / step, ((y + .5) / S - it.y) / step].map(v => Math.abs(v - Math.round(v)) * step), d = Math.abs(a.lit.data[i] - b.lit.data[i]) + Math.abs(a.lit.data[i + 1] - b.lit.data[i + 1]) + Math.abs(a.lit.data[i + 2] - b.lit.data[i + 2]); if (Math.min(...q) < 1) { e0 += d / 3; n0++; } else { e1 += d / 3; n1++; } }
  return { atBorders: +(e0 / n0).toFixed(4), elsewhere: +(e1 / n1).toFixed(4) };
}
export async function run(over, scale, minR, n) {
  const id = scene(n, over, minR), st = app.store, o = {}, a = await read(scale); o.res = null;
  bake(id, .5); const h = await read(scale); o.half = compare(a, h); o.res = st.paint.get(id).baked.res; bake(id, 1); const b = await read(scale); o.all = compare(a, b); o.left = st.paint.get(id).n; if (!over || !over.rot) o.seams = seams(a, b, id);
  st.undo(); app.frame(); o.undo1 = compare(h, await read(scale)).lit.max; st.undo(); app.frame(); o.undo2 = compare(a, await read(scale)).lit.max; o.unbaked = st.paint.get(id).baked === null; o.err = app.renderer.gl.gl.getError(); return o;
}
export async function all() { const T = { rot: 30, scale: 1.7 }; return { plain: await run({}, 1, 0), big: await run({}, 1, 3), turned2: await run(T, 2, 0), turned2big: await run(T, 2, 3) }; }

/** The viewport follows a set step by step; what it ends with must equal one made afresh. Paint, bake in slices, erase both, run wet, undo. */
export async function incremental(soft = 0) {
  const P = app.particles, F = app.field, id = scene(1500, { surface: { height: 18, soft }, rot: 20 }), st = app.store, R = rng(3), G = app.renderer.gl, out = {};
  const view = () => { const s = app.renderer.stage, b = new Float32Array(s.w * s.h * 4), t = G.take(s.w, s.h, 'state'); G.pass(G.program('copy'), [t], { uT: s.F[0] }); G.gl.readPixels(0, 0, s.w, s.h, G.gl.RGBA, G.gl.FLOAT, b); G.give(t); return b; };
  const check = name => { app.frame(); const a = view(), k = st.item(id).item.rot; for (const v of [k + 7, k]) { st.update('r', d => { d.layers[0].items[0].rot = v; }); app.frame(); } const b = view(); let mx = 0, n = 0; for (let i = 0; i < a.length; i++) { const e = Math.abs(a[i] - b[i]); if (e > mx) mx = e; if (e > .05) n++; } out[name] = [+mx.toFixed(4), n]; };
  const paint = n => { const s = P.growPaint(st.paint.get(id), n); for (let i = 0; i < n; i++) { const j = s.n++, c = COLS[i % 5]; s.x[j] = (R() - .5) * 700; s.y[j] = (R() - .5) * 300; s.r[j] = 3 + R() * 6; s.life[j] = i % 9 ? 0 : 1; s.cr[j] = c[0]; s.cg[j] = c[1]; s.cb[j] = c[2]; } };
  for (let k = 0; k < 8; k++) { paint(40); P.bakeBlobs(st.paint.get(id), 90); st.touchPaint(id); app.frame(); } check('slices');
  const s = st.paint.get(id); for (let k = 0; k < 6; k++) { F.eraseField(s.baked, -200 + k * 40, -80, -160 + k * 40, 60, 60); for (let i = s.n - 1; i >= 0; i--) if (Math.hypot(s.x[i] + 180 - k * 40, s.y[i]) < 30) P.removeParticle(s, i); st.touchPaint(id); app.frame(); } check('erase');
  for (let k = 0; k < 5; k++) { for (let i = 0; i < s.n; i++) if (s.life[i] > 0) s.y[i] += 1.5; st.touchPaint(id); app.frame(); } check('wet');
  st.checkpointPaint('far', [id]); F.stampBlob(s.baked, 420, 10, 30, 200, 20, 200); F.stampBlob(s.baked, -430, -180, 20, 20, 200, 200); st.touchPaint(id); check('grow'); for (let k = 0; k < 3; k++) st.undo(); check('undo');
  s && st.checkpointPaint('clear', [id]); st.paint.get(id).baked = null; st.touchPaint(id); check('null'); for (let k = 0; k < 3; k++) st.undo(); check('back'); out.records = [...app.renderer.maps.baked.recs.values()].map(r => [r.key.split(':')[1], r.users, r.C.w, r.C.h].join()); st.load(app.doc.newDoc()); app.frame(); out.after = app.renderer.maps.baked.recs.size; out.err = G.gl.getError(); return out;
}
export async function soft(px = 12) { const id = scene(3000, { surface: { height: 18, soft: px } }), a = await read(1); bake(id); const b = await read(1), o = { soft: px, vsLive: compare(a, b) }; app.store.update('s', d => { d.layers[0].items[0].surface.soft = 0; }); app.frame(); o.vsHard = compare(b, await read(1)).edge; return o; }
/** ms: what a frame costs when baking a slice, and what a full rebuild costs */
export async function cost(n = 30000) {
  const id = scene(n), st = app.store, R = app.renderer, o = {}, t = async fn => +(await R.timed(fn)).toFixed(1); app.frame(); o.slices = []; for (let k = 0; k < 6; k++) { app.particles.bakeBlobs(st.paint.get(id), 500); st.touchPaint(id); o.slices.push(await t(() => app.frame())); }
  o.paintOnly = await t(() => { const s = app.particles.growPaint(st.paint.get(id), 20); for (let i = 0; i < 20; i++) { const j = s.n++; s.x[j] = i * 9; s.y[j] = 5; s.r[j] = 6; s.life[j] = 0; } st.touchPaint(id); app.frame(); });
  { const q = performance.now(); app.particles.bakeBlobs(st.paint.get(id), 500); o.bakeCpu = +(performance.now() - q).toFixed(1); st.touchPaint(id); await R.timed(() => {}); const q2 = performance.now(); app.frame(); o.frameJs = +(performance.now() - q2).toFixed(1); }
  o.bakeRest = await t(() => { app.particles.bakeBlobs(st.paint.get(id)); st.touchPaint(id); app.frame(); }); o.rotate = await t(() => { st.update('r', d => { d.layers[0].items[0].rot += 5; }); app.frame(); }); o.mb = R.gl.bytes / 1e6 | 0; return o;
}
/** side by side pictures to look at: n item copies, left live, right baked */
export function pair(over = {}, n = 1500) { const id = scene(n, { x: 320, y: 360, scale: .9, ...over }), D = app.doc, d = structuredClone(app.store.doc), P = app.particles, a = P.clonePaint(app.store.paint.get(id)), b = P.clonePaint(a), it = D.newItem('paint', { ...d.layers[0].items[0], id: undefined, x: 960 }); P.bakeBlobs(b); d.layers[0].items.push(it); app.store.load(d, new Map([[id, a], [it.id, b]])); app.frame(); return it.id; }
