// node poofps/dev/splat-test.mjs : the splats (CONTRACT.md section 10). Every triangle is held against a second, slow reading of the map.
import { level, loadLevel, sectorAt, trace } from '../js/map/index.js';
import { createSplat } from '../js/splat/index.js';
import { splatHash, drip, dripCount, DRIP_LOW } from '../js/splat/glsl.js';
import { rng } from '../js/core/util.js';
import { DT } from '../js/core/catalog.js';
let passed = 0, failed = 0; const t00 = performance.now();
const ok = (v, what) => { if (v) passed++; else if (++failed < 30) console.log('  FAIL ' + what); return v; };
const group = async (name, f) => { const t = performance.now(), p = passed, q = failed, say = await f(); console.log(`${failed > q ? 'FAIL' : 'ok  '} ${name}: ${passed - p} checks, ${Math.round(performance.now() - t)} ms${say ? '. ' + say : ''}`); };
const A = { floor: 0, ceil: 128, light: 200, wall: 'tile_white', ftex: 'floor_check', ctex: 'ceil_plaster' }, kit = () => level({ id: 't' });
const inTri = (t, i, x, y, e) => { const c = (a, b) => { const dx = t[i + b] - t[i + a], dy = t[i + b + 1] - t[i + a + 1]; return (dx * (y - t[i + a + 1]) - dy * (x - t[i + a])) / Math.hypot(dx, dy); }; return c(0, 2) > -e && c(2, 4) > -e && c(4, 0) > -e; };
const inSector = (s, x, y, e) => { for (let i = 0; i < s.tris.length; i += 6) if (inTri(s.tris, i, x, y, e)) return true; return false; };
const height = (map, z, ref) => { const s = map.sectors[ref >> 2], h = ref & 3; return h === 0 ? z : h === 1 ? s.floor + z : s.ceil - z; };
/** a wall point: is there a wall part facing (nx, ny) in sector `s` at this place and height, by the live heights? */
function onWall(map, s, x, y, z, nx, ny, e) {
  for (const i of s.lines) {
    const l = map.lines[i], t = ((x - l.x1) * l.dx + (y - l.y1) * l.dy) / l.len; if (t < -e || t > l.len + e || Math.abs((x - l.x1) * l.nx + (y - l.y1) * l.ny) > e) continue;
    for (const side of [0, 1]) {
      const me = side ? l.back : l.front, o = side ? l.front : l.back, g = side ? -1 : 1; if (!me || me.sector !== s.i || l.nx * g * nx + l.ny * g * ny < 0.9999) continue; if (z < s.floor - e || z > s.ceil + e) continue;
      if (!o) { if (me.mid !== 'sky') return true; continue; } if (o.sector === me.sector) continue; const b = map.sectors[o.sector];
      if (z <= b.floor + e && b.floor > s.floor && me.lower !== 'sky') return true; if (z >= b.ceil - e && b.ceil < s.ceil && me.upper !== 'sky') return true;
    }
  }
  return false;
}
/** every triangle of [from, to) lies on its surface */
function sound(map, sp, tag, from = 0, to = sp.count, e = 0.02) {
  const v = sp.verts, kinds = new Set();
  for (let i = from; i < to; i += 3) {
    const o = i * 16, ref = v[o + 3], light = map.sectors[v[o + 11]], nx = v[o + 12], ny = v[o + 13], nz = v[o + 14], P = []; for (let k = 0; k < 3; k++) { const q = o + k * 16; P.push([v[q], v[q + 1], height(map, v[q + 2], ref)]); if (v[q + 4] < -1e-4 || v[q + 4] > 1.0001 || v[q + 5] > 1.0001 || v[q + 5] < (v[q + 8] === 1 ? DRIP_LOW : 0) - 1e-3) ok(false, `${tag}: uv ${v[q + 4]}, ${v[q + 5]}`); }
    for (const [a, b] of [[1 / 3, 1 / 3], [0.98, 0.01], [0.01, 0.98], [0.01, 0.01], [0.49, 0.49], [0.5, 0.02], [0.02, 0.5]]) {
      const c = 1 - a - b, x = P[0][0] * c + P[1][0] * a + P[2][0] * b, y = P[0][1] * c + P[1][1] * a + P[2][1] * b, z = P[0][2] * c + P[1][2] * a + P[2][2] * b;
      const good = nz === 0 ? onWall(map, light, x, y, z, nx, ny, e) : Math.abs(z - (nz > 0 ? light.floor : light.ceil)) < e && (nz > 0 ? light.ftex : light.ctex) !== 'sky' && light.ceil > light.floor && inSector(light, x, y, e);
      if (!ok(good, `${tag}: triangle ${i / 3} at (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}) normal ${nx.toFixed(2)},${ny.toFixed(2)},${nz} sector ${light.i}`)) break;
    }
    const a = P[0], b = P[1], c = P[2], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2], area = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2;
    const d = (p, q) => Math.hypot(v[o + p * 16 + 4] - v[o + q * 16 + 4], v[o + p * 16 + 5] - v[o + q * 16 + 5]) * v[o + 9]; if (Math.abs(d(0, 1) - Math.hypot(ux, uy, uz)) > 0.05 || Math.abs(d(0, 2) - Math.hypot(wx, wy, wz)) > 0.05) ok(false, `${tag}: triangle ${i / 3} is stretched`); ok(area > 0.005, `${tag}: a triangle with no area`);
    kinds.add(nz === 0 ? `w${nx.toFixed(3)},${ny.toFixed(3)}` : nz > 0 ? 'f' + light.floor : 'c');
  }
  return kinds;
}
const shoot = (map, sp, g, x, y, z, a, slope, size, tint = 0) => { const h = trace(map, x, y, z, x + Math.cos(a) * 3000, y + Math.sin(a) * 3000, z + slope * 3000); if (h && !h.sky) sp.handle([{ type: 'land', ...h, size, tint }], g); return h; };
const run = (sp, g, s) => { for (let i = Math.round(s / DT); i > 0; i--) { g.time += DT; sp.step(DT, g.time); } };
const somewhere = (map, r) => { for (;;) { const s = r.pick(map.sectors), x = r.range(s.box[0], s.box[2]), y = r.range(s.box[1], s.box[3]); if (s.ceil > s.floor && sectorAt(map, x, y) === s) return [x, y, r.range(s.floor + 0.5, s.ceil - 0.5)]; } };
const test = await loadLevel('test');

await group('the test level, 1500 shots from everywhere', () => {
  const r = rng(11), sp = createSplat(test, { max: 60000 }), g = { time: 1 }; let n = 0;
  for (let i = 0; i < 1500; i++) { const from = sp.count; shoot(test, sp, g, ...somewhere(test, r), r.range(0, 6.3), r.range(-0.8, 0.8), r.pick([18, 26, 52, 100, 120]), r.int(5)); n += sp.count - from; } const lands = sp.stats.lands;
  sound(test, sp, 'test'); const c = sp.count; run(sp, g, 8); sound(test, sp, 'test, droplets and drips', Math.min(c, sp.count)); ok(!sp.drops.length, 'droplets all gone'); ok(lands > 1000, 'most landed: ' + lands);
  return `${lands} landed, ${(n / 3 / lands).toFixed(1)} triangles a land over all sizes`;
});
await group('doors and lifts half way', () => {
  const r = rng(5); for (const m of test.sectors) if (m.machine) { if (m.machine.type === 'door') m.ceil = m.floor + 40; if (m.machine.type === 'lift') m.floor = 30; if (m.machine.type === 'floor') m.floor = (m.floor0 + m.machine.to) / 2; if (m.machine.type === 'ceil') m.ceil = 50; if (m.machine.type === 'crusher') m.ceil = 60; }
  const sp = createSplat(test, { max: 60000 }), g = { time: 1 }; for (let i = 0; i < 1500; i++) shoot(test, sp, g, ...somewhere(test, r), r.range(0, 6.3), r.range(-0.8, 0.8), r.pick([26, 60, 120])); sound(test, sp, 'half way'); for (const s of test.sectors) { s.floor = s.floor0; s.ceil = s.ceil0; }
});
await group('200 random paintings', () => {
  const r = rng(77); let lands = 0, maps = 0;
  for (let k = 0; k < 200; k++) {
    const L = kit(), box = k & 1, q = (v) => (box ? Math.round(v / 8) * 8 : Math.round(v)); L.room(A, L.box(0, 0, 400, 400));
    for (let i = 0, n = 3 + r.int(12); i < n; i++) { const p = box ? L.box(q(r() * 400), q(r() * 400), q(16 + r() * 200), q(16 + r() * 200)) : L.ngon(q(r() * 400), q(r() * 400), 16 + r.int(110), 3 + r.int(9), r() * 6); if (r() < 0.25) L.solid(p); else { const f = r.pick([0, 0, 8, 16, 48]); L.room({ ...A, floor: f, ceil: f + r.pick([40, 80, 128 - f, 128 - f]), ctex: r() < 0.1 ? 'sky' : 'ceil_plaster' }, p); } }
    let map; try { map = L.done({ loose: true }); } catch (e) { ok(/crosses|area|twice/.test(e.message), e.message); continue; } maps++; const sp = createSplat(map, { max: 20000 }), g = { time: 1 };
    for (let i = 0; i < 40; i++) shoot(map, sp, g, ...somewhere(map, r), r.range(0, 6.3), r.range(-0.9, 0.9), r.pick([20, 40, 90])); lands += sp.stats.lands; sound(map, sp, `painting ${k}`);
  }
  return `${maps} maps, ${lands} lands`;
});
await group('round corners, over steps', () => {
  const L = kit(); L.room(A, L.box(0, 0, 400, 400)); L.solid(L.box(200, 200, 64, 64)); L.room({ ...A, floor: 16 }, L.box(300, 0, 100, 100)); L.room(A, L.box(0, 300, 400, 100)); L.room({ ...A, ceil: 80 }, L.box(0, 0, 100, 100)); const map = L.done({ loose: true }), g = { time: 1 };
  const one = (x0, y0, z0, x1, y1, z1, size) => { const sp = createSplat(map), h = trace(map, x0, y0, z0, x1, y1, z1); sp.handle([{ type: 'land', ...h, size, tint: 0 }], g); return [...sound(map, sp, 'corner')].sort(); };
  let k = one(200, 150, 60, 395, 150, 60, 40); k = one(60, 200, 60, -50, 290, 60, 40); ok(k.length === 1 && k[0][0] === 'w', 'a plain wall is one surface: ' + k); k = one(200, 350, 60, 394, 401, 60, 40); ok(k.length === 2, 'inner corner: ' + k);
  k = one(150, 210, 60, 220, 210, 60, 40); ok(k.length === 2, 'outer corner: ' + k); k = one(250, 50, 8, 350, 50, 8, 40); ok(k.includes('f0') && k.includes('f16') && k.length === 3, 'riser, tread and floor: ' + k); k = one(350, 50, 60, 288, 50, 0, 40); ok(k.includes('f0') && k.includes('f16') && k.length === 3, 'over the edge of a step and down: ' + k);
  k = one(150, 150, 60, 150, 295, -1, 40); ok(k.join() === 'f0', 'the same floor in the next sector: ' + k); k = one(150, 50, 100, 50, 50, 84, 40); ok(k.includes('c') && k.length >= 2, 'lintel and the ceiling behind it: ' + k); k = one(150, 150, 30, 390, 420, 8, 60); ok(k.includes('f0'), 'from the wall out on to the floor: ' + k);
});
await group('nothing on sky, on bars or on friends; fields missing', () => {
  const sp = createSplat(test), g = { time: 1 }; const up = trace(test, 256, 600, 50, 256, 600, 900); ok(up.sky, 'the yard has sky'); sp.handle([{ type: 'land', ...up, size: 40, tint: 0 }], g); ok(sp.count === 0, 'sky takes nothing');
  const bars = trace(test, 300, 690, 50, 500, 690, 50); ok(bars.line.back, 'bars'); sp.handle([{ type: 'land', ...bars, size: 40, tint: 0 }, { type: 'land', x: 250, y: 600, z: 40, nx: 1, ny: 0, nz: 0, kind: 'friend', size: 40, tint: 0 }], g); ok(sp.count === 0 && sp.drops.length === 4, 'bars only dribble'); run(sp, g, 2); ok(sp.count > 0 && !sp.drops.length, 'and that lands'); sound(test, sp, 'bars'); sp.clear(); ok(sp.count === 0, 'clear');
  const h = trace(test, 64, 64, 44, 800, 64, 44); sp.handle([{ type: 'land', x: h.x, y: h.y, z: h.z, nx: h.nx, ny: h.ny, nz: 0, size: 30, tint: 0 }], g); ok(sp.count > 0, 'finds the wall itself'); let c = sp.count; sp.handle([{ type: 'land', x: 100, y: 100, z: 0, nx: 0, ny: 0, nz: 1, size: 30, tint: 0 }], g); ok(sp.count > c, 'finds the floor itself'); c = sp.count; sp.handle([{ type: 'land', ...h, line: h.line.i, sector: h.sector.i, size: 30, tint: 0 }], g); ok(sp.count > c, 'numbers for line and sector'); sound(test, sp, 'found');
});
await group('a splat rides', () => {
  const door = test.sectors.find((s) => s.machine && s.machine.key === 'red'), lift = test.sectors.find((s) => s.machine && s.machine.type === 'lift'), g = { time: 1 }; let sp = createSplat(test);
  const on = (i) => { const v = sp.verts, z = []; for (let k = 0; k < sp.count; k++) if (v[k * 16 + 3] >> 2 === i) z.push(height(test, v[k * 16 + 2], v[k * 16 + 3])); return z; };
  shoot(test, sp, g, 420, 192, 50, 0, 0, 20); let a = on(door.i); ok(a.length >= 6 && Math.min(...a) >= door.floor - 0.01, 'on the door'); door.ceil = 60; let b = on(door.i); ok(a.every((z, i) => Math.abs(b[i] - z - 60) < 0.01), 'goes up with the door'); door.ceil = door.ceil0;
  sp = createSplat(test); lift.floor = 64; shoot(test, sp, g, 950, 496, 30, Math.PI, 0, 20); a = on(lift.i); ok(a.length >= 6, 'on the lift'); lift.floor = 24; b = on(lift.i); ok(a.every((z, i) => Math.abs(b[i] - z + 40) < 0.01), 'goes down with the lift'); lift.floor = lift.floor0;
});
await group('drips', () => {
  const o = {}; let long = 0, short = 9; for (let s = 0; s < 4096; s++) { const n = dripCount(s); ok(n >= 2 && n <= 5, 'two to five'); for (let i = 0; i < n; i++) { drip(s, i, o); ok(o.end >= DRIP_LOW && o.end < 0.2 && o.u > 0.2 && o.u < 0.8, 'a drip in its place'); long = Math.max(long, 0.5 - o.end); short = Math.min(short, 0.5 - o.end); } } ok(splatHash(5, 9) !== splatHash(9, 5), 'hash');
  const sp = createSplat(test), g = { time: 1 }; shoot(test, sp, g, 150, 150, 50, -Math.PI / 2, 0, 40); const grow = sp.verts[15]; ok(grow > 0 && grow < 6, 'they stop after ' + grow); const c = sp.count; run(sp, g, grow + 4); const d = sp.count; ok(d > c, 'pools at the foot'); run(sp, g, 20); ok(sp.count === d, 'and then it is still'); return `from ${short.toFixed(2)} to ${long.toFixed(2)} of the splat's width under its middle`;
});
await group('full, and piling up', () => {
  const r = rng(3), g = { time: 1 }; let sp = createSplat(test, { max: 300 }), worst = 0; for (let i = 0; i < 800; i++) { shoot(test, sp, g, ...somewhere(test, r), r.range(0, 6.3), r.range(-0.5, 0.5), 30); run(sp, g, DT); worst = Math.max(worst, sp.count); const d = sp.dirty; if (d) ok(d[0] >= 0 && d[1] <= sp.count && d[0] <= d[1], `dirty ${d} of ${sp.count}`); if (i % 3 === 0) sp.clean(); } ok(worst <= 900, 'never over max: ' + worst / 3); ok(sp.stats.dropped > 50, 'the oldest went'); sound(test, sp, 'after going round');
  let born = 0; for (let i = 0; i < sp.count; i++) { ok(sp.verts[i * 16 + 7] >= born, 'oldest first'); born = sp.verts[i * 16 + 7]; }
  sp = createSplat(test); let most = 0, wall = 0; for (let i = 0; i < 1000; i++) { shoot(test, sp, g, 150, 150, 50, -Math.PI / 2, 0, 26); run(sp, g, 0.1); most = Math.max(most, sp.count / 3); if (i % 20 === 0) { let n = 0; for (let k = 0; k < sp.count; k += 3) if (sp.verts[k * 16 + 13] === 1) n++; wall = Math.max(wall, n); } } ok(wall < 400, `a thousand on one spot: ${wall} triangles on that wall`); ok(most < 2000, `and ${most} in all`); sound(test, sp, 'pile');
  // a copy kept only through dirty stays true
  sp = createSplat(test, { max: 800 }); const copy = new Float32Array(sp.verts.length); let same = true; for (let i = 0; i < 600; i++) { shoot(test, sp, g, 150, 150, 50, r.range(0, 6.3), r.range(-0.2, 0.2), 30); run(sp, g, 0.05); if (sp.dirty) { copy.set(sp.verts.subarray(sp.dirty[0] * 16, sp.dirty[1] * 16), sp.dirty[0] * 16); sp.clean(); } for (let k = 0; k < sp.count * 16; k += 7) if (copy[k] !== sp.verts[k]) same = false; } ok(same, 'dirty tells everything that changed');
  return `a thousand shots on one spot with their droplets: at most ${wall} triangles on that wall, ${most} with all that flew off and ran down`;
});
await group('prints', () => {
  const sp = createSplat(test), g = { time: 1, player: { x: 60, y: 120, z: 0 } }; sp.handle([{ type: 'land', x: 100, y: 120, z: 0, nx: 0, ny: 0, nz: 1, kind: 'floor', size: 50, tint: 2 }], g); const c0 = () => { let n = 0; const s = []; for (let i = 0; i < sp.count; i += 3) if (sp.verts[i * 16 + 8] === 3) { n++; s.push(sp.verts[i * 16 + 15]); } return s; };
  run(sp, g, 1); for (let i = 0; i < 50; i++) { g.player.x += 8; run(sp, g, DT); } const s = c0(); ok(sp.stats.prints >= 6 && sp.stats.prints <= 12, 'some prints: ' + sp.stats.prints); ok(s.length && s[s.length - 1] < s[0] - 0.4, 'that wear off'); sound(test, sp, 'prints'); return sp.stats.prints + ' prints';
});
await group('the price', () => {
  const r = rng(9), sp = createSplat(test), g = { time: 1, player: { x: 60, y: 120, z: 0 } }, ev = []; let sum = 0, top = 0, n = 0, all = 0; const spots = Array.from({ length: 12 }, () => somewhere(test, r));
  for (let i = 0; i < 60 * 40; i++) {
    ev.length = 0; if (r() < 50 / 60) { const p = r.pick(spots), a = r.range(0, 6.3), h = trace(test, ...p, p[0] + Math.cos(a) * 3000, p[1] + Math.sin(a) * 3000, p[2] + r.range(-500, 500)); if (h && !h.sky) ev.push({ type: 'land', ...h, size: r.range(20, 50), tint: r.int(3) }); }
    if (i % 4 === 0) { const p = r.pick(spots); ev.push({ type: 'spray', x: p[0], y: p[1], z: p[2], vx: r.range(-200, 200), vy: r.range(-200, 200), vz: 150, amount: 20, tint: r.int(3) }); }
    const t = performance.now(); if (ev.length) sp.handle(ev, g); g.time += DT; sp.step(DT, g.time); const d = performance.now() - t; if (i > 300) { sum += d; n++; top = Math.max(top, d); } sp.clean(); all = Math.max(all, sp.drops.length);
  }
  ok(sum / n < 1.5, `${(sum / n).toFixed(2)} ms a step`); return `50 lands and 300 droplets a second for 40 s: ${(sum / n).toFixed(3)} ms a step on average, worst ${top.toFixed(1)} ms; ${Math.round(sp.count / 3)} triangles, at most ${all} droplets; ${JSON.stringify(sp.stats)}`;
});
console.log(`${failed ? 'FAILED ' + failed : 'all good'}: ${passed} checks in ${((performance.now() - t00) / 1000).toFixed(1)} s`); process.exit(failed ? 1 : 0);
