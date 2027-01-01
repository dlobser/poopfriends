// node dev/figure-arms.mjs [folder] (the Studio's arms-test.mjs, with the beat running at 120, and the karaoke's own poses counted apart): how far arms sink into bodies. Every friend in every pose (two turns, 24 moments, 48 of a loop): each arm lump the figure strung (sleeve, hand, feathers) is
// walked along its length and held against the big lumps of the body (rump, chest, belly, head, the goose's neck). Units: hundredths of his height. The first 12 units from the shoulder do not count.
// sunk: how deep the skin of the arm is under the skin of the body (its own thickness is about 10: that much is an arm quite gone). through: moments when the middle of an arm is 2 or more inside.
const base = new URL(`../js/${process.argv[2] || 'figure'}/`, import.meta.url);
const { recall, sculpt, memory } = await import(new URL('figure.js', base)), { createLumps } = await import(new URL('lumps.js', base)), { POSES } = await import(new URL('poses.js', base)), CAT = await import(new URL('../core/catalog.js', base));
const k = createLumps(), NEW = new Set(['sway', 'bop', 'steptouch', 'hips', 'clap', 'shimmy', 'chicken', 'robot', 'pump', 'skyarms', 'runman', 'kicks', 'bumshake', 'hit8', 'drop', 'sing', 'croon', 'belt', 'singout', 'mictap']), LOOP = new Set([...Object.values(CAT.ACTS).filter((a) => a.loop).map((a) => a.pose), ...NEW]), rows = [], who = {}, dt = 1 / 60; let all = 0, n = 0, thru = 0;
const inside = (s, x, y, z) => { x -= s.c[0]; y -= s.c[1]; z -= s.c[2]; const a = x * s.x[0] + y * s.x[1] + z * s.x[2], b = x * s.y[0] + y * s.y[1] + z * s.y[2], c = x * s.z[0] + y * s.z[1] + z * s.z[2], f = Math.hypot(a / s.rx, b / s.ry, c / s.rz), g = Math.hypot(a / s.rx ** 2, b / s.ry ** 2, c / s.rz ** 2) || 1e-6; return f < 0.05 ? -Math.min(s.rx, s.ry, s.rz) : f * (f - 1) / g; };
export function depth() {
  let sunk = 0, mid = 0; const d = k.data;
  for (const [sh, i0, i1] of k.arms) for (let i = i0; i < i1; i++) {
    const j = i * 24, coil = d[j + 3] === 2, m = coil ? 8 : 0;
    for (let e = 0; e <= m; e++) {
      const t = m ? e / m : 0, u = 1 - t, p = [0, 1, 2].map((a) => d[j + a] + (coil ? 2 * u * t * d[j + 8 + a] + t * t * d[j + 4 + a] : 0)), r = coil ? d[j + 11] * u + d[j + 7] * t : Math.min(d[j + 8], d[j + 9], d[j + 10]);
      if (Math.hypot(p[0] - sh[0], p[1] - sh[1], p[2] - sh[2]) < 12) continue;
      for (const s of k.solids) { const q = inside(s, ...p); sunk = Math.max(sunk, r - q); mid = Math.max(mid, -q); }
    }
  }
  return [sunk, mid];
}
for (const id of CAT.ANIMAL_IDS) for (const pose of POSES) {
  let sum = 0, c = 0, top = 0, at = 0, deep = 0;
  for (const turn of [0, 1]) {
    const m = memory(id), f = { id, x: 0, y: 0, face: 1, turn, pose: 'idle', poseT: 0, talk: 0 }; let T = 0; for (let i = 0; i < 24; i++) { f.poseT = T += dt; f.beat = 0; recall(m, f, 0, T, dt); }
    f.pose = pose; const N = LOOP.has(pose) ? 288 : 144; for (let i = 0; i < N; i++) { f.poseT = i * dt; f.beat = i * dt * 2; f.talk = NEW.has(pose) ? 0.5 + 0.5 * Math.sin(i * 0.3) : 0; T += dt; const r = recall(m, f, 0, T, dt); if (i % 6 !== 5) continue; sculpt(k, id, r, T); const [s, mid] = depth(); sum += s; c++; if (mid > 2) deep++; if (s > top) { top = s; at = f.poseT; } }
  }
  rows.push([sum / c, top, at, deep / c, id, pose]); all += sum; n += c; thru += deep; const w = who[id] = who[id] || [0, 0, 0]; w[0] += sum; w[1] += c; w[2] += deep;
}
rows.sort((a, b) => b[0] - a[0]); const F = (v, w = 6, p = 1) => v.toFixed(p).padStart(w);
console.log('  sunk  worst     at  through'); for (const [a, b, t, d, id, pose] of rows.slice(0, 25)) console.log(F(a), F(b), F(t, 6, 2), F(d * 100, 6, 0) + '%  ', id, pose);
const by = {}; for (const [a, , , d, , pose] of rows) { const p = by[pose] = by[pose] || [0, 0]; p[0] += a / 9; p[1] += d / 9; } console.log('worst poses: ' + Object.entries(by).sort((a, b) => b[1][0] - a[1][0]).slice(0, 14).map(([p, v]) => `${p} ${v[0].toFixed(1)}`).join(', '));
console.log('dances: ' + [1, 2, 3, 4, 5].map((i) => `dance${i} ${by['dance' + i][0].toFixed(1)} (${(by['dance' + i][1] * 100).toFixed(0)}%)`).join(', ')); console.log('by friend: ' + Object.entries(who).map(([i, w]) => `${i} ${(w[0] / w[1]).toFixed(1)} (${(w[2] / w[1] * 100).toFixed(0)}%)`).join(', '));
console.log(`whole cast: arms sunk ${(all / n).toFixed(2)} on average, through a body in ${(thru / n * 100).toFixed(1)}% of ${n} moments`);
const fresh = rows.filter((r) => NEW.has(r[5])), F0 = (v) => v.toFixed(1); console.log('\nthe new poses, by themselves:'); for (const [a, b, t, d, id, pose] of [...fresh].sort((a, b) => b[3] - a[3] || b[0] - a[0]).slice(0, 14)) console.log(F(a), F(b), F(t, 6, 2), F(d * 100, 6, 0) + '%  ', id, pose);
console.log([...NEW].filter((n) => by[n]).map((n) => `${n} ${F0(by[n][0])} (${F0(by[n][1] * 100)}%)`).join(', ')); console.log(`new poses together: sunk ${F0(fresh.reduce((s, r) => s + r[0], 0) / fresh.length)} on average, through a body in ${F0(fresh.reduce((s, r) => s + r[3], 0) / fresh.length * 100)}% of moments`);
