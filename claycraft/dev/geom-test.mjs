// node dev/geom-test.mjs [seed] : properties of js/geom. Prints numbers; exits 1 if anything fails.
import * as g from '../js/geom/path.js';
import { demoDoc } from '../js/core/demo.js';
import { toCanvas } from '../js/core/doc.js';
import { newPaintSet, growPaint } from '../js/core/particles.js';

let fails = 0, passes = 0; const log = (...a) => console.log(...a);
const ok = (c, what, info = '') => { if (c) passes++; else { fails++; log('  FAIL', what, info); } };
let seed = +process.argv[2] || 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);
const N = (x, y, ix = 0, iy = 0, ox = -ix, oy = -iy, c = 0, w = 1) => ({ x, y, ix, iy, ox, oy, c, w });
const finite = v => typeof v === 'number' ? isFinite(v) : ArrayBuffer.isView(v) ? v.every(isFinite) : v && typeof v === 'object' ? Object.values(v).every(finite) : true;
const area = p => { let a = 0; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return a / 2; };
const sum = polys => Math.abs(polys.reduce((a, p) => a + area(p), 0));
const evenOdd = paths => { const P = paths.map(p => g.flattenPath(p, 0.02)); return P.reduce((a, p, i) => a + (P.filter((q, j) => j !== i && g.pointInPolys({ polys: [q], rule: 'evenodd' }, p[0], p[1])).length % 2 ? -1 : 1) * Math.abs(area(p)), 0); };
const segD = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; return Math.hypot(x - ax - dx * t, y - ay - dy * t); };
const polyD = (p, x, y, closed = true) => { let d = Infinity; for (let i = closed ? 0 : 2, n = p.length, j = closed ? n - 2 : 0; i < n; j = i, i += 2) d = Math.min(d, segD(x, y, p[j], p[j + 1], p[i], p[i + 1])); return d; };
const inOf = (r, x, y) => g.pointInPolys(r, x, y);

// ---- fitCurve ----
log('fitCurve');
const checkNodes = (name, nodes) => { for (const n of nodes) if (!n.c) { const a = Math.hypot(n.ix, n.iy), b = Math.hypot(n.ox, n.oy); if (a && b) ok(Math.abs(n.ix * n.oy - n.iy * n.ox) / a / b < 1e-6 && n.ix * n.ox + n.iy * n.oy < 0, name + ' collinear handles'); } ok(finite(nodes), name + ' finite'); };
const fit = (name, pts, opts, lo, hi, slack = 1.15) => {
  const before = JSON.stringify(pts), t0 = performance.now(), nodes = g.fitCurve(pts, opts), ms = performance.now() - t0, path = { closed: !!opts.closed, nodes }, f = g.flattenPath(path, 0.02), tol = opts.tolerance || 2;
  const dev = Math.max(...pts.map(p => polyD(f, p[0], p[1], opts.closed))), raw = pts.flat(), back = Math.max(...Array.from({ length: f.length / 2 }, (_, i) => polyD(raw, f[i * 2], f[i * 2 + 1], opts.closed)));
  log(`  ${name}: ${pts.length} points -> ${nodes.length} nodes (${nodes.filter(n => n.c).length} corners), max deviation ${dev.toFixed(2)} (curve to stroke ${back.toFixed(2)}), tolerance ${tol}, ${ms.toFixed(1)} ms`);
  ok(nodes.length >= lo && nodes.length <= hi, name + ' node count', nodes.length); ok(dev <= tol * slack, name + ' deviation', dev); ok(back <= tol * 1.5, name + ' curve strays', back); ok(JSON.stringify(pts) === before, 'mutated'); checkNodes(name, nodes); return nodes;
};
const ring = (n, r, noise, f = () => 1) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI, q = r * f(a); return [300 + Math.cos(a) * q + rr(-noise, noise), 200 + Math.sin(a) * q + rr(-noise, noise)]; });
for (const r of [20, 60, 100, 250]) for (const noise of [0, 1]) ok(!fit(`circle r ${r}, noise ${noise}`, ring(200, r, noise), { closed: true, tolerance: 2 }, 4, 8).some(n => n.c), 'circle has corners');
let most = 0; for (let i = 0; i < 100; i++) { const n = g.fitCurve(ring(200, 100, 1), { closed: true, tolerance: 2 }); most = Math.max(most, n.length); if (n.some(q => q.c)) ok(false, 'circle corner'); } log('  100 noisy circles: at most', most, 'nodes'); ok(most <= 8, 'noisy circles', most);
fit('ellipse 200 x 60', ring(200, 1, 0).map(p => [300 + (p[0] - 300) * 200, 200 + (p[1] - 200) * 60]), { closed: true }, 4, 8);
const sq4 = [[0, 0], [100, 0], [100, 100], [0, 100]], dense = (P, n, noise = 0) => P.flatMap((p, i) => { const q = P[(i + 1) % P.length]; return Array.from({ length: n }, (_, k) => [p[0] + (q[0] - p[0]) * k / n + rr(-noise, noise), p[1] + (q[1] - p[1]) * k / n + rr(-noise, noise)]); });
for (const [name, P] of [['square, 4 points', sq4], ['square, first point repeated', [...sq4, [0, 0]]], ['square, 200 points', dense(sq4, 50)], ['square, 200 noisy points', dense(sq4, 50, 0.7)], ['small square 24 px', dense([[0, 0], [24, 0], [24, 24], [0, 24]], 12)]]) ok(fit(name, P, { closed: true }, 4, 4).every(n => n.c === 1 && !n.ix && !n.oy), name + ' all corners, no handles');
{ const c = {}; for (let i = 0; i < 200; i++) { const n = g.fitCurve(dense(sq4, 50, 0.7), { closed: true }).length; c[n] = (c[n] || 0) + 1; } log('  200 noisy squares, how many came back with n nodes:', JSON.stringify(c)); ok(c[4] >= 190, 'noisy squares'); }
const star = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * 2 * Math.PI, r = i % 2 ? 60 : 130; return [Math.cos(a) * r, Math.sin(a) * r]; });
ok(fit('star', dense(star, 20, 0.4), { closed: true }, 10, 10).every(n => n.c), 'star corners');
ok(fit('teardrop (one corner)', Array.from({ length: 150 }, (_, i) => { const t = i / 150 * 2 * Math.PI; return [100 * Math.cos(t), 70 * Math.sin(t) * Math.sin(t / 2)]; }), { closed: true }, 2, 6).filter(n => n.c).length === 1, 'teardrop corner');
fit('figure-eight', Array.from({ length: 240 }, (_, i) => { const t = i / 240 * 2 * Math.PI; return [150 * Math.sin(t) + rr(-.5, .5), 80 * Math.sin(2 * t) + rr(-.5, .5)]; }), { closed: true }, 4, 12);
fit('long wiggly stroke', Array.from({ length: 1500 }, (_, i) => [i * 0.8, 300 + 80 * Math.sin(i / 70) + 30 * Math.sin(i / 23 + 1) + rr(-.6, .6)]), {}, 8, 60);
fit('long wiggly stroke', Array.from({ length: 1500 }, (_, i) => [i * 0.8, 300 + 80 * Math.sin(i / 70) + 30 * Math.sin(i / 23 + 1)]), { tolerance: 0.5 }, 8, 70);
fit('whole-pixel mouse stroke', Array.from({ length: 300 }, (_, i) => [Math.round(i * 1.3), Math.round(100 + 60 * Math.sin(i / 40))]), {}, 3, 12);
ok(g.fitCurve(Array.from({ length: 300 }, (_, i) => [Math.round(i * 1.3), Math.round(100 + 60 * Math.sin(i / 40))]), {}).every(n => !n.c), 'no corners from pixel steps');
ok(fit('L-shaped stroke', dense([[0, 0], [100, 0], [100, 80]], 40).slice(0, 81), {}, 3, 3)[1].c === 1, 'L corner');
fit('3 points', [[0, 0], [50, 50], [100, 0]], {}, 2, 3); fit('straight, 100 points', Array.from({ length: 100 }, (_, i) => [i, i * 0.5]), {}, 2, 2); fit('2 points', [[0, 0], [30, 10]], {}, 2, 2);
{ const n = g.fitCurve(dense(sq4, 50), { closed: true, corners: false }); ok(n.every(q => !q.c), 'corners: false'); log('  square with corners: false ->', n.length, 'nodes'); }
{ const p = Array.from({ length: 5000 }, (_, i) => { const a = i / 200; return [600 + a * 18 * Math.cos(a), 600 + a * 18 * Math.sin(a)]; }), t0 = performance.now(), n = g.fitCurve(p, {}); log(`  5000-point spiral -> ${n.length} nodes, ${(performance.now() - t0).toFixed(1)} ms`); }
for (const c of [false, true]) for (const p of [[], [[5, 5]], [[5, 5], [5, 5]], Array(20).fill([3, 4]), [[0, 0], [1e-9, 0]], [[0, 0], [10, 0], [0, 0]], [[0, 0], [10, 0], [20, 0]], [[NaN, 1], [2, 3]]]) { const n = g.fitCurve(p, { closed: c }); ok(Array.isArray(n) && finite(n), 'degenerate fit ' + JSON.stringify(p).slice(0, 30)); }

// ---- sampling ----
log('samplePath');
const swirl = { closed: false, nodes: [N(-360, 120, 0, 0, 60, -80, 0, 0.6), N(-180, -60, -70, 30, 70, -30, 0, 1), N(20, 60, -70, -40, 70, 40, 0, 1.3), N(200, -80, -60, 50, 60, -50, 0, 1), N(360, 40, -40, -60, 0, 0, 0, 0.5)] };
const randPath = (k, closed, R = 150) => ({ closed, nodes: Array.from({ length: k }, () => N(rr(-R, R), rr(-R, R), rr(-60, 60), rr(-60, 60), rr(-60, 60), rr(-60, 60), 1, rr(0.4, 1.6))) });
for (const tol of [0.1, 0.75, 3]) {
  let worst = 0, count = 0; for (let k = 0; k < 40; k++) { const p = k ? randPath(5, k % 2 === 0) : swirl, f = g.flattenPath(p, tol); count += f.length / 2; for (let s = 0; s < g.segCount(p); s++) for (let j = 0; j < 100; j++) worst = Math.max(worst, polyD(f, ...g.segPoint(p.nodes[s], p.nodes[(s + 1) % p.nodes.length], j / 100), p.closed)); }
  log(`  tolerance ${tol}: worst deviation ${worst.toFixed(3)}, ${(count / 40).toFixed(0)} points on average`); ok(worst <= tol * 1.001, 'flatness', worst);
}
ok(g.samplePath({ closed: true, nodes: g.rectPath(100, 50).nodes }).length === 4, 'rectangle = 4 samples'); { const s = g.samplePath(swirl); ok(['x', 'y', 'w', 'seg', 't'].every(k => k in s[0]) && s[s.length - 1].t === 1 && s[s.length - 1].w === 0.5, 'sample shape'); }
{ const p = structuredClone(swirl), a = g.flattenPath(p); p.nodes[2].x += 50; ok(g.flattenPath(p) !== a && polyD(g.flattenPath(p), p.nodes[2].x, p.nodes[2].y, false) < 1e-3, 'cache notices a mutated draft'); ok(g.flattenPath(swirl) === g.flattenPath(swirl), 'cache hit'); }

// ---- tubes ----
log('tubes');
const eight = { closed: true, nodes: [N(-100, 0, 0, -60), N(0, 0, -40, -40), N(100, 0, 0, 60), N(0, 0, 40, -40)] }, zig = { closed: false, nodes: [N(0, 0, 0, 0, 0, 0, 1), N(200, 20, 0, 0, 0, 0, 1), N(20, 50, 0, 0, 0, 0, 1), N(220, 120, 0, 0, 0, 0, 1)] }, hairpin = { closed: false, nodes: [N(0, 0, 0, 0, 100, 0), N(0, 14, 100, 0, 0, 0)] }, loop = { closed: false, nodes: [N(-150, 60, 0, 0, 120, 40), N(0, -80, 100, 0), N(150, 60, -120, 40, 0, 0)] }, circle = g.ellipsePath(80, 80), short = { closed: false, nodes: [N(0, 0), N(8, 0)] }, line = { closed: false, nodes: [N(0, 0), N(200, 0)] };
const shapes = { line, swirl, zig, hairpin, loop, eight, circle, short, back: { closed: false, nodes: [N(0, 0), N(100, 0), N(20, 0)] }, wave: { closed: false, nodes: Array.from({ length: 9 }, (_, i) => N(i * 40, i % 2 ? 40 : 0, -20, 0, 20, 0, 0, 1 + (i % 3) * 0.4)) } };
for (let i = 0; i < 30; i++) { shapes['random' + i] = randPath(3 + i % 5, i % 3 === 0); if (i % 2) for (const n of shapes['random' + i].nodes) n.w = 1; }
// Distance to the centre line minus the radius there, from a dense sampling: < 0 inside. For round caps that is the exact tube.
const field = (path, width) => { const s = g.samplePath(path, 0.05), pts = []; for (let i = 0; i < s.length - (path.closed ? 0 : 1); i++) { const a = s[i], b = s[(i + 1) % s.length], k = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y)) || 1; for (let j = 0; j < k; j++) pts.push([a.x + (b.x - a.x) * j / k, a.y + (b.y - a.y) * j / k, (a.w + (b.w - a.w) * j / k) * width / 2]); } const l = s[s.length - 1]; if (!path.closed) pts.push([l.x, l.y, l.w * width / 2]); return (x, y) => { let d = Infinity; for (const p of pts) d = Math.min(d, Math.hypot(p[0] - x, p[1] - y) - p[2]); return d; }; };
let wrong = 0, tested = 0, rawKept = 0, worstArea = 0, nodesMax = 0, overlap = 0;
for (const [name, path] of Object.entries(shapes)) for (const width of [6, 26, 70]) for (const caps of ['round', 'flat', 'taper']) {
  const item = { type: 'tube', paths: [path], width, caps }, r = g.itemPolygons(item, 0.3), t = g.tubePolygon(path, width, caps, 0.3), polys = t.ring ? t.ring : [t];
  ok(finite(r.polys) && finite(polys), 'finite ' + name); ok(!!t.ring === path.closed, 'ring shape ' + name); ok(r.rule === 'nonzero' && r.polys.length > 0, 'polys ' + name + width + caps);
  const same = (x, y) => inOf(r, x, y) === inOf({ polys, rule: 'nonzero' }, x, y), f = caps === 'round' && !(name.startsWith('random') && path.nodes[0].w !== 1) && field(path, width), b = g.polysBounds(r.polys), eo = { polys: r.polys, rule: 'evenodd' };
  for (let k = 0; k < 250; k++) {
    const x = rr(b.x0 - 5, b.x1 + 5), y = rr(b.y0 - 5, b.y1 + 5); if (Math.min(...r.polys.map(p => polyD(p, x, y))) < 1) continue; tested++;
    if (!same(x, y)) { wrong++; if (wrong < 6) log('   tubePolygon and itemPolygons differ', name, width, caps, x | 0, y | 0); } if (inOf(eo, x, y) !== inOf(r, x, y)) { rawKept++; if (rawKept < 6) log('   rules differ', name, width, caps); }
    // (Paths whose width changes fast are left out: the edge is drawn square to the line, not as an envelope of discs.)
    if (f) { const d = f(x, y); if (Math.abs(d) > 1.2 && inOf(r, x, y) !== d < 0) { overlap++; if (overlap < 10) log('   coverage differs from the true tube', name, width, x | 0, y | 0, d.toFixed(2)); } }
  }
  for (const s of g.samplePath(path, 2).slice(caps === 'round' ? 0 : 1, caps === 'round' ? undefined : -1)) if (width * s.w > 2 && caps !== 'taper') ok(inOf(r, s.x + 0.013, s.y + 0.011) , `centre line inside ${name} ${width} ${caps}`);
  const o = g.tubeToOutline(path, width, caps), A = sum(g.itemPolygons(item, 0.05).polys), B = evenOdd(o), e = Math.abs(A - B) / A; if (e > worstArea) worstArea = e; ok(e < 0.02, `outline area ${name} ${width} ${caps}`, `${(e * 100).toFixed(2)}% ${A.toFixed(0)} ${B.toFixed(0)}`); ok(finite(o), 'outline finite'); nodesMax = Math.max(nodesMax, ...o.map(p => p.nodes.length));
  if (width === 26 && !name.startsWith('random')) log(`  ${name} ${caps}: polygon ${r.polys.map(p => p.length / 2).join('+')} points, outline ${o.map(p => p.nodes.length).join('+')} nodes, area error ${(e * 100).toFixed(2)}%`);
}
log(`  ${tested} points tested: tubePolygon vs itemPolygons ${wrong} wrong, even-odd vs nonzero ${rawKept}, coverage vs true tube ${overlap}; worst outline area error ${(worstArea * 100).toFixed(2)}%, most nodes in one path ${nodesMax}`);
ok(!wrong && !rawKept && !overlap, 'tube coverage');
{ const w = (p, wd, c, x) => { const f = g.tubePolygon(p, wd, c, 0.1), ys = []; for (let i = 0, n = f.length, j = n - 2; i < n; j = i, i += 2) if ((f[i] > x) !== (f[j] > x)) ys.push(f[j + 1] + (f[i + 1] - f[j + 1]) * (x - f[j]) / (f[i] - f[j])); return Math.max(...ys) - Math.min(...ys); };
  ok(Math.abs(w(line, 26, 'flat', 100) - 26) < 1e-3, 'width'); const fl = g.polysBounds([g.tubePolygon(line, 26, 'flat')]), ro = g.polysBounds([g.tubePolygon(line, 26, 'round', 0.1)]); ok(fl.x0 === 0 && fl.x1 === 200, 'flat caps end at the end'); ok(Math.abs(ro.x0 + 13) < 0.15 && Math.abs(ro.x1 - 213) < 0.15, 'round caps reach a radius further', JSON.stringify(ro));
  log('  taper widths of a 26 tube at 2, 10, 20, 39, 100 px:', [2, 10, 20, 39, 100].map(x => w(line, 26, 'taper', x).toFixed(1)).join(' ')); ok(w(line, 26, 'taper', 2) < 4 && Math.abs(w(line, 26, 'taper', 41) - 26) < 0.1, 'taper');
  const v = { closed: false, nodes: [N(0, 0, 0, 0, 0, 0, 1), N(100, 0, 0, 0, 0, 0, 1), N(0, 6, 0, 0, 0, 0, 1)] }, b = g.polysBounds([g.tubePolygon(v, 20)]); ok(b.x1 < 110.5, 'no spike at a sharp turn', b.x1); }

{ const fat = g.tubePolygon(g.ellipsePath(20, 20), 60); ok(fat.ring && fat.ring[1].length === 0 && Math.abs(area(fat.ring[0]) - Math.PI * 2500) < 150, 'a ring whose hole has closed'); ok(g.tubeToOutline(g.ellipsePath(20, 20), 60).length === 1, 'its outline has no hole');
  const two = g.itemPolygons({ type: 'tube', width: 20, caps: 'flat', paths: [line, { closed: false, nodes: [N(100, -50), N(100, 50)] }] }); ok(two.polys.length === 1 && Math.abs(sum(two.polys) - 5600) < 1, 'two crossing tubes merge', sum(two.polys)); }
// ---- editing ----
log('editing');
let dSplit = 0, dW = 0, wSplit = 0;
for (let k = 0; k < 200; k++) { const p = k % 5 ? randPath(4, k % 2 === 0) : swirl, seg = Math.floor(rnd() * g.segCount(p)), t = rnd(), before = JSON.stringify(p), { path, index } = g.splitSegment(p, seg, t); ok(JSON.stringify(p) === before && path.nodes.length === p.nodes.length + 1 && index === seg + 1, 'split shape');
  const f = g.flattenPath(path, 0.002), h = g.flattenPath(p, 0.002); for (let i = 0; i < f.length; i += 2 * Math.ceil(f.length / 200)) dSplit = Math.max(dSplit, polyD(h, f[i], f[i + 1], p.closed)); for (let i = 0; i < h.length; i += 2 * Math.ceil(h.length / 200)) dSplit = Math.max(dSplit, polyD(f, h[i], h[i + 1], p.closed));
  const s = g.samplePath(p, 0.01), m = path.nodes[index]; let bw = 0; for (let i = 0; i < s.length; i++) { const q = s[i]; if (q.seg === seg && q.t <= t) { const z = s[i + 1], last = !z || z.seg !== seg, zt = last ? 1 : z.t, zw = last ? p.nodes[(seg + 1) % p.nodes.length].w : z.w; bw = q.w + (zw - q.w) * (t - q.t) / (zt - q.t || 1); } } wSplit = Math.max(wSplit, Math.abs(bw - m.w)); }
log(`  splitSegment: curve moves at most ${dSplit.toFixed(4)} px, width by ${wSplit.toFixed(3)}`); ok(dSplit < 0.01, 'split', dSplit); ok(wSplit < 0.05, 'split width', wSplit);
ok(g.splitSegment(g.rectPath(100, 100), 3, 0.5).path.nodes[4].x === -50, 'split closing side');
let dRem = 0; for (let k = 0; k < 100; k++) { const p = k % 2 ? swirl : g.ellipsePath(120, 80), { path, index } = g.splitSegment(p, k % g.segCount(p), rr(0.15, 0.85)), q = g.removeNode(path, index), f = g.flattenPath(q, 0.01), h = g.flattenPath(p, 0.01); ok(q.nodes.length === p.nodes.length, 'remove count'); for (let i = 0; i < h.length; i += 2) dRem = Math.max(dRem, polyD(f, h[i], h[i + 1], p.closed)); }
log(`  split then removeNode: curve comes back within ${dRem.toFixed(3)} px`); ok(dRem < 0.1, 'remove', dRem);
{ const e = g.removeNode(g.ellipsePath(100, 100), 1), f = g.flattenPath(e, 0.05); let d = 0; for (let a = 0; a < 6.28; a += 0.05) d = Math.max(d, polyD(f, Math.cos(a) * 100, Math.sin(a) * 100)); log(`  circle r 100 minus one of its 4 nodes: off by ${d.toFixed(2)} px`); ok(d < 4, 'circle remove', d); const s = g.removeNode(g.rectPath(100, 100), 0); ok(s.nodes.length === 3 && s.nodes.every(n => !n.ix && !n.ox), 'rectangle remove stays straight'); }
{ const poly = { closed: true, nodes: Array.from({ length: 6 }, (_, i) => N(100 * Math.cos(i * Math.PI / 3), 100 * Math.sin(i * Math.PI / 3), 0, 0, 0, 0, 1)) }; let p = poly; for (let i = 0; i < 6; i++) p = g.autoHandles(p, i); const f = g.flattenPath(p, 0.01); let d = 0; for (let i = 0; i < f.length; i += 2) d = Math.max(d, Math.abs(Math.hypot(f[i], f[i + 1]) - 100)); log(`  autoHandles on a hexagon: circle within ${d.toFixed(3)} px`); ok(d < 0.1, 'auto circle', d);
  const c = g.setNodeKind(poly, 0, false).nodes[0]; ok(!c.c && Math.hypot(c.ix, c.iy) > 10 && Math.abs(c.ix * c.oy - c.iy * c.ox) < 1e-6, 'setNodeKind smooth'); ok(g.setNodeKind(p, 0, true).nodes[0].c === 1, 'setNodeKind corner'); }
{ const p = randPath(6, true), m = [0.8, 0.5, -0.3, 1.2, 40, -7], q = g.transformPath(p, m), a = g.segPoint(p.nodes[1], p.nodes[2], 0.3), b = g.segPoint(q.nodes[1], q.nodes[2], 0.3); ok(Math.hypot(m[0] * a[0] + m[2] * a[1] + m[4] - b[0], m[1] * a[0] + m[3] * a[1] + m[5] - b[1]) < 1e-9, 'transform'); 
  for (const c of [true, false]) { const p2 = randPath(5, c), r = g.reversePath(p2); ok(Math.abs(g.pathLength(p2) - g.pathLength(r)) < 1e-6 && JSON.stringify(g.reversePath(r)) === JSON.stringify(p2), 'reverse twice'); if (c) ok(r.nodes[0].x === p2.nodes[0].x, 'reverse keeps the first node'); } }
{ let d = 0, dl = 0; for (let k = 0; k < 100; k++) { const p = randPath(5, k % 2 === 0), b = g.pathBounds(p), e = g.polysBounds([g.flattenPath(p, 0.001)]); d = Math.max(d, ...Object.keys(b).map(q => Math.abs(b[q] - e[q]))); const s = g.samplePath(p, 0.001); let l = 0; for (let i = 1; i < s.length + (p.closed ? 1 : 0); i++) l += Math.hypot(s[i % s.length].x - s[i - 1].x, s[i % s.length].y - s[i - 1].y); dl = Math.max(dl, Math.abs(l - g.pathLength(p)) / l); } log(`  pathBounds vs fine sampling ${d.toFixed(4)} px, pathLength ${(dl * 100).toFixed(4)}%`); ok(d < 0.005, 'bounds', d); ok(dl < 1e-3, 'length', dl); ok(Math.abs(g.pathLength(circle) / (160 * Math.PI) - 1) < 3e-4, 'circle length'); }
{ let d = 0; for (let k = 0; k < 400; k++) { const p = k % 4 ? randPath(5, k % 2 === 0) : swirl, x = rr(-200, 200), y = rr(-200, 200), r = g.nearestOnPath(p, x, y); let m = Infinity; for (let s = 0; s < g.segCount(p); s++) for (let j = 0; j <= 500; j++) { const q = g.segPoint(p.nodes[s], p.nodes[(s + 1) % p.nodes.length], j / 500); m = Math.min(m, Math.hypot(q[0] - x, q[1] - y)); } d = Math.max(d, r.dist - m); const q = g.segPoint(p.nodes[r.seg], p.nodes[(r.seg + 1) % p.nodes.length], r.t); ok(Math.hypot(q[0] - r.x, q[1] - r.y) < 1e-9, 'nearest consistent'); } log(`  nearestOnPath: at most ${d.toFixed(5)} px worse than brute force`); ok(d < 1e-3, 'nearest', d); }
{ let p = g.ellipsePath(120, 80); for (let i = 0; i < 12; i++) p = g.splitSegment(p, (i * 5) % p.nodes.length, 0.5).path; const q = g.simplifyPath(p, 0.5), f = g.flattenPath(q, 0.01), h = g.flattenPath(p, 0.01); let d = 0; for (let i = 0; i < h.length; i += 2) d = Math.max(d, polyD(f, h[i], h[i + 1])); log(`  simplifyPath: ${p.nodes.length} -> ${q.nodes.length} nodes, off by ${d.toFixed(2)} (tolerance 0.5)`); ok(q.nodes.length <= 6 && d < 0.6, 'simplify'); let s = swirl; for (let i = 0; i < 6; i++) s = g.splitSegment(s, i, 0.5).path; const u = g.simplifyPath(s, 1); const W = Math.max(...u.nodes.map(n => n.w)); log(`  simplifyPath on a tube: ${s.nodes.length} -> ${u.nodes.length} nodes, widest ${W.toFixed(2)} (was 1.30)`); ok(Math.abs(W - 1.3) < 0.06, 'simplify width');
  ok(g.simplifyPath(g.rectPath(100, 50), 1).nodes.length === 4, 'rectangle simplify');
  const wob = { closed: true, nodes: Array.from({ length: 20 }, (_, i) => { const a = i / 20 * 2 * Math.PI, r = 100 + (i % 2 ? 6 : -6); return N(Math.cos(a) * r, Math.sin(a) * r, 0, 0, 0, 0, 1); }) }, rough = p => { const r = p.nodes.map(n => Math.hypot(n.x, n.y)); return [Math.max(...r) - Math.min(...r), r.reduce((a, b) => a + b) / r.length]; }; let sm = wob; for (let i = 0; i < 3; i++) sm = g.smoothPath(sm, 0.8); log(`  smoothPath x3: wobble ${rough(wob)[0].toFixed(1)} -> ${rough(sm)[0].toFixed(1)}, radius ${rough(sm)[1].toFixed(1)}`); ok(rough(sm)[0] < 8 && Math.abs(rough(sm)[1] - 100) < 1.5, 'smooth'); ok(JSON.stringify(g.smoothPath(swirl, 0)) === JSON.stringify(swirl), 'smooth 0'); checkNodes('smooth', g.smoothPath(g.rectPath(100, 60), 0.3).nodes); }
{ const r = g.rectPath(200, 100, 20); ok(r.nodes.length === 8 && Math.abs(sum([g.flattenPath(r, 0.01)]) - (20000 - 400 * (4 - Math.PI))) < 3, 'round rect'); for (const [w, h, c, n] of [[100, 100, 50, 4], [200, 100, 50, 6], [100, 200, 99, 6], [200, 100, 0, 4]]) { const p = g.rectPath(w, h, c), b = g.pathBounds(p); ok(p.nodes.length === n && b.x0 === -w / 2 && b.y1 === h / 2, `rect ${w} ${h} ${c}`, p.nodes.length); const rr2 = Math.min(c, w / 2, h / 2); ok(Math.abs(sum([g.flattenPath(p, 0.01)]) - (w * h - rr2 * rr2 * (4 - Math.PI))) < w * h * 0.001, 'rect area'); checkNodes('rect', p.nodes); } }

// ---- hit tests, items ----
log('items');
{ let bad = 0, n = 0; for (let k = 0; k < 40; k++) { const type = k % 2 ? 'tube' : 'outline', it = { type, x: rr(-50, 50), y: rr(-50, 50), rot: rr(0, 360), scale: rr(0.3, 3), width: 24, caps: 'round', paths: [randPath(4, type === 'outline')] }, tol = 6, F = g.itemPolygons(it, 0.02).polys.map(p => { const o = []; for (let i = 0; i < p.length; i += 2) o.push(...toCanvas(it, p[i], p[i + 1])); return o; }), rule = g.itemPolygons(it, 0.02).rule;
  for (let j = 0; j < 200; j++) { const x = rr(-400, 400), y = rr(-400, 400), d = Math.min(...F.map(p => polyD(p, x, y))); if (Math.abs(d - tol) < 1.1 || d < 1.1) continue; n++; if (g.hitItem(it, x, y, tol) !== (inOf({ polys: F, rule }, x, y) || d < tol)) bad++; } } log(`  hitItem: ${bad} of ${n} differ from brute force`); ok(!bad, 'hit');
  const set = growPaint(newPaintSet(), 30000); for (let i = 0; i < 30000; i++) { set.x[i] = rr(-300, 300); set.y[i] = rr(-300, 300); set.r[i] = rr(0.3, 2); } set.n = 30000; const pi = { type: 'paint', x: 10, y: 20, rot: 30, scale: 1.5 }; let pb = 0;
  for (let j = 0; j < 300; j++) { const x = rr(-600, 600), y = rr(-600, 600); let h = false; for (let i = 0; i < set.n; i++) { const q = toCanvas(pi, set.x[i], set.y[i]); if (Math.hypot(q[0] - x, q[1] - y) <= set.r[i] * 1.5 + 2 - 1e-4) { h = true; break; } } if (h !== g.hitItem(pi, x, y, 2, set)) pb++; } ok(pb <= 1, 'paint hit', pb);
  const t0 = performance.now(); for (let j = 0; j < 200; j++) g.hitItem(pi, 9999, 9999, 2, set); log(`  hitItem on 30000 particles (a miss): ${((performance.now() - t0) / 200).toFixed(3)} ms`); ok(g.hitItem(pi, 0, 0, 5) === false && g.itemBounds(pi) === null, 'paint without a set'); }
{ const { doc, paint } = demoDoc(); for (const l of doc.layers) for (const it of l.items) { const r = g.itemPolygons(it), set = paint.get(it.id), b = g.itemCanvasBounds(it, set), lb = g.itemBounds(it, set); log(`  demo ${it.name}: ${r.polys.length} polys, ${r.polys.reduce((a, p) => a + p.length / 2, 0)} points, ${r.rule}, box ${Object.values(b).map(v => v.toFixed(0)).join(' ')}`); ok(finite(r) && finite(b) && lb && b.x1 > b.x0 && b.x0 > -100 && b.x1 < 1380 && b.y0 > -100 && b.y1 < 820, 'demo ' + it.name); ok((it.type === 'paint') === !r.polys.length, 'demo polys'); ok(it.type === 'paint' || g.itemPolygons(it) === r, 'same object while unchanged');
  if (it.type !== 'paint') { const box = g.polysBounds(g.itemPolygons(it, 0.01).polys.map(p => { const o = []; for (let i = 0; i < p.length; i += 2) o.push(...toCanvas(it, p[i], p[i + 1])); return o; })); ok(Object.keys(b).every(k => Math.abs(b[k] - box[k]) < 0.3), 'canvas box ' + it.name); } } }

// ---- nothing breaks on nothing ----
for (const nodes of [[], [N(5, 5)], [N(5, 5), N(5, 5)], [N(5, 5, 0, 0, 9, 9), N(5, 5, -9, 9)], [N(0, 0), N(10, 0), N(0, 0)], [N(0, 0), N(0, 0), N(10, 0), N(10, 0)], [N(0, 0), N(10, 0), N(20, 0), N(5, 0)]]) for (const closed of [false, true]) {
  const p = { closed, nodes }, what = `degenerate ${nodes.length} ${closed}`, before = JSON.stringify(p); try {
    const all = [g.samplePath(p), g.flattenPath(p), g.pathBounds(p), g.pathLength(p), g.splitSegment(p, 0, 0.5), g.removeNode(p, 0), g.removeNode(p, 1), g.removeNode(p, 99), g.setNodeKind(p, 0, false), g.setNodeKind(p, 1, true), g.autoHandles(p, 0), g.autoHandles(p, 1), g.transformPath(p, [1, 0, 0, 1, 2, 3]), g.simplifyPath(p, 1), g.smoothPath(p, 1), g.reversePath(p)];
    for (const caps of ['round', 'flat', 'taper']) for (const w of [0, 10]) { const it = { type: 'tube', paths: [p], width: w, caps, x: 0, y: 0, rot: 0, scale: 1 }; all.push(g.tubePolygon(p, w, caps), g.tubeToOutline(p, w, caps), g.itemPolygons(it), g.itemBounds(it), g.itemCanvasBounds(it), g.hitItem(it, 5, 5, 2)); }
    const o = { type: 'outline', paths: [p], x: 0, y: 0, rot: 0, scale: 1 }; all.push(g.itemPolygons(o), g.itemBounds(o), g.hitItem(o, 5, 5, 2)); ok(finite(all), what + ' finite'); const nr = g.nearestOnPath(p, 1, 2); ok(!Object.values(nr).some(Number.isNaN), what + ' nearest'); ok(JSON.stringify(p) === before, what + ' mutated');
  } catch (e) { ok(false, what, e.stack.split('\n').slice(0, 4).join(' | ')); }
}
ok(g.itemPolygons({ type: 'outline', paths: [] }).polys.length === 0 && g.itemPolygons({ type: 'paint' }).polys.length === 0, 'no paths');

// ---- speed ----
{ const time = (name, k, fn) => { const t0 = performance.now(); for (let i = 0; i < k; i++) fn(i); log(`  ${name}: ${((performance.now() - t0) / k).toFixed(3)} ms`); }, big = { closed: false, nodes: Array.from({ length: 60 }, (_, i) => N(i * 20, (i % 2) * 60, -10, 0, 10, 0)) }; log('speed (each on a new object)');
  const fresh = (p, over) => ({ type: 'tube', width: 44, caps: 'taper', ...over, paths: [structuredClone(p)] });
  for (let i = 0; i < 200; i++) g.itemPolygons(fresh(swirl)); time('itemPolygons, 5-node tube', 200, () => g.itemPolygons(fresh(swirl))); time('itemPolygons, 60-node tube, self-overlapping', 50, () => g.itemPolygons(fresh(big))); time('itemPolygons, 8-node outline', 500, () => g.itemPolygons({ type: 'outline', paths: [g.rectPath(300, 200, 40)] })); time('tubeToOutline, 5 nodes', 50, () => g.tubeToOutline(structuredClone(swirl), 44, 'round')); const it = fresh(big); g.itemPolygons(it); time('itemPolygons again, unchanged', 20000, () => g.itemPolygons(it)); }

// ---- wavy edges and strokes (round 4) ----
{ log('wavy edges and strokes');
  const D = await import('../js/core/doc.js');
  const lineItem = (edge, over = {}) => D.newItem('tube', { width: 30, edge, paths: [{ closed: false, nodes: [N(0, 0), N(400, 0)] }], ...over });
  const far = (a, b) => { let m = 0; for (const p of a) for (let i = 0; i < p.length; i += 2) { let d = Infinity; for (const q of b) d = Math.min(d, polyD(q, p[i], p[i + 1])); m = Math.max(m, d); } return m; };
  const clean = g.itemPolygons(lineItem({})).polys, A0 = sum(clean);
  ok(g.itemPolygons(lineItem({ kind: 'sine', amp: 0 })).polys[0].length === clean[0].length && g.itemPolygons(lineItem({ kind: 'none', amp: 9 })).polys[0].length === clean[0].length, 'no edge leaves the polygon alone');
  for (const kind of ['sine', 'noise']) for (const mirror of [false, true]) for (const amp of [3, 8]) for (const freq of [0.5, 2, 8]) {
    const it = lineItem({ kind, freq, amp, mirror }), r = g.itemPolygons(it), what = `line ${kind} mirror ${mirror} amp ${amp} freq ${freq}`, snake = kind === 'sine' && !mirror;
    let d = far(r.polys, clean); if (snake) { d = 0; for (const p of r.polys) for (let i = 0; i < p.length; i += 2) if (!g.pointInPolys({ polys: clean, rule: 'nonzero' }, p[i], p[i + 1])) d = Math.max(d, polyD(clean[0], p[i], p[i + 1])); }   // a snaking line may fold inside itself; only what leaves the clean line counts
    ok(r.polys.length >= 1 && finite(r.polys), what + ' finite loops'); if (!snake || freq < 8) ok(r.polys.length === 1, what + ' one loop', r.polys.length); ok(d <= amp + 0.8, what + ' stays within the size', d); ok(d >= amp * (snake && freq >= 8 ? 0.7 : kind === 'sine' ? 0.9 : 0.35), what + ' reaches the size', d);
    ok(g.itemPolygons(it) === r, what + ' remembered'); ok(JSON.stringify(Array.from(g.itemPolygons(lineItem({ kind, freq, amp, mirror })).polys[0])) === JSON.stringify(Array.from(r.polys[0])), what + ' same every time');
    if (snake && freq <= 2) { const wl = 100 / freq, P = r.polys[0]; let worst = 0; for (let i = 0; i < P.length; i += 2) if (P[i] > 40 && P[i] < 360) { let m = Infinity; for (let x = P[i] - 30; x <= P[i] + 30; x += 0.25) m = Math.min(m, Math.hypot(P[i] - x, P[i + 1] - amp * Math.sin(x / wl * 2 * Math.PI))); worst = Math.max(worst, Math.abs(m - 15)); } ok(worst < 0.5, what + ' keeps its width as it snakes', worst); }
    if (mirror) { const P = r.polys[0]; let worst = 0; for (let i = 0; i < P.length; i += 2) if (P[i] > 20 && P[i] < 380) worst = Math.max(worst, polyD(P, P[i], -P[i + 1])); ok(worst < 0.6, what + ' both sides alike', worst); }
    const b = g.itemBounds(it); ok(b.y1 <= 15 + amp + 0.5 && b.y0 >= -15 - amp - 0.5 && b.y1 > 15 + amp * 0.3, what + ' bounds follow', JSON.stringify(b));
    ok(g.hitItem(it, 200, 0) && !g.hitItem(it, 200, 15 + amp + 2), what + ' hit test');
  }
  ok(JSON.stringify(Array.from(g.itemPolygons(lineItem({ kind: 'noise', amp: 6, seed: 1 })).polys[0])) !== JSON.stringify(Array.from(g.itemPolygons(lineItem({ kind: 'noise', amp: 6, seed: 2 })).polys[0])), 'another seed, another noise');
  { const it = lineItem({ kind: 'sine', amp: 40, mirror: true }, { width: 20 }), r = g.itemPolygons(it); ok(r.polys.every(p => { for (let i = 0; i < p.length; i += 2) if (p[i] > 30 && p[i] < 370 && Math.abs(p[i + 1]) < 1) return false; return true; }), 'a size larger than the line never pinches it through'); }
  // a closed line and a closed shape: no seam where the wave meets itself
  const seam = (polys, lim) => polys.every(p => { for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) if (Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]) > lim) return false; return true; });
  for (const kind of ['sine', 'noise']) {
    const ring = D.newItem('tube', { width: 24, edge: { kind, freq: 3, amp: 5 }, paths: [g.ellipsePath(120, 90)] }), rr2 = g.itemPolygons(ring);
    ok(rr2.polys.length === 2 && seam(rr2.polys, 10), `closed line ${kind}: two loops, no seam`, rr2.polys.length);
    const sh = D.newItem('outline', { edge: { kind, freq: 2, amp: 5 }, paths: [g.rectPath(200, 100, 20)] }), base = g.itemPolygons(D.newItem('outline', { paths: [g.rectPath(200, 100, 20)] })).polys, r = g.itemPolygons(sh), d = far(r.polys, base);
    ok(r.polys.length === 1 && seam(r.polys, 8) && d <= 5.6 && d >= 2, `shape ${kind}: within the size, no seam`, d); ok(r.rule === 'evenodd', 'shape rule');
    const b = g.itemBounds(sh); ok(b.x1 > 101 && b.x1 <= 105.6, `shape ${kind} bounds`, b.x1);
  }
  // any path, any edge: finite
  for (let k = 0; k < 150; k++) { const n = 2 + Math.floor(rnd() * 6), nodes = Array.from({ length: n }, () => N(rr(-200, 200), rr(-200, 200), rr(-80, 80), rr(-80, 80), rr(-80, 80), rr(-80, 80), rnd() < 0.3 ? 1 : 0, rr(0.2, 2))), tube = rnd() < 0.6;
    const it = D.newItem(tube ? 'tube' : 'outline', { width: rr(1, 80), caps: ['round', 'flat', 'taper'][k % 3], edge: { kind: k % 2 ? 'sine' : 'noise', freq: rr(0.05, 30), amp: rr(0, 60), mirror: rnd() < 0.5, seed: k }, paths: [{ closed: rnd() < 0.4, nodes }] });
    try { const r = g.itemPolygons(it); ok(finite(r.polys) && finite(g.itemBounds(it)) && typeof g.hitItem(it, 0, 0, 2) === 'boolean', 'random wavy item finite'); } catch (e) { ok(false, 'random wavy item', e.stack.split('\n').slice(0, 3).join(' | ')); } }
  { const long = D.newItem('tube', { width: 20, edge: { kind: 'noise', freq: 4, amp: 5 }, paths: [{ closed: false, nodes: Array.from({ length: 200 }, (_, i) => N(i * 30, Math.sin(i) * 200)) }] }), t0 = performance.now(), r = g.itemPolygons(long), ms = performance.now() - t0; log(`  200-node zigzag with a noisy edge: ${r.polys.reduce((a, p) => a + p.length / 2, 0)} points, ${ms.toFixed(0)} ms`); ok(ms < 400, 'wavy long line is quick', ms); }

  // strokes
  const shape = (over = {}) => D.newItem('outline', { x: 50, y: 20, paths: [g.rectPath(200, 100)], ...over }), s0 = shape(), s1 = shape({ stroke: { width: 12 } }), st = D.strokeItem(s1);
  ok(s0.stroke === null && D.strokeItem(s0) === null && D.strokeItem(lineItem({})) === null && D.strokeItem(shape({ stroke: {}, op: 'subtract' })) === null, 'no stroke: none');
  ok(st && st.id === s1.id + '~stroke' && st.owner === s1.id && st.type === 'tube' && st.width === 12 && st.material === s1.material && st.x === 50 && st.paths[0].closed && D.strokeItem(s1) === st && D.ownerId(st.id) === s1.id && D.ownerId(s1.id) === s1.id, 'the stroke as an item');
  ok(JSON.stringify(D.drawnItems({ items: [s0, s1] }).map(i => i.id)) === JSON.stringify([s0.id, s1.id, st.id]), 'drawn above its shape'); { const b = shape({ stroke: { below: true } }); ok(D.drawnItems({ items: [b] })[0].owner === b.id, 'or below it'); const L = { items: [s1] }; ok(D.drawnItems(L) === D.drawnItems(L), 'same list while the layer is the same'); }
  { const b0 = g.itemCanvasBounds(s0), b1 = g.itemCanvasBounds(s1); ok(Math.abs(b1.x1 - b0.x1 - 6) < 0.1 && Math.abs(b0.y0 - b1.y0 - 6) < 0.1, 'bounds include the stroke', JSON.stringify(b1)); ok(g.hitItem(s1, 50 + 104, 20) && !g.hitItem(s0, 50 + 104, 20) && !g.hitItem(s1, 50 + 108, 20), 'the stroke is hit as the shape'); ok(g.itemPolygons(s1).polys.length === 1 && g.itemPolygons(st).polys.length === 2, 'fill and stroke apart'); }
  for (const kind of ['sine', 'noise']) for (const path of [g.ellipsePath(150, 100), g.rectPath(260, 150, 30)]) { const it = D.newItem('outline', { paths: [path], edge: { kind, freq: 2, amp: 6 }, stroke: { width: 8 } }), fill = g.itemPolygons(it).polys[0], S2 = g.itemPolygons(D.strokeItem(it)).polys;
    let worst = 0; for (let i = 0; i < fill.length; i += 2) { const dd = S2.map(q => polyD(q, fill[i], fill[i + 1])); worst = Math.max(worst, Math.abs(Math.min(...dd) - 4)); } ok(S2.length === 2 && worst < 1.2, `a stroke follows its shape's wavy edge (${kind})`, worst); }
  { const open = D.newItem('outline', { stroke: {}, paths: [{ closed: false, nodes: [N(0, 0), N(100, 0), N(100, 100)] }] }); ok(D.strokeItem(open).paths[0].closed && D.strokeItem(open).paths[0].nodes === open.paths[0].nodes && g.itemPolygons(D.strokeItem(open)).polys.length === 2, 'an open outline is stroked all round, as it is filled'); }
  { const d = D.newDoc(); d.materials[1].texture = { color: 'a1', normal: 'a2', size: 99999 }; d.materials[2].texture = { size: 64 }; d.layers[0].items.push(shape({ stroke: { material: 'gone', color: '#12ab34' }, edge: { kind: 'wobble', freq: -4 } })); d.palette = ['#ABCDEF', 'nope', '#123456']; d.canvas.bg.image = 'bg';
    const n = D.normalizeDoc(d), it = n.layers[0].items[0]; ok(it.stroke.material === '' && it.stroke.color === '#12ab34' && it.edge.kind === 'none' && it.edge.freq === D.LIMITS.edgeFreq[0], 'normalize: stroke and edge', JSON.stringify([it.stroke, it.edge]));
    ok(n.materials[1].texture.size === D.LIMITS.texSize[1] && n.materials[1].texture.height === null && n.materials[2].texture === null && n.materials[0].texture === null, 'normalize: texture'); ok(JSON.stringify(n.palette) === '["#abcdef","#123456"]', 'normalize: palette'); ok([...D.usedAssets(n)].sort().join() === 'a1,a2,bg', 'usedAssets', [...D.usedAssets(n)].join());
    ok(D.usesMaterial(shape({ material: 'm1', stroke: { material: 'm2' } }), 'm2') && !D.usesMaterial(shape({ material: 'm1' }), 'm2'), 'usesMaterial'); }
  { const b = D.normalizeBrush({ scatter: 0.8, grain: 0.1 }), c = D.normalizeBrush({ scatter: 0.8, lay: { spread: 0.2 } }); ok(b.lay.spread === 0.8 && b.splat.reach === 0.8 && b.lay.grain === 0.1 && b.splat.grain === 0.1 && b.lay.rate === 0.5 && !('scatter' in b) && c.lay.spread === 0.2 && c.splat.reach === 0.8 && JSON.stringify(D.normalizeBrush({})) === JSON.stringify(D.DEFAULT_BRUSH), 'an old brush keeps its scatter and grain'); }
}
log(`${passes} checks passed, ${fails} failed`); process.exit(fails ? 1 : 0);
