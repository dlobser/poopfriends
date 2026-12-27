// node dev/bool-test.mjs [seed] [rounds] : shape arithmetic (js/geom/boolean.js). Prints numbers; exits 1 if anything fails.
// The judge here shares nothing with the module: its own points along the curves, its own winding count, level lines a quarter px apart.
import * as g from '../js/geom/path.js';
import { toCanvas, newNode } from '../js/core/doc.js';

let fails = 0, passes = 0; const log = (...a) => console.log(...a), ok = (c, what, info = '') => { if (c) passes++; else { fails++; log('  FAIL', what, info); } };
let seed = +process.argv[2] || 7; const ROUNDS = +process.argv[3] || 150, rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);
const OPS = ['unite', 'subtract', 'intersect', 'exclude'], TRUE = { unite: c => c.some(Boolean), intersect: c => c.every(Boolean), subtract: c => c[0] && !c.slice(1).some(Boolean), exclude: c => c.filter(Boolean).length % 2 === 1 };
const item = (paths, o = {}) => ({ type: 'outline', paths: [].concat(paths), x: 0, y: 0, rot: 0, scale: 1, ...o }), tube = (path, width, caps = 'round', o = {}) => ({ type: 'tube', paths: [].concat(path), width, caps, x: 0, y: 0, rot: 0, scale: 1, ...o });
const move = (p, x, y) => g.transformPath(p, [1, 0, 0, 1, x, y]), poly = P => ({ closed: true, nodes: P.map(p => newNode(p[0], p[1], { c: 1 })) });

// ---- the judge ----
const dense = (it, paths) => paths.map(p => { const o = [], N = p.nodes; N.forEach((a, i) => { const b = N[(i + 1) % N.length], flat = !a.ox && !a.oy && !b.ix && !b.iy, bend = Math.max(Math.hypot(a.ox - (b.x + b.ix - a.x - a.ox), a.oy - (b.y + b.iy - a.y - a.oy)), Math.hypot(b.ix - (a.x + a.ox - b.x - b.ix), b.iy - (a.y + a.oy - b.y - b.iy))), k = flat ? 1 : Math.max(8, Math.ceil(Math.sqrt(6 * bend * it.scale / 8 / 0.0015)));     // within 0.0015 px
     for (let j = 0; j < k; j++) { const q = flat ? [a.x, a.y] : g.segPoint(a, b, j / k); o.push(...toCanvas(it, q[0], q[1])); } }); return o; });
const pathsOf = it => it.type === 'tube' ? it.paths.flatMap(p => g.tubeToOutline(p, it.width, it.caps)) : it.paths;
const world = items => items.map(it => ({ nz: it.type === 'tube', P: dense(it, pathsOf(it)) }));
const hits = (s, y) => { const X = []; for (const p of s.P) for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) if ((p[i + 1] > y) !== (p[j + 1] > y)) X.push([p[j] + (p[i] - p[j]) * (y - p[j + 1]) / (p[i + 1] - p[j + 1]), p[i + 1] > p[j + 1] ? 1 : -1]); return X; };
const covers = (s, x, y) => { let w = 0; for (const [a, d] of hits(s, y)) if (a > x) w += d; return s.nz ? w !== 0 : (w & 1) === 1; };
/** True area, area of the result, area where they differ. */
function judge(W, R, op, step = 0.25) {
  let y0 = Infinity, y1 = -Infinity; for (const s of [...W, R]) for (const p of s.P) for (let i = 1; i < p.length; i += 2) { y0 = Math.min(y0, p[i]); y1 = Math.max(y1, p[i]); }
  step = Math.max(step, (y1 - y0) / 1600); let want = 0, got = 0, diff = 0; const S = [...W, R];
  for (let y = y0 + step * 0.4137; y < y1; y += step) {
    const X = S.flatMap((s, k) => hits(s, y).map(h => [h[0], h[1], k])).sort((a, b) => a[0] - b[0]), w = S.map(() => 0);
    for (let i = 0; i + 1 < X.length; i++) { w[X[i][2]] += X[i][1]; const len = X[i + 1][0] - X[i][0], c = S.map((s, k) => s.nz ? w[k] !== 0 : (w[k] & 1) === 1), r = c.pop(), t = TRUE[op](c); if (t) want += len; if (r) got += len; if (t !== r) diff += len; }
  }
  return { want: want * step, got: got * step, diff: diff * step };
}
/** Largest distance from the result's edge to the true edge: around a point nearer than r to it, both covered and uncovered places are found. */
function stray(W, R, op, count = 60) {
  let worst = 0; const all = R.P.flatMap(p => { const o = []; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; o.push([(p[i] + p[j]) / 2, (p[i + 1] + p[j + 1]) / 2]); } return o; });
  for (let k = 0; k < count && all.length; k++) {
    const [x, y] = all[Math.floor(rnd() * all.length)]; let d = Infinity;
    for (const r of [0.003, 0.01, 0.02, 0.03, 0.05, 0.1, 0.3, 1, 5]) { let a = 0; for (let i = 0; i < 16; i++) { const t = i / 16 * 6.2832 + 0.1; if (TRUE[op](W.map(s => covers(s, x + Math.cos(t) * r, y + Math.sin(t) * r)))) a++; } if (a && a < 16) { d = r; break; } }
    // Where two shapes touch, or in the tip of a cusp, all 16 can miss the gap: then look for a place on an original edge, no further off, that parts covered from uncovered.
    if (d > 0.05) for (const s of W) for (const p of s.P) for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) {
      const dx = p[i] - p[j], dy = p[i + 1] - p[j + 1], l = Math.hypot(dx, dy); if (!l) continue; const t = ((x - p[j]) * dx + (y - p[j + 1]) * dy) / l, h = Math.abs((x - p[j]) * dy - (y - p[j + 1]) * dx) / l; if (h > 0.05 || t < -0.05 || t > l + 0.05) continue;
      for (let q = -5; q <= 5; q++) { const u = t + q * 0.0083, a = p[j] + dx / l * u, b = p[j + 1] + dy / l * u, e = Math.hypot(a - x, b - y); if (u > 0 && u < l && e <= 0.05 && e < d && TRUE[op](W.map(s => covers(s, a - dy / l * 1e-6, b + dx / l * 1e-6))) !== TRUE[op](W.map(s => covers(s, a + dy / l * 1e-6, b - dx / l * 1e-6)))) d = e; }
    }
    worst = Math.max(worst, d);
  }
  return worst;
}
const rim = R => R.P.reduce((s, p) => { for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]); return s; }, 0);
const W0 = { area: 0, diff: 0, edge: 0, nulls: 0, runs: 0, retries: 0, ms: 0, msAll: 0 };
function run(name, items, op, { quiet = true, spare = 0.5, stats = W0, canNull = false } = {}) {
  const before = JSON.stringify(items), info = {}, t = performance.now(), r = g.booleanItems(items, op, info), ms = performance.now() - t; stats.runs++; stats.ms = Math.max(stats.ms, ms); stats.msAll += ms; if (info.tries > 1) stats.retries++;
  ok(JSON.stringify(items) === before, name + ' changed its input'); if (!r) { stats.nulls++; ok(canNull, `${name} ${op}: null`); return null; }
  for (const p of r) { ok(p.closed && p.nodes.length > 1 && p.nodes.every(n => ['x', 'y', 'ix', 'iy', 'ox', 'oy', 'c', 'w'].every(k => isFinite(n[k]))), name + ' not a proper path'); for (const n of p.nodes) if (!n.c) { const a = Math.hypot(n.ix, n.iy), b = Math.hypot(n.ox, n.oy); if (a > 1e-3 && b > 1e-3 && !items.some(i => i.loose)) ok(Math.abs(n.ix * n.oy - n.iy * n.ox) < 0.02 * a * b, name + ' ' + op + ' smooth node with a kink', JSON.stringify(n)); } }
  const W = world(items), R = { nz: false, P: dense(items[0], r) }, j = judge(W, R, op), d = stray(W, R, op), err = Math.abs(j.want - j.got), nodes = r.reduce((s, p) => s + p.nodes.length, 0);
  // Dropped slivers may differ too: spare is how much of that is allowed.
  const room = 0.02 * (rim(R) + 50) + spare; stats.area = Math.max(stats.area, err); stats.diff = Math.max(stats.diff, j.diff); stats.edge = Math.max(stats.edge, d);
  ok(j.diff <= room, `${name} ${op}: differs`, `${j.diff.toFixed(2)} square px of ${j.want.toFixed(0)}`); ok(d <= 0.05, `${name} ${op}: edge strays`, d);
  if (!quiet) log(`  ${name}, ${op}: ${r.length} path${r.length === 1 ? '' : 's'}, ${nodes} nodes, area ${j.got.toFixed(1)} (true ${j.want.toFixed(1)}), edge within ${+d.toFixed(3)} px, ${ms.toFixed(1)} ms${info.tries > 1 ? ', attempt ' + info.tries : ''}`);
  return { r, nodes, n: r.length, area: j.got };
}

// ---- cases with a known answer: [paths, nodes] for unite, subtract, intersect, exclude ----
log('standard and hard cases');
const C = g.ellipsePath(50), SQ = g.rectPath(100, 100), c = item(C), sq = item(SQ), ring = item([g.ellipsePath(60), g.ellipsePath(35)]);
const star = (n, R, r, x = 0, y = 0) => poly(Array.from({ length: n * 2 }, (_, i) => { const a = i / n * Math.PI; return [x + Math.cos(a) * (i % 2 ? r : R), y + Math.sin(a) * (i % 2 ? r : R)]; })), five = poly([0, 2, 4, 1, 3].map(i => [80 * Math.sin(i * 1.2566), -80 * Math.cos(i * 1.2566)]));
const eight = { closed: true, nodes: [newNode(-60, 0, { iy: 50, oy: -50 }), newNode(0, 0, { ix: -20, iy: -30, ox: 20, oy: 30 }), newNode(60, 0, { iy: 50, oy: -50 }), newNode(0, 0, { ix: 20, iy: -30, ox: -20, oy: 30 })] };
const knot = { closed: true, nodes: [newNode(-50, 40, { ox: 220, oy: -160, c: 1 }), newNode(50, 40, { ix: -220, iy: -160, c: 1 })] };     // one side that crosses itself
const at = (it, o) => ({ ...it, ...o }), KNOWN = [
  ['two circles, half over each other', [c, at(c, { x: 50 })], [1, 8], [1, 6], [1, 4], [2, 12]],
  ['two circles, turned and scaled', [at(c, { rot: 20, scale: 1.7, x: 300, y: 200 }), at(c, { x: 350, y: 230, rot: -50, scale: 1.2 })]],
  ['identical circles', [c, c], [1, 4], [0, 0], [1, 4], [0, 0]],
  ['identical circles, one turned a quarter', [c, at(c, { rot: 90 })], [1, 4], [0, 0], [1, 4], [0, 0]],
  ['identical squares, one drawn backward', [sq, item(g.reversePath(SQ))], [1, 4], [0, 0], [1, 4], [0, 0]],
  ['identical circles, one with a node more', [c, item(g.splitSegment(C, 1, 0.3).path)], null, [0, 0], null, [0, 0]],
  ['circles touching from outside', [c, at(c, { x: 100 })], [2, 8], [1, 4], [0, 0], [2, 8]],
  ['circles touching at an odd angle', [c, at(c, { x: 60, y: 80 })]],
  ['circle touching a larger one from inside', [item(g.ellipsePath(80)), at(c, { x: 30 })], [1, 4], null, [1, 4]],
  ['squares side by side', [sq, at(sq, { x: 100 })], [1, 4], [1, 4], [0, 0], [1, 4]],
  ['squares side by side, turned 33 degrees', [at(sq, { rot: 33, x: 400, y: 300 }), at(sq, { rot: 33, x: 400 + 100 * Math.cos(33 * Math.PI / 180), y: 300 + 100 * Math.sin(33 * Math.PI / 180) })], [1, 4], [1, 4], [0, 0], [1, 4]],
  ['squares side by side, shifted by half', [sq, at(sq, { x: 100, y: 50 })], [1, 8], [1, 4], [0, 0], [1, 8]],
  ['squares touching at a corner', [sq, at(sq, { x: 100, y: 100 })], [2, 8], [1, 4], [0, 0], [2, 8]],
  ['squares over each other, sides in line', [sq, at(sq, { x: 50 })], [1, 4], [1, 4], [1, 4], [2, 8]],
  ['small square inside a large one', [sq, at(sq, { scale: 0.5 })], [1, 4], [2, 8], [1, 4], [2, 8]],
  ['small square inside, sharing a side', [sq, at(sq, { scale: 0.5, x: 25 })], [1, 4], [1, 8], [1, 4], [1, 8]],
  ['large square over a small one', [at(sq, { scale: 0.5 }), sq], [1, 4], [0, 0], [1, 4], [2, 8]],
  ['far apart', [sq, at(sq, { x: 300 })], [2, 8], [1, 4], [0, 0], [2, 8]],
  ['ring and bar', [ring, item(g.rectPath(200, 20))]],
  ['ring and its own hole filled', [ring, item(g.ellipsePath(35))], [1, 4], [2, 8], [0, 0], [1, 4]],
  ['two rings', [ring, at(ring, { x: 50 })]],
  ['three circles', [c, at(c, { x: 50 }), at(c, { x: 25, y: 40 })], [1, 8]],
  ['four squares round a gap', [item(g.rectPath(100, 20)), item(move(g.rectPath(100, 20), 0, 80)), item(move(g.rectPath(20, 60), -40, 40)), item(move(g.rectPath(20, 60), 40, 40))], [2, 8]],
  ['pentagram and circle', [item(five), c]],
  ['figure of eight and square', [item(eight), at(sq, { scale: 0.4, x: 40 })]],
  ['one side crossing itself, and circle', [item(knot), at(c, { y: -40, scale: 0.6 })]],
  ['circle and a line across', [c, tube({ closed: false, nodes: [newNode(-90, 10), newNode(90, -20)] }, 14)]],
  ['two crossing lines', [tube({ closed: false, nodes: [newNode(-90, 0), newNode(90, 0)] }, 14, 'flat'), tube({ closed: false, nodes: [newNode(0, -90), newNode(0, 90)] }, 14, 'flat')], [1, 12], [2, 8], [1, 4]],
  ['stars', [item(star(12, 90, 40)), at(item(star(9, 90, 40)), { x: 20, rot: 11 })]],
  ['circle and one 0.05 px beside it', [c, at(c, { x: 0.05 })]],
  ['circle and one a hair larger', [c, at(c, { scale: 1.0004 })]],
  ['square and one a hair over', [sq, at(sq, { x: 99.99 })]],
  ['circle turned 45 degrees over itself', [c, at(c, { rot: 45 })]],
];
for (const [name, items, ...want] of KNOWN) OPS.forEach((op, i) => { const r = run(name, items, op, { quiet: false, spare: 1 }); if (r && want[i]) ok(r.n === want[i][0] && r.nodes === want[i][1], `${name} ${op}: expected ${want[i]}`, `${r.n},${r.nodes}`); });
for (const op of OPS) ok(g.booleanItems([sq, item([])], op) !== null, 'an empty shape'); ok(g.booleanItems([sq, c], 'nonsense') === null && g.booleanItems([], 'unite') === null && g.booleanItems([sq, item({ closed: true, nodes: [newNode(NaN, 0), newNode(1, 1)] })], 'unite') === null, 'nonsense gives null');
{ const r = g.booleanItems([sq, at(c, { x: 50 })], 'subtract')[0].nodes, x = r.filter(n => n.c && Math.abs(n.x - 50) < 1e-9); ok(r.filter(n => Math.abs(n.x) === 50 && Math.abs(n.y) === 50).length === 0 || x.length, 'corner'); ok(g.booleanItems([sq, at(sq, { x: 300 })], 'subtract')[0].nodes.every(n => Math.abs(n.x) === 50 && Math.abs(n.y) === 50), 'an untouched shape keeps its exact numbers'); }

// ---- random ----
const blob = (R, n = 3 + Math.floor(rnd() * 8), hard = rnd() < 0.3) => { let p = { closed: true, nodes: Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI, r = R * rr(0.45, 1); return newNode(Math.cos(a) * r, Math.sin(a) * r, { c: hard ? 1 : 0 }); }) }; if (!hard) for (let i = 0; i < n; i++) p = g.autoHandles(p, i); return p; };
const wild = n => ({ closed: true, nodes: Array.from({ length: n }, () => { const h = [rr(-60, 60), rr(-60, 60)], k = rr(0.3, 1.5); return newNode(rr(-90, 90), rr(-90, 90), { ix: h[0], iy: h[1], ox: -h[0] * k, oy: -h[1] * k }); }) });
const line = () => { let p = { closed: rnd() < 0.15, nodes: Array.from({ length: 2 + Math.floor(rnd() * 4) }, () => newNode(rr(-90, 90), rr(-90, 90), { w: rr(0.4, 1.8) })) }; if (p.nodes.length < 3) p.closed = false; for (let i = 0; i < p.nodes.length; i++) p = g.autoHandles(p, i); return tube(p, rr(6, 30), ['round', 'flat', 'taper'][Math.floor(rnd() * 3)]); };
const place = it => ({ ...it, x: 300 + rr(-60, 60), y: 200 + rr(-60, 60), rot: rr(-180, 180), scale: rr(0.4, 2) });
const any = () => { const k = rnd(); return place(k < 0.35 ? item(blob(90)) : k < 0.55 ? item([blob(95), g.ellipsePath(rr(10, 35))]) : k < 0.7 ? item(wild(3 + Math.floor(rnd() * 4))) : k < 0.8 ? item(rnd() < 0.5 ? g.rectPath(rr(40, 160), rr(40, 160), rr(0, 20)) : g.ellipsePath(rr(20, 90), rr(20, 90))) : line()); };
const group = (name, make, rounds = ROUNDS, opts = {}) => { const s = { area: 0, diff: 0, edge: 0, nulls: 0, runs: 0, retries: 0, ms: 0, msAll: 0 }; for (let i = 0; i < rounds; i++) { const its = make(), from = seed; for (const op of OPS) run(`${name} #${i}`, its, op, { stats: s, spare: 1.5, ...opts }); seed = from; } log(`  ${name}: ${s.runs} runs, worst area error ${s.area.toFixed(2)}, worst differing area ${s.diff.toFixed(2)} square px, edge within ${+s.edge.toFixed(3)} px, null ${s.nulls}, needed another attempt ${s.retries}, mean ${(s.msAll / s.runs).toFixed(1)} ms, slowest ${s.ms.toFixed(1)} ms`); };
log('random');
group('pairs', () => [any(), any()]); group('triples', () => [any(), any(), any()], ROUNDS / 2); group('six', () => Array.from({ length: 6 }, any), ROUNDS / 10);
// Whole numbers on a coarse raster: corners on corners, sides on sides, all the time.
const raster = () => { const n = 3 + Math.floor(rnd() * 5); return item(poly(Array.from({ length: n }, () => [Math.round(rr(-4, 4)) * 20, Math.round(rr(-4, 4)) * 20]))); };
group('corners on a raster', () => [raster(), raster()]); group('corners on a raster, three', () => [raster(), raster(), raster()], ROUNDS / 2);
{ const turn = its => { const rot = rr(0, 360), scale = rr(0.5, 2); return its.map(i => ({ ...i, rot, scale, x: 300, y: 200 })); }; group('raster, turned', () => turn([raster(), raster()])); }
group('boxes sharing sides', () => Array.from({ length: 4 }, () => { const w = 20 * (1 + Math.floor(rnd() * 4)), h = 20 * (1 + Math.floor(rnd() * 4)); return item(g.rectPath(w, h, rnd() < 0.3 ? 10 : 0), { x: 10 * Math.round(rr(-6, 6)), y: 10 * Math.round(rr(-6, 6)) }); }));
// The result of one step cut or joined again with its own parts: long shared curves.
group('a piece of itself', () => { for (;;) { const a = any(), b = any(), r = g.booleanItems([a, b], 'intersect'); if (r && r.length) return [a, { ...a, type: 'outline', paths: r }]; } });
group('put together again', () => { for (;;) { const a = any(), b = any(), r = g.booleanItems([a, b], 'subtract'), q = g.booleanItems([a, b], 'intersect'); if (r && r.length && q && q.length) return [{ ...a, type: 'outline', paths: r }, { ...a, type: 'outline', paths: q }]; } });

// ---- speed ----
log('speed'); const gear = (n, f) => { let p = { closed: true, nodes: Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI, r = 200 + 25 * Math.sin(a * f) + (i % 2 ? 6 : -6); return newNode(Math.cos(a) * r, Math.sin(a) * r); }) }; for (let i = 0; i < n; i++) p = g.autoHandles(p, i); return p; };
for (const [name, its, most] of [['two shapes of 200 nodes', [item(gear(200, 9)), item(gear(200, 13), { x: 40, y: 20, rot: 10 })], 50], ['a shape of 200 nodes and itself, turned a little', [item(gear(200, 9)), item(gear(200, 9), { rot: 3 })], 50], ['a shape of 200 nodes and itself', [item(gear(200, 9)), item(gear(200, 9))], 50], ['two shapes of 1000 nodes', [item(gear(1000, 9)), item(gear(1000, 13), { x: 40 })], 400]]) for (const op of ['unite', 'subtract']) {
  let r = null; const info = {}, t0 = performance.now(); g.booleanItems(its, op); const first = performance.now() - t0, ts = Array.from({ length: 9 }, () => { const t = performance.now(); r = g.booleanItems(its, op, info); return performance.now() - t; }).sort((a, b) => a - b);
  log(`  ${name}, ${op}: ${ts[4].toFixed(1)} ms (first ${first.toFixed(1)}), ${r ? r.length + ' paths, ' + r.reduce((s, p) => s + p.nodes.length, 0) + ' nodes' : 'null'}, attempt ${info.tries}`); ok(r && ts[4] < most, name + ' too slow or null', ts[4]);
}
log(`${passes} checks passed, ${fails} failed`); process.exit(fails ? 1 : 0);
