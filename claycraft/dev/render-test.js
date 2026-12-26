// scratch helpers for testing the renderer from the console: const T = await import('/claycraft/dev/render-test.js')
export function big() { const v = app.els.viewport; v.style.cssText = 'position:fixed;inset:0;z-index:99'; app.frame(); app.fitView(4); app.frame(); }
export function look(x, y, w) { const [a, b] = app.viewSize(), zoom = a / w; app.store.setUI({ view: { zoom, x, y } }); app.frame(); }
export const N = (x, y, c = 0, ix = 0, iy = 0) => ({ x, y, ix, iy, ox: -ix, oy: -iy, c, w: 1 });
export const rect = (w, h) => ({ closed: true, nodes: [N(-w, -h, 1), N(w, -h, 1), N(w, h, 1), N(-w, h, 1)] });
export const disc = r => ({ closed: true, nodes: [N(r, 0, 0, 0, -r * .5523), N(0, r, 0, r * .5523, 0), N(-r, 0, 0, 0, r * .5523), N(0, -r, 0, -r * .5523, 0)] });
export const line = pts => ({ closed: false, nodes: pts.map(p => N(...p)) });
/** items: [layerIndex, type, over] */
export function scene(items, layers = [{}], mats = null, more) {
  const D = app.doc, d = D.newDoc(); if (mats) d.materials = mats;
  d.layers = layers.map((l, i) => D.newLayer('L' + i, l)); for (const [l, type, o] of items) d.layers[l].items.push(D.newItem(type, { material: d.materials[o.m || 0].id, ...o })); if (more) more(d); app.store.load(d); app.frame(); return d;
}
export async function time(fn, n = 12) { const a = []; for (let i = 0; i < n; i++) a.push(await app.renderer.timed(() => fn(i), 1)); a.sort((x, y) => x - y); return n < 3 ? +a[0].toFixed(1) : `min ${a[0].toFixed(1)} median ${a[n >> 1].toFixed(1)}`; }
export const timings = async () => {
  const st = app.store, o = {}; const drag = name => { const id = st.doc.layers.flatMap(l => l.items).find(i => i.name === name).id; return i => { app.cmd.editItems([id], 'x', it => { it.x += i % 2 ? 7 : -7; }, { coalesce: 'd' }); app.frame(); }; };
  const node = name => { const id = st.doc.layers.flatMap(l => l.items).find(i => i.name === name).id; return i => { app.cmd.editItems([id], 'x', it => { it.paths[0].nodes[1].x += i % 2 ? 9 : -9; }, { coalesce: 'n' }); app.frame(); }; };
  o.update_js_only = (() => { const t = performance.now(); for (let i = 0; i < 10; i++) st.update('a', d => { d.lights[0].x += i % 2 ? 1 : -1; }, { coalesce: 'zz' }); return (performance.now() - t) / 10; })();
  for (const n of ['Pink tile', 'Plum blob', 'Swirl', 'Slab', 'Splat']) o['drag ' + n] = await time(drag(n)); for (const n of ['Plum blob', 'Swirl', 'Slab']) o['node ' + n] = await time(node(n));
  o.light = await time(i => { st.update('l', d => { d.lights[0].x += i % 2 ? 9 : -9; }, { coalesce: 'l' }); app.frame(); }); o.power = await time(i => { st.update('l', d => { d.lights[0].power += i % 2 ? .1 : -.1; }, { coalesce: 'l' }); app.frame(); });
  o.material = await time(i => { st.update('m', d => { d.materials[0].rough = i % 2 ? .4 : .8; }, { coalesce: 'm' }); app.frame(); }); o.pan = await time(i => { st.setUI({ view: { x: st.ui.view.x + (i % 2 ? 5 : -5) } }); app.frame(); }); o.idle = await time(() => app.frame()); return o;
};
export function specGrid() { // rows: bevel, round, fuse, cuts
  const it = [], O = (x, y, p, s, o = {}) => it.push([o.L || 0, 'outline', { x, y, paths: p, surface: { height: 26, bevel: null, round: 1, fuse: 0, soft: 0, ...s }, m: 2, ...o }]);
  [[null, 1], [30, 1], [10, 1], [0, 1], [null, 0], [30, 0], [10, 0]].forEach(([b, r], i) => O(90 + i * 180, 90, [rect(70, 55)], { bevel: b, round: r }));
  [0, 8, 20, 40].forEach((f, i) => { O(90 + i * 260, 260, [disc(60)], { fuse: f }); O(180 + i * 260, 270, [disc(50)], { fuse: f }, { m: i % 2 ? 0 : 2 }); });
  O(1120, 260, [rect(60, 50)], { soft: 0, bevel: 12 }); O(1220, 260, [rect(30, 50)], { soft: 25, bevel: 12 });
  [[8, 0, 14], [20, 10, 14], [26, 10, 14], [60, 10, 14], [60, 10, null], [20, 0, 0]].forEach(([h, f, b], i) => { O(90 + i * 180, 440, [rect(75, 60)], { bevel: 14, height: 26 }, { m: 1 }); O(90 + i * 180, 440, [disc(38)], { height: h, fuse: f, bevel: b }, { op: 'subtract' }); });
  it.push([0, 'tube', { x: 90, y: 620, width: 40, caps: 'round', m: 3, paths: [line([[-60, 30], [0, -40], [60, 30]])], surface: { height: 24, bevel: null, round: 1, fuse: 0 } }]);
  it.push([0, 'tube', { x: 270, y: 620, width: 40, caps: 'flat', m: 3, paths: [line([[-60, 0], [60, 0]])], surface: { height: 24, bevel: null, round: 1, fuse: 0 } }]);
  it.push([0, 'tube', { x: 450, y: 620, width: 40, caps: 'taper', m: 3, paths: [line([[-70, 0], [70, 0]])], surface: { height: 24, bevel: null, round: 1, fuse: 0 } }]);
  it.push([0, 'tube', { x: 630, y: 620, width: 30, caps: 'round', m: 3, paths: [{ closed: false, nodes: [N(-70, 40, 0, -40, -10), N(40, -30, 0, 40, 60), N(-40, -30, 0, 40, -60), N(70, 40, 0, -40, 10)] }], surface: { height: 24, bevel: null, round: 1, fuse: 0 } }]);
  O(820, 620, [rect(80, 60)], { bevel: 10, height: 20 }, { m: 1 }); O(1020, 620, [rect(80, 60)], { bevel: 10, height: 20 }, { m: 1 }); O(1200, 620, [rect(60, 60)], { bevel: 10, height: 20 }, { m: 1 });
  O(820, 620, [disc(36)], { height: 12 }, { L: 1 }); O(1020, 620, [disc(36)], { height: 12 }, { L: 2 }); O(1200, 620, [disc(36)], { height: 12 }, { L: 3 });
  return scene(it, [{}, {}, { z: 25 }, { z: 6, fuse: 24 }]);
}
export function materials(sx = 1) { // columns: the kinds
  const D = app.doc, kinds = D.MATERIAL_KINDS, cols = ['#7a3f8c', '#d8743c', '#1f9d9c'], mats = [], it = [];
  cols.forEach((c, r) => kinds.forEach(k => mats.push(D.newMaterial(k, c, k))));
  cols.forEach((c, r) => kinds.forEach((k, i) => it.push([0, 'outline', { m: r * kinds.length + i, x: 140 + i * 250, y: 130 + r * 230, paths: [r === 1 ? rect(95, 75) : disc(95)], surface: { height: 45, bevel: r === 1 ? 26 : null, round: 1, fuse: 0, soft: r === 1 ? 14 : 0 } }])));
  return scene(it, [{}], mats);
}
export async function row(x, y, w, scale = 1, o = {}) { const m = await app.renderer.readMaps({ rect: { x, y, w, h: 1 }, scale, ...o }), f = a => [...Array(m.w)].map((_, i) => [...a.data.slice(i * 4, i * 4 + 4)].join(' ')); return [...Array(m.w)].map((_, i) => `h ${m.height[i].toFixed(2)} sdf ${m.sdf[i].toFixed(2)} lit ${f(m.lit)[i]} n ${f(m.normal)[i]} a ${f(m.albedo)[i]}`); }
export async function pic(w, h, fn) { const c = new OffscreenCanvas(w, h), x = c.getContext('2d'); fn(x, w, h); const b = await c.convertToBlob(), u = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); return app.store.addAsset(u, 'test'); }
export const checker = (x, w, h) => { for (let j = 0; j < 8; j++) for (let i = 0; i < 12; i++) { x.fillStyle = `hsl(${i * 30} 60% ${35 + j * 6}%)`; x.fillRect(i * w / 12, j * h / 8, w / 12, h / 8); } x.fillStyle = '#fff'; x.font = '80px sans-serif'; x.fillText('TOP LEFT', 20, 90); };
export async function demo() { const d = (await import('/claycraft/js/core/demo.js')).demoDoc(); app.store.load(d.doc, d.paint); app.fitView(4); app.frame(); }
export const set = fn => { app.store.update('t', fn); app.frame(); };
export async function settle() { const n = app.renderer.stats.fine, ts = []; app.frame(); await new Promise(r => setTimeout(r, 460)); for (let i = 0; i < 60 && app.renderer.animating; i++) { ts.push(+(await time(() => app.frame(), 1)).toFixed(1)); } return { fine: app.renderer.stats.fine - n, frames: ts, animating: app.renderer.animating, err: app.renderer.gl.gl.getError(), mb: app.renderer.gl.bytes / 1e6 | 0 }; }
export async function verify() {
  await demo(); const R = app.renderer, o = {}, m = await R.readMaps(), at = (a, x, y, n = 1) => n === 1 ? +a[y * m.w + x].toFixed(3) : [...a.data.slice((y * m.w + x) * 4, (y * m.w + x) * 4 + 4)];
  o.size = [m.w, m.h, m.scale, m.rect]; o.tileCentre = at(m.height, 900, 340); o.tileNoSwirl = at((await R.readMaps({ layers: [app.store.doc.layers[0].id] })).height, 900, 300);
  o.outside = { h: at(m.height, 50, 50), alb: at(m.albedo, 50, 50, 4), sdf: at(m.sdf, 50, 50), lit: at(m.lit, 50, 50, 4) }; o.slabEdge = [215, 218, 219, 220, 221, 222, 225, 240].map(x => [x + .5, at(m.sdf, x, 300), at(m.albedo, x, 300, 4)[3]]);
  o.shadowPixel = at(m.lit, 1068, 500, 4); const ns = await R.readMaps({ shadow: false, maps: ['lit'] }); o.noShadow = at(ns.lit, 1068, 500, 4); const bg = await R.readMaps({ background: true, maps: ['lit'] }); o.withBg = at(bg.lit, 50, 50, 4); o.keys = Object.keys(bg);
  const s2 = await R.readMaps({ scale: 2, rect: { x: 800, y: 200, w: 200, h: 200 } }); o.half = [s2.w, s2.h]; let e = 0, n = 0, c = 0; for (let y = 0; y < 200; y += 3) for (let x = 0; x < 200; x += 3) { const a = m.height[(200 + y) * m.w + 800 + x], i = y * 2 * s2.w + x * 2, b = (s2.height[i] + s2.height[i + 1] + s2.height[i + s2.w] + s2.height[i + s2.w + 1]) / 4; e += Math.abs(a - b); n++; for (let k = 0; k < 3; k++) c += Math.abs(m.lit.data[((200 + y) * m.w + 800 + x) * 4 + k] - s2.lit.data[i * 4 + k]) / 3; } o.scale2 = { meanHeightDiff: e / n, meanColourDiff: c / n };
  const it = app.store.doc.layers[0].items.find(i => i.name === 'Pink tile'); const only = await R.readMaps({ items: [it.id], detail: false }); o.itemOnly = [at(only.height, 900, 300), at(only.height, 300, 300), at(only.normal, 900, 300, 4), at(only.sdf, 900, 300)];
  let mx = 0; for (const v of only.height) mx = Math.max(mx, v); o.itemMax = mx;
  const t = performance.now(); const big = await R.readMaps({ scale: 3 }); o.scale3 = [big.w, big.h, Math.round(performance.now() - t) + ' ms']; let d = 0; for (let y = 5; y < 715; y += 7) for (let x = 3; x < 1277; x += 7) { const a = (y * 3 + 1) * big.w + x * 3 + 1; d = Math.max(d, Math.abs(big.sdf[a] - m.sdf[y * m.w + x])); } o.sdfScaleDiff = d;
  o.err = R.gl.gl.getError(); o.mb = R.gl.bytes / 1e6 | 0; const st = R.stats.skipped; app.frame(); app.frame(); o.skipped = R.stats.skipped - st; return o;
}
export async function seams() { const m = await app.renderer.readMaps({ scale: 3, background: true, maps: ['lit', 'height'] }), dif = x => { let s = 0; for (let y = 0; y < m.h; y++) for (let k = 0; k < 3; k++) s += Math.abs(m.lit.data[(y * m.w + x) * 4 + k] - m.lit.data[(y * m.w + x + 1) * 4 + k]); return +(s / m.h / 3).toFixed(3); }; const st = Math.floor(Math.sqrt(4.2e6)) - 2 * 228; return { st, at: [st - 40, st - 3, st - 2, st - 1, st, st + 1, st + 40].map(x => [x, dif(x)]) }; }
export async function paintTest(n = 80000) {
  const D = app.doc, P = app.particles, o = {}; const it = D.newItem('paint', { name: 'P', surface: { height: 18 }, material: app.store.doc.materials[0].id }), d = D.newDoc(); d.layers[0].items.push(it); const s = P.growPaint(P.newPaintSet(), n);
  const R = (() => { let q = 5; return () => (q = q * 16807 % 2147483647) / 2147483647; })(), cols = [[200, 60, 40], [240, 200, 60], [60, 120, 200], [94, 54, 29]];
  for (let i = 0; i < n; i++) { const j = s.n++, c = cols[Math.floor(i / n * 4)], a = R() * 6.28, r = Math.sqrt(R()) * 300; s.x[j] = 640 + Math.cos(a) * r * 1.8; s.y[j] = 360 + Math.sin(a) * r; s.r[j] = 3 + R() * 7; s.seed[j] = R(); s.life[j] = i > n - 300 ? 3 : 0; s.cr[j] = c[0]; s.cg[j] = c[1]; s.cb[j] = c[2]; }
  o.first = await time(() => { app.store.load(d, new Map([[it.id, s]])); app.frame(); }, 1); const W = [...Array(300)].map((_, i) => n - 300 + i);
  o.run300 = await time(() => { for (const i of W) s.y[i] += .7; app.store.touchPaint(it.id); app.frame(); }, 10);
  o.dry = await time(() => { for (const i of W) s.life[i] = 0; app.store.touchPaint(it.id); app.frame(); }, 1);
  o.erase = await time(() => { for (let i = s.n - 1; i >= 0; i--) if (Math.hypot(s.x[i] - 640, s.y[i] - 360) < 40) P.removeParticle(s, i); app.store.touchPaint(it.id); app.frame(); }, 1); return o;
}
/** the same picture built bit by bit and at once must agree */
export async function incremental() {
  const D = app.doc, P = app.particles, it = D.newItem('paint', { surface: { height: 18 } }), d = D.newDoc(); d.layers[0].items.push(it); const s = P.newPaintSet(); app.store.load(d, new Map([[it.id, s]])); app.frame(); let q = 9; const R = () => (q = q * 16807 % 2147483647) / 2147483647;
  for (let k = 0; k < 40; k++) { for (let i = 0; i < 25; i++) { P.growPaint(s, 1); const j = s.n++; s.x[j] = 300 + k * 15 + R() * 60; s.y[j] = 300 + R() * 90; s.r[j] = 3 + R() * 8; s.life[j] = k % 3 ? .5 : 0; s.cr[j] = 200; s.cg[j] = 90; s.cb[j] = 30; } if (k % 4 === 3) for (let i = 0; i < s.n; i++) s.life[i] = 0; if (k % 7 === 6) for (let i = s.n - 1; i > 0; i -= 9) P.removeParticle(s, i); for (let i = 0; i < s.n; i++) if (s.life[i] > 0) s.y[i] += 2; app.store.touchPaint(it.id); app.frame(); }
  const st = app.renderer.stage, G = app.renderer.gl, read = () => { const b = new Float32Array(st.w * st.h * 4), t = G.take(st.w, st.h, 'state'); G.pass(G.program('copy'), [t], { uT: st.F[0] }); G.gl.readPixels(0, 0, st.w, st.h, G.gl.RGBA, G.gl.FLOAT, b); G.give(t); return b; }, a = read();
  app.store.update('x', x => { x.layers[0].items[0].scale = 1.001; }); app.frame(); app.store.update('x', x => { x.layers[0].items[0].scale = 1; }); app.frame(); const b = read(); let mx = 0, n = 0; for (let i = 0; i < a.length; i++) { const e = Math.abs(a[i] - b[i]); if (e > mx) mx = e; if (e > .05) n++; } return { maxDiff: mx, texelsOff: n, blobs: s.n };
}
/** left: strokes of different colours, thin and thick; top row dry, bottom row wet */
export function strokes() {
  const D = app.doc, P = app.particles, d = D.newDoc(), s = P.newPaintSet(), it = D.newItem('paint', { surface: { height: 18 }, material: d.materials[3].id }); d.layers[0].items.push(it); let q = 3; const R = () => (q = q * 16807 % 2147483647) / 2147483647;
  const add = (x, y, r, c, w) => { P.growPaint(s, 1); const j = s.n++; s.x[j] = x; s.y[j] = y; s.r[j] = r; s.life[j] = w ? 3 : 0; s.cr[j] = c[0]; s.cg[j] = c[1]; s.cb[j] = c[2]; s.seed[j] = R(); };
  [0, 1].forEach(w => { [[[94, 54, 29], 14, 3], [[210, 50, 60], 10, 1], [[240, 200, 70], 8, 1], [[50, 110, 190], 12, 2]].forEach(([c, r, n], k) => { for (let i = 0; i < 90 * n; i++) { const t = i / 90 / n; add(80 + t * 1100, 90 + w * 340 + k * 55 + Math.sin(t * 9 + k) * 40 + (R() - .5) * r * 2, r * (.6 + R() * .6), c, w); } }); for (let i = 0; i < 60; i++) add(80 + R() * 1100, 60 + w * 340 + R() * 290, 1 + R() * 4, [94, 54, 29], w); });
  app.store.load(d, new Map([[it.id, s]])); app.fitView(4); app.frame();
}
export async function tiling(scale = 2) {
  await demo(); app.store.update('x', d => { d.layers[1].fuse = 10; }); const c = { w: 1280, h: 720 }, A = await app.renderer.readMaps({ scale }), o = {};
  for (const r of [{ x: 0, y: 0, w: 640, h: 360 }, { x: 640, y: 100, w: 333, h: 401 }, { x: 201, y: 257, w: 500, h: 300 }, { x: 900, y: 420, w: 380, h: 300 }]) { const B = await app.renderer.readMaps({ scale, rect: r }), q = {};
    for (const k of ['lit', 'albedo', 'normal', 'material', 'height', 'sdf']) { const n = k === 'height' || k === 'sdf' ? 1 : 4, a = n === 1 ? A[k] : A[k].data, b = n === 1 ? B[k] : B[k].data; let mx = 0, bad = 0; for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) for (let i = 0; i < n; i++) { const e = Math.abs(a[((y + r.y * scale) * A.w + x + r.x * scale) * n + i] - b[(y * B.w + x) * n + i]); if (e > 0) bad++; if (e > mx) mx = e; } q[k] = [+mx.toFixed(4), +(bad / b.length * 100).toFixed(3) + '%']; } o[[r.x, r.y, r.w, r.h]] = q; }
  return o;
}
export async function under() { await demo(); const m = await app.renderer.readMaps({ maps: ['lit'] }); return [290, 295, 299, 300, 301, 305, 310, 340].map(x => m.lit.data[(120 * m.w + x) * 4 + 3]); }

/** Shapes on shapes in ONE layer. op of the small ones; cut = a subtract above everything */
export function rests(op = 'over', cut = false, fuse) {
  const it = [], sf = fuse == null ? {} : { surface: { fuse } }, O = (x, y, p, o = {}, type = 'outline') => it.push([0, type, { x, y, paths: p, ...o }]);
  O(230, 200, [disc(150)]); O(230, 200, [disc(45)], { op, m: 2, ...sf }); O(200, 190, [disc(14)], { op, m: 3, ...sf });       // an eye on a face, a pupil on the eye
  O(640, 200, [rect(170, 110)]); O(640, 200, [line([[-120, 40], [0, -50], [120, 40]])], { op, m: 3, width: 30, ...sf }, 'tube'); // a coil on a slab
  O(1050, 200, [disc(130)]); O(1160, 200, [disc(60)], { op, m: 4, ...sf });                                                   // half over the edge
  O(230, 530, [rect(150, 110)], { surface: { height: 22, bevel: 10, fuse: 6 } }); O(230, 530, [rect(50, 40)], { op, m: 2, surface: { height: 22, bevel: 10, fuse: fuse ?? 6 } }); // flat tops: 22 + 22
  O(640, 530, [disc(130)], { m: 1 }); O(560, 500, [disc(40)], { op, m: 4, ...sf }); O(700, 500, [disc(40)], { op, m: 4, ...sf });
  O(1050, 530, [rect(160, 100)], { m: 1, surface: { height: 22, bevel: 12, fuse: 0 } }); [0, 6, 14, 24].forEach((f, i) => O(930 + i * 85, 530, [disc(26)], { op, m: 2, surface: { height: 22, fuse: f } }));
  if (cut) { O(230, 245, [disc(22)], { op: 'subtract', surface: { height: 90, bevel: 6, fuse: 2 } }); O(270, 530, [rect(26, 26)], { op: 'subtract', surface: { height: 12, bevel: 4, fuse: 2 } }); O(640, 150, [disc(24)], { op: 'subtract', surface: { height: 90, bevel: 6, fuse: 2 } }); }
  scene(it); app.fitView(4); app.frame();
}
export async function heights(pts, o = {}) { const m = await app.renderer.readMaps({ maps: ['height', 'sdf', 'albedo'], ...o }); return pts.map(([x, y]) => { const i = y * m.w + x; return [x, y, +m.height[i].toFixed(2), +m.sdf[i].toFixed(1), [...m.albedo.data.slice(i * 4, i * 4 + 4)].join()]; }); }
/** drag items about, then compare the picture with one built afresh */
export async function drift(steps = 12) {
  const R = app.renderer, G = R.gl, ids = app.store.doc.layers.flatMap(l => l.items.map(i => i.id)); let q = 5; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647;
  const read = () => { const st = R.stage, b = new Float32Array(st.w * st.h * 4), t = G.take(st.w, st.h, 'state'); G.pass(G.program('copy'), [t], { uT: st.F[0] }); G.gl.readPixels(0, 0, st.w, st.h, G.gl.RGBA, G.gl.FLOAT, b); G.give(t); return b; };
  for (let i = 0; i < steps; i++) { const id = ids[Math.floor(rnd() * ids.length)], dx = (rnd() - .5) * 60, dy = (rnd() - .5) * 60; app.cmd.editItems([id], 'x', it => { it.x += dx; it.y += dy; if (it.type !== 'paint' && it.op !== 'subtract' && i % 5 === 4) it.op = it.op === 'over' ? 'add' : 'over'; }, {}); app.frame(); }
  const a = read(), d = app.store.doc; R.stage.mark('build', R.stage.all); app.frame(); const b = read(); let mx = 0, n = 0; for (let i = 0; i < a.length; i++) { const e = Math.abs(a[i] - b[i]); if (e > mx) mx = e; if (e > .05) n++; } return { maxDiff: mx, texelsOff: n };
}
