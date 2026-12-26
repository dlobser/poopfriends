// node dev/field-test.mjs : the baked-paint core (js/core/field.js, bakeBlobs in particles.js)
import * as F from '../js/core/field.js';
import { newPaintSet, growPaint, clonePaint, bakeBlobs } from '../js/core/particles.js';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m}: ${a} vs ${b}`);

// one blob: the kernel sum at its centre is 1, at its radius FIELD_THR
for (const res of [1, 2, 4]) { const f = F.newField(res); F.stampBlob(f, 100.3, -50.7, 10, 255, 0, 0);
  near(F.fieldSample(f, 100.3, -50.7)[4], 1, 0.02, 'centre W res ' + res); near(F.fieldSample(f, 110.3, -50.7)[4], F.FIELD_THR, 0.03, 'edge W res ' + res);
  const s = F.fieldSample(f, 100.3, -50.7); near(s[0] / s[3], 1, 0.01, 'colour'); near(s[5] / s[4], 10, 0.05, 'M / W = r');
  const b = F.fieldBounds(f); ok(b && b.x0 < 86 && b.x1 > 114 && b.y0 < -64 && b.y1 > -37 && b.x0 > 80 && b.x1 < 120, 'bounds ' + JSON.stringify(b));
  ok(F.fieldHit(f, 105, -50.7) && !F.fieldHit(f, 112, -50.7) && F.fieldHit(f, 112, -50.7, 3), 'hit'); }
// tiny blobs keep their total
{ const f = F.newField(1); F.stampBlob(f, 10.2, 10.6, 0.3, 9, 9, 9); let W = 0; for (const t of f.tiles.values()) for (let o = 0; o < F.TT; o++) W += t.w[o * 2];
  const exact = Math.PI * (0.3 * 1.6) ** 2 / 3; near(W, exact, exact * 0.6, 'tiny blob total'); }
// copies share tiles until one writes
{ const a = F.newField(2); F.stampBlob(a, 0, 0, 8, 10, 20, 30); const b = F.cloneField(a), t0 = [...a.tiles.values()][0];
  ok([...b.tiles.values()].includes(t0), 'shared'); const before = F.fieldSample(b, 0, 0)[4];
  F.stampBlob(a, 0, 0, 8, 200, 20, 30); near(F.fieldSample(b, 0, 0)[4], before, 1e-9, 'clone untouched by a write to the original'); near(F.fieldSample(a, 0, 0)[4], before * 2, 1e-6, 'original changed');
  F.eraseField(b, -20, 0, 20, 0, 30); ok(F.fieldEmpty(b) && F.fieldBounds(b) === null, 'erased clone is empty'); near(F.fieldSample(a, 0, 0)[4], before * 2, 1e-6, 'original untouched by erasing the clone'); }
// erase leaves what is outside the brush, and does not copy tiles it does not touch
{ const a = F.newField(2); F.stampBlob(a, 0, 0, 8, 1, 1, 1); F.stampBlob(a, 300, 0, 8, 1, 1, 1); const b = F.cloneField(a), far = F.readTile(a, 9, 0) || F.readTile(a, 9, -1);
  ok(F.eraseField(b, 0, 0, 0, 0, 10), 'erase reports a change'); near(F.fieldSample(b, 0, 0)[4], 0, 1e-9, 'gone under the brush'); ok(F.fieldSample(b, 9, 0)[4] > 0.05, 'kept outside');
  ok([...b.tiles.values()].some(t => [...a.tiles.values()].includes(t)), 'untouched tiles still shared'); ok(!F.eraseField(b, 1000, 1000, 1001, 1000, 10), 'nothing there'); }
// flip
{ const a = F.newField(2); F.stampBlob(a, 37.5, -12, 6, 255, 128, 0); const b = F.flipField(a, -1, 1), c = F.flipField(a, -1, -1);
  near(F.fieldSample(b, -37.5, -12)[4], F.fieldSample(a, 37.5, -12)[4], 1e-6, 'flip h'); near(F.fieldSample(c, -37.5, 12)[4], F.fieldSample(a, 37.5, -12)[4], 1e-6, 'flip hv'); near(F.fieldSample(b, 37.5, -12)[4], 0, 1e-9, 'flip moved it'); }
// pack and unpack
{ const a = F.newField(4); for (let i = 0; i < 40; i++) F.stampBlob(a, i * 7 - 100, Math.sin(i) * 60, 2 + i % 5, i * 6, 255 - i * 6, 77); const p = F.packField(a), b = F.unpackField(p);
  ok(b && b.tiles.size === a.tiles.size, 'tile count'); for (const [x, y] of [[0, 0], [-90, 10], [100, -40]]) near(F.fieldSample(b, x, y)[4], F.fieldSample(a, x, y)[4], 1e-9, 'unpack');
  ok(F.unpackField({ ...p, res: 99 }) === null && F.unpackField(null) === null, 'refuses nonsense'); }
// bakeBlobs: the oldest set blobs go, wet ones and the order stay, and the picture is the same
{ const s = newPaintSet(4); growPaint(s, 300); for (let i = 0; i < 300; i++) { s.x[i] = i * 3; s.y[i] = (i * 37) % 50; s.r[i] = 3 + (i % 4); s.life[i] = i % 10 === 0 ? 2 : 0; s.seed[i] = i; s.cr[i] = i % 256; s.cg[i] = 100; s.cb[i] = 50; } s.n = 300;
  const snap = clonePaint(s), n = bakeBlobs(s, 100);
  ok(n === 100 && s.n === 200, 'count ' + n + ' ' + s.n); ok(s.seed[0] === 0 && s.life[0] > 0, 'the wet first blob stayed first'); let sorted = true; for (let i = 1; i < s.n; i++) if (s.seed[i] < s.seed[i - 1]) sorted = false; ok(sorted, 'order kept');
  ok(snap.n === 300 && snap.baked === null, 'snapshot unchanged'); const kept = new Set(Array.from(s.seed.subarray(0, s.n)));
  // kernel sum of baked + live equals kernel sum of all, at a few points
  const W = (set, x, y, skip) => { let w = 0; for (let i = 0; i < set.n; i++) { if (skip && skip(i)) continue; const d2 = ((set.x[i] - x) ** 2 + (set.y[i] - y) ** 2) / (set.r[i] * 1.6) ** 2; if (d2 < 1) w += (1 - d2) ** 2; } return w; };
  for (const [x, y] of [[50, 20], [120.5, 31], [200, 10], [333, 25]]) near(F.fieldSample(s.baked, x, y)[4] + W(s, x, y), W(snap, x, y), 0.03, 'same sum at ' + x);
  ok(bakeBlobs(s) === 170 && s.n === 30, 'bake all leaves the wet: ' + s.n); const c = clonePaint(s); ok(c.baked && c.baked !== s.baked && c.baked.tiles.size === s.baked.tiles.size, 'clonePaint copies the field'); }
// speed
{ const f = F.newField(2), t = performance.now(); for (let i = 0; i < 5000; i++) F.stampBlob(f, (i * 13) % 900, (i * 29) % 600, 7, 90, 60, 30); console.log('5000 blobs r7 at res 2:', (performance.now() - t).toFixed(0), 'ms,', f.tiles.size, 'tiles'); }
console.log(fails ? fails + ' FAILED' : 'field: all passed'); process.exit(fails ? 1 : 0);
