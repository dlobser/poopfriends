// node poohockey/dev/game-test.mjs [seeds=30]      the rules, without a browser (CONTRACT.md section 5)
import { createMatch } from '../js/game/index.js';
import { createRng } from '../js/game/rng.js';
import { TABLE as T, TUNE } from '../js/core/catalog.js';
const SEEDS = +(process.argv[2] || 30); let bad = 0; const ok = (c, ...a) => { if (!c) bad++; console.log(c ? '  ok  ' : '  WRONG', ...a); };
const two = (a = 0, b = 0) => [{ friend: 'rabbit', name: 'A', cpu: a }, { friend: 'penguin', name: 'B', cpu: b }];
const DT = 1 / 120, run = (m, s, f) => { const n = Math.round(s / DT); for (let i = 0; i < n; i++) { if (f) f(i); m.step(DT); } };
const sum = (m) => JSON.stringify([m.state, m.poops, m.pushers.map((q) => [q.x, q.y])]);

{ // the same seed and hands: the same match, whatever the frame rate
  const play = (seed, dt) => { const m = createMatch({ players: two(0, 2), seed }), r = createRng(9); let log = ''; for (let t = 0; t < 40; t += 1 / 30) { m.aim(0, -r() * 700, (r() - 0.5) * 700); for (let k = 0; k < Math.round(1 / 30 / dt); k++) { m.step(dt); for (const e of m.events) log += e.type[0]; } } return sum(m) + log; };
  ok(play(5, 1 / 60) === play(5, 1 / 60), 'same seed and hands, same match'); ok(play(5, 1 / 60) === play(5, 1 / 120), 'the same at 60 and 120 pictures a second'); ok(play(5, 1 / 60) !== play(6, 1 / 60), 'another seed, another match');
}
{ // breaking apart: three pieces, still one poop
  const B = TUNE.split, m = createMatch({ players: two(), table: 'clean', goals: 7, seed: 11 }); run(m, 3.1); const c = m.poops[0]; c.vx = 900; c.vy = 0; m.debug.split(); let ev = null; m.step(DT); for (const e of m.events) if (e.type === 'split') ev = e;
  ok(ev && ev.ids.length === 3 && m.poops.length === 3, m.poops.length, 'pieces after a break'); ok(m.poops.every((o) => o.piece && Math.abs(o.r - TUNE.r * B.size) < 0.01), 'every piece is small'); ok(m.poops.every((o) => o.vx > 300), 'they all go on the way it was going');
  run(m, 1.5); ok(m.poops.filter((o) => o.state === 'live').length === 3, 'the pieces stay'); const a = m.poops[0]; a.x = T.L + 1; a.y = 0; let goals = 0, clumps = 0; for (let i = 0; i < 5; i++) { m.step(DT); for (const e of m.events) { if (e.type === 'goal') goals++; if (e.type === 'clump') clumps++; } }
  ok(goals === 1 && clumps === 2, goals, 'goal and', clumps, 'pieces gone with it'); ok(m.state.score[0] === 1 && m.state.phase === 'goal' && !m.poops.some((o) => o.state === 'live'), 'one poop, one goal, then a serve'); run(m, 2); ok(m.poops.length === 1 && !m.poops[0].piece && m.poops[0].r === TUNE.r, 'a whole one is served');
  // how often, with the computer's hands: sometimes, not always
  let n = 0, t = 0; for (let seed = 1; seed <= 12; seed++) { const q = createMatch({ players: [{ friend: 'rabbit', cpu: 2 }, { friend: 'cow', cpu: 3 }], table: 'messy', goals: 7, seed }); for (let i = 0; i < 60 * 900 && q.state.phase !== 'over'; i++) { q.step(DT); for (const e of q.events) if (e.type === 'split') n++; } ok(q.state.phase === 'over', 'a match with breaks ends'); t += q.state.time; }
  console.log('       it breaks apart', (n / 12).toFixed(1), 'times a match (level 2 against 3,', (t / 12).toFixed(0), 's a match)'); ok(n >= 6 && n / 12 <= 8, n, 'breaks in 12 matches');
}
{ // never off the table, never through a plunger or a wall
  let out = 0, through = 0, deep = 0, most = 0, nan = 0, steps = 0, fastest = 0; const near = (a, b, c, d) => Math.hypot(a - c, b - d);
  for (let seed = 1; seed <= 400; seed++) {
    const r = createRng(seed * 31), m = createMatch({ players: two(), table: seed % 3 ? 'messy' : 'clean', goals: 99, seed }), kind = seed % 4; run(m, 3.02); let tx = [-300, 300], ty = [0, 0];
    for (let i = 0; i < 1500; i++) {
      for (const p of [0, 1]) {
        const c = m.poops[0]; if (kind === 0) { if (i % 7 === 0) { tx[p] = (r() - 0.5) * 1600; ty[p] = (r() - 0.5) * 900; } } // wild jumps
        else if (kind === 1 && c) { tx[p] = c.x + (r() - 0.5) * 30; ty[p] = c.y + (r() - 0.5) * 30; }                             // always straight at the poop: pinches and corners
        else if (kind === 2 && c) { tx[p] = c.x + Math.cos(i * 0.4 + p) * 160; ty[p] = c.y + Math.sin(i * 0.4 + p) * 160; }        // circling it
        else if (c) { tx[p] = c.x + (p ? 200 : -200) * (i % 24 < 12 ? 1 : -1); ty[p] = c.y; }                                    // stabbing through it
        m.aim(p, tx[p], ty[p]);
      }
      if (i % 90 === 0 && m.poops[0] && m.poops[0].state === 'live') { const a = r() * 6.28, c = m.poops[0]; c.vx = Math.cos(a) * TUNE.top; c.vy = Math.sin(a) * TUNE.top; }
      const was = m.poops.filter((c) => c.state === 'live').map((c) => [c.id, c.x, c.y, c.vx, c.vy]), P = m.pushers.map((q) => [q.x, q.y]); m.step(DT); steps++;
      for (const c of m.poops) {
        if (!isFinite(c.x + c.y + c.vx + c.vy)) { nan++; continue; } if (c.state !== 'live') continue; fastest = Math.max(fastest, Math.hypot(c.vx, c.vy));
        const ax = Math.abs(c.x), ay = Math.abs(c.y), cx = T.L - T.corner, cy = T.W - T.corner; if (ay > T.W - c.r + 0.01 || ax > T.L + 20 || (ax > T.L - c.r + 0.01 && ay > T.mouth + T.post) || (ax > cx && ay > cy && Math.hypot(ax - cx, ay - cy) > T.corner - c.r + 0.01)) out++;
        const w = was.find((o) => o[0] === c.id); m.pushers.forEach((q, p) => { const d = near(c.x, c.y, q.x, q.y); most = Math.max(most, TUNE.R + c.r - d); if (d < TUNE.R + c.r - 6) deep++;
          // through: seen from the plunger, the poop changed sides in one step
          if (w) { const a = [w[1] - P[p][0], w[2] - P[p][1]], b = [c.x - q.x, c.y - q.y], l = [b[0] - a[0], b[1] - a[1]], L2 = l[0] ** 2 + l[1] ** 2, t = L2 ? Math.max(0, Math.min(1, -(a[0] * l[0] + a[1] * l[1]) / L2)) : 0; if (Math.hypot(a[0] + l[0] * t, a[1] + l[1] * t) < (TUNE.R + c.r) * 0.6) through++; } });
      }
      for (const q of m.pushers) if (q.side * q.x < TUNE.R - 0.01 || Math.abs(q.x) > T.L - TUNE.R + 0.01 || Math.abs(q.y) > T.W - TUNE.R + 0.01) out++;
    }
  }
  ok(!nan, nan, 'broken numbers in', steps, 'steps of 400 rough matches'); ok(!out, out, 'steps with something off the table'); ok(!through, through, 'steps with a poop through a plunger'); ok(deep <= steps / 5e4 && most < 15, deep, 'steps with a poop more than 6 units inside a plunger (deepest', most.toFixed(1) + '): two poops crushed between two plungers at the wall, gone a step later'); ok(fastest <= TUNE.top + 1, 'fastest poop', Math.round(fastest), 'of', TUNE.top);
}
{ // goals
  const shoot = (dir) => { const m = createMatch({ players: two(), table: 'clean', seed: 1 }); m.aim(0, -650, 290); m.aim(1, 650, 290); run(m, 3.05); const c = m.poops[0]; c.x = dir * 300; c.y = 0; c.vx = dir * 1200; c.vy = 0; run(m, 0.6); return m; };
  let m = shoot(1); ok(m.state.score.join() === '1,0', 'down the right-hand drain: player 1 has', m.state.score.join(' : ')); run(m, 1.4); ok(m.state.phase === 'play' && m.poops[0].x === 210, 'and player 2 gets the next poop'); m = shoot(-1); ok(m.state.score.join() === '0,1', 'the left-hand one: player 2');
  m = createMatch({ players: two(), table: 'clean', goals: 5, seed: 1 }); run(m, 3.1); for (let i = 0; i < 5; i++) { m.debug.scored(0); run(m, 1.6); } ok(m.state.phase === 'over' && m.state.winner === 0 && m.state.score[0] === 5, 'five goals end a match to five');
}
{ // the drip
  let m = createMatch({ players: two(), table: 'clean', seed: 3 }); m.aim(0, -650, 250); m.aim(1, 650, 250); run(m, 3.05); const c = m.poops[0]; c.x = -400; c.y = 200; let warned = 0, at = 0, t = 0, crossed = 0;
  for (let i = 0; i < 1500; i++) { m.step(DT); t += DT; for (const e of m.events) { if (e.type === 'dripWarn' && !warned) warned = t; if (e.type === 'drip' && !at) at = t; } if (at && !crossed && c.x > 0) crossed = t; } ok(at > 6.5 && at < 7.5 && at - warned > 0.7, 'a poop left alone gets a drip after', at.toFixed(2), 's, warned', (at - warned).toFixed(2), 's before'); ok(crossed && crossed - at < 2, 'and is over the middle', (crossed - at).toFixed(2), 's later');
  let worst = 0; for (let s = 1; s <= 60; s++) { m = createMatch({ players: two(), table: 'clean', goals: 99, seed: s }); run(m, 3.05); const r = createRng(s), k = m.poops[0]; if (!k) continue; const x = r.range(-680, 680), y = r.range(-320, 320); k.x = x; k.y = y; let stay = 0, half = 0; run(m, 40, () => { const o = m.poops[0]; if (!o || o.state !== 'live') { stay = 0; return; } const h = Math.sign(o.x); if (h !== half) { half = h; stay = 0; } stay += DT; worst = Math.max(worst, stay); }); } ok(worst < 14, 'nobody at the table: the longest a poop stayed in one half was', worst.toFixed(1), 's');
}
{ // the streaks: "it should leave behind streaks of poop that alter how it behaves when it travels back across"
  const K = TUNE.streak, on = (m) => m.streaks.filter((q) => q.on).length, put = (c, x, y, vx, vy) => { c.x = x; c.y = y; c.vx = vx; c.vy = vy; };
  const fresh = (table = 'clean') => { const m = createMatch({ players: two(), table, goals: 99, seed: 2 }); m.aim(0, -650, -290); m.aim(1, 650, -290); run(m, 3.05); return m; };
  const hold = (m, s) => run(m, s, () => { const c = m.poops[0]; c.vx = c.vy = 0; });      // the poop kept still (the drip would send it off)
  let m = fresh(), c = m.poops[0]; put(c, -500, 200, 1000, 0); run(m, 0.4); const n = on(m), flat = m.streaks.filter((q) => q.on).every((q) => Math.abs(q.uy) < 0.02 && Math.abs(q.y0 - 200) < 1);
  ok(n >= 4 && flat, 'a fast poop smears the floor behind it:', n, 'pieces in 0.4 s, along its path'); ok(Math.abs(Math.hypot(c.vx, c.vy) - 1000 * Math.exp(-TUNE.drag * 0.4)) < 2, 'and its own fresh streak does not hold it: speed', Math.round(Math.hypot(c.vx, c.vy)));
  put(c, 0, -100, 100, 0); run(m, 0.5); const slow = on(m); ok(slow === n, 'a slow one leaves nothing'); hold(m, K.last + 0.5); ok(on(m) === 0, 'a streak is gone after', K.last, 's');
  // across an old streak, along it, and the same shots on a clean floor
  const shot = (streak, vx, vy, x, y, secs) => { const m = fresh(), c = m.poops[0]; if (streak) { put(c, -560, 200, 1400, 0); run(m, 0.75); } put(c, 0, -150, 0, 0); hold(m, 1); put(c, x, y, vx, vy); run(m, secs); return { v: Math.hypot(c.vx, c.vy), a: Math.atan2(c.vy, c.vx) * 180 / Math.PI, y: c.y }; };
  const cross = shot(true, 600, 600, -150, 20, 0.33), free = shot(false, 600, 600, -150, 20, 0.33);
  ok(Math.abs(free.a - 45) < 0.1 && cross.a < 36 && cross.a > 5 && cross.y > 200, 'crossing an old streak at 45 degrees drags the poop round: it leaves at', cross.a.toFixed(1), 'degrees (clean floor', free.a.toFixed(1) + ')'); ok(cross.v < free.v * 0.93 && cross.v >= K.keep, 'and slower:', Math.round(cross.v), 'against', Math.round(free.v));
  const along = shot(true, 900, 0, -300, 200, 0.3), plain = shot(false, 900, 0, -300, 200, 0.3); ok(Math.abs(along.v - plain.v) < 1 && Math.abs(along.a) < 0.5, 'along a streak nothing is lost:', Math.round(along.v), 'against', Math.round(plain.v));
  const square = shot(true, 0, 300, 100, 60, 0.9); ok(square.v > K.keep * 0.8 && square.y > 230, 'a slow poop straight across is not stopped by it: speed', Math.round(square.v));
  // a puddle washes
  m = fresh('messy'); const [near, far] = m.streaks; Object.assign(near, { on: true, x0: 120, y0: 0, x1: 180, y1: 0, ux: 1, uy: 0, len: 60, w: 16, t: 0, by: -1 }); Object.assign(far, { on: true, x0: -420, y0: -200, x1: -360, y1: -200, ux: 1, uy: 0, len: 60, w: 16, t: 0, by: -1 });
  m.debug.mess('puddle'); hold(m, 3); ok(!!m.puddle && !near.on && far.on, 'a puddle washes away the streaks under it, and only those');
}
{ // the messy table
  const seen = {}, early = []; for (let s = 1; s <= 12; s++) { const m = createMatch({ players: two(2, 2), goals: 99, seed: s }); let w = 0, t = 0; run(m, 90, () => { t += DT; for (const e of m.events) { if (e.type === 'warn') w = t; if (e.type === 'mess') { seen[e.kind] = (seen[e.kind] || 0) + 1; early.push(t - w); } } }); } ok(Object.keys(seen).length === 4, 'everything turned up:', JSON.stringify(seen)); ok(Math.min(...early) > 0.95, 'never less than', Math.min(...early).toFixed(2), 's after its warning');
}
{ // the computer against itself
  const duel = (a, b, seed, table = 'messy') => { const m = createMatch({ players: two(a, b), table, goals: 7, seed }); let own = 0, drips = 0; for (let i = 0; i < 120 * 1200 && m.state.phase !== 'over'; i++) { m.step(DT); for (const e of m.events) { if (e.type === 'goal' && e.own) own++; if (e.type === 'drip') drips++; } } return { m, own, drips }; };
  for (const [a, b] of [[1, 1], [2, 2], [3, 3], [2, 1], [3, 2], [3, 1]]) {
    let wins = 0, done = 0, own = 0, goals = 0, drips = 0; const times = [], rally = [];
    for (let s = 1; s <= SEEDS; s++) { const flip = s % 2, d = flip ? duel(b, a, s) : duel(a, b, s), S = d.m.state; if (S.phase === 'over') done++; if (S.winner === (flip ? 1 : 0)) wins++; own += d.own; drips += d.drips; goals += S.score[0] + S.score[1]; times.push(S.time); rally.push(S.bestRally); }
    times.sort((x, y) => x - y); const line = `level ${a} against ${b}: ${done}/${SEEDS} finished, ${a} won ${wins}; a match ${times[0].toFixed(0)} / ${times[SEEDS >> 1].toFixed(0)} / ${times[SEEDS - 1].toFixed(0)} s, ${goals} goals (${own} own), ${drips} drips, longest rally ${Math.max(...rally)}`; ok(done === SEEDS && (a === b || wins > SEEDS * 0.55), line);
  }
}
{ // against a beginner: a hand that follows the poop with a mouse, late and wobbly
  for (const lv of [1, 2, 3]) { let w = 0; for (let s = 1; s <= SEEDS; s++) { const m = createMatch({ players: two(0, lv), goals: 7, seed: s }), r = createRng(s + 50), old = []; let ox = 0, oy = 0; for (let i = 0; i < 120 * 900 && m.state.phase !== 'over'; i++) { const c = m.poops.find((o) => o.state === 'live'); old.push(c ? [c.x, c.y] : [0, 0]); if (i % 20 === 0) { ox = (r() - 0.5) * 70; oy = (r() - 0.5) * 70; } const q = m.pushers[0], [x, y] = old[Math.max(0, old.length - 34)];
    const mine = x < 10, behind = q.x < x - 50 && Math.abs(q.y - y) < 60; let gx = -540, gy = y * 0.4, v = 800; if (mine) { if (behind) { gx = x + 60; gy = y; v = 1500; } else { gx = Math.max(-640, x - 110); gy = q.x > x - 40 ? y + (q.y > y ? 110 : -110) : y; } }
    const d = Math.hypot(gx + ox - q.x, gy + oy - q.y) || 1, k = Math.min(d, v / 44); m.aim(0, q.x + (gx + ox - q.x) / d * k, q.y + (gy + oy - q.y) / d * k); m.step(DT); } if (m.state.winner === 0) w++; } console.log(`       a stand-in beginner (a quarter of a second late, hand shaking) beats level ${lv} in ${w} of ${SEEDS}`); }
}
{ const m = createMatch({ players: two(3, 3), goals: 9999, seed: 4 }); const t = performance.now(); run(m, 300); console.log('       a sixtieth of a second of rules takes', ((performance.now() - t) / 18000).toFixed(4), 'ms'); }
console.log(bad ? bad + ' WRONG' : 'all good'); process.exitCode = bad ? 1 : 0;
