// node dev/arms-test.mjs: how far arms sink into their own bodies, over every move and every fighter (from poostudio/dev/arms-test.mjs). Each arm lump is walked along its length and held against the big lumps
// of the body (rump, chest, belly, head, the goose's neck). Units: hundredths of his height. The first 12 from the shoulder do not count. through: moments when the middle of an arm is 2 or more inside.
import { createLumps, STRIDE } from '../js/clay/lumps.js'; import { sculpt } from '../js/clay/figure.js'; import { rigOf } from '../js/art/anim.js'; import { CAST } from '../js/core/catalog.js'; import { SCENES, play } from './scenes.js';
const k = createLumps(), rows = [], who = {}, by = {}; let all = 0, n = 0, thru = 0, cost = 0, calls = 0, lumps = 0;
const inside = (s, x, y, z) => { x -= s.c[0]; y -= s.c[1]; z -= s.c[2]; const a = x * s.x[0] + y * s.x[1] + z * s.x[2], b = x * s.y[0] + y * s.y[1] + z * s.y[2], c = x * s.z[0] + y * s.z[1] + z * s.z[2], f = Math.hypot(a / s.rx, b / s.ry, c / s.rz), g = Math.hypot(a / s.rx ** 2, b / s.ry ** 2, c / s.rz ** 2) || 1e-6; return f < 0.05 ? -Math.min(s.rx, s.ry, s.rz) : f * (f - 1) / g; };
function depth(H) {
  let sunk = 0, mid = 0; const d = k.data, u1 = 100 / H;
  for (const [sh, i0, i1] of k.arms) for (let i = i0; i < i1; i++) { const j = i * STRIDE, coil = d[j + 3] === 2, m = coil ? 8 : 0;
    for (let e = 0; e <= m; e++) { const t = m ? e / m : 0, u = 1 - t, p = [0, 1, 2].map((a) => d[j + a] + (coil ? 2 * u * t * d[j + 8 + a] + t * t * d[j + 4 + a] : 0)), r = coil ? d[j + 11] * u + d[j + 7] * t : Math.min(d[j + 8], d[j + 9], d[j + 10]);
      if (Math.hypot(p[0] - sh[0], p[1] - sh[1], p[2] - sh[2]) * u1 < 12) continue; for (const s of k.solids) { const q = inside(s, ...p); sunk = Math.max(sunk, (r - q) * u1); mid = Math.max(mid, -q * u1); } } }
  return [sunk, mid];
}
for (const c of CAST) for (const name of Object.keys(SCENES)) { const o = c.id === 'cow' ? 'rabbit' : 'cow', P = play(name, [c.id, o]); let T = 0, i = 0; const seen = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]];
  while (P.t < P.S.len) { P.step(); T += 1 / 60; i++; for (const f of P.b.fighters) { const t0 = performance.now(); sculpt(k, f, rigOf(f, T), T); cost += performance.now() - t0; calls++; lumps = Math.max(lumps, k.n); if (f.i && f.char.id !== c.id && c.id !== 'cow') continue; if (i % 3) continue; const [s, mid] = depth(f.char.size[1]), z = seen[f.i]; z[0] += s; z[1]++; if (mid > 2) z[2]++; if (s > z[3]) { z[3] = s; z[4] = P.t; } } }
  seen.forEach((z, p) => { if (!z[1]) return; const id = p ? o : c.id, key = name + (p ? ' (other)' : ''); rows.push([z[0] / z[1], z[3], z[4], z[2] / z[1], id, key]); all += z[0]; n += z[1]; thru += z[2]; for (const [m, q] of [[who, id], [by, key]]) { const w = m[q] = m[q] || [0, 0, 0]; w[0] += z[0]; w[1] += z[1]; w[2] += z[2]; } }); }
rows.sort((a, b) => b[3] - a[3] || b[0] - a[0]); const F = (v, w = 6, p = 1) => v.toFixed(p).padStart(w);
console.log('  sunk  worst     at  through'); for (const [a, b, t, d, id, s] of rows.slice(0, 16)) console.log(F(a), F(b), F(t, 6, 2), F(d * 100, 6, 0) + '%  ', id, s);
const say = (m) => Object.entries(m).sort((a, b) => b[1][2] / b[1][1] - a[1][2] / a[1][1]).slice(0, 12).map(([i, w]) => `${i} ${(w[0] / w[1]).toFixed(1)} (${(w[2] / w[1] * 100).toFixed(0)}%)`).join(', ');
console.log('by move: ' + say(by)); console.log('by fighter: ' + say(who)); console.log(`all: arms sunk ${(all / n).toFixed(2)} on average, through a body in ${(thru / n * 100).toFixed(1)}% of ${n} moments. A figure is strung in ${(cost / calls).toFixed(3)} ms, at most ${lumps} lumps`);
