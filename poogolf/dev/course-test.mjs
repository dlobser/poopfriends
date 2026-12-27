// node dev/course-test.mjs [holes per seed] : the course without the game. The real world plays it in course-solve.mjs.
import { hole, check, estimatePar, stats, IDEAS } from '../js/course/index.js';
import { lineY, solid, toiletBox } from '../js/course/geom.js';
import { GOLF, TOILETS, placeOf } from '../js/core/catalog.js';
let fails = 0; const ok = (c, s) => { if (!c) { fails++; if (fails < 40) console.log('FAIL', s); } };
const N = +(process.argv[2] || 150), SEEDS = [1, 2, 3, 7, 42, 1234, 99999, 20261227, 2147483647, -5, 555, 31337, 8, 9, 10, 11, 12, 13, 14, 15];

// the same two numbers, the same hole; another seed, another
for (const [s, n] of [[1, 1], [1, 17], [5, 88], [77, 140], [3, 5000]]) ok(JSON.stringify(hole(s, n)) === JSON.stringify(hole(s, n)), `hole ${s} ${n} differs from itself`);
ok(JSON.stringify(hole(1, 20).ground) !== JSON.stringify(hole(2, 20).ground), 'two seeds, one hole');
for (const [s, n] of [[1.5, 3], ['poo', 4], [1e12, 9], [undefined, undefined], [0, 0], [3, -2], [NaN, 7]]) { const L = hole(s, n); ok(L && check(L).length === 0, `odd input ${s} ${n}`); }

const ideas = {}, pars = {}, times = [], stretch = {}, names = new Set(); let count = 0, ponds = 0, twice = 0, food = 0, W = [1e9, 0], H = [1e9, 0]; stats.tries = 0; stats.why = {};
for (const seed of SEEDS) {
  let old = [];
  for (let n = 1; n <= N; n++) {
    const t = performance.now(), L = hole(seed, n), ms = performance.now() - t; times.push(ms); count++;
    const say = (s) => `${seed}/${n}: ${s}`, bad = check(L); ok(!bad.length, say(bad.join('; ')));
    ok(L.n === n && L.seed === seed && L.id === `hole-${seed}-${n}` && L.theme === placeOf(n) && L.name.length > 4 && L.hint.length > 4, say('the labels'));
    ok(Number.isInteger(L.W) && Number.isInteger(L.H), say('size')); ok(L.toilets.filter((t) => t.goal).length === 1 && L.toilets[L.cup].goal, say('goal'));
    if (n > 3 && n % 7 === 0) ok(L.par === estimatePar(L), say('par is not what estimatePar says')); ok(!('sling' in L) && !('queue' in L) && !('rolls' in L), say('left-overs'));
    ok(L.tee.x >= 200 && L.tee.x <= 420 && Math.abs(lineY(L.ground, L.tee.x) - L.tee.y) < 1, say('tee')); for (let y = 30; y < 300; y += 30) for (let x = -90; x < 230; x += 40) ok(!solid(L, L.tee.x + x, L.tee.y - y - Math.max(0, -x - 60) * 1.4), say('room at the tee'));
    const cup = L.toilets[L.cup], w = TOILETS[cup.t].w / 2; ok(L.W - Math.max(...toiletBox(cup, [-w, 0, w, 1]).map((p) => p[0])) >= GOLF.edge, say('edge'));
    for (const p of L.ponds) { ponds++; for (let k = 1; k < 200; k++) ok(lineY(L.ground, p.x0 + (p.x1 - p.x0) * k / 200) > p.y, say('pond')); for (const x of [p.x0, p.x1]) ok(Math.abs(lineY(L.ground, x) - p.y) < 1.5, say('the pond does not end at its bank'));
      ok(lineY(L.ground, p.x0 - 14) <= p.y && lineY(L.ground, p.x1 + 14) <= p.y, say('the pond runs out')); for (const q of L.holes) ok(Math.max(...q.map((v) => v[0])) < p.x0 || Math.min(...q.map((v) => v[0])) > p.x1, say('a cave under a pond')); }
    if (n <= 3) { ok(L.par === 2 && cup.t === 'squat' && cup.x - L.tee.x < 1900 && !L.blocks.length && !L.statics.length && !L.gadgets.length, say('a teaching hole that is not one')); ok(Math.max(...L.ground.filter((p) => p[0] > 200 && p[0] < cup.x).map((p) => Math.abs(p[1] - L.tee.y))) < 220, say('a teaching hole that is not flat')); }
    const key = L.ideas.join('+'); if (old.includes(key)) twice++; old = [key, ...old].slice(0, 5);
    for (const i of L.ideas) ideas[i] = (ideas[i] || 0) + 1; pars[L.par] = (pars[L.par] || 0) + 1; const s = Math.floor((n - 1) / 27); (stretch[s] ??= []).push(L); names.add(L.name); if (L.food.length || L.critters.some((c) => c.food)) food++;
    W = [Math.min(W[0], L.W), Math.max(W[1], L.W)]; H = [Math.min(H[0], L.H), Math.max(H[1], L.H)];
  }
}
times.sort((a, b) => a - b);
console.log(`${count} holes, ${ponds} ponds, ${names.size} names, food on ${food}; W ${W}, H ${H}; the same ideas within five holes: ${twice}`);
console.log(`ms: median ${times[count >> 1].toFixed(1)}, 95 % ${times[count * 0.95 | 0].toFixed(1)}, 99 % ${times[count * 0.99 | 0].toFixed(1)}, worst ${times[count - 1].toFixed(1)}; ${(stats.tries / count).toFixed(2)} tries a hole`, stats.why);
console.log('pars', pars);
for (const s in stretch) { const l = stretch[s], p = {}; for (const L of l) p[L.par] = (p[L.par] || 0) + 1; console.log(`holes ${s * 27 + 1}-${s * 27 + 27}: par ${(l.reduce((a, L) => a + L.par, 0) / l.length).toFixed(2)}, tee to cup ${Math.round(l.reduce((a, L) => a + L.toilets[L.cup].x - L.tee.x, 0) / l.length)}`, p); }
for (const k of ['routes', 'greens']) { const l = IDEAS[k].map((i) => [i, ideas[i] || 0]).sort((a, b) => b[1] - a[1]); for (const [i, c] of l) ok(c > 0, `${i} never comes`); console.log(k + ':', l.map(([i, c]) => `${i} ${c}`).join(', ')); }
console.log(fails ? `${fails} FAILED` : 'all good'); process.exit(fails ? 1 : 0);
