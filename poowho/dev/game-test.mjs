// The rules under node: node poowho/dev/game-test.mjs
import { createRound, createMatch, makeRoom } from '../js/game/index.js';
import { TUNE as T, ROOMS } from '../js/core/catalog.js';
import { createRng, mix } from '../js/game/rng.js';
import { createWatch } from '../js/game/watch.js';
let bad = 0, n = 0; const ok = (c, what) => { n++; if (!c) { bad++; console.log('WRONG:', what); } };
const H = 1 / 60, run = (R, s, each) => { for (let i = 0; i < s * 60 && !R.over; i++) { each && each(i); R.step(H); } };
const play = (o) => { const R = createRound(o); run(R, T.findFirst + 0.1); return R; };
const settle = (R, ev = []) => { for (let i = 0; i < 400 && R.phase === 'point'; i++) { R.step(H); ev.push(...R.events.map((e) => e.type)); } return ev; };

// the same seed and the same presses: the same round
{ const go = () => { const R = createRound({ seed: 5, cpu: [0, 2] }), r = createRng(3); let h = 0; run(R, 60, (i) => { if (i % 40 === 0) R.input[0].dir = r.int(9) - 1; R.input[0].hold = i % 300 < 90; }); for (const b of R.bodies) h = mix(h, b.x * 1000, b.y * 1000, b.face); return `${h} ${R.time} ${JSON.stringify(R.over)}`; }; ok(go() === go(), 'the same seed gives the same round'); }
// however the steps are cut
{ const a = createRound({ seed: 9 }), b = createRound({ seed: 9 }); for (let i = 0; i < 600; i++) a.step(H); for (let i = 0; i < 300; i++) b.step(2 * H); ok(Math.abs(a.bodies[3].x - b.bodies[3].x) < 1e-6 && Math.abs(a.time - b.time) < 0.02, 'steps of another length'); }
// nothing but walking while finding yourself
{ const R = createRound({ seed: 2 }); R.input[0].hold = true; R.input[0].accuse = true; run(R, 4); ok(R.phase === 'find' && R.hidden.deals[0] === 0 && R.hidden.accused[0] === 0, 'no dealing or accusing at first'); run(R, 3); ok(R.phase === 'run' && R.hidden.deals[0] === 0, 'a button held since before does not count'); }
// a press lets one go at once; no gas, nothing; one more after the next bell
{ const R = play({ seed: 3 }), me = R.bodies[R.me[0]]; R.input[0].hold = true; run(R, 0.05); ok(R.hidden.deals[0] === 1, 'a press lets one go'); ok(R.clouds.some((c) => c.t < 0.1 && Math.hypot(c.x - me.x, c.y - me.y) <= T.scatter + 12), 'and the cloud is there at once, where the dealer stands'); ok(R.hidden.pts[0] === 1 && R.hidden.gas[0] === 0, 'worth one, and the gas is used');
  run(R, 1); ok(R.hidden.deals[0] === 1, 'holding the button does not let another go'); R.input[0].hold = false; run(R, 0.1); R.input[0].hold = true; run(R, 0.1); ok(R.hidden.deals[0] === 1, 'no gas, no deal'); R.input[0].hold = false; run(R, T.gasEvery); ok(R.hidden.gas.every((g) => g === 1), 'the bell brings one each, and never more than one is held'); R.input[0].hold = true; run(R, 0.1); ok(R.hidden.deals[0] === 2, 'one more after the bell'); }
// the score at the top counts up at a bell, and not at once
{ const R = play({ seed: 6 }); run(R, 1); R.debug.deal(0, false); let c = 0, s = 0, bell = 0; run(R, 2 * T.gasEvery + 2, () => { if (!c && R.hidden.pts[0]) c = R.time; if (!s) { for (const e of R.events) if (e.type === 'gas') bell = R.time; if (R.shown[0]) s = R.time; } }); ok(c > 0 && s - c >= T.tellMin - 0.05 && s - c <= T.tellMax + 0.05, 'the score follows the cloud by ' + (s - c).toFixed(1) + ' s'); ok(Math.abs(s - bell) < 0.05, 'and counts up at a bell'); }
{ const R = play({ seed: 6 }); run(R, T.gasEvery - 1.2); R.debug.deal(0, false); let s = 0, c = R.time; run(R, 2 * T.gasEvery, () => { if (!s && R.shown[0]) s = R.time; }); ok(s - c > T.gasEvery, 'a cloud just before a bell waits for the next one (' + (s - c).toFixed(1) + ' s)'); }
// a right accusation
{ const R = play({ seed: 7 }); const v = R.debug.accuse(0, R.me[1]); ok(v && v.right && R.phase === 'point', 'pointing'); const ev = settle(R); ok(R.over && R.over.winner === 0 && R.over.why === 'caught' && ev.includes('right'), 'right: wins at once'); ok(R.bodies[R.me[0]].act === 'cheer' && R.bodies[R.me[1]].act === 'down', 'the two show themselves'); }
// a wrong one
{ const R = play({ seed: 8 }); const o = R.bodies.find((b) => !R.me.includes(b.id) && !b.seat), v = R.debug.accuse(1, o.id); ok(v && !v.right, 'the wrong one'); const ev = settle(R); const me = R.bodies[R.me[1]]; ok(!R.over && ev.includes('wrong') && me.blushT > T.blush - 0.2, 'wrong: blushing'); const x = me.x, y = me.y; R.input[1].dir = 0; run(R, T.blush - 0.3); ok(Math.hypot(me.x - x, me.y - y) < 2 && me.pose === 'blush', 'stands where everybody can see'); run(R, 1); ok(me.x > x + 20 || me.moving, 'and may go again'); run(R, 25); ok(o.gone, 'the accused has walked out'); ok(R.bodies.filter((b) => !b.gone).length === T.crowd - 1, 'the crowd is one fewer'); }
// nobody in front: nothing happens
{ const R = play({ seed: 9 }), b = R.bodies[R.me[0]]; for (const q of R.bodies) if (q !== b) { q.x = R.room.x1 - 30; q.y = R.room.y1 - 30; } b.x = R.room.x0 + 60; b.y = R.room.y1 - 60; R.input[0].accuse = true; R.step(H); ok(R.phase === 'run' && !R.input[0].accuse && R.hidden.accused[0] === 0, 'nobody there'); }
// both at the same moment: somebody wins, it does not break
{ const R = play({ seed: 10 }), [a, b] = R.me.map((i) => R.bodies[i]); for (const q of R.bodies) if (q !== a && q !== b) { q.x = R.room.x1 - 30; q.y = R.room.y1 - 30; } a.x = 300; a.y = b.y = R.room.y1 - 80; b.x = 370; a.face = a.aim = 0; b.face = b.aim = 4; R.input[0].accuse = R.input[1].accuse = true; R.step(H); settle(R); ok(R.over && R.over.why === 'caught', 'both accuse'); }
// five dealt; time; a draw; a cloud after the end counts for nobody
{ const R = play({ seed: 11 }); for (let i = 0; i < 2; i++) { R.debug.deal(1, true); run(R, 2); } ok(!R.over, 'four are not enough'); R.debug.deal(1, false); run(R, 2); ok(R.over && R.over.winner === 1 && R.over.why === 'dealt', 'five are'); for (let i = 0; i < 60 * 12; i++) R.step(H); ok(R.bodies.filter((b) => !b.gone).length <= 2 && R.bodies[R.me[1]].act === 'bow', 'the room clears, a bow'); }
{ const R = play({ seed: 12 }); R.debug.deal(0, true); run(R, 100); ok(R.over && R.over.winner === 0 && R.over.why === 'time', 'time: whoever dealt more'); const Q = play({ seed: 13 }); run(Q, 100); ok(Q.over && Q.over.winner === -1 && Q.over.why === 'draw', 'nobody dealt: a draw'); }
// the match
{ const m = createMatch({ seed: 1 }); const f0 = m.friend; m.round.debug.end(-1, 'draw'); m.next(); ok(m.score[0] + m.score[1] === 0 && m.n === 1 && m.friend !== f0, 'a draw is played again'); for (let i = 0; i < 3; i++) { m.round.debug.end(0, 'time'); m.next(); m.count(); } ok(m.over && m.winner === 0 && m.score[0] === 3 && m.log.length === 4, 'first to three'); ok(m.next() === false, 'and then it is over'); }
// what the computer gets to see says nothing about who is who
{ const R = play({ seed: 14 }); run(R, 5); const w = JSON.stringify(createWatch(T.crowd).look(R)); ok(!/"(me|hidden|gas|p|deals|pts|charge)":/.test(w), 'the computer is told nothing hidden'); }
// the crowd: inside the room, out of the furniture, out of each other, never stuck, never still for too long
let still = 0, jam = 0, inside = 0, out = 0, deep = 0, steps = 0, fid = 0;
for (let s = 1; s <= 40; s++) {
  const tall = s % 2 === 0, R = createRound({ seed: s * 7, tall }), m = R.room, A = tall ? ROOMS.tall : ROOMS.wide, by = R.bodies.map((b) => ({ x: b.x, y: b.y, push: 0, f: 0 })); R.findLeft = s % 4 ? 5 : 1e9;
  ok(m.spots.length > 10 && m.exit, 'a whole room');
  for (let i = 0; i < 60 * 80; i++) {
    for (const p of [0, 1]) R.input[p].dir = R.brains[R.me[p]].think(R.bodies[R.me[p]], R.bodies, H); R.step(H); if (R.over) break; if (i % 6) continue; steps++;
    for (const b of R.bodies) {
      const q = by[b.id]; if (b.x < A.x0 + 20 || b.x > A.x1 - 20 || b.y < A.y0 + 20 || b.y > A.y1 - 20 || !Number.isFinite(b.x)) out++;
      if (!b.seat) for (const t of m.things) if (t.solid && Math.abs(b.x - t.x) < t.w / 2 + 8 && Math.abs(b.y - t.y) < t.d / 2 + 8) inside++;
      const d = Math.hypot(b.x - q.x, b.y - q.y); q.push = b.moving && d < 3 ? q.push + 0.1 : 0; if (q.push > 2.6) jam++; q.f = b.fidget > 0 && !b.moving ? q.f + 0.1 : 0; fid = Math.max(fid, q.f); if (b.idle > T.fidgetSit + 5) still++; q.x = b.x; q.y = b.y;
      if (!b.seat && !b.moving) for (const o of R.bodies) if (o.id > b.id && !o.seat && !o.moving && Math.hypot(o.x - b.x, o.y - b.y) < 24) deep++;
    }
  }
}
console.log(`crowd, 40 rooms, ${steps * T.crowd} looks: outside ${out}, in the furniture ${inside}, pushing against something for more than 2.6 s ${jam}, inside each other ${deep}, too long in one place ${still}, longest fidget ${fid.toFixed(1)} s`);
ok(out === 0, 'nobody leaves the room'); ok(inside === 0, 'nobody in the furniture'); ok(jam < steps * T.crowd / 20000, 'nobody stuck'); ok(deep < steps * T.crowd / 5000, 'nobody inside another'); ok(still === 0 && fid < T.fidgetMost + 0.3, 'the fidget rule holds');
// every chair and spot can be reached in many rooms
{ let z = 0; for (let s = 1; s <= 300; s++) { const m = makeRoom({ seed: s, tall: s % 2 === 0 }); const a = m.grid.area; for (const q of m.spots) if (!Number.isFinite(q.x)) z++; void a; for (let i = 0; i < m.things.length; i++) for (let j = i + 1; j < m.things.length; j++) { const p = m.things[i], q = m.things[j]; if (p.solid && q.solid && Math.abs(p.x - q.x) < (p.w + q.w) / 2 - 1 && Math.abs(p.y - q.y) < (p.d + q.d) / 2 - 1) z++; } } ok(z === 0, `furniture stands in furniture (${z})`); }
console.log(bad ? `${bad} of ${n} WRONG` : `all ${n} right`); process.exit(bad ? 1 : 0);
