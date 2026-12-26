// node dev/paint-test.mjs   Checks the paint module against its promises, through the real store and commands.
import assert from 'node:assert/strict';
import { createStore } from '../js/core/store.js';
import { createCommands } from '../js/core/commands.js';
import { DEFAULT_BRUSH, DEFAULT_LAY, DEFAULT_SPLAT, toCanvas, toLocal } from '../js/core/doc.js';
import { F32_FIELDS, U8_FIELDS, newPaintSet } from '../js/core/particles.js';
import { REACH, FIELD_THR, fieldSample, fieldEmpty, paintEmpty, keyTX, keyTY } from '../js/core/field.js';
import { bakeClock, noise } from '../js/paint/sim.js';
import { init } from '../js/paint/index.js';

const make = () => { const app = { store: createStore(), requestRender() {}, status(m) { app.said = m; } }; app.cmd = createCommands(app); app.paint = init(app); return app; };
/** One horizontal line with the default brush and the given drip settings; fps = how often the page calls. */
function line(app, { drip = {}, brush = {}, fps = 60, item = {}, pts = [[200, 100], [800, 100]], secs = 0.8, pressure = 1 } = {}) {
  const b = structuredClone(DEFAULT_BRUSH); Object.assign(b, brush); Object.assign(b.drip, drip); app.store.setUI({ brush: b });
  const id = app.cmd.paintTarget(); if (Object.keys(item).length) app.cmd.editItems([id], 'x', it => Object.assign(it, item));
  app.paint.begin(id, structuredClone(b), ...pts[0], pressure); const n = Math.round(secs * fps);
  for (let k = 1; k <= n; k++) { const t = k / n * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(t)), f = t - i; app.paint.move(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f, pressure, 1 / fps); app.paint.step(1 / fps); }
  app.paint.end(); return id;
}
const run = (app, secs, fps = 60) => { for (let k = 0; k < Math.round(secs * fps); k++) app.paint.step(1 / fps); };
const pos = s => [s.x.slice(0, s.n), s.y.slice(0, s.n), s.r.slice(0, s.n)];
const same = (a, b) => a.every((f, i) => f.length === b[i].length && f.every((v, j) => v === b[i][j]));
/** How far below the line paint got, in columns across it: mean, spread, longest; and the trail left. */
function measure(app, id) {
  const s = app.store.paint.get(id), W = 6, cols = new Float64Array(90), under = new Uint8Array(560); let marks = 0, area = 0;
  for (let i = 0; i < s.n; i++) { const c = Math.floor((s.x[i] - 220) / W); if (c >= 0 && c < cols.length) cols[c] = Math.max(cols[c], s.y[i] - 114); const h = s.r[i] ** 2 - (s.y[i] - 145) ** 2; if (h > 0) for (let x = Math.ceil(s.x[i] - Math.sqrt(h)); x <= s.x[i] + Math.sqrt(h); x++) if (x >= 220 && x < 780) under[x - 220] = 1; if (s.flag[i] & 1) { marks++; area += Math.PI * s.r[i] ** 2; } }
  const mean = cols.reduce((a, b) => a + b) / cols.length, max = Math.max(...cols), sd = Math.sqrt(cols.reduce((a, b) => a + (b - mean) ** 2, 0) / cols.length);
  return { mean, max, uneven: sd / Math.max(mean, 1e-9), bare: 1 - under.reduce((a, b) => a + b) / under.length, marks, area, n: s.n };
}
const f1 = v => v.toFixed(1);
let passed = 0; const test = (name, fn) => { const r = fn(); passed++; console.log('ok  ' + name + (r ? '   ' + r : '')); };

for (const T of [0, 0.5, 3, 10]) test(`time ${T}: still for good after ${T} s`, () => {
  const app = make(), id = line(app, { drip: { time: T, length: 8 } }), s = () => app.store.paint.get(id), start = pos(s());
  if (T === 0) { assert(!app.paint.active); app.paint.advance(5); assert(same(start, pos(s()))); return; }
  run(app, T * 0.9); const nearly = measure(app, id).max; assert(app.paint.active, 'still wet at 90%');
  run(app, T * 0.1); assert.equal(app.paint.wetCount(id), 0); assert(!app.paint.active); const at = pos(s()); assert(!same(start, at));
  app.paint.advance(5); run(app, 1); assert(same(at, pos(s()))); return `ran ${f1(measure(app, id).max)} px, ${f1(measure(app, id).max - nearly)} px of it in the last tenth`;
});
test('each blob sets T after it was laid, not after the stroke ended', () => {
  const app = make(); line(app, { drip: { time: 0.5 }, secs: 1.5 }); const id = app.store.ui.selection[0], s = app.store.paint.get(id);
  for (let i = 0; i < s.n; i++) if (s.life[i] > 0) assert(s.x[i] > 200 + 600 * (1 / 1.5) - 40);
});
test('on = false never moves', () => { const app = make(), id = line(app, { drip: { on: false, time: 10, runny: 1 } }), a = pos(app.store.paint.get(id)); assert(!app.paint.active); app.paint.advance(5); assert(same(a, pos(app.store.paint.get(id)))); assert.equal(app.paint.rewet(id, 3), 0); });
test('splatter: droplets land and stick, also with time 0', () => {
  const app = make(), id = line(app, { brush: { mode: 'splatter' }, drip: { time: 0 } }); app.paint.advance(0.4); assert(!app.paint.active); const slow = app.store.paint.get(id);
  const reach = secs => { const a = make(), i = line(a, { brush: { mode: 'splatter' }, drip: { time: 0 }, secs }); a.paint.advance(0.4); const s = a.store.paint.get(i); return Math.max(...s.x.slice(0, s.n)) - 800; };
  const quick = reach(0.15), lazy = reach(3); assert(quick > lazy * 1.3); return `${slow.n} droplets; past the end of a slow stroke ${f1(lazy)} px, of a fast one ${f1(quick)} px`;
});

const sweep = (key, vals, read, { up = true, drip = {} } = {}) => test(`${key} ${up ? 'raises' : 'lowers'} the result step by step`, () => {
  const out = vals.map(v => { const app = make(), id = line(app, { drip: { ...drip, [key]: v } }); app.paint.advance(20); return read(measure(app, id)); });
  const msg = vals.map((v, i) => `${v}: ${out[i].toFixed(2)}`).join('  '); for (let i = 1; i < out.length; i++) assert(up ? out[i] > out[i - 1] : out[i] < out[i - 1], msg); return msg;
});
sweep('time', [0, 0.5, 1, 2, 3, 5], m => m.mean);
sweep('length', [0, 0.25, 0.5, 1, 2, 4], m => m.mean, { drip: { time: 10 } });
sweep('speed', [0, 0.25, 0.5, 1, 2], m => m.mean);
sweep('runny', [0, 0.2, 0.4, 0.6, 0.8, 1], m => m.mean);
sweep('trail', [0, 0.1, 0.3, 0.6, 1], m => m.area);
sweep('fingers', [0, 0.25, 0.5, 0.75, 1], m => m.bare);
test('trail 0 leaves nothing', () => { const app = make(), id = line(app, { drip: { trail: 0 } }); app.paint.advance(5); assert.equal(measure(app, id).marks, 0); });
test('runs keep to drip.angle on the canvas whatever the item transform', () => {
  const out = []; for (const angle of [90, 0, 215]) for (const item of [{}, { x: 300, y: -50, rot: 70, scale: 2.5 }]) {
    const app = make(), id = line(app, { drip: { angle, fingers: 0, trail: 0, runny: 1 }, item, pts: [[500, 300], [501, 300]], secs: 0.1 }), it = app.store.item(id).item, s = app.store.paint.get(id);
    const mean = () => { let x = 0, y = 0; for (let i = 0; i < s.n; i++) { const p = toCanvas(it, s.x[i], s.y[i]); x += p[0]; y += p[1]; } return [x / s.n, y / s.n]; };
    const a = mean(); assert(Math.hypot(a[0] - 500, a[1] - 300) < 6); app.paint.advance(5); const b = mean(), dir = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; assert(Math.abs(((dir - angle + 540) % 360) - 180) < 1, `${dir} for ${angle}`); out.push(f1(Math.hypot(b[0] - a[0], b[1] - a[1])));
  } return 'distances ' + out.join(' ');
});
test('same input twice gives identical arrays', () => {
  for (const mode of ['paint', 'splatter']) { const go = () => { const app = make(), id = line(app, { brush: { mode } }); run(app, 2); return app.store.paint.get(id); }, a = go(), b = go(); assert.equal(a.n, b.n); for (const k of [...F32_FIELDS, ...U8_FIELDS]) assert.deepEqual(a[k].slice(0, a.n), b[k].slice(0, b.n)); }
});
test('frame rate hardly matters (30 against 144 per second)', () => {
  const go = fps => { const app = make(), id = line(app, { fps, secs: 1 }); run(app, 4, fps); return measure(app, id); }, a = go(30), b = go(144);
  assert(Math.abs(a.mean - b.mean) < 0.06 * b.mean, `${a.mean} ${b.mean}`); assert(Math.abs(a.n - b.n) < 0.06 * b.n); return `mean run ${f1(a.mean)} / ${f1(b.mean)} px, blobs ${a.n} / ${b.n}`;
});
test('slow and fast strokes lay the same', () => { const n = secs => { const app = make(), id = line(app, { secs, drip: { on: false } }); return app.store.paint.get(id).n; }; const a = n(0.1), b = n(5); assert(Math.abs(a - b) <= 2); return `${a} / ${b} blobs`; });
test('holding still keeps feeding; pressure thins', () => {
  const app = make(), id = line(app, { pts: [[300, 300], [301, 300]], secs: 0.05, drip: { on: false } }), n0 = app.store.paint.get(id).n; app.cmd.paintTarget(); app.paint.begin(id, structuredClone(app.store.ui.brush), 300, 300, 1); assert(app.paint.active); run(app, 2); app.paint.end(); assert(!app.paint.active); const s = app.store.paint.get(id); assert(s.n > n0 * 3);
  const wide = p => { const a = make(), i = line(a, { pressure: p, drip: { on: false }, brush: { lay: { ...DEFAULT_LAY, spread: 0 } } }), q = a.store.paint.get(i); let m = 0; for (let k = 0; k < q.n; k++) m = Math.max(m, Math.abs(q.y[k] - 100) + q.r[k]); return m * 2; };
  assert(wide(0.3) < wide(1) * 0.65); return `line width at brush 28: ${f1(wide(1))} px, at pressure 0.3: ${f1(wide(0.3))} px`;
});
test('a line never breaks: neighbours along it overlap', () => { for (const flow of [0, 0.6, 1]) for (const grain of [0, 1]) { const app = make(), id = line(app, { brush: { flow, lay: { ...DEFAULT_LAY, grain, spread: 1 } }, drip: { on: false } }), s = app.store.paint.get(id); for (let x = 200; x <= 800; x += 1) { let c = -9; for (let i = 0; i < s.n; i++) c = Math.max(c, s.r[i] - Math.hypot(s.x[i] - x, s.y[i] - 100)); assert(c > 28 * 0.1, `gap at ${x}, flow ${flow}`); } } });
test('erase clears what is under the brush, smear pushes dry paint', () => {
  const app = make(), id = line(app, { drip: { on: false } }), s = () => app.store.paint.get(id); app.cmd.paintTarget('Smear'); app.store.setUI({ brush: { mode: 'smear' } });
  const n = s().n, y0 = s().y.slice(0, n); app.paint.begin(id, { ...DEFAULT_BRUSH, mode: 'smear' }, 500, 90, 1); for (let k = 1; k <= 10; k++) app.paint.move(500, 90 + k * 6, 1, 1 / 60); app.paint.end(); let far = 0; for (let i = 0; i < n; i++) far = Math.max(far, s().y[i] - y0[i]); assert(s().n === n && far > 20);
  app.store.undo(); assert(y0.every((v, i) => v === s().y[i])); app.cmd.paintTarget('Erase');
  app.paint.begin(id, { ...DEFAULT_BRUSH, mode: 'erase', size: 40 }, 500, 60, 1); app.paint.move(500, 140, 1, 1 / 60); app.paint.end(); assert(s().n < n); for (let i = 0; i < s().n; i++) assert(Math.abs(s().x[i] - 500) > 20 || s().y[i] > 160 || s().y[i] < 40); return `smeared ${f1(far)} px, erased ${n - s().n} of ${n}`;
});
test('rewet, dry, undo and redo', () => {
  const app = make(), P = app.paint, id = line(app), s = () => app.store.paint.get(id); P.advance(10); const dry = pos(s()); assert.equal(P.wetCount(), 0);
  const part = P.rewet(id, 1, { fraction: 0.25 }); assert.equal(part, Math.ceil(dry[0].length * 0.25)); assert.equal(P.wetCount(id), part); let rw = 0, rd = 0; for (let i = 0; i < s().n; i++) s().life[i] > 0 ? rw += s().r[i] / part : rd += s().r[i] / (s().n - part); assert(rw > rd);
  P.advance(1); assert(!P.active); const after = pos(s()); assert(!same(dry, after)); app.store.undo(); assert(same(dry, pos(s()))); assert(!P.active); app.store.redo(); assert(same(after, pos(s()))); app.store.undo();
  const all = P.rewet(id); assert.equal(all, dry[0].length); P.advance(0.5); const mid = pos(s()), wet = P.wetCount(); assert(wet > 0); assert.equal(P.dry(null), wet); assert(!P.active); P.advance(1); assert(same(mid, pos(s())));
  app.store.undo(); assert(P.active); assert.equal(P.wetCount(id), wet); app.store.redo(); assert(!P.active); assert(same(mid, pos(s()))); app.store.undo(); app.store.undo(); app.store.undo(); assert(!app.store.paint.has(id) || !s().n); assert(!P.active); P.step(0.1);
});
test('a stroke survives its item being undone away', () => { const app = make(), id = app.cmd.paintTarget(); app.paint.begin(id, structuredClone(DEFAULT_BRUSH), 10, 10, 1); app.store.undo(); app.paint.move(50, 50, 1, 0.01); app.paint.step(0.1); app.paint.end(); assert(!app.paint.active); });
test('changing time or on while paint is wet takes effect at once', () => {
  const app = make(), id = line(app, { drip: { time: 10 }, secs: 0.1 }); run(app, 1); app.cmd.editItems([id], 't', it => { it.drip.time = 2; }); run(app, 0.8); assert(app.paint.active); run(app, 0.3); assert(!app.paint.active);
  app.paint.rewet(id, 5); run(app, 0.2); app.cmd.editItems([id], 't', it => { it.drip.on = false; }); app.paint.step(1 / 60); assert(!app.paint.active);
});
test('events: one at the end of a stroke, one when the last blob sets, none in between', () => {
  const app = make(); let n = 0; app.store.subscribe(k => { if (k === 'paint') n++; }); const id = line(app); assert.equal(n, 1); const v = app.store.paint.get(id).version; run(app, 2); assert.equal(n, 1); assert(app.store.paint.get(id).version > v); run(app, 2); assert.equal(n, 2); run(app, 1); assert.equal(n, 2);
});
// ---- paint that never runs out ----
const brushOf = (over = {}, drip = { on: false }) => { const b = { ...structuredClone(DEFAULT_BRUSH), ...over }; b.drip = { ...b.drip, ...drip }; return b; };
const setLimit = (app, limit) => app.store.update('limit', d => { d.paint.limit = limit; });
/** Sums over the whole field, in local px^2: kernel sum W, mass M and the centroid of W. */
function sums(f) {
  let W = 0, M = 0, x = 0, y = 0; if (f) for (const [key, t] of f.tiles) for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const o = ((j << 6) + i) * 2, w = t.w[o]; if (!w) continue; W += w; M += t.w[o + 1]; x += w * ((keyTX(key) * 64 + i + 0.5) / f.res); y += w * ((keyTY(key) * 64 + j + 0.5) / f.res); }
  const a = f ? 1 / f.res ** 2 : 0; return { W: W * a, M: M * a, x: x / W, y: y / W };
}
const liveW = s => { let w = 0; for (let i = 0; i < s.n; i++) w += Math.PI * (s.r[i] * REACH) ** 2 / 3; return w; };
const total = s => sums(s.baked).W + liveW(s);
const probe = s => { const out = []; for (let y = 0; y < 720; y += 7) for (let x = 0; x < 1220; x += 7) out.push(...fieldSample(s.baked, x, y)); return out; };
const snapshot = s => ({ n: s.n, arrays: [...F32_FIELDS, ...U8_FIELDS].map(k => s[k].slice(0, s.n)), field: probe(s), sum: sums(s.baked) });
/** Rows of paint back and forth over 1200 x 700 in `moves` pointer moves with a step after each. Returns the baking time of every call. */
function rows(app, b, moves) {
  app.store.setUI({ brush: b }); const id = app.cmd.paintTarget(), s = () => app.store.paint.get(id), ms = [], calls = []; let top = 0, k = 0, x = 0, y = 0, dir = 1;
  const timed = fn => { const e = bakeClock.end, a = performance.now(); fn(); calls.push(performance.now() - a); if (bakeClock.end !== e) ms.push(bakeClock.ms); top = Math.max(top, s().n); };
  timed(() => assert(app.paint.begin(id, structuredClone(b), 0, 0, 1)));
  for (; k < moves; k++) {
    x += dir * 200; if (x > 1200 || x < 0) { x = Math.max(0, Math.min(1200, x)); dir = -dir; y = (y + 11) % 700; }
    timed(() => app.paint.move(x, y, 1, 1 / 60)); timed(() => app.paint.step(1 / 60));
  }
  app.paint.end(); return { id, ms, calls, top, s: s() };
}
const settle = app => { let k = 0; const ms = []; while (app.paint.active && k++ < 20000) { const e = bakeClock.end; app.paint.step(1 / 60); if (bakeClock.end !== e) ms.push(bakeClock.ms); } assert(!app.paint.active); return ms; };

test('100,000 blobs into one item with a limit of 5,000: all laid, time per call bounded, nothing lost', () => {
  const b = brushOf({ size: 12, flow: 1 }), free = make(), app = make(); setLimit(free, 400000); setLimit(app, 5000);
  const F = rows(free, b, 340), R = rows(app, b, 340), { ms, calls, top } = R, s = () => R.s; assert(F.s.n >= 100000 && !F.s.baked); ms.push(...settle(app));
  assert(s().n <= 5000 && !fieldEmpty(s().baked) && !app.said); const got = total(s()), want = total(F.s), off = got / want - 1; assert(Math.abs(off) < 0.03, `${off}`);
  ms.sort((a, c) => a - c); calls.sort((a, c) => a - c); const worst = ms[ms.length - 1]; assert(ms[ms.length >> 1] < 5 && ms[Math.floor(ms.length * 0.95)] < 8, `${ms[ms.length >> 1]} ${worst}`);
  return `${F.s.n} laid, ${s().n} live at the end, most ${top}; kernel sum ${(off * 100).toFixed(2)}% off; baking per call: median ${ms[ms.length >> 1].toFixed(2)} ms, 99% ${ms[Math.floor(ms.length * 0.99)].toFixed(2)} ms, worst ${worst.toFixed(2)} ms (${ms.length} slices); whole calls worst ${calls[calls.length - 1].toFixed(2)} ms`;
});
// Only the median and 95% are asserted: a few slices are longer when the machine does something else as well.
test('the biggest limit bakes without long calls too', () => {
  const app = make(), id = app.cmd.paintTarget(), N = 410000, s = newPaintSet(N); s.n = N; for (let i = 0; i < N; i++) { s.x[i] = i * 7.31 % 1200; s.y[i] = i * 3.77 % 700; s.r[i] = 3 + i % 5; s.flag[i] = i & 1; } app.store.paint.set(id, s); setLimit(app, 400000);
  assert(app.paint.active); const ms = settle(app).sort((a, b) => a - b); assert(s.n <= 300000 && s.n > 290000); assert(ms[ms.length >> 1] < 8 && ms.length < 2000, `${ms.length}`); return `median ${ms[ms.length >> 1].toFixed(2)} ms, worst ${ms[ms.length - 1].toFixed(2)} ms, ${ms.length} slices`;
});
test('lowering the limit bakes what is over it; the oldest blobs go first and the rest keep their order', () => {
  const app = make(), id = line(app, { brush: { flow: 1 }, drip: { time: 0 }, pts: [[0, 50], [1200, 50], [0, 200], [1200, 200], [0, 400], [1200, 400]], secs: 1 }), s = () => app.store.paint.get(id), n = s().n, seeds = s().seed.slice(0, n); assert(n > 2600);
  let ev = 0; app.store.subscribe(k => { if (k === 'paint') ev++; }); assert(!app.paint.active); setLimit(app, 2000); assert(app.paint.active); settle(app); assert(s().n <= 1500 && s().n > 1400); assert.deepEqual(s().seed.slice(0, s().n), seeds.slice(n - s().n)); assert.equal(ev, 1); return `${n} -> ${s().n}`;
});
test('nearly everything wet: the oldest wet blobs set where they are; laying goes on', () => {
  const app = make(); setLimit(app, 2000); const b = brushOf({ size: 10, flow: 1 }, { on: true, time: 30, length: 0, trail: 0 }), r = rows(app, b, 20), s = r.s; let k = 0; while (s.n > 2000 && k++ < 500) app.paint.step(1 / 60);
  assert(s.n <= 2000 && s.n > 1700, `${s.n}`); assert(app.paint.wetCount(r.id) > 1700); assert(!fieldEmpty(s.baked)); const st = app.paint.stats(r.id); assert.equal(st.wet, app.paint.wetCount(r.id)); return `${st.live} live, ${st.wet} of them wet`;
});
test('a long running mess of drips keeps to the limit: trails are not laid again over baked ones', () => {
  const go = limit => { const app = make(); setLimit(app, limit); const r = rows(app, brushOf({ flow: 1 }, { on: true, time: 3 }), 400); r.top = Math.max(r.top, r.s.n); r.ms.push(...settle(app)); r.W = total(r.s); return r; }, a = go(20000), b = go(400000);
  assert(a.s.n <= 20000 && a.top < 40000, `${a.top}`); assert(!b.s.baked && Math.abs(a.W / b.W - 1) < 0.05, `${a.W / b.W}`); a.ms.sort((x, y) => x - y); return `most live ${a.top} (${b.s.n} without baking), kernel sum ${((a.W / b.W - 1) * 100).toFixed(1)}%, slices median ${a.ms[a.ms.length >> 1].toFixed(2)} ms, worst ${a.ms[a.ms.length - 1].toFixed(2)} ms`;
});
test('undo and redo around a stroke that baked', () => {
  const app = make(); setLimit(app, 2000); const b = brushOf({ size: 14, flow: 1 }, { on: true, time: 0.2 }), { id } = rows(app, b, 14), s = () => app.store.paint.get(id); settle(app); const before = snapshot(s()); assert(before.sum.W > 0);
  rows(app, b, 12); settle(app); const after = snapshot(s()); assert(after.sum.W > before.sum.W * 1.2);
  app.store.undo(); assert(!app.paint.active); assert.deepEqual(snapshot(s()), before); app.store.redo(); settle(app); assert.deepEqual(snapshot(s()), after); app.store.undo(); app.paint.step(0.1); assert.deepEqual(snapshot(s()), before);
  app.store.undo(); assert(paintEmpty(s())); assert(!app.paint.active); return `field sum ${f1(before.sum.W)} -> ${f1(after.sum.W)} px2`;
});
/** One line, fully baked, in an item that is moved, turned and scaled. */
const bakedLine = (over = {}) => { const app = make(), id = line(app, { drip: { on: false }, item: { x: 300, y: -50, rot: 30, scale: 2 }, ...over }); const n = app.store.paint.get(id).n; assert.equal(app.paint.bake(id), n); return { app, id, n, item: app.store.item(id).item, s: () => app.store.paint.get(id) }; };
const at = (L, x, y) => { const p = toLocal(L.item, x, y); return fieldSample(L.s().baked, p[0], p[1])[4]; };
test('bake() is one undo step; stats(); a baked item cannot be rewetted', () => {
  const app = make(), a = line(app, { drip: { on: false } }); app.store.select([]); app.cmd.newPaint(); const b = line(app, { item: { drip: { ...DEFAULT_BRUSH.drip, time: 5, trail: 0 } }, pts: [[200, 300], [800, 300]] }); assert.notEqual(a, b); const P = app.paint, na = app.store.paint.get(a).n, nb = app.store.paint.get(b).n;
  assert.deepEqual(P.stats(a), { live: na, wet: 0, baked: false }); assert.deepEqual(P.stats(null), { live: na + nb, wet: nb, baked: false }); assert.equal(P.bake(b), 0);
  const was = snapshot(app.store.paint.get(a)); assert.equal(P.bake(null), na); assert.equal(app.store.undoLabel, 'Bake paint'); assert.deepEqual(P.stats(a), { live: 0, wet: 0, baked: true }); assert.deepEqual(P.stats(null), { live: nb, wet: nb, baked: true });
  assert.equal(P.rewet(a), 0); assert.equal(P.bake(null), 0); app.store.undo(); assert.deepEqual(snapshot(app.store.paint.get(a)), was); assert(!P.stats(a).baked); app.store.redo(); assert(P.stats(a).baked); assert.deepEqual(P.stats('nothing'), { live: 0, wet: 0, baked: false });
});
test('erase takes baked paint under the brush and leaves the rest, also with no live blobs', () => {
  const L = bakedLine(), { app, id } = L; assert(at(L, 500, 100) > FIELD_THR); const left = at(L, 440, 100), right = at(L, 560, 100), W = sums(L.s().baked).W;
  app.cmd.paintTarget('Erase'); app.paint.begin(id, brushOf({ mode: 'erase', size: 40 }), 500, 60, 1); app.paint.move(500, 140, 1, 1 / 60); app.paint.end();
  for (let x = 488; x <= 512; x += 4) for (let y = 80; y <= 120; y += 4) assert.equal(at(L, x, y), 0); assert.equal(at(L, 440, 100), left); assert.equal(at(L, 560, 100), right); const gone = 1 - sums(L.s().baked).W / W; assert(gone > 0.04 && gone < 0.09, `${gone}`);
  app.store.undo(); assert.equal(sums(L.s().baked).W, W); app.cmd.paintTarget('Erase'); app.paint.begin(id, brushOf({ mode: 'erase', size: 300 }), 100, 100, 1); app.paint.move(900, 100, 1, 1 / 60); app.paint.end(); assert(paintEmpty(L.s())); return `${(gone * 100).toFixed(1)}% of a 600 px line gone under a 40 px brush`;
});
test('smear pushes baked paint the way it pushes blobs', () => {
  const push = L => { L.app.cmd.paintTarget('Smear'); L.app.paint.begin(L.id, brushOf({ mode: 'smear', size: 50 }), 500, 80, 1); for (let k = 1; k <= 30; k++) L.app.paint.move(500, 80 + k * 3, 1, 1 / 60); L.app.paint.end(); };
  const L = bakedLine(), a = sums(L.s().baked); push(L); const b = sums(L.s().baked), p0 = toCanvas(L.item, a.x, a.y), p1 = toCanvas(L.item, b.x, b.y); assert(Math.abs(b.W / a.W - 1) < 0.02, `${b.W / a.W}`); assert(Math.abs(b.M / a.M - 1) < 0.02);
  const app = make(), id = line(app, { drip: { on: false }, item: { x: 300, y: -50, rot: 30, scale: 2 } }), s = app.store.paint.get(id), cy = () => { let y = 0, w = 0; for (let i = 0; i < s.n; i++) { const q = s.r[i] ** 2; w += q; y += q * toCanvas(L.item, s.x[i], s.y[i])[1]; } return y / w; }, y0 = cy(); push({ app, id }); const live = cy() - y0, moved = p1[1] - p0[1];
  assert(live > 1 && Math.abs(moved / live - 1) < 0.15, `${moved} ${live}`); assert(Math.abs(p1[0] - p0[0]) < 0.3); 
  app.paint.bake(id); const C = { item: L.item, s: () => app.store.paint.get(id) }, col = Q => { const v = []; for (let y = 130; y <= 190; y += 2) v.push(at(Q, 500, y)); return v; }, fa = col(L), fb = col(C); const top = v => 130 + 2 * v.indexOf(Math.max(...v)), wide = v => 2 * v.filter(w => w >= FIELD_THR).length; assert(Math.abs(top(fa) - top(fb)) <= 4, `${top(fa)} ${top(fb)}`); assert(wide(fa) > wide(fb) * 0.45 && wide(fa) <= wide(fb) + 2, `${wide(fa)} ${wide(fb)}`);
  L.app.store.undo(); assert.equal(sums(L.s().baked).W, a.W); return `pushed ridge ${wide(fa)} px wide at y ${top(fa)}, of live blobs ${wide(fb)} px at ${top(fb)}; centroid of the whole line down ${moved.toFixed(2)} px, of live blobs ${live.toFixed(2)} px; W ${((b.W / a.W - 1) * 100).toFixed(2)}%, M ${((b.M / a.M - 1) * 100).toFixed(2)}%`;
});
test('smear carries baked paint into tiles that did not exist, and is quick with big brushes', () => {
  const L = bakedLine({ item: { x: 0, y: 0 } }), tiles = L.s().baked.tiles.size, W = sums(L.s().baked).W, out = []; let front = 0;
  for (const size of [50, 400]) { L.app.cmd.paintTarget('Smear'); L.app.paint.begin(L.id, brushOf({ mode: 'smear', size }), 500, 60, 1); const t = []; for (let k = 1; k <= 60; k++) { const a = performance.now(); L.app.paint.move(500, 60 + k * 8, 1, 1 / 60); t.push(performance.now() - a); } L.app.paint.end(); t.sort((a, b) => a - b); out.push(`brush ${size}: mean ${(t.reduce((a, b) => a + b) / 60).toFixed(2)} ms, worst ${t[59].toFixed(2)} ms per move`); if (size === 50) { assert(L.s().baked.tiles.size > tiles); const v = []; for (let y = 60; y < 580; y += 2) v.push(at(L, 500, y)); front = 60 + 2 * v.findLastIndex(w => w >= FIELD_THR); assert(front > 160, `${front}`); assert(Math.abs(sums(L.s().baked).W / W - 1) < 0.03); } }
  return `carried to y ${front}; ` + out.join('; ');
});

// ---- colour scatter and pen pressure ----
const colours = (vary, over = {}) => { const app = make(), id = line(app, { brush: { color: '#b0402a', vary: { hue: 0, sat: 0, val: 0, freq: 0.5, ...vary }, ...over }, drip: { on: false }, secs: 0.5 }), s = app.store.paint.get(id); return Array.from({ length: s.n }, (_, i) => ({ x: s.x[i], y: s.y[i], c: [s.cr[i], s.cg[i], s.cb[i]] })); };
const hsv = ([r, g, b]) => { const v = Math.max(r, g, b), d = v - Math.min(r, g, b), h = !d ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? 2 + (b - r) / d : 4 + (r - g) / d; return [h * 60, v ? d / v : 0, v / 255]; };
test('noise is smooth and reaches most of -1..1', () => { const v = []; let jump = 0; for (let i = 0; i < 40000; i++) { const x = i * 0.37 % 211, y = i * 0.113; v.push(noise(x, y, 1 + i % 3)); jump = Math.max(jump, Math.abs(noise(x + 0.01, y, 1) - noise(x, y, 1))); } v.sort((a, b) => a - b); const q = p => v[Math.floor(p * (v.length - 1))]; assert(q(0.02) < -0.75 && q(0.98) > 0.75 && Math.abs(q(0.5)) < 0.1 && jump < 0.1); const flat = v.filter(a => Math.abs(a) === 1).length / v.length; assert(flat < 0.03); assert(v[0] >= -1 && v[v.length - 1] <= 1); return `2%, 25%, 50%, 75%, 98%: ${[0.02, 0.25, 0.5, 0.75, 0.98].map(p => q(p).toFixed(2)).join(' ')}; at the very ends ${(flat * 100).toFixed(1)}%`; });
test('colour scatter', () => {
  for (const mode of ['paint', 'splatter']) for (const p of colours({ freq: 1 }, { mode })) assert.deepEqual(p.c, [0xb0, 0x40, 0x2a]);
  const hues = new Set(colours({ hue: 1, freq: 1 }).map(p => Math.floor(hsv(p.c)[0] / 30))); assert.equal(hues.size, 12); assert(new Set(colours({ hue: 1, freq: 1 }, { mode: 'splatter' }).map(p => Math.floor(hsv(p.c)[0] / 30))).size >= 11);
  const base = hsv([0xb0, 0x40, 0x2a]); let most = 0;
  for (const p of colours({ hue: 0.1, freq: 0.8 })) { const h = hsv(p.c), d = Math.abs((h[0] - base[0] + 540) % 360 - 180); most = Math.max(most, d); assert(d < 19 && Math.abs(h[1] - base[1]) < 0.02 && Math.abs(h[2] - base[2]) < 0.01); } assert(most > 12);
  for (const p of colours({ val: 0.2, freq: 1 })) assert(Math.abs(hsv(p.c)[2] - base[2]) < 0.205); for (const p of colours({ sat: 0.2, freq: 1 })) assert(Math.abs(hsv(p.c)[1] - base[1]) < 0.21);
  const near = freq => { const a = colours({ val: 0.3, sat: 0.3, freq }); let d = 0, n = 0; for (let i = 0; i < a.length; i++) for (let j = 0; j < i; j++) { const g = Math.hypot(a[i].x - a[j].x, a[i].y - a[j].y); if (g > 4 && g < 6) { n++; d += Math.abs(a[i].c[0] - a[j].c[0]) + Math.abs(a[i].c[1] - a[j].c[1]) + Math.abs(a[i].c[2] - a[j].c[2]); } } return d / n; }, lo = near(0), hi = near(1); assert(lo * 8 < hi, `${lo} ${hi}`);
  assert.deepEqual(colours({ hue: 0.5, sat: 0.5, val: 0.5 }), colours({ hue: 0.5, sat: 0.5, val: 0.5 })); return `two blobs 5 px apart differ by ${lo.toFixed(2)} at freq 0, ${hi.toFixed(2)} at freq 1`;
});
test('pen pressure', () => {
  const lay = (pressure, amounts) => { const app = make(), b = brushOf(); if (amounts) b.pressure = amounts; else { delete b.pressure; delete b.vary; } const id = app.cmd.paintTarget(); app.paint.begin(id, b, 100, 100, pressure); app.paint.move(400, 100, pressure, 0.1); app.paint.end(); return pos(app.store.paint.get(id)); };
  assert(same(lay(0.1, { size: 0, flow: 0 }), lay(1, { size: 0, flow: 0 }))); assert(!same(lay(0.1), lay(1))); assert(same(lay(0.3), lay(0.3, { size: 0.7, flow: 0.6 })));
  // the old fixed rule: size 0.3 + 0.7 p, flow 0.4 + 0.6 p. A brush with those numbers at full pressure lays the same line.
  for (const p of [0, 0.3, 0.75, 1]) { const go = (b, q) => { const app = make(), id = app.cmd.paintTarget(); app.paint.begin(id, b, 100, 100, q); app.paint.move(400, 100, q, 0.1); app.paint.end(); return app.store.paint.get(id).n; }; const a = go(brushOf(), p), b = go(brushOf({ size: 28 * (0.3 + 0.7 * p), flow: 0.6 * (0.4 + 0.6 * p) }), 1); assert(Math.abs(a - b) <= 1, `${a} ${b}`); }
  const n = a => lay(0, { size: 0, flow: a })[0].length; assert(n(1) < n(0.5) && n(0.5) < n(0)); return `blobs at pressure 0 with flow amounts 0, 0.5, 1: ${n(0)} ${n(0.5)} ${n(1)}`;
});
// ---- brush settings (lay, splat) and what each stroke picks (varyStart) ----
// Checksums of what the brush laid before it had these settings (from the code of commit a68d11b, scatter s and grain g). The defaults must
// still lay exactly that. They hang on Math.pow, cos and sin of the engine: if only they fail after a Node update, suspect that first.
const GUARD = {
  paint: ['1671:bb3cfcc', '4215:34917370', '20105:c5afd7ec', '878:ad469f56', '2516:21fe60d1'],
  splatter: ['252:78513bd4', '923:d2d1222', '2287:22b4826c', '381:b0f22762', '1183:7c56faa9'],
};
const guard = (init, b) => {   // two strokes, the first with a pen, held for a while in the middle, not dripping
  const app = { store: createStore(), requestRender() {}, status() {} }; app.cmd = createCommands(app); app.paint = init(app); const id = app.cmd.paintTarget(); app.cmd.editItems([id], 'x', it => Object.assign(it, { rot: 25, scale: 1.4 }));
  for (let n = 0; n < 2; n++) {
    const p = k => n ? 1 : 0.5 + 0.5 * Math.sin(k * 0.4); if (n) b.vary = { hue: 0.4, sat: 0.3, val: 0.2, freq: 0.7 };
    app.paint.begin(id, structuredClone(b), 100 + n * 37, 80 + n * 50, p(0));
    for (let k = 1; k <= 30; k++) { app.paint.move(100 + n * 37 + k * k * 0.35, 80 + n * 50 + 40 * Math.sin(k * 0.2), p(k), 1 / 60); if (k === 20) for (let h = 0; h < 30; h++) app.paint.step(1 / 60); } app.paint.end();
  }
  const s = app.store.paint.get(id); let h = 0x811c9dc5; for (const f of [...F32_FIELDS, ...U8_FIELDS]) for (const v of new Uint8Array(s[f].slice(0, s.n).buffer)) h = Math.imul(h ^ v, 0x01000193); return `${s.n}:${(h >>> 0).toString(16)}`;
};
const GUARDED = [[0, 28, 0.3, 0.5], [0.6, 28, 0.3, 0.5], [1, 9, 0, 0], [0.35, 70, 1, 1], [0.8, 40, 0.65, 0.2]];   // flow, size, s, g
test('the default settings lay what the brush always laid, bit for bit', () => {
  for (const mode in GUARD) GUARDED.forEach(([flow, size, s, g], i) => assert.equal(guard(init, brushOf({ mode, flow, size, lay: { ...DEFAULT_LAY, spread: s, grain: g }, splat: { ...DEFAULT_SPLAT, reach: s, grain: g } }, { on: true })), GUARD[mode][i], `${mode} ${i}`));
});
/** A slow line (or one of `secs`) with some settings changed: distances from the line, radii and places of its blobs. */
const set = (mode, change, { secs = 3, over = {} } = {}) => { const key = mode === 'paint' ? 'lay' : 'splat', app = make(), id = line(app, { brush: { mode, [key]: { ...DEFAULT_BRUSH[key], ...change }, ...over }, drip: { on: mode !== 'paint', time: 0 }, secs }); app.paint.advance(0.5); const s = app.store.paint.get(id), a = f => Array.from(s[f].slice(0, s.n)); return { n: s.n, off: a('y').map(y => Math.abs(y - 100)), r: a('r'), x: a('x') }; };
const mean = a => a.reduce((p, c) => p + c, 0) / a.length, top = (a, q) => [...a].sort((p, c) => p - c)[Math.floor(q * (a.length - 1))], spreadOf = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) ** 2))) / m; };
const rises = (name, mode, key, read, by = 1.15, opts) => test(`${mode}: ${key} raises ${name}`, () => { const v = [0, 0.25, 0.5, 0.75, 1].map(a => read(set(mode, { ...opts?.with, [key]: a }, opts))), msg = v.map(a => a.toFixed(2)).join('  '); for (let i = 1; i < 5; i++) assert(v[i] > v[i - 1] * by, msg); return msg; });
for (const mode of ['paint', 'splatter']) {
  rises('the number of blobs', mode, 'rate', o => o.n, 1.6);
  test(`${mode}: rate runs from a quarter to four times`, () => { const [a, b, c] = [0, 0.5, 1].map(rate => set(mode, { rate }).n); assert(Math.abs(a / b - 0.25) < 0.05 && Math.abs(c / b - 4) < 0.4, `${a} ${b} ${c}`); });
  rises('how uneven the radii are', mode, 'grain', o => spreadOf(o.r), 1.05);
  test(`${mode}: jitter makes the spacing uneven, not the amount`, () => {
    const o = [0, 0.5, 1].map(jitter => { const s = set(mode, { jitter }, { secs: 3, over: { size: 12 } }), bins = new Float64Array(150); for (const x of s.x) { const b = Math.floor((x - 200) / 4); if (b >= 0 && b < 150) bins[b]++; } return { n: s.n, u: spreadOf([...bins]) }; });
    const msg = o.map(a => `${a.n} blobs, ${a.u.toFixed(2)}`).join('; '); assert(o[1].u > o[0].u * 1.1 && o[2].u > o[1].u * 1.1, msg); for (const a of o) assert(Math.abs(a.n / o[0].n - 1) < 0.2, msg); return msg;
  });
}
rises('how far blobs land', 'paint', 'spread', o => mean(o.off), 1.03);
rises('how many land far away', 'paint', 'stray', o => 1 + o.off.filter(d => d > 17).length, 1.2, { with: { spread: 1 } });
test('paint: stray 0 never leaves the line, 1 goes further, also with spread 0', () => { const far = (stray, spread) => Math.max(...set('paint', { stray, spread }).off), a = [far(0, 1), far(0.5, 1), far(1, 1), far(0.5, 0), far(1, 0)]; assert(a[0] < 28 * 0.7 && a[2] > a[1] * 1.2 && a[3] < 14.1 && a[4] > 20, a.join(' ')); return a.map(f1).join(' ') + ' px'; });
test('paint: at rate 0 and little flow a line breaks into dabs', () => { const s = set('paint', { rate: 0, spread: 0 }, { over: { flow: 0 } }); let bare = 0; for (let x = 200; x < 800; x++) if (!s.x.some((c, i) => Math.abs(c - x) < s.r[i])) bare++; assert(bare > 60, `${bare}`); return `${bare} of 600 px bare`; });
rises('how far droplets fly', 'splatter', 'reach', o => mean(o.off), 1.1);
rises('the size of droplets', 'splatter', 'size', o => top(o.r, 0.9), 1.4);
rises('the number of droplets', 'splatter', 'tails', o => o.n, 1.05);
rises('how far a fast hand throws', 'splatter', 'carry', o => Math.max(1, top(o.x, 0.98) - 800), 1.1, { secs: 0.3 });
test('splatter: tails 0 leaves only single droplets, carry 0 ignores the hand', () => {
  const a = set('splatter', { tails: 0 }); assert(Math.abs(a.n - 600 / 28 * (3 + 13 * 0.6) - (3 + 13 * 0.6) * 1.6) < 3, `${a.n}`);
  const quick = set('splatter', { carry: 0 }, { secs: 0.1 }), slow = set('splatter', { carry: 0 }, { secs: 3 }); assert(Math.abs(Math.max(...quick.x) - Math.max(...slow.x)) < 15);
});
test('each stroke picks a colour and a size and keeps them', () => {
  const at = (x, y, varyStart, over = {}) => { const app = make(), id = app.cmd.paintTarget(), b = brushOf({ color: '#b0402a', varyStart: { hue: 0, sat: 0, val: 0, size: 0, ...varyStart }, ...over }); app.paint.begin(id, b, x, y, 1); app.paint.move(x + 200, y, 1, 0.1); app.paint.move(x + 200, y + 100, 1, 0.1); app.paint.end(); const s = app.store.paint.get(id); return { s, c: new Set(Array.from({ length: s.n }, (_, i) => [s.cr[i], s.cg[i], s.cb[i]].join())), box: Array.from(s.r.slice(0, s.n)) }; };
  const base = hsv([0xb0, 0x40, 0x2a]);
  for (const mode of ['paint', 'splatter']) {
    const all = new Set(); let most = 0;
    for (let i = 0; i < 40; i++) { const o = at(i * 31, i * 17, { hue: 0.2 }, { mode }); assert.equal(o.c.size, 1); const c = [...o.c][0], h = hsv(c.split(',').map(Number)), d = Math.abs((h[0] - base[0] + 540) % 360 - 180); all.add(c); most = Math.max(most, d); assert(d < 37 && Math.abs(h[1] - base[1]) < 0.02 && Math.abs(h[2] - base[2]) < 0.01); }
    assert(all.size > 30 && most > 28, `${all.size} ${most}`);
  }
  for (let i = 0; i < 40; i++) { const h = hsv([...at(i * 31, i, { sat: 0.2, val: 0.1 }).c][0].split(',').map(Number)); assert(Math.abs(h[1] - base[1]) < 0.21 && Math.abs(h[2] - base[2]) < 0.105); }
  // the picks do not disturb where blobs go, and vary wanders around the picked colour
  const plain = at(40, 40, {}), moved = at(40, 40, { hue: 1 }); assert(same(pos(plain.s), pos(moved.s))); assert.notDeepEqual(plain.c, moved.c); assert.deepEqual(moved.c, at(40, 40, { hue: 1 }).c);
  const own = hsv([...moved.c][0].split(',').map(Number)), wander = at(40, 40, { hue: 1 }, { vary: { hue: 0.05, sat: 0, val: 0, freq: 1 } }); assert(wander.c.size > 20); for (const c of wander.c) assert(Math.abs((hsv(c.split(',').map(Number))[0] - own[0] + 540) % 360 - 180) < 11);
  // size: the mean radius goes with the brush size, 0.5 to 1.5 times
  const flat = { lay: { ...DEFAULT_LAY, grain: 0, spread: 0 } }, r0 = top(at(0, 0, {}, flat).box, 0.9), f = []; for (let i = 0; i < 80; i++) f.push(top(at(i * 31, i * 17, { size: 1 }, flat).box, 0.9) / r0); const lo = Math.min(...f), hi = Math.max(...f); assert(lo > 0.49 && lo < 0.6 && hi > 1.4 && hi < 1.51, `${lo} ${hi}`);
  for (let i = 0; i < 20; i++) { const v = top(at(i * 31, i * 17, { size: 0.2 }, flat).box, 0.9) / r0; assert(v > 0.89 && v < 1.11); } return `sizes of 80 strokes: ${lo.toFixed(2)} to ${hi.toFixed(2)} times`;
});
test('time per 1/60 s step with 5,000 wet blobs', () => {
  const app = make(), b = { ...structuredClone(DEFAULT_BRUSH), size: 20 }; Object.assign(b.drip, { time: 30, runny: 1, length: 10, speed: 0.3, trail: 0.6 }); app.store.setUI({ brush: b }); const id = app.cmd.paintTarget(); app.paint.begin(id, structuredClone(b), 0, 0, 1); for (let k = 1; app.store.paint.get(id).n < 5000; k++) app.paint.move(k & 1 ? 1200 : 0, k * 24, 1, 1 / 60); app.paint.end(); run(app, 1);
  const t = []; for (let k = 0; k < 200; k++) { const a = performance.now(); app.paint.step(1 / 60); t.push(performance.now() - a); } t.sort((a, c) => a - c); const wet = app.paint.wetCount(); assert(wet > 4500); assert(t[100] < 2, `${t[100]} ms`); return `median ${t[100].toFixed(2)} ms, 95% ${t[190].toFixed(2)} ms (${wet} wet of ${app.store.paint.get(id).n})`;
});
console.log(`${passed} passed`);
