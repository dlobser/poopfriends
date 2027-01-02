// Round the Bend, the rules: tests. node poodrain/dev/game-test.mjs [seeds per size, default 300] [computer races, default 100]
import { buildDrain, createRace, plan } from '../js/game/index.js';
import { TUNE, THINGS, ZONES, SIZES, DIFFS } from '../js/game/tune.js';
import { gapTo, setThing } from '../js/game/things.js';
import { slideTest } from './slide-test.mjs';

const SEEDS = +process.argv[2] || 300, RACES = +process.argv[3] || 100;
let bad = 0, good = 0; const ok = (c, what) => { if (c) good++; else { bad++; if (bad < 40) console.log('  FAILED:', what); } return !!c; };
const say = (...a) => console.log(...a), two = [{ friend: 'rabbit' }, { friend: 'cow' }], f = (v, n = 2) => (+v).toFixed(n);
const race = (o = {}) => createRace({ drain: o.drain || buildDrain({ seed: o.seed || 5, size: o.size || 'short' }), players: o.players || two, diff: o.diff || 'easy', seed: 3 });
const bare = (d) => ({ ...d, things: [] }), run = (r, s, seen, each) => { for (let i = 0; i < s * 60; i++) { if (each) each(i); r.step(1 / 60); if (seen) for (const e of r.events) seen.push({ ...e, at: r.time }); } return seen; };
const go = (r, seen) => { while (r.state.phase === 'count') { r.step(1 / 60); if (seen) for (const e of r.events) seen.push({ ...e }); } return r; };

say('the sign of steering');
{ const d = bare(buildDrain({ seed: 5, size: 'short' })), r = go(race({ drain: d })), q = r.poops[0], v = (dir) => { r.debug.warp(0, 60); q.steer = -dir; r.steer(0, dir); const s0 = q.side, a0 = q.a; run(r, 0.25); return [q.side - s0, q.a - a0]; };
  const L = v(-1), R = v(1); ok(L[0] < -3 && L[1] > 0, `left goes to negative side, heading grows: ${L}`); ok(R[0] > 3 && R[1] < 0, `right: ${R}`);
  // and on the screen: the pipe runs down it (heading +pi/2), so the camera is not turned; left must be a smaller x
  r.debug.warp(0, 60); ok(Math.abs(q.a - Math.PI / 2) < 0.01, 'the first pipe runs down'); const x0 = q.x; r.steer(0, 1); r.steer(0, -1); run(r, 0.25); ok(q.x < x0 - 3, 'left is the left of the screen'); say(`  left: side ${f(L[0], 1)}, right: side ${f(R[0], 1)} after a quarter of a second`);
  const r2 = go(race({ drain: d })); for (const p of r2.poops) ok(p.steer === 0, 'nobody leans at GO'); run(r2, 2.4); ok(r2.poops.every((p) => p.hits === 0 && p.steer === 0 && Math.abs(Math.abs(p.side) - 18) < 1), 'nobody steers: dead straight for 2.4 s'); run(r2, 2.6); ok(r2.poops.every((p) => p.hits > 0), 'and at a wall soon after the first bend');
  const r3 = race({ drain: d }); r3.steer(0, -1); go(r3); ok(r3.poops[0].steer === 0, 'a press in the count is not kept'); r3.steer(0, -1); run(r3, 0.3); r3.steer(0, 1); ok(r3.poops[0].steer === 1 && r3.poops[1].steer === 0, 'each leans from its own first press');
  // the one button (the owner, 2027-01-01): every press turns it the other way, and the first goes the way the first bend goes
  let way = 0, lefts = 0; for (let s = 1; s <= 40; s++) { const e = go(race({ seed: s })), g = e.drain.segs[0], h = e.drain.segs[g.next[0]], w = e.poops[0].next; const k = [...g.k, ...h.k].find((c) => Math.abs(c) > 1e-4); if (w === (k > 0 ? -1 : 1) && e.poops[1].next === w) way++; if (w < 0) lefts++; let was = w, fine = e.poops[0].steer === 0; for (let c = 0; c < 6; c++) { e.flip(0); fine &&= e.poops[0].steer === was && e.poops[0].next === -was && e.events.filter((v) => v.type === 'lean').length === c + 1; was = -was; } ok(fine && e.poops[1].steer === 0, `flip ${s}`); } ok(way === 40, `the first press goes the way of the first bend: ${way} of 40`); say(`  the first press goes left on ${lefts} drains of 40`);
  const r4 = race({ drain: d }); r4.flip(0); go(r4); ok(r4.poops[0].steer === 0, 'a flip in the count does nothing'); const r5 = race({ drain: d, players: [{}, { cpu: 1 }] }); go(r5); r5.flip(1); ok(r5.poops[1].steer === 0, 'nobody flips the computer');
  let first = 1e9; for (const size of ['short', 'normal', 'long']) for (let s = 1; s <= Math.min(SEEDS, 100); s++) { const e = go(race({ seed: s, size })); let at = 0; while (!at && e.time < 9) { e.step(1 / 60); if (e.poops.some((p) => p.hits)) at = e.time; } first = Math.min(first, at || 9); } ok(first > 3, `three seconds before an unsteered poop meets a wall: ${first}`); say(`  nobody steering, any drain: the first wall after ${f(first, 1)} s at the soonest`); }

say('the count, the bowl, the two starts');
{ const r = race(), ev = []; let far = 0, px = r.poops[0].x, py = r.poops[0].y, jump = 0; const b = r.drain.bowl; ok(r.time === -TUNE.countIn && r.state.count === 3, 'three to go'); r.steer(0, -1);
  while (r.state.phase === 'count') { r.step(1 / 60); for (const e of r.events) ev.push(e.type + (e.n || '')); const q = r.poops[0]; jump = Math.max(jump, Math.hypot(q.x - px, q.y - py)); px = q.x; py = q.y; if (r.time < -1) far = Math.max(far, Math.hypot(q.x - b.x, q.y - b.y)); }
  ok(ev.join() === 'count3,count2,count1,go', ev.join()); ok(far < b.r, 'they stay in the bowl'); ok(jump < 22, `nothing jumps: ${f(jump, 1)} units a frame`); ok(!r.poops[0].steer && !r.poops[1].steer, 'neither leans yet'); ok(Math.abs(r.poops[0].s) < 8 && r.poops[0].side < 0 && r.poops[1].side > 0, 'in the mouth of the drain'); say(`  fastest in the bowl ${f(jump * 60, 0)} units a second`); }

say('hits, lives, winning');
{ const d = bare(buildDrain({ seed: 5, size: 'short' })); let r = go(race({ drain: d, players: [{}, { cpu: 1 }] })), q = r.poops[0]; r.debug.warp(0, 900); r.debug.hit(0); ok(r.events.some((e) => e.type === 'hit' && e.lives === 2 && e.what === 'wall'), 'a hit costs a life'); ok(q.state === 'stall', 'and stalls'); const s = q.s;
  const ev = run(r, TUNE.stall + 0.1, []); ok(ev.some((e) => e.type === 'up' && e.p === 0) && q.state === 'swim' && q.safe > 1.3, 'then moves again, safe'); ok(Math.abs(q.s - (s - TUNE.back)) < 25 && Math.abs(q.side) < 12, `a little back, in the middle: ${f(q.s - s, 0)}`);
  run(r, 1.3); ok(q.lives === 2, 'nothing hurts it while it is safe (nobody steered)'); r.debug.warp(0, 900); r.debug.hit(0); run(r, 0.8); r.debug.hit(0); ok(q.state === 'out' && r.events.some((e) => e.type === 'stuck'), 'the third is the last'); ok(r.state.phase === 'over' && r.state.winner === 1 && r.state.why === 'stuck', 'a person stuck against the computer has lost: the race ends there (the owner, 2026-12-29)');
  // the computer stuck against a person: the person still has to get out
  r = go(race({ drain: d, diff: 'hard', players: [{}, { cpu: 1 }] })); r.debug.warp(1, 700); r.debug.hit(1); ok(r.poops[1].state === 'out' && r.state.phase === 'run', 'the computer stuck: the person swims on'); r = go(race({ drain: d, players: [{}, { cpu: 1 }] })); q = r.poops[0];
  // two people (the owner, 2026-12-30: "no player should ever get fully knocked out, they just get slowed down by their bad moves"): any number of bumps, either difficulty
  for (const diff of ['easy', 'hard']) { r = go(race({ drain: d, diff })); q = r.poops[0]; const held = TUNE.pair[diff].stall, l0 = q.lives, seen = []; let least = 9, most = 0; for (let c = 0; c < 12; c++) { r.debug.warp(0, 900); r.debug.hit(0); ok(q.state === 'stall', 'held'); let t = 0; while (q.state === 'stall' && t < 9) { r.step(1 / 60); t += 1 / 60; for (const e of r.events) seen.push(e.type); } least = Math.min(least, t); most = Math.max(most, t); }
    ok(q.state === 'swim' && q.hits === 12 && q.lives === l0 && !seen.includes('stuck') && r.state.phase === 'run' && Math.abs(least - held) < 0.05 && Math.abs(most - held) < 0.05, `two people, ${diff}: twelve bumps, ${held} s each, never out (${f(least)} to ${f(most)})`); }
  // a scrape and a head-on bump (TUNE.graze): steered into a wall at a shallow angle and at a steep one
  { let softs = 0, hards = 0, bad = ''; for (let deg = 40; deg <= 120; deg += 4) { r = go(race({ drain: d, players: [{}, { cpu: 1 }] })); q = r.poops[0]; r.debug.warp(0, 900); q.a += deg * Math.PI / 180; let h = null; for (let i = 0; i < 400 && !h; i++) { r.steer(0, 1); h = run(r, 1 / 60, []).find((e) => e.type === 'hit' && e.p === 0); }      // swum at a wall from the middle at many angles while steering away: it arrives anywhere from sliding along to head on
      if (!h || h.what !== 'wall') continue; const soft = h.into < TUNE.graze; if (soft) softs++; else hards++; if (!!h.soft !== soft || q.lives !== (soft ? 3 - TUNE.grazeCost : 2) || q.state !== (soft ? 'swim' : 'stall') || (soft && !(q.safe > 0 && q.v > 0))) bad += ` ${deg}:${f(h.into, 2)}/${q.lives}/${q.state}`; }
    ok(softs > 0 && hards > 0 && !bad, `a scrape costs ${TUNE.grazeCost} of a life and does not stop it, a hard bump costs a whole one and stalls it (${softs} scrapes, ${hards} hard${bad ? '; wrong:' + bad : ''})`); }
  r = go(race({ drain: d, diff: 'hard', players: [{}, { cpu: 1 }] })); r.debug.warp(0, 500); r.debug.hit(0); ok(r.poops[0].state === 'out' && r.state.winner === 1 && r.state.why === 'stuck', 'hard against the computer: one touch');
  r = go(race({ drain: d })); r.debug.finish(1); ok(r.state.phase === 'over' && r.state.winner === 1 && r.state.why === 'out' && r.poops[1].place === 1 && r.poops[1].time > 0 && r.poops[0].place === 2, 'first one out wins'); run(r, 3); ok(r.poops.every((p) => isFinite(p.x) && p.v < 1), 'and it all comes to rest'); }

say('the pickups');
{ const d = bare(buildDrain({ seed: 8, size: 'short' })); let r = go(race({ drain: d, players: [{}, { cpu: 1 }] })), q = r.poops[0]; const at = (s) => { r.debug.warp(0, s); r.debug.warp(1, s); };
  r.debug.give(0, 'roll'); r.debug.give(0, 'roll'); ok(q.lives === TUNE.maxLives, 'a life, up to the most'); r.debug.give(0, 'bubble'); r.debug.hit(0); ok(q.lives === TUNE.maxLives && !q.shield && q.state === 'swim' && q.safe > 1.5 && r.events.some((e) => e.type === 'pop'), 'a bubble takes a hit');
  at(60); q.safe = 0; const v0 = q.v; r.debug.give(0, 'chili'); r.debug.warp(0, 60); let most = 0; for (let i = 0; i < 30; i++) { r.step(1 / 60); most = Math.max(most, q.v); q.safe = 1; } ok(most > v0 * 1.25, `a chili: ${f(v0, 0)} -> ${f(most, 0)}`);
  r.debug.give(0, 'prune'); run(r, 0.6); ok(Math.abs(q.r - TUNE.smallR) < 0.2, 'a prune'); let evs = run(r, TUNE.smallTime + 0.6, [], () => { q.safe = 1; if (q.state !== 'swim') r.debug.warp(0, 60); }); ok(q.r === TUNE.r && evs.some((e) => e.type === 'effect' && e.kind === 'small' && !e.on), 'and back');
  r = go(race({ drain: d })); q = r.poops[0]; r.debug.warp(0, 700); r.debug.give(0, 'flush'); const s0 = q.s; evs = run(r, TUNE.flushTime - 0.1, []); ok(q.hits === 0 && Math.abs(q.side) < 2 && q.s - s0 > 600, `a flush: ${f(q.s - s0, 0)} units down the middle with nobody steering`); run(r, 0.2); ok(q.flush === 0 && q.safe > 0, 'then safe for a moment');
  let threw = 0, n = 0, hitby = 0; for (let s = 1; s <= 60; s++) { const D = buildDrain({ seed: s, size: 'normal' }); r = go(race({ drain: D })); r.debug.warp(1, 900 + s * 230); n++; if (r.debug.give(0, 'clog')) { threw++; const e = r.events.find((x) => x.type === 'clog'), th = r.things[e.id], g = D.segs[th.seg]; if (!ok(th.by === 0 && e.to === 1 && th.id === e.id && !g.bridge && g.twin < 0 && th.s - r.poops[1].s > TUNE.clogAhead - 20, `a clog lands well: ${s}`)) hitby++; } } ok(threw > n * 0.8, 'a thrown hairball finds a place'); say(`  a thrown hairball found a fair place ${threw} times of ${n}`);
  const D = buildDrain({ seed: 3, size: 'long' }); r = race({ drain: D, diff: 'hard' }); ok(D.things.some((t) => t.kind === 'roll') && !r.things.some((t) => t.kind === 'roll'), 'no toilet rolls in hard mode'); r = race({ drain: D }); ok(!r.things.some((t) => t.kind === 'roll'), 'nor for two people'); r = race({ drain: D, players: [{}, { cpu: 1 }] }); ok(r.things.some((t) => t.kind === 'roll'), 'but there are on easy against the computer'); ok(r.things.length === D.things.length && r.things.every((t, i) => t.id === i && t.seg === D.things[i].seg), 'the drain is otherwise the same');
  let took = 0; for (const kind of ['roll', 'bubble', 'chili', 'prune', 'flush', 'clog']) for (let s = 1; s < 30; s++) { const E = buildDrain({ seed: s, size: 'normal' }), t = E.things.find((e) => e.kind === kind); if (!t) continue; r = go(race({ drain: E, players: [{}, { cpu: 1 }] })); r.debug.warp(0, t.s - 30); const w = r.poops[0], g = E.segs[t.seg]; if (w.seg !== t.seg) continue; r.poops[0].safe = 2; let got = false; for (let i = 0; i < 40 && !got; i++) { r.steer(0, w.side > t.side ? -1 : 1); r.step(1 / 60); got = r.events.some((e) => e.type === 'pick' && e.id === t.id); } if (got || Math.abs(t.side) > 25) { took += got ? 1 : 0; if (got) { ok(r.things[t.id].state === 'taken' && w.picks > 0, 'taken'); break; } } } ok(took === 6, `every kind can be swum into: ${took} of 6`); }

say('forks and bridges');
{ let forks = 0, under = 0, over = 0; for (let s = 1; s <= 25; s++) { const D = bare(buildDrain({ seed: s, size: 'normal' }));
    for (const g of D.segs) if (g.next.length === 2) for (const side of [-1, 1]) { const r = go(race({ drain: D })); r.debug.warp(0, g.s1 - 40); const q = r.poops[0], want = g.next[side < 0 ? 0 : 1]; const p = plan(D, [], { arm: side < 0 ? 0 : 1, from: { ...q }, until: D.segs[want].s1 + 200, margin: 3 }); ok(p.ok, 'arm can be swum'); let hit = 0, went = -1, ends = 0; for (let t = 0; t < p.leans.length; t++) { r.steer(0, p.leans[t]); for (let c = 0; c < p.tick; c++) { r.step(1 / TUNE.hz); for (const e of r.events) if (e.p === 0) { if (e.type === 'hit') hit++; if (e.type === 'fork') { went = e.seg; ends++; } } } } ok(!hit && went === want && ends === 1 && q.seg === D.segs[want].next[0], `fork ${s}/${g.id} side ${side}: hits ${hit} went ${went} want ${want} now ${q.seg}`); forks++; }
    for (const g of D.segs) if (g.bridge) { const U = D.segs[g.over], c = g.n >> 1; let k = 0, best = 1e9; for (let i = 0; i < U.n; i++) { const e = Math.hypot(U.x[i] - g.x[c], U.y[i] - g.y[c]); if (e < best) { best = e; k = i; } } ok(best < 12, 'a bridge is over the pipe it says'); const cut = Math.abs(U.tx[k] * g.ty[c] - U.ty[k] * g.tx[c]); ok(cut > 0.64, 'crosses at 40 degrees or more'); 
      for (const [seg, s0, s1] of [[U.id, U.s0 + (k - 14) * 10, U.s0 + (k + 14) * 10], [g.id, g.s0 - 40, g.s1 + 40]]) { const r = go(race({ drain: D })); r.debug.warp(0, Math.max(5, s0)); const p = plan(D, [], { from: { ...r.poops[0] }, until: s1, margin: 10 }); ok(p.ok, 'the crossing can be swum'); let hit = 0, on = false; for (let t = 0; t < p.leans.length; t++) { r.steer(0, p.leans[t]); for (let c2 = 0; c2 < p.tick; c2++) { r.step(1 / TUNE.hz); if (r.events.some((e) => e.type === 'hit' && e.p === 0)) hit++; if (r.poops[0].seg === seg) on = true; } } ok(!hit && on, `a crossing hurts nobody ${s}`); if (seg === g.id) over++; else under++; } } }
  say(`  ${forks} arms swum, ${under} times under a bridge and ${over} times over one`); }

say(`the drains: ${SEEDS} of each size`);
const lens = {};
for (const size of ['short', 'normal', 'long']) {
  let ms = [], room = 1e9, rooms = 0, time = 0, tries = 0, mended = 0, spare = 0, phases = 0, phaseOk = 0, len = 0;const kinds = {}, wide = {}, tap = { 0.167: 0, 0.2: 0, 0.25: 0 }, count = {};
  for (let s = 1; s <= SEEDS; s++) {
    const t0 = performance.now(), D = buildDrain({ seed: s, size }); ms.push(performance.now() - t0); tries += D.tries; mended += D.mended; len += D.length; if (!D.things.some((t) => t.solid)) spare++;
    check(D, s, size); for (const t of D.things) kinds[t.kind] = (kinds[t.kind] || 0) + 1;
    const n = { loops: D.segs.filter((g) => g.bridge).length, forks: D.segs.filter((g) => g.next.length === 2).length, things: D.things.length, solid: D.things.filter((t) => t.solid).length }; for (const k in n) count[k] = (count[k] || 0) + n[k]; if (size === 'normal') ok(n.loops >= 2 && n.forks >= 3, `normal ${s}: ${n.loops} loops, ${n.forks} forks`);
    // the proof, played back in a real race: both arms, both starts
    const P = [0, 1].map((c) => plan(D, D.things, { arm: c, margin: 6, t0: 0, side: c ? 18 : -18, steer: c ? -1 : 1 }));
    ok(P[0].ok && P[1].ok, `${size} ${s}: swum by the planner`);
    const calm = { ...D, things: D.things.map((t) => (THINGS[t.kind].pick ? { ...t, state: 'gone' } : t)) }, r = createRace({ drain: calm, players: two, diff: 'hard', seed: 1 }); while (r.state.phase === 'count') r.step(1 / TUNE.hz);
    for (let t = 0; r.state.phase === 'run' && t < 3000; t++) { for (let p = 0; p < 2; p++) if (t < P[p].leans.length) r.steer(p, P[p].leans[t]); for (let c = 0; c < P[0].tick; c++) { r.step(1 / TUNE.hz); } }
    ok(r.state.why === 'out' && r.poops[0].hits + r.poops[1].hits === 0, `${size} ${s}: the plan played back in a race: ${r.debug.text()}`);
    time += Math.min(P[0].time, P[1].time); for (const p of P) { room = Math.min(room, p.room); rooms += p.room / 2; }
    if (s <= 60) { for (let c = 0; c < 4; c++) { phases++; if (plan(D, D.things, { arm: c & 1, margin: 3, t0: c * 3.1 + s * 0.37 }).ok) phaseOk++; } for (const w of [8, 10, 12, 15]) { if (plan(D, D.things, { arm: s & 1, margin: w }).ok) wide[w] = (wide[w] || 0) + 1; } for (const t in tap) if (plan(D, D.things, { arm: s & 1, margin: 2, tick: Math.round(t * TUNE.hz) }).ok) tap[t]++; }
  }
  ms.sort((a, b) => a - b); const N = SEEDS, M = Math.min(60, N); lens[size] = time / N;
  say(`  ${size}: length ${f(len / N, 0)}, a clean run ${f(time / N, 1)} s; built in ${f(ms.reduce((a, b) => a + b) / N, 1)} ms (95 in 100 under ${f(ms[(N * 0.95) | 0], 1)}, worst ${f(ms[N - 1], 1)}); ${f(tries / N, 3)} tries, ${f(mended / N, 3)} things taken out, ${spare} with nothing solid`);
  say(`    ${Object.entries(count).map(([k, v]) => `${k} ${f(v / N, 1)}`).join(', ')}; ${Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${f(v / N, 1)}`).join(' ')}`);
  say(`    the planner's least room: ${f(room, 1)} units in the worst drain, ${f(rooms / N, 1)} on average. With more asked of it: ${Object.entries(wide).map(([k, v]) => `${k} units ${f(100 * v / M, 0)}%`).join(', ')}. Changing its mind only every so often: ${Object.entries(tap).map(([k, v]) => `${k} s ${f(100 * v / M, 0)}%`).join(', ')}. With whatever moves at another moment: ${f(100 * phaseOk / phases, 1)}% of ${phases}`);
  if (size !== 'short') for (const k in THINGS) ok(kinds[k], `${size}: no ${k} anywhere`);
}
/** The shape itself: joined up, nothing through anything else, ways past wide enough. */
function check(D, s, size) {
  const id = `${size} ${s}`, S = D.segs, pts = [];
  for (const g of S) {
    ok(g.n > 1 && g.x.length === g.n && g.tx.length === g.n, `${id}: seg ${g.id}`);
    for (const t of g.next) { const h = S[t]; ok(Math.hypot(h.x[0] - g.x[g.n - 1], h.y[0] - g.y[g.n - 1]) < 0.6 && h.tx[0] * g.tx[g.n - 1] + h.ty[0] * g.ty[g.n - 1] > 0.9999 && Math.abs(h.w[0] - g.w[g.n - 1]) < 0.6 && Math.abs(h.s0 - g.s1) < 0.6 && h.prev.includes(g.id), `${id}: ${g.id} joins ${t}`); }
    let kmax = 0; for (let i = 0; i < g.n; i++) { if (!isFinite(g.x[i] + g.y[i] + g.w[i])) { ok(false, `${id}: NaN`); return; } kmax = Math.max(kmax, Math.abs(g.k[i])); if (i % 3 === 0) pts.push([g.x[i], g.y[i], g.w[i], g.s0 + (g.s1 - g.s0) * i / (g.n - 1), g, i]); } ok(kmax < 1 / (TUNE.bend - 1), `${id}: a bend of ${f(1 / kmax, 0)}`);
  }
  const cell = new Map(), C = 320; for (const p of pts) { const k = Math.floor(p[0] / C) + ',' + Math.floor(p[1] / C); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(p); }
  let clash = 0; for (const p of pts) { const cx = Math.floor(p[0] / C), cy = Math.floor(p[1] / C); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of cell.get((cx + a) + ',' + (cy + b)) || []) {
    if (q[3] <= p[3]) continue; const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d >= p[2] + q[2] + 20 || q[3] - p[3] < (p[2] + q[2] + 28) * 1.75) continue;
    if (p[4].twin === q[4].id) continue; const near = S.some((g) => g.bridge && Math.min(...[p, q].map((e) => Math.hypot(e[0] - g.x[g.n >> 1], e[1] - g.y[g.n >> 1]))) < 260); if (!near) clash++; } }
  ok(clash === 0, `${id}: ${clash} places where pipes that do not meet come too near`);
  for (const t of D.things) {
    const g = S[t.seg]; ok(t.s > TUNE.quiet && !g.bridge && g.under.every((u) => t.i <= u[0] || t.i >= u[1]), `${id}: ${t.kind} in a bad place`); ok(ZONES[g.zone].things.includes(t.kind) || t.kind === 'root' || t.kind === 'hair', `${id}: ${t.kind} in zone ${g.zone}`);
    if (!t.solid) continue; let least = 1e9;      // the way past, at any moment
    for (let c = 0; c < (t.move ? 24 : 1); c++) { setThing(t, S, c * (t.period || 1) / 24); let run2 = 0, best = 0; const k = Math.round(t.i), w = g.w[k]; for (let u = -w; u <= w; u += 1) { const free = gapTo(t, g.x[k] + g.ty[k] * u, g.y[k] - g.tx[k] * u, 0) > 0; run2 = free ? run2 + 1 : 0; best = Math.max(best, run2); } least = Math.min(least, best); } setThing(t, S, 0);
    ok(least >= 3.2 * TUNE.r - 2, `${id}: only ${least} units past a ${t.kind}`);
  }
}

say('the same seed is the same drain and the same race');
{ const J = (d) => JSON.stringify([d.length, d.things, d.segs.map((g) => [...g.x, ...g.y, ...g.w])]); ok(J(buildDrain({ seed: 77, size: 'normal' })) === J(buildDrain({ seed: 77, size: 'normal' })), 'drain'); ok(J(buildDrain({ seed: 77, size: 'normal' })) !== J(buildDrain({ seed: 78, size: 'normal' })), 'another seed, another drain');
  const end = (dt) => { const r = createRace({ drain: buildDrain({ seed: 77, size: 'short' }), players: [{ cpu: 2 }, { cpu: 1 }], diff: 'easy', seed: 77 }); let t = 0; while (r.state.phase !== 'over' && t < 200) { r.step(dt); t += dt; } return r.poops.map((q) => [q.hits, q.picks, f(q.time, 3), f(q.s, 1)]).join('|') + r.state.winner; }; const a = end(1 / 60); ok(a === end(1 / 60), 'race'); ok(a === end(1 / 120), `whatever the frame rate: ${a} / ${end(1 / 120)}`); }

say('sliding along a wall against riding the middle (dev/slide-test.mjs)');
ok(slideTest(Math.min(SEEDS, 40), say), 'sliding is always slower');

say(`the computer, ${RACES} drains of normal size, each poop by itself`);
for (const diff of ['easy', 'hard']) for (const lv of [1, 2, 3]) {
  let hits = 0, stuck = 0, time = 0, out = 0, depth = 0, leans = 0, secs = 0; const lost = {};
  for (let s = 1; s <= RACES; s++) { const r = createRace({ drain: buildDrain({ seed: s, size: 'normal' }), players: [{ cpu: lv }], diff, seed: s }), q = r.poops[0]; for (let i = 0; i < 60 * 200 && r.state.phase !== 'over'; i++) { r.step(1 / 60); for (const e of r.events) if (e.type === 'lean') leans++; } secs += r.time; hits += q.hits; depth += q.depth; if (q.state === 'out') stuck++; else if (q.state === 'done') { out++; time += q.time; } else ok(false, `cpu ${lv} seed ${s} did not finish: ${r.debug.text()}`); lost[q.hits] = (lost[q.hits] || 0) + 1; ok(isFinite(q.x + q.y + q.a), 'NaN'); }
  say(`  ${diff}, level ${lv}: stuck ${f(100 * stuck / RACES, 0)}%, hits ${f(hits / RACES)} a run (${Object.entries(lost).map(([k, v]) => `${k}: ${v}`).join(', ')}), gets ${f(100 * depth / RACES, 0)}% of the way, ${out ? f(time / out, 1) + ' s' : 'never out'}, ${f(leans / secs, 1)} leans a second`);
}
{ let w = [0, 0, 0]; for (let s = 1; s <= RACES; s++) { const r = createRace({ drain: buildDrain({ seed: s, size: 'normal' }), players: [{ cpu: 1 }, { cpu: 3 }], diff: 'easy', seed: s }); for (let i = 0; i < 60 * 200 && r.state.phase !== 'over'; i++) r.step(1 / 60); w[r.state.winner == null ? 2 : r.state.winner]++; } say(`  level 1 against level 3, easy: ${w[0]} to ${w[1]}`); ok(w[1] > w[0] * 1.6, 'level 3 beats level 1'); }

say('speed');
{ const r = createRace({ drain: buildDrain({ seed: 9, size: 'long' }), players: [{ cpu: 3 }, { cpu: 3 }], diff: 'easy', seed: 9 }); for (let i = 0; i < 400; i++) r.step(1 / 60); const t0 = performance.now(); let n = 0; while (r.state.phase === 'run' && n < 5000) { r.step(1 / 60); n++; } const ms = (performance.now() - t0) / n; say(`  step(1/60) for two computer poops: ${f(ms, 4)} ms over ${n} frames`); ok(ms < 0.1, 'a step under 0.1 ms');
  if (global.gc) { const q = createRace({ drain: buildDrain({ seed: 10, size: 'long' }), players: [{ cpu: 3 }, { cpu: 3 }], diff: 'easy', seed: 9 }); for (let i = 0; i < 1500; i++) q.step(1 / 60); global.gc(); const h0 = process.memoryUsage().heapUsed; let e = 0; for (let i = 0; i < 1500; i++) { q.step(1 / 60); e += q.events.length; } say(`  memory taken by 1500 frames: ${f((process.memoryUsage().heapUsed - h0) / 1024, 0)} KB, ${e} events among them`); } }
say(bad ? `${bad} FAILED, ${good} passed` : `all ${good} passed`); process.exit(bad ? 1 : 0);
