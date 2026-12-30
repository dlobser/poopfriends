// The tell test: can movement alone give a player away?  node poowho/dev/tell-test.mjs [seeds]
// One animal of the twenty is steered by a script. The rest is the crowd. What is measured is only what the screen shows of how each one moves.
//   careful: somebody who tries to look bored. Written apart from the crowd's brain on purpose: no grid, no brain.js, its own habits.
//   (each round another such person: how soon he corrects his course and how long he stands about are drawn anew)
//   other:   a second careful player with other habits (short trips, reluctant to stop)
//   none:    nobody steered at all: the measure of chance
//   runner, spinner, statue, dither: careless ones, who have to be found
import { createRound } from '../js/game/index.js';
import { createRng, mix } from '../js/game/rng.js';
import { createOdd } from '../js/game/odd.js';
import { person } from './person.mjs';
const SEEDS = +process.argv[2] || 120, SECS = 60;

const FEAT = ['walking', 'stops/min', 'stop mean', 'stop short', 'stop long', 'walk mean', 'walk max', 'turns/s walk', 'sharp turns', 'spin still', 'line max', 'straightness', 'wall push', 'at spots', 'near others', 'edge dist', 'fidget s', 'diagonal', 'speed'];
function watchAll(R, steer, id) {
  const n = R.bodies.length, S = R.bodies.map(() => ({ go: 0, stops: [], walks: [], cur: 0, was: null, turn: 0, sharp: 0, spin: 0, push: 0, spot: 0, near: 0, edge: 0, fid: 0, diag: 0, dist: 0, disp: 0, sx: 0, sy: 0, face: 0, x: 0, y: 0, dir: -1, line: 0, lineM: 0 })), odd = createOdd(n), ev = R.bodies, H = 1 / 20; let T = 0;
  const seen = ev.map((b) => ({ id: b.id }));
  for (let k = 0; k < SECS * 60; k++) {
    if (steer) R.input[0].dir = steer(ev[id], R, 1 / 60); R.step(1 / 60); if (k < 60) { for (const b of ev) { S[b.id].x = b.x; S[b.id].y = b.y; S[b.id].face = b.face; } continue; }
    if (k % 3) continue; T += H;
    for (const b of ev) {
      const s = S[b.id], q = seen[b.id]; q.x = b.x; q.y = b.y; q.face = b.face; q.moving = b.moving; q.fidget = b.fidget; q.pose = b.pose; q.there = true;
      const d = Math.hypot(b.x - s.x, b.y - s.y), dt8 = Math.min((b.face - s.face + 8) % 8, (s.face - b.face + 8) % 8);
      if (s.was !== b.moving) { if (s.was !== null) { (s.was ? s.walks : s.stops).push(s.cur); if (s.was) s.disp += Math.hypot(b.x - s.sx, b.y - s.sy); } s.was = b.moving; s.cur = 0; s.sx = b.x; s.sy = b.y; } s.cur += H;
      if (b.moving) { s.go += H; s.dist += d; s.turn += dt8; if (dt8 >= 2) s.sharp++; if (d < 2.4) s.push += H; if (b.face % 2) s.diag += H; s.line = dt8 ? 0 : s.line + d; s.lineM = Math.max(s.lineM, s.line); } else s.spin += dt8;
      if (b.spot >= 0) s.spot += H; let m = 1e9; for (const o of ev) if (o !== b) m = Math.min(m, Math.hypot(o.x - b.x, o.y - b.y)); s.near += Math.min(m, 300) * H; s.edge += Math.min(b.x - R.room.x0, R.room.x1 - b.x, b.y - R.room.y0, R.room.y1 - b.y) * H; if (b.fidget > 0) s.fid += H; s.x = b.x; s.y = b.y; s.face = b.face;
    }
    odd.step(H, seen);
  }
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  return S.map((s, i) => ({ odd: odd.most(i), raw: odd.of[i], f: [s.go / T, s.stops.length / T * 60, mean(s.stops), s.stops.filter((x) => x < 1).length / (s.stops.length || 1), s.stops.filter((x) => x > 6).length / (s.stops.length || 1), mean(s.walks), Math.max(0, ...s.walks), s.turn / (s.go || 1), s.sharp / (s.go || 1), s.spin / T, s.lineM, s.disp / (s.dist || 1), s.push / (s.go || 1), s.spot / T, s.near / T, s.edge / T, s.fid / T, s.diag / (s.go || 1), s.dist / (s.go || 1)] }));
}
const auc = (P, N) => { const a = [...P.map((v) => [v, 1]), ...N.map((v) => [v, 0])].sort((x, y) => x[0] - y[0]); let r = 0, i = 0; while (i < a.length) { let j = i; while (j < a.length && a[j][0] === a[i][0]) j++; for (let k = i; k < j; k++) if (a[k][1]) r += (i + j + 1) / 2; i = j; } return (r - P.length * (P.length + 1) / 2) / (P.length * N.length); };
/** a trained judge (logistic, on the measures and their squares), always tested on rounds it has not seen */
function judge(rounds) {
  const F = 5, out = []; const nf = FEAT.length;
  const mu = [], sd = []; const all = rounds.flatMap((q) => q.s.map((x) => x.f)); for (let k = 0; k < nf; k++) { const v = all.map((f) => f[k]), m = v.reduce((a, b) => a + b, 0) / v.length; mu.push(m); sd.push(Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) || 1); }
  const X = (f) => { const z = f.map((v, k) => Math.max(-4, Math.min(4, (v - mu[k]) / sd[k]))); return [1, ...z, ...z.map((v) => v * v - 1)]; };
  for (let fold = 0; fold < F; fold++) {
    const w = new Float64Array(1 + nf * 2), tr = rounds.filter((_, i) => i % F !== fold).map((q) => ({ x: q.s.map((s) => X(s.f)), id: q.id }));
    for (let e = 0; e < 250; e++) { const g = new Float64Array(w.length); for (const q of tr) { const s = q.x.map((x) => x.reduce((a, v, i) => a + v * w[i], 0)), m = Math.max(...s), p = s.map((v) => Math.exp(v - m)), z = p.reduce((a, b) => a + b, 0); q.x.forEach((x, j) => { const d = (j === q.id ? 1 : 0) - p[j] / z; for (let i = 0; i < w.length; i++) g[i] += d * x[i]; }); } for (let i = 0; i < w.length; i++) w[i] += 0.25 * (g[i] / tr.length - 0.03 * w[i]); }
    rounds.filter((_, i) => i % F === fold).forEach((q) => out.push({ id: q.id, s: q.s.map((s) => X(s.f).reduce((a, v, i) => a + v * w[i], 0)) }));
  }
  return out;
}
const pct = (x) => (100 * x).toFixed(1) + '%';
const top = (list) => list.filter((q) => q.s.indexOf(Math.max(...q.s)) === q.id).length / list.length;
const aucOf = (list) => { let a = 0; for (const q of list) a += q.s.filter((_, i) => i !== q.id).reduce((n, v) => n + (v < q.s[q.id] ? 1 : v === q.s[q.id] ? 0.5 : 0), 0) / (q.s.length - 1); return a / list.length; };
let fail = 0;
for (const kind of ['none', 'careful', 'other', 'runner', 'spinner', 'statue', 'dither']) {
  const n = ['none', 'careful', 'other'].includes(kind) ? SEEDS : Math.min(40, SEEDS), rounds = [];
  for (let s = 1; s <= n; s++) {
    // 'none': the crowd's own brain steers him, through the same stick
    const R = createRound({ seed: mix(s, 77), tall: s % 3 === 0 }), id = R.me[0]; R.findLeft = 1e9;
    const st = kind === 'none' ? (b, q, dt) => q.brains[id].think(b, q.bodies, dt) : person(kind, createRng(mix(s, 5, kind.length)));
    // the second player is not steered by anybody here: let the crowd's brain have him
    { const b1 = R.me[1], think = R.brains[b1]; const inner = R.step; R.step = (dt) => { R.input[1].dir = think.think(R.bodies[b1], R.bodies, dt); inner(dt); }; }
    rounds.push({ id, s: watchAll(R, st, id) });
  }
  const o = rounds.map((q) => ({ id: q.id, s: q.s.map((s) => s.odd) })), line = `${kind.padEnd(8)} ${n} rounds | the computer's own eye picks him ${pct(top(o))} (chance 5.0%), ranks him above ${pct(aucOf(o))} of the crowd`;
  if (['runner', 'spinner', 'statue', 'dither'].includes(kind)) { console.log(line); if (top(o) < 0.85) { fail++; console.log('  NOT SPOTTED'); } continue; }
  const J = judge(rounds); console.log(`${line} | a judge trained on him: ${pct(top(J))}, above ${pct(aucOf(J))}`);
  const A = FEAT.map((name, k) => [name, auc(rounds.map((q) => q.s[q.id].f[k]), rounds.flatMap((q) => q.s.filter((_, i) => i !== q.id).map((s) => s.f[k])))]).sort((a, b) => Math.abs(b[1] - 0.5) - Math.abs(a[1] - 0.5));
  console.log('   each measure alone (0.5 = no tell):', A.slice(0, 8).map(([a, v]) => `${a} ${v.toFixed(2)}`).join(', '));
  if (kind === 'none') { const q = (k, p) => { const v = rounds.flatMap((x) => x.s.map((s) => s.raw[k])).sort((a, b) => a - b); return v[Math.floor(v.length * p)]; }; console.log('   the crowd goes past these once in 100 / in 1000:', ['lineMax', 'walkMax', 'spinMax', 'pushMax', 'fidgetMax'].map((k) => `${k} ${q(k, 0.99).toFixed(1)} / ${q(k, 0.999).toFixed(1)}`).join(', ')); }
  else { const md = FEAT.map((name, k) => { const a = rounds.map((x) => x.s[x.id].f[k]), b = rounds.flatMap((x) => x.s.filter((_, i) => i !== x.id).map((s) => s.f[k])), m = (v) => v.reduce((p, c) => p + c, 0) / v.length; return [name, m(a), m(b)]; }); console.log('   his mean / the crowd\'s:', md.filter((x) => A.slice(0, 6).some((y) => y[0] === x[0])).map(([a, u, v]) => `${a} ${u.toFixed(2)}/${v.toFixed(2)}`).join(', ')); }
}
process.exit(fail ? 1 : 0);
