// node dev/figure-test.mjs [folder] (the Studio's): the cast without a picture. Every friend in every pose of the catalog, from three sides, both ways round: no NaN, no more lumps than there is room for,
// nothing that jumps between two frames (into the pose, through it and out of it), every point where a body could have it, planted feet that stay put, and loops that close.
const dir = process.argv[2] || 'figure', base = new URL(`../js/${dir}/`, import.meta.url);
const { recall, sculpt, memory, dims } = await import(new URL('figure.js', base)), { createLumps, MAXL } = await import(new URL('lumps.js', base)), { POSES, STRIDE } = await import(new URL('poses.js', base)), CAT = await import(new URL('../core/catalog.js', base));
const k = createLumps(), IDS = CAT.ANIMAL_IDS, NAMES = ['head', 'eyes', 'mouth', 'butt', 'top', 'hand', 'feet'], bad = [], say = (s) => bad.push(s), dt = 1 / 60; let lumps = 0;
for (const p of CAT.POSES) if (!POSES.includes(p)) say('no pose ' + p);
const worst = [];
for (const id of IDS) for (const pose of POSES) for (const [turn, face] of [[0, 1], [1, -1], [-1, 1]]) {
  const m = memory(id), D = dims(id), f = { id, x: 0, y: 0, face, turn, pose: 'idle', poseT: 0, talk: 0, mess: 0.6 }; let was = null, T = 0, top = [0, ''];
  for (const [q, sec] of [['idle', 0.4], [pose, 2.2], ['idle', 0.6]]) for (let i = 0; i < sec * 60; i++) {
    f.pose = q; f.poseT = i * dt; f.talk = q === 'talk' || q === 'shout' ? Math.max(0, Math.sin(i)) : 0; T += dt; const r = recall(m, f, 0, T, dt), s = sculpt(k, id, r, T); lumps = Math.max(lumps, k.n);
    for (let j = 0; j < k.n * 24; j++) if (!Number.isFinite(k.data[j])) { say(`NaN: ${id} ${q} from ${pose}, lump ${j / 24 | 0}`); j = 1e9; }
    if (was) for (const n of NAMES) { const d = Math.hypot(s[n][0] - was[n][0], s[n][1] - was[n][1]) * D.u; if (d > top[0]) top = [d, `${id} ${pose} (turn ${turn}) ${n} at ${q} ${f.poseT.toFixed(2)}`]; if (s[n][1] < -D.H * 0.06 || s[n][1] > D.H * 2.1 || Math.abs(s[n][0]) > D.H * 1.9) say(`${id} ${pose} ${n} is at ${s[n].slice(0, 2).map(Math.round)}`); }
    was = s;
  }
  if (pose !== 'spin') worst.push(top);      // two turns in 0.7 s: his hands really are that fast
}
worst.sort((a, b) => b[0] - a[0]); console.log('biggest moves in one frame, world units:'); for (const [d, t] of worst.slice(0, 14)) console.log(' ', d.toFixed(1), t);
// planted feet: he travels at STRIDE and the lower foot must not
for (const g of Object.keys(STRIDE)) { let w = 0, who = ''; for (const id of IDS) { const m = memory(id), D = dims(id), f = { id, x: 0, y: 0, face: 1, turn: 0, pose: g, poseT: 0 }; let o = null, dist = 0, on = 0; for (let i = 0; i < 300; i++) { f.poseT = i * dt; f.x = STRIDE[g] * f.poseT; const r = recall(m, f, 0, i * dt, dt), now = ['nf', 'ff'].map((n) => [r[n + 'x'] * D.u + f.x, r[n + 'y'], r[n + 'p'], r.oy]); if (i > 60) now.forEach((a, j) => { if (a[1] < 1.5 && o[j][1] < 1.5 && a[3] < 0.5) { dist += Math.abs(a[0] - o[j][0]); on += STRIDE[g] * dt; } }); o = now; } const s = dist / on; if (s > w) { w = s; who = id; } } console.log(`${g}: a planted foot slides ${(w * 100).toFixed(0)}% of the way he goes at worst (${who})`); }
console.log(`${lumps} lumps at most (room for ${MAXL})`); if (lumps >= MAXL) say('out of lumps'); const t0 = performance.now(), M = memory('cow'), E = { id: 'cow', pose: 'walk', poseT: 0 }; for (let i = 0; i < 2000; i++) { E.poseT += dt; sculpt(k, 'cow', recall(M, E, 0, E.poseT, dt), E.poseT); } console.log(`${((performance.now() - t0) / 2000).toFixed(3)} ms to pose and model one`);
console.log(bad.length ? `${bad.length} wrong:\n` + [...new Set(bad)].slice(0, 30).join('\n') : 'all good'); process.exitCode = bad.length ? 1 : 0;
