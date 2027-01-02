// node dev/arena-test.mjs [matches of each kind = 4]      every place of core/arenas.js: is it fair, does everything fit, does anything get out or stuck, how does its floor feel, and do the computers cope.
import { createMatch, createDriver } from '../js/game/index.js';
import { PITCH as P, KART as K, BALL as B, CAN, SPOTS, radiusOf } from '../js/core/catalog.js';
import { ARENAS, ARENA_IDS } from '../js/core/arenas.js';
import { useArena, wallAt, far, floorAt } from '../js/game/pitch.js';
import { createRng } from '../js/game/rng.js';
let bad = 0; const ok = (v, s) => { if (!v) bad++; console.log(v ? 'ok  ' : 'BAD ', s); }, CY = P.W / 2, two = [{ who: 'person' }, { who: 'person' }], N = process.argv[2] === undefined ? 4 : +process.argv[2], only = process.argv[3];
const room = (x, y) => -wallAt(x, y, 1e3, false) + 1e3;      // how far it is to the nearest thing
/** top speed to the right along a free line, then a push down: [faces there after, slides on for, 90% of top speed the new way after] */
function bend(id) {
  const m = createMatch({ seats: two, seed: 3, arena: 'washroom' }); while (m.phase !== 'play') m.step(); const k = m.karts[0], h = m.hands[0], A = useArena('washroom'), was = A.floor; A.floor = useArena(id).floor; m.ball.x = 60; m.ball.y = 720; Object.assign(m.karts[1], { x: 1380, y: 60 }); Object.assign(k, { x: 160, y: 120, a: 0, vx: 0, vy: 0 });
  const go = () => { m.piles.length = 0; for (const c of m.cans) c.on = false; m.step(); }; h.x = 1; for (let i = 0; i < 130; i++) go(); const x0 = k.x, v0 = k.vx; h.x = 0; h.y = 1; let face = 0, t = 0, n = 0; while (n++ < 480) { go(); if (!face && Math.abs(k.a - Math.PI / 2) < 0.17) face = n / 120; if (!t && k.vy > v0 * 0.9) t = n / 120; if (k.vx < 8) break; } A.floor = was; return { face, slide: k.x - x0, t, v0 };
}
const slides = {};
for (const id of ARENA_IDS) {
  if (only && id !== only) continue; const D = ARENAS[id]; useArena(id); console.log('\n' + D.name + ' (' + id + ')');
  // the same for both
  let odd = 0, flip = 0; const r = createRng(4); for (let i = 0; i < 4000; i++) { const x = r.range(0, P.L), y = r.range(0, P.W), a = room(x, y), b = room(P.L - x, P.W - y), c = room(P.L - x, y); if (Math.abs(a - b) > 1e-6) odd++; if (Math.abs(a - c) > 1e-6) flip++; } ok(!odd || !flip, 'the same for both sides'); ok(D.balls.every(([x, y]) => x === P.L / 2 && (y === CY || !flip)), 'the kick-off ball is as near to either');
  // everything fits
  ok(D.cans.every(([x, y]) => room(x * P.L, y * P.W) > CAN.r + 30), 'the beans can be reached: ' + D.cans.map(([x, y]) => room(x * P.L, y * P.W) | 0)); ok(D.balls.every(([x, y]) => room(x, y) > radiusOf(B.full) + 20), 'the ball has room at the kick-off'); ok([...SPOTS.one, ...SPOTS.two].every(([a, b]) => [1, -1].every((f) => room(a * P.L, CY + b * f * P.W) > 60)), 'so have the karts');
  { let x = 0, n = 0; for (let i = 0; i < 3000; i++) { const a = r.range(60, P.L - 60), b = r.range(60, P.W - 60); if (wallAt(a, b, 44, false) > 0) continue; n++; if (far(a, b, 720, D.balls[0][1]) > 2400) x++; } ok(!x, `from everywhere a kart can get to the ball (${n} places)`); }
  const s = slides[id] = bend(id); console.log(`      a right-angle turn at ${s.v0.toFixed(0)}: faces there after ${s.face.toFixed(2)} s, slides on ${s.slide.toFixed(0)}, 90% of it the new way after ${s.t.toFixed(2)} s`);
  // nothing leaves the floor or ends up inside something
  { let out = 0, still = 0; for (let i = 0; i < 400; i++) { const m = createMatch({ seats: two, seed: i + 1, arena: id }); while (m.phase !== 'play') m.step(); let x, y; do { x = r.range(60, P.L - 60); y = r.range(60, P.W - 60); } while (wallAt(x, y, 60, false) > 0); const a = r.range(-3.14, 3.14); m.debug.sizeBall(r.int(11)); Object.assign(m.ball, { x, y, vx: Math.cos(a) * B.most, vy: Math.sin(a) * B.most }); m.karts.forEach((k, j) => { const q = r.range(-3.14, 3.14); k.boost = 100; k.vx = Math.cos(q) * K.ram.most; k.vy = Math.sin(q) * K.ram.most; m.hands[j].x = Math.cos(q); m.hands[j].y = Math.sin(q); m.hands[j].boost = true; });
    for (let n = 0; n < 240 && m.phase === 'play'; n++) { if (n % 50 === 0) m.hands.forEach((h) => { const q = r.range(-3.14, 3.14); h.x = Math.cos(q); h.y = Math.sin(q); }); m.step(); if (m.phase !== 'play') break; if (wallAt(m.ball.x, m.ball.y, m.ball.r, true) > 4 || m.karts.some((k) => wallAt(k.x, k.y, K.hw, false) > 4) || !isFinite(m.ball.x + m.karts[0].x)) { out++; break; } } }
    for (let i = 0; i < 60; i++) { const m = createMatch({ seats: two, seed: i + 1, arena: id }); while (m.phase !== 'play') m.step(); m.karts[0].x = 60; m.karts[0].y = CY - 120; m.karts[1].x = P.L - 60; m.karts[1].y = CY + 120; let x, y; do { x = r.range(20, P.L - 20); y = r.range(20, P.W - 20); } while (wallAt(x, y, 25, true) > 0); Object.assign(m.ball, { x, y, vx: 0, vy: 0 }); for (let n = 0; n < 360; n++) m.step(); if (wallAt(m.ball.x, m.ball.y, m.ball.r + 12, true) > 0 && m.phase === 'play') still++; }
    ok(!out, `400 wild scenes at full speed: ${out} times something got out or into something`); ok(still < 3, `a ball laid down by a wall rolls clear of it (${still} of 60 did not)`); }
  // the computers
  for (const [levels, mins] of N ? [[['easy', 'easy'], 3], [['fair', 'fair'], 3], [['good', 'good'], 3], [['fair', 'fair', 'fair', 'fair'], 3]] : []) {
    const q = { goals: 0, own: 0, burps: 0, L: 0, R: 0, by: [0, 0, 0, 0, 0, 0], gap: 0, stuck: 0, secs: 0, fly: 0, bump: 0, ms: 0, think: 0 }, gaps = [];
    for (let s2 = 1; s2 <= N; s2++) { const m = createMatch({ seats: levels.map(() => ({ who: 'cpu' })), mins, seed: s2, arena: id }), ds = levels.map((level, i) => createDriver({ match: m, i, level, seed: s2 })), low = m.karts.map(() => 0); let n = 0; const t0 = performance.now();
      while (m.phase !== 'over' && n++ < 100000) { for (const d of ds) d.step(); m.step(); for (const e of m.events) { if (e.type === 'launch') q.fly++; else if (e.type === 'bumper') q.bump++; } if (m.phase === 'play') m.karts.forEach((k, i) => { if (Math.hypot(k.vx, k.vy) < 40 && Math.hypot(m.hands[i].x, m.hands[i].y) > 0.4 && k.spin <= 0) { if (++low[i] === 180) q.stuck++; } else low[i] = 0; }); } q.ms += performance.now() - t0; q.secs += n / 120;
      q.goals += m.stats.goals.length; for (const g of m.stats.goals) { q.by[g.pts - 1]++; if (g.own) q.own++; if (g.team) q.R++; else q.L++; } q.burps += m.stats.burps; gaps.push(...m.stats.gaps); if (m.phase !== 'over') ok(false, 'a match did not end'); }
    gaps.sort((a, b) => a - b); const g95 = gaps[(gaps.length * 0.95) | 0] || 0, top = gaps[gaps.length - 1] || 0; console.log(`      ${levels.join(' ').padEnd(20)} goals ${(q.goals / N).toFixed(1)} (left ${q.L}, right ${q.R}; worth 1..6: ${q.by.join(' ')}; own ${q.own})  burps ${(q.burps / N).toFixed(1)}  touches apart ${g95.toFixed(1)}, at most ${top.toFixed(1)} s  stuck for 1.5 s: ${q.stuck}  launches ${(q.fly / N).toFixed(0)}, bounces ${(q.bump / N).toFixed(0)}  ${(q.ms / q.secs / 2).toFixed(2)} ms a second of play / 2`);
    ok(q.goals / N >= (levels[2] ? 1 : 2.5), 'they score'); ok(q.stuck / N <= 1, 'nobody stays stuck'); ok(q.burps / N <= 3.5, 'the ball seldom jams');
  }
}
void floorAt; console.log(bad ? '\n' + bad + ' BAD' : '\nall well'); process.exitCode = bad ? 1 : 0;
